---
Name:agentic-front-desk-spec.md
Description:SKILL.md
Coding Agent Notes:
---


*Agentic Web Architecture & Commercial Offers Specification*

1. Strategic Context & Market Positioning

The internet has transitioned from a human-browsed web of visual storefronts to a machine-to-machine ecosystem where autonomous AI agents discover, evaluate, negotiate, and transact on behalf of buyers.
• First-Mover Market Positioning: As an early category builder defining agentic infrastructure for businesses, our pricing anchors to high-margin, high-LTV sectors where missed leads cost thousands of dollars and speed-to-lead dictates revenue.
• The 70/30 Modular Skill Architecture: Rather than building bespoke agents from scratch for every client, 70%–80% of a Front Desk agent's skills and workflows are pre-built around the client's business model and sector, leaving the remaining 20%–30% for custom business rules, pricing tables, and brand voice.
• Down-Market Accessibility: While multi-crew operators and high-ticket professional firms are our primary targets, we maintain a lean, productized entry tier so smaller local trade LLCs (~$100K+ revenue) can adopt agentic visibility without enterprise overhead.

2. Target Client Sectors & Pre-Scoped Agent Skills (70–80% Vertical Templates)

Each Tier 3 deployment assigns specialized agents equipped with industry-tuned skills routed through isolated webhooks.email subdomains (client.webhooks.email) and WebMCP endpoints.

Sector A: High-Ticket Home Services & Multi-Crew Contractors

(HVAC, Roofing, Solar, Custom Remodeling, Foundation/Restoration — $750K–$10M+ revenue)
• Core Business Bottleneck: High ad spend wasted on slow follow-ups, after-hours emergency leaks, and unqualified tire-kickers.
• Pre-Scoped Agent Skills & Workflows (75% Template):
	• skill:emergency-triage-dispatch: Monitors inbound email/webhook inquiries 24/7, classifies urgency (e.g., active leak/no-heat vs. routine estimate), verifies service ZIP codes against /llms.md, and routes urgent jobs immediately.
	• skill:scope-and-photo-intake: Replies via thread-guarded webhooks.email inbox to collect project specs, square footage, roof age, or damage photos before a human estimator ever gets on the phone.
	• skill:financing-and-rebate-qualifier: Answers questions on financing tiers, warranties, and local energy rebates using verified /docs* data, pre-qualifying budget fit before booking.
	• skill:permit-and-bid-prospector: Outbound agent workflow scanning local municipal permit filings or commercial property listings to initiate targeted outreach via isolated subdomains.

Sector B: Healthcare, Dental, MedSpa & Specialty Clinics

(Private Dental Practices, Cosmetic/MedSpas, Physical Therapy, Chiropractors, Specialty Clinics)
• Core Business Bottleneck: Front-desk staff overwhelmed by repetitive insurance/pricing questions, high no-show rates, and unbooked consultation inquiries.
• Pre-Scoped Agent Skills & Workflows (80% Template):
	• skill:treatment-and-faq-concierge: Answers procedure prep, recovery timelines, and cash-pay pricing ranges grounded strictly in approved /llms.md clinic documentation.
	• skill:insurance-and-intake-screener: Collects carrier details, preferred appointment windows, and new-patient intake criteria via WebMCP or email threads before handing off to front-desk scheduling.
	• skill:consultation-reactivation: Follows up on unbooked cosmetic or high-value treatment inquiries (e.g., implants, laser packages) at 24h, 7d, and 30d intervals without risking the clinic's primary email domain reputation.

Sector C: B2B Agencies, Legal, Accounting & Professional Services

(Law Firms, CPA/Advisory Practices, Marketing/Dev Agencies, Commercial Brokers, Consultants)
• Core Business Bottleneck: Senior partners spending billable hours screening unqualified prospects, chasing intake documents, and answering RFP/capability questions.
• Pre-Scoped Agent Skills & Workflows (75% Template):
	• skill:conflict-and-fit-qualifier: Screens inbound prospect inquiries against practice areas, minimum retainer thresholds, and timeline constraints before scheduling a discovery call.
	• skill:rfp-and-capability-responder: Exposes structured case studies, compliance credentials, and service tiers via A2A Agent Cards and /docs* so procurement agents can evaluate the firm automatically.
	• skill:b2b-outbound-radar: Identifies target companies showing buying signals (hiring, funding, tech-stack gaps, broken llms.txt) and runs personalized multi-touch email sequences from dedicated webhooks.email inboxes.

Sector D: E-Commerce, Niche Retail & Local Hospitality/Events

(Specialty Brands, Multi-Location Restaurants, Event Venues, Boutique Hotels)
• Core Business Bottleneck: External AI shopping/travel agents failing to parse live inventory, group booking minimums, or custom order rules.
• Pre-Scoped Agent Skills & Workflows (80% Template):
	• skill:agentic-catalog-sync: Keeps product specs, shipping policies, and real-time availability formatted in clean Markdown (Accept: text/markdown) and WebMCP actions for visiting shopping agents.
	• skill:group-and-event-coordinator: Handles private dining, catering, or venue buyout inquiries—checking date availability, enforcing minimum spend rules, and collecting event specs automatically.
	• skill:post-purchase-and-wholesale-desk: Routes B2B wholesale applications and tier-1 order status inquiries into structured webhook workflows.

3. SMB Pricing & Commercial Tier Architecture


Feature / Deliverable	Entry Track: Local Trade Essentials	Tier 1: Agentic Visibility Package	Tier 2: Managed Front Desk	Tier 3: Agentic Front Desk
Target Client Profile
	Solo operators & smaller local trade LLCs (~$100K–$350K rev)	Established local & regional businesses needing AI readiness	Growth SMBs updating offers, pricing, or service areas monthly	High-margin SMBs & B2B firms deploying 24/7 autonomous agents
Pricing Model
	$650 (One-Time Setup) + $149 / mo (optional care)	$1,500 – $2,500 (One-Time Build)	$550 – $850 / mo (+ $750 setup if standalone)	$1,500 – $3,000 / mo (+ $1,500 setup)
Machine Discovery Files
	Core llms.txt, robots.txt, & local service schema	Full llms.txt, llms.md, robots.txt, /docs* HTML + JSON-LD	Everything in Visibility + daily file & schema synchronization	Everything in Managed + custom sector agent architecture
Interactive Protocols
	Basic WebMCP quote form markup	Full WebMCP tool bindings + A2A /.well-known/agent.json	Continuous WebMCP & A2A endpoint updates	Full WebMCP, A2A, + x402/Stripe MPP paid endpoints (if applicable)
Telemetry & Maintenance
	Quarterly readiness check	Initial baseline audit & handoff	Daily crawler trace monitoring, 404 resolution, SEO + AEO sync	Full real-time telemetry, agent action traces, lead & inbox logs
Assigned Agents & webhooks.email
	1 shared intake routing rule to owner's existing email	Uses existing business email/forms	Uses existing business team for replies	Dedicated client.webhooks.email subdomain, isolated agent inboxes, 70/30 sector agent skills


4. SMB Owner ROI Talking Points (Landing Page Copy & Sales Hooks)

• Stop Losing "Zero-Click" AI Buyers: Buyers increasingly ask ChatGPT, Claude, Gemini, or browser agents to "find a vetted provider, check availability, and request a quote." If an agent hits a broken form or unreadable pricing page, it skips your business and books your competitor—without you ever knowing you lost the lead.
• Cheaper Than a Part-Time Coordinator, Working 24/7: Hiring a single part-time front-desk or intake coordinator costs $2,500–$3,500/month in wages and overhead, works 40 hours a week, and misses after-hours inquiries. An Agentic Front Desk responds in seconds at 2:00 AM on a Sunday with full industry context.
• Recovering 1–2 Closed Jobs Covers the Entire System: In high-ticket sectors (roofing, HVAC, legal retainers, dental implants, B2B contracts), a single closed client is worth $1,500 to $15,000+. Capturing just one extra job per month from AI search or after-hours agent qualification makes the system immediately cash-flow positive.
• Protects Your Primary Domain Reputation: Letting automated outreach or AI responders send from your main @yourbusiness.com email risks blacklisting your company in spam filters. Provisioning isolated webhooks.email subdomains keeps your primary business email protected while scaling outbound and automated replies.

5. Coding Agent Implementation Directives


A. Landing Page UI & Section Requirements

• Build a responsive pricing & architecture section featuring the 3 Core Tiers alongside a dedicated callout/accordion for the Local Trade Essentials entry track so smaller LLCs have a clear on-ramp without diluting enterprise/high-margin anchoring.
• Add an interactive Sector Skill Explorer tabbed component (Home Services, Healthcare/Clinics, B2B/Professional, E-Commerce/Hospitality) showing how 70–80% of the Front Desk agent's skills come pre-built for their industry.
• Register client-side WebMCP tools on the landing page (check_domain_readiness and request_front_desk_audit) so visiting agents can inspect and submit leads natively.

B. webhooks.email Subdomain & Inbound Email Wiring

• Provisioning Flow: On client onboarding for Tier 3, automate subdomain registration (POST /api/domains) and inbox creation (POST /api/inboxes with callback_url).
• Inbound Email Handler:
	• Wire the Cloudflare Worker email() handler to parse raw MIME inbound mail, verify sender routes (POST /api/inbound/routes), and dispatch structured JSON payloads to the assigned sector Front Desk agent webhook.
	• Enforce reply-only thread guarding (in_reply_to, references, max 60 replies/hour) via POST /api/inboxes/:inboxId/reply.
• Telemetry Sync: Pipe webhook delivery statuses (x-webhooks-email-event-id, attempt counts, latency) and crawler hit logs into the client dashboard's telemetry, traces, and logs view.

C. Agentic Payment Rails Verification (x402 & Stripe MPP)

• Dual-Protocol Support: Configure paid API/agent endpoints using mppx middleware so endpoints emit both x402 (PAYMENT-REQUIRED) and Stripe Machine Payments Protocol (WWW-Authenticate: Payment) challenges.
• Testing Checklist:
	1. x402 Sandbox: Test pay-per-request settlement ($0.001–$0.01 USDC) on Base Sepolia (eip155:84532) via https://x402.org and verify Stripe crypto deposit address receipt.
	2. Stripe MPP Session Billing: Test session-based pre-funded authorization on Tempo / Stripe sandbox so high-frequency agent tool calls settle via off-chain vouchers without per-request on-chain latency.
	3. Idempotency & Receipts: Verify Receipt headers and webhook event logging on successful settlement before unlocking gated agent actions.

D. Core Platform Agent Skills (Agency Operations)

Configure the three foundational internal skills that power onboarding and daily maintenance across all client sectors:
1. skill:lead-finder: Scans target sector directories/domains, checks existing llms.txt/robots.txt readiness gaps, and drafts personalized outreach routed through an isolated webhooks.email inbox.
2. skill:agentic-file-sync: Watches client business updates or telemetry 404 traces and automatically regenerates /llms.txt, /llms.md, and /docs* HTML files.
3. skill:inbox-provisioner: Automates webhooks.email API calls to spin up client subdomains, generate scoped API keys, and bind inbound webhook routes.

