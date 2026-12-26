import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseSkill, type SkillEntry } from "../worker/skills-library/parse.ts";
import { TEAM_DISPLAY } from "../shared/skill-labels.ts";

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export type Inventory = Record<string, { file: string; sha256: string }>;

export async function discover(root: string, retired: Record<string, string>) {
  const skills: SkillEntry[] = [];
  const inventory: Inventory = {};
  const excluded: string[] = [];
  for (const [slug, reason] of Object.entries(retired)) {
    if (!/^[a-z0-9._-]+\/[a-z0-9._-]+$/.test(slug) || !reason.trim()) {
      throw new Error("Invalid retirement entry: " + slug);
    }
  }
  async function walk(dir: string, prefix = "") {
    const entries = await readdir(dir, {withFileTypes:true});
    for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name,"en"))) {
      const path = join(dir,entry.name);
      const rel = prefix + entry.name;
      if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        await walk(path,rel+"/");
        continue;
      }
      if (!entry.isFile() || !/\.md$/i.test(rel)) continue;
      if (/^(?:[^/]+\/)?(?:README|CHANGELOG|LICENSE)\.md$/i.test(rel) ||
          rel.includes("/references/") || rel.includes("/assets/") ||
          rel === "firecrawl/firecrawl-workflow-authoring.md") {
        excluded.push(rel);
        continue;
      }
      if (!/^(?:[^/]+\/)?[^/]+\.md$/.test(rel) && !/^[^/]+\/[^/]+\/SKILL\.md$/.test(rel)) {
        throw new Error("Unsupported skill path: " + rel);
      }
      const raw = await readFile(path,"utf8");
      const file = "worker/agents/skills/"+rel;
      let skill: SkillEntry;
      try { skill = parseSkill(file,raw); }
      catch (err) { throw new Error(file + ": " + String(err)); }
      const {slug,team}=skill;
      if (!Object.hasOwn(TEAM_DISPLAY,team) || (prefix && rel.split("/")[0] !== team)) {
        throw new Error(file + ": use a canonical publisher directory and register it in shared/skill-labels.ts");
      }
      if (Object.hasOwn(retired,slug)) {
        excluded.push(rel+" (retired)");
        continue;
      }
      if (!skill.body || !skill.description || slug !== slug.toLowerCase()) {
        throw new Error(file + ": require a lowercase ID, description and body");
      }
      if (inventory[slug]) throw new Error("Duplicate slug "+slug+": "+inventory[slug].file+" and "+file);
      inventory[slug]={file:rel,sha256:hash(raw)};
      skills.push(skill);
    }
  }
  await walk(root);
  if (!skills.length) throw new Error("No active skills found");
  return {skills,inventory,excluded};
}

export function compare(previous: Inventory, current: Inventory) {
  const added = Object.keys(current).filter(k=>!previous[k]);
  const changed = Object.keys(current).filter(k=>previous[k] &&
    (previous[k].sha256!==current[k].sha256 || previous[k].file!==current[k].file));
  const removed = Object.keys(previous).filter(k=>!current[k]);
  return {added, changed, removed};
}
