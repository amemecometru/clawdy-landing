import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import skills from "../worker/api/skills";
import { parseSkill } from "../worker/skills-library/parse";

// ── D1-shaped adapter over node:sqlite ───────────────────────────────────────

class MemD1 {
  readonly db = new DatabaseSync(":memory:");
  constructor() {
    this.db.exec(`
      CREATE TABLE skill_teams (id TEXT PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE skills (
        slug TEXT PRIMARY KEY, name TEXT NOT NULL, team TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '', when_to_use TEXT NOT NULL DEFAULT '[]',
        install TEXT, source_url TEXT, license TEXT NOT NULL DEFAULT 'unknown',
        body_publishable INTEGER NOT NULL DEFAULT 0, required_keys TEXT NOT NULL DEFAULT '[]',
        file TEXT NOT NULL, body_bytes INTEGER NOT NULL DEFAULT 0,
        body_r2_key TEXT, ingested_at INTEGER NOT NULL, body TEXT
      );
      CREATE INDEX idx_skills_team ON skills (team);
      INSERT INTO skill_teams (id, name) VALUES ('anthropic', 'Anthropic'), ('other', 'Other');
    `);
    const seed: [string, string, string, string, number][] = [
      ["anthropic/pptx", "pptx", "anthropic", "Build slide decks.", 0],
      ["anthropic/docx", "docx", "anthropic", "Edit Word documents.", 1],
      ["other/workers", "workers", "other", "Worker patterns.", 1],
    ];
    for (const [slug, name, team, description, publishable] of seed) {
      this.db
        .prepare(
          `INSERT INTO skills (slug, name, team, description, when_to_use, license,
             body_publishable, required_keys, file, body_r2_key, ingested_at)
           VALUES (?, ?, ?, ?, '["a bullet"]', ?, ?, '["SOME_KEY"]', ?, ?, 0)`,
        )
        .run(
          slug, name, team, description, publishable ? "MIT" : "unknown",
          publishable, `worker/agents/skills/${team}/${name}.md`,
          publishable ? `skills/${slug}.md` : null,
        );
    }
  }
  prepare(sql: string) {
    const db = this.db;
    let p: unknown[] = [];
    const st = {
      bind(...v: unknown[]) {
        p = v;
        return st;
      },
      async run() {
        db.prepare(sql).run(...(p as never[]));
        return { success: true };
      },
      async first() {
        return db.prepare(sql).get(...(p as never[])) ?? null;
      },
      async all() {
        return { results: db.prepare(sql).all(...(p as never[])) };
      },
    };
    return st;
  }
}

function env(overrides: Record<string, unknown> = {}) {
  return { DB: new MemD1(), ...overrides } as never;
}

const get = (path: string, e = env()) =>
  skills.fetch(new Request(`http://clawdyclaw.com${path}`), e);

interface ListBody {
  teams: { id: string; name: string; count: number }[];
  skills: Record<string, unknown>[];
  count: number;
  total: number;
}

interface DetailBody {
  slug: string;
  license: string;
  body: string | null;
  bodyNote: string | null;
}

describe("GET /api/v1/skills", () => {
  it("lists every skill without bodies, from D1 alone", async () => {
    const res = await get("/");
    expect(res.status).toBe(200);
    const body = (await res.json()) as ListBody;
    expect(body.total).toBe(3);
    expect(body.count).toBe(3);
    expect(body.teams.find((t) => t.id === "anthropic")?.count).toBe(2);
    for (const skill of body.skills) expect(skill).not.toHaveProperty("body");
  });

  it("filters by team", async () => {
    const body = (await (await get("/?team=anthropic")).json()) as ListBody;
    expect(body.skills.length).toBe(2);
    for (const skill of body.skills) expect(skill.team).toBe("anthropic");
  });

  it("searches name, team and description", async () => {
    const body = (await (await get("/?q=pptx")).json()) as ListBody;
    expect(body.skills.map((s) => s.slug)).toEqual(["anthropic/pptx"]);
  });

  it("filters to openly licensed skills", async () => {
    const body = (await (await get("/?license=publishable")).json()) as ListBody;
    expect(body.skills.map((s) => s.slug).sort()).toEqual(["anthropic/docx", "other/workers"]);
  });

  it("filters to skills that need a key", async () => {
    const body = (await (await get("/?requiresKey=true")).json()) as ListBody;
    expect(body.skills.length).toBe(3);
  });
});

describe("GET /api/v1/skills/:team/:skill", () => {
  it("withholds the body when the license is not open", async () => {
    const res = await get("/anthropic/pptx");
    expect(res.status).toBe(200);
    const body = (await res.json()) as DetailBody;
    expect(body.body).toBeNull();
    expect(body.bodyNote).toContain("not republished");
  });

  it("returns bodyNote for an unknown license", async () => {
    const body = (await (await get("/anthropic/pptx")).json()) as DetailBody;
    expect(body.bodyNote).toContain('license is "unknown"');
  });

  it("404s on a skill that is not in the catalog", async () => {
    const res = await get("/nope/nothing");
    expect(res.status).toBe(404);
  });
});

describe("body path is on demand", () => {
  it("reads the body from R2 only for a publishable skill", async () => {
    const reads: string[] = [];
    const r2 = {
      async get(key: string) {
        reads.push(key);
        return { async text() { return "# docx body"; } };
      },
    };
    const body = (await (await get("/anthropic/docx", env({ ARTIFACTS: r2 }))).json()) as DetailBody;
    expect(body.body).toBe("# docx body");
    expect(reads).toEqual(["skills/anthropic/docx.md"]);
  });

  it("serves the body from D1 when R2 is not bound", async () => {
    const db = new MemD1();
    db.db.prepare("UPDATE skills SET body = ? WHERE slug = ?").run("# d1 body", "other/workers");
    const body = (await (await get("/other/workers", { DB: db } as never)).json()) as DetailBody;
    expect(body.body).toBe("# d1 body");
  });

  it("never touches R2 for the list path", async () => {
    const r2 = {
      async get() {
        throw new Error("list must not read R2");
      },
    };
    const res = await get("/", env({ ARTIFACTS: r2 }));
    expect(res.status).toBe(200);
  });
});

describe("a flat file is filed under other regardless of its body URLs", () => {
  it("does not take the team from a cited repo", () => {
    const raw = `---
name: workers
license: MIT
---
npx skills add https://github.com/cloudflare/skills --skill workers
`;
    const entry = parseSkill("worker/agents/skills/workers.md", raw);
    expect(entry.team).toBe("other");
    expect(entry.slug).toBe("other/workers");
    expect(entry.sourceUrl).toBe("https://github.com/cloudflare/skills");
  });
});
