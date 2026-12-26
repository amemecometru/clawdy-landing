import { skillDisplay, teamDisplay } from "../../shared/skill-labels";
/**
 * Skills routing and matching, kept free of React so it is testable.
 */

import type { SkillSummary } from "./api";

export const SKILLS_BASE = "/studio/skills";

export type SkillsRoute =
  | { view: "home" }
  | { view: "team"; team: string }
  | { view: "skill"; team: string; skill: string };

/** Map a pathname to a library view. */
export function resolveSkillsRoute(pathname: string): SkillsRoute {
  const rest = pathname.startsWith(SKILLS_BASE) ? pathname.slice(SKILLS_BASE.length) : pathname;
  const parts = rest
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
  if (parts.length === 0) return { view: "home" };
  if (parts.length === 1) return { view: "team", team: parts[0] };
  return { view: "skill", team: parts[0], skill: parts[1] };
}

/** Case-insensitive client-side match over the fields a visitor can see. */
export function matchesQuery(skill: SkillSummary, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [skill.name, skillDisplay(skill.name), skill.team, teamDisplay(skill.team), skill.description, ...skill.whenToUse]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

/**
 * The GitHub repo a team's skills cite most often, for the team header.
 * One skill can mention several repos; the majority wins, ties keep the
 * first one seen.
 */
export function teamRepo(skills: SkillSummary[], team: string): string | null {
  const counts = new Map<string, number>();
  for (const skill of skills) {
    if (skill.team !== team || !skill.sourceUrl) continue;
    const match = skill.sourceUrl.match(/^https:\/\/github\.com\/[^/]+\/[^/#?]+/);
    if (!match) continue;
    counts.set(match[0], (counts.get(match[0]) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [repo, count] of counts) {
    if (count > bestCount) {
      best = repo;
      bestCount = count;
    }
  }
  return best;
}
