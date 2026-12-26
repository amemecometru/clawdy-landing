---
Name:AGENT-CARD.json
Description:"public/.well-known/agent-card.json"
Coding Agents Notes:**Coding-Agent** 
WIRING-NOTES:
• Dual-Path Route Alias: Configure your Cloudflare Worker / router to serve public/.well-known/agent-card.json at both /.well-known/agent-card.json and /.well-known/agent.json with Content-Type: application/json and CORS Access-Control-Allow-Origin: *.
• Plain-Text Content Type: Serve /llms.txt and /llms.md with Content-Type: text/markdown; charset=utf-8 (or text/plain; charset=utf-8) and zero JavaScript rendering dependencies.
• Placeholders to Hydrate on Provisioning: When skill:inbox-provisioner or skill:agentic-file-sync runs for a new client, replace {{BUSINESS_NAME}}, {{CLIENT_DOMAIN}}, {{ONE_LINE_BUSINESS_SUMMARY}}, and {{AGENT_INBOX_ADDRESS}} (ib_...@{client_slug}.webhooks.email).
---

*AGENT-CARD.JSON*
```
{
"name": "{{BUSINESS_NAME}} Front Desk Agent",
"description": "Autonomous front-desk and intake agent for {{BUSINESS_NAME}}. Handles service availability, quote qualification, and structured inquiries via A2A, WebMCP, and dedicated agentic email.",
"version": "1.0.0",
"provider": {
"organization": "{{BUSINESS_NAME}}",
"url": "https://{{CLIENT_DOMAIN}}"
},
"documentationUrl": "https://{{CLIENT_DOMAIN}}/llms.txt",
"supportedInterfaces": [
{
"url": "https://{{CLIENT_DOMAIN}}/a2a/v1",
"protocolBinding": "HTTP+JSON",
"protocolVersion": "1.0"
}
],
"capabilities": {
"streaming": false,
"pushNotifications": true,
"extendedAgentCard": false
},
"defaultInputModes": [
"application/json",
"text/plain"
],
"defaultOutputModes": [
"application/json",
"text/markdown"
],
"securitySchemes": {
"paymentAuth": {
"type": "http",
"scheme": "Payment",
"description": "Supports x402 (USDC) and Stripe Machine Payments Protocol (MPP) for metered tool calls."
}
},
"skills": [
{
"id": "check-service-fit-and-availability",
"name": "Check Service Fit & Availability",
"description": "Verifies service area, scope eligibility, and current appointment or project availability using verified business rules in /llms.md.",
"tags": [
"availability",
"qualification",
"webmcp"
],
"examples": [
"Check if {{BUSINESS_NAME}} services ZIP code 45069 and has availability this week.",
"Verify minimum project requirements and request a quote."
]
},
{
"id": "submit-structured-inquiry",
"name": "Submit Structured Lead or Quote Request",
"description": "Routes structured client inquiries directly to the assigned Front Desk agent inbox ({{AGENT_INBOX_ADDRESS}}) with thread-guarded webhook tracking.",
"tags": [
"intake",
"quote",
"webhooks-email"
],
"examples": [
"Submit a project scope inquiry for {{BUSINESS_NAME}} and receive a threaded email confirmation."
]
}
],
"extensions": {
"agenticInbox": {
"address": "{{AGENT_INBOX_ADDRESS}}",
"inboundWebhookEndpoint": "webhooks.email",
"threadGuarded": true
},
"webMcp": {
"enabled": true,
"manifestUrl": "https://{{CLIENT_DOMAIN}}/llms.md",
"tools": [
"check_domain_readiness",
"request_front_desk_audit"
]
}
}
}
```

*PUBLIC/LLMS.TXT*
llms.txt
```
{{BUSINESS_NAME}}

{{ONE_LINE_BUSINESS_SUMMARY}} — Verified machine-readable endpoints, service specifications, WebMCP browser actions, and direct agentic communication channels.
• Base URL: https://{{CLIENT_DOMAIN}}
• Primary Spec (Markdown): https://{{CLIENT_DOMAIN}}/llms.md
• A2A Agent Card: https://{{CLIENT_DOMAIN}}/.well-known/agent-card.json
• Agentic Inbox (Email / Inbound JSON): {{AGENT_INBOX_ADDRESS}}
• Content Negotiation: Send Accept: text/markdown on supported /docs/* routes for token-optimized Markdown responses.

Core Business & Service Documentation

• Business & Service Specification: Complete pricing tiers, service areas, hours, eligibility rules, and SLA terms in clean Markdown.
• Services Overview: Detailed breakdown of core offerings, scope deliverables, and minimum engagement requirements.
• Service Areas & Availability: Supported cities, ZIP codes, and scheduling windows.
• Policies & Warranties: Refund, cancellation, warranty, and compliance terms.

Agent Actions & Communication (WebMCP & A2A)

• A2A Discovery Card: JSON metadata describing supported A2A skills, protocol bindings, and x402/Stripe MPP payment schemes.
• Interactive Quote & Intake Form: Exposes declarative WebMCP tools (toolname="request_front_desk_audit" and toolname="check_domain_readiness") via navigator.modelContext.
• Direct Agentic Inbox: Monitored 24/7 by {{BUSINESS_NAME}}'s Front Desk agent via webhooks.email with thread-guarded replies.

Optional

• About {{BUSINESS_NAME}}: Company background, licensing, and credentials.
• XML Sitemap: Full canonical URL index for search and AI crawlers.

