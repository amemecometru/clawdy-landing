# Brief AGENTS-001A: Agent Definition Schema and API Contract

## Status

Proposed implementation contract for review. This is planning material, not permission to change the database or API. AGENTS-000 must first confirm the architecture and identify the authoritative model/tool catalogs. Owner review is required for the open decisions below.

## Purpose and boundary

This is the contract for persistent **definitions only**. It does not create an agent runtime, invoke models, call tools, create run/history records, enqueue approvals, or expose agents through MCP. The initial lifecycle is manually controlled by the signed-in owner.

## Proposed D1 schema

Table: `user_agents`.

| Column | Type | Constraint / meaning |
|---|---|---|
| `id` | `TEXT` | Primary key; generated server-side, opaque/non-sequential ID. |
| `owner_sub` | `TEXT` | Required authenticated session subject; FK to `sessions(sub)` if consistent with existing D1 behavior. Never accepted from request body. |
| `name` | `TEXT` | Required, trimmed, bounded (proposed 1–80 chars). |
| `description` | `TEXT` | Nullable, bounded (proposed max 500 chars). |
| `instructions` | `TEXT` | Required, bounded (proposed 1–8000 chars); plain text, never executable code. |
| `provider` | `TEXT` | Required provider identifier from the authoritative current model registry. |
| `model` | `TEXT` | Required model identifier; must be validated server-side against the selected provider/catalog. |
| `tool_ids_json` | `TEXT` | Required JSON array of unique stable tool IDs; validate against authoritative tool registry, status, and owner eligibility. Persist selection only, not a trusted permission grant. |
| `status` | `TEXT` | Required, CHECK in `draft`, `enabled`, `paused`, `archived`; default `draft`. |
| `revision` | `INTEGER` | Required integer, default `1`, incremented atomically on every definition/lifecycle mutation. Used for optimistic concurrency. |
| `created_at` | `INTEGER` | Required Unix seconds. |
| `updated_at` | `INTEGER` | Required Unix seconds; updated on each successful mutation. |

Indexes:

- `idx_user_agents_owner_updated ON user_agents(owner_sub, updated_at DESC, id)` for account-scoped list ordering.
- Optional `(owner_sub, name)` uniqueness is **not** assumed; see owner decision. Do not add a global name uniqueness constraint.

No credential, provider token, arbitrary code, model-generated tool schema, user-supplied policy JSON, approval authority, or owner identity alias is stored. Future runs should save a run-time config snapshot on the run record; this table’s revision is not a substitute for that snapshot.

## Validation rules

- JSON object body only; reject invalid JSON and unexpected fields. Do not silently drop unsupported fields.
- Name is trimmed and non-empty; enforce the stated max length after trimming.
- Description may be omitted/null; instructions are required for create and bounded.
- Provider/model pair must exist in the authoritative catalog and satisfy the eligibility decision from AGENTS-000. Do not trust a provider/model name because the UI sent it.
- Tool IDs must be a unique array within the agreed count/size limit. Reject unknown, planned, stub, or ineligible tools based on the reviewed policy/source. Availability can change later; the run slice must revalidate.
- Reject fields such as `owner_sub`, `owner_id`, `api_key`, `token`, `credential`, `system_override`, arbitrary `tools`, or `status` on create/update. Lifecycle changes use explicit routes.
- Query `limit` is bounded (proposed default 50, min 1, max 100); `offset` is bounded (proposed 0–100000).
- PATCH requires integer `expected_revision`; missing/stale revision returns `409 revision_conflict`. A revision conflict must not partially apply fields.

## Lifecycle

Allowed transitions:

- Create → `draft` only.
- `draft` → `enabled` or `archived`.
- `enabled` → `paused` or `archived`.
- `paused` → `enabled` or `archived`.
- `archived` is terminal for this slice.

Enable is allowed only after the server revalidates the saved model/provider and selected tools against the current authoritative catalog/eligibility source. It does not run the agent. If the required validation source is unavailable, fail closed with a service-unavailable response; do not mark enabled based on stale client data. Whether enabled definitions may be edited directly or must be paused first needs owner confirmation.

All state transitions require `expected_revision` in a JSON body and perform a conditional update such as `WHERE id = ? AND owner_sub = ? AND revision = ? AND status = ?`. A zero-row update is resolved as 404 if not owned/found, otherwise 409 for stale/invalid transition. Use atomic conditional writes; avoid read-then-unconditional-update races.

## REST API

Base path: `/api/v1/agents`. All endpoints require the existing signed-in session. The authenticated subject is the sole source of `owner_sub`. Do not accept bearer identity or agent-name headers for these user-management routes.

### `GET /api/v1/agents?limit=50&offset=0`

Returns only caller-owned definitions, ordered by `updated_at DESC, id ASC`.

Response `200`:

```json
{
  "agents": [
    {
      "id": "agt_opaque",
      "name": "Research Assistant",
      "description": "Summarizes sources for my team.",
      "instructions": "Use concise, cited summaries.",
      "provider": "cloudflare",
      "model": "catalog-model-id",
      "tool_ids": ["classify_intent"],
      "status": "draft",
      "revision": 1,
      "created_at": 1794000000,
      "updated_at": 1794000000
    }
  ],
  "count": 1,
  "limit": 50,
  "offset": 0
}
