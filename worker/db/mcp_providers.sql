-- ============================================================
-- ClawdyClaw — External MCP Provider Registry
--
-- File: worker/db/mcp_providers.sql
--
-- Responsibilities:
--   Provider registration
--   Authentication configuration
--   Credential references
--   Tool pricing and overrides
--   Provider health monitoring
--   Tool discovery and synchronization
--
-- Credentials belong in Worker secrets.
-- Never store actual API keys in this table.
-- ============================================================


-- ── Provider Registry ───────────────────────────────────────

CREATE TABLE IF NOT EXISTS mcp_providers (

    id                    TEXT PRIMARY KEY,
    name                  TEXT NOT NULL,
    description           TEXT,

    endpoint_url          TEXT NOT NULL,

    category              TEXT NOT NULL
                          DEFAULT 'integration',

    -- Authentication

    auth_type             TEXT NOT NULL
                          DEFAULT 'none'
                          CHECK (
                              auth_type IN (
                                  'none',
                                  'bearer',
                                  'api_key'
                              )
                          ),

    auth_header_name      TEXT,
    credential_env_var    TEXT,

    -- Pricing

    default_price_usd     REAL NOT NULL DEFAULT 0,
    tool_prices_json      TEXT,
    tool_overrides_json   TEXT,
    pricing_note          TEXT,

    -- Operational status

    status                TEXT NOT NULL
                          DEFAULT 'active'
                          CHECK (
                              status IN (
                                  'active',
                                  'paused',
                                  'disabled'
                              )
                          ),

    -- Provider health

    health_status         TEXT NOT NULL
                          DEFAULT 'unknown'
                          CHECK (
                              health_status IN (
                                  'unknown',
                                  'healthy',
                                  'degraded',
                                  'unhealthy'
                              )
                          ),

    health_checked_at     INTEGER,
    health_latency_ms     INTEGER,
    health_error          TEXT,

    -- Tool discovery and synchronization

    last_synced_at        INTEGER,

    last_sync_status      TEXT NOT NULL
                          DEFAULT 'never'
                          CHECK (
                              last_sync_status IN (
                                  'never',
                                  'ok',
                                  'failed'
                              )
                          ),

    last_sync_error       TEXT,

    tool_count            INTEGER NOT NULL DEFAULT 0,

    -- Additional provider metadata

    metadata_json         TEXT,

    -- Record timestamps

    created_at            INTEGER NOT NULL
                          DEFAULT (unixepoch()),

    updated_at            INTEGER NOT NULL
                          DEFAULT (unixepoch())
);


-- ── Database Indexes ────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_mcp_providers_status
    ON mcp_providers(status);

CREATE INDEX IF NOT EXISTS idx_mcp_providers_health
    ON mcp_providers(health_status);

CREATE INDEX IF NOT EXISTS idx_mcp_providers_category
    ON mcp_providers(category);

CREATE INDEX IF NOT EXISTS idx_mcp_providers_sync
    ON mcp_providers(last_sync_status);


-- ============================================================
-- Initial Provider: Firecrawl
--
-- Registered for local development and integration testing.
-- Paused until explicitly approved for execution.
--
-- Authentication:
--   Authorization: Bearer FIRECRAWL_API_KEY
--
-- Credential:
--   Worker secret named FIRECRAWL_API_KEY
--
-- Respects the existing single-provider restriction.
-- Does not overwrite an existing provider.
-- ============================================================

INSERT INTO mcp_providers (
    id,
    name,
    description,
    endpoint_url,
    category,
    auth_type,
    auth_header_name,
    credential_env_var,
    default_price_usd,
    tool_prices_json,
    tool_overrides_json,
    pricing_note,
    status,
    health_status,
    last_sync_status,
    tool_count,
    metadata_json
)
SELECT
    'firecrawl',

    'Firecrawl',

    'Web search, extraction, crawling and research
     tools for agent-operated workflows.',

    'https://mcp.firecrawl.dev/v2/mcp',

    'research',

    'bearer',

    NULL,

    'FIRECRAWL_API_KEY',

    0,

    NULL,

    NULL,

    'Pricing has not been configured or verified.
     Firecrawl usage may incur external charges.',

    'paused',

    'unknown',

    'never',

    0,

    '{
        "website": "https://www.firecrawl.dev",
        "documentation": "https://docs.firecrawl.dev",
        "repository": "https://github.com/firecrawl/firecrawl",
        "transport": "streamable-http",
        "oauth_endpoint": "https://mcp.firecrawl.dev/v2/mcp-oauth",
        "oauth_enabled": false
    }'

WHERE NOT EXISTS (
    SELECT 1
    FROM mcp_providers
);


-- ============================================================
-- End of MCP Provider Registry
-- ============================================================
