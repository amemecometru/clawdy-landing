#!/usr/bin/env node
/**
 * Ingest worker/agents/skills/**\/*.md into D1 (metadata) and R2 (bodies).
 *
 *   node --experimental-strip-types scripts/ingest-skills.ts --dry-run
 *   node --experimental-strip-types scripts/ingest-skills.ts --upload
 *
 * Requires for --upload:
 *   CLOUDFLARE_API_TOKEN   (D1 Edit + Workers R2 Storage Edit)
 *   CLOUDFLARE_ACCOUNT_ID
 * Optional:
 *   D1_DATABASE_ID   default 8cabecfe-12ee-4af5-8227-24ea2b37619f
 *   R2_BUCKET        default clawdyclaw-artifacts
 *   SKILLS_ROOT      default worker/agents/skills
 *   TRUST_SLUGS      comma-separated slugs promoted to trusted (default: none)
 *
 * Bodies are only uploaded for skills whose license permits republication.
 * Everything else keeps metadata and a source link, and body_r2_key stays NULL.
 *
 * Trust is a review decision, not a parse result: every skill is ingested with
 * trusted = 0 unless its slug is named in TRUST_SLUGS. A skill body is
 * third-party instructions until a human promotes it.
 */

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { parseSkill, type SkillEntry } from "../worker/skills-library/parse.ts";

const ROOT = process.cwd();
const SKILLS_ROOT = resolve(ROOT, process.env.SKILLS_ROOT ?? "worker/agents/skills");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN ?? "";
const DB_ID = process.env.D1_DATABASE_ID ?? "8cabecfe-12ee-4af5-8227-24ea2b37619f";
const BUCKET = process.env.R2_BUCKET ?? "clawdyclaw-artifacts";
const TRUSTED = new Set(
  (process.env.TRUST_SLUGS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

const DRY_RUN = process.argv.includes("--dry-run");
const UPLOAD = process.argv.includes("--upload");

/** D1 caps bound parameters at 100 per statement. */
const MAX_PARAMS = 100;

const COLUMNS = [
  "slug", "name", "team", "description", "when_to_use", "install", "source_url",
  "license", "body_publishable", "required_keys", "file", "body_bytes",
  "body_r2_key", "body_sha256", "trusted", "ingested_at",
] as const;

// ── Walk ───────────────────────────────────────────────────────────────────

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else if (e.isFile() && e.name.toLowerCase().endsWith(".md")) out.push(full);
  }
  return out;
}

const sha256 = (s: string): string => createHash("sha256").update(s, "utf8").digest("hex");

// ── Main ───────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  if (!DRY_RUN && !UPLOAD) {
    console.error("Pass --dry-run to preview or --upload to write.");
    process.exit(1);
  }
  if (UPLOAD && (!ACCOUNT_ID || !API_TOKEN)) {
    console.error("--upload needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.");
    process.exit(1);
  }

  const files = (await walk(SKILLS_ROOT)).sort();
  if (files.length === 0) {
    console.error(`No .md files under ${SKILLS_ROOT}`);
    process.exit(1);
  }

  const skills: SkillEntry[] = [];
  const seen = new Map<string, string>();

  for (const abs of files) {
    const repoPath = relative(ROOT, abs).split("\\").join("/");
    const raw = await readFile(abs, "utf8");
    const entry = parseSkill(repoPath, raw);

    const prev = seen.get(entry.slug);
    if (prev) {
      console.error(`Duplicate slug "${entry.slug}":\n  ${prev}\n  ${repoPath}`);
      process.exit(1);
    }
    seen.set(entry.slug, repoPath);
    skills.push(entry);
  }

  // ── Report ───────────────────────────────────────────────────────────────
  const byTeam = new Map<string, number>();
  for (const s of skills) byTeam.set(s.team, (byTeam.get(s.team) ?? 0) + 1);

  const publishable = skills.filter((s) => s.bodyPublishable);
  const trusted = skills.filter((s) => TRUSTED.has(s.slug.toLowerCase()));
  const totalBytes = skills.reduce((n, s) => n + Buffer.byteLength(s.body, "utf8"), 0);

  console.log(`\nParsed ${skills.length} skills from ${SKILLS_ROOT}\n`);
  console.log("Team breakdown:");
  for (const [team, count] of [...byTeam].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(count).padStart(4)}  ${team}`);
  }
  console.log(`\n  publishable bodies : ${publishable.length}`);
  console.log(`  link-out only      : ${skills.length - publishable.length}`);
  console.log(`  trusted            : ${trusted.length}${TRUSTED.size ? "" : " (set TRUST_SLUGS to promote)"}`);
  console.log(`  total body bytes   : ${(totalBytes / 1024).toFixed(1)} KiB`);
  console.log(`  would ship in bundle today: ${(totalBytes / 1024).toFixed(1)} KiB (this is what we are removing)\n`);

  const other = skills.filter((s) => s.team === "other");
  if (other.length > 0) {
    console.log(`Skills with no identifiable team (${other.length}):`);
    for (const s of other.slice(0, 40)) console.log(`  ${s.file}`);
    if (other.length > 40) console.log(`  ... and ${other.length - 40} more`);
    console.log("");
  }

  if (DRY_RUN) {
    console.log("Dry run — nothing written.");
    return;
  }

  // ── Upload bodies to R2 ──────────────────────────────────────────────────
  let uploaded = 0;
  for (const s of publishable) {
    const key = `skills/${s.slug}.md`;
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${BUCKET}/objects/${encodeURIComponent(key)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${API_TOKEN}`,
          "Content-Type": "text/markdown; charset=utf-8",
        },
        body: s.body,
      },
    );
    if (!res.ok) {
      console.error(`R2 PUT ${key} failed: ${res.status} ${await res.text()}`);
      process.exit(1);
    }
    uploaded++;
    if (uploaded % 50 === 0) console.log(`  uploaded ${uploaded}/${publishable.length}`);
  }
  console.log(`\nR2: ${uploaded} bodies written to ${BUCKET}/skills/`);

  // ── Write metadata to D1 ─────────────────────────────────────────────────
  // Clear first so deleted skill files do not linger as orphans.
  await d1("DELETE FROM skills", []);
  console.log("D1: cleared skills table");

  const rows = skills.map((s) => [
    s.slug,
    s.name,
    s.team,
    s.description,
    JSON.stringify(s.whenToUse),
    s.install,
    s.sourceUrl,
    s.license,
    s.bodyPublishable ? 1 : 0,
    JSON.stringify(s.requiredKeys),
    s.file,
    Buffer.byteLength(s.body, "utf8"),
    s.bodyPublishable ? `skills/${s.slug}.md` : null,
    sha256(s.body),
    TRUSTED.has(s.slug.toLowerCase()) ? 1 : 0,
    Date.now(),
  ]);

  const perStatement = Math.max(1, Math.floor(MAX_PARAMS / COLUMNS.length));
  let written = 0;
  for (let i = 0; i < rows.length; i += perStatement) {
    const chunk = rows.slice(i, i + perStatement);
    const placeholders = chunk
      .map(() => `(${COLUMNS.map(() => "?").join(", ")})`)
      .join(", ");
    const sql = `INSERT OR REPLACE INTO skills (${COLUMNS.join(", ")}) VALUES ${placeholders}`;
    await d1(sql, chunk.flat());
    written += chunk.length;
  }
  console.log(`D1: ${written} skill rows written`);

  // ── Teams ────────────────────────────────────────────────────────────────
  for (const team of byTeam.keys()) {
    await d1(
      `INSERT OR IGNORE INTO skill_teams (id, name) VALUES (?, ?)`,
      [team, team === "other" ? "Other" : team.charAt(0).toUpperCase() + team.slice(1)],
    );
  }
  console.log(`D1: ${byTeam.size} teams registered`);
}

// ── D1 helper ──────────────────────────────────────────────────────────────

async function d1(sql: string, params: unknown[]): Promise<void> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DB_ID}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sql, params }),
    },
  );
  const json = (await res.json()) as { success: boolean; errors?: unknown };
  if (!res.ok || !json.success) {
    console.error(`D1 query failed: ${JSON.stringify(json.errors ?? json)}`);
    console.error(sql.slice(0, 300));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
