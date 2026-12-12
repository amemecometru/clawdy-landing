-- External MCP provider registry.
-- A provider is a broker/adaptor record: endpoint, credential reference and
-- live health/sync state. Secrets are never stored here — only the name of the
-- Worker environment variable that holds the credential.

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
