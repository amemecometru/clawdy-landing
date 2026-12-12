/**
 * External MCP provider registry.
 *
 * A provider is a broker/adaptor record only. It names a remote MCP endpoint,
 * the Worker environment variable that holds its credential, and the live
 * health/sync state. It never becomes a second execution runtime: discovered
 * tools are surfaced through the canonical /mcp/v1 executor.
 *
 * Routes (all session-gated — provider management is an operator action):
 *   GET  /api/v1/mcp/providers
 *   POST /api/v1/mcp/providers
 *   GET  /api/v1/mcp/providers/:id
 *   POST /api/v1/mcp/providers/:id/health
 *   POST /api/v1/mcp/providers/:id/sync
 *   POST /api/v1/mcp/providers/:id/refresh
 */

import { Hono } from "hono";
import { requireSession } from "../lib/require-auth";
import { checkProviderHealth, listProviderTools, syncProviderTools } from "./discovery";

export type ProviderAuthType = "none" | "bearer" | "api_key";
export type ProviderStatus = "active" | "paused" | "disabled";
export type ProviderHealthStatus = "unknown" | "healthy" | "degraded" | "unhealthy";
export type ProviderSyncStatus = "never" | "ok" | "failed";

export interface McpProviderRecord {
  id: string;
  name: string;
  description: string | null;
  endpoint_url: string;
  category: string;
  auth_type: ProviderAuthType;
  auth_header_name: string | null;
  credential_env_var: string | null;
  default_price_usd: number;
  tool_prices_json: string | null;
  tool_overrides_json: string | null;
  pricing_note: string | null;
  status: ProviderStatus;
  health_status: ProviderHealthStatus;
  health_checked_at: number | null;
  health_latency_ms: number | null;
  health_error: string | null;
  last_synced_at: number | null;
  last_sync_status: ProviderSyncStatus;
  last_sync_error: string | null;
  tool_count: number;
  metadata_json: string | null;
  created_at: number;
  updated_at: number;
}

export type RiskLevel = "low" | "medium" | "high" | "critical" | "unknown";
export type ToolStatus = "discovered" | "live" | "disabled" | "retired";

export interface McpToolRecord {
  id: string;
  provider_id: string;
  provider_tool_name: string;
  local_tool_name: string;
  category: string;
  description: string | null;
  use_case: string | null;
  status: ToolStatus;
  risk_level: RiskLevel;
  approval_required: number;
  approval_reason: string | null;
  side_effects: string | null;
  provider_binding: string | null;
  cost_tier: string;
  price_usd: number;
  price_explanation: string | null;
  x402_price_usd: number;
  previewable: number;
  dry_run_supported: number;
  requires_auth: number;
  schema_json: string;
  output_schema_json: string | null;
  example_request_json: string | null;
  example_response_json: string | null;
  docs_url: string | null;
  human_summary: string | null;
  warnings: string | null;
  validation_errors: string | null;
  last_synced_at: number | null;
  marketplace_eligible: number;
  trust_score: number;
  created_at: number;
  updated_at: number;
}

export interface McpProvidersEnv {
  DB: D1Database;
  SESSIONS: KVNamespace;
}

const PROVIDER_COLUMNS =
  "id, name, description, endpoint_url, category, auth_type, auth_header_name, credential_env_var, " +
  "default_price_usd, tool_prices_json, tool_overrides_json, pricing_note, status, health_status, " +
  "health_checked_at, health_latency_ms, health_error, last_synced_at, last_sync_status, " +
  "last_sync_error, tool_count, metadata_json, created_at, updated_at";

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function toProvider(row: Record<string, unknown>): McpProviderRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    endpoint_url: String(row.endpoint_url),
    category: String(row.category ?? "integration"),
    auth_type: String(row.auth_type ?? "none") as ProviderAuthType,
    auth_header_name: (row.auth_header_name as string | null) ?? null,
    credential_env_var: (row.credential_env_var as string | null) ?? null,
    default_price_usd: Number(row.default_price_usd ?? 0),
    tool_prices_json: (row.tool_prices_json as string | null) ?? null,
    tool_overrides_json: (row.tool_overrides_json as string | null) ?? null,
    pricing_note: (row.pricing_note as string | null) ?? null,
    status: String(row.status ?? "active") as ProviderStatus,
    health_status: String(row.health_status ?? "unknown") as ProviderHealthStatus,
    health_checked_at: row.health_checked_at === null ? null : Number(row.health_checked_at),
    health_latency_ms: row.health_latency_ms === null ? null : Number(row.health_latency_ms),
    health_error: (row.health_error as string | null) ?? null,
    last_synced_at: row.last_synced_at === null ? null : Number(row.last_synced_at),
    last_sync_status: String(row.last_sync_status ?? "never") as ProviderSyncStatus,
    last_sync_error: (row.last_sync_error as string | null) ?? null,
    tool_count: Number(row.tool_count ?? 0),
    metadata_json: (row.metadata_json as string | null) ?? null,
    created_at: Number(row.created_at ?? 0),
    updated_at: Number(row.updated_at ?? 0),
  };
}

// ── Provider reads/writes ─────────────────────────────────────────────────────

export async function listProviders(db: D1Database): Promise<McpProviderRecord[]> {
  const result = await db
    .prepare(`SELECT ${PROVIDER_COLUMNS} FROM mcp_providers ORDER BY created_at DESC`)
    .all();
  return (result.results ?? []).map((r) => toProvider(r as Record<string, unknown>));
}

export async function getProvider(db: D1Database, id: string): Promise<McpProviderRecord | null> {
  const row = await db
    .prepare(`SELECT ${PROVIDER_COLUMNS} FROM mcp_providers WHERE id = ? LIMIT 1`)
    .bind(id)
    .first();
  return row ? toProvider(row as Record<string, unknown>) : null;
}

export async function providerCount(db: D1Database): Promise<number> {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM mcp_providers`).first<{ n: number }>();
  return Number(row?.n ?? 0);
}

export interface NewProviderInput {
  id: string;
  name: string;
  description: string | null;
  endpoint_url: string;
  category: string;
  auth_type: ProviderAuthType;
  auth_header_name: string | null;
  credential_env_var: string | null;
  default_price_usd: number;
  tool_prices_json: string | null;
  tool_overrides_json: string | null;
  pricing_note: string | null;
  metadata_json: string | null;
}

export async function createProvider(
  db: D1Database,
  input: NewProviderInput
): Promise<McpProviderRecord> {
  const ts = nowSeconds();
  await db
    .prepare(
      `INSERT INTO mcp_providers
         (id, name, description, endpoint_url, category, auth_type, auth_header_name,
          credential_env_var, default_price_usd, tool_prices_json, tool_overrides_json,
          pricing_note, status, health_status, last_sync_status, tool_count,
          metadata_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 'unknown', 'never', 0, ?, ?, ?)`
    )
    .bind(
      input.id,
      input.name,
      input.description,
      input.endpoint_url,
      input.category,
      input.auth_type,
      input.auth_header_name,
      input.credential_env_var,
      input.default_price_usd,
      input.tool_prices_json,
      input.tool_overrides_json,
      input.pricing_note,
      input.metadata_json,
      ts,
      ts
    )
    .run();
  return (await getProvider(db, input.id))!;
}

export async function updateProviderHealth(
  db: D1Database,
  id: string,
  health: {
    status: ProviderHealthStatus;
    latency_ms: number | null;
    error: string | null;
    tool_count?: number;
  }
): Promise<McpProviderRecord | null> {
  await db
    .prepare(
      `UPDATE mcp_providers
          SET health_status = ?,
              health_latency_ms = ?,
              health_error = ?,
              health_checked_at = ?,
              tool_count = COALESCE(?, tool_count),
              updated_at = ?
        WHERE id = ?`
    )
    .bind(
      health.status,
      health.latency_ms,
      health.error,
      nowSeconds(),
      health.tool_count ?? null,
      nowSeconds(),
      id
    )
    .run();
  return getProvider(db, id);
}

export async function updateProviderSync(
  db: D1Database,
  id: string,
  sync: { status: "ok" | "failed"; error: string | null; tool_count: number }
): Promise<McpProviderRecord | null> {
  const ts = nowSeconds();
  await db
    .prepare(
      `UPDATE mcp_providers
          SET last_synced_at = ?,
              last_sync_status = ?,
              last_sync_error = ?,
              tool_count = ?,
              updated_at = ?
        WHERE id = ?`
    )
    .bind(ts, sync.status, sync.error, sync.tool_count, ts, id)
    .run();
  return getProvider(db, id);
}

// ── Routes ────────────────────────────────────────────────────────────────────

const providers = new Hono<{ Bindings: McpProvidersEnv }>();

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringField(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function slugId(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function parsePrice(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

providers.get("/providers", requireSession, async (c) => {
  const rows = await listProviders(c.env.DB);
  return c.json({ providers: rows, count: rows.length });
});

providers.post("/providers", requireSession, async (c) => {
  const raw = asRecord(await c.req.json().catch(() => null));

  // Secrets never enter the registry. Only the env-var name that holds one.
  if (raw.auth_token || raw.token || raw.secret || raw.api_key) {
    return c.json(
      { error: "Do not send provider secrets. Store the credential as a Worker secret and send credential_env_var." },
      400
    );
  }

  if ((await providerCount(c.env.DB)) >= 1) {
    return c.json(
      { error: "Slice 01 supports one provider. Delete or reuse the registered provider before adding another." },
      409
    );
  }

  const name = stringField(raw.name, 120);
  if (!name) return c.json({ error: "name is required" }, 400);

  const endpoint = stringField(raw.endpoint_url ?? raw.url, 500);
  if (!endpoint) return c.json({ error: "endpoint_url is required" }, 400);
  let parsedEndpoint: URL;
  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    return c.json({ error: "endpoint_url must be a valid URL" }, 400);
  }
  const isLocal = parsedEndpoint.hostname === "localhost" || parsedEndpoint.hostname === "127.0.0.1";
  if (parsedEndpoint.protocol !== "https:" && !(parsedEndpoint.protocol === "http:" && isLocal)) {
    return c.json({ error: "endpoint_url must use https (http is allowed for localhost only)" }, 400);
  }

  const suppliedId = stringField(raw.id, 64);
  const id = slugId(suppliedId ?? name);
  if (!id) return c.json({ error: "id must contain letters or numbers" }, 400);
  if (await getProvider(c.env.DB, id)) return c.json({ error: "provider id already exists" }, 409);

  const authType = (stringField(raw.auth_type, 20) ?? "none") as ProviderAuthType;
  if (!["none", "bearer", "api_key"].includes(authType)) {
    return c.json({ error: "auth_type must be none, bearer or api_key" }, 400);
  }
  const credentialEnvVar = stringField(raw.credential_env_var, 120);
  if (authType !== "none" && !credentialEnvVar) {
    return c.json({ error: "credential_env_var is required when auth_type is not none" }, 400);
  }

  const defaultPrice = parsePrice(raw.default_price_usd ?? 0);
  if (defaultPrice === null) return c.json({ error: "default_price_usd must be a non-negative number" }, 400);

  const toolPrices = asRecord(raw.tool_prices);
  const toolOverrides = asRecord(raw.tool_overrides);
  for (const [toolName, value] of Object.entries(toolPrices)) {
    if (parsePrice(value) === null) {
      return c.json({ error: `tool_prices.${toolName} must be a non-negative number` }, 400);
    }
  }

  const provider = await createProvider(c.env.DB, {
    id,
    name,
    description: stringField(raw.description, 1000),
    endpoint_url: parsedEndpoint.toString(),
    category: slugId(stringField(raw.category, 80) ?? "integration") || "integration",
    auth_type: authType,
    auth_header_name:
      authType === "api_key" ? stringField(raw.auth_header_name, 120) ?? "X-API-Key" : null,
    credential_env_var: authType === "none" ? null : credentialEnvVar,
    default_price_usd: defaultPrice,
    tool_prices_json: Object.keys(toolPrices).length ? JSON.stringify(toolPrices) : null,
    tool_overrides_json: Object.keys(toolOverrides).length ? JSON.stringify(toolOverrides) : null,
    pricing_note: stringField(raw.pricing_note, 1000),
    metadata_json: Object.keys(asRecord(raw.metadata)).length ? JSON.stringify(asRecord(raw.metadata)) : null,
  });

  return c.json({ provider }, 201);
});

providers.get("/providers/:id", requireSession, async (c) => {
  const provider = await getProvider(c.env.DB, c.req.param("id") ?? "");
  if (!provider) return c.json({ error: "Provider not found" }, 404);
  const tools = await listProviderTools(c.env.DB, { providerId: provider.id });
  return c.json({ provider, tools, count: tools.length });
});

providers.post("/providers/:id/health", requireSession, async (c) => {
  const provider = await getProvider(c.env.DB, c.req.param("id") ?? "");
  if (!provider) return c.json({ error: "Provider not found" }, 404);
  const env = c.env as unknown as Record<string, unknown>;
  const health = await checkProviderHealth(c.env.DB, provider, env);
  const updated = await getProvider(c.env.DB, provider.id);
  return c.json({ provider: updated, health }, health.status === "healthy" ? 200 : 502);
});

providers.post("/providers/:id/sync", requireSession, async (c) => {
  const provider = await getProvider(c.env.DB, c.req.param("id") ?? "");
  if (!provider) return c.json({ error: "Provider not found" }, 404);
  if (provider.status !== "active") return c.json({ error: `Provider is ${provider.status}` }, 409);
  const env = c.env as unknown as Record<string, unknown>;
  const sync = await syncProviderTools(c.env.DB, provider, env);
  const updated = await getProvider(c.env.DB, provider.id);
  if (!sync.ok) return c.json({ provider: updated, sync }, 502);
  return c.json({ provider: updated, sync });
});

providers.post("/providers/:id/refresh", requireSession, async (c) => {
  const provider = await getProvider(c.env.DB, c.req.param("id") ?? "");
  if (!provider) return c.json({ error: "Provider not found" }, 404);
  if (provider.status !== "active") return c.json({ error: `Provider is ${provider.status}` }, 409);
  const env = c.env as unknown as Record<string, unknown>;
  const health = await checkProviderHealth(c.env.DB, provider, env);
  let sync: Awaited<ReturnType<typeof syncProviderTools>> | null = null;
  if (health.status === "healthy" || health.status === "degraded") {
    const fresh = (await getProvider(c.env.DB, provider.id)) ?? provider;
    sync = await syncProviderTools(c.env.DB, fresh, env);
  }
  const updated = await getProvider(c.env.DB, provider.id);
  const ok = health.status !== "unhealthy" && (sync?.ok ?? false);
  return c.json({ provider: updated, health, sync }, ok ? 200 : 502);
});

export default providers;
