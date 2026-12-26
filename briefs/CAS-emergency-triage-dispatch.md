---
Name:EMERGENCY-TRIAGE-DISPATCH
Description:SKILL.md
Coding Agent Notes:
---

*EMERGENCY-TRIAGE-DISPATCH*

SKILL.md
name: emergency-triage-dispatch
sector: home-services-contractors
description: 24/7 inbound lead triage, ZIP verification, photo/scope intake, and emergency dispatch routing for HVAC, plumbing, roofing, and restoration contractors.
version: 1.0.0
triggers:
• inbound_email_webhook
• webmcp_quote_submission

Emergency Triage & Dispatch Skill (Home Services)


Objective

Respond to inbound homeowner or property manager inquiries within 60 seconds, classify emergency vs. standard estimate requests, collect scope details, and route qualified jobs to the contractor's dispatch team.

Required Inputs

• inbound_payload: Structured JSON from webhooks.email (from, subject, text, message_id) or WebMCP form
• client_llms_md: Verified service ZIP codes, emergency dispatch fees, financing rules, and escalation contacts

Execution Workflow

1. Classify Urgency & Service Fit:
	• Scan message for emergency indicators (no heat, no AC, active roof leak, burst pipe, flooding, sparking).
	• Extract service ZIP code or city and validate against client_llms_md.
	• If out-of-area or unsupported trade: reply politely declining and log as disqualified_out_of_area.
2. Execute Emergency Path (Urgent = True):
	• Immediately trigger a high-priority webhook alert (event_type: "lead.emergency") to the on-call dispatch number/email.
	• Reply to the customer via POST /api/inboxes/:inboxId/reply confirming an on-call technician has been paged, stating any after-hours dispatch fee transparently, and asking for the best callback phone number.
3. Execute Standard Estimate Path (Urgent = False):
	• Reply via POST /api/inboxes/:inboxId/reply within 60 seconds asking 3 concise scoping questions (e.g., system/roof age, approximate square footage, and preferred appointment window—plus a request for photos if applicable).
	• Once answered, emit event_type: "lead.qualified" webhook to the client's CRM/calendar intake.

Guardrails

• Never quote a binding final repair/replacement price over email; only share published diagnostic/dispatch fees or broad ballpark ranges approved in client_llms_md.
• Always preserve in_reply_to and references headers so email threads stay intact.

