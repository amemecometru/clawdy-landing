---
Name:LEAD-FINDER
Description:SKILL.md
Coding Agents Note:
---

*LEAD-FINDER*
name: lead-finder
description: Identifies high-value target businesses with agent-readiness gaps, audits their domain, and initiates compliant outbound outreach via an isolated webhooks.email inbox.
version: 1.0.0
triggers:
• outbound_prospecting_run

Lead Finder Skill


Objective

Build a verified pipeline of high-LTV businesses ($750K+ revenue) and send evidence-backed outreach showing exact agentic visibility gaps on their current website.

Required Inputs

• target_sector: Vertical filter (e.g., hvac, dental, law_firm, b2b_agency)
• target_geography: City, metro, or state
• sender_inbox_id: Isolated webhooks.email inbox ID dedicated to outreach

Execution Workflow

1. Source & Filter Prospects:
	• Query target directories for established operators (multiple technicians/providers, active ad spend, or high-ticket service lines). Exclude solo micro-operators unless flagged as an exception.
2. Run Non-Invasive Agent Readiness Audit:
	• Check GET {domain}/llms.txt, GET {domain}/llms.md, GET {domain}/.well-known/agent.json, and GET {domain}/robots.txt.
	• Inspect homepage HTML for Schema.org JSON-LD and WebMCP form annotations (toolname).
	• Record concrete findings (e.g., "No /llms.txt found; contact form lacks machine-readable schema").
3. Draft Evidence-Based Outreach:
	• Write a plain-text, under-120-word email referencing their specific service area and the exact readiness gap found—framed around lost after-hours/AI-referred leads rather than technical jargon.
4. Dispatch & Log:
	• Send via POST /email/send using the isolated webhooks.email domain with tags: ["outbound", "{target_sector}"] and callback_webhook enabled for delivery/reply tracking.

Guardrails

• Do not send more than 1 initial cold email per domain; only continue a thread via POST /api/inboxes/:inboxId/reply if the prospect responds.
• Immediately suppress any domain that replies with unsubscribe/opt-out intent.

