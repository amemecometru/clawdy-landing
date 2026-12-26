---
Name:PROVISIONER
Description:SKILL.md
Coding Agent Note:
---

*PROVISIONER:*
name: inbox-provisioner
description: Provisions isolated client mail subdomains, scoped API keys, agentic inboxes, and inbound webhook routes on webhooks.email during Tier 3 onboarding.
version: 1.1.0
triggers:
• client_onboarding_tier_3
• provision_client_inbox

Inbox Provisioner Skill


Objective

Set up isolated email identity and inbound routing infrastructure on webhooks.email so a client's Front Desk agent can send and receive emails without risking the client's primary domain reputation.

Required Inputs

• client_slug: URL-safe identifier (e.g., apex-hvac)
• agent_name: Descriptive agent identifier (e.g., apex-front-desk)
• callback_webhook_url: HTTPS endpoint of the assigned sector Front Desk agent
• escalation_email: Human owner/manager email for urgent handoffs

Execution Workflow

1. Provision Managed Subdomain:
	• Call POST /api/domains with:json
{ "hostname": "{client_slug}.webhooks.email" }
Use code with caution.
	• Store returned domainId.
2. Generate Scoped Agent API Key:
	• Call POST /api/keys/generate with:json
{ "agent_name": "{agent_name}", "plan": "pro" }
Use code with caution.
(Or pass "stripe_customer_id" when billing directly through Stripe).
	• Store the Bearer token securely in client environment secrets.
3. Create Dedicated Agent Inbox:
	• Call POST /api/inboxes using the new Bearer token:json
{
  "callback_url": "{callback_webhook_url}",
  "domain": "{client_slug}.webhooks.email"
}
Use code with caution.
	• Record the returned inboxId and ib_...@{client_slug}.webhooks.email address.
4. Bind Inbound Catch-All Route:
	• Call POST /api/inbound/routes with:json
{ "from": "*", "callback_webhook": "{callback_webhook_url}" }
Use code with caution.
5. Verify End-to-End Loop:
	• Create a 24-hour test session via POST /api/sandbox/session or inject a test payload via POST /email/inbound and verify HTTP 200 webhook delivery (x-webhooks-email-event-id).

Guardrails & Rate Limits

• Never configure a client's primary root domain (@clientdomain.com) as the outbound sending domain for cold prospecting.
• Enforce POST /api/inboxes/:inboxId/reply thread guards (in_reply_to, references) and the hard ceiling of 60 replies/hour.
