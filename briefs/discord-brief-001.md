# BRIEF - Discord Command Center: App, Interactions Endpoint, Queue Consumer

Date: 2026-12-12
Repo: ~/clawdy-landing (his Chromebook)
Status: AWAITING HIS GO PER PHASE - report and await approval after each phase

## Mission

Turn the clawdy Discord server into a command center for clawdyclaw and
the other projects. Slash commands typed in Discord reach the live
Worker, submit work to the existing task queue, and answer back in
channel as the hermit. Three known bosses block this today; this brief
rounds them up in order, subordinates handled as they show.

Boss 1: No Discord app exists - nothing to receive the command.
Boss 2: No interactions endpoint on the Worker - nowhere for Discord
        to knock.
Boss 3: TASK_QUEUE has a producer but no consumer - jobs submitted,
        nobody runs them.

## Absolute constraints

- [ ] No dependency added or removed without his explicit instruction,
      announced beforehand with the reason. Ed25519 signature
      verification uses native WebCrypto - no discord-interactions
      package unless he approves it by name.
- [ ] Edit root wrangler.jsonc only. dist/clawdyclaw/wrangler.json is
      generated per build; never hand-edit. Rebuild after config edits.
- [ ] No deploy, push, or publish without his fresh specific go.
- [ ] Secrets never in chat or ordinary files. Bot token goes in via
      `wrangler secret put` on his terminal. Public key is a var.
- [ ] One Worker. No second Worker, no second D1.
- [ ] HITL serious-only holds unchanged: data deletion, money to a new
      address, over-cap amount, anonymous spending, secret mismatch.
      Routine commands do not stop at a gate.
- [ ] Do not touch: worker/api/tools.ts, worker/api/mcp.ts,
      worker/api/executor.ts except at exact integration points.
- [ ] Identity verification in Discord is his step only, hands-off.

## Verified starting context (2026-12-12)

- Worker deployed live 2026-12-12 ~3:42 AM EST, version
  d6e56211-ce1b-4822-92c3-acea064a0692, on clawdyclaw.com, agents.,
  mcp., landing., api. subdomains + workers.dev. Pages render blank
  (client build has no index.html) - separate prerequisite, commands
  do not depend on it.
- TASK_QUEUE producer attached (queue clawdyclaw-tasks). No consumer
  declared in generated config: workflows [], queues producer only.
- run_worker_first covers /api/*, /mcp/*, /.well-known/*, /agents/*,
  /p/*. /discord/* is NOT covered - subordinate, Phase 2.
- GITHUB_CLIENT_ID var is empty string; GitHub sign-in will fail until
  set. Separate boss, not this brief.
- Discord server "clawdy server" ID 1580443029112754267. Channels:
  #general, #clawdy (private, ID 1581236795163676722), voice General.
  One member (owner). Zero bots/apps, zero webhooks. Slash menu shows
  Discord built-ins + Wordle only. Verified live 2026-12-12.
- Connected Apps tested 2026-12-12: eBay, GitHub, Reddit, Spotify, X
  verified correct; Facebook connected, no clickable link to verify.
- Hermit avatar set on his profile 2026-12-12. App icon asset:
  hermit-avatar-512.png (pose 3, warm body, teal shell).
- STALE / UNVERIFIED - do not trust without checking: exact route
  table in worker/index.ts, current queue message shape, whether
  infer.ts vault-key path is wired. Read the files first.

## Command set (v1 map, his approval to lock)

Run work:
- /clawdy ask <question>     - agent answer in channel
- /clawdy build <brief>      - submit build job, status in thread
- /clawdy run <template>     - run catalog template/skill by name

See state:
- /clawdy status             - queue depth, running jobs, last runs
- /clawdy jobs               - recent jobs with state
- /clawdy tools              - MCP tool list with per-call prices

Projects:
- /clawdy project <name>     - switch context (clawdyclaw,
                               dipdesigns, patchawall, puppyclaw)
- /clawdy deploy             - Worker version, domains answering

Operator (owner only):
- /clawdy approvals          - serious-only holds awaiting his tap
- /clawdy vault              - connected providers, key health,
                               never secret values

## Phase 1 - Boss 1: Discord app (his hands, guided)

- [ ] discord.com/developers/applications -> New Application -> name
      it (Clawdy), set icon to hermit-avatar-512.png, description.
- [ ] Bot tab: create bot user, same hermit icon. Reset Token only
      when ready to store it - token shown once.
- [ ] General Information: copy Application ID + Public Key.
- [ ] Store: public key + app ID as vars in root wrangler.jsonc
      (DISCORD_PUBLIC_KEY, DISCORD_APP_ID). Bot token via
      `wrangler secret put DISCORD_BOT_TOKEN` on his terminal.
- [ ] OAuth2 URL generator: scopes bot + applications.commands,
      minimal permissions. Invite link generated, NOT used until
      Phase 2 endpoint answers PING.
- [ ] REPORT: app ID, where each value was stored (never the token),
      invite link ready. AWAIT APPROVAL.

## Phase 2 - Boss 2: Interactions endpoint

- [ ] New router worker/api/discord.ts, mounted in worker/index.ts at
      POST /discord/interactions. Exact integration point only.
- [ ] Add /discord/* to run_worker_first in root wrangler.jsonc.
- [ ] Ed25519 verify every POST: X-Signature-Ed25519 +
      X-Signature-Timestamp against DISCORD_PUBLIC_KEY via WebCrypto.
      Bad signature -> 401, no body leak.
- [ ] PING (type 1) -> PONG (type 1). This is Discord's endpoint
      validation handshake; set Interactions Endpoint URL in the dev
      portal only after deploy proves PONG.
- [ ] Application command (type 2): answer deferred (type 5) inside
      Discord's 3-second deadline, enqueue job, follow up via
      interaction webhook when done. Subordinate: never do model or
      tool work inline in the first response.
- [ ] Owner check: operator subcommands reject non-owner user IDs.
- [ ] Command registration script (guild-scoped for instant updates
      during build; global later). Registers the v1 map above.
- [ ] REPORT: files changed with line refs, local test evidence
      (signature pass/fail, PING/PONG), registration dry-run output.
      AWAIT APPROVAL before deploy.

## Phase 3 - Boss 3: Queue consumer

- [ ] Declare consumer for clawdyclaw-tasks in root wrangler.jsonc;
      rebuild so generated config carries it.
- [ ] Queue handler in Worker entry: dispatch by job type to existing
      execution path (executor/tools integration points only).
- [ ] Discord-origin jobs carry interaction token + channel ID so
      completion posts back as followup; studio/API jobs unchanged.
- [ ] Retry + dead-letter behavior stated explicitly; no silent drops.
- [ ] REPORT: consumer config diff, one end-to-end test job traced
      enqueue -> run -> result. AWAIT APPROVAL before deploy.

## Phase 4 - First live command

- [ ] Deploy on his go. Set Interactions Endpoint URL in dev portal;
      Discord validates PING live.
- [ ] Invite the app to clawdy server via Phase 1 link.
- [ ] Register guild commands. Run /clawdy status in #clawdy.
- [ ] Then /clawdy ask with one real question - proves signature,
      defer, queue, model, followup in one shot.
- [ ] REPORT: screenshots/output of both commands, anything that
      broke, subordinate list updated. AWAIT APPROVAL to widen scope.

## Known subordinates (expect them, do not improvise past them)

- 3-second deadline -> deferred response pattern, Phase 2.
- run_worker_first missing /discord/* -> Phase 2 config.
- Interaction token expiry (15 min) -> long jobs post via bot token
  to channel instead of followup webhook.
- Command registration scope: guild = instant, global = up to an
  hour. Guild first.
- .dev.vars copied into dist at build - keep out of build output
  (hardening list, separate).
- Client build empty / pages blank - separate prerequisite; do not
  let it block commands, do not claim pages work.

## Verdict shape (end of each phase)

- DONE / NOT DONE per checkbox, each with file+line or live evidence.
- Boss status: captured / at large, one line each.
- New subordinates found, named plainly.
- Next phase proposed, awaiting his go. Nothing deploys on momentum.


## Status log - (12-12-2026:9:36pm).
- Phase 1 CLOSED 2026-12-12: app created, token stored, perms trimmed
- Phase 2 DONE LOCALLY 2026-12-12: endpoint tested 8/8, not deployed
- Phase 3 DONE LOCALLY 2026-12-13: consumer declared + queue handler, 18 new tests, not deployed
- Phase 4: deploy + invite + first command, gated on his go

## Phase 3 verdict (2026-12-13)

DONE / NOT DONE per checkbox

- [x] Consumer for clawdyclaw-tasks declared in root wrangler.jsonc -
      DONE. wrangler.jsonc:109-117 (max_batch_size 10, max_batch_timeout 5,
      max_retries 3, dead_letter_queue clawdyclaw-tasks-dlq). Rebuilt with
      `npx vite build`; dist/clawdyclaw/wrangler.json now carries the
      consumer. `wrangler deploy --dry-run` passes.
- [x] Queue handler in the Worker entry dispatching by job type to the
      existing execution path - DONE. worker/index.ts:349-352 exports
      `queue()` -> consumeTaskQueue. worker/api/discord-queue.ts:113
      classifies each message (parseMessage:75): `discord.command` jobs run
      through runCommand:190; anything else from another producer is acked
      and left alone. `ask` answers on the bound Workers AI
      (@cf/meta/llama-3.3-70b-instruct-fp8-fast) and falls back to the
      executor's `model_infer` when there is no AI binding. tools / jobs /
      status / project / approvals / vault are answered from the existing
      registry and D1 reads. build / run / deploy are registered but not
      wired - they say so instead of guessing.
- [x] Discord-origin jobs carry interaction token + channel ID so
      completion posts back as followup; studio/API jobs unchanged - DONE.
      The job shape already carried them (worker/api/discord.ts:23-37).
      worker/api/discord-reply.ts:108 delivers: interaction webhook first
      (PATCH .../messages/@original), bot-token channel message when the
      15-minute token is gone and channel ID is known. Studio/API jobs never
      touch this path (acked at discord-queue.ts:123).
- [x] Retry + dead-letter behavior stated explicitly; no silent drops -
      DONE. Success -> ack (discord-queue.ts:169). Transient failure or
      failed delivery -> retry (:163), platform retries up to max_retries=3
      then parks the message on clawdyclaw-tasks-dlq. Malformed messages and
      non-Discord jobs are acked with a log line (:128, :123) because retrying
      cannot fix them. Every Discord job gets a `tasks` row `DX-<interaction id>`
      so a message that dies in the DLQ is still visible in D1.
- [x] REPORT: consumer config diff, one end-to-end test job traced
      enqueue -> run -> result - DONE.
      Consumer config diff: `"consumers": [...]` added under `queues` in
      wrangler.jsonc (was producer only).
      End-to-end trace: test/discord-queue.test.ts "end to end: enqueue ->
      run -> result" signs a real `/clawdy ask` interaction, the endpoint
      verifies it and enqueues (type 5 deferred), the consumer runs it on a
      fake AI binding and PATCHes the answer to the interaction webhook.
      Full suite: 223 passed, 2 skipped. `npx tsc --noEmit` clean.

Boss status
- Boss 1 (Discord app): captured.
- Boss 2 (interactions endpoint): captured locally, not deployed.
- Boss 3 (queue consumer): captured locally, not deployed.

New subordinates found
- AI binding required at runtime for `ask`: the command answers on the
  bound Workers AI, so a working AI binding (or a vault key for the
  executor fallback) is a prerequisite for a useful answer. Missing it is
  handled (fallback, then a plain failure message) but not invented.
- Interaction token expiry (15 min) is real for long jobs: handled by the
  bot-token fallback, which needs DISCORD_BOT_TOKEN + channel ID.
- Dead-letter queue `clawdyclaw-tasks-dlq` must exist (or be created at
  deploy) in his account; wrangler does not create it from a consumer entry.
- `dist/clawdyclaw/.dev.vars` is still copied into build output (hardening
  list, unchanged).

Next phase proposed: Phase 4 (deploy + invite + first command), awaiting
his go. Nothing deploys on momentum.

