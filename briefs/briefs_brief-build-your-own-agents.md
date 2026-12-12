# Build Your Own Agents — Implementation Brief

## Goal

Add a **Build Your Own Agents** area to Central Station Studio where a signed-in user can define, configure, test, and manage agents for their own account.

An agent should be a configurable, runnable assistant with a clear purpose, instructions, an approved set of tools, and safe operating limits. Users should be able to understand what it can do before enabling it.

This is a product feature, not just a page of documentation or an agent identity field in a shared room.

## Repository context to verify before implementation

Start by examining the current repository and confirming how these parts work today:

- Studio navigation and page composition (`src/pages/studio-page.tsx`, `src/components/studio/studio-shell.tsx`).
- Authentication and session enforcement in the Worker.
- The model registry, API vault, tool registry, MCP execution, task queue, and telemetry.
- Existing Durable Object / Agents SDK bindings and migrations.
- Test conventions, database schema/migrations, and Cloudflare Worker configuration.

The repository’s `package.json` includes `agents` and `@cloudflare/codemode`. Verify their actual usage and suitability in the current code before choosing an architecture. Do not assume a dependency is usable merely because it is installed.

The existing `StudioRoom` is a collaborative room for humans and agents. Do not treat it as the user’s configurable agent runtime or expose arbitrary room identities as persistent agents.

## Product scope

Provide an authenticated Studio workflow to:

1. Create an agent with a name, description, instructions, and selected model.
2. Select from an explicit allowlist of tools and connected integrations.
3. Set safe operating defaults, including whether sensitive actions require human approval.
4. Save the agent as a draft, test it safely, enable it, pause it, and delete or archive it.
5. Inspect recent runs, outcomes, errors, and approval requests.
6. Edit an agent without silently changing the configuration of an already-running invocation.

The first version may support **manual invocation only**. Do not add schedules, autonomous background loops, marketplace publishing, agent-to-agent delegation, or billing unless the existing product requirements explicitly authorize them.

## User experience

Add a clearly named **My Agents** or **Build an Agent** section to Studio.

The flow should guide the user through:

1. **Purpose** — name, description, and a short statement of the work the agent should perform.
2. **Instructions** — editable system instructions with guidance and reasonable size limits.
3. **Model** — choose only a provider/model currently available to this user.
4. **Capabilities** — show available tools, descriptions, connection requirements, cost information where applicable, and approval behavior. Users may only select tools they are authorized to use.
5. **Safety** — show what actions require approval and allow stricter settings. Do not let an agent definition override platform-level safeguards.
6. **Test** — run a bounded test with clear indication of its effects. Testing must not perform external side effects unless the user explicitly confirms them and applicable approval gates pass.
7. **Review and save** — summarize instructions, model, tools, integrations, and execution policy before saving.
8. **Manage** — list the user’s agents and show draft/enabled/paused status, last run, and recent activity.

Include loading, empty, validation, permission-denied, provider-not-connected, and failure states. Use existing Studio components and styles where practical.

## Data and ownership

Design persistence using the repository’s existing database and migration conventions. Before implementation, document the proposed schema and any migration.

Every agent definition and run must be scoped to its authenticated owner. Enforce ownership in every read, update, delete, test, and invocation endpoint; never rely on a client-supplied owner or agent ID alone.

Persist only what the feature needs. Do not store provider secrets in agent definitions. Refer to the existing vault/integration mechanism for credentials.

Consider versioning or immutable configuration snapshots for runs so that run history accurately records which instructions, model, tools, and policies were used. Define retention and deletion behavior in line with existing product conventions.

## Runtime and execution

Reuse the existing tool registry and executor where appropriate. Do not create a second, divergent tool catalog.

The runtime must:

- Validate all inputs and enforce per-agent and per-user tool allowlists on the server.
- Enforce existing authentication, approval, payment, and integration rules; agent configuration cannot bypass them.
- Use bounded execution: request limits, timeouts, output limits, and sensible concurrency limits.
- Record run status and useful, redacted diagnostic information.
- Fail closed when required model, integration, or policy configuration is unavailable.
- Avoid exposing internal prompts, credentials, stack traces, or sensitive tool output in logs or client responses.

Do not execute user-supplied code as part of this feature. If code execution is proposed later, it requires a separately reviewed sandbox and security design.

## Security requirements

Treat agent instructions, user input, tool output, and imported content as untrusted data.

- Authenticate every management and invocation endpoint using the project’s established session mechanism.
- Apply owner checks server-side and prevent insecure direct-object-reference access between users.
- Never treat an agent name, `X-Agent-Name`, room participant label, or other caller-provided identity as authentication.
- Do not use shared, guessable agent identifiers as authorization.
- Keep secrets out of browser storage, agent prompts, database records, logs, and error messages.
- Use explicit per-agent tool allowlists; do not grant all tools by default.
- Keep human approval requirements for external or high-impact actions. An agent must not be able to approve its own queued actions.
- Apply rate limits and resource limits to creation, testing, and invocation.
- Sanitize rendered agent content and validate all persisted configuration on both read and write paths.
- Add tests for cross-user access denial, unauthorized invocation, disabled agents, disallowed tools, approval enforcement, and secret redaction.

## API and implementation boundaries

Follow existing Hono route, authentication, database, and error-response patterns. Before adding routes, inspect the current route mounts and avoid conflicting with existing `/api/v1` endpoints.

Write down the proposed API contract before implementing it. It should cover:

- Listing and creating the current user’s agents.
- Reading, updating, pausing/enabling, and deleting an owned agent.
- Starting a test or run.
- Fetching run history and an individual run.

Use stable, validated status values and predictable error responses. Do not expose internal database rows directly.

Keep MCP tool discovery/execution behavior consistent with the existing registry. User-defined agents are not automatically new platform tools, public MCP tools, or marketplace listings. Those are separate product decisions.

## Dependencies and deployment

Do not add, remove, or upgrade dependencies without explicit approval. First determine whether the existing dependencies and Cloudflare bindings support the proposed implementation.

Do not deploy, run remote migrations, or modify live secrets. Provide migration instructions and deployment considerations for review.

## Tests and verification

Add or update tests for:

- Agent creation, validation, and owner isolation.
- Editing, pausing, enabling, and deletion behavior.
- Model and integration availability checks.
- Tool allowlist enforcement and server-side input validation.
- Dry-run behavior and prevention of unintended side effects.
- Approval gates for sensitive actions.
- Run persistence, status transitions, failures, and output redaction.
- UI states: empty list, invalid input, disconnected provider, and failed run.

Run the repository’s relevant test and type-check/build commands. Report any pre-existing failures separately; do not hide them or expand scope to unrelated fixes.

## Acceptance criteria

- A signed-in user can create and manage agents from Studio.
- Users can access only their own agent definitions and runs.
- Each agent has explicit instructions, a valid model, and a restricted tool allowlist.
- A user can test an agent without unintended external side effects.
- Existing approval, authentication, payment, and integration safeguards remain effective.
- The UI communicates agent capabilities, status, and recent run outcomes.
- Tests cover the important authorization and safety boundaries.
- No dependency changes, remote migrations, or deployment occur without approval.

## Implementation approach

Before coding, summarize the relevant existing architecture, propose the data model/API/runtime, and identify any product decisions that cannot be safely inferred. Then implement the smallest complete vertical slice, test it, and report files changed, verification results, migration needs, and remaining limitations.