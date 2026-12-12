# Session 2 Handoff — External MCP Marketplace

**Status: Session 1 is complete and awaiting Malachi’s review/approval.**
Do not begin Session 2 implementation until that approval is explicit.

Read this file first next session, then re-read:

- `mcp-marketplace-slice-0001.md` — Session 1 scope
- `gated-execution-marketplace-api-and-ui.md` — Session 2 scope
- the four watched runtime files listed below

---

## 1. What Session 1 proved

A real, keyless external provider was taken from discovery to paid, approved,
provider-backed execution through the canonical `/mcp/v1` path.

**Provider used:** `https://www.theaimeters.com/mcp`

Meteosource was rejected for the proof because `tools/call` requires a
Meteosource API key. TheAIMeters exposes 5 real read-only tools with annotations
and output schemas, and works without credentials.

**Tools discovered:** `list_meters`, `get_meter`, `search_meters`,
`get_methodology`, `get_sources`

**Verified in an ad-hoc end-to-end harness:**

- provider registered through the operator API
- second provider rejected with `409`
- raw secret in the create request rejected with `400`
- health check: `healthy`, 5 tools
- sync: 5 tools, 5 qualified
- marketplace list: 5 tools, one category
- marketplace filter by approval + price
- marketplace detail includes input/output schema and execution metadata
- MCP `tools/list` exposes all 5 provider tools
- priced call without payment returns `402` with the correct atomic amount
  (`$0.05` → `50000`)
- `search_meters` was deliberately configured to require HITL:
  pending task → approve → execute → real provider response
- annotated read-only `list_meters` executed directly through `/mcp/v1`

The harness lived at `/tmp/marketplace-e2e.mts`; it is **not committed**. Adding
a durable repo test is a Session 2 task.

---

## 2. Memory: important endpoints

All operator endpoints require a signed-in session.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/v1/mcp/providers` | Register the single provider. No raw secrets; send `credential_env_var` only. |
| `GET` | `/api/v1/mcp/providers` | List registered providers. |
| `GET` | `/api/v1/mcp/providers/:id` | Provider + normalized tool rows. |
| `POST` | `/api/v1/mcp/providers/:id/health` | Live discovery health check + eligibility refresh. |
| `POST` | `/api/v1/mcp/providers/:id/sync` | Discover, normalize, upsert tools, refresh eligibility. |
| `POST` | `/api/v1/mcp/providers/:id/refresh` | Health check then sync when healthy/degraded. |
| `GET` | `/api/v1/marketplace/tools` | Public qualified catalog. Supports `q`, `category`, `provider`, `risk_level`, `approval_required`, `min_price`, `max_price`, `min_trust`. |
| `GET` | `/api/v1/marketplace/tools/:id` | Public detail for one eligible tool. ID format: `providerId::remoteToolName`. |
| `POST` | `/mcp/v1` | Canonical JSON-RPC. `tools/list` is public; `tools/call` requires session + x402 + HITL. |
| `POST` | `/api/v1/tasks/:id/approve` | Operator approval. |
| `POST` | `/api/v1/tasks/:id/reject` | Operator rejection. |
| `POST` | `/api/v1/tasks/:id/execute` | Execute an approved task with the approving operator’s context. |

### Create-provider shape

```json
{
  "id": "theaimeters",
  "name": "TheAIMeters",
  "description": "Read-only AI impact metrics with cited sources.",
  "category": "ai-metrics",
  "endpoint_url": "https://www.theaimeters.com/mcp",
  "auth_type": "none",
  "default_price_usd": 0.002,
  "tool_prices": { "get_sources": 0.05 },
  "tool_overrides": {
    "search_meters": {
      "approval_required": true,
      "approval_reason": "Operator policy: search requires review."
    }
  },
  "pricing_note": "Keyless public read API; price covers brokerage and compute."
}
```

For credentialed providers use `auth_type: "bearer" | "api_key"` and
`credential_env_var`. Never send the secret itself.

---

## 3. Structured runtime

### Source of truth / integration points

| File | Role |
|---|---|
| `worker/api/tools.ts` | Canonical tool contract. Extended with provider-derived metadata fields and `high` / `very_high` cost tiers. Existing tools/prices/approval unchanged. |
| `worker/api/mcp.ts` | Canonical MCP surface. Loads qualified provider tools, merges them into `tools/list`, prices dynamically, applies the existing payment gate, then the existing HITL gate. |
| `worker/api/executor.ts` | Generic provider bridge in the `default` branch. Resolves local tool → provider + remote name and calls `callProviderTool`. No per-tool branches. |
| `worker/index.ts` | Mounts `/api/v1/mcp` and `/api/v1/marketplace`. |

### Adapter / marketplace files

| File | Role |
|---|---|
| `worker/api/mcp-providers.ts` | Provider records, CRUD read/write helpers, provider routes, secret rejection, one-provider enforcement. |
| `worker/api/discovery.ts` | JSON-RPC initialize + paginated `tools/list`, SSE/JSON parsing, auth header resolution, health, sync, normalization, qualification, pricing, tool DB helpers, execution bridge. |
| `worker/api/marketplace.ts` | Read-only qualified catalog + detail API. Enforces `marketplace_eligible = 1 AND status = 'live'` server-side. |
| `worker/db/mcp_providers.sql` | `mcp_providers` table + indexes. |
| `worker/db/mcp_tools.sql` | `mcp_tools` table + indexes. |
| `worker/db/schema.ts` | Both tables added to `SCHEMA_SQL`; `migrate()` runs on boot. |
| `src/pages/studio/marketplace-page.tsx` | Studio catalog: search, category/risk/approval filters, detail drawer, agent JSON view. |
| `src/pages/studio-page.tsx` | Marketplace nav + route. |

### Database model

- `mcp_providers`: endpoint, category, auth type, credential **env-var name**,
  default price, per-tool price JSON, tool-override JSON, status, health state,
  sync state, tool count.
- `mcp_tools`: normalized remote tool, stable local name
  (`<provider_id>__<remote_name>`), input/output schema, examples, risk,
  approval, side effects, price, eligibility, trust score, sync timestamps.

### Normalization

For each remote tool:

- stable ID: `<provider_id>::<remote_tool_name>`
- stable local name: `<provider_id>__<sanitized_remote_name>`
- input schema required; output schema preserved when present
- examples generated from schema defaults/enums/examples only
- provider annotations, auth requirement, pricing and approval preserved
- risk inferred from override → destructive annotation → read-only annotation →
  write/read name pattern → unknown
- approval required unless explicitly annotated read-only **or** operator opts out
  for a non-write tool
- side effects and approval reason recorded
- qualification checklist and display-only trust score computed

### Qualification gate (implemented)

Every check must pass:

- valid object input schema
- use case defined
- description present
- price + price explanation present
- risk level known
- approval disclosed
- side effects documented
- provider health `healthy`
- sync recent
- no critical validation errors
- human summary present
- output schema known
- not a placeholder
- provider status `active`

Only `marketplace_eligible = 1 AND status = 'live'` rows are returned by the
marketplace API or surfaced on `/mcp/v1`.

### Canonical call order

1. Session authentication
2. x402 payment verification for priced calls
3. idempotent replay lookup
4. HITL interception when approval is required
5. `execute()` dispatch
6. provider bridge for provider tools
7. x402 settlement only after a result exists

The existing gates were not replaced or reordered.

---

## 4. Verification commands

```bash
npx tsc --noEmit          # passes
npm test -- --run         # 197 passed, 2 skipped
```

`npm run build` currently fails before bundling the feature due to a
pre-existing toolchain issue:

```text
Cannot find package '@babel/plugin-proposal-decorators'
imported from babel-virtual-resolve-base.js
```

This comes from the pre-existing uncommitted `package.json` / `vite.config.ts`
changes (`agents` upgraded to `^0.32.0`, `agents/vite` + codemode plugins
added). The plugin exists nested under `node_modules/agents/node_modules` but
is not resolvable from the project root. Fixing it requires an explicit
dependency decision.

---

## 5. Problems / issues to report before Session 2

### Blocking / needs approval

1. **Build is blocked by the pre-existing dependency issue above.**
   I did not add dependencies or change the existing package/vite changes.

2. **HITL bypass semantics already exist in the runtime.**
   `mcp.ts` says an intercepted tool is skipped when `force` is granted, but the
   helper actually checks `args.execute === true`. A caller can pass
   `execute: true` to bypass the HITL gate. This behavior pre-dates Session 1
   and now applies to provider tools too. It needs an explicit decision; I did
   not change the existing gate.

3. **No durable provider-slice test in the repo.**
   The end-to-end proof is an ad-hoc `/tmp` harness. It should become a
   committed test before Session 2 relies on it.

### Session 2 scope gaps (known, not hidden)

4. **No argument validation against the stored input schema before forwarding.**
   The remote tool receives caller arguments as-is.

5. **No response-size bound or response-shape enforcement.**
   Only request timeout and basic JSON parsing exist.

6. **SSRF protection is minimal.**
   Endpoint must be HTTPS or localhost HTTP during registration. There is no
   private/reserved IP block, DNS-rebinding guard, redirect policy, or
   destination allowlist.

7. **Health/eligibility is not rechecked live at call time.**
   Calls check stored provider status and stored eligibility. They do not
   re-fetch provider health or refresh the schema before execution.

8. **Discovery + health can auto-publish eligible tools.**
   There is no separate manual review/qualification approval step. Session 2
   explicitly asks for a deterministic review path.

9. **No provider update/disable/delete route.**
   `paused` / `disabled` states exist in the schema but cannot be set through
   the API. One-provider enforcement exists only in the create route.

10. **No schema version / hash stored.**
    Session 2 asks for stale-schema rechecks at call time.

11. **Trust score is display-only and has no dedicated tests.**
    It must not be treated as a security certification.

12. **Meteosource is not the proof provider.**
    It needs an API key for `tools/call`. TheAIMeters was used instead.

13. **UI was type-checked, not browser-tested.**
    API filters and detail responses were verified by the harness; the Studio
    page has not been exercised in a browser.

14. **Runtime migration and deploy migration are different paths.**
    Tables are in `SCHEMA_SQL` and run via `ensureDB()` on boot, but the new
    tables were not added to a numbered file under `migrations/`. Confirm the
    intended production migration process before deploying.

### Worktree context

Pre-existing or unrelated items left untouched:

- modified `package.json`, `package-lock.json`, `vite.config.ts`
- untracked `worker/assistant/`
- untracked `gated-execution-marketplace-api-and-ui.md`

No commit, push, deploy, production migration, or live secret access was done.

---

## 6. Recommended first actions next session

1. Read both specs and this handoff.
2. Review the Session 1 diff; do not rewrite the four canonical files.
3. Decide the build/dependency fix.
4. Decide the `execute: true` / `force` HITL semantics explicitly.
5. Turn the provider proof into a committed test.
6. Add call-time eligibility/health/schema revalidation.
7. Add input-schema validation and bounded provider responses.
8. Harden provider URL validation against SSRF/private destinations.
9. Add provider update/disable support so qualification can fail closed.
10. Only then implement Session 2’s stricter review/qualification path and polish
    the marketplace UI.
