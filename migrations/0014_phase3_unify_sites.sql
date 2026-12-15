-- PHASE 3 — One site model.
--
-- professional_sites and professional_site_sections are folded into
-- page_builds / page_sections; domains and email_identities are new; the
-- duplicated columns leave professionals; and every money column becomes
-- integer micros. See briefs/PHASE-3-unify-sites.md.
--
-- Apply with:
--   npx wrangler d1 migrations apply clawdyclaw-db --remote
--
-- The tables this touches are empty in production (0 professionals, 0 sites),
-- but the rebuild copies rows anyway so it is safe on a non-empty database.
-- Foreign keys are switched off for the rebuild (the standard SQLite recipe);
-- defer is the fallback for when the file runs inside D1's transaction, where
-- the foreign_keys pragma is a no-op.

PRAGMA foreign_keys = OFF;
PRAGMA defer_foreign_keys = ON;

-- ── New tables (also created at runtime by worker/db/schema.ts) ─────────────

CREATE TABLE IF NOT EXISTS domains (
  id          TEXT PRIMARY KEY,
  owner_sub   TEXT NOT NULL REFERENCES sessions(sub),
  hostname    TEXT,
  tld         TEXT NOT NULL DEFAULT '.com',
  status      TEXT NOT NULL DEFAULT 'checking'
              CHECK (status IN ('checking', 'available', 'reserved', 'registered', 'failed')),
  registrar   TEXT,
  nameservers TEXT,
  page_id     TEXT REFERENCES page_builds(id),
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_domains_owner ON domains(owner_sub, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_domains_page ON domains(page_id);

CREATE TABLE IF NOT EXISTS email_identities (
  id             TEXT PRIMARY KEY,
  owner_sub      TEXT NOT NULL REFERENCES sessions(sub),
  address        TEXT NOT NULL,
  routing_status TEXT NOT NULL DEFAULT 'pending'
                 CHECK (routing_status IN ('pending', 'configured', 'failed')),
  inbound_target TEXT,
  created_at     INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_email_identities_owner ON email_identities(owner_sub, created_at DESC);

CREATE TABLE IF NOT EXISTS page_sections (
  id            TEXT PRIMARY KEY,
  page_id       TEXT NOT NULL REFERENCES page_builds(id),
  section_type  TEXT NOT NULL CHECK (section_type IN ('hero', 'about', 'portfolio', 'services', 'testimonials', 'blog', 'cta')),
  tier_minimum  TEXT NOT NULL CHECK (tier_minimum IN ('basic', 'professional', 'sophisticated')),
  content       TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  enabled       INTEGER NOT NULL DEFAULT 1,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_page_sections_page ON page_sections(page_id, display_order);

-- ── Drop the old site model ────────────────────────────────────────────────
-- Sections are a child of sites, so they go first.

DROP TABLE IF EXISTS professional_site_sections;
DROP TABLE IF EXISTS professional_sites;

-- ── professionals: remove tier, domain_tld, professional_email ─────────────

CREATE TABLE professionals_new (
  id                    TEXT PRIMARY KEY,
  owner_sub             TEXT NOT NULL REFERENCES sessions(sub),
  first_name            TEXT NOT NULL,
  last_name             TEXT NOT NULL,
  email                 TEXT NOT NULL,
  current_role          TEXT NOT NULL,
  current_company       TEXT,
  years_experience      INTEGER,
  target_role           TEXT NOT NULL,
  target_industry       TEXT,
  linkedin_url          TEXT,
  resume_url            TEXT,
  resume_content        TEXT,
  source                TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'linkedin', 'job_board', 'referral')),
  status                TEXT NOT NULL DEFAULT 'lead' CHECK (status IN ('lead', 'qualified', 'in_design', 'approved', 'live', 'cancelled')),
  domain_preference     TEXT,
  domain_custom_tld     TEXT,
  budget_range          TEXT NOT NULL DEFAULT 'flexible' CHECK (budget_range IN ('flexible', 'under_200', '200_500', '500_plus')),
  notes                 TEXT,
  qualification_score   REAL NOT NULL DEFAULT 0,
  qualified_at          INTEGER,
  created_at            INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at            INTEGER NOT NULL DEFAULT (unixepoch()),
  archived_at           INTEGER
);

INSERT INTO professionals_new (
  id, owner_sub, first_name, last_name, email, current_role, current_company,
  years_experience, target_role, target_industry, linkedin_url, resume_url, resume_content,
  source, status, domain_preference, domain_custom_tld, budget_range, notes,
  qualification_score, qualified_at, created_at, updated_at, archived_at
)
SELECT
  id, owner_sub, first_name, last_name, email, current_role, current_company,
  years_experience, target_role, target_industry, linkedin_url, resume_url, resume_content,
  source, status, domain_preference, domain_custom_tld, budget_range, notes,
  qualification_score, qualified_at, created_at, updated_at, archived_at
FROM professionals;

DROP TABLE professionals;
ALTER TABLE professionals_new RENAME TO professionals;

CREATE INDEX IF NOT EXISTS idx_professionals_owner ON professionals(owner_sub, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_professionals_status ON professionals(owner_sub, status);
CREATE INDEX IF NOT EXISTS idx_professionals_source ON professionals(owner_sub, source);

-- ── professionals_checkout: money -> micros ────────────────────────────────

CREATE TABLE professionals_checkout_new (
  id                 TEXT PRIMARY KEY,
  owner_sub          TEXT NOT NULL REFERENCES sessions(sub),
  tier               TEXT NOT NULL CHECK (tier IN ('t1','t2','t3','t4')),
  price_micros       INTEGER NOT NULL,
  domain_cost_micros INTEGER,
  method             TEXT NOT NULL CHECK (method IN ('stripe','crypto')),
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','failed')),
  network            TEXT,
  asset              TEXT,
  pay_to             TEXT,
  amount_atomic      TEXT,
  buyer_wallet       TEXT,
  reference          TEXT NOT NULL,
  stripe_session_id  TEXT,
  payment_reference  TEXT,
  created_at         INTEGER NOT NULL DEFAULT (unixepoch()),
  paid_at            INTEGER,
  expires_at         INTEGER NOT NULL
);

INSERT INTO professionals_checkout_new (
  id, owner_sub, tier, price_micros, domain_cost_micros, method, status,
  network, asset, pay_to, amount_atomic, buyer_wallet, reference,
  stripe_session_id, payment_reference, created_at, paid_at, expires_at
)
SELECT
  id, owner_sub, tier,
  CAST(ROUND(price_usd * 1000000) AS INTEGER),
  CASE WHEN domain_cost_usd IS NULL THEN NULL ELSE CAST(ROUND(domain_cost_usd * 1000000) AS INTEGER) END,
  method, status, network, asset, pay_to, amount_atomic, buyer_wallet, reference,
  stripe_session_id, payment_reference, created_at, paid_at, expires_at
FROM professionals_checkout;

DROP TABLE professionals_checkout;
ALTER TABLE professionals_checkout_new RENAME TO professionals_checkout;

CREATE INDEX IF NOT EXISTS idx_pro_checkout_owner ON professionals_checkout(owner_sub, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pro_checkout_reference ON professionals_checkout(reference);
CREATE INDEX IF NOT EXISTS idx_pro_checkout_status ON professionals_checkout(status);

-- ── professionals_receipts: money -> micros ────────────────────────────────

CREATE TABLE professionals_receipts_new (
  id           TEXT PRIMARY KEY,
  checkout_id  TEXT NOT NULL REFERENCES professionals_checkout(id),
  owner_sub    TEXT NOT NULL REFERENCES sessions(sub),
  tier         TEXT NOT NULL,
  price_micros INTEGER NOT NULL,
  method       TEXT NOT NULL,
  reference    TEXT NOT NULL,
  body         TEXT NOT NULL,
  signature    TEXT NOT NULL,
  created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

INSERT INTO professionals_receipts_new (
  id, checkout_id, owner_sub, tier, price_micros, method, reference, body, signature, created_at
)
SELECT
  id, checkout_id, owner_sub, tier,
  CAST(ROUND(price_usd * 1000000) AS INTEGER),
  method, reference, body, signature, created_at
FROM professionals_receipts;

DROP TABLE professionals_receipts;
ALTER TABLE professionals_receipts_new RENAME TO professionals_receipts;

CREATE UNIQUE INDEX IF NOT EXISTS idx_pro_receipt_checkout ON professionals_receipts(checkout_id);

-- ── page_builds: widen the status CHECK for professional site states ───────

CREATE TABLE page_builds_new (
  id             TEXT PRIMARY KEY,
  slug           TEXT NOT NULL UNIQUE,
  kind           TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'building'
                 CHECK (status IN ('draft','building','review','published','failed',
                                   'awaiting_approval','approved','deployed','live','archived')),
  title          TEXT NOT NULL,
  brand          TEXT,
  agent_name     TEXT,
  spec_json      TEXT NOT NULL,
  html           TEXT,
  created_at     INTEGER NOT NULL DEFAULT (unixepoch()),
  built_at       INTEGER,
  published_at   INTEGER,
  price_micros   INTEGER NOT NULL DEFAULT 0,
  sold_count     INTEGER NOT NULL DEFAULT 0,
  revenue_micros INTEGER NOT NULL DEFAULT 0
);

INSERT INTO page_builds_new (
  id, slug, kind, status, title, brand, agent_name, spec_json, html,
  created_at, built_at, published_at, price_micros, sold_count, revenue_micros
)
SELECT
  id, slug, kind, status, title, brand, agent_name, spec_json, html,
  created_at, built_at, published_at, price_micros, sold_count, revenue_micros
FROM page_builds;

DROP TABLE page_builds;
ALTER TABLE page_builds_new RENAME TO page_builds;

CREATE INDEX IF NOT EXISTS idx_page_builds_status ON page_builds(status);
CREATE INDEX IF NOT EXISTS idx_page_builds_created ON page_builds(created_at DESC);

-- page_orders references page_builds; its rows survive the rename above.
