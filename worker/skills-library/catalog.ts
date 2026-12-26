import { TEAM_DISPLAY } from "../../shared/skill-labels";
/**
 * Skills catalog — metadata from D1, bodies from R2 (or D1 when R2 is off).
 *
 * Every read is async and takes `env`, because the data lives in D1 and R2
 * instead of the Worker bundle. The full corpus is never inlined.
 *
 * Call sites: worker/api/skills.ts (public API), worker/api/discord-queue.ts
 * (/clawdy run), and any agent that calls loadSkill().
 */

export interface SkillEntry {
  slug: string;
  name: string;
  team: string;
  description: string;
  whenToUse: string[];
  install: string | null;
  sourceUrl: string | null;
  license: string;
  bodyPublishable: boolean;
  requiredKeys: string[];
  file: string;
  body: string;
}

export interface SkillTeam {
  id: string;
  name: string;
  count: number;
}

export interface SkillEnv {
  DB: D1Database;
  ARTIFACTS?: R2Bucket;
}

interface SkillRow {
  slug: string;
  name: string;
  team: string;
  description: string;
  when_to_use: string;
  install: string | null;
  source_url: string | null;
  license: string;
  body_publishable: number;
  required_keys: string;
  file: string;
  body_r2_key: string | null;
}

const META_COLUMNS = `slug, name, team, description, when_to_use, install,
  source_url, license, body_publishable, required_keys, file, body_r2_key`;

/**
 * Vault provider for a skill's key requirement, when one exists.
 * The library shows the variable name, never the value; the vault holds it.
 */
export const KEY_PROVIDERS: Record<string, string> = {
  BRAVE_SEARCH_API_KEY: "brave",
};

function toEntry(row: SkillRow, body = ""): SkillEntry {
  return {
    slug: row.slug,
    name: row.name,
    team: row.team,
    description: row.description,
    whenToUse: safeJson<string[]>(row.when_to_use, []),
    install: row.install,
    sourceUrl: row.source_url,
    license: row.license,
    bodyPublishable: row.body_publishable === 1,
    requiredKeys: safeJson<string[]>(row.required_keys, []),
    file: row.file,
    body,
  };
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ── Metadata reads (never touch R2) ────────────────────────────────────────

export async function listSkills(env: SkillEnv): Promise<SkillEntry[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${META_COLUMNS} FROM skills ORDER BY team, name`,
  ).all<SkillRow>();
  return (results ?? []).map((r) => toEntry(r));
}

export async function listTeams(env: SkillEnv): Promise<SkillTeam[]> {
  const { results } = await env.DB.prepare(
    `SELECT s.team AS id,
            COALESCE(t.name, s.team) AS name,
            COUNT(*) AS count
       FROM skills s
       LEFT JOIN skill_teams t ON t.id = s.team
      GROUP BY s.team
      ORDER BY count DESC, name ASC`,
  ).all<SkillTeam>();
  return (results ?? []).map(t => ({ ...t, name: TEAM_DISPLAY[t.id] ?? t.name }));
}

export async function skillsByTeam(env: SkillEnv, team: string): Promise<SkillEntry[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${META_COLUMNS} FROM skills WHERE team = ? ORDER BY name`,
  )
    .bind(team)
    .all<SkillRow>();
  return (results ?? []).map((r) => toEntry(r));
}

export async function searchSkills(env: SkillEnv, query: string): Promise<SkillEntry[]> {
  const q = query.trim();
  if (!q) return listSkills(env);

  const like = `%${q.replace(/[%_]/g, (c) => `\\${c}`)}%`;
  const { results } = await env.DB.prepare(
    `SELECT ${META_COLUMNS} FROM skills
      WHERE name LIKE ?1 ESCAPE '\\'
         OR team LIKE ?1 ESCAPE '\\'
         OR description LIKE ?1 ESCAPE '\\'
      ORDER BY team, name`,
  )
    .bind(like)
    .all<SkillRow>();
  return (results ?? []).map((r) => toEntry(r));
}

export async function getSkill(env: SkillEnv, slug: string): Promise<SkillEntry | null> {
  const row = await env.DB.prepare(
    `SELECT ${META_COLUMNS} FROM skills WHERE slug = ?`,
  )
    .bind(slug)
    .first<SkillRow>();
  return row ? toEntry(row) : null;
}

// ── Body reads (D1 first, R2 when enabled) ─────────────────────────────────

async function readBody(env: SkillEnv, row: SkillRow): Promise<string> {
  // body_r2_key is the original home; the D1 column is the fallback for
  // accounts without R2. Kept out of META_COLUMNS so list reads stay small.
  const local = await env.DB.prepare(`SELECT body FROM skills WHERE slug = ?`)
    .bind(row.slug)
    .first<{ body: string | null }>();
  if (local?.body) return local.body;
  if (!row.body_r2_key || !env.ARTIFACTS) return "";
  const obj = await env.ARTIFACTS.get(row.body_r2_key);
  return obj ? await obj.text() : "";
}

/**
 * The public detail view: metadata plus the body, when the license permits
 * republication. Trust is not consulted here — trust gates agent execution,
 * not display.
 */
export async function loadPublicSkill(env: SkillEnv, slug: string): Promise<SkillEntry | null> {
  const row = await env.DB.prepare(`SELECT ${META_COLUMNS} FROM skills WHERE slug = ?`)
    .bind(slug)
    .first<SkillRow>();
  if (!row) return null;
  if (row.body_publishable !== 1) return toEntry(row);
  return toEntry(row, await readBody(env, row));
}

/**
 * Load a skill for the agent runtime by slug ("team/name") or bare name.
 * Ambiguous bare names resolve to the first team alphabetically; the slug is
 * always unambiguous.
 *
 * Only reviewed skills run: `trusted` defaults to 0, and a skill body is
 * third-party instructions until a human promotes it. The body is returned
 * when the license permits republication, otherwise metadata only.
 */
export async function loadSkill(env: SkillEnv, nameOrSlug: string): Promise<SkillEntry | null> {
  const needle = nameOrSlug.trim().toLowerCase();
  if (!needle) return null;

  const row =
    (await env.DB.prepare(`SELECT ${META_COLUMNS} FROM skills WHERE lower(slug) = ? AND trusted = 1`)
      .bind(needle)
      .first<SkillRow>()) ??
    (await env.DB.prepare(
      `SELECT ${META_COLUMNS} FROM skills WHERE lower(name) = ? AND trusted = 1 ORDER BY team LIMIT 1`,
    )
      .bind(needle)
      .first<SkillRow>());

  if (!row) return null;
  return toEntry(row, await readBody(env, row));
}

// ── Public view ────────────────────────────────────────────────────────────

export interface PublicSkill extends Omit<SkillEntry, "body"> {
  body: string | null;
  bodyNote: string | null;
}

export function publicSkill(entry: SkillEntry): PublicSkill {
  const { body, ...meta } = entry;
  return entry.bodyPublishable
    ? { ...meta, body, bodyNote: null }
    : {
        ...meta,
        body: null,
        bodyNote: `Body not republished: license is "${entry.license}". Follow the source link.`,
      };
}
