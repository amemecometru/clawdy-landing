/**
 * Marketplace catalog — the read-only storefront over qualified provider tools.
 *
 *   GET /api/v1/marketplace/tools
 *   GET /api/v1/marketplace/tools/:id
 *
 * Hard visibility rule: a row is returned only when
 * marketplace_eligible = 1 AND status = 'live'. Qualification is checked at
 * sync/health time; this endpoint never publishes a below-eligible tool.
 *
 * Browsing is public. Execution is not: every call still goes through /mcp/v1
 * with session auth, the x402 price gate and the HITL approval gate.
 */

import { Hono } from "hono";
import { getProvider, type McpProviderRecord, type McpToolRecord } from "./mcp-providers";
import { getProviderTool, listProviderTools } from "./discovery";

export interface MarketplaceEnv {
  DB: D1Database;
}

const RISK_LEVELS = new Set(["low", "medium", "high", "critical", "unknown"]);

function parseJson(value: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function parseArray(value: string | null): string[] {
  const parsed = parseJson(value);
  return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
}

function parseBool(value: string | undefined): boolean | null {
  if (value === undefined || value === "") return null;
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  return null;
}

function parseNumber(value: string | undefined): number | null {
  if (value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function certification(trustScore: number): string {
  if (trustScore >= 85) return "marketplace_ready";
  if (trustScore >= 70) return "certified";
  if (trustScore >= 50) return "beta";
  return "prototype";
}

function publicTool(tool: McpToolRecord, provider: McpProviderRecord | null) {
  return {
    id: tool.id,
    provider_id: tool.provider_id,
    provider_name: provider?.name ?? tool.provider_id,
    provider_health: provider?.health_status ?? "unknown",
    provider_tool_name: tool.provider_tool_name,
    local_tool_name: tool.local_tool_name,
    category: tool.category,
    description: tool.description,
    use_case: tool.use_case,
    status: tool.status,
    risk_level: tool.risk_level,
    approval_required: tool.approval_required === 1,
    approval_reason: tool.approval_reason,
    side_effects: tool.side_effects,
    provider_binding: tool.provider_binding,
    cost_tier: tool.cost_tier,
    price_usd: tool.price_usd,
    price_explanation: tool.price_explanation,
    x402_price_usd: tool.x402_price_usd,
    previewable: tool.previewable === 1,
    dry_run_supported: tool.dry_run_supported === 1,
    requires_auth: tool.requires_auth === 1,
    input_schema: parseJson(tool.schema_json),
    output_schema: parseJson(tool.output_schema_json),
    example_request: parseJson(tool.example_request_json),
    example_response: parseJson(tool.example_response_json),
    docs_url: tool.docs_url,
    human_summary: tool.human_summary,
    warnings: parseArray(tool.warnings),
    validation_errors: parseArray(tool.validation_errors),
    last_synced_at: tool.last_synced_at,
    marketplace_eligible: tool.marketplace_eligible === 1,
    trust_score: tool.trust_score,
    certification_level: certification(tool.trust_score),
  };
}

function matches(tool: McpToolRecord, filters: {
  q: string | null;
  category: string | null;
  provider: string | null;
  risk: string | null;
  approval: boolean | null;
  minTrust: number | null;
  minPrice: number | null;
  maxPrice: number | null;
}): boolean {
  if (filters.category && tool.category !== filters.category) return false;
  if (filters.provider && tool.provider_id !== filters.provider) return false;
  if (filters.risk && tool.risk_level !== filters.risk) return false;
  if (filters.approval !== null && (tool.approval_required === 1) !== filters.approval) return false;
  if (filters.minTrust !== null && tool.trust_score < filters.minTrust) return false;
  if (filters.minPrice !== null && tool.price_usd < filters.minPrice) return false;
  if (filters.maxPrice !== null && tool.price_usd > filters.maxPrice) return false;
  if (filters.q) {
    const needle = filters.q.toLowerCase();
    const haystack = [
      tool.local_tool_name,
      tool.provider_tool_name,
      tool.description,
      tool.use_case,
      tool.human_summary,
      tool.provider_id,
      tool.category,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(needle)) return false;
  }
  return true;
}

const marketplace = new Hono<{ Bindings: MarketplaceEnv }>();

marketplace.get("/tools", async (c) => {
  const risk = c.req.query("risk_level") ?? c.req.query("risk") ?? null;
  if (risk && !RISK_LEVELS.has(risk)) {
    return c.json({ error: "risk_level must be low, medium, high, critical or unknown" }, 400);
  }

  const approval = parseBool(c.req.query("approval_required") ?? c.req.query("approval"));
  if (
    (c.req.query("approval_required") ?? c.req.query("approval")) !== undefined &&
    approval === null
  ) {
    return c.json({ error: "approval_required must be true or false" }, 400);
  }

  const filters = {
    q: c.req.query("q") ?? c.req.query("search") ?? null,
    category: c.req.query("category") ?? null,
    provider: c.req.query("provider") ?? null,
    risk,
    approval,
    minTrust: parseNumber(c.req.query("min_trust") ?? c.req.query("trust_min")),
    minPrice: parseNumber(c.req.query("min_price")),
    maxPrice: parseNumber(c.req.query("max_price") ?? c.req.query("price_max") ?? c.req.query("price")),
  };

  const rows = await listProviderTools(c.env.DB, { liveOnly: true });
  const visible = rows.filter((row) => row.marketplace_eligible === 1 && matches(row, filters));

  const providers = new Map<string, McpProviderRecord | null>();
  for (const row of visible) {
    if (!providers.has(row.provider_id)) {
      providers.set(row.provider_id, await getProvider(c.env.DB, row.provider_id));
    }
  }

  return c.json({
    tools: visible.map((row) => publicTool(row, providers.get(row.provider_id) ?? null)),
    count: visible.length,
    filters,
    visible_only: "marketplace_eligible = true AND status = live",
    generated_at: Date.now(),
  });
});

marketplace.get("/tools/:id", async (c) => {
  const tool = await getProviderTool(c.env.DB, c.req.param("id"));
  if (!tool || tool.marketplace_eligible !== 1 || tool.status !== "live") {
    return c.json({ error: "Tool not found in the marketplace" }, 404);
  }
  const provider = await getProvider(c.env.DB, tool.provider_id);
  return c.json({
    tool: publicTool(tool, provider),
    execution: {
      surface: "/mcp/v1",
      method: "tools/call",
      name: tool.local_tool_name,
      session_required: true,
      price_usd: tool.x402_price_usd,
      approval_required: tool.approval_required === 1,
      approval_reason: tool.approval_reason,
    },
    generated_at: Date.now(),
  });
});

export default marketplace;
