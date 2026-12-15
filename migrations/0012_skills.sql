-- Skills library at scale: metadata in D1, bodies in R2.
--
-- Apply with:
--   npx wrangler d1 migrations apply clawdyclaw-db --remote
--
-- Why the split: worker/skills-library/catalog.ts previously inlined every
-- skill body into the Worker bundle via import.meta.glob({ eager: true }).
-- That is fine at 18 skills and fatal at 500. Metadata is small, queryable,
-- and needed by the directory/search/team pages. Bodies are large and needed
-- one at a time by loadSkill(). They belong in R2.

CREATE TABLE IF NOT EXISTS skill_teams (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skills (
  -- `<team>/<name>` — the public URL shape. Never changes.
  slug             TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  team             TEXT NOT NULL,
  -- Frontmatter description; doubles as the agent trigger.
  description      TEXT NOT NULL DEFAULT '',
  -- JSON array of bullets from the "when to use" section.
  when_to_use      TEXT NOT NULL DEFAULT '[]',
  install          TEXT,
  source_url       TEXT,
  license          TEXT NOT NULL DEFAULT 'unknown',
  -- 1 only when licenseIsOpen() passed. Gates body republication.
  body_publishable INTEGER NOT NULL DEFAULT 0,
  -- JSON array of env var names the skill needs.
  required_keys    TEXT NOT NULL DEFAULT '[]',
  -- Repo-relative source path, e.g. worker/agents/skills/anthropic/pptx.md
  file             TEXT NOT NULL,
  body_bytes       INTEGER NOT NULL DEFAULT 0,
  -- R2 key holding the markdown body. NULL when not publishable.
  body_r2_key      TEXT,
  ingested_at      INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_skills_team        ON skills (team);
CREATE INDEX IF NOT EXISTS idx_skills_name        ON skills (name);
CREATE INDEX IF NOT EXISTS idx_skills_publishable ON skills (body_publishable);

-- Display names. Extend this instead of editing TEAM_DISPLAY in code.
INSERT OR IGNORE INTO skill_teams (id, name) VALUES
  ('anthropic',     'Anthropic'),
  ('cloudflare',    'Cloudflare'),
  ('brave',         'Brave'),
  ('addyosmani',    'Addy Osmani (Web Quality)'),
  ('minimax-ai',    'MiniMax'),
  ('apollographql', 'Apollo GraphQL'),
  ('auth0',         'Auth0'),
  ('trail-of-bits', 'Trail of Bits'),
  ('other',         'Other');
