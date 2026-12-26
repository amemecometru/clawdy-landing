# Maintaining Skills

Use Node 22.23 or later from the project root. The live site reads D1. A Git push alone does not sync Skills.

1. Add one reviewed file under `worker/agents/skills/<publisher>/<name>/SKILL.md`. Include YAML front matter with a lowercase `name`, a `description`, and a verified `license`, followed by instructions. Keep companion docs under `references/`. Older flat Markdown files still work. Downloads from fetch-skills.ts go to the ignored .skills-inbox by default.
2. Register new lowercase publisher IDs in `shared/skill-labels.ts`. Edit display names there. Keep existing folders and YAML names stable because they determine URLs.
3. To remove a skill, add its full `publisher/name` and a reason to `scripts/skills-retired.json`. Leave the entry there even if the file is deleted. A subsequent download cannot silently restore it. To restore it intentionally, remove the entry and review again.
4. Run `npm run skills:plan`. Check each addition, edit and removal. Run `npm run skills:record`, review the diff in scripts/skills-inventory.json and run `npm run skills:check`. Commit the inventory with the source changes. Unexplained missing files block recording. Unrecorded differences block publishing.
5. Preview SQL locally with `node --experimental-strip-types scripts/ingest-skills.ts --sql-out=/tmp/skills.sql`. Test against a disposable database with the current Worker schema including body, trusted and body_sha256. Older migrations alone lack the last two columns. Back up D1 before a separately authorized release. The --upload option writes D1 and may write R2. It requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Verify D1_DATABASE_ID and R2_BUCKET first. Writes are batched and can partially complete. Check live counts and affected URLs afterward.

New metadata will be visible on sync. Body publication requires a permitted license and explicit PUBLISH_SLUGS. Agent execution requires a separate TRUST_SLUGS review and publication approval in the same run. Both use comma-separated full IDs. Unchanged bodies with unchanged licenses keep previous approvals. Retiring a row does not erase historic R2 objects.

## Initial review

Keep the 312 substantive existing entries available for evaluation. Retire anthropic/template-skill because it has no instructions. Keep the 19 new Firecrawl workflows untrusted. Three reference files and a duplicate authoring guide are supporting material.

Prioritize one real task before spending on broad reviews. For an initial Skills page quality check, use the existing web-quality-audit categories, then test publisher spelling, direct slug navigation, keyboard interaction and mobile overflow. Record a failing example and a passing regression test for each adopted improvement. Defer specialist workflows until a customer needs them.
