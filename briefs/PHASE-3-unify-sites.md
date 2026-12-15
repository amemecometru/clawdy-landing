# PHASE 3 — One site model

**Status:** not started. Blocked on Phase 1 (skills ingest).

**The headline finding: `page_builds`, `professional_sites`, and `professionals`
are all empty — 0 rows each.** There is no data to migrate. This is a pure
schema decision, and it is the cheapest it will ever be. Every day this waits,
the cost goes up and the drift gets harder to unpick.

---

## What the duplication actually is

It is not "two site models". It is **one table doing three jobs**.

`professional_sites` has 30 columns and they fall into three unrelated concerns:

| Concern | Columns |
|---|---|
| **Content** | `hero_headline`, `hero_tagline`, `about_summary`, `profile_image_url`, `portfolio_items`, `meta_description`, `og_title` |
| **Domain lifecycle** | `domain_name`, `domain_tld`, `domain_status`, `domain_registrar`, `domain_nameservers`, `site_url` |
| **Email identity** | `professional_email`, `email_routing_status`, `email_inbound_target` |

`page_builds` only ever had the first concern — `spec_json` → `html` →
`published_at`. That is why they look like two models: one is a site, the
other is a site plus a registrar plus an email router.

**The drift has already started.** Three columns are duplicated across
`professionals` and `professional_sites`:

- `tier`
- `domain_tld`
- `professional_email`

Two tables, one truth, no constraint keeping them equal. That is the bug this
phase exists to prevent.

---

## Target shape

```
page_builds            ← the ONLY site record
  kind: 'marketing' | 'professional' | 'skill'
  spec_json            ← content, including what professional_sites held
  html, published_at, price_micros, sold_count, revenue_micros

page_sections          ← replaces professional_site_sections
  page_id → page_builds.id
  section_type, tier_minimum, content, display_order, enabled

domains                ← NEW: domain lifecycle, one row per hostname
  id, owner_sub, hostname, tld, status, registrar, nameservers,
  page_id (nullable), created_at

email_identities       ← NEW: one row per address
  id, owner_sub, address, routing_status, inbound_target, created_at

professionals          ← the person. Loses tier, domain_tld, professional_email.
```

`professionals_checkout` keeps its own money columns but must convert to the
same unit as everything else (see below).

---

## Deliverables

**3.1 — `page_builds` becomes the single site record.**
Add `kind` values for professional sites. Content from `professional_sites`
folds into `spec_json` under a documented shape — do not add 7 more columns
to `page_builds`.

**3.2 — `page_sections`.**
Rename and re-key `professional_site_sections` to `page_builds.id`. Preserve
`tier_minimum` — it is the only tier gating in the system and it must survive.

**3.3 — `domains`.**
Every domain column leaves `professional_sites` and `professionals` and lands
here. `page_id` is nullable so a domain can exist before a site does.

**3.4 — `email_identities`.**
`professional_email`, `email_routing_status`, `email_inbound_target` move here.
This is also where the `outreach@clawdyclaw.com` question from Phase 0 belongs.

**3.5 — Drop the duplicates.**
`DROP TABLE professional_sites`, `DROP TABLE professional_site_sections`.
Remove `tier`, `domain_tld`, `professional_email` from `professionals`.

**3.6 — One money unit.**
Three representations exist today:

| Table | Column | Unit |
|---|---|---|
| `page_builds` | `price_micros`, `revenue_micros` | micros |
| `page_orders` | `amount_micros` | micros |
| `professionals_checkout` | `price_cents`, `price_usd`, `domain_cost_usd` | cents + float USD |

Standardize on **micros** (integer, no float). Convert `professionals_checkout`
and drop the float columns. Floats and money do not belong in the same table.

**3.7 — One identity key.**
`professional_sites.professional_id` and `professionals_checkout.owner_sub`
are two different keys for the same person. Pick one — `owner_sub` matches
your auth subject — and use it everywhere.

---

## Constraints

- **Do not break the `professionals.ts` API contract.** Existing responses must
  keep their shape; map from the new tables at the edge. A contract test is
  required (see acceptance).
- **Do not add a third site model.** If a skill produces a site, it is a
  `page_builds` row with `kind='skill'`.
- **Do not lose tier gating.** `tier_minimum` on sections is load-bearing.
- **Do not keep both money units "for now".** That is how you get here again.
- **Do not touch** Phase 1 tables (`skills`, `skill_teams`) or Phase 2
  (`egress_allowlist`).

---

## Acceptance test

```sh
# 1. the old tables are gone
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'professional_site%'"
# expect: no rows

# 2. no duplicated columns across person and site
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT name FROM pragma_table_info('professionals') WHERE name IN ('tier','domain_tld','professional_email')"
# expect: no rows

# 3. one money unit
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT name FROM pragma_table_info('professionals_checkout') WHERE type='REAL'"
# expect: no rows

# 4. tier gating survived
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT name FROM pragma_table_info('page_sections') WHERE name='tier_minimum'"
# expect: tier_minimum

# 5. the professionals API contract still holds
npm run test -- professionals.contract

# 6. end to end: a professional site is a page_build
#    create a professional → build a site → it appears in page_builds with
#    kind='professional' → it serves at its domain
```

---

## Report back

1. The `spec_json` shape you chose for professional content, and why it isn't
   just columns.
2. Where `tier_minimum` lives now and how it is enforced.
3. The contract test you wrote for `professionals.ts`.
4. Anything in `professionals.ts` that could not be mapped without changing
   the response shape.

---

## Grading rubric

| Weight | Criterion |
|---|---|
| 30% | `professional_sites` and `professional_site_sections` are actually gone |
| 25% | `professionals.ts` responses are byte-identical for the same inputs |
| 20% | One money unit, integer, no floats |
| 15% | Tier gating preserved and tested |
| 10% | Nothing outside scope touched |

A submission that adds a compatibility view over `professional_sites` instead
of dropping it scores under 40%. The point is deletion.

---

## Appendix — current columns (verified against `clawdyclaw-db`)

**`page_builds`** (15) — `id, slug, kind, status, title, brand, agent_name,
spec_json, html, created_at, built_at, published_at, price_micros,
sold_count, revenue_micros`

**`professional_sites`** (30) — `id, professional_id, tier, status,
hero_headline, hero_tagline, about_summary, profile_image_url, domain_name,
domain_tld, domain_status, domain_registrar, domain_nameservers, site_url,
professional_email, email_routing_status, email_inbound_target,
portfolio_items, meta_description, og_title, …` (10 more)

**`professional_site_sections`** (8) — `id, professional_site_id,
section_type, tier_minimum, content, display_order, enabled, created_at`

**`professionals`** (27) — `id, owner_sub, first_name, last_name, email,
current_role, current_company, years_experience, target_role,
target_industry, linkedin_url, resume_url, resume_content, source, status,
tier, domain_preference, domain_tld, domain_custom_tld, professional_email, …`
(7 more)

**`professionals_checkout`** (19) — `id, owner_sub, tier, price_usd,
price_cents, domain_cost_usd, method, status, network, asset, pay_to,
amount_atomic, buyer_wallet, reference, stripe_session_id, payment_reference,
created_at, paid_at, expires_at`

**Row counts at time of writing:** `page_builds` 0 · `professional_sites` 0 ·
`professionals` 0
