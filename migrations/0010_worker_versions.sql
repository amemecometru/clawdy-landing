-- Tenant Worker hosting: ownership + version history.
-- Apply with: npx wrangler d1 migrations apply clawdyclaw-db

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
  -- queued → building → live | failed
  -- live → superseded (when a newer version goes live, or on rollback)
  status     TEXT NOT NULL,
  error      TEXT,
  warnings   TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (tenant_id) REFERENCES worker_tenants (tenant_id) ON DELETE CASCADE
);

-- One version number per tenant, and at most one live version per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS idx_worker_versions_tenant_version
  ON worker_versions (tenant_id, version);

CREATE UNIQUE INDEX IF NOT EXISTS idx_worker_versions_one_live
  ON worker_versions (tenant_id)
  WHERE status = 'live';
