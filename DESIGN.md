---
version: alpha
name: Clawdy Skills Library
description: Public directory of agent skills by dev team, inside the clawdyclaw Studio. One catalog serves the browsing visitor and the running agents.
colors:
  background: "#070606"
  surface: "#141111"
  surface-raised: "#1b1715"
  surface-inset: "#0d0b0a"
  text-primary: "#d7cac9"
  text-secondary: "#8a7d6f"
  text-tertiary: "#6b5f52"
  text-inverse: "#070606"
  accent-warm: "#e35234"
  accent-warm-soft: "#f0b56a"
  accent-cool: "#2fb8a6"
  accent-cool-bright: "#8fe8e1"
  border: "#2a2420"
  border-strong: "#3b332c"
  danger: "#e8112d"
typography:
  display:
    fontFamily: Inter
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -0.02em
  h1:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.01em
  h2:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.25
  h3:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.65
  body-reading:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.75
  small:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.08em
  mono:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 999px
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  xxxl: 64px
components:
  sidebar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: 20px
    width: 288px
    height: 100%
  search-field:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.text-primary}"
    typography: "{typography.small}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  filter-chip:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
    height: 28px
  filter-chip-active:
    backgroundColor: "{colors.accent-cool}"
    textColor: "{colors.text-inverse}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
    height: 28px
  skill-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: 20px
  skill-card-hover:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
  install-line:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.accent-cool-bright}"
    typography: "{typography.mono}"
    rounded: "{rounded.sm}"
    padding: 8px
  team-header:
    textColor: "{colors.text-primary}"
    typography: "{typography.h2}"
    padding: 8px
  hermit-panel:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.text-secondary}"
    typography: "{typography.small}"
    rounded: "{rounded.xl}"
    padding: 24px
  breadcrumb:
    textColor: "{colors.text-secondary}"
    typography: "{typography.small}"
    padding: 4px
motion:
  duration-instant: 100ms
  duration-fast: 150ms
  duration-base: 300ms
  duration-reveal: 600ms
  duration-cinematic: 900ms
  ease-standard: cubic-bezier(0.22, 1, 0.36, 1)
  ease-seam: cubic-bezier(0.16, 1, 0.3, 1)
  ease-exit: cubic-bezier(0.4, 0, 1, 1)
  stagger-card: 40ms
shadows:
  lift: 0 8px 24px -12px rgb(0 0 0 / 0.6)
  seam-glow: 0 0 0 1px rgb(47 184 166 / 0.35)
  focus: 0 0 0 2px rgb(143 232 225 / 0.6)
borderWidths:
  hairline: 1px
  strong: 2px
opacity:
  muted: 0.6
  ghost: 0.35
  seam: 0.8
breakpoints:
  sm: 640px
  md: 768px
  lg: 1024px
  xl: 1280px
zIndex:
  base: 0
  sticky: 10
  overlay: 20
  toast: 30
scrollTriggers:
  reveal-start: "top 85%"
  pin-hermit: "top top"
---

# Skills Library

## 1. Overview

**What it is.** The public directory of agent skills by dev team, living in the
Studio at `/studio/skills`. One catalog (`worker/skills-library/catalog.ts`)
serves both the browsing visitor and the running agent.

**Archetype.** Bento / Card as parent DNA, remixed with Editorial for the skill
reading page. The directory is modular tiles in an asymmetric grid (Bento);
a skill body is long-form reading with a measured column (Editorial). Per the
remixing rule, Bento owns layout and surface, Editorial owns the reading page.

**Exemplars.** Anime.js v4 (Bento canonical), Siena Film Foundation (Editorial),
officialskills.sh (information architecture only — publishers column, counts,
search; not its skin).

**Atmosphere (calibrated, awaiting his validation).** Density 7 · Variance 5 ·
Motion 6. Bento defaults are 7/4/4. Variance rises one point because the
screenshot's layout is deliberately asymmetric (fixed rail + flowing column +
hermit panel); Motion rises two because the brief mandates motion in every
section with hover feedback, while staying short of cinematic.

**Signature moment.** *The seam index.* Choosing a publisher filter re-flows the
card grid with a Flip transition while a hairline seam-light traces the active
chip and the hermit panel's shell turns to face the chosen team. One gesture
ties the warm (human) and cool (system) halves of the identity together.

**Illustration direction.** The hermit is line-and-fill vector art in the shell
palette: matte teal shell, warm body, cyan only as terminal/seam light. It is
the carry mark, not a mascot performance: no grin, no wave.

**Copy register.** Precise, plain, developer-to-developer. Sentences state what
a skill does and when to use it. No hype adjectives, no exclamation marks.

## 2. Colors

The palette is the hermit identity expressed as light.

- **Warm = home / life.** `accent-warm` (ember) marks human-authored things:
  team names, active reading position, the hermit's body. `accent-warm-soft`
  is lamp light for highlights on warm surfaces only.
- **Teal = shell / system.** `accent-cool` marks machine facts: counts,
  filter state, license and key badges, the shell itself.
- **Cyan = terminal / seam light only.** `accent-cool-bright` appears only in
  monospace context (install commands, code, the seam hairline). Never as a
  large fill, never as body text color.
- **Surface ladder.** `background` is the page, `surface` is cards and the rail,
  `surface-raised` is hover/active, `surface-inset` is the recessed well for
  terminal lines and the hermit panel.
- **Text ladder.** `text-primary` for content, `text-secondary` for metadata
  (AA on dark surfaces at 5:1), `text-tertiary` for decoration and borders only
  (3:1, never body text).

Contrast: every text pairing clears WCAG AA (4.5:1) on its surface; porcelain on
obsidian is 13:1+, secondary on obsidian is 5:1, teal on obsidian is 8:1. Filters
and focus rings rely on color plus shape (pill outline, 2px ring), never color
alone.

## 3. Typography

Inter for everything human, JetBrains Mono for everything the machine says.
Both already load in the project; no new font dependency.

- Display and headings tighten tracking as they grow (`-0.02em` at 40px).
- Metadata labels are uppercase, letter-spaced, 11px. They name a thing
  (`PUBLISHER`, `LICENSE`, `REQUIRES`), they never carry sentences.
- Skill bodies use `body-reading` at a 68ch maximum measure. Code blocks and
  install lines use `mono`.
- Counts are always mono: `930` in the chip, `17` beside Anthropic.

## 4. Layout

**Shell.** Inside the Studio: fixed left rail (288px) + fluid main column +
anchored hermit panel (bottom right on desktop, inline at the end on mobile).
Below 1024px the rail collapses to a drawer; below 768px filters become a
horizontally scrolling chip row.

**Page inventory and routes.**

| Route | Page | Content |
|---|---|---|
| `/studio/skills` | Library home | Rail (brand, version, search, publisher chips with counts, sponsors, browse-all), team-grouped card sections, hermit panel |
| `/studio/skills/:team` | Team page | Team header with count and source repo, every skill from that team, back to library |
| `/studio/skills/:team/:skill` | Skill page | Name, team, license, key requirements, install line, source link, when-to-use, body (only when `bodyPublishable`; otherwise summary + link out) |
| `/studio/skills?q=&team=` | Search / filter state | Query params mirror the rail controls so filtered views are shareable |

The literal `/studio/skills/team/:team` shape is the fallback if team slugs need
a reserved namespace later; today team ids come from the catalog and cannot
collide.

**Data.** `GET /api/v1/skills` (list, no bodies), `GET /api/v1/skills/:team/:skill`
(body gated by license). The agent runtime keeps loading by slug through
`getSkill()` directly.

**Routing cohesion.** The Studio already prefix-matches sections
(`src/pages/studio-page.tsx:48-58`) and `App.tsx:46` sends all `/studio*` to it.
Adding the library is one NAV entry, one REAL_PATH entry and one prefix check,
with no edits to older routes.

**Grid.** Cards flow in an asymmetric two-column band on desktop (the
screenshot's rhythm), one column below 768px. Team sections are separated by a
hairline rule and a sticky team header.

## 5. Elevation & Depth

Flat by default; depth is light, not shadow. Cards sit on `surface` over
`background` with a hairline border. Hover raises to `surface-raised` plus
`{shadows.lift}`. The hermit panel is the only recessed well (`surface-inset`)
with `{shadows.seam-glow}` on its inner edge. Focus is always visible:
`{shadows.focus}`.

## 6. Shapes

Rounded rectangles, one family: 8px controls, 12px cards and rail, 16px hermit
panel, pill chips. The shell motif appears only as the spiral carry mark and the
seam hairline, never as decorative clip-paths on content cards.

## 7. Components

- **Sidebar** (`sidebar`): brand row, version label, search field, filter chips
  with counts, sponsor slots, browse-all link. Sticky, independent scroll.
- **Search field** (`search-field`): placeholder "Search skills, teams, commands".
  Filters on input; `/` focuses it.
- **Filter chip** (`filter-chip`, `filter-chip-active`): `All 930` first, then
  teams by count. Active chip is teal with inverse text; counts sit in mono.
- **Skill card** (`skill-card`, `skill-card-hover`): name (h3), team chip,
  description (2-line clamp), install line in mono with a copy control,
  GitHub link, license and key badges. Whole card is a link to its skill page;
  the copy and GitHub controls stop propagation.
- **Install line** (`install-line`): `npx skills add <repo> --skill <name>`.
  Copy button confirms with a warm check for 1.2s.
- **Team header** (`team-header`): team name, count, source repo link. Sticks
  under the top edge while its section is in view.
- **Hermit panel** (`hermit-panel`): the shell illustration, "carrying the
  workshop", and the runtime line: load any skill by slug; the same files
  agents read at runtime.
- **Breadcrumb** (`breadcrumb`): Library / Team / Skill.

Motion per component: chips cross-fade state at `{motion.duration-fast}`; the
grid re-flows with Flip at `{motion.duration-base}` with
`{motion.stagger-card}`; cards reveal on scroll at `{motion.duration-reveal}`
with `{motion.ease-standard}`; hover lifts in `{motion.duration-fast}`. Hover
feedback exists on every interactive element.

## 8. Do's and Don'ts

**Do**

- Keep one catalog as the source: pages and agents read the same files.
- Show license on every entry; link out when the license is unclear.
- Use teal for system facts, warm for human content, cyan only in mono.
- Keep every route under `/studio/skills` shareable via query params.
- Reveal on scroll without hiding content first: no `opacity: 0` waiting on JS.
- Respect reduced motion: Flip and reveal collapse to instant opacity at
  `prefers-reduced-motion: reduce`.

**Don't**

- Don't copy a skill body whose license is proprietary or unclear.
- Don't publish key values; show the variable name (`BRAVE_SEARCH_API_KEY`)
  and point to the vault.
- Don't add a dependency for motion without his explicit instruction. GSAP is
  mandated by the brief but absent from package.json; the installed motion
  system is framer-motion, already used across the landing and Studio
  components, so the library uses framer-motion (`motion.div`, `AnimatePresence`,
  `LayoutGroup`) and stays on one motion architecture with the rest of the app.
- Don't credit 8B anywhere on public pages.
- Don't quote his chat wording into page copy; rewrite professionally.
- Don't nest the library in a second Worker or store its data in a second D1.
