/**
 * D1 Database Schema — ClawdyClaw task lifecycle.
 *
 * Run `migrate()` on first boot or deploy to apply the schema.
 * All tables use D1's built-in INTEGER PRIMARY KEY (rowid alias).
 */

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS sessions (
  sub        TEXT PRIMARY KEY,
  email      TEXT,
  name       TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS tasks (
  id            TEXT PRIMARY KEY,
  source        TEXT NOT NULL,
  priority      TEXT NOT NULL DEFAULT 'normal',
  action        TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending',
  payload       TEXT NOT NULL,
  operator_note TEXT,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  executed_at   INTEGER
);

CREATE TABLE IF NOT EXISTS approvals (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id    TEXT NOT NULL REFERENCES tasks(id),
  operator   TEXT NOT NULL,
  decision   TEXT NOT NULL,
  note       TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS ingress_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  source     TEXT NOT NULL,
  raw_body   TEXT NOT NULL,
  headers    TEXT,
  task_id    TEXT REFERENCES tasks(id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS intent_cache (
  pattern_hash TEXT PRIMARY KEY,
  intent       TEXT NOT NULL,
  action       TEXT NOT NULL,
  confidence   REAL NOT NULL DEFAULT 0.0,
  hit_count    INTEGER NOT NULL DEFAULT 1,
  created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_source ON tasks(source);
CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_created ON tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_approvals_task ON approvals(task_id);
CREATE INDEX IF NOT EXISTS idx_ingress_task ON ingress_log(task_id);

CREATE TABLE IF NOT EXISTS executions (
  id          TEXT PRIMARY KEY,
  task_id     TEXT REFERENCES tasks(id),
  tool        TEXT NOT NULL,
  args        TEXT NOT NULL,
  result      TEXT,
  ok          INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_executions_task ON executions(task_id);

CREATE TABLE IF NOT EXISTS vault_tokens (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  provider      TEXT NOT NULL,
  access_token  TEXT NOT NULL,
  refresh_token TEXT,
  expires_at    INTEGER,
  scope         TEXT,
  updated_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_vault_user_provider ON vault_tokens(user_id, provider);

CREATE TABLE IF NOT EXISTS feed_events (
  id         TEXT PRIMARY KEY,
  platform   TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload    TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_feed_events_platform ON feed_events(platform, created_at);

CREATE TABLE IF NOT EXISTS professionals (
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
  -- tier, domain_tld and professional_email are no longer duplicated here:
  -- they live on the site (page_builds), the domain (domains) and the address
  -- (email_identities) respectively. See PHASE-3-unify-sites.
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

CREATE INDEX IF NOT EXISTS idx_professionals_owner ON professionals(owner_sub, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_professionals_status ON professionals(owner_sub, status);
CREATE INDEX IF NOT EXISTS idx_professionals_source ON professionals(owner_sub, source);

-- ── Domains ────────────────────────────────────────────────────────────────
-- One row per hostname. hostname is the label the site API calls
-- domain_name (e.g. "jane-doe"); tld is stored beside it (e.g. ".dev").
-- page_id is nullable so a domain can exist before a site does.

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

-- ── Email identities ───────────────────────────────────────────────────────
-- One row per address. Replaces the professional_email / routing / inbound
-- columns that were duplicated across professionals and professional_sites.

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

-- ── Page sections ──────────────────────────────────────────────────────────
-- Tier-gated content blocks for any page_builds row. Replaces
-- professional_site_sections; tier_minimum is the only tier gating we have
-- and it is preserved verbatim.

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

CREATE TABLE IF NOT EXISTS professional_campaigns (
  id          TEXT PRIMARY KEY,
  owner_sub   TEXT NOT NULL REFERENCES sessions(sub),
  name        TEXT NOT NULL,
  description TEXT,
  tier        TEXT NOT NULL CHECK (tier IN ('basic', 'professional', 'sophisticated')),
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  created_at  INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_professional_campaigns_owner ON professional_campaigns(owner_sub, created_at DESC);

CREATE TABLE IF NOT EXISTS campaign_leads (
  id              TEXT PRIMARY KEY,
  campaign_id     TEXT NOT NULL REFERENCES professional_campaigns(id),
  professional_id TEXT NOT NULL REFERENCES professionals(id),
  sequence_step   INTEGER NOT NULL DEFAULT 0,
  sequence_status TEXT NOT NULL DEFAULT 'pending' CHECK (sequence_status IN ('pending', 'message_approved', 'sent', 'replied', 'positive', 'negative', 'no_reply', 'unsubscribe', 'stopped')),
  next_action_at  INTEGER,
  stop_reason     TEXT,
  created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (campaign_id, professional_id)
);

CREATE INDEX IF NOT EXISTS idx_campaign_leads_campaign ON campaign_leads(campaign_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaign_leads_professional ON campaign_leads(professional_id);

CREATE TABLE IF NOT EXISTS campaign_messages (
  id                 TEXT PRIMARY KEY,
  campaign_lead_id   TEXT NOT NULL REFERENCES campaign_leads(id),
  step               INTEGER NOT NULL CHECK (step BETWEEN 0 AND 2),
  message_type       TEXT NOT NULL CHECK (message_type IN ('discovery', 'warm_reply', 'no_reply_followup')),
  subject            TEXT,
  body               TEXT NOT NULL,
  personalization    TEXT,
  status             TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'awaiting_approval', 'approved', 'sent', 'failed', 'bounced', 'replied')),
  approved_by        TEXT REFERENCES sessions(sub),
  approved_at        INTEGER,
  sent_at            INTEGER,
  gmail_message_id   TEXT,
  provider_response  TEXT,
  created_at         INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at         INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_campaign_messages_lead ON campaign_messages(campaign_lead_id, step, created_at DESC);

CREATE TABLE IF NOT EXISTS professional_subscriptions (
  id                     TEXT PRIMARY KEY,
  professional_id        TEXT NOT NULL REFERENCES professionals(id),
  tier                   TEXT NOT NULL CHECK (tier IN ('basic', 'professional', 'sophisticated')),
  billing_period_start   INTEGER NOT NULL,
  billing_period_end     INTEGER NOT NULL,
  price_setup            REAL NOT NULL,
  price_monthly          REAL NOT NULL,
  domain_addon_price     REAL NOT NULL DEFAULT 0,
  total_setup            REAL NOT NULL,
  total_monthly          REAL NOT NULL,
  status                 TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'cancelled', 'failed')),
  stripe_subscription_id TEXT,
  cancel_reason          TEXT,
  cancelled_at           INTEGER,
  created_at             INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at             INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_professional_subscriptions_professional ON professional_subscriptions(professional_id, created_at DESC);

CREATE TABLE IF NOT EXISTS inference_usage (
  id                TEXT PRIMARY KEY,
  operator_sub      TEXT NOT NULL,
  provider          TEXT NOT NULL,
  model             TEXT NOT NULL,
  prompt_tokens     INTEGER,
  completion_tokens INTEGER,
  fee_bps           INTEGER NOT NULL DEFAULT 0,
  created_at        INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_inference_usage_operator ON inference_usage(operator_sub, created_at DESC);

CREATE TABLE IF NOT EXISTS follow_ups (
  id         TEXT PRIMARY KEY,
  owner_sub  TEXT NOT NULL,
  contact    TEXT,
  channel    TEXT NOT NULL DEFAULT 'email',
  due_at     INTEGER NOT NULL,
  payload    TEXT,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'queued', 'sent', 'cancelled')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS professionals_checkout (
  id                TEXT PRIMARY KEY,
  owner_sub         TEXT NOT NULL REFERENCES sessions(sub),
  tier              TEXT NOT NULL CHECK (tier IN ('t1','t2','t3','t4')),
  -- One money unit everywhere: integer micros (1_000_000 = $1). No floats.
  price_micros      INTEGER NOT NULL,
  domain_cost_micros INTEGER,
  method            TEXT NOT NULL CHECK (method IN ('stripe','crypto')),
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','failed')),
  network           TEXT,
  asset             TEXT,
  pay_to            TEXT,
  amount_atomic     TEXT,
  buyer_wallet      TEXT,
  reference         TEXT NOT NULL,
  stripe_session_id TEXT,
  payment_reference TEXT,
  created_at        INTEGER NOT NULL DEFAULT (unixepoch()),
  paid_at           INTEGER,
  expires_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pro_checkout_owner ON professionals_checkout(owner_sub, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pro_checkout_reference ON professionals_checkout(reference);
CREATE INDEX IF NOT EXISTS idx_pro_checkout_status ON professionals_checkout(status);

CREATE TABLE IF NOT EXISTS professionals_receipts (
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

CREATE UNIQUE INDEX IF NOT EXISTS idx_pro_receipt_checkout ON professionals_receipts(checkout_id);

CREATE INDEX IF NOT EXISTS idx_follow_ups_due ON follow_ups(status, due_at);

-- ── External MCP provider registry ──────────────────────────────────────────
-- The provider record is a broker/adaptor: endpoint, credential env reference,
-- health and sync state. No secret material is stored in D1.

CREATE TABLE IF NOT EXISTS mcp_providers (
  id                    TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  description           TEXT,
  endpoint_url          TEXT NOT NULL,
  category              TEXT NOT NULL DEFAULT 'integration',
  auth_type             TEXT NOT NULL DEFAULT 'none'
                        CHECK (auth_type IN ('none','bearer','api_key')),
  auth_header_name      TEXT,
  credential_env_var    TEXT,
  default_price_usd     REAL NOT NULL DEFAULT 0,
  tool_prices_json      TEXT,
  tool_overrides_json   TEXT,
  pricing_note          TEXT,
  status                TEXT NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active','paused','disabled')),
  health_status         TEXT NOT NULL DEFAULT 'unknown'
                        CHECK (health_status IN ('unknown','healthy','degraded','unhealthy')),
  health_checked_at     INTEGER,
  health_latency_ms     INTEGER,
  health_error          TEXT,
  last_synced_at        INTEGER,
  last_sync_status      TEXT NOT NULL DEFAULT 'never'
                        CHECK (last_sync_status IN ('never','ok','failed')),
  last_sync_error       TEXT,
  tool_count            INTEGER NOT NULL DEFAULT 0,
  metadata_json         TEXT,
  created_at            INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at            INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_mcp_providers_status ON mcp_providers(status);
CREATE INDEX IF NOT EXISTS idx_mcp_providers_health ON mcp_providers(health_status);

-- Normalized tools discovered from an external provider. Publishable only when
-- marketplace_eligible = 1 AND status = 'live'.

CREATE TABLE IF NOT EXISTS mcp_tools (
  id                    TEXT PRIMARY KEY,
  provider_id           TEXT NOT NULL,
  provider_tool_name    TEXT NOT NULL,
  local_tool_name       TEXT NOT NULL UNIQUE,
  category              TEXT NOT NULL DEFAULT 'integration',
  description           TEXT,
  use_case              TEXT,
  status                TEXT NOT NULL DEFAULT 'discovered'
                        CHECK (status IN ('discovered','live','disabled','retired')),
  risk_level            TEXT NOT NULL DEFAULT 'unknown'
                        CHECK (risk_level IN ('low','medium','high','critical','unknown')),
  approval_required     INTEGER NOT NULL DEFAULT 1,
  approval_reason       TEXT,
  side_effects          TEXT,
  provider_binding      TEXT,
  cost_tier             TEXT NOT NULL DEFAULT 'free',
  price_usd             REAL NOT NULL DEFAULT 0,
  price_explanation     TEXT,
  x402_price_usd        REAL NOT NULL DEFAULT 0,
  previewable           INTEGER NOT NULL DEFAULT 0,
  dry_run_supported     INTEGER NOT NULL DEFAULT 0,
  requires_auth         INTEGER NOT NULL DEFAULT 0,
  schema_json           TEXT NOT NULL,
  output_schema_json    TEXT,
  example_request_json  TEXT,
  example_response_json TEXT,
  docs_url              TEXT,
  human_summary         TEXT,
  warnings              TEXT,
  validation_errors     TEXT,
  last_synced_at        INTEGER,
  marketplace_eligible  INTEGER NOT NULL DEFAULT 0,
  trust_score           INTEGER NOT NULL DEFAULT 0,
  created_at            INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at            INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY(provider_id) REFERENCES mcp_providers(id)
);

CREATE INDEX IF NOT EXISTS idx_mcp_tools_provider_id ON mcp_tools(provider_id);
CREATE INDEX IF NOT EXISTS idx_mcp_tools_status ON mcp_tools(status);
CREATE INDEX IF NOT EXISTS idx_mcp_tools_marketplace
  ON mcp_tools(marketplace_eligible, status, category);
CREATE INDEX IF NOT EXISTS idx_mcp_tools_price ON mcp_tools(price_usd);
CREATE INDEX IF NOT EXISTS idx_mcp_tools_risk ON mcp_tools(risk_level);
CREATE INDEX IF NOT EXISTS idx_mcp_tools_local_name ON mcp_tools(local_tool_name);

-- ── Agent-ordered pages ──────────────────────────────────────────────────────
-- One row per page an agent has ordered. The spec is the source of truth; the
-- rendered HTML is a derived artifact regenerated on every rebuild.

CREATE TABLE IF NOT EXISTS page_builds (
  id            TEXT PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  -- 'marketing' | 'professional' | 'skill' | the page kinds below.
  kind          TEXT NOT NULL,
  -- The first five are page statuses; the rest are professional site
  -- lifecycle states carried verbatim so the site API contract is unchanged.
  status        TEXT NOT NULL DEFAULT 'building'
                CHECK (status IN ('draft','building','review','published','failed',
                                  'awaiting_approval','approved','deployed','live','archived')),
  title         TEXT NOT NULL,
  brand         TEXT,
  agent_name    TEXT,
  spec_json     TEXT NOT NULL,
  html          TEXT,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  built_at      INTEGER,
  published_at  INTEGER,
  -- Asking price, set at order time. Deliberately not derived from order
  -- history: what a page last sold for is not what it is worth today.
  price_micros  INTEGER NOT NULL DEFAULT 0,
  sold_count    INTEGER NOT NULL DEFAULT 0,
  revenue_micros INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_page_builds_status ON page_builds(status);
CREATE INDEX IF NOT EXISTS idx_page_builds_created ON page_builds(created_at DESC);

-- Sales against a page. Revenue on page_builds is denormalised from this so the
-- tools board is one query instead of one per row.

CREATE TABLE IF NOT EXISTS page_orders (
  id            TEXT PRIMARY KEY,
  page_id       TEXT NOT NULL REFERENCES page_builds(id),
  buyer         TEXT NOT NULL,
  amount_micros INTEGER NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'USD',
  tx_ref        TEXT,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_page_orders_page ON page_orders(page_id, created_at DESC);

-- ── Skills library ──────────────────────────────────────────────────────────
-- Metadata only. Bodies live in R2, keyed by slug, and are read one at a time
-- by loadSkill(). The Worker bundle never inlines the corpus.
-- Mirrors migrations/0012_skills.sql and migrations/0014_skills_trust.sql.

CREATE TABLE IF NOT EXISTS skill_teams (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skills (
  slug             TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  team             TEXT NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  when_to_use      TEXT NOT NULL DEFAULT '[]',
  install          TEXT,
  source_url       TEXT,
  license          TEXT NOT NULL DEFAULT 'unknown',
  body_publishable INTEGER NOT NULL DEFAULT 0,
  required_keys    TEXT NOT NULL DEFAULT '[]',
  file             TEXT NOT NULL,
  body_bytes       INTEGER NOT NULL DEFAULT 0,
  body_r2_key      TEXT,
  -- sha256 of the fetched body: a skill changing under us is an event.
  body_sha256      TEXT,
  -- May an agent execute this as instructions? Separate from licensing.
  trusted          INTEGER NOT NULL DEFAULT 0,
  manifest_url     TEXT,
  fetched_at       INTEGER,
  ingested_at      INTEGER NOT NULL,
  -- D1 fallback for accounts without R2; same license gate as body_r2_key.
  body             TEXT
);

CREATE INDEX IF NOT EXISTS idx_skills_team        ON skills (team);
CREATE INDEX IF NOT EXISTS idx_skills_name        ON skills (name);
CREATE INDEX IF NOT EXISTS idx_skills_publishable ON skills (body_publishable);
CREATE INDEX IF NOT EXISTS idx_skills_trusted     ON skills (trusted);

-- ── Tenant Worker hosting ──────────────────────────────────────────────────
-- A tenant is one user's deployed Worker code. Versions are immutable builds;
-- exactly one version per tenant is 'live' at a time.
-- Mirrors migrations/0010_worker_versions.sql.

CREATE TABLE IF NOT EXISTS worker_tenants (
  tenant_id  TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_worker_tenants_user
  ON worker_tenants (user_id);

CREATE TABLE IF NOT EXISTS worker_versions (
  id         TEXT PRIMARY KEY,
  tenant_id  TEXT NOT NULL,
  version    INTEGER NOT NULL,
  -- queued → building → live | failed ; live → superseded
  status     TEXT NOT NULL,
  error      TEXT,
  warnings   TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES worker_tenants (tenant_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_worker_versions_tenant_version
  ON worker_versions (tenant_id, version);

-- At most one live version per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS idx_worker_versions_one_live
  ON worker_versions (tenant_id)
  WHERE status = 'live';

-- ── Egress allowlist ────────────────────────────────────────────────────────
-- Tenant code has no network (globalOutbound → HttpGateway). One row = one
-- reachable destination. Mirrors migrations/0013_egress.sql.

CREATE TABLE IF NOT EXISTS egress_allowlist (
  id              TEXT PRIMARY KEY,
  tenant_id       TEXT NOT NULL,
  -- Exact hostname. No wildcards: a wildcard is an allowlist you cannot audit.
  host            TEXT NOT NULL,
  path_prefix     TEXT NOT NULL DEFAULT '/',
  -- JSON array of allowed methods, e.g. ["GET","POST"].
  methods         TEXT NOT NULL DEFAULT '["GET"]',
  -- vault_tokens.provider to inject. NULL means no credential is attached.
  provider        TEXT,
  header_name     TEXT NOT NULL DEFAULT 'Authorization',
  -- {token} is replaced with the resolved access_token.
  header_template TEXT NOT NULL DEFAULT 'Bearer {token}',
  enabled         INTEGER NOT NULL DEFAULT 1,
  created_at      INTEGER NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES worker_tenants (tenant_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_egress_allowlist_tenant
  ON egress_allowlist (tenant_id, host);

CREATE INDEX IF NOT EXISTS idx_ingress_log_source_created
  ON ingress_log (source, created_at);
`;

/**
 * Split a schema into individual statements.
 *
 * Line comments are stripped before splitting, because a `--` comment may
 * legitimately contain a semicolon and splitting on it would hand the leftover
 * fragment to the database as a statement of its own. This ran fine for a long
 * time and only broke once a comment was written with a colon in it.
 */
export function splitStatements(sql: string): string[] {
  return sql
    .split("\n")
    .map((line) => {
      // Only strip a comment marker that is outside a quoted string. Schema DDL
      // has no such strings today, but a future one must not be mangled.
      let inSingle = false;
      let inDouble = false;
      for (let i = 0; i < line.length - 1; i++) {
        const ch = line[i];
        if (ch === "'" && !inDouble) inSingle = !inSingle;
        else if (ch === '"' && !inSingle) inDouble = !inDouble;
        else if (!inSingle && !inDouble && ch === "-" && line[i + 1] === "-") {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export async function migrate(db: D1Database): Promise<void> {
  const statements = splitStatements(SCHEMA_SQL);
  await db.batch(statements.map((sql) => db.prepare(sql)));
}
