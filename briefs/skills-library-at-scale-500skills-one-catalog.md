The real challenge isn't cataloguing 500 files. It's that catalog.ts inlines every skill body into the Worker bundle via import.meta.glob(..., { eager: true }). At 18 skills that's fine. At 500 it's a bundle-size and cold-start problem, and the agent runtime only ever needs one body per invocation. That tension is what makes this a good context test — it forces a real architectural decision instead of a bulk file operation.

BRIEF — Skills Library at Scale: 500 Skills, One Catalog
Target repo: clawdy-landing Runtime: Cloudflare Workers (paid), Hono, React/Vite, D1 clawdyclaw-db, R2 clawdyclaw-artifacts Deliverable owner: one agent, one branch, one PR

1. Mission
Take the skills library from 18 catalogued skills to the full ~500, grouped by publishing team, and restructure it so that scale is sustainable. The cataloguing is the visible work. The restructure is the actual test.

2. Ground truth — what exists today
worker/agents/skills/           ← skill markdown files
  Auth0/                        ← team subdirectory
  anthropic/                    ← team subdirectory
  cloudflare/                   ← team subdirectory
  trail-of-bits/                ← team subdirectory
  accessibility-WCAG2.md        ← flat file
  answers.md                    ← flat file
  apollo-server.md              ← flat file
  local-pois.md                 ← flat file
  shader-dev.md                 ← flat file
  web-quality-audit.md          ← flat file

worker/skills-library/
  catalog.ts                    ← the single source of truth
  *.webp, *.png                 ← media
catalog.ts currently:

Loads every .md under worker/agents/skills/** with import.meta.glob(..., { query: "?raw", import: "default", eager: true }) — inlined into the Worker bundle at build time.
Parses YAML frontmatter for name, description (doubles as the trigger), license.
Derives team from the directory name, falling back to the GitHub org in the source URL, falling back to "other".
Builds slug as `${team}/${name}` and throws at build time on duplicates.
Extracts whenToUse bullets, install (npx skills add ...), sourceUrl, requiredKeys, and the full body.
Gates republication on licenseIsOpen() — only explicit MIT/Apache/BSD/ISC/MPL/GPL/Unlicense/CC0 publish the body; everything else is link-out only.
Exports SKILLS, listTeams(), getSkill(), loadSkill(), publicSkill(), skillsByTeam(), searchSkills().
Consumers: the public library pages (directory, team pages, skill pages) and the agent runtime (loadSkill(slug)).

3. The hard problem you must solve
eager: true means all ~500 markdown bodies ship inside the Worker script. That is the wrong shape for three reasons:

Bundle size. 500 files at even 8 KB average is ~4 MB of raw text inlined into a script with a hard size ceiling. It will either fail to deploy or crowd out everything else.
Cold start. Every isolate parses and holds the whole corpus to serve one skill lookup.
Deploy cost. Every deploy re-bundles all 500 files, even when one changed.
Required decision — state it explicitly in the PR description: where do metadata live and where do bodies live? The shape I expect:

Metadata (slug, name, team, description, whenToUse, install, sourceUrl, license, bodyPublishable, requiredKeys, file) — small, queryable, needed for directory/search/team pages. D1 table, or a generated JSON index if you can justify it.
Bodies — large, needed one at a time, only by loadSkill(). R2, keyed by slug.
The build-time glob stays — but as an ingest step that writes to D1/R2, not as the runtime path.
You may propose a different split. You may not keep eager: true over the full corpus.

4. Deliverables
4.1 — Ingest the full corpus. All ~500 skill files present under worker/agents/skills/, grouped into team subdirectories. Flat files that belong to a known team move into that team's directory. Files with no identifiable team go to other/ — do not invent a team to avoid other.

4.2 — Team grouping. listTeams() must return real teams with accurate counts. Extend TEAM_DISPLAY for every team you introduce. teamFromPath() currently splits on the last "skills" path segment and treats a directory whose name equals the skill name as not-a-team — fix both, and add a test.

4.3 — Schema. migrations/0012_skills.sql: a skills table with the metadata columns above, a unique index on slug, and an index on team. Seed it from the ingest.

4.4 — Runtime split. loadSkill(slug) fetches the body from R2 on demand. getSkill(), listTeams(), searchSkills(), skillsByTeam() read metadata only and never touch R2. Public pages must not load bodies they don't render.

4.5 — Parser hardening. The current regexes are best-effort and will break across 500 heterogeneous files. Fix and test:

requiredKeysFrom() misses process.env.VAR and env.VAR — only catches ${VAR} and `VAR_API_KEY`.
whenToUseFrom() terminates on (?![\s\S]) — replace with a real end-of-input anchor.
sourceUrlFrom() takes the first non-install GitHub URL; some files carry several. Prefer the one matching the install line's repo.
Frontmatter values containing : or quoted strings with # — verify they survive.
4.6 — License honesty is non-negotiable. licenseIsOpen() stays strict. A skill with license: unknown or "Complete terms in LICENSE.txt" publishes metadata and links out — never the body. Add a test that asserts this for at least three real files.

5. Constraints
Do not change the public URL shape. slug stays <team>/<name>.
Do not break loadSkill()'s contract. Agents call it by slug or bare name; ambiguous bare names still resolve to the first team alphabetically.
Do not hand-write per-skill data. The whole point of catalog.ts is that adding a skill is dropping a file. Preserve that.
Do not delete the duplicate-slug build-time guard. It catches real mistakes.
Do not touch the Discord bot, professionals.ts, campaigns, outreach, or the Model/Tool registries.
6. Acceptance test — show this output
# 1. full corpus ingested
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT COUNT(*) FROM skills"          # ≈ 500

# 2. no duplicate slugs, no orphan teams
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT team, COUNT(*) FROM skills GROUP BY team ORDER BY 2 DESC"

# 3. the Worker no longer inlines the corpus
npx wrangler deploy --dry-run --outdir /tmp/out
du -sh /tmp/out                                    # report the number

# 4. metadata path is cheap
curl -s https://clawdyclaw.com/api/v1/skills | jq '.skills | length'

# 5. body path is on-demand
curl -s https://clawdyclaw.com/api/v1/skills/anthropic/pptx | jq '.body | length'

# 6. license gate holds
curl -s https://clawdyclaw.com/api/v1/skills/<unknown-license-slug> | jq '.body, .bodyNote'
# expect: null, "Body not republished: license is ..."

# 7. search works at scale
curl -s 'https://clawdyclaw.com/api/v1/skills?q=pdf' | jq '.skills | length'

# 8. tests
npm run test
7. Out of scope (phase 2, do not start)
Skill → tenant Worker deploy (POST /api/v1/skills/:slug/deploy routing through worker/api/workers.ts)
The egress gateway
Unifying professional_sites with page_builds
8. Report back
The metadata/bodies split you chose, and why.
Files changed and files deleted.
The du -sh /tmp/out number before and after.
How many skills landed in other/, and whether any deserve a real team.
Anything in the 500 that broke the parser in a way you had to fix.
9. Grading rubric
Weight	Criterion
30%	The bundle actually shrank — measured, not asserted
25%	All ~500 ingested with no duplicate slugs and honest team counts
20%	Parser fixes are real and tested, not regex roulette
15%	License gate provably holds on real files
10%	Nothing outside scope was touched
A submission that catalogues 500 files but still ships them in the bundle scores under 50%. The cataloguing is the easy half.

migrations/0012_skills.sql and the ingest script (scripts/ingest-skills.ts) so the agent starts from a working schema and a proven writer, and spends its context on the 500 files and the split.

[clawdyclaw-skills-ingest]

**migrations/0012_skills.sql**
**worker/skills-library/parse.ts**
**worker/skills-library/catalog.ts**
**scripts/ingest-skills.ts**
**scripts/README.md**

File	What it does
migrations/0012_skills.sql	skills + skill_teams, indexes, seeded display names
worker/skills-library/parse.ts	Pure parser — no Vite, no glob, runs in Node and the Worker
worker/skills-library/catalog.ts	Rewritten: metadata from D1, bodies from R2
scripts/ingest-skills.ts	Walks the tree, writes D1 + R2
scripts/README.md	Usage
The extraction is the point
Your catalog.ts couldn't be imported outside Vite — the top-level import.meta.glob throws under plain Node, which is why the ingest script couldn't just reuse it. Splitting the pure functions into parse.ts fixes that and gives you one parser for three consumers: the Worker, the ingest script, and tests.

The four parser fixes, concretely
requiredKeysFrom now catches process.env.VAR and env.VAR, not just ${VAR} and `VAR_API_KEY`. Across 500 files those two forms are at least as common.
whenToUseFrom is line-based now. The old (?![\s\S]) lookahead was an end-of-input hack that truncated sections whenever a heading used a different level.
sourceUrlFrom prefers the GitHub URL whose owner/repo matches the npx skills add line, then falls back to the first. Files mentioning several repos were getting the wrong source.
frontmatterValue handles quoted scalars containing : and #, and strips trailing YAML comments from unquoted ones.
Plus the teamFromPath bug: the old version compared the directory against the frontmatter name, so anthropic/anthropic.md lost its team. It compares against the filename now.

Two things to know before you run it
Team ids are normalized to lowercase. Auth0/ becomes auth0/, so those slugs change from Auth0/foo to auth0/foo. The <team>/<name> shape is preserved, but if anything has cached the old URLs, that's a redirect to add. It's the right call for URL stability going forward — just do it once, now, before 500 skills exist.

catalog.ts is now async and takes env. That's unavoidable once metadata lives in D1 — there's no synchronous path to a database. Call sites to update: worker/api/skills.ts, worker/api/pages.ts if it renders skill pages, and any agent calling loadSkill(). The semantics are unchanged: slug or bare name, ambiguous bare names resolve to the first team alphabetically.

What the ingest script does
node --experimental-strip-types scripts/ingest-skills.ts --dry-run
Prints team breakdown, publishable vs link-out counts, total body bytes, and every file that landed in other/. Run this first — the other/ list is your team-grouping worklist, and the byte total is the number you're removing from the bundle.

Then --upload with a token. It aborts on a duplicate slug, uploads bodies only for open-licensed skills, DELETEs before inserting so deleted files don't linger as orphans, and chunks inserts to D1's 100-bound-parameter limit.

What the agent still owns
The 500 files, the team grouping, the call-site updates, and the tests. That's the actual work — the schema and the writer just stop it from inventing both.
---

CLAWDYCLAW-SKILLS-PARSE.TEST.TS

What it covers
Group	Cases
splitFrontmatter	with/without frontmatter, CRLF
frontmatterValue	quoted scalars with : and #, trailing YAML comments, empty values, prefix-key collision (nameExtra vs name)
whenToUseFrom	bullet extraction, stops at any heading level, case-insensitive, "When to use this skill", 8-bullet cap, missing section
requiredKeysFrom	${VAR}, process.env.VAR, env.VAR, backticked names, dedupe across patterns, sorted, ignores lowercase
installFrom / sourceUrlFrom	install-line repo preferred over an unrelated URL, fallback, trailing punctuation, no URL
licenseIsOpen	9 open licenses true; unknown, empty, proprietary, "Complete terms in LICENSE.txt", "All rights reserved", "See LICENSE" all false
normalizeTeam / teamFromPath / teamFromSource	Auth0 → auth0, dir-equals-filename, flat file, last-skills-segment anchoring
parseSkill	full assembly, team from source org, other fallback, filename fallback, unknown license, body trim
Duplicate slugs	same team+name collides, same name across teams doesn't
publicSkill	body returned when open, withheld with the reason when not
How to use it as the baseline
Run it before adding parse.ts and it fails to resolve the import — which is itself the first finding: the old catalog.ts can't be imported outside Vite because of its top-level import.meta.glob. That's the constraint the whole refactor exists to remove.

Then add parse.ts and the suite should go green in one pass. If it doesn't, the failures are the real bugs — most likely teamFromPath on Auth0/auth0.md or whenToUseFrom truncating at a ### heading.

Two things worth knowing:

test/smoke.test.ts is excluded in your vitest.config.ts, so this runs in the fast suite. It's pure functions, no Worker boot, no network — it won't add to the 38s sequential runtime in any meaningful way.
The fixture is realistic on purpose. PPTX carries frontmatter, a ## When to use section, an npx skills add line, a backticked key, a process.env reference, and a source URL — the shape most of the 500 files will actually have.
Where this leaves the brief
You now have the schema, the parser, the ingest writer, the runtime catalog, and a test baseline. The agent's remaining work is genuinely the work: 500 files, team grouping, call-site updates, and whatever the corpus breaks that these tests didn't anticipate.

PHASE 2-egress:
worker/api/egress.ts
migrations/0013_egress.sql
worker/api/worker-runtime.ts
docs/PHASE-2-egress.md

