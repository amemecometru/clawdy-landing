This is Session 2 of the Clawdy external MCP marketplace implementation in the existing local clone of amemecometru/clawdy-landing.

Do not begin until Malachi has explicitly approved the completed Session 1 report. First inspect the current tree and Session 1 changes; preserve user changes. If Session 1 was not completed or approved, STOP and ask.

Before editing:
1. Re-read the current implementation and tests, especially:
   worker/api/tools.ts
   worker/api/mcp.ts
   worker/api/executor.ts
   worker/index.ts
   provider/discovery code and D1 migrations from Session 1
   worker/api/tasks.ts
   worker/lib/x402.ts
   Studio routing/components
2. Write a short integration plan identifying the exact changes to the four watched core files. Wait for Malachi’s approval if the plan requires broad changes, changes to existing gate behavior, new dependencies, or any live/production action.

MISSION
Implement a curated marketplace for provider-discovered MCP tools, with real provider-backed execution only when the tool passes qualification and the canonical Clawdy execution controls. Build the marketplace API and Studio UI only for data/actions that actually work.

ARCHITECTURE — NON-NEGOTIABLE
The runtime source of truth remains:
- worker/api/tools.ts
- worker/api/mcp.ts
- worker/api/executor.ts
- worker/index.ts

Do not replace or broadly refactor these files. Touch only the exact, reviewed integration points. Provider discovery remains an adapter layer. `/mcp/v1` remains the single MCP execution surface; do not create a custom route per provider tool.

Do not:
- bypass session authentication
- bypass x402/payment verification or settlement for priced calls
- bypass task approval/execution flow for actions with external effects or spend
- expose raw remote tools directly to MCP clients
- publish tools that have not passed qualification
- add fake tools, mock marketplace data, or nonfunctional UI controls
- change existing tools’ behavior/prices/approval semantics without explicit approval
- add/remove dependencies without Malachi’s explicit instruction
- deploy, push, publish, send, post, charge, or access live secrets

SCOPE A — SAFE PROVIDER-TOOL EXECUTION
- Design a generic adapter that maps a qualified local tool identity to its provider and remote tool name.
- Validate arguments against the stored schema before forwarding; validate/limit provider responses before returning them.
- Use only provider credentials stored and accessed through the existing secure credential model. Never accept arbitrary caller-provided authorization headers or expose secrets.
- Protect calls against SSRF, unsafe redirects, private/reserved destinations, oversized payloads, and unreasonable timeouts.
- Recheck provider/tool status, schema version, and marketplace/execution eligibility at call time; fail closed if stale, disabled, unhealthy, or unqualified.
- Ensure all remote calls pass through the existing `/mcp/v1` auth, x402, approval, task execution, and settlement architecture. Do not assume that merely adding a remote executor case preserves those gates—trace and test the complete call path.
- If the current MCP approval flow cannot safely execute a remote action after approval, do not weaken the gate or ship a bypass. Report the needed design decision and stop that portion.

SCOPE B — PRICING AND QUALIFICATION
- Use explicit reviewed pricing and cost provenance. Do not hard-code speculative market price ranges or blanket percentage markup as “industry standard.”
- Keep provider cost, platform fee, user price, and payment/settlement behavior distinct and auditable.
- Do not expose a paid tool unless its price is enforced by the existing payment mechanism and the user can see it before execution.
- Qualification must be deterministic and fail closed. Require validated schema, purpose/docs, output contract or bounded output behavior, explicit risk/side effects, approval policy, price provenance where paid, provider health, freshness, and test/validation evidence.
- A numeric trust score must have defined inputs and tests; do not equate score with security certification.
- Discovery alone must never set a tool live, executable, or marketplace eligible. Require the established review/qualification path.

SCOPE C — MARKETPLACE API AND STUDIO UI
- Add marketplace endpoints only for qualified tools. Support documented filters such as category, provider, price bounds, risk, trust/qualification level, and approval requirement.
- Return only marketplace-eligible, active records; enforce this server-side, not just in the UI.
- Build a responsive Studio marketplace using the project’s existing UI stack and components. `lucide-react` is already available; do not add a component-library dependency without explicit approval. Treat “shadcn-style” as a design pattern if the repo does not already use shadcn.
- Use a bento/card layout with search and practical filters, not an unbounded 1,000–2,000-item render.
- Cards must disclose before any run action:
  - what the tool does and provider;
  - price and billing basis;
  - risk and side effects;
  - whether human approval is required and why;
  - required account/connection status;
  - qualification/status and freshness.
- Detail view may show validated input schema, output behavior, examples, provider status, and approval explanation.
- Every control must work against a real endpoint. If an action is not implemented and safe, omit it—no fake “Run,” “Buy,” or “Preview” button.
- Marketplace discovery/listing must not itself grant tool execution rights.

TESTING AND EXIT
- Add tests for server-side eligibility filtering, metadata validation, provider execution safety, payment/approval gate enforcement, auth failures, provider failure/timeout, and invalid input/output where feasible.
- Use mocks/fakes only in automated tests; never present test fixtures as live marketplace entries.
- Run the project’s appropriate build, type-check, and test commands if dependencies are already installed. Do not install dependencies.
- Do not run live provider calls, production billing, external email/webhooks, or deployment.
- Report:
  1. files changed and why each watched core file changed;
  2. D1 migration changes;
  3. routes and execution flow;
  4. qualification and price provenance rules;
  5. UI behavior and any omitted actions;
  6. tests/checks and results;
  7. unresolved risks and any decisions requiring Malachi.
Then STOP and await approval. Do not deploy or begin further work.
