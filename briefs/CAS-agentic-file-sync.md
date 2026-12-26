---
Name:AGENTIC-FILE-SYNC
Description:SKILL.md
Coding Agent Note:
---

*AGENTIC-FILE-SYNC*
name: agentic-file-sync
description: Audits crawler telemetry and 404 traces, then updates /llms.txt, /llms.md, /robots.txt, /.well-known/agent.json, and /docs* HTML files to keep client domains aligned with agent traffic.
version: 1.0.0
triggers:
• daily_telemetry_cron
• client_business_update

Agentic File Sync Skill


Objective

Eliminate stale pricing, broken paths, and hallucinated answers by synchronizing a client's public machine-readable files with both their live business updates and observed AI crawler logs.

Required Inputs

• client_domain: Root domain (e.g., https://apexhvac.com)
• telemetry_logs: Recent Cloudflare AI Crawler logs, 404 path hits, and WebMCP tool invocation traces
• business_changelog: Any new pricing, service areas, hours, or offers submitted by the client

Execution Workflow

1. Analyze Telemetry & 404 Gaps:
	• Inspect telemetry_logs for HTTP 404 responses requested by known AI user-agents (Googlebot, GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot).
	• Flag any missing paths (e.g., /pricing, /llms.md, /docs/services) or failed WebMCP parameter submissions.
2. Regenerate Core Manifests:
	• Update /llms.txt: Concise index map linking only to live, verified 200 OK endpoints.
	• Update /llms.md: Token-dense Markdown summary of services, service ZIP codes, pricing ranges, warranties, and booking rules.
	• Update /.well-known/agent.json: Ensure A2A Agent Card capabilities and webhooks.email contact endpoints match active services.
3. Sync /docs* & Schema.org JSON-LD:
	• Regenerate static HTML pages under /docs* with matching JSON-LD structured data so human visitors, search engines, and agents see identical facts.
4. Verify Crawler Governance (/robots.txt):
	• Confirm search and live-agent crawlers are explicitly allowed while unauthorized bulk training bots remain disallowed per client preference.

Guardrails

• Never invent pricing, licensing numbers, or guarantees not explicitly present in business_changelog or verified client records.
• Every URL listed inside /llms.txt must be verified HTTP 200 before publishing.
