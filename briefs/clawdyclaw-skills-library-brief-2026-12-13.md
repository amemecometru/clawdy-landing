# Brief: Clawdyclaw Skills Library (skills-library-001)

Date: 2026-12-13
Owner: Malachi Lane
Status: Phase 1 ready on his go. Nothing in this brief authorizes
deploy, publish, push, or charge. Each phase ends report-and-await.

## Mission

Build the clawdyclaw skills library: a public directory of agent
skills organized by the dev team that wrote them, presented at a
design standard worth publishing, backed by the same skill files
clawdyclaw agents load at runtime. One source of truth serves both
the browsing public and the running agents.

The shape, in his words' intent: left column lists dev teams with
icons and names. Clicking a team (Anthropic, Cloudflare, Vercel...)
opens that team's page listing every skill we log from them, with
real detail, clarity, GitHub links, and use cases. Design is top
notch even if it takes time. Publish, then keep feeding it; reading
skills is itself a source of inspiration for what to build next.

Reference template: officialskills.sh (660 official skills,
publishers column, category counts, search, ranked list). We follow
its information architecture, not its skin. Our pages carry the
hermit identity and the warm/cool color system.

## Why this, why now

- The catalog already exists as data: the file he recovered
  (award-design skill + full official skills list by team) plus the
  skill files he is hand-logging into
  ~/clawdy-landing/worker/agents/skills/ (flat for most, team
  subdirectory for popular teams, e.g. anthropic/).
- Every skill file shares one structure: frontmatter (name,
  description as trigger), install command, when-to-use list, full
  body. Machine-readable catalog, not notes.
- Product filter: visitors browse a library; subscribers get agents
  that run these skills. The library is both storefront and runtime
  inventory.
- It gives the platform a public shape that can grow skill by skill
  without a relaunch.

## Verified starting context (2026-12-13)

- Skill files being created by hand in
  ~/clawdy-landing/worker/agents/skills/: shader-dev, agents-sdk,
  web-perf, workers-best-practices, apollo-server, answers,
  local-pois, accessibility-WCAG2, web-quality-audit; anthropic/
  subdir: webapp-testing, internal-comms, doc-coauthoring,
  brand-guidelines, canvas-design, pptx, web-artifacts-builder,
  xlsx. (From his terminal listing; contents verified for
  local-pois and pptx only.)
- Example structure confirmed from local-pois.md (Brave) and
  pptx.md (Anthropic): YAML frontmatter name/description, install
  command (npx skills add ...), when-to-use, body. pptx frontmatter
  carries "license: Proprietary" - license varies per skill.
- Some skills need API keys (local-pois needs BRAVE_SEARCH_API_KEY).
  Catalog must surface credential requirements.
- Catalog source file contains the award-design skill (coroboros,
  MIT) and the official skills list grouped by team with
  officialskills.sh and GitHub links. Treat as seed data, not
  gospel: verify links before publishing any entry.
- clawdyclaw Worker deployed 2026-12-12 on five custom domains;
  client bundle empty until rebuild trial (restored root index.html)
  proves out. Discord command center Phases 1-2 done locally,
  Phase 3 queue consumer in flight, Phase 4 deploy gated on his go.
  Skills library does not jump that queue; it is the next mission
  after, or parallel only where it cannot collide.
- Hermit identity locked 2026-12-12: pose 3 warm body/teal shell
  carry mark, pose 1 hero/home, warm = home/life, teal/cyan =
  shell/system, cyan only as terminal/seam light.

## Absolute constraints

- Nothing sent, posted, pushed, deployed, or charged without his
  fresh, specific go. Preparation is not permission.
- No new dependencies without explicit instruction, announced with
  reason beforehand.
- License honesty: every published skill entry shows its license.
  Proprietary-licensed skills (e.g. Anthropic pptx) may be listed
  with attribution and links; their full body is republished only
  where the license allows. When in doubt, link out, do not copy.
- No crediting 8B on public pages. No quoting his chat wording into
  page copy; rewrite professionally.
- GSAP motion in every section including hover feedback; never hide
  content behind opacity: 0 waiting on JS.
- Viewer-first: judge pages by what human eyes see, section by
  section, one section at a time when reviewing with him.
- Secrets never in chat or files. Skills needing keys reference the
  vault; key values never appear in catalog data.
- One Worker, one D1 unless he decides otherwise. Library routes
  live in the existing Worker; skill data source decided in Phase 1.

## Design direction (to confirm with him in Phase 2)

- Archetype candidates from the award-design skill: Bento/Card
  (modular tiles, SaaS/AI register) or Editorial (serif + sans,
  reading-first). Directory density argues Bento; skill bodies are
  long-form reading, argues Editorial. Remix is allowed by the
  skill's own rules. His pick, with exemplars shown.
- Calibrate Density/Variance/Motion scores and record in DESIGN.md
  per award-design workflow before building pages.
- Hermit presence: carry mark in header/library identity; hero
  treatment decided with landing walk, not duplicated here.
- Left publishers column, category counts, search - the
  officialskills.sh information architecture, our skin.

## Phases

### Phase 1 - Catalog data model (report and await)

- [ ] Inventory every file in worker/agents/skills/ (name, team,
      license, key requirements, install command, source link).
- [ ] Decide data source: files in repo parsed at build, D1 table,
      or R2. Recommend with reasons; he picks. Must serve both
      public pages and agent runtime loading.
- [ ] Define catalog schema: slug, name, team, description,
      when-to-use, install, source URL, license, required keys,
      category, body location.
- [ ] Seed list: which teams/skills launch first (suggest the ones
      already hand-logged plus Cloudflare set, since agents-sdk /
      workers-best-practices / wrangler serve our own build).
- [ ] Report: inventory table, schema, recommendation, open
      questions. Stop.

### Phase 2 - Design system (report and await)

- [ ] Archetype recommendation with 2-3 exemplars; his pick.
- [ ] Atmosphere calibration (Density/Variance/Motion) presented
      for validation.
- [ ] DESIGN.md produced per Google DESIGN.md standard, hermit
      warm/cool system encoded as tokens.
- [ ] Page inventory: library home, team page, skill page, search
      behavior, category filters.
- [ ] Report with DESIGN.md attached. Stop.

### Phase 3 - Build (report and await)

- [ ] Library routes in existing Worker; pages rendered from
      catalog data, no hand-written per-skill pages.
- [ ] Team pages and skill pages with detail, GitHub links, use
      cases, license, key requirements.
- [ ] GSAP motion every section, hover feedback on cards/rows.
- [ ] Agent runtime reads same catalog (load skill by slug);
      prove one skill loaded by an agent end to end locally.
- [ ] Tests + build clean; fresh-build client bundle verdict
      included if still open.
- [ ] Report in verdict shape with file+line evidence. Stop.
      No deploy.

### Phase 4 - Publish gate (his go only)

- [ ] Deploy on his explicit go; verify live pages on real domain.
- [ ] Announce surface decided by him (landing section, Discord,
      social) - nothing posted without fresh go per surface.
- [ ] Growth loop defined: how new skills get logged, reviewed for
      license/keys, and added; reading skills as inspiration is
      part of the loop, not a distraction from it.

## Open questions for him (not blockers for Phase 1)

- Library URL: clawdyclaw.com/skills, or a subdomain?
- Launch set size: hand-logged ~17, or seed wider from catalog?
- Do non-subscribers see full skill bodies where license allows,
  or summaries with bodies behind sign-in?
- Team icon source: GitHub avatars, or drawn marks?

## Status log

- 2026-12-13: Brief written at his request after he recovered the
  catalog file and began hand-logging skills. Phase 1 not started;
  Discord Phase 3/4 remain ahead in the riding order.
- 2026-12-13: Phase 1 DONE (report below), local only, nothing
  deployed. He picked this over the hermit scroll hero.
- 2026-12-13: Phase 2 DONE: DESIGN.md at repo root; framer-motion
  chosen for motion (architecture match, his instruction).
- 2026-12-13: Phase 3 DONE LOCALLY: /studio/skills routes, API, agent
  runtime proof, 249 tests green, build clean. Not deployed.

## Phase 1 report (2026-12-13)

### Inventory - every file in worker/agents/skills/ (17)

| slug | file | license | keys | source |
|---|---|---|---|---|
| addyosmani/accessibility | accessibility-WCAG2.md | MIT | - | addyosmani/web-quality-skills |
| addyosmani/web-quality-audit | web-quality-audit.md | MIT | - | addyosmani/web-quality-skills |
| anthropic/brand-guidelines | anthropic/brand-guidelines.md | Complete terms | - | anthropics/skills |
| anthropic/canvas-design | anthropic/canvas-design.md | Complete terms | - | anthropics/skills |
| anthropic/doc-coauthoring | anthropic/doc-coauthoring.md | unknown | - | anthropics/skills |
| anthropic/internal-comms | anthropic/internal-comms.md | Complete terms | - | anthropics/skills |
| anthropic/pptx | anthropic/pptx.md | Proprietary | - | anthropics/skills |
| anthropic/web-artifacts-builder | anthropic/web-artifacts-builder.md | Complete terms | - | anthropics/skills |
| anthropic/webapp-testing | anthropic/webapp-testing.md | Complete terms | - | anthropics/skills |
| anthropic/xlsx | anthropic/xlsx.md | Proprietary | - | anthropics/skills |
| brave/answers | answers.md | unknown | BRAVE_SEARCH_API_KEY | brave/brave-search-skills |
| brave/local-pois | local-pois.md | unknown | BRAVE_SEARCH_API_KEY | brave/brave-search-skills |
| cloudflare/agents-sdk | agents-sdk.md | unknown | - | cloudflare/skills |
| cloudflare/web-perf | web-perf.md | unknown | - | cloudflare/skills |
| cloudflare/workers-best-practices | workers-best-practices.md | unknown | - | cloudflare/skills |
| minimax-ai/shader-dev | shader-dev.md | unknown | - | MiniMax-AI/skills |
| other/apollo-server | apollo-server.md | MIT | - | apollographql (no install line) |

Teams and counts: anthropic 8, cloudflare 3, addyosmani 2, brave 2,
minimax-ai 1, other 1. The design-system seed catalog holds ~930
entries across 63 sections; only these 17 have full bodies logged.

Notes: four files have malformed frontmatter (`name:agents-sdk` with no
space after the colon) - the parser tolerates it because the slug falls
back to the filename. apollo-server has no `npx skills add` line, so its
team comes from the repo URL and it lands under `other` until a source
is recorded. Only 3 of 17 carry an explicit open license.

### Schema (implemented in worker/skills-library/catalog.ts)

SkillEntry: slug (`<team>/<name>`), name, team, description (the
frontmatter trigger), whenToUse[], install, sourceUrl, license,
bodyPublishable, requiredKeys[], file, body.
SkillTeam: id, name, count.

License honesty is encoded, not editorial: `bodyPublishable` is true
only for an explicit open license (MIT/Apache/BSD...). "unknown",
"Complete terms in LICENSE.txt" and "Proprietary" all render as
link-out entries. Today that is 14 of 17 link-out, 3 publishable.

### Recommendation: file-based catalog, bundled at build

Skills stay markdown in worker/agents/skills/, imported with
`import.meta.glob(..., { query: "?raw", eager: true })` and parsed in
TypeScript. Reasons:

1. One source of truth: the same files agents load are the files the
   library shows. No sync job, no drift.
2. Proven in this exact build: after adding the import, `vite build`
   bundles the skill bodies into dist/clawdyclaw/index.js (checked for
   the Brave header text). The glob works under the Cloudflare plugin.
3. Size is fine: 180K of markdown total, against a 2.1MB worker bundle
   today.
4. Adding a skill is dropping a file in - no migration, no deploy
   script beyond the normal one.

Rejected for now: D1 table (needs a migration + a sync step that can
drift from the files; worth it only when skills are edited at runtime)
and R2 (extra binding for 180K of text). If runtime editing ever
matters, the catalog module is the seam: the pages call
SKILLS/listTeams/getSkill, not the files directly.

### Seed list for launch

The 17 logged skills, all of them: anthropic (8), cloudflare (3),
addyosmani (2), brave (2), minimax-ai (1), apollo-server (1). The
Cloudflare set stays because it serves our own build. Wider teams
from the seed catalog can be listed as link-out entries in Phase 3
without their bodies.

### Open questions (need his answer before Phase 2/3)

- Library URL: clawdyclaw.com/skills or a subdomain? (unchanged)
- Bodies behind sign-in or open where the license allows? The 3
  publishable ones are the only bodies we could show openly today.
- Team icon source: GitHub avatars or drawn marks?
- apollo-server has no upstream skill URL - link its repo, or drop it
  until a source is recorded?
- Non-open-license bodies: show summary + link only (my default), or
  list them at all?

### Verdict

- Phase 1 checkboxes: inventory DONE, data source decided (recommendation
  above, awaiting his pick), schema DONE, seed list DONE, report DONE.
- Tests: test/skills-catalog.test.ts, 9 tests (parsing, team grouping,
  license policy, key detection, search, agent-runtime lookup by slug).
  Full suite 232 passed, 2 skipped. `tsc --noEmit` clean.
- Boss status: catalog boss captured locally; pages boss at large
  (Phase 3). Nothing deployed.

Stopping here per the brief: Phase 2 (design system) awaits his go.

### URL + render path recommendation (awaiting his pick)

He asked which path is fastest to render and least error-prone, with
agents.clawdyclaw.com available as a subdomain. Recommendation:
clawdyclaw.com/skills, rendered by the existing SPA.

| Path | Work | Difficulty | Error surface |
|---|---|---|---|
| clawdyclaw.com/skills (recommended) | one client route in src/App.tsx + catalog API route in the Worker | low | smallest: no DNS, no route table edit, no hostname branching |
| agents.clawdyclaw.com | same pages plus hostname branching in the SPA to keep Studio and library apart | medium | identity collision: that host is the Studio's, and every route now depends on the host |
| server-rendered /skills in the Worker | new run_worker_first entry, HTML templates in Hono, design system rebuilt outside React | high | design drift from the SPA's components; slower to build |

Why the recommended path is fastest and safest:

- No infrastructure change. /skills is served by the existing SPA
  fallback (not_found_handling: single-page-application), and the
  catalog API sits under /api/* which is already run_worker_first.
  A subdomain adds no rendering speed - same Worker, same bundle.
- The design system is React + Tailwind in src/; the screenshot's
  search box, filter chips and team sections are client-side
  interactivity. Server-rendering them means rebuilding that surface
  twice.
- One catalog, two consumers stays intact: pages call
  GET /api/v1/skills (backed by worker/skills-library/catalog.ts),
  the agent runtime keeps calling getSkill(slug) directly.

Known dependency conflict for Phase 3: the brief mandates GSAP, but
gsap is not in package.json and adding it needs his explicit
instruction. framer-motion is already installed; otherwise he
approves gsap by name before motion work starts.

## Phase 2 report (2026-12-13) - DESIGN.md produced

His go given ("Go ahead"). Routing answer folded in: the library lives
in the Studio workspace, so every route is under /studio/skills and the
older routing needs no edits - StudioPage already prefix-matches
sections (src/pages/studio-page.tsx:48-58) and App.tsx:46 sends all
/studio* to it. One NAV entry, one REAL_PATH entry, one prefix check.

### Deliverables

- [x] Archetype recommendation with exemplars: Bento / Card as parent,
      remixed with Editorial for the skill reading page. Exemplars:
      Anime.js v4 (Bento), Siena Film Foundation (Editorial),
      officialskills.sh (IA only, not its skin). His pick still open,
      but he delegated ("whatever that turns out to be is fine").
- [x] Atmosphere calibration: Density 7, Variance 5, Motion 6 (Bento
      defaults 7/4/4; variance +1 for the asymmetric rail/column/panel
      layout, motion +2 because the brief mandates motion everywhere).
      Presented for validation.
- [x] DESIGN.md produced at repo root per the Google DESIGN.md
      standard: YAML tokens (canonical + extension namespaces) and the
      eight ordered prose sections. Hermit warm/cool system encoded:
      warm = human content, teal = system facts, cyan = terminal/seam
      only.
- [x] Page inventory: /studio/skills (home), /studio/skills/:team,
      /studio/skills/:team/:skill, query-param search/filter state;
      API GET /api/v1/skills and GET /api/v1/skills/:team/:skill.

### From the screenshot (settles layout detail)

Left rail: brand + version, search, publisher chips with counts,
sponsors, browse-all. Main: page header, breadcrumb, team-grouped card
sections with install line and GitHub link per card. Hermit panel
bottom right: "carrying the workshop" + runtime line + console snippet.
Adopted as-is in DESIGN.md section 4.

### Open items before Phase 3

- Validate the three atmosphere scores.
- Motion: DECIDED 2026-12-13 - framer-motion, not GSAP. His instruction:
  architecture choices must match each other. The app is React + shadcn-
  style components + lucide + Tailwind v4, and framer-motion is already
  used in 8 components (landing sections, Studio pieces); GSAP appears
  nowhere in the codebase. One motion architecture, no new dependency.
  This supersedes the brief's GSAP line, which was written before the
  stack check.
- Category filters: the skill files carry no category field today;
  filters are team / license / required key until they do.

Stopping here per the brief: Phase 3 (build) awaits his go.

## Phase 3 report (2026-12-13) - built, local only, nothing deployed

His go given ("go for it"; routing confirmed: the library is entered from
the Studio workspace, so all routes are /studio/skills/*).

### DONE / NOT DONE per checkbox

- [x] Library routes in the existing Worker, pages from catalog data -
      DONE. API: worker/api/skills.ts, mounted at worker/index.ts:195
      (/api/v1/skills). Client: src/pages/studio/skills-page.tsx, routed by
      src/lib/skills-route.ts:15. No hand-written per-skill pages: every
      card, team section and skill page renders from SKILLS.
- [x] Team pages and skill pages with detail, GitHub links, use cases,
      license, key requirements - DONE.
        /studio/skills                 home: rail + team-grouped cards
        /studio/skills/:team           team page with repo link + count
        /studio/skills/:team/:skill    detail: license, keys, install,
                                       when-to-use, source link, body
        /studio/skills?q=&team=        shareable filter state
      Body is republished only for explicit open licenses
      (worker/skills-library/catalog.ts publicSkill); otherwise link out.
- [x] Motion in every section, hover feedback on cards/rows - DONE with
      framer-motion (his architecture instruction), not GSAP. Card grid
      reflows with layout + AnimatePresence, cards lift on hover, and
      MotionConfig reducedMotion="user" (skills-page.tsx:464) honors
      prefers-reduced-motion.
- [x] Agent runtime reads the same catalog; one skill loaded end to end
      locally - DONE. Discord /clawdy run <skill> (worker/api/discord-queue.ts:218,
      loadSkill at :244) loads the skill's full body from the same catalog.
      End-to-end test: test/discord-queue.test.ts:294 "queue -> catalog ->
      channel reply" asserts the reply carries brave/local-pois, its install
      line and BRAVE_SEARCH_API_KEY. Runtime vs public split proven too:
      /api/v1/skills/anthropic/pptx withholds the body; loadSkill("pptx")
      returns it for the agent.
- [x] Tests + build clean; fresh-build client bundle verdict - DONE.
      249 passed, 2 skipped; tsc --noEmit clean; vite build writes
      dist/client/index.html (1.05 kB) - the blank-pages prerequisite is
      satisfied by this build; the /studio/skills route is in the bundle.
- [x] Report in verdict shape with file+line evidence - this section.

### Routes, cohesive with the older codebase

StudioPage already prefix-matches sections (src/pages/studio-page.tsx:48-58)
and App.tsx:46 sends every /studio* path to it. The library added ONE section:
NAV entry, REAL_PATH entry and the /studio/skills prefix check
(studio-page.tsx:58). No older route was edited. Sub-navigation inside the
library uses pushState + popstate, so team and skill pages are shareable.

### New subordinates found

- The skill files carry no category field, so the rail filters on publisher
  (plus API params for license and required key). Category filters wait for
  files that declare one.
- 1892x1067 screenshot read at 4 crops; adopted: left rail, grouped sections,
  hermit panel. Sponsors row dropped - there are no real sponsors to show.
- Console dev-server verification was impossible in this sandbox (remote
  bindings need network); the page was instead rendered in headless Chromium
  against the built bundle with API fixtures. Screenshots reviewed for home,
  team, skill (open + withheld) and mobile.

### Boss status

- Catalog boss: captured.
- Pages boss: captured locally, not deployed.
- Agent-runtime boss: captured locally (Discord run path).

Next phase: Phase 4 (publish gate) only on his explicit go. Nothing deploys
on momentum.
