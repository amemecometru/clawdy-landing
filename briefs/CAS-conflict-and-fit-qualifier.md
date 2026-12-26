---
Name:CONFLICT-AND-FIT-QUALIFIER
Description:SKILL.md
Coding Agents Notes:
---

*CONFLICT-AND-FIT-QUALIFIER*

name: conflict-and-fit-qualifier
sector: legal-accounting-b2b
description: Screens inbound legal, advisory, and B2B agency inquiries for practice-area fit, conflict checks, budget/retainer alignment, and intake completeness before booking partner calls.
version: 1.0.0
triggers:
• inbound_email_webhook
• webmcp_consultation_request

Conflict & Fit Qualifier Skill (Legal, CPA & B2B Services)


Objective

Protect senior partner billable hours by qualifying inbound prospects on scope, conflict parties, timeline, and minimum engagement thresholds before scheduling a discovery call.

Required Inputs

• inbound_payload: Structured JSON from webhooks.email or WebMCP intake tool
• firm_guidelines: Approved practice areas, excluded case/project types, minimum retainer/project budget, and conflict-check fields

Execution Workflow

1. Extract Intake Entities:
	• Parse prospective client name, company/opposing party names (for legal conflict screening), matter/project category, target timeline, and stated budget.
2. Evaluate Fit & Minimum Thresholds:
	• Check matter category against firm_guidelines.
	• If outside practice scope or below published minimum engagement threshold: send a courteous referral/decline reply via POST /api/inboxes/:inboxId/reply and log as disqualified_fit.
3. Collect Missing Qualification Details:
	• If valid practice area but missing conflict parties, timeline, or budget confirmation, reply with a concise, numbered 3-question intake prompt.
4. Handoff Qualified Matter:
	• Once all required fields are captured, emit event_type: "intake.qualified" with a structured summary payload (party names, matter summary, urgency, budget tier) to the firm's intake coordinator/CRM and send the booking link.

Guardrails

• Strict Legal/Compliance Disclaimer: Never provide legal, tax, or financial advice in any automated reply. Explicitly note in initial responses that submitting an inquiry does not establish an attorney-client or fiduciary relationship until a formal engagement letter is signed.
• Do not store or echo sensitive PII (SSNs, tax IDs, medical records) in unencrypted email replies; direct prospects to the firm's secure portal for sensitive document uploads.

