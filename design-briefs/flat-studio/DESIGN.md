# Clawdy Flat Studio

Open preview.html directly or visit /flat-studio/workspace in the Clawdy development app. The single-file demo embeds the artwork and runtime. No uploads, account access or remote saves. The controls edit a local design study. Export CSS writes the selected base surface, compatible ink, named color tokens, type size, divider width and radius. Editing state resets on reload.

## Reference evidence

- User capture ../flat-studio-workspace-01.png shows a tall settings card, two smaller rows, and edge-faded interface fragments. It identifies the Framer feature bento. No live user DevTools session or selected node was available.
- [Framer](https://www.framer.com/) via Firecrawl and Chrome DevTools Protocol. The public homepage capture used a black canvas, white foreground and blue and purple accents. The hero screenshot and supplied bento screenshot represent different scroll positions. DevTools measurements used the saved public HTML with scripts and remote assets disabled after live navigation timed out. They establish static layout and media rules, not playback timing.
- A 1440px viewport yielded 400 × 480, 400 × 240 and 800 × 480 cards with 25px padding. The 940px sample included 450px and 900px cards. At 390px cards were 350px wide with 20px outside margins. Breakpoints were 810 and 1200. The mobile ticker was 390 × 35 with 25px and 44px gaps at different levels. It is separate from the large bento cards.
- [21st Dice UI marquee](https://21st.dev/@diceui/components/marquee), [Goose UI marquee](https://21st.dev/@goosen-x/components/gooseui-marquee) and [palette reference](https://21st.dev/%40ravikatiyar162/components/color-palette) were public discovery links. CLI access required sign-in. No third-party theme or component source was imported.

## Adaptation

The layout keeps a tall editorial cover, four working controls, 1px directional seams and zero gaps. The moving rail is an original image selector, using three existing Clawdy illustrations in five color treatments. Source assets are the two hermit WebPs and geo-hero.webp in design-briefs. Reuse the layout and replace those images for another brand. The speed slider controls the rail. Pausing stops the rail, lighting and waveform. Keyboard focus stops the reel. Reduced motion starts paused.

| Role | Color |
|---|---|
| Page and deepest inset | #070606 |
| Graphite and slate | #171717 / #313132 |
| Structural separator | #383635 |
| Steel and silver | #888783 / #C0C0C0 |
| Main type | #F6F3EB |
| Khaki and sand | #C9B892 / #E7D9BD |
| Rust and clay | #7E1900 / #AD4224 |
| Ember and apricot | #EC704C / #FFB393 |
| Success, warning, error | #8FD6BB / #F3C36D / #FF978F |
| Focus | #FFBC89 |

The type sample computes sRGB relative luminance for each new shade, picks black or white using the higher contrast ratio and paints its text backing in the same frame. Decorative curves stay behind that backing. 10,001 evenly spaced mixes for each of six swatches produced a minimum ratio of 4.585. This result covers the adaptive sample only. The poster title uses a bottom scrim, not pixel sampling. Use stronger boundaries for inputs than for structural lines.

## Verification

The standalone component was exercised at 320, 390, 810, 1024 and 1440 CSS pixels. Cover selection, pause, reset-on-reload under reduced motion, title editing and CSS download were exercised in Chromium. Screenshots were taken with reduced motion. The stand-alone build uses system font fallbacks. The host requests Inter and JetBrains Mono. Test the full app with its own auth and deployment configuration before publishing.
