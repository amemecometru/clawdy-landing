# Clawdy agent and editorial cards

Open index.html with its stylesheet and three icons, or use standalone.html. The standalone file is a generated preview. Edit index.html and cards.css as the source pair.

## Evidence and choices

- The local coding-agents brief describes a 320px minimum height, 28px compact padding, layered pattern, 24% grain and 46% wave opacity. This adaptation gives each tool a different texture. The three ambient cycles (7s, 7.5s, 12s) run only on interaction. The 500ms ease-out opacity transition is independent. On touch, art is visible at rest. Reduced motion freezes the layers.
- The local Pick Your Agent export supplies 640px and 1024px breakpoints, 24px padding for compact cards, a 150ms color transition and edge ownership. The live [agent picker](https://developers.cloudflare.com/agent-setup/#pick-your-agent) screenshot shows vendor labels, icons and bottom actions. Firecrawl extracted #fcfcfc, #181818 and #ff5e1e. We use #ededed single seams per the earlier Firecrawl study, with a darker accent for small labels. The last tablet card fills both columns. The arrow and text remain visible without hover.
- The local header-row brief supplies the 500ms easing and artwork scale and rotation. We move the internal illustration only to keep edges aligned.
- [Radar 2026](https://radar.cloudflare.com/year-in-review/2026) shows a dotted blue field, textured numerals and a warm horizon. The asymmetrical report and article layout is original. The arcs, light, colors and editorial wording are proposed choices. No chart or measured geographical data is implied.
- The two reference screenshots were desktop captures. Motion and responsive values originate in the supplied briefs or this prototype. The two new Firecrawl requests each reported one credit.

## Reuse

Keep the .folio ancestor. Copy a .heading and .tiles pair. Use the three-agent pattern for peer choices and the lead plus stories for a main article and supporting links. Each card is one anchor. Keep vendor marks separate from decoration. For the dark Studio shell override --ink, --paper, --line and --accent, then check secondary text, contrast and dark icon variants. No application bindings or analytics are included.

## Icon provenance

Third-party identifiers from Cloudflare's public guide assets. Check brand usage before distribution or substituting them into a commercial identity.

- [Codex](https://developers.cloudflare.com/icons/agents/codex/light.svg)
- [Claude](https://developers.cloudflare.com/icons/agents/claude/light.svg)
- [Cursor](https://developers.cloudflare.com/icons/agents/cursor/light.svg)
