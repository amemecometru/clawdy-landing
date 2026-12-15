-- PHASE 2 — Egress allowlist for tenant Workers.
--
-- Tenant code has no network (globalOutbound: null). HttpGateway is the only
-- door out, and this table is the lock. One row = one reachable destination.
--
-- Apply with:
--   npx wrangler d1 migrations apply clawdyclaw-db --remote

CREATE TABLE IF NOT EXISTS egress_allowlist (
  id              TEXT PRIMARY KEY,
  tenant_id       TEXT NOT NULL,
  -- Exact hostname. No wildcards: a wildcard is an allowlist you cannot audit.
  host            TEXT NOT NULL,
  -- Path prefix the tenant may reach on that host.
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

-- ingress_log already exists with:
--   id, source, raw_body (NOT NULL), headers, task_id, created_at
-- The gateway writes source='egress' and puts a JSON record in raw_body.
-- This index makes "what did tenant X try to reach" a cheap query.
CREATE INDEX IF NOT EXISTS idx_ingress_log_source_created
  ON ingress_log (source, created_at);
