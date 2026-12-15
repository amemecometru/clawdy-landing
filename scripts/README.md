# Skills ingest

Turns `worker/agents/skills/**/*.md` into D1 metadata + R2 bodies.

## One-time setup

```sh
npx wrangler d1 migrations apply clawdyclaw-db --remote
npx wrangler r2 bucket create clawdyclaw-artifacts   # if it does not exist
```

## Preview

```sh
node --experimental-strip-types scripts/ingest-skills.ts --dry-run
```

Prints the team breakdown, how many bodies are publishable vs link-out only,
the total body bytes, and every file that landed in `other/`. Nothing is
written.

## Write

```sh
export CLOUDFLARE_API_TOKEN=...      # D1 Edit + Workers R2 Storage Edit
export CLOUDFLARE_ACCOUNT_ID=...

node --experimental-strip-types scripts/ingest-skills.ts --upload
```

Order of operations:

1. Walk the tree, parse every `.md`, abort on a duplicate slug.
2. Upload bodies to `R2: clawdyclaw-artifacts/skills/<slug>.md` — **only**
   for skills whose license is explicitly open.
3. `DELETE FROM skills` so deleted files do not linger as orphans.
4. Insert metadata in chunks sized to D1's 100-bound-parameter limit.
5. Register any new team ids in `skill_teams`.

## Re-running

Idempotent. Safe to run after adding, editing, or deleting skill files.

## Why bodies are gated

`licenseIsOpen()` in `worker/skills-library/parse.ts` returns false for
`unknown`, "Complete terms in LICENSE.txt", and anything proprietary. Those
skills keep their metadata and source link, and `body_r2_key` stays NULL —
so `loadSkill()` returns metadata without a body, and the public pages render
the link-out note. That is the license-honesty rule, enforced at ingest
rather than at render time.
