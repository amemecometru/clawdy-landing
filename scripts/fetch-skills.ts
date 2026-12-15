#!/usr/bin/env node
/**
 * Fetch the skill corpus described by briefs/skills-manifest.md into
 * worker/agents/skills/<team>/<name>.md.
 *
 *   node --experimental-strip-types scripts/fetch-skills.ts --dry-run
 *   node --experimental-strip-types scripts/fetch-skills.ts --probe
 *   node --experimental-strip-types scripts/fetch-skills.ts --fetch
 *
 * The manifest is an index of links, not the corpus. Team comes from the
 * section heading first and the URL org second (worker/skills-library/
 * team-aliases.ts is the registry).
 *
 * Resolution: one repo tarball per repo (cached, no GitHub API rate limit)
 * indexed for SKILL.md paths, since repos nest them under skills/, .curated/,
 * plugins/, and so on. Raw URL guesses are the fallback when a tarball cannot
 * be downloaded.
 *
 * --fetch skips files that already exist: the locally edited skills are never
 * clobbered. Pass --force to overwrite them.
 *
 * Failures are reported with every path tried, never skipped silently.
 *
 * Optional:
 *   SKILLS_MANIFEST   default briefs/skills-manifest.md
 *   SKILLS_ROOT       default worker/agents/skills
 *   SKILLS_LIMIT      stop after N entries (smoke-testing the fetch)
 *   SKILLS_CACHE      tarball cache dir (default: <tmp>/clawdy-skills-cache)
 */

import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { teamFromOrg, teamFromSection } from "../worker/skills-library/team-aliases.ts";

const ROOT = process.cwd();
const MANIFEST = resolve(ROOT, process.env.SKILLS_MANIFEST ?? "briefs/skills-manifest.md");
const SKILLS_ROOT = resolve(ROOT, process.env.SKILLS_ROOT ?? "worker/agents/skills");
const CACHE = resolve(process.env.SKILLS_CACHE ?? join(tmpdir(), "clawdy-skills-cache"));
const LIMIT = Number(process.env.SKILLS_LIMIT ?? "0");

const FETCH = process.argv.includes("--fetch");
const PROBE = process.argv.includes("--probe");
const FORCE = process.argv.includes("--force");
const DRY_RUN = process.argv.includes("--dry-run");

/**
 * Teams the operator has explicitly excluded from the corpus.
 * See briefs/open-issues.md: Brave stays out, Microsoft (133) stays out.
 */
const EXCLUDED_TEAMS = new Set(["brave", "microsoft"]);

interface ManifestEntry {
  org: string;
  name: string;
  url: string;
  section: string;
  team: string | null;
}

// ── Manifest ──────────────────────────────────────────────────────────────

const ENTRY = /^- \*\*\[([^/\]]+)\/([^\]]+)\]\(([^)]+)\)\*\*/;

export function parseManifest(md: string): ManifestEntry[] {
  const out: ManifestEntry[] = [];
  let section = "";
  for (const line of md.split("\n")) {
    // `### Skills by VoltAgent` or `<summary><h3 ...>Official Claude Skills</h3></summary>`
    const summary = line.match(/^<summary><h3[^>]*>(.+?)<\/h3><\/summary>/);
    const heading = line.match(/^#{2,4}\s+(.+?)\s*$/);
    if (summary) section = summary[1].trim();
    else if (heading) section = heading[1].trim();

    const m = line.match(ENTRY);
    if (!m) continue;
    const [, org, name, url] = m;
    const team = teamFromSection(section) ?? teamFromOrg(org);
    out.push({ org, name, url, section, team });
  }
  return out;
}

/** The GitHub repo a manifest entry points at, as `owner/repo`. */
export function repoFor(entry: ManifestEntry): string | null {
  const gh = entry.url.match(/^https:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)/);
  if (gh) return `${gh[1]}/${gh[2].replace(/\.git$/, "")}`;
  // officialskills.sh/<org>/skills/<name> → the org's `skills` repo.
  if (/officialskills\.sh/.test(entry.url)) return `${entry.org}/skills`;
  return null;
}

/** When `<org>/skills` is not the repo that actually holds the files. */
const REPO_ALIASES: Record<string, string> = {
  "auth0/skills": "auth0/agent-skills",
  "brave/skills": "brave/brave-search-skills",
};

// ── Tarball index ─────────────────────────────────────────────────────────

interface TarFile {
  path: string;
  data: Buffer;
}

/** Minimal tar reader: regular files only, ustar/prefix names. */
function readTar(buf: Buffer): TarFile[] {
  const out: TarFile[] = [];
  let off = 0;
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512);
    if (header.every((b) => b === 0)) break;
    const name = header.toString("utf8", 0, 100).replace(/\0.*$/, "");
    const prefix = header.toString("utf8", 345, 500).replace(/\0.*$/, "");
    const size = parseInt(header.toString("utf8", 124, 136).replace(/\0.*$/, "").trim(), 8) || 0;
    const type = String.fromCharCode(header[156] || 48);
    const dataStart = off + 512;
    const full = prefix ? `${prefix}/${name}` : name;
    if (type === "0") out.push({ path: full, data: buf.subarray(dataStart, dataStart + size) });
    off = dataStart + Math.ceil(size / 512) * 512;
  }
  return out;
}

const REPO_FILES = new Map<string, TarFile[] | null>();

/** All files of a repo at HEAD, or null when the tarball cannot be fetched. */
async function repoFiles(repoIn: string): Promise<TarFile[] | null> {
  if (REPO_FILES.has(repoIn)) return REPO_FILES.get(repoIn) ?? null;
  const repo = REPO_ALIASES[repoIn] ?? repoIn;
  let files: TarFile[] | null = null;
  try {
    await mkdir(CACHE, { recursive: true });
    const cachePath = join(CACHE, `${repo.replace("/", "__")}.tar`);
    if (!existsSync(cachePath)) {
      const res = await fetch(`https://codeload.github.com/${repo}/tar.gz/HEAD`, {
        headers: { "user-agent": "clawdyclaw-skills-fetch" },
      });
      if (res.ok) {
        const raw = Buffer.from(await res.arrayBuffer());
        await writeFile(cachePath, gunzipSync(raw));
      }
    }
    if (existsSync(cachePath)) {
      const tar = readTar(await readFile(cachePath));
      // Strip the `<repo>-HEAD/` top-level directory.
      files = tar.map((f) => ({ path: f.path.split("/").slice(1).join("/"), data: f.data }));
    }
  } catch {
    files = null;
  }
  REPO_FILES.set(repoIn, files);
  return files;
}

// ── Resolution ───────────────────────────────────────────────────────────

interface Hit {
  source: string;
  body: string;
}

function hasFrontmatter(text: string): boolean {
  return /^---\r?\n[\s\S]*?\r?\n---/.test(text);
}

function looksLikeHtml(text: string): boolean {
  return /^\s*(<!doctype|<html)/i.test(text);
}

/**
 * Resolve one entry to its SKILL.md.
 *
 * Tarball matches first (real paths, exact directory name, shallowest wins),
 * then raw URL guesses. An HTML body is never accepted as a skill.
 */
export async function resolveEntry(entry: ManifestEntry): Promise<{ hit: Hit | null; tried: string[] }> {
  const tried: string[] = [];
  const base = repoFor(entry);
  if (!base) return { hit: null, tried };

  const files = await repoFiles(base);
  if (files) {
    const want = entry.name.toLowerCase();
    const matches = files
      .filter((f) => {
        const p = f.path.toLowerCase();
        if (p.endsWith("/skill.md")) return p.split("/").at(-2) === want;
        return p.split("/").at(-1) === `${want}.md`;
      })
      .sort((a, b) => a.path.split("/").length - b.path.split("/").length);

    for (const m of matches) {
      tried.push(`${base}:${m.path}`);
      const text = m.data.toString("utf8");
      if (hasFrontmatter(text) && !looksLikeHtml(text)) {
        return { hit: { source: `${base}:${m.path}`, body: text }, tried };
      }
    }
  }

  const repo = REPO_ALIASES[base] ?? base;
  const [owner] = repo.split("/");
  const guesses = [
    `https://raw.githubusercontent.com/${repo}/main/skills/${entry.name}/SKILL.md`,
    `https://raw.githubusercontent.com/${repo}/main/${entry.name}/SKILL.md`,
    `https://raw.githubusercontent.com/${owner}/skills/main/skills/${entry.name}/SKILL.md`,
  ];
  for (const url of guesses) {
    tried.push(url);
    try {
      const res = await fetch(url, { headers: { "user-agent": "clawdyclaw-skills-fetch" } });
      if (!res.ok) continue;
      const text = await res.text();
      if (!hasFrontmatter(text) || looksLikeHtml(text)) continue;
      return { hit: { source: url, body: text }, tried };
    } catch {
      // try the next candidate
    }
  }
  return { hit: null, tried };
}

// ── Main ──────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  if (!FETCH && !PROBE && !DRY_RUN) {
    console.error("Pass --dry-run to preview, --probe to resolve, or --fetch to download.");
    process.exit(1);
  }

  const md = await readFile(MANIFEST, "utf8");
  const all = parseManifest(md);
  const excluded = all.filter((e) => e.team && EXCLUDED_TEAMS.has(e.team));
  let entries = all.filter((e) => !e.team || !EXCLUDED_TEAMS.has(e.team));
  if (LIMIT > 0) entries = entries.slice(0, LIMIT);

  const unresolved = entries.filter((e) => !e.team);
  console.log(`\nManifest: ${MANIFEST}`);
  console.log(`Entries: ${entries.length}  (excluded: ${excluded.length} from ${[...EXCLUDED_TEAMS].join(", ")})`);
  if (unresolved.length) {
    console.log(`Unresolved team (${unresolved.length}) — add them to team-aliases.ts:`);
    for (const e of unresolved.slice(0, 40)) console.log(`  ${e.section} :: ${e.org}/${e.name}`);
  }

  const byTeam = new Map<string, number>();
  for (const e of entries) byTeam.set(e.team ?? "other", (byTeam.get(e.team ?? "other") ?? 0) + 1);
  console.log("\nTeam breakdown:");
  for (const [team, n] of [...byTeam].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(4)}  ${team}`);
  }

  if (DRY_RUN) {
    console.log("\nDry run — nothing downloaded.");
    return;
  }

  const failures: { entry: ManifestEntry; tried: string[] }[] = [];
  let written = 0;
  let skipped = 0;
  let probed = 0;

  for (const entry of entries) {
    const team = entry.team ?? "other";
    const dest = join(SKILLS_ROOT, team, `${entry.name}.md`);

    if (PROBE) {
      const { hit, tried } = await resolveEntry(entry);
      if (hit) {
        probed++;
        console.log(`  ${hit.source} → ${team}/${entry.name}.md`);
      } else {
        failures.push({ entry, tried });
      }
      continue;
    }

    // Never clobber a local skill: skip-existing is the default.
    if (!FORCE && existsSync(dest)) {
      skipped++;
      continue;
    }

    const { hit, tried } = await resolveEntry(entry);
    if (!hit) {
      failures.push({ entry, tried });
      continue;
    }
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, hit.body);
    written++;
    if (written % 25 === 0) console.log(`  fetched ${written}/${entries.length}`);
  }

  if (PROBE) {
    console.log(`\nResolved ${probed}/${entries.length}`);
  } else {
    console.log(`\nWrote ${written} skill files under ${SKILLS_ROOT} (${skipped} existing kept)`);
  }
  if (failures.length) {
    console.log(`\nFailed (${failures.length}):`);
    for (const f of failures) {
      console.log(`  ${f.entry.team ?? "other"}/${f.entry.name}  (${f.entry.section})`);
      for (const t of f.tried.slice(0, 6)) console.log(`      ${t}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
