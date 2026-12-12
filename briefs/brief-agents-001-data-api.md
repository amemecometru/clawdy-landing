# Brief AGENTS-001: Persistence and Owner-Scoped Definition API

## Goal

Implement server-side persistence and authenticated CRUD/lifecycle API for user-owned agent definitions, based on the architecture decision approved in AGENTS-000 and the reviewed proposal in `briefs/brief-agents-001-schema-api-contract.md`. This slice does not run agents.

## Dependencies and stop conditions

- AGENTS-000 must confirm runtime boundaries and the selected model/tool eligibility source.
- Owner must review/approve the proposed schema and contract in `briefs/brief-agents-001-schema-api-contract.md` before implementation. In particular confirm lifecycle transitions, whether names are unique per account, and the model/provider fields.
- If current branch schema/migration conventions differ from the planning baseline, stop and update the contract/backlog before coding. Do not run remote migrations.

## Read first

- `briefs/brief-agents-index.md`, AGENTS-000, and `briefs/brief-agents-001-schema-api-contract.md`.
- Current session middleware, Worker API route mounts, D1 schema/migration conventions, and database test patterns.
- Existing account-scoped APIs such as campaigns or professionals as relevant.

Re-check the working tree and do not overwrite unrelated changes.

## Implementation file targets

The expected targets, subject to current-branch verification:

- `migrations/0008_user_agents.sql` — additive D1 migration; verify next migration number first.
- `worker/db/schema.ts` — runtime schema bootstrap mirror if the current architecture still applies all schema DDL through `migrate()`.
- `worker/db/agents.ts` — narrowly scoped, parameterized CRUD helpers; each lookup/update includes owner subject.
- `worker/api/agents.ts` — Hono routes, validation, authenticated owner context, response projection.
- `worker/index.ts` — mount the agents router under `/api/v1/agents`.
- `test/agents-api.test.ts` — API and owner-isolation tests using existing test conventions.
- `test/agents-schema.test.ts` or existing schema test — migration/bootstrap shape, constraints, and indexes.
- `briefs/brief-agents-001-schema-api-contract.md` — amend only if approved contract changes during implementation.

Do not create a second runtime, add dependencies, add UI, modify the MCP tool registry, or change task/approval behavior in this slice.

## Data contract

Implement the reviewed schema: stable ID, authenticated owner subject, validated name/description/instructions, selected model/provider identifiers, explicit tool ID list, lifecycle status, integer config revision, and timestamps. Store no credentials, arbitrary executable code, client-supplied owner ID, or derived permission claims. Use owner-scoped indexes and constraints as agreed in the contract.

The API must use the authenticated session subject only. Every record lookup and mutation is owner-scoped at the SQL boundary. Return 404 for another owner’s resource. Use optimistic concurrency (`expected_revision`) for updates so concurrent edits do not silently overwrite each other.

## API contract

Implement the routes and JSON shape from `briefs/brief-agents-001-schema-api-contract.md`:

- `GET /api/v1/agents?limit=&offset=` — list only caller’s agents.
- `POST /api/v1/agents` — create a draft; owner comes from session.
- `GET /api/v1/agents/:id` — get one owned definition.
- `PATCH /api/v1/agents/:id` — update editable definition fields with expected revision.
- `POST /api/v1/agents/:id/enable` — enable an eligible draft/paused definition.
- `POST /api/v1/agents/:id/pause` — pause an enabled definition.
- `POST /api/v1/agents/:id/archive` — archive a non-archived definition.

Lifecycle endpoints must use conditional, atomic updates and return conflict when the state/revision is no longer valid. They must not execute a run.

## Task checklist

1. [ ] Verify branch, working tree, migration numbering, schema bootstrap behavior, auth typing, test harness, and the AGENTS-000 ADR.
2. [ ] Resolve schema/API open decisions and update the contract before implementation.
3. [ ] Add migration and runtime schema mirror, if required by current startup path. Keep DDL additive and aligned.
4. [ ] Implement DB helper types and CRUD methods. Parameterize all values and owner-scope every query/mutation.
5. [ ] Implement strict body parsing and validation. Reject unknown fields, oversized text/arrays, malformed JSON, invalid status/revision, and client-supplied owner/secret fields.
6. [ ] Implement owner-authenticated Hono routes and mount at `/api/v1/agents`.
7. [ ] Ensure create/update validates model and tool identifiers against the current authoritative source found in AGENTS-000. Store IDs only; do not claim that a saved choice guarantees runtime availability.
8. [ ] Add API, DB, migration/schema, and cross-owner tests listed in `briefs/brief-agents-001-backlog.md`.
9. [ ] Run focused tests, full tests, `npm run lint`, and `npm run build` (or verified current equivalents). Report pre-existing failures separately.
10. [ ] Provide local migration instructions and rollback considerations; do not apply remote migrations or deploy.

## Out of scope

- UI, inference, test runs, tool execution, run persistence, approval flow, schedules, billing, MCP agent publication, dependency changes, deployment, remote migration.

## Acceptance criteria

- All routes require a valid session and derive owner exclusively from it.
- Cross-account tests prove users cannot list, read, modify, enable, pause, or archive another user’s definitions; inaccessible IDs return 404.
- Data is bounded and validated; no credentials, arbitrary executable code, permission claims, or client-controlled owner are stored/returned.
- Lifecycle transitions and optimistic concurrency are explicit and tested.
- Model/tool IDs are validated against the reviewed source of truth; dynamic availability is not represented as a permanent authorization grant.
- Migration and runtime schema are aligned and tested locally; no remote migration or deploy occurred.
- Existing routes/schema behavior remains intact; focused tests and typecheck/build results are reported.
