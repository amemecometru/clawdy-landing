-- Bodies fall back to D1 when R2 is not enabled on the account.
--
-- worker/skills-library/catalog.ts reads body_r2_key first and this column
-- second, so an account with R2 keeps the original split and an account
-- without it still serves publishable bodies. Apply with:
--   npx wrangler d1 execute clawdyclaw-db --remote --file=migrations/0015_skill_bodies.sql

ALTER TABLE skills ADD COLUMN body TEXT;
