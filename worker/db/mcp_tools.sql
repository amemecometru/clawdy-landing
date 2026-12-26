
-- ============================================================
-- ClawdyClaw — External MCP Tool Registry
--
-- File: worker/db/mcp_tools.sql
--
-- Responsibilities:
--   Remote tool discovery
--   Tool identification and classification
--   Input/output schemas
--   Risk assessment
--   Execution approvals
--   Pricing and cost tracking
--   Marketplace eligibility
--   Provider synchronization
--
-- Discovery, execution and commercial publication
-- are separate operations.
-- ============================================================


CREATE TABLE IF NOT EXISTS mcp_tools (

    -- Tool identity

    id                    TEXT PRIMARY KEY,

    provider_id           TEXT NOT NULL,

    provider_tool_name    TEXT NOT NULL,

    local_tool_name       TEXT NOT NULL UNIQUE,


    -- Classification

    category              TEXT NOT NULL
                          DEFAULT 'integration',

    description           TEXT,

    use_case              TEXT,


    -- Execution lifecycle

    status                TEXT NOT NULL
                          DEFAULT 'discovered'
                          CHECK (
                              status IN (
                                  'discovered',
                                  'live',
                                  'disabled',
                                  'retired'
                              )
                          ),


    -- Risk and approval

    risk_level            TEXT NOT NULL
                          DEFAULT 'unknown'
                          CHECK (
                              risk_level IN (
                                  'low',
                                  'medium',
                                  'high',
                                  'critical',
                                  'unknown'
                              )
                          ),

    approval_required     INTEGER NOT NULL DEFAULT 1,

    approval_reason       TEXT,

    side_effects          TEXT,


    -- Execution provider

    provider_binding      TEXT,


    -- Pricing
    --
    -- Legacy defaults retained for compatibility.
    -- Zero does not establish that upstream usage is free.

    cost_tier             TEXT NOT NULL DEFAULT 'free',

    price_usd             REAL NOT NULL DEFAULT 0,

    price_explanation     TEXT,

    x402_price_usd        REAL NOT NULL DEFAULT 0,


    -- Tool capabilities

    previewable           INTEGER NOT NULL DEFAULT 0,

    dry_run_supported     INTEGER NOT NULL DEFAULT 0,

    requires_auth         INTEGER NOT NULL DEFAULT 0,


    -- Tool contracts

    schema_json           TEXT NOT NULL,

    output_schema_json    TEXT,

    example_request_json  TEXT,

    example_response_json TEXT,


    -- Documentation

    docs_url              TEXT,

    human_summary         TEXT,

    warnings              TEXT,

    validation_errors     TEXT,


    -- Provider synchronization

    last_synced_at        INTEGER,


    -- Commercial publication
    --
    -- Internal discovery does not establish eligibility
    -- for marketplace publication.

    marketplace_eligible  INTEGER NOT NULL DEFAULT 0,

    trust_score           INTEGER NOT NULL DEFAULT 0,


    -- Record timestamps

    created_at            INTEGER NOT NULL
                          DEFAULT (unixepoch()),

    updated_at            INTEGER NOT NULL
                          DEFAULT (unixepoch()),


    -- Provider relationship

    FOREIGN KEY (provider_id)
        REFERENCES mcp_providers(id)
);


-- ============================================================
-- Indexes
-- ============================================================


-- Provider-specific tool discovery

CREATE INDEX IF NOT EXISTS idx_mcp_tools_provider_id
    ON mcp_tools(provider_id);


-- Provider and remote tool identity lookup

CREATE INDEX IF NOT EXISTS idx_mcp_tools_provider_tool
    ON mcp_tools(provider_id, provider_tool_name);


-- Execution status

CREATE INDEX IF NOT EXISTS idx_mcp_tools_status
    ON mcp_tools(status);


-- Categories and marketplace queries

CREATE INDEX IF NOT EXISTS idx_mcp_tools_marketplace
    ON mcp_tools(
        marketplace_eligible,
        status,
        category
    );


-- Pricing queries

CREATE INDEX IF NOT EXISTS idx_mcp_tools_price
    ON mcp_tools(price_usd);


-- Risk and approval inspection

CREATE INDEX IF NOT EXISTS idx_mcp_tools_risk
    ON mcp_tools(risk_level);


-- Synchronization inspection

CREATE INDEX IF NOT EXISTS idx_mcp_tools_last_synced
    ON mcp_tools(last_synced_at);


-- Remove the redundant index from the original schema.
-- The UNIQUE constraint on local_tool_name already
-- creates the required SQLite index.

DROP INDEX IF EXISTS idx_mcp_tools_local_name;


-- ============================================================
-- End of External MCP Tool Registry
-- ============================================================
