# REMOVE-HITL-AND-LOG-BRIEF-002.md

---
Name:remove-hitl-and-log-brief-002.md
Description:
Date: 2026-11-28
Project:clawdyclaw.com — ~/clawdy-landing
Author:Malachi Lane;Founder & Lead AI Engineer.
Model:Qwen3.8-27b, AMD/Token_Lab, base URL https://api.tokenlab.amd.com/v1,
Coding-Agent:Opencode.
Status:APPROVED for "Scope" execution by Malachi Lane, 3:42am Nov 28, 2026.
Scope:Read & Execute the instructions below. You MUST log any removed or written code, log /path & code word-for-word & this a NON-NEGOTIABLE.
      Removing hitl code is approved w/ a logged execution per Scope:Do Not Leave files broken, fix them. Remove & replace only hitl absolutely necessary and log all code removed & replaced - non-negotiable per scope.
---

- GATE: 5 confirmed sites, in 4 files — not 89, not 1,340. The rest are mentions, docs, tests, and CSS.
  1. .well-known/mcp.json in worker/index.ts — interception-gate, send_email + draft_reply
  2. worker/api/tasks.ts — approve / reject / execute queue
  3. worker/api/outreach.ts — follow-ups turned into approval tasks
  4. worker/api/proxy-bridge.ts:108 — queue_for_review
  5. proxy-bridge.ts patterns — Facebook, Gmail, scraper all default to review
- LOG: 3 — infer.ts usage metering, telemetry, cron log
- BLOCK: 1 category — payments + data deletion, in proxy-bridge.ts

Here's how the files should be adjusted:
- Simply remove the interceptions and holds for human checks, 
  and keep a hold only for real serious or suspected foul play. 
- Serious means exactly these five:
  1. Data deletion
  2. Money to a NEW address you've never approved
  3. Amount over the user's cap — no cap set = fail closed, never fail open
  4. Anonymous caller trying to spend platform money
  5. A secret use that doesn't match the scoped token

Everything else goes through — logged, receipted, capped.

File by file:

- worker/index.ts — delete the interception-gate, replace intercepted with logged, delete the approval_queue
- proxy-bridge.ts — default fallback goes from review to auto + log. queue_for_review stays as a function, but only gets called for those 5 serious cases.
- tasks.ts — keep the queue for serious cases only, remove it as the default path.
- outreach.ts — follow-ups go through, logged, no approval task unless serious.
- infer.ts — no change to the vault. Add a scoped-token check before use.
- Payments — no approval queue. Cap + receipt instead.


:~/clawdy-landing$ cd ~/clawdy-landing
grep -rn "interception-gate\|queue_for_review\|approval_queue" --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist worker/ src/ | grep -v ".test."
worker/api/proxy-bridge.ts:108:      action: "queue_for_review",
worker/index.ts:276:      enforcement: "interception-gate",
worker/index.ts:278:      approval_queue: "https://clawdyclaw.com/api/v1/tasks",
book@penguin:~/clawdy-landing$ grep -rn "approve\|reject\|execute" worker/api/tasks.ts worker/api/outreach.ts | head -60
worker/api/tasks.ts:14:import { execute, type ExecutorContext } from "./executor";
worker/api/tasks.ts:50:// approve HITL tasks as anyone.)
worker/api/tasks.ts:51:tasks.post("/:id/approve", requireSession, async (c) => {
worker/api/tasks.ts:66:  await recordApproval(c.env.DB, id, operator, "approved", note);
worker/api/tasks.ts:68:  return c.json({ task: updated, decision: "approved" });
worker/api/tasks.ts:72:tasks.post("/:id/reject", requireSession, async (c) => {
worker/api/tasks.ts:87:  await recordApproval(c.env.DB, id, operator, "rejected", note);
worker/api/tasks.ts:89:  return c.json({ task: updated, decision: "rejected" });
worker/api/tasks.ts:92:// Mark task as executed (after HITL approval triggers downstream action).
worker/api/tasks.ts:95:tasks.post("/:id/execute", requireSession, async (c) => {
worker/api/tasks.ts:100:  if (task.status !== "approved") {
worker/api/tasks.ts:101:    return c.json({ error: `Task must be approved before execution (current: ${task.status})` }, 409);
worker/api/tasks.ts:113:  const result = await execute(tool, args, { ...(c.env as unknown as object), operator } as unknown as ExecutorContext);
worker/api/tasks.ts:115:  await updateTaskStatus(c.env.DB, id, "executed");
worker/api/tasks.ts:129:  return c.json({ task: updated, decision: "executed", execution: result });
worker/api/outreach.ts:414: * contact (drafting happens at execute-time via draft_follow_up), mark them
worker/api/outreach.ts:416: * the human approves every follow-up from the task queue.
book@penguin:~/clawdy-landing$ grep -rn "VAULT_CIPHER_KEY\|getToken\|decryptSecret" worker/db/vault.ts worker/api/infer.ts | head -40
worker/db/vault.ts:4: * Tokens are AES-256-GCM encrypted with `VAULT_CIPHER_KEY` (a Workers secret).
worker/db/vault.ts:10:  VAULT_CIPHER_KEY?: string;
worker/db/vault.ts:41:  if (!env.VAULT_CIPHER_KEY) return null;
worker/db/vault.ts:44:    encoder.encode(env.VAULT_CIPHER_KEY.padEnd(32, "0").slice(0, 32)),
worker/db/vault.ts:73:export async function decryptSecret(env: VaultEnv, stored: string): Promise<string | null> {
worker/db/vault.ts:128:export async function getToken(
worker/api/infer.ts:17:import { getToken, decryptSecret, type VaultEnv } from "../db/vault";
worker/api/infer.ts:46:  const rec = await getToken(ctx.DB, ctx, ctx.operator.sub, provider);
worker/api/infer.ts:47:  if (rec) return decryptSecret(ctx, rec.access_token);
book@penguin:~/clawdy-landing$ 
