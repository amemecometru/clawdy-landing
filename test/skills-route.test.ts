import { describe, expect, it } from "vitest";
import { matchesQuery, resolveSkillsRoute, teamRepo } from "../src/lib/skills-route";
import type { SkillSummary } from "../src/lib/api";

describe("resolveSkillsRoute", () => {
  it("maps the library root to the home view", () => {
    expect(resolveSkillsRoute("/studio/skills")).toEqual({ view: "home" });
    expect(resolveSkillsRoute("/studio/skills/")).toEqual({ view: "home" });
  });

  it("maps one segment to a team page", () => {
    expect(resolveSkillsRoute("/studio/skills/anthropic")).toEqual({ view: "team", team: "anthropic" });
  });

  it("maps two segments to a skill page", () => {
    expect(resolveSkillsRoute("/studio/skills/anthropic/pptx")).toEqual({
      view: "skill",
      team: "anthropic",
      skill: "pptx",
    });
  });

  it("decodes URL-encoded segments", () => {
    expect(resolveSkillsRoute("/studio/skills/anthropic/web%2Dapp")).toEqual({
      view: "skill",
      team: "anthropic",
      skill: "web-app",
    });
  });

  it("ignores trailing slashes and query-independent paths", () => {
    expect(resolveSkillsRoute("/studio/skills/cloudflare/web-perf/")).toEqual({
      view: "skill",
      team: "cloudflare",
      skill: "web-perf",
    });
  });
});

describe("matchesQuery", () => {
  const skill: SkillSummary = {
    slug: "cloudflare/web-perf",
    name: "web-perf",
    team: "cloudflare",
    description: "Analyzes web performance using Chrome DevTools MCP.",
    whenToUse: ["audit page load performance"],
    install: null,
    sourceUrl: null,
    license: "unknown",
    bodyPublishable: false,
    requiredKeys: [],
    file: "worker/agents/skills/web-perf.md",
  };

  it("matches everything on an empty query", () => {
    expect(matchesQuery(skill, "  ")).toBe(true);
  });

  it("matches name, team, description and when-to-use", () => {
    expect(matchesQuery(skill, "WEB-PERF")).toBe(true);
    expect(matchesQuery(skill, "cloudflare")).toBe(true);
    expect(matchesQuery(skill, "devtools")).toBe(true);
    expect(matchesQuery(skill, "audit")).toBe(true);
    expect(matchesQuery(skill, "zzz-nothing")).toBe(false);
  });
});

describe("teamRepo", () => {
  const base: SkillSummary = {
    slug: "cloudflare/a",
    name: "a",
    team: "cloudflare",
    description: "",
    whenToUse: [],
    install: null,
    sourceUrl: null,
    license: "unknown",
    bodyPublishable: false,
    requiredKeys: [],
    file: "worker/agents/skills/cloudflare/a.md",
  };

  it("returns the repo a team cites most often", () => {
    const skills: SkillSummary[] = [
      { ...base, slug: "cloudflare/a", sourceUrl: "https://github.com/cloudflare/skills/tree/main/a" },
      { ...base, slug: "cloudflare/b", sourceUrl: "https://github.com/cloudflare/skills/tree/main/b" },
      { ...base, slug: "cloudflare/c", sourceUrl: "https://github.com/other/repo" },
      { ...base, slug: "anthropic/d", team: "anthropic", sourceUrl: "https://github.com/anthropics/skills" },
    ];
    expect(teamRepo(skills, "cloudflare")).toBe("https://github.com/cloudflare/skills");
    expect(teamRepo(skills, "anthropic")).toBe("https://github.com/anthropics/skills");
  });

  it("returns null when a team has no source links", () => {
    expect(teamRepo([base], "cloudflare")).toBeNull();
    expect(teamRepo([], "cloudflare")).toBeNull();
  });
});
