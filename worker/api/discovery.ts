/**
 * Remote MCP discovery and normalization.
 *
 * Broker/adaptor only: this module speaks JSON-RPC to the registered provider,
 * reads tools/list, and writes normalized tool rows into D1. It never executes
 * a discovered tool directly and never creates a per-provider route.
 *
 * The normalized record is the platform's internal tool format. Qualification
 * is a checklist, not a scoring engine: every condition must hold before a tool
 * can be published to the marketplace.
 */

import type {
  McpProviderRecord,
  McpToolRecord,
  ProviderHealthStatus,
  RiskLevel,
  ToolStatus,
} from "./mcp-providers";

/** A sync older than this is not considered recent for qualification. */
const SYNC_RECENT_SECONDS = 24 * 60 * 60;

/** Remote introspection timeout. */
const REMOTE_TIMEOUT_MS = 20_000;

/** Pages of tools/list to follow before assuming a broken cursor. */
const MAX_TOOL_PAGES = 10;

const TOOL_COLUMNS =
  "id, provider_id, provider_tool_name, local_tool_name, category, description, use_case, status, " +
  "risk_level, approval_required, approval_reason, side_effects, provider_binding, cost_tier, " +
  "price_usd, price_explanation, x402_price_usd, previewable, dry_run_supported, requires_auth, " +
  "schema_json, output_schema_json, example_request_json, example_response_json, docs_url, " +
  "human_summary, warnings, validation_errors, last_synced_at, marketplace_eligible, trust_score, " +
  "created_at, updated_at";

const READ_ONLY_NAME =
  /^(get|list|search|read|find|fetch|query|lookup|describe|show|resolve|check|inspect|view|retrieve|ask|calculate|compute|convert|validate|count)/i;
const WRITE_NAME =
  /^(create|update|delete|remove|send|post|put|patch|write|execute|run|pay|purchase|order|book|schedule|submit|upload|insert|set|add|invite|cancel|refund|transfer)/i;
const PLACEHOLDER_NAME =
  /(^|[-_])(placeholder|dummy|fake|todo|do-not-use|stub)([-_]|$)/i;

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, max = 4000): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

function parseJson<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function parseStringArray(value: string | null): string[] {
  const parsed = parseJson<unknown>(value);
  return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
}

function firstSentence(text: string | null, max = 300): string | null {
  if (!text) return null;
  const sentence = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0];
  return sentence ? sentence.slice(0, max) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// ── Tool reads/writes ─────────────────────────────────────────────────────────

function toTool(row: Record<string, unknown>): McpToolRecord {
  return {
    id: String(row.id),
    provider_id: String(row.provider_id),
    provider_tool_name: String(row.provider_tool_name),
    local_tool_name: String(row.local_tool_name),
    category: String(row.category ?? "integration"),
    description: (row.description as string | null) ?? null,
    use_case: (row.use_case as string | null) ?? null,
    status: String(row.status ?? "discovered") as ToolStatus,
    risk_level: String(row.risk_level ?? "unknown") as RiskLevel,
    approval_required: Number(row.approval_required ?? 1),
    approval_reason: (row.approval_reason as string | null) ?? null,
    side_effects: (row.side_effects as string | null) ?? null,
    provider_binding: (row.provider_binding as string | null) ?? null,
    cost_tier: String(row.cost_tier ?? "free"),
    price_usd: Number(row.price_usd ?? 0),
    price_explanation: (row.price_explanation as string | null) ?? null,
    x402_price_usd: Number(row.x402_price_usd ?? 0),
    previewable: Number(row.previewable ?? 0),
    dry_run_supported: Number(row.dry_run_supported ?? 0),
    requires_auth: Number(row.requires_auth ?? 0),
    schema_json: String(row.schema_json ?? "{}"),
    output_schema_json: (row.output_schema_json as string | null) ?? null,
    example_request_json: (row.example_request_json as string | null) ?? null,
    example_response_json: (row.example_response_json as string | null) ?? null,
    docs_url: (row.docs_url as string | null) ?? null,
    human_summary: (row.human_summary as string | null) ?? null,
    warnings: (row.warnings as string | null) ?? null,
    validation_errors: (row.validation_errors as string | null) ?? null,
    last_synced_at: row.last_synced_at === null ? null : Number(row.last_synced_at),
    marketplace_eligible: Number(row.marketplace_eligible ?? 0),
    trust_score: Number(row.trust_score ?? 0),
    created_at: Number(row.created_at ?? 0),
    updated_at: Number(row.updated_at ?? 0),
  };
}

export async function listProviderTools(
  db: D1Database,
  opts: { providerId?: string; liveOnly?: boolean } = {}
): Promise<McpToolRecord[]> {
  const clauses: string[] = [];
  const binds: unknown[] = [];
  if (opts.providerId) {
    clauses.push("provider_id = ?");
    binds.push(opts.providerId);
  }
  if (opts.liveOnly) clauses.push("status = 'live'");
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const stmt = db
    .prepare(`SELECT ${TOOL_COLUMNS} FROM mcp_tools ${where} ORDER BY provider_id, local_tool_name`);
  const result = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
  return (result.results ?? []).map((r) => toTool(r as Record<string, unknown>));
}

export async function getProviderTool(
  db: D1Database,
  id: string
): Promise<McpToolRecord | null> {
  const row = await db
    .prepare(`SELECT ${TOOL_COLUMNS} FROM mcp_tools WHERE id = ? LIMIT 1`)
    .bind(id)
    .first();
  return row ? toTool(row as Record<string, unknown>) : null;
}

export async function getProviderToolByLocalName(
  db: D1Database,
  localName: string
): Promise<McpToolRecord | null> {
  const row = await db
    .prepare(
      `SELECT ${TOOL_COLUMNS} FROM mcp_tools
        WHERE local_tool_name = ? AND status = 'live' LIMIT 1`
    )
    .bind(localName)
    .first();
  return row ? toTool(row as Record<string, unknown>) : null;
}

/**
 * Replace the provider's tool set with the freshly discovered one.
 * Upsert preserves created_at; rows no longer advertised are removed.
 */
export async function replaceProviderTools(
  db: D1Database,
  providerId: string,
  tools: Array<Omit<McpToolRecord, "created_at" | "updated_at">>
): Promise<McpToolRecord[]> {
  const ts = nowSeconds();
  const statements = tools.map((tool) =>
    db
      .prepare(
        `INSERT INTO mcp_tools
           (id, provider_id, provider_tool_name, local_tool_name, category, description,
            use_case, status, risk_level, approval_required, approval_reason, side_effects,
            provider_binding, cost_tier, price_usd, price_explanation, x402_price_usd,
            previewable, dry_run_supported, requires_auth, schema_json, output_schema_json,
            example_request_json, example_response_json, docs_url, human_summary, warnings,
            validation_errors, last_synced_at, marketplace_eligible, trust_score,
            created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           provider_tool_name = excluded.provider_tool_name,
           local_tool_name = excluded.local_tool_name,
           category = excluded.category,
           description = excluded.description,
           use_case = excluded.use_case,
           status = excluded.status,
           risk_level = excluded.risk_level,
           approval_required = excluded.approval_required,
           approval_reason = excluded.approval_reason,
           side_effects = excluded.side_effects,
           provider_binding = excluded.provider_binding,
           cost_tier = excluded.cost_tier,
           price_usd = excluded.price_usd,
           price_explanation = excluded.price_explanation,
           x402_price_usd = excluded.x402_price_usd,
           previewable = excluded.previewable,
           dry_run_supported = excluded.dry_run_supported,
           requires_auth = excluded.requires_auth,
           schema_json = excluded.schema_json,
           output_schema_json = excluded.output_schema_json,
           example_request_json = excluded.example_request_json,
           example_response_json = excluded.example_response_json,
           docs_url = excluded.docs_url,
           human_summary = excluded.human_summary,
           warnings = excluded.warnings,
           validation_errors = excluded.validation_errors,
           last_synced_at = excluded.last_synced_at,
           marketplace_eligible = excluded.marketplace_eligible,
           trust_score = excluded.trust_score,
           updated_at = excluded.updated_at`
      )
      .bind(
        tool.id,
        tool.provider_id,
        tool.provider_tool_name,
        tool.local_tool_name,
        tool.category,
        tool.description,
        tool.use_case,
        tool.status,
        tool.risk_level,
        tool.approval_required,
        tool.approval_reason,
        tool.side_effects,
        tool.provider_binding,
        tool.cost_tier,
        tool.price_usd,
        tool.price_explanation,
        tool.x402_price_usd,
        tool.previewable,
        tool.dry_run_supported,
        tool.requires_auth,
        tool.schema_json,
        tool.output_schema_json,
        tool.example_request_json,
        tool.example_response_json,
        tool.docs_url,
        tool.human_summary,
        tool.warnings,
        tool.validation_errors,
        tool.last_synced_at,
        tool.marketplace_eligible,
        tool.trust_score,
        ts,
        ts
      )
  );

  if (tools.length > 0) {
    const placeholders = tools.map(() => "?").join(", ");
    statements.push(
      db
        .prepare(`DELETE FROM mcp_tools WHERE provider_id = ? AND id NOT IN (${placeholders})`)
        .bind(providerId, ...tools.map((t) => t.id))
    );
  } else {
    statements.push(db.prepare(`DELETE FROM mcp_tools WHERE provider_id = ?`).bind(providerId));
  }

  await db.batch(statements);
  return listProviderTools(db, { providerId });
}

async function setProviderToolAssessments(
  db: D1Database,
  providerId: string,
  byId: Map<string, { eligible: number; trust_score: number }>
): Promise<void> {
  const ts = nowSeconds();
  const statements = [...byId.entries()].map(([id, assessment]) =>
    db
      .prepare(
        `UPDATE mcp_tools
            SET marketplace_eligible = ?, trust_score = ?, updated_at = ?
          WHERE id = ? AND provider_id = ?`
      )
      .bind(assessment.eligible, assessment.trust_score, ts, id, providerId)
  );
  if (statements.length > 0) await db.batch(statements);
}

// ── Remote JSON-RPC ───────────────────────────────────────────────────────────

interface RemoteTool {
  name?: unknown;
  title?: unknown;
  description?: unknown;
  inputSchema?: unknown;
  outputSchema?: unknown;
  annotations?: unknown;
  _meta?: unknown;
  [key: string]: unknown;
}

interface RpcOutcome {
  ok: boolean;
  result: unknown;
  error: string | null;
  status: number;
  latency_ms: number;
  session_id: string | null;
}

function authHeaders(
  provider: McpProviderRecord,
  env: Record<string, unknown>
): { headers: Record<string, string>; error: string | null } {
  if (provider.auth_type === "none") return { headers: {}, error: null };
  const token = provider.credential_env_var
    ? env[provider.credential_env_var]
    : undefined;
  if (typeof token !== "string" || !token) {
    return {
      headers: {},
      error: `Missing provider credential: ${provider.credential_env_var ?? "(credential_env_var not set)"}`,
    };
  }
  const headerName =
    provider.auth_type === "bearer"
      ? "Authorization"
      : provider.auth_header_name || "X-API-Key";
  const headerValue = provider.auth_type === "bearer" ? `Bearer ${token}` : token;
  return { headers: { [headerName]: headerValue }, error: null };
}

/** Read a JSON-RPC response from either plain JSON or an SSE event stream. */
async function readRpcBody(res: Response): Promise<{
  message: Record<string, unknown> | null;
  session_id: string | null;
}> {
  const sessionId = res.headers.get("mcp-session-id");
  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();
  if (!text.trim()) return { message: null, session_id: sessionId };

  if (contentType.includes("text/event-stream")) {
    // A stream may carry several messages. The response to our request is the
    // one that has a result or error; take the last such event.
    let found: Record<string, unknown> | null = null;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const parsed = JSON.parse(data) as unknown;
        if (isRecord(parsed) && ("result" in parsed || "error" in parsed)) found = parsed;
      } catch {
        // Keep looking; a single malformed event must not hide a valid one.
      }
    }
    return { message: found, session_id: sessionId };
  }

  try {
    const parsed = JSON.parse(text) as unknown;
    if (Array.isArray(parsed)) {
      const message = parsed
        .map((entry) => (isRecord(entry) ? entry : null))
        .find((entry): entry is Record<string, unknown> => !!entry && ("result" in entry || "error" in entry));
      return { message: message ?? null, session_id: sessionId };
    }
    return { message: isRecord(parsed) ? parsed : null, session_id: sessionId };
  } catch {
    return { message: null, session_id: sessionId };
  }
}

async function mcpRequest(
  provider: McpProviderRecord,
  env: Record<string, unknown>,
  method: string,
  params: Record<string, unknown>,
  sessionId: string | null = null
): Promise<RpcOutcome> {
  const started = Date.now();
  const auth = authHeaders(provider, env);
  if (auth.error) {
    return {
      ok: false,
      result: null,
      error: auth.error,
      status: 0,
      latency_ms: 0,
      session_id: sessionId,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
  try {
    const res = await fetch(provider.endpoint_url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(sessionId ? { "mcp-session-id": sessionId } : {}),
        ...auth.headers,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method,
        params,
      }),
      signal: controller.signal,
    });

    const { message, session_id } = await readRpcBody(res);
    const latency = Date.now() - started;

    if (!res.ok && !message) {
      return {
        ok: false,
        result: null,
        error: `Provider returned HTTP ${res.status}`,
        status: res.status,
        latency_ms: latency,
        session_id: session_id ?? sessionId,
      };
    }

    const rpcError = isRecord(message?.error) ? message?.error : null;
    if (rpcError) {
      const msg = asString(rpcError.message, 500) ?? "Remote JSON-RPC error";
      return {
        ok: false,
        result: null,
        error: msg,
        status: res.status,
        latency_ms: latency,
        session_id: session_id ?? sessionId,
      };
    }

    if (!message || !("result" in message)) {
      return {
        ok: false,
        result: null,
        error: `Provider returned no JSON-RPC result (HTTP ${res.status})`,
        status: res.status,
        latency_ms: latency,
        session_id: session_id ?? sessionId,
      };
    }

    return {
      ok: true,
      result: message.result,
      error: null,
      status: res.status,
      latency_ms: latency,
      session_id: session_id ?? sessionId,
    };
  } catch (e) {
    const message =
      e instanceof Error && e.name === "AbortError"
        ? `Provider timed out after ${REMOTE_TIMEOUT_MS}ms`
        : e instanceof Error
          ? e.message
          : "Provider request failed";
    return {
      ok: false,
      result: null,
      error: message,
      status: 0,
      latency_ms: Date.now() - started,
      session_id: sessionId,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function initialize(
  provider: McpProviderRecord,
  env: Record<string, unknown>
): Promise<RpcOutcome> {
  return mcpRequest(provider, env, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "clawdyclaw", version: "1.0.0" },
  });
}

async function listAllRemoteTools(
  provider: McpProviderRecord,
  env: Record<string, unknown>
): Promise<{
  ok: boolean;
  tools: RemoteTool[];
  error: string | null;
  latency_ms: number;
  status: number;
}> {
  const started = Date.now();
  const init = await initialize(provider, env);
  const sessionId = init.session_id;

  const tools: RemoteTool[] = [];
  let cursor: string | undefined;
  let lastError: string | null = init.ok ? null : init.error;

  for (let page = 0; page < MAX_TOOL_PAGES; page++) {
    const out = await mcpRequest(
      provider,
      env,
      "tools/list",
      cursor ? { cursor } : {},
      sessionId
    );
    if (!out.ok) {
      lastError = out.error;
      break;
    }
    const result = asRecord(out.result);
    const pageTools = Array.isArray(result.tools) ? result.tools : [];
    for (const raw of pageTools) {
      if (isRecord(raw)) tools.push(raw as RemoteTool);
    }
    const next = asString(result.nextCursor, 500);
    if (!next || next === cursor) break;
    cursor = next;
  }

  // Some providers answer tools/list without an initialize handshake; a
  // successful list is healthier than a failed handshake alone.
  const ok = tools.length > 0 || (init.ok && lastError === null);
  return {
    ok,
    tools,
    error: ok ? null : lastError ?? "Provider returned no tools",
    latency_ms: Date.now() - started,
    status: init.status,
  };
}

// ── Pricing ───────────────────────────────────────────────────────────────────

export interface PriceInfo {
  price_usd: number;
  cost_tier: string;
  explanation: string;
}

function costTier(price: number): string {
  if (price <= 0) return "free";
  if (price <= 0.05) return "cheap";
  if (price <= 0.5) return "standard";
  if (price <= 5) return "premium";
  if (price <= 25) return "high";
  return "very_high";
}

/**
 * Per-tool pricing from declared real cost, not a blanket percentage.
 * An operator-supplied tool price is used verbatim (it is the real quote).
 * Otherwise: upstream cost + compute + infrastructure + approval overhead +
 * risk factor, rounded up to the nearest cent.
 */
function derivePrice(
  provider: McpProviderRecord,
  toolName: string,
  risk: RiskLevel,
  approvalRequired: boolean,
  readOnly: boolean,
  explicitPrices: Record<string, unknown>
): PriceInfo {
  const explicit = explicitPrices[toolName];
  const explicitNumber =
    typeof explicit === "number" ? explicit : typeof explicit === "string" ? Number(explicit) : NaN;
  if (Number.isFinite(explicitNumber) && explicitNumber >= 0) {
    return {
      price_usd: explicitNumber,
      cost_tier: costTier(explicitNumber),
      explanation: `Operator-set real price for ${toolName}: $${explicitNumber.toFixed(6)}.`,
    };
  }

  const upstream = provider.default_price_usd;
  const compute = upstream > 0 || !readOnly ? 0.002 : 0;
  const infrastructure = upstream > 0 || !readOnly ? 0.001 : 0;
  const approval = approvalRequired ? 0.02 : 0;
  const riskFactor =
    risk === "critical"
      ? 0.05
      : risk === "high"
        ? 0.02
        : risk === "medium" || risk === "unknown"
          ? 0.005
          : 0;
  const raw = upstream + compute + infrastructure + approval + riskFactor;
  const price = raw <= 0 ? 0 : Math.max(0.01, Math.ceil(raw * 100) / 100);
  const parts = [
    `upstream $${upstream.toFixed(3)}`,
    `compute $${compute.toFixed(3)}`,
    `infra $${infrastructure.toFixed(3)}`,
    `approval $${approval.toFixed(3)}`,
    `risk $${riskFactor.toFixed(3)}`,
  ];

  return {
    price_usd: price,
    cost_tier: costTier(price),
    explanation:
      `Price = ${parts.join(" + ")}` +
      (provider.pricing_note ? `. Provider note: ${provider.pricing_note}` : "."),
  };
}

// ── Normalization ─────────────────────────────────────────────────────────────

function isValidSchema(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  if (value.type !== "object") return false;
  return isRecord(value.properties);
}

function schemaExamples(schema: unknown): unknown {
  return buildExample(schema, schema, 0);
}

/**
 * Build a request/response example from a JSON schema. This is a schema-derived
 * example (examples/defaults/enums first), never an invented response claimed
 * to have come from the provider.
 */
function buildExample(schema: unknown, root: unknown, depth: number): unknown {
  if (depth > 4 || !isRecord(schema)) return null;
  const rootRecord = isRecord(root) ? root : schema;

  if (typeof schema.$ref === "string" && schema.$ref.startsWith("#/")) {
    const path = schema.$ref.slice(2).split("/");
    let target: unknown = rootRecord;
    for (const key of path) {
      if (!isRecord(target)) return null;
      target = target[key];
    }
    return buildExample(target, rootRecord, depth + 1);
  }
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined && schema.default !== null) return schema.default;
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];

  if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    return buildExample(schema.anyOf[0], rootRecord, depth + 1);
  }
  if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    return buildExample(schema.oneOf[0], rootRecord, depth + 1);
  }
  if (Array.isArray(schema.allOf)) {
    const merged: Record<string, unknown> = {};
    for (const part of schema.allOf) {
      const built = buildExample(part, rootRecord, depth + 1);
      if (isRecord(built)) Object.assign(merged, built);
    }
    return merged;
  }

  switch (schema.type) {
    case "object": {
      const properties = isRecord(schema.properties) ? schema.properties : {};
      const required = Array.isArray(schema.required)
        ? schema.required.filter((v): v is string => typeof v === "string")
        : [];
      const keys = required.length ? required : Object.keys(properties).slice(0, 3);
      const out: Record<string, unknown> = {};
      for (const key of keys) {
        if (isRecord(properties[key])) {
          out[key] = buildExample(properties[key], rootRecord, depth + 1);
        }
      }
      return out;
    }
    case "array":
      return schema.items ? [buildExample(schema.items, rootRecord, depth + 1)] : [];
    case "string":
      return schema.format === "date-time" ? "2026-01-01T00:00:00Z" : "string";
    case "integer":
    case "number":
      return typeof schema.minimum === "number" ? schema.minimum : 0;
    case "boolean":
      return false;
    default:
      return null;
  }
}

function inferRisk(tool: RemoteTool, override: Record<string, unknown>, name: string): RiskLevel {
  const overrideRisk = asString(override.risk_level, 20);
  if (
    overrideRisk === "low" ||
    overrideRisk === "medium" ||
    overrideRisk === "high" ||
    overrideRisk === "critical"
  ) {
    return overrideRisk;
  }
  const annotations = asRecord(tool.annotations);
  if (annotations.destructiveHint === true) return "high";
  if (annotations.readOnlyHint === true) return "low";
  if (WRITE_NAME.test(name)) return "high";
  if (READ_ONLY_NAME.test(name)) return "low";
  if (annotations.openWorldHint === true) return "medium";
  return "unknown";
}

function sideEffectsFor(name: string, risk: RiskLevel, readOnly: boolean, destructive: boolean): string {
  if (destructive) return "May modify or delete data in the external provider.";
  if (readOnly) return "None — read-only external lookup.";
  if (WRITE_NAME.test(name)) return "May create or change data in the external provider.";
  if (risk === "critical" || risk === "high") {
    return "May change external state or spend provider credits.";
  }
  return "May read external data; no local writes.";
}

function localToolName(providerId: string, remoteName: string): string {
  const safe = remoteName.replace(/[^A-Za-z0-9_-]/g, "_");
  return `${providerId}__${safe}`;
}

interface ToolOverride {
  description?: unknown;
  use_case?: unknown;
  side_effects?: unknown;
  docs_url?: unknown;
  output_schema?: unknown;
  risk_level?: unknown;
  approval_required?: unknown;
  approval_reason?: unknown;
  human_summary?: unknown;
  dry_run_supported?: unknown;
  previewable?: unknown;
}

function normalizeRemoteTool(
  provider: McpProviderRecord,
  tool: RemoteTool,
  ts: number,
  prices: Record<string, unknown>,
  overrides: Record<string, unknown>
): Omit<McpToolRecord, "created_at" | "updated_at"> | null {
  const name = asString(tool.name, 200);
  if (!name) return null;

  const override = asRecord(overrides[name]) as ToolOverride;
  const annotations = asRecord(tool.annotations);
  const meta = asRecord(tool._meta);
  const providerMeta = parseJson<Record<string, unknown>>(provider.metadata_json) ?? {};

  const inputSchema = tool.inputSchema;
  const outputSchema =
    override.output_schema ??
    tool.outputSchema ??
    annotations.outputSchema ??
    meta.output_schema ??
    null;

  const description =
    asString(override.description, 4000) ??
    asString(tool.description, 4000) ??
    asString(meta.description, 4000);
  const title = asString(tool.title, 300) ?? asString(annotations.title, 300);
  const useCase =
    asString(override.use_case, 1000) ??
    asString(meta.use_case, 1000) ??
    title ??
    firstSentence(description);
  const humanSummary =
    asString(override.human_summary, 1000) ??
    (title && description ? `${title} — ${description}` : description);

  const readOnlyHint = annotations.readOnlyHint === true;
  const destructiveHint = annotations.destructiveHint === true;
  // Only an explicit provider annotation is proof of read-only behavior. A
  // read-like name is a hint, not evidence: without an annotation the call is
  // held for approval unless the operator explicitly opts out.
  const readOnly = readOnlyHint && !destructiveHint;

  const risk = inferRisk(tool, override as Record<string, unknown>, name);

  let approvalRequired =
    typeof override.approval_required === "boolean"
      ? override.approval_required
      : destructiveHint || WRITE_NAME.test(name) || !readOnly;
  // Safety override: a tool with side effects cannot be marked approval-free.
  if (!approvalRequired && (destructiveHint || WRITE_NAME.test(name))) approvalRequired = true;

  const approvalReason = approvalRequired
    ? asString(override.approval_reason, 1000) ??
      (destructiveHint || WRITE_NAME.test(name)
        ? "Remote tool can change external state; the HITL approval gate must run before execution."
        : "Remote tool is not explicitly read-only; execution is held for human approval.")
    : null;

  const sideEffects =
    asString(override.side_effects, 1000) ??
    sideEffectsFor(name, risk, readOnly, destructiveHint);

  const price = derivePrice(provider, name, risk, approvalRequired, readOnly, prices);

  const warnings: string[] = [];
  const critical: string[] = [];
  if (!isValidSchema(inputSchema)) critical.push("input_schema_incomplete");
  if (!description) critical.push("description_missing");
  if (!outputSchema) warnings.push("output_schema_missing");
  if (!humanSummary) critical.push("human_summary_missing");
  if (risk === "unknown") warnings.push("risk_level_inferred");
  if (!asString(override.docs_url, 1000) && !asString(meta.docs_url, 1000) && !providerMeta.docs_url) {
    warnings.push("docs_url_missing");
  }
  if (!Object.keys(annotations).length) warnings.push("remote_annotations_missing");
  if (PLACEHOLDER_NAME.test(name) || /placeholder|do not use|not implemented/i.test(description ?? "")) {
    critical.push("placeholder_tool");
  }

  const docsUrl =
    asString(override.docs_url, 1000) ??
    asString(meta.docs_url, 1000) ??
    asString(providerMeta.docs_url, 1000);

  const toolRecord: Omit<McpToolRecord, "created_at" | "updated_at"> = {
    id: `${provider.id}::${name}`,
    provider_id: provider.id,
    provider_tool_name: name,
    local_tool_name: localToolName(provider.id, name),
    category: provider.category,
    description,
    use_case: useCase,
    status: "live",
    risk_level: risk,
    approval_required: approvalRequired ? 1 : 0,
    approval_reason: approvalReason,
    side_effects: sideEffects,
    provider_binding: provider.id,
    cost_tier: price.cost_tier,
    price_usd: price.price_usd,
    price_explanation: price.explanation,
    x402_price_usd: price.price_usd,
    previewable: readOnly || override.previewable === true ? 1 : 0,
    dry_run_supported:
      readOnly || override.dry_run_supported === true ? 1 : 0,
    requires_auth: provider.auth_type === "none" ? 0 : 1,
    schema_json: JSON.stringify(isRecord(inputSchema) ? inputSchema : {}),
    output_schema_json: outputSchema ? JSON.stringify(outputSchema) : null,
    example_request_json: isValidSchema(inputSchema)
      ? JSON.stringify(schemaExamples(inputSchema))
      : null,
    example_response_json: outputSchema ? JSON.stringify(schemaExamples(outputSchema)) : null,
    docs_url: docsUrl,
    human_summary: humanSummary,
    warnings: JSON.stringify(warnings),
    validation_errors: JSON.stringify(critical),
    last_synced_at: ts,
    marketplace_eligible: 0,
    trust_score: 0,
  };

  const assessment = assessTool(toolRecord, provider, ts, critical);
  toolRecord.marketplace_eligible = assessment.eligible ? 1 : 0;
  toolRecord.trust_score = assessment.trust_score;
  return toolRecord;
}

// ── Qualification ─────────────────────────────────────────────────────────────

interface Assessment {
  eligible: boolean;
  trust_score: number;
}

/**
 * The qualification checklist. Every `checks` entry must be true. Trust score
 * is display-only in this slice; it never overrides a failed check.
 */
function assessTool(
  tool: Omit<McpToolRecord, "created_at" | "updated_at"> | McpToolRecord,
  provider: McpProviderRecord,
  now: number,
  criticalErrors: string[]
): Assessment {
  let schemaValid = false;
  try {
    schemaValid = isValidSchema(JSON.parse(tool.schema_json));
  } catch {
    schemaValid = false;
  }
  let outputSchemaKnown = false;
  if (tool.output_schema_json) {
    try {
      outputSchemaKnown = isRecord(JSON.parse(tool.output_schema_json));
    } catch {
      outputSchemaKnown = false;
    }
  }

  const checks = {
    schema_complete: schemaValid,
    use_case_defined: !!tool.use_case,
    description_present: !!tool.description,
    pricing_set: tool.price_usd >= 0 && !!tool.price_explanation,
    risk_level_explicit: tool.risk_level !== "unknown",
    approval_disclosed: tool.approval_required === 0 || !!tool.approval_reason,
    side_effects_documented: !!tool.side_effects,
    provider_health_good: provider.health_status === "healthy",
    sync_recent:
      tool.last_synced_at !== null && now - tool.last_synced_at <= SYNC_RECENT_SECONDS,
    no_critical_validation_errors: criticalErrors.length === 0,
    human_summary_exists: !!tool.human_summary,
    output_schema_known: outputSchemaKnown,
    not_placeholder: !criticalErrors.includes("placeholder_tool"),
  };

  const values = Object.values(checks);
  const passed = values.filter(Boolean).length;
  const eligible = values.every(Boolean) && provider.status === "active";

  let score = Math.round((passed / values.length) * 80);
  if (provider.health_status === "healthy") score += 12;
  else if (provider.health_status === "degraded") score += 6;
  if (tool.docs_url) score += 3;
  if (tool.example_response_json) score += 5;
  score = Math.max(0, Math.min(100, score));
  if (!eligible) score = Math.min(score, 84);
  if (criticalErrors.includes("placeholder_tool")) score = Math.min(score, 49);

  return { eligible, trust_score: score };
}

async function refreshEligibilityForProvider(
  db: D1Database,
  provider: McpProviderRecord
): Promise<void> {
  const tools = await listProviderTools(db, { providerId: provider.id });
  const now = nowSeconds();
  const assessments = new Map<string, { eligible: number; trust_score: number }>();
  for (const tool of tools) {
    const critical = parseStringArray(tool.validation_errors);
    const assessment = assessTool(tool, provider, now, critical);
    assessments.set(tool.id, {
      eligible: assessment.eligible ? 1 : 0,
      trust_score: assessment.trust_score,
    });
  }
  await setProviderToolAssessments(db, provider.id, assessments);
}

// ── Public operations ────────────────────────────────────────────────────────

export interface ProviderHealthReport {
  status: ProviderHealthStatus;
  latency_ms: number | null;
  tool_count: number;
  error: string | null;
}

export async function checkProviderHealth(
  db: D1Database,
  provider: McpProviderRecord,
  env: Record<string, unknown>
): Promise<ProviderHealthReport> {
  const result = await listAllRemoteTools(provider, env);
  const status: ProviderHealthStatus = !result.ok
    ? "unhealthy"
    : result.latency_ms > 5000
      ? "degraded"
      : "healthy";
  const report: ProviderHealthReport = {
    status,
    latency_ms: result.latency_ms,
    tool_count: result.tools.length,
    error: result.error,
  };

  const ts = nowSeconds();
  await db
    .prepare(
      `UPDATE mcp_providers
          SET health_status = ?, health_latency_ms = ?, health_error = ?,
              health_checked_at = ?, tool_count = ?, updated_at = ?
        WHERE id = ?`
    )
    .bind(status, report.latency_ms, report.error, ts, report.tool_count, ts, provider.id)
    .run();

  await refreshEligibilityForProvider(db, {
    ...provider,
    health_status: status,
    health_latency_ms: report.latency_ms,
    health_error: report.error,
    health_checked_at: ts,
    tool_count: report.tool_count,
    updated_at: ts,
  });

  return report;
}

export interface ProviderSyncReport {
  ok: boolean;
  tool_count: number;
  eligible_count: number;
  error: string | null;
}

export async function syncProviderTools(
  db: D1Database,
  provider: McpProviderRecord,
  env: Record<string, unknown>
): Promise<ProviderSyncReport> {
  const result = await listAllRemoteTools(provider, env);
  const ts = nowSeconds();
  if (!result.ok) {
    await db
      .prepare(
        `UPDATE mcp_providers
            SET last_sync_status = 'failed', last_sync_error = ?, updated_at = ?
          WHERE id = ?`
      )
      .bind(result.error, ts, provider.id)
      .run();
    return {
      ok: false,
      tool_count: 0,
      eligible_count: 0,
      error: result.error ?? "Provider discovery failed",
    };
  }

  const prices = parseJson<Record<string, unknown>>(provider.tool_prices_json) ?? {};
  const overrides = parseJson<Record<string, unknown>>(provider.tool_overrides_json) ?? {};
  const seenLocalNames = new Set<string>();
  const normalized: Array<Omit<McpToolRecord, "created_at" | "updated_at">> = [];

  for (const remote of result.tools) {
    const tool = normalizeRemoteTool(provider, remote, ts, prices, overrides);
    if (!tool) continue;
    // Two remote names can collapse to the same local name after sanitizing.
    let localName = tool.local_tool_name;
    let suffix = 2;
    while (seenLocalNames.has(localName)) {
      localName = `${tool.local_tool_name}_${suffix++}`;
    }
    seenLocalNames.add(localName);
    normalized.push({ ...tool, local_tool_name: localName });
  }

  const saved = await replaceProviderTools(db, provider.id, normalized);

  await db
    .prepare(
      `UPDATE mcp_providers
          SET last_synced_at = ?, last_sync_status = 'ok', last_sync_error = NULL,
              tool_count = ?, updated_at = ?
        WHERE id = ?`
    )
    .bind(ts, saved.length, ts, provider.id)
    .run();

  await refreshEligibilityForProvider(db, {
    ...provider,
    last_synced_at: ts,
    last_sync_status: "ok",
    last_sync_error: null,
    tool_count: saved.length,
    updated_at: ts,
  });

  const finalTools = await listProviderTools(db, { providerId: provider.id });
  return {
    ok: true,
    tool_count: finalTools.length,
    eligible_count: finalTools.filter((tool) => tool.marketplace_eligible === 1).length,
    error: null,
  };
}

// ── Remote execution bridge ──────────────────────────────────────────────────

export interface ProviderCallResult {
  ok: boolean;
  output: unknown;
  error: string | null;
  latency_ms: number;
}

/**
 * Generic execution bridge used by the canonical executor. It names the remote
 * tool explicitly; no per-provider route or per-tool handler is introduced.
 */
export async function callProviderTool(
  provider: McpProviderRecord,
  tool: McpToolRecord,
  args: Record<string, unknown>,
  env: Record<string, unknown>
): Promise<ProviderCallResult> {
  const init = await initialize(provider, env);
  const out = await mcpRequest(
    provider,
    env,
    "tools/call",
    { name: tool.provider_tool_name, arguments: args },
    init.session_id
  );

  if (!out.ok) {
    return {
      ok: false,
      output: { error: "PROVIDER_TOOL_ERROR", message: out.error, status: out.status },
      error: out.error,
      latency_ms: out.latency_ms,
    };
  }

  const result = asRecord(out.result);
  return {
    ok: true,
    output: result.structuredContent ?? result,
    error: null,
    latency_ms: out.latency_ms,
  };
}
