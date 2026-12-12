-- External MCP tools, discovered from a registered provider and normalized into
-- the platform's internal tool format. A row is publishable only when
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
