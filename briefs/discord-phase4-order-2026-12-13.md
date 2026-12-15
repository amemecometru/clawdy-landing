# Discord Phase 4 order - ready to paste, gated on Malachi's go
Prepared Dec 13, 2026 after Gate 0 verification (44/44 tests, tsc clean,
consumer declared batch 10 / timeout 5 / retries 3, dry-run deploy OK,
dist/client 9 -> 13 files).

## The one decision first: DLQ
`dead_letter_queue: clawdyclaw-tasks-dlq` is declared in wrangler.jsonc:112.
It was NOT approved - opencode took a draft "yes" as settled.
- KEEP: exhausted jobs park on clawdyclaw-tasks-dlq, inspectable, and the
  code already marks failed jobs visible in D1. Cloudflare creates the DLQ
  automatically on deploy if it does not exist (Queues configuration docs:
  "If there is no queue with the specified name, it will be created
  automatically") - no dashboard step, no extra command.
- STRIKE: delete that one line before deploy; failed jobs drop after
  3 retries. Simpler, nothing parked.

## Catch before deploy: this deploy ships the whole working tree
Gate 0 git status shows Phase 3 AND the skills library in the tree
(src/pages/studio/skills-page.tsx, src/components/skills/,
worker/api/skills.ts, worker/skills-library/, worker/agents/skills/,
DESIGN.md, modified studio-page.tsx / globals.css / src/lib/api.ts).
A Phase 4 deploy puts all of it live, including the /studio/skills
placement Malachi flagged as wrong (public library, not a studio room).
Decide knowingly: ship it as-is and fix paths after, or hold deploy
until the path correction lands. Nothing is committed yet either -
checkpoint commit is its own go.

## Paste-ready order (after DLQ + ship-as-is calls)
```
Execute Phase 4 of briefs/discord-brief-001.md. Report and await at
each gate. No scope widening.

Gate A - preflight, change nothing:
- Confirm generated dist config (not root wrangler.jsonc) carries the
  clawdyclaw-tasks consumer and /discord/* in run_worker_first.
- Confirm .dev.vars is NOT in the upload/assets list.
- List exactly what this deploy ships beyond Discord (skills library
  files included). Report, stop.

Gate B - only on Malachi's deploy go:
- Fresh build, then deploy. Report version ID and routes.
- Verify consumer registered on clawdyclaw-tasks.

Gate C - Discord wiring (Malachi's clicks, Muse in browser):
- Dev portal: set Interactions Endpoint URL to
  https://clawdyclaw.com/discord/interactions - Discord validates
  PING live; report pass/fail exactly as shown.
- Invite bot to clawdy server with the settled permissions integer
  7893159901785792 (Phase 1 link, client_id 1581410778932846678).
- Register guild commands via scripts/register-discord-commands.mjs
  (bot token from Malachi's terminal env only - never in chat).

Gate D - first commands in #clawdy:
- /clawdy status, then /clawdy ask with one real question.
- Report output of both, anything that broke, subordinate list.
  Await approval before widening scope.
```

## What success looks like
One slash command proving signature -> defer -> queue -> consumer ->
model -> channel answer, live in his server. Pages rendering is a
separate check (13 asset files is evidence, not proof).
