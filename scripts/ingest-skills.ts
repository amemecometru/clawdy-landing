#!/usr/bin/env node
// See scripts/README.md. Publishing requires a reviewed inventory.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { licenseIsOpen, type SkillEntry } from "../worker/skills-library/parse.ts";
import { teamDisplay } from "../shared/skill-labels.ts";
import { compare, discover, hash as sha256, type Inventory } from "./skill-inventory.ts";

const ROOT = process.cwd();
const SKILLS_ROOT = resolve(ROOT, process.env.SKILLS_ROOT ?? "worker/agents/skills");
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN ?? "";
const DB_ID = process.env.D1_DATABASE_ID ?? "8cabecfe-12ee-4af5-8227-24ea2b37619f";
const BUCKET = process.env.R2_BUCKET ?? "clawdyclaw-storage";
const TRUSTED = new Set(
  (process.env.TRUST_SLUGS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

const DRY_RUN = process.argv.includes("--dry-run");
const UPLOAD = process.argv.includes("--upload");
const SQL_OUT = (() => {
  const arg = process.argv.find((a) => a.startsWith("--sql-out"));
  if (!arg) return "";
  const [, value] = arg.split("=");
  return value ?? process.argv[process.argv.indexOf(arg) + 1] ?? "";
})();

/** D1 caps bound parameters at 100 per statement. */
const MAX_PARAMS = 100;

const COLUMNS = [
  "slug", "name", "team", "description", "when_to_use", "install", "source_url",
  "license", "body_publishable", "required_keys", "file", "body_bytes",
  "body_r2_key", "body_sha256", "trusted", "ingested_at", "body",
] as const;

const inventoryFile = resolve(ROOT, "scripts/skills-inventory.json");
const RECORD = process.argv.includes("--record");
const CHECK = process.argv.includes("--check");

// Preserve existing reviews and storage only for unchanged, equally licensed bodies.
// All new or edited bodies start private and untrusted unless explicitly reviewed.
const UPSERT = "INSERT INTO skills (" + COLUMNS.join(", ") + ") VALUES ";
const same = "skills.body_sha256 = excluded.body_sha256 AND skills.license = excluded.license";
const update = " ON CONFLICT(slug) DO UPDATE SET " + COLUMNS.filter(c => c !== "slug").map(c=>{
  if (["body","body_r2_key","body_publishable","trusted"].includes(c)) {
    const requested = c === "trusted" ? "excluded.trusted" : "excluded.body_publishable";
    return c+"=CASE WHEN "+same+" AND "+requested+"=0 THEN skills."+c+" ELSE excluded."+c+" END";
  }
  if (c === "source_url" || c === "install") {
    return c+"=CASE WHEN "+same+" THEN COALESCE(excluded."+c+", skills."+c+") ELSE excluded."+c+" END";
  }
  return c+"=excluded."+c;
}).join(", ");

async function main(): Promise<void> {
  if ([DRY_RUN, UPLOAD, Boolean(SQL_OUT), RECORD, CHECK].filter(Boolean).length !== 1)
    throw new Error("Choose one of --dry-run, --check, --record, --sql-out=<file>, --upload");
  if (UPLOAD && (!ACCOUNT_ID || !API_TOKEN)) throw new Error("Cloudflare credentials required");
  const retired = JSON.parse(await readFile("scripts/skills-retired.json","utf8"));
  const {skills,inventory,excluded}=await discover(SKILLS_ROOT,retired);
  const previous: Inventory = JSON.parse(await readFile(inventoryFile,"utf8"));
  const changes=compare(previous,inventory);
  for (const [label, ids] of Object.entries(changes)) {
    console.log(label, ids.length);
    for (const id of ids) console.log("  "+id);
  }
  console.log("Excluded supporting or retired files:",excluded);
  const missing=changes.removed.filter(id=>!retired[id]);
  if (missing.length && !DRY_RUN) throw new Error("Restore missing files or record retirements: "+missing.join(", "));
  if (RECORD) {
    await writeFile(inventoryFile,JSON.stringify(inventory,null,2)+"\n");
    console.log("Recorded "+skills.length+" skills locally. Review the inventory diff.");
    return;
  }
  if (!DRY_RUN && Object.values(changes).some(ids=>ids.length))
    throw new Error("Inventory differs. Review npm run skills:plan before skills:record.");
  console.log("Retirements on publish:",Object.keys(retired));
  if (CHECK) {console.log("Verified "+skills.length+" skills."); return;}
  const approved = new Set((process.env.PUBLISH_SLUGS ?? "").split(",").map(x=>x.trim()).filter(Boolean));
  for (const id of [...approved,...TRUSTED]) {
    const skill=skills.find(s=>s.slug===id);
    if (!skill || !approved.has(id) || !licenseIsOpen(skill.license))
      throw new Error("Require explicit publication approval and a permitted license for "+id);
    skill.bodyPublishable=true;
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
  console.log(`\n  new publication approvals : ${publishable.length}`);
  console.log(`  no new approval      : ${skills.length - publishable.length}`);
  console.log(`  new trust approvals            : ${trusted.length}${TRUSTED.size ? "" : " (set TRUST_SLUGS to promote)"}`);
  console.log(`  total body bytes   : ${(totalBytes / 1024).toFixed(1)} KiB`);
  console.log(`  input size: ${(totalBytes / 1024).toFixed(1)} KiB\n`);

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

  // ── Upload bodies to R2 (only on the API path) ─────────────────────────
  if (UPLOAD) {
    let uploaded = 0;
    for (const s of publishable) {
      const key = `skills/${s.slug}/${sha256(s.body)}.md`;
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
  }

  // ── Metadata rows ────────────────────────────────────────────────────────
  const rowValues = (s: SkillEntry): unknown[] => [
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
    UPLOAD && s.bodyPublishable ? `skills/${s.slug}/${sha256(s.body)}.md` : null,
    sha256(s.body),
    TRUSTED.has(s.slug.toLowerCase()) ? 1 : 0,
    Date.now(),
    // The D1 body fallback: same license gate as R2.
    s.bodyPublishable ? s.body : null,
  ];

  // ── Write SQL for `wrangler d1 execute --file` ───────────────────────────
  if (SQL_OUT) {
    const lines: string[] = [];
    for (const s of skills) {
      lines.push(
        `${UPSERT}(${rowValues(s).map(sqlLiteral).join(", ")})${update};`,
      );
    }
    for (const team of byTeam.keys()) {
      lines.push(
        `INSERT INTO skill_teams (id, name) VALUES (${sqlLiteral(team)}, ${sqlLiteral(teamDisplay(team))}) ON CONFLICT(id) DO UPDATE SET name=excluded.name;`,
      );
    }
    for (const slug of Object.keys(retired)) lines.push("DELETE FROM skills WHERE slug="+sqlLiteral(slug)+";");
    await writeFile(SQL_OUT, lines.join("\n") + "\n", "utf8");
    console.log(`SQL: ${skills.length} skill rows written to ${SQL_OUT}`);
    return;
  }

  // ── Write metadata to D1 over the API ────────────────────────────────────
  const rows = skills.map(rowValues);
  const perStatement = Math.max(1, Math.floor(MAX_PARAMS / COLUMNS.length));
  let written = 0;
  for (let i = 0; i < rows.length; i += perStatement) {
    const chunk = rows.slice(i, i + perStatement);
    const placeholders = chunk
      .map(() => `(${COLUMNS.map(() => "?").join(", ")})`)
      .join(", ");
    const sql = `${UPSERT}${placeholders}${update}`;
    await d1(sql, chunk.flat());
    written += chunk.length;
  }
  console.log(`D1: ${written} skill rows written`);

  // ── Teams ────────────────────────────────────────────────────────────────
  for (const team of byTeam.keys()) {
    await d1(
      `INSERT INTO skill_teams (id, name) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET name=excluded.name`,
      [team, teamDisplay(team)],
    );
  }
  for (const slug of Object.keys(retired)) await d1("DELETE FROM skills WHERE slug=?", [slug]);
}

/** SQLite string literal for the SQL-out path. */
function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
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
