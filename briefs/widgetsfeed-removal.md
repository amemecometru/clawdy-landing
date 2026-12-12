Remove WidgetsFeed / portal widgets from clawdy-landing entirely.

Files and what comes out:
- src/pages/studio/command-center.tsx — widgets state, fetch, mounted-widgets grid, drawer usage, portal_widgets payload field, widget count in the sync message. Keep everything else on the page working.
- src/components/studio/widget-feed-drawer.tsx — delete the file.
- src/lib/api.ts — the WidgetFeed client functions (fetchWidgets and the mount/unmount calls) and their types.
- src/pages/docs/docs-nav.ts — the "Dashboard widgets" entry.
- worker/api/feeds.ts — the /portal/widgets routes. If the file holds non-widget routes, keep those and remove only the widget routes. If widgets are all it holds, delete the file and remove its import and mount from worker/index.ts.
- worker/index.ts — the widgets URL in the discovery object (around line 271).
- worker/db/schema.ts — the CREATE TABLE for portal_widgets. Do NOT drop the table in D1; code removal only.
- public/mcp.json and public/.well-known/mcp.json — the widgets endpoint line in both.

Rules: no dependency changes. No other refactors. 
Verify before reporting done: 
  grep -RInE 'WidgetsFeed|portal_widgets|portal/widgets' worker/ src/ public/
must return nothing, and the project's typecheck/build must pass.
Report file by file what was removed.
