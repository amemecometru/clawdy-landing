/**
 * Skills Library API — /api/v1/skills
 *
 *   GET /api/v1/skills            → catalog list (no bodies), team summary
 *   GET /api/v1/skills?q=&team=   → filtered list
 *   GET /api/v1/skills/:team/:skill → one skill; body only when the license
 *                                    allows republication
 *
 * Backed by worker/skills-library/catalog.ts: metadata comes from D1, the body
 * comes from R2 one skill at a time. The list path never touches R2.
 */

import { Hono } from "hono";
import {
  listSkills,
  listTeams,
  loadPublicSkill,
  publicSkill,
  searchSkills,
  skillsByTeam,
  type SkillEntry,
  type SkillEnv,
} from "../skills-library/catalog";

const skills = new Hono<{ Bindings: SkillEnv }>();

skills.get("/", async (c) => {
  const env = c.env;
  const q = c.req.query("q") ?? "";
  const team = c.req.query("team") ?? "";
  const license = c.req.query("license") ?? "";
  const requiresKey = c.req.query("requiresKey") ?? "";

  let entries: SkillEntry[] = q
    ? await searchSkills(env, q)
    : team
      ? await skillsByTeam(env, team)
      : await listSkills(env);
  if (team && q) entries = entries.filter((s) => s.team === team);
  if (license === "publishable") entries = entries.filter((s) => s.bodyPublishable);
  if (requiresKey === "true") entries = entries.filter((s) => s.requiredKeys.length > 0);
  if (requiresKey === "false") entries = entries.filter((s) => s.requiredKeys.length === 0);

  const teams = await listTeams(env);
  const total = teams.reduce((n, t) => n + t.count, 0);

  return c.json({
    teams,
    skills: entries.map((s) => {
      const { body: _body, ...summary } = publicSkill(s);
      return summary;
    }),
    count: entries.length,
    total,
  });
});

skills.get("/:team/:skill", async (c) => {
  const slug = `${c.req.param("team")}/${c.req.param("skill")}`;
  // The body comes from R2 only for a publishable skill; publicSkill withholds
  // it with a reason otherwise.
  const entry = await loadPublicSkill(c.env, slug);
  if (!entry) return c.json({ error: "Skill not found", slug }, 404);
  return c.json(publicSkill(entry));
});

export default skills;
