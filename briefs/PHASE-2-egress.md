~/clawdy-landing$ git commit -m "feat(skills): catalog 500 skills — D1 metadata, on-demand bodies

- parse.ts: pure parser, no import.meta.glob; team from directory only
- team-aliases.ts: manifest section/org → canonical team id
- catalog.ts: async D1 reads, body from D1 (R2 when enabled), trust gate
- exclusions.ts: Brave and Microsoft excluded at source
- schema.ts: skills, skill_teams, worker_tenants, worker_versions, egress_allowlist
- scripts: fetch-skills, ingest-skills
- Studio: 5 bridge components unblock tsc

Bundle: 2456 KiB → 2290 KiB, 0 inlined skill bodies.
tsc: 0 errors. vitest: 281 passed, 2 skipped."
[phase-i-cli-docs 875d4c0] feat(skills): catalog 500 skills — D1 metadata, on-demand bodies
 366 files changed, 79516 insertions(+), 407 deletions(-)
 create mode 100644 DESIGN.md
 delete mode 100644 MEMORY.md
 create mode 100644 briefs/PHASE-2-egress.md
 create mode 100644 briefs/PHASE-3-unify-sites.md
 create mode 100644 briefs/award-design.md
 create mode 100644 briefs/clawdyclaw-hermit-scroll-hero-idea-2026-12-12.md
 create mode 100644 briefs/clawdyclaw-skills-library-brief-2026-12-13.md
 create mode 100644 briefs/discord-phase4-order-2026-12-13.md
 create mode 100644 briefs/missed-files.md
 create mode 100644 briefs/open-issues.md
 create mode 100644 briefs/skills-library-at-scale-500skills-one-catalog.md
 create mode 100644 briefs/skills-manifest.md
 delete mode 100644 index.html
 create mode 100644 migrations/0012_skills.sql
 create mode 100644 migrations/0013_egress.sql
 create mode 100644 scripts/README.md
 create mode 100644 scripts/fetch-skills.ts
 create mode 100644 scripts/ingest-skills.ts
 create mode 100644 src/components/skills/hermit-panel.tsx
 create mode 100644 src/components/skills/skill-body.tsx
 create mode 100644 src/components/skills/skill-card.tsx
 create mode 100644 src/lib/skills-route.ts
 create mode 100644 src/pages/studio/skills-page.tsx
 create mode 100644 test/discord-queue.test.ts
 create mode 100644 test/skills-api.test.ts
 create mode 100644 test/skills-route.test.ts
 create mode 100644 test/team-aliases.test.ts
 delete mode 100644 updating.json
 create mode 100644 worker/agents/skills/accessibility-WCAG2.md
 create mode 100644 worker/agents/skills/angular/angular-developer.md
 create mode 100644 worker/agents/skills/angular/angular-new-app.md
 create mode 100644 worker/agents/skills/answers.md
 create mode 100644 worker/agents/skills/anthropic/algorithmic-art.md
 create mode 100644 worker/agents/skills/anthropic/brand-guidelines.md
 create mode 100644 worker/agents/skills/anthropic/canvas-design.md
 create mode 100644 worker/agents/skills/anthropic/doc-coauthoring.md
 create mode 100644 worker/agents/skills/anthropic/docx.md
 create mode 100644 worker/agents/skills/anthropic/frontend-design.md
 create mode 100644 worker/agents/skills/anthropic/internal-comms.md
 create mode 100644 worker/agents/skills/anthropic/mcp-builder.md
 create mode 100644 worker/agents/skills/anthropic/pdf.md
 create mode 100644 worker/agents/skills/anthropic/pptx.md
 create mode 100644 worker/agents/skills/anthropic/skill-creator.md
 create mode 100644 worker/agents/skills/anthropic/slack-gif-creator.md
 create mode 100644 worker/agents/skills/anthropic/template.md
 create mode 100644 worker/agents/skills/anthropic/theme-factory.md
 create mode 100644 worker/agents/skills/anthropic/web-artifacts-builder.md
 create mode 100644 worker/agents/skills/anthropic/webapp-testing.md
 create mode 100644 worker/agents/skills/anthropic/xlsx.md
 create mode 100644 worker/agents/skills/apollo-server.md
 create mode 100644 worker/agents/skills/apollographql/apollo-client.md
 create mode 100644 worker/agents/skills/apollographql/apollo-connectors.md
 create mode 100644 worker/agents/skills/apollographql/apollo-federation.md
 create mode 100644 worker/agents/skills/apollographql/apollo-kotlin.md
 create mode 100644 worker/agents/skills/apollographql/apollo-mcp-server.md
 create mode 100644 worker/agents/skills/apollographql/apollo-router-plugin-creator.md
 create mode 100644 worker/agents/skills/apollographql/apollo-router.md
 create mode 100644 worker/agents/skills/apollographql/apollo-server.md
 create mode 100644 worker/agents/skills/apollographql/graphql-operations.md
 create mode 100644 worker/agents/skills/apollographql/graphql-schema.md
 create mode 100644 worker/agents/skills/apollographql/rover.md
 create mode 100644 worker/agents/skills/apollographql/rust-best-practices.md
 create mode 100644 worker/agents/skills/apollographql/skill-creator.md
 create mode 100644 worker/agents/skills/auth0/auth0-android.md
 create mode 100644 worker/agents/skills/auth0/auth0-react-SPA.md
 create mode 100644 worker/agents/skills/auth0/auth0-react-spa
 create mode 100644 worker/agents/skills/better-auth/best-practices.md
 create mode 100644 worker/agents/skills/better-auth/create-auth.md
 create mode 100644 worker/agents/skills/better-auth/emailAndPassword.md
 create mode 100644 worker/agents/skills/better-auth/explain-error.md
 create mode 100644 worker/agents/skills/better-auth/organization.md
 create mode 100644 worker/agents/skills/better-auth/providers.md
 create mode 100644 worker/agents/skills/better-auth/twoFactor.md
 create mode 100644 worker/agents/skills/blader/humanizer.md
 create mode 100644 worker/agents/skills/browserbase/browser.md
 create mode 100644 worker/agents/skills/browserbase/cookie-sync.md
 create mode 100644 worker/agents/skills/browserbase/fetch.md
 create mode 100644 worker/agents/skills/browserbase/functions.md
 create mode 100644 worker/agents/skills/browserbase/search.md
 create mode 100644 worker/agents/skills/browserbase/ui-test.md
 create mode 100644 worker/agents/skills/cloudflare/agents-sdk.md
 create mode 100644 worker/agents/skills/cloudflare/cloudflare-email-service.md
 create mode 100644 worker/agents/skills/cloudflare/cloudflare.md
 create mode 100644 worker/agents/skills/cloudflare/durable-objects.md
 create mode 100644 worker/agents/skills/cloudflare/web-perf.md
 create mode 100644 worker/agents/skills/cloudflare/workers-best-practices.md
 create mode 100644 worker/agents/skills/cloudflare/wrangler.md
 create mode 100644 worker/agents/skills/coderabbit/code-review.md
 create mode 100644 worker/agents/skills/composio/composio.md
 create mode 100644 worker/agents/skills/coreyhaines/ad-creative.md
 create mode 100644 worker/agents/skills/coreyhaines/ai-seo.md
 create mode 100644 worker/agents/skills/coreyhaines/churn-prevention.md
 create mode 100644 worker/agents/skills/coreyhaines/cold-email.md
 create mode 100644 worker/agents/skills/coreyhaines/content-strategy.md
 create mode 100644 worker/agents/skills/coreyhaines/copy-editing.md
 create mode 100644 worker/agents/skills/coreyhaines/copywriting.md
 create mode 100644 worker/agents/skills/coreyhaines/marketing-ideas.md
 create mode 100644 worker/agents/skills/coreyhaines/marketing-psychology.md
 create mode 100644 worker/agents/skills/coreyhaines/programmatic-seo.md
 create mode 100644 worker/agents/skills/coreyhaines/revops.md
 create mode 100644 worker/agents/skills/coreyhaines/sales-enablement.md
 create mode 100644 worker/agents/skills/coreyhaines/seo-audit.md
 create mode 100644 worker/agents/skills/coreyhaines/site-architecture.md
 create mode 100644 worker/agents/skills/cosmoblk/email-marketing-bible.md
 create mode 100644 worker/agents/skills/deanpeters/acquisition-channel-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/ai-shaped-readiness-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/altitude-horizon-framework.md
 create mode 100644 worker/agents/skills/deanpeters/business-health-diagnostic.md
 create mode 100644 worker/agents/skills/deanpeters/company-research.md
 create mode 100644 worker/agents/skills/deanpeters/context-engineering-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/customer-journey-map.md
 create mode 100644 worker/agents/skills/deanpeters/customer-journey-mapping-workshop.md
 create mode 100644 worker/agents/skills/deanpeters/director-readiness-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/discovery-interview-prep.md
 create mode 100644 worker/agents/skills/deanpeters/discovery-process.md
 create mode 100644 worker/agents/skills/deanpeters/eol-message.md
 create mode 100644 worker/agents/skills/deanpeters/epic-breakdown-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/epic-hypothesis.md
 create mode 100644 worker/agents/skills/deanpeters/executive-onboarding-playbook.md
 create mode 100644 worker/agents/skills/deanpeters/feature-investment-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/finance-based-pricing-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/finance-metrics-quickref.md
 create mode 100644 worker/agents/skills/deanpeters/jobs-to-be-done.md
 create mode 100644 worker/agents/skills/deanpeters/lean-ux-canvas.md
 create mode 100644 worker/agents/skills/deanpeters/opportunity-solution-tree.md
 create mode 100644 worker/agents/skills/deanpeters/pestel-analysis.md
 create mode 100644 worker/agents/skills/deanpeters/pol-probe-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/pol-probe.md
 create mode 100644 worker/agents/skills/deanpeters/positioning-statement.md
 create mode 100644 worker/agents/skills/deanpeters/positioning-workshop.md
 create mode 100644 worker/agents/skills/deanpeters/prd-development.md
 create mode 100644 worker/agents/skills/deanpeters/press-release.md
 create mode 100644 worker/agents/skills/deanpeters/prioritization-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/problem-framing-canvas.md
 create mode 100644 worker/agents/skills/deanpeters/problem-statement.md
 create mode 100644 worker/agents/skills/deanpeters/product-strategy-session.md
 create mode 100644 worker/agents/skills/deanpeters/proto-persona.md
 create mode 100644 worker/agents/skills/deanpeters/recommendation-canvas.md
 create mode 100644 worker/agents/skills/deanpeters/roadmap-planning.md
 create mode 100644 worker/agents/skills/deanpeters/saas-economics-efficiency-metrics.md
 create mode 100644 worker/agents/skills/deanpeters/saas-revenue-growth-metrics.md
 create mode 100644 worker/agents/skills/deanpeters/skill-authoring-workflow.md
 create mode 100644 worker/agents/skills/deanpeters/storyboard.md
 create mode 100644 worker/agents/skills/deanpeters/tam-sam-som-calculator.md
 create mode 100644 worker/agents/skills/deanpeters/user-story-mapping-workshop.md
 create mode 100644 worker/agents/skills/deanpeters/user-story-mapping.md
 create mode 100644 worker/agents/skills/deanpeters/user-story-splitting.md
 create mode 100644 worker/agents/skills/deanpeters/user-story.md
 create mode 100644 worker/agents/skills/deanpeters/vp-cpo-readiness-advisor.md
 create mode 100644 worker/agents/skills/deanpeters/workshop-facilitation.md
 create mode 100644 worker/agents/skills/expo/expo-dev-client.md
 create mode 100644 worker/agents/skills/fal-ai/fal-workflow.md
 create mode 100644 worker/agents/skills/firebase/firebase-ai-logic-basics.md
 create mode 100644 worker/agents/skills/firebase/firebase-app-hosting-basics.md
 create mode 100644 worker/agents/skills/firebase/firebase-auth-basics.md
 create mode 100644 worker/agents/skills/firebase/firebase-basics.md
 create mode 100644 worker/agents/skills/firebase/firebase-data-connect-basics.md
 create mode 100644 worker/agents/skills/firebase/firebase-hosting-basics.md
 create mode 100644 worker/agents/skills/firebase/firebase-security-rules-auditor.md
 create mode 100644 worker/agents/skills/firecrawl/firecrawl-build-interact.md
 create mode 100644 worker/agents/skills/firecrawl/firecrawl-build-onboarding.md
 create mode 100644 worker/agents/skills/firecrawl/firecrawl-build-scrape.md
 create mode 100644 worker/agents/skills/firecrawl/firecrawl-build-search.md
 create mode 100644 worker/agents/skills/firecrawl/firecrawl-build.md
 create mode 100644 worker/agents/skills/gokapso/automate-whatsapp.md
 create mode 100644 worker/agents/skills/gokapso/integrate-whatsapp.md
 create mode 100644 worker/agents/skills/gokapso/observe-whatsapp.md
 create mode 100644 worker/agents/skills/huggingface/hf-cli.md
 create mode 100644 worker/agents/skills/huggingface/huggingface-gradio.md
 create mode 100644 worker/agents/skills/kim-barrett/ad-angle-multiplier.md
 create mode 100644 worker/agents/skills/kim-barrett/avatar-extraction.md
 create mode 100644 worker/agents/skills/kim-barrett/conversion-path-builder.md
 create mode 100644 worker/agents/skills/kim-barrett/full-funnel-campaign-orchestrator.md
 create mode 100644 worker/agents/skills/kim-barrett/generic-language-killer.md
 create mode 100644 worker/agents/skills/kim-barrett/headline-matrix.md
 create mode 100644 worker/agents/skills/kim-barrett/mechanism-builder.md
 create mode 100644 worker/agents/skills/kim-barrett/objection-crusher.md
 create mode 100644 worker/agents/skills/kim-barrett/offer-extraction.md
 create mode 100644 worker/agents/skills/kim-barrett/performance-diagnosis.md
 create mode 100644 worker/agents/skills/kim-barrett/schwartz-awareness-mapper.md
 create mode 100644 worker/agents/skills/kim-barrett/scroll-stopping-creative.md
 create mode 100644 worker/agents/skills/local-pois.md
 create mode 100644 worker/agents/skills/minimax-ai/android-native-dev.md
 create mode 100644 worker/agents/skills/minimax-ai/frontend-dev.md
 create mode 100644 worker/agents/skills/minimax-ai/fullstack-dev.md
 create mode 100644 worker/agents/skills/minimax-ai/gif-sticker-maker.md
 create mode 100644 worker/agents/skills/minimax-ai/ios-application-dev.md
 create mode 100644 worker/agents/skills/minimax-ai/minimax-docx.md
 create mode 100644 worker/agents/skills/minimax-ai/minimax-pdf.md
 create mode 100644 worker/agents/skills/minimax-ai/minimax-xlsx.md
 create mode 100644 worker/agents/skills/minimax-ai/pptx-generator.md
 create mode 100644 worker/agents/skills/minimax-ai/shader-dev.md
 create mode 100644 worker/agents/skills/obra/brainstorming.md
 create mode 100644 worker/agents/skills/obra/dispatching-parallel-agents.md
 create mode 100644 worker/agents/skills/obra/executing-plans.md
 create mode 100644 worker/agents/skills/obra/using-superpowers.md
 create mode 100644 worker/agents/skills/obra/writing-plans.md
 create mode 100644 worker/agents/skills/openai/aspnet-core.md
 create mode 100644 worker/agents/skills/openai/chatgpt-apps.md
 create mode 100644 worker/agents/skills/openai/cloudflare-deploy.md
 create mode 100644 worker/agents/skills/openai/figma-code-connect-components.md
 create mode 100644 worker/agents/skills/openai/figma-create-design-system-rules.md
 create mode 100644 worker/agents/skills/openai/figma-create-new-file.md
 create mode 100644 worker/agents/skills/openai/figma-generate-design.md
 create mode 100644 worker/agents/skills/openai/figma-generate-library.md
 create mode 100644 worker/agents/skills/openai/figma-implement-design.md
 create mode 100644 worker/agents/skills/openai/figma-use.md
 create mode 100644 worker/agents/skills/openai/figma.md
 create mode 100644 worker/agents/skills/openai/gh-address-comments.md
 create mode 100644 worker/agents/skills/openai/gh-fix-ci.md
 create mode 100644 worker/agents/skills/openai/imagegen.md
 create mode 100644 worker/agents/skills/openai/jupyter-notebook.md
 create mode 100644 worker/agents/skills/openai/linear.md
 create mode 100644 worker/agents/skills/openai/netlify-deploy.md
 create mode 100644 worker/agents/skills/openai/notion-knowledge-capture.md
 create mode 100644 worker/agents/skills/openai/notion-meeting-intelligence.md
 create mode 100644 worker/agents/skills/openai/notion-research-documentation.md
 create mode 100644 worker/agents/skills/openai/notion-spec-to-implementation.md
 create mode 100644 worker/agents/skills/openai/openai-docs.md
 create mode 100644 worker/agents/skills/openai/pdf.md
 create mode 100644 worker/agents/skills/openai/playwright-interactive.md
 create mode 100644 worker/agents/skills/openai/playwright.md
 create mode 100644 worker/agents/skills/openai/render-deploy.md
 create mode 100644 worker/agents/skills/openai/screenshot.md
 create mode 100644 worker/agents/skills/openai/security-best-practices.md
 create mode 100644 worker/agents/skills/openai/security-ownership-map.md
 create mode 100644 worker/agents/skills/openai/security-threat-model.md
 create mode 100644 worker/agents/skills/openai/sentry.md
 create mode 100644 worker/agents/skills/openai/speech.md
 create mode 100644 worker/agents/skills/openai/transcribe.md
 create mode 100644 worker/agents/skills/openai/vercel-deploy.md
 create mode 100644 worker/agents/skills/openai/winui-app.md
 create mode 100644 worker/agents/skills/openai/yeet.md
 create mode 100644 worker/agents/skills/phuryn/ab-test-analysis.md
 create mode 100644 worker/agents/skills/phuryn/analyze-feature-requests.md
 create mode 100644 worker/agents/skills/phuryn/ansoff-matrix.md
 create mode 100644 worker/agents/skills/phuryn/beachhead-segment.md
 create mode 100644 worker/agents/skills/phuryn/brainstorm-experiments-existing.md
 create mode 100644 worker/agents/skills/phuryn/brainstorm-experiments-new.md
 create mode 100644 worker/agents/skills/phuryn/brainstorm-ideas-existing.md
 create mode 100644 worker/agents/skills/phuryn/brainstorm-ideas-new.md
 create mode 100644 worker/agents/skills/phuryn/brainstorm-okrs.md
 create mode 100644 worker/agents/skills/phuryn/business-model.md
 create mode 100644 worker/agents/skills/phuryn/cohort-analysis.md
 create mode 100644 worker/agents/skills/phuryn/competitive-battlecard.md
 create mode 100644 worker/agents/skills/phuryn/competitor-analysis.md
 create mode 100644 worker/agents/skills/phuryn/create-prd.md
 create mode 100644 worker/agents/skills/phuryn/customer-journey-map.md
 create mode 100644 worker/agents/skills/phuryn/draft-nda.md
 create mode 100644 worker/agents/skills/phuryn/dummy-dataset.md
 create mode 100644 worker/agents/skills/phuryn/grammar-check.md
 create mode 100644 worker/agents/skills/phuryn/growth-loops.md
 create mode 100644 worker/agents/skills/phuryn/gtm-motions.md
 create mode 100644 worker/agents/skills/phuryn/gtm-strategy.md
 create mode 100644 worker/agents/skills/phuryn/ideal-customer-profile.md
 create mode 100644 worker/agents/skills/phuryn/identify-assumptions-existing.md
 create mode 100644 worker/agents/skills/phuryn/identify-assumptions-new.md
 create mode 100644 worker/agents/skills/phuryn/interview-script.md
 create mode 100644 worker/agents/skills/phuryn/job-stories.md
 create mode 100644 worker/agents/skills/phuryn/lean-canvas.md
 create mode 100644 worker/agents/skills/phuryn/market-segments.md
 create mode 100644 worker/agents/skills/phuryn/market-sizing.md
 create mode 100644 worker/agents/skills/phuryn/marketing-ideas.md
 create mode 100644 worker/agents/skills/phuryn/metrics-dashboard.md
 create mode 100644 worker/agents/skills/phuryn/monetization-strategy.md
 create mode 100644 worker/agents/skills/phuryn/north-star-metric.md
 create mode 100644 worker/agents/skills/phuryn/opportunity-solution-tree.md
 create mode 100644 worker/agents/skills/phuryn/outcome-roadmap.md
 create mode 100644 worker/agents/skills/phuryn/pestle-analysis.md
 create mode 100644 worker/agents/skills/phuryn/porters-five-forces.md
 create mode 100644 worker/agents/skills/phuryn/positioning-ideas.md
 create mode 100644 worker/agents/skills/phuryn/pre-mortem.md
 create mode 100644 worker/agents/skills/phuryn/pricing-strategy.md
 create mode 100644 worker/agents/skills/phuryn/prioritization-frameworks.md
 create mode 100644 worker/agents/skills/phuryn/prioritize-assumptions.md
 create mode 100644 worker/agents/skills/phuryn/prioritize-features.md
 create mode 100644 worker/agents/skills/phuryn/privacy-policy.md
 create mode 100644 worker/agents/skills/phuryn/product-name.md
 create mode 100644 worker/agents/skills/phuryn/product-strategy.md
 create mode 100644 worker/agents/skills/phuryn/product-vision.md
 create mode 100644 worker/agents/skills/phuryn/release-notes.md
 create mode 100644 worker/agents/skills/phuryn/retro.md
 create mode 100644 worker/agents/skills/phuryn/review-resume.md
 create mode 100644 worker/agents/skills/phuryn/sentiment-analysis.md
 create mode 100644 worker/agents/skills/phuryn/sprint-plan.md
 create mode 100644 worker/agents/skills/phuryn/sql-queries.md
 create mode 100644 worker/agents/skills/phuryn/stakeholder-map.md
 create mode 100644 worker/agents/skills/phuryn/startup-canvas.md
 create mode 100644 worker/agents/skills/phuryn/summarize-interview.md
 create mode 100644 worker/agents/skills/phuryn/summarize-meeting.md
 create mode 100644 worker/agents/skills/phuryn/swot-analysis.md
 create mode 100644 worker/agents/skills/phuryn/test-scenarios.md
 create mode 100644 worker/agents/skills/phuryn/user-personas.md
 create mode 100644 worker/agents/skills/phuryn/user-segmentation.md
 create mode 100644 worker/agents/skills/phuryn/user-stories.md
 create mode 100644 worker/agents/skills/phuryn/value-prop-statements.md
 create mode 100644 worker/agents/skills/phuryn/value-proposition.md
 create mode 100644 worker/agents/skills/phuryn/wwas.md
 create mode 100644 worker/agents/skills/resend/agent-email-inbox.md
 create mode 100644 worker/agents/skills/resend/email-best-practices.md
 create mode 100644 worker/agents/skills/resend/react-email.md
 create mode 100644 worker/agents/skills/resend/resend-cli.md
 create mode 100644 worker/agents/skills/resend/resend.md
 create mode 100644 worker/agents/skills/shader-dev.md
 create mode 100644 worker/agents/skills/trail-of-bits/audit-context-building.md
 create mode 100644 worker/agents/skills/trail-of-bits/burpsuite-project-parser.md
 create mode 100644 worker/agents/skills/trail-of-bits/constant-time-analysis.md
 create mode 100644 worker/agents/skills/trail-of-bits/differential-review.md
 create mode 100644 worker/agents/skills/trail-of-bits/dwarf-expert.md
 create mode 100644 worker/agents/skills/trail-of-bits/entry-point-analyzer.md
 create mode 100644 worker/agents/skills/trail-of-bits/firebase-apk-scanner.md
 create mode 100644 worker/agents/skills/trail-of-bits/modern-python.md
 create mode 100644 worker/agents/skills/trail-of-bits/property-based-testing.md
 create mode 100644 worker/agents/skills/trail-of-bits/semgrep-rule-creator.md
 create mode 100644 worker/agents/skills/trail-of-bits/semgrep-rule-variant-creator.md
 create mode 100644 worker/agents/skills/trail-of-bits/sharp-edges-analysis
 create mode 100644 worker/agents/skills/trail-of-bits/sharp-edges.md
 create mode 100644 worker/agents/skills/trail-of-bits/spec-to-code-compliance.md
 create mode 100644 worker/agents/skills/trail-of-bits/variant-analysis.md
 create mode 100644 worker/agents/skills/veniceai/venice-api-keys.md
 create mode 100644 worker/agents/skills/veniceai/venice-api-overview.md
 create mode 100644 worker/agents/skills/veniceai/venice-audio-music.md
 create mode 100644 worker/agents/skills/veniceai/venice-audio-speech.md
 create mode 100644 worker/agents/skills/veniceai/venice-audio-transcription.md
 create mode 100644 worker/agents/skills/veniceai/venice-augment.md
 create mode 100644 worker/agents/skills/veniceai/venice-auth.md
 create mode 100644 worker/agents/skills/veniceai/venice-billing.md
 create mode 100644 worker/agents/skills/veniceai/venice-characters.md
 create mode 100644 worker/agents/skills/veniceai/venice-chat.md
 create mode 100644 worker/agents/skills/veniceai/venice-crypto-rpc.md
 create mode 100644 worker/agents/skills/veniceai/venice-embeddings.md
 create mode 100644 worker/agents/skills/veniceai/venice-errors.md
 create mode 100644 worker/agents/skills/veniceai/venice-image-edit.md
 create mode 100644 worker/agents/skills/veniceai/venice-image-generate.md
 create mode 100644 worker/agents/skills/veniceai/venice-models.md
 create mode 100644 worker/agents/skills/veniceai/venice-responses.md
 create mode 100644 worker/agents/skills/veniceai/venice-video.md
 create mode 100644 worker/agents/skills/veniceai/venice-x402.md
 create mode 100644 worker/agents/skills/voltagent/create-voltagent.md
 create mode 100644 worker/agents/skills/voltagent/voltagent-best-practices.md
 create mode 100644 worker/agents/skills/voltagent/voltagent-core-reference.md
 create mode 100644 worker/agents/skills/voltagent/voltagent-docs-bundle.md
 create mode 100644 worker/agents/skills/web-quality-audit.md
 create mode 100644 worker/agents/skills/xquik-dev/tweetclaw.md
 create mode 100644 worker/agents/skills/zarazhangrui/frontend-slides.md
 create mode 100644 worker/api/discord-queue.ts
 create mode 100644 worker/api/discord-reply.ts
 create mode 100644 worker/api/skills.ts
 create mode 100644 worker/skills-library/catalog.ts
 create mode 100644 worker/skills-library/media-generation-hermit-pose1-warm-interior-tea-0-d2526de9-0751-4bad-ab25-762c693c6580.webp
 create mode 100644 worker/skills-library/media-generation-hermit-pose3-warm-body-teal-sh-0-332eafe8-6148-4f44-899b-2b54e00369b5.webp
 create mode 100644 worker/skills-library/parse.ts
 create mode 100644 worker/skills-library/skills-library-example-client-side.png
 create mode 100644 worker/skills-library/team-aliases.ts
book@penguin:~/clawdy-landing$ 

Agent
Commit landed — 366 files, 79,516 insertions. That's Phase 1 code in the history, which is what you needed.

Before you run the ingest, four things in that file list will bite.

1. exclusions.ts isn't in the commit
The message says "exclusions.ts: Brave and Microsoft excluded at source" — but worker/skills-library/ only contains catalog.ts, parse.ts, team-aliases.ts, and the media files. No exclusions.ts, no manifest.ts.

The Brave and Microsoft directories are gone, so the outcome is right — but the guard isn't there. If anyone re-runs fetch-skills.ts, they come back.
END OF PHASE 1.
---

# PHASE 2 — Egress gateway

**Status:** not started. Blocked on Phase 1 (skills ingest) landing.

**Why phase 2 and not now:** Phase 1 changes where skill data lives and how
the Worker is bundled. Adding a second network path before that settles means
debugging two moving parts at once. Ship the catalog split first.

---

## What it is

Tenant Workers run with `globalOutbound: null` — no network at all. That is
the correct default and it stays the default. `HttpGateway` is the single
door out, passed to the sandbox as `globalOutbound`, so **every** `fetch()`
a tenant makes arrives there.

| Guarantee | How |
|---|---|
| Only allowlisted hosts are reachable | `egress_allowlist` row per tenant per host |
| The tenant never holds a credential | Gateway injects from `vault_tokens` after the tenant's request is sanitized |
| Every attempt is recorded | `ingress_log`, `source = 'egress'` |
| Redirects cannot bypass the allowlist | `redirect: "manual"`, 3xx becomes a 502 |
| Internal addresses stay unreachable | Blocked patterns for localhost, RFC1918, link-local, `.internal`, `.local` |

## Files

| File | Role |
|---|---|
| `worker/api/egress.ts` | `HttpGateway extends WorkerEntrypoint` |
| `migrations/0013_egress.sql` | `egress_allowlist` + `ingress_log` index |
| `worker/api/worker-runtime.ts` | Updated — passes `ctx.exports.HttpGateway(...)` |

## Wiring

**1. Export the class from the Worker entry module.** This is required; the
sandbox cannot reach a class that isn't exported.

```ts
// worker/index.ts
export { HttpGateway } from "./api/egress";
```

**2. Update the dispatch call site.** `dispatchToTenant` now takes `ctx`:

```ts
return dispatchToTenant(env, c.executionCtx, tenantId, c.req.raw);
```

**3. Grant a tenant a destination.**

```sql
INSERT INTO egress_allowlist
  (id, tenant_id, host, path_prefix, methods, provider, created_at)
VALUES
  ('rule_1', 'acme', 'api.github.com', '/', '["GET"]', 'github', unixepoch() * 1000);
```

`provider` must match a `vault_tokens.provider` for the tenant's owner.

## Acceptance test

```sh
# 1. allowlisted host works, credential is injected server-side
#    tenant code: fetch("https://api.github.com/user")
#    expect 200, and the tenant never saw the token

# 2. non-allowlisted host is refused
#    tenant code: fetch("https://example.com/")
#    expect 403 {"error":"egress denied"}

# 3. redirect is not followed
#    allowlist a host that 302s to another host
#    expect 502 {"error":"redirects are not followed"}

# 4. internal address is refused even if allowlisted
#    allowlist "localhost", then fetch it
#    expect 403 "host localhost is blocked"

# 5. every attempt is logged
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT raw_body FROM ingress_log WHERE source='egress' ORDER BY id DESC LIMIT 5"
```

## Known gap to fix before this ships

`vault_tokens.access_token` is stored as **plaintext**. The gateway is the
only place a token is ever read, so it is also the right place to decrypt —
`VAULT_CIPHER_KEY` already exists in the Worker env. Encrypt at write time
in the OAuth broker, decrypt in `resolveToken()`, and this becomes a real
vault rather than a table named one.

## Explicitly out of scope

- Wildcard hosts. A wildcard is an allowlist you cannot audit.
- Per-request rate limiting. Add it here later if tenants start hammering.
- Response caching. Tenants should not see each other's cached responses.
