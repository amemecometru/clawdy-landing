/**
 * Pure skill parsing — no Vite, no import.meta.glob, no Worker globals.
 *
 * The same parser runs in three places:
 *   1. the Worker runtime (metadata reads from D1)
 *   2. scripts/ingest-skills.ts (walks the filesystem, writes D1 + R2)
 *   3. tests
 *
 * Team comes from the file's directory only. A body URL never decides where a
 * skill is filed: files that merely cite another repo would be misfiled by the
 * dozens. Flat files land in `other/` and a human moves them.
 */

import { normalizeTeam } from "./team-aliases.ts";

export interface SkillEntry {
  /** URL-safe unique id: `<team>/<name>`. */
  slug: string;
  name: string;
  team: string;
  /** The frontmatter description, which doubles as the trigger. */
  description: string;
  whenToUse: string[];
  install: string | null;
  sourceUrl: string | null;
  license: string;
  bodyPublishable: boolean;
  requiredKeys: string[];
  /** Repo-relative path of the source file. */
  file: string;
  /** Full markdown body, without frontmatter. */
  body: string;
}

// ── Frontmatter ────────────────────────────────────────────────────────────

/** Strip YAML frontmatter. Returns the frontmatter text and the body. */
export function splitFrontmatter(raw: string): { frontmatter: string; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { frontmatter: "", body: raw };
  return { frontmatter: m[1], body: raw.slice(m[0].length) };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Read one frontmatter key.
 *
 * Handles the three shapes that actually appear across 500 heterogeneous
 * files: quoted scalars (which may contain `:` and `#`), unquoted scalars
 * with a trailing YAML comment, and empty values.
 */
export function frontmatterValue(frontmatter: string, key: string): string | null {
  const m = frontmatter.match(new RegExp(`^${escapeRegExp(key)}\\s*:\\s*(.*)$`, "m"));
  if (!m) return null;

  let v = m[1].trim();
  if (v === "") return null;

  // Quoted scalar: take the contents verbatim, ignore any trailing comment.
  const quoted = v.match(/^(['"])([\s\S]*?)\1\s*(?:#.*)?$/);
  if (quoted) return quoted[2];

  // Unquoted: " #" begins a YAML comment.
  const hash = v.search(/\s#/);
  if (hash !== -1) v = v.slice(0, hash);

  v = v.trim();
  return v === "" ? null : v;
}

// ── Body extraction ────────────────────────────────────────────────────────

/**
 * Bullets from a "when to use" style section.
 *
 * Line-based rather than regex-based: the previous lookahead terminator
 * `(?![\s\S])` was an end-of-input hack that silently truncated sections
 * whenever a heading used a different level.
 */
export function whenToUseFrom(body: string): string[] {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => /^#{1,4}[ \t]*when(?:[ \t]+to)?[ \t]+use\b/i.test(l));
  if (start === -1) return [];

  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^#{1,4}[ \t]/.test(lines[i])) break;
    const m = lines[i].match(/^\s*[-*]\s+(.+)$/);
    if (m) out.push(m[1].trim());
    if (out.length >= 8) break;
  }
  return out;
}

/**
 * Environment variables a skill needs.
 *
 * The old version only caught `${VAR}` and `` `VAR_API_KEY` ``. Across 500
 * files, `process.env.VAR` and `env.VAR` are at least as common.
 */
export function requiredKeysFrom(body: string): string[] {
  const keys = new Set<string>();
  const patterns: RegExp[] = [
    /\$\{([A-Z][A-Z0-9_]{2,})\}/g,             // ${BRAVE_SEARCH_API_KEY}
    /\bprocess\.env\.([A-Z][A-Z0-9_]{2,})/g,   // process.env.BRAVE_SEARCH_API_KEY
    /\benv\.([A-Z][A-Z0-9_]{2,})/g,            // env.BRAVE_SEARCH_API_KEY
    /`([A-Z][A-Z0-9_]{2,}_KEY)`/g,             // `BRAVE_SEARCH_API_KEY`
  ];
  for (const re of patterns) {
    for (const m of body.matchAll(re)) keys.add(m[1]);
  }
  return [...keys].sort();
}

export function installFrom(body: string): string | null {
  const m = body.match(/npx skills add [^\n]+/);
  return m ? m[0].trim() : null;
}

/**
 * The upstream source link.
 *
 * The old version took the first GitHub URL that wasn't the install line.
 * Files that mention several repos got the wrong one. Prefer the URL whose
 * owner/repo matches the install command, then fall back to the first.
 */
export function sourceUrlFrom(body: string): string | null {
  const urls = [...body.matchAll(/https:\/\/github\.com\/[^\s)\]>"'`]+/g)]
    .map((m) => m[0].replace(/[.,;:]+$/, ""));
  if (urls.length === 0) return null;

  const install = installFrom(body);
  if (install) {
    const repo = install.match(/github\.com\/([^/\s]+)\/([^/\s#]+)/);
    if (repo) {
      const want = `${repo[1]}/${repo[2]}`.toLowerCase();
      const hit = urls.find((u) => u.toLowerCase().includes(want));
      if (hit) return hit;
    }
  }
  return urls[0];
}

/** Only an explicit open license makes a body publishable. When in doubt: link out. */
export function licenseIsOpen(license: string): boolean {
  const l = license.toLowerCase().trim();
  if (l === "" || l === "unknown") return false;
  if (/proprietary|complete terms|all rights reserved|see license/i.test(l)) return false;
  return /mit|apache|bsd|isc|mpl|gpl|unlicense|cc0/.test(l);
}

// ── Team derivation ────────────────────────────────────────────────────────

/**
 * Team from the file's directory, or "" for a flat file.
 *
 * Anchored on the last "skills" path segment. The directory name alone is the
 * team: a skill in `anthropic/anthropic.md` still belongs to anthropic, which
 * is why this compares nothing against the frontmatter name.
 */
export function teamFromPath(file: string): string {
  const parts = file.split("/");
  const idx = parts.lastIndexOf("skills");
  if (idx === -1) return "";

  const rest = parts.slice(idx + 1);
  if (rest.length <= 1) return ""; // flat file

  return normalizeTeam(rest[0]);
}

// ── Assembly ───────────────────────────────────────────────────────────────

/**
 * Parse one skill file.
 * `file` must already be repo-relative, e.g. worker/agents/skills/anthropic/pptx.md
 */
export function parseSkill(file: string, raw: string): SkillEntry {
  const { frontmatter, body } = splitFrontmatter(raw);

  const name =
    frontmatterValue(frontmatter, "name") ??
    file.split("/").pop()?.replace(/\.md$/i, "") ??
    "unnamed";

  const license = frontmatterValue(frontmatter, "license") ?? "unknown";

  // Directory only. A flat file is `other/`, never a team guessed from a URL
  // its body happens to mention.
  const team = teamFromPath(file) || "other";

  return {
    slug: `${team}/${name}`,
    name,
    team,
    description: frontmatterValue(frontmatter, "description") ?? "",
    whenToUse: whenToUseFrom(body),
    install: installFrom(body),
    sourceUrl: sourceUrlFrom(body),
    license,
    bodyPublishable: licenseIsOpen(license),
    requiredKeys: requiredKeysFrom(body),
    file,
    body: body.trim(),
  };
}

/** The public view: metadata always, body only when the license allows it. */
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
