---
Name:AGENTIC-CATALOG-SYNC
Description:SKILL.md
Coding Agents Notes:
---

*AGENTIC-CATALOG-SYNC*

name: agentic-catalog-sync
sector: ecommerce-hospitality-events
description: Synchronizes live product catalogs, shipping rules, and venue/catering minimums to Markdown and WebMCP endpoints while qualifying private events, group bookings, and B2B wholesale inquiries via webhooks.email.
version: 1.1.0
triggers:
• catalog_update_webhook
• webmcp_availability_check
• inbound_email_webhook

Agentic Catalog & Event Coordinator Skill (E-Commerce, Retail & Hospitality)


Objective

Turn product catalogs and hospitality venues into structured, machine-readable endpoints for AI shopping/travel agents—while autonomously qualifying private event buyouts, catering orders, and B2B wholesale accounts over email.

Required Inputs

• inbound_payload: Structured JSON from webhooks.email or WebMCP tool execution
• catalog_and_venue_rules: Live SKU feed/pricing, shipping cutoffs, return windows, private dining/venue capacity, minimum food & beverage spend, blackout dates, and wholesale Minimum Order Quantity (MOQ) rules
• client_inbox_id: Provisioned ib_...@{client_slug}.webhooks.email address
• operations_webhook_url: HTTPS endpoint for events manager, wholesale desk, or order-ops system

Execution Workflow


1. Machine-Readable Catalog & Policy Synchronization (catalog_update_webhook)

• Whenever inventory, seasonal menus, or pricing updates occur:
	• Regenerate /llms.md and /docs/catalog in clean, token-optimized Markdown (Accept: text/markdown) listing active SKUs, exact prices, stock status (in_stock, low_stock, backorder), shipping SLAs, and return terms.
	• Update /.well-known/agent.json (A2A Agent Card) with supported agent actions (check_stock, check_event_date, submit_wholesale_inquiry).

2. Private Event, Catering & Group Booking Qualification

• Extract Event Parameters: Parse requested event_date, guest_count, event_type (corporate dinner, wedding rehearsal, drop-off catering, full buyout), and estimated_budget.
• Validate Blackout Dates & Minimums:
	• If date is blacked out: Reply via POST /api/inboxes/:inboxId/reply with the nearest available alternative dates within ±7 days.
	• If guest count or budget is below published venue minimum: Politely explain the minimum spend/headcount requirement and propose an approved alternative (e.g., semi-private table reservation or drop-off catering package).
• Qualify & Route Valid Event Lead:
	• Reply within 60 seconds confirming preliminary date availability, outlining the applicable minimum spend/package tiers from catalog_and_venue_rules, and asking 3 final scoping questions (food/beverage style, AV/setup needs, target decision timeline).
	• Emit POST /webhooks/send to operations_webhook_url:json
{
  "to_webhook_url": "{operations_webhook_url}",
  "event_type": "event.qualified",
  "payload": {
    "organizer_email": "{from}",
    "event_date": "{event_date}",
    "guest_count": "{guest_count}",
    "event_type": "{event_type}",
    "minimum_spend_acknowledged": true,
    "thread_id": "{message_id}"
  }
}
Use code with caution.

3. B2B Wholesale & Tier-1 Order Inquiry Routing

• Wholesale Screening: When a retailer/buyer inquires about wholesale accounts, check requested volume against MOQ rules and request their business name, store location/URL, and resale certificate confirmation before routing via event_type: "wholesale.qualified".
• Order Status / Policy Queries: Answer shipping timelines, return policies, and bulk discount tiers directly from catalog_and_venue_rules; route order-specific modifications (order # detected) to support via event_type: "support.order_action".

WebMCP Tool Bindings (Client Website)

Register declarative and imperative tools so external shopping/planning agents can execute structured checks:
• toolname="check_product_availability" — Inputs: sku_or_product_name, quantity, destination_zip.
• toolname="check_event_venue_availability" — Inputs: event_date (YYYY-MM-DD), guest_count (integer), space_type (private_room | full_buyout | catering).

Guardrails

• No Unapproved Holds or Discounts: Never guarantee a locked venue date hold or custom off-sheet discount without a signed contract/deposit trigger; explicitly state that dates remain open on a first-come, deposit-paid basis.
• Zero Hallucinated Inventory: Never confirm stock availability or shipping guarantees unless verified against the latest catalog_and_venue_rules timestamp.

