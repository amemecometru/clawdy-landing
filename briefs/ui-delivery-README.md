# Studio UI decision + Skills Library sidebar patch
2026-12-25 | Source-based additive changes for ClawdyClaw; optional Webhooks.email visual component kit.

## Apply to ClawdyClaw

Extract outside the repo. From Penguin:

```bash
cd ~/clawdy-landing
git status --short
git apply --check /path/to/extracted/skills-sidebar.patch
git apply /path/to/extracted/skills-sidebar.patch
git diff --check
npm run lint
npm test
npm run build
npx wrangler deploy --dry-run
```

If the patch check fails, stop and reconcile local edits; do not force apply. The patch was checked against the supplied archive both with and without the BYO integration patch. It edits only the Skills Library page and adds library-rail.tsx / library-rail.css under src/components/skills. No D1 migrations, backend code, Wrangler settings, credentials, or generated dist edits. No additional packages.

Default desktop width 288px; resize between 248–560px (limited by available space). The publisher grid goes from 1 to 2 columns when its own content width reaches 392px, independent of viewport breakpoints. 'All' stays full-width. Fold toggle retains the chosen width during the page session. Grip supports pointer capture and Arrow Left/Right, Home/End. Mobile filter drawer stays in place and uses the same publisher grid. Publisher monograms removed in filter tiles only; team headings and skill cards stay unchanged. The existing Hermit panel is untouched, as is the slug API.

Manual acceptance: on desktop visit /studio/skills; open/close sidebar; drag wider and narrower; keyboard-resize; use publisher filter, search, All, Clear filters; open skill and team routes; verify mobile drawer; check no overflow at 1024px, 1280px, and 1920px. Confirm existing BYO link if pilot applied. Only deploy after checks. Actual React bundle/UI not validated here: archive omitted full component tree/dependencies, and local Chromium executable was broken.

## Retain primitives, retire unnecessary surfaces
- Keep src/components/ui (button, card, field, input, accordion, etc.), lucide-react, and shared utility/style tokens. These are presentation primitives, not agent integrations.
- Retain skills API, skill card/body, agent editor, task and executor systems, Studios' room logic and existing auth. Do not expose owner telemetry, vault, arbitrary execution or public rooms to customer accounts.
- Current app sends /studio to Operations; existing StudioPage composes Operations, Board, Capabilities, Activity, Marketplace, Vault and Skills. The earlier pilot adds a separate BYO route in App.tsx before that general catchall; it does not connect the old views to new APIs.
- Later, design an authenticated owner workspace with agents, workflows, front desk, opportunities, approvals and activity, backed by tenant-scoped endpoints. Keep operator-only diagnostics as separate routes. Audit each old view's imports and real functionality first; migrate working features then remove only dead page modules. No blanket delete.
- Use a unified ClawdyClaw palette (proposal: off-black, charcoal, porcelain/silver, Clawdy orange; reserve teal for status rather than a second brand). This patch preserves current theme tokens pending a full styles and component audit. The owner should approve final token values.

## Webhooks.email component kit (OPTIONAL, not a backend patch)
The three uploaded design notes contain a mix of reference diagnostics, generated suggestions, and desired implementation. The useful design concepts are: square corners; 1px separators; 3/2/1 responsive grid; 24px padding; 150ms interaction feedback or 500ms layered gradient; aligned action links; fold-out resource panel; motion reduced when requested. The kit is an original implementation, not copied proprietary site code.

Files in webhooks-email-kit:
- preview.html: self-contained illustrative landing section and a working resource finder
- terminal.css: scoped CSS with theme tokens and responsive bento/terminal styles
- terminal.mjs: pure browser resource finder, with fold, Escape and search; no backend calls
- terminal.test.mjs: logic test with lightweight DOM stub; run node --test terminal.test.mjs

Preview separately, do NOT overwrite the live landing/index.html. From extracted kit directory:
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Open http://127.0.0.1:8080/preview.html. To integrate after reviewing, copy the CSS/module to landing/ under new names, copy only desired HTML blocks, link CSS and initialize module with the approved list. Change --wh-* tokens to match actual landing/styles.css, which was not in the supplied archive. Verify links and layout prior to deploy. The default example points to public resources specified by owner; it does not claim AI answers or a live queue. The general landing page and actual docs body were not supplied. No API credentials belong in JavaScript.

## Product gates
Public terminal today: public discovery links. Later: server-backed search over published docs and permitted public skill metadata only, rate limit/budget, citations, fallback. Distinct private queue panel: authenticated per-tenant work and delivery history, real status from persisted jobs/receipts. Never use animation to imply work performed. Do not replace Hermit skill-slug functionality until a replacement preserves it.

BYO agent draft → validate published trusted skill revision → scoped tools and permissions → approval → durable task execution → verified output/artifact → activity/receipt. Client UI is a view of this workflow, not its authorization mechanism. Current pilot only saves drafts, not execution/inboxes.
