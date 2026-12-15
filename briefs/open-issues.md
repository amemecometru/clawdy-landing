## Open issues (mechanical, not content)

1. **Schema collision** — `worker/db/schema.ts` creates `skills` with
   `body_sha256`, `trusted`, `manifest_url`, `fetched_at`; `migrations/0014_skills_trust.sql`
   then `ALTER TABLE ... ADD COLUMN` the same four → `duplicate column name`.
   Fix: delete `0014` (columns already in `schema.ts`). One authority only.

2. **`scripts/fetch-skills.ts` won't parse**
   - `parseManifest` declares `const heading` twice in the same block → SyntaxError.
   - `rawCandidates` calls `gh.replace()` where `gh` is a `RegExpMatchArray` → TypeError.
   - It also overwrites existing files, which would clobber the 18 edited local skills.
   Fix: use the packaged version (skip-existing by default, `--probe`, HTML rejection).

3. **Trust gate breaks `test/discord-queue.test.ts`** — the fixture inserts a skill
   without `trusted`, which defaults to `0`, so `loadSkill` returns `null`.
   Fix: add `trusted` (value `1`) and `body` to the INSERT.

## Content decisions (not bugs)

- Brave skills: keep, `trusted = 0`. `required_keys` surfaces `BRAVE_SEARCH_API_KEY`;
  connect a key in the vault to unlock. Restore `KEY_PROVIDERS` in `catalog.ts`.
- Microsoft (133 skills): largest team. Keep at `trusted = 0` unless you want them gone.

**DO NOT ADD THE MSFT SKILLS**
