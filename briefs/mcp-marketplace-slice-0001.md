Instruction: MCP Marketplace - Slice 01, One-Provider Proof - FINAL
For: opencode, in ~/clawdy-landing
Date: Nov 3, 2026
Status: This slice replaces the full marketplace build as the next step.
Do NOT build the full catalog first. Build this proof, then stop
for a go / no-go decision based on a real paid call.
GOAL:
Prove one external MCP provider, end to end, through the existing
Clawdy safety model. One provider, one category, 5-10 real tools.
No marketplace store, no provider fleet, no scoring engine yet.
Source of truth - do not drift
Canonical execution and runtime layer, authoritative contract for
tool listing, MCP execution, executor behavior, route composition:
worker/api/tools.ts
worker/api/mcp.ts
worker/api/executor.ts
worker/index.ts
Touch these only at the exact integration points needed to expose
provider-derived tool metadata and marketplace routes. Do NOT
replace or redesign them broadly. DO NOT REWRITE the runtime model (These files are WATCHED CLOSELY),
approval flow, x402 flow, or task queue logic.
Safety rules - non-negotiable
No external MCP tool executes without platform-level session auth.
No tool with real-world side effects or spend bypasses the task
   approval flow.
No price-bearing tool is active without x402 or equivalent
   monetization support.
No marketplace tool is shown without valid metadata and
   qualification.
No provider-discovered tool is treated as a custom route; it must
   flow through the platform's canonical execution surface.
The external provider registry is a broker/adaptor layer only.
   It must not replace the core runtime logic.
Build - Slice 01 only
Provider registry, new file worker/api/mcp-providers.ts:
GET /api/v1/mcp/providers
POST /api/v1/mcp/providers
GET /api/v1/mcp/providers/:id
POST /api/v1/mcp/providers/:id/health
POST /api/v1/mcp/providers/:id/sync
POST /api/v1/mcp/providers/:id/refresh
   Register ONE provider only. Manage metadata and live sync state.
Discovery and normalization, new file worker/api/discovery.ts:
Remote MCP introspection via tools/list, for that one provider.
Normalize remote schema into the platform internal tool format.
Map, per tool: provider_id, provider_tool_name,
     local_tool_name, category, description, use_case, status,
     risk_level, approval_required, approval_reason, side_effects,
     provider_binding, cost_tier, price_usd, x402_price_usd,
     previewable, dry_run_supported, requires_auth, schema_json,
     output_schema_json, example_request_json,
     example_response_json, docs_url, human_summary, warnings,
     last_synced_at, marketplace_eligible, trust_score.
Database, new files worker/db/mcp_providers.sql and
   worker/db/mcp_tools.sql, in D1. Required fields: provider_id,
   provider_tool_name, local_tool_name, schema_json, risk_level,
   approval_required, price_usd, marketplace_eligible,
   last_synced_at, status, plus the metadata above needed for
   qualification.
Marketplace catalog, minimal, new file worker/api/marketplace.ts:
GET /api/v1/marketplace/tools
GET /api/v1/marketplace/tools/:id
Filters: category, price, trust score, approval requirement,
     provider, risk level.
Return ONLY tools where marketplace_eligible = true AND
     status = live.
Qualification, checklist only, no scoring engine yet:
   A tool is eligible only if ALL are true: schema complete,
   use_case defined, description present, pricing set and
   explainable, risk level explicit, approval requirement disclosed,
   side effects documented, provider health good, sync recent,
   no unresolved critical validation errors, human summary exists,
   output schema known, not a fake or placeholder tool.
   Trust score 0-100, for display only in this slice:
   85+ marketplace_ready, 70-84 certified, 50-69 beta, below 50
   prototype. Do NOT publish below-eligible tools.
Pricing, per tool, from real cost, not a blanket percentage:
   upstream provider cost + compute + storage/infra + approval
   overhead + risk factor + platform margin.
   Guide ranges: read-only $0 or $0.01; cheap transient
   $0.01-$0.05; standard $0.05-$0.50; premium $0.50-$5;
   high-risk external-write $1-$25+; very high-risk workflow
   $25-$200+. Do NOT expose a tool without price and approval
   metadata.
UI, minimal, shadcn/ui + lucide-react:
   Search, filters above, tool cards showing name, provider,
   price, risk, approval requirement, side effects, trust score,
   human summary. Detail drawer for full schema, examples, and
   approval reasons. No fake buttons, no placeholder cards.
   Approval, pricing, and risk visible BEFORE any run action.
Integration points only
worker/api/tools.ts: extend tool metadata contract to include
  provider-derived fields, keep canonical registry model.
worker/api/mcp.ts: surface provider tools through the normal
  MCP pipe, keep auth, x402, and approval gates.
worker/api/executor.ts: add generic provider tool execution
  bridging where needed, keep central execution pattern.
worker/index.ts: register provider and marketplace routes,
  no one-off custom route per remote tool.
Acceptance criteria - Slice 01
Provider registration works.
Provider health check works.
Provider tool discovery syncs into D1.
Remote schemas normalize into the platform tool format.
Marketplace filtering works.
Only marketplace-eligible, live tools are visible.
Pricing and approval metadata are visible before execution.
/mcp/v1 remains the single execution surface.
Approval + x402 gates remain enforced.
No raw provider tool bypasses the safety model.
One real tool call runs end to end through /mcp/v1, with
  approval and pricing applied, or the slice fails.
Stop point
After Slice 01, STOP. Report: provider, tools synced, one
end-to-end call result, and any paid call. Expand to more
providers only on Malachi's go, based on that result.
Do NOT continue to a full marketplace on this brief alone.
Out of scope:
DO NOT ADD OR DELETE OUT OF SCOPE
More than one provider in this slice.
Full trust-scoring engine, full catalog UI, or provider fleet.
Any push, deploy, or DNS change without Malachi's explicit go.
Any new dependency without Malachi's explicit instruction.
