import { describe, expect, it } from "vitest";
import { normalizeTeam, teamDisplay, teamFromOrg, teamFromSection } from "../worker/skills-library/team-aliases";

describe("normalizeTeam", () => {
  it("lowercases and slugifies", () => {
    expect(normalizeTeam("Auth0")).toBe("auth0");
    expect(normalizeTeam("MiniMax-AI")).toBe("minimax-ai");
    expect(normalizeTeam("  Trail of Bits ")).toBe("trail-of-bits");
  });

  it("strips diacritics", () => {
    expect(normalizeTeam("Paweł Huryn")).toBe("pawel-huryn");
    expect(normalizeTeam("Øresund")).toBe("oresund");
  });
});

describe("teamFromSection", () => {
  // Every section heading in the manifest resolves to a team id.
  const sections: [string, string][] = [
    ["Official Claude Skills", "anthropic"],
    ["Skills by VoltAgent", "voltagent"],
    ["Skills by Angular", "angular"],
    ["Skills by Composio Team", "composio"],
    ["Skills by Supabase Team", "supabase"],
    ["Skills by Google Gemini", "google-gemini"],
    ["Skills by Stripe Team", "stripe"],
    ["Skills by Courier", "courier"],
    ["Skills by CallStack", "callstack"],
    ["Skills by Better Auth Team", "better-auth"],
    ["Skills by Tinybird Team", "tinybird"],
    ["Skills by HashiCorp Team for Terraform", "hashicorp"],
    ["Skills by Sanity Team", "sanity"],
    ["Skills by Firecrawl Team", "firecrawl"],
    ["Skills by Neon", "neon"],
    ["Skills by ClickHouse", "clickhouse"],
    ["Skills by Remotion", "remotion"],
    ["Skills by Replicate", "replicate"],
    ["Skills by Typefully", "typefully"],
    ["Skills by Vercel Engineering Team", "vercel"],
    ["Skills by Cloudflare Team", "cloudflare"],
    ["Skills by Netlify Team", "netlify"],
  ];
  it.each(sections)("%s → %s", (heading, team) => {
    expect(teamFromSection(heading)).toBe(team);
  });

  it("handles the compound Google Chrome / Addy Osmani heading", () => {
    expect(teamFromSection("Skills by - Google Chrome team - Addy Osmani (Web Quality)")).toBe("addyosmani");
  });

  it("handles a diacritic heading", () => {
    expect(teamFromSection("Skills by Paweł Huryn")).toBe("phuryn");
  });

  it("returns null for a heading with no known team", () => {
    expect(teamFromSection("Sponsors ❤️")).toBeNull();
  });
});

describe("teamFromOrg", () => {
  // The URL org does not always match the canonical id.
  const orgs: [string, string][] = [
    ["anthropics", "anthropic"],
    ["MiniMax-AI", "minimax-ai"],
    ["callstackincubator", "callstack"],
    ["WordPress", "wordpress"],
    ["google-labs-code", "google-labs"],
    ["google-gemini", "google-gemini"],
    ["googleworkspace", "google-workspace"],
    ["makenotion", "notion"],
    ["phuryn", "phuryn"],
  ];
  it.each(orgs)("%s → %s", (org, team) => {
    expect(teamFromOrg(org)).toBe(team);
  });

  it("passes an unknown org through normalized", () => {
    expect(teamFromOrg("Some-New-Org")).toBe("some-new-org");
  });
});

describe("teamDisplay", () => {
  it("uses the registry name, falling back to a capitalized id", () => {
    expect(teamDisplay("anthropic")).toBe("Anthropic");
    expect(teamDisplay("brand-new-team")).toBe("Brand-new-team");
  });
});
