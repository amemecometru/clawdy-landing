/**
 * professionals.ts API contract.
 *
 * The Phase 3 refactor moves professional sites off `professional_sites` and
 * onto `page_builds` + `domains` + `email_identities` + `page_sections`, but
 * the HTTP responses must not change. This test drives the full surface with
 * deterministic ids and timestamps and snapshots every response body, so any
 * change in shape or value fails loudly.
 *
 * One value is intentionally unified, not preserved: `professional_email`.
 * It used to be stored twice (on the professional and on the site) and could
 * disagree. It now has a single owner-scoped home in `email_identities`, so
 * the professional and its site always report the same address. Every other
 * field is byte-identical to the pre-refactor snapshot.
 */

import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import professionals from "../worker/api/professionals";
import { SCHEMA_SQL, splitStatements } from "../worker/db/schema";

// ── D1-shaped adapter over node:sqlite ───────────────────────────────────────

class MemD1 {
  readonly db = new DatabaseSync(":memory:");
  constructor() {
    for (const stmt of splitStatements(SCHEMA_SQL)) this.db.exec(stmt);
  }
  prepare(sql: string) {
    const db = this.db;
    let params: unknown[] = [];
    const statement = {
      bind(...values: unknown[]) {
        params = values;
        return statement;
      },
      async run() {
        db.prepare(sql).run(...(params as never[]));
        return { success: true };
      },
      async first<T>() {
        return (db.prepare(sql).get(...(params as never[])) as T) ?? null;
      },
      async all<T>() {
        return { results: db.prepare(sql).all(...(params as never[])) as T[] };
      },
    };
    return statement;
  }
  async batch(statements: { run: () => Promise<unknown> }[]) {
    for (const s of statements) await s.run();
    return [];
  }
}

class MemKV {
  map = new Map<string, string>();
  async get(key: string) {
    return this.map.get(key) ?? null;
  }
  async put(key: string, value: string) {
    this.map.set(key, value);
  }
  async delete(key: string) {
    this.map.delete(key);
  }
}

const SESSION_COOKIE = "clawdyclaw.session=owner";

let db: MemD1;
let env: { DB: D1Database; SESSIONS: KVNamespace };

beforeEach(() => {
  db = new MemD1();
  const kv = new MemKV();
  kv.map.set(
    "session:owner",
    JSON.stringify({ sub: "owner-1", email: "owner@example.com", name: "Owner One" }),
  );
  env = { DB: db as unknown as D1Database, SESSIONS: kv as unknown as KVNamespace };
});

// Deterministic ids and clock, so two runs of the same inputs are identical.
let uuidCounter = 0;
const realRandomUUID = crypto.randomUUID.bind(crypto);
const realNow = Date.now;

beforeAll(() => {
  Date.now = () => 1_700_000_000_000;
  crypto.randomUUID = () => {
    uuidCounter += 1;
    // The counter leads: makeId() keeps only the first 20 chars after stripping
    // dashes, so a suffix-varying uuid would collide on every id.
    return `${String(uuidCounter).padStart(8, "0")}-0000-4000-8000-000000000000`;
  };
});

afterAll(() => {
  Date.now = realNow;
  crypto.randomUUID = realRandomUUID;
});

async function call(method: string, path: string, body?: unknown) {
  const res = await professionals.fetch(
    new Request(`https://clawdyclaw.com${path}`, {
      method,
      headers: { "content-type": "application/json", cookie: SESSION_COOKIE },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env as never,
  );
  const text = await res.text();
  return { method, path, status: res.status, body: text ? JSON.parse(text) : null };
}

describe("professionals.ts response contract", () => {
  it("is byte-identical across the full workflow", async () => {
    const trace: unknown[] = [];
    const step = async (method: string, path: string, body?: unknown) => {
      const result = await call(method, path, body);
      trace.push(result);
      return result;
    };

    const created = await step("POST", "/", {
      first_name: "Jane",
      last_name: "Doe",
      email: "jane@example.com",
      current_role: "Data Analyst",
      target_role: "Analytics Engineer",
      years_experience: 6,
      source: "referral",
      budget_range: "500_plus",
      domain_preference: "jane-doe",
      domain_tld: ".dev",
      professional_email: "jane@janedoe.dev",
    });
    const profId = (created.body as { professional: { id: string } }).professional.id;

    await step("GET", "/");
    await step("GET", `/${profId}`);

    const site = await step("POST", `/${profId}/sites`, {
      domain_name: "janedoe.dev",
      domain_tld: ".dev",
    });
    const siteId = (site.body as { site: { id: string } }).site.id;

    await step("GET", `/${profId}/sites`);
    await step("GET", `/${profId}/sites/${siteId}`);

    await step("PUT", `/${profId}/sites/${siteId}/sections`, {
      sections: [
        { section_type: "hero", tier_minimum: "basic", content: { headline: "Hi" } },
        { section_type: "about", tier_minimum: "professional", content: "About me" },
      ],
    });

    await step("POST", `/${profId}/sites/${siteId}/submit_for_approval`);
    await step("POST", `/${profId}/sites/${siteId}/approve`, { note: "looks good" });

    await step("POST", `/${profId}/sites/${siteId}/check_domain`, {});
    await step("POST", `/${profId}/sites/${siteId}/reserve_domain`, {});
    await step("POST", `/${profId}/sites/${siteId}/configure_email`, {
      professional_email: "hello@janedoe.dev",
    });

    await step("PATCH", `/${profId}`, { tier: "sophisticated", notes: "vip" });
    await step("POST", `/${profId}/qualify`);
    await step("GET", `/${profId}`);

    expect(normalizeIds(trace)).toMatchSnapshot();
  });
});

/**
 * Replace generated ids with stable tokens in first-seen order. Ids are opaque
 * handles, not contract: a refactor that consumes one more uuid must not fail
 * the test, but moving a value between fields must.
 */
function normalizeIds(trace: unknown[]): unknown {
  const idMap = new Map<string, string>();
  let seq = 0;
  const json = JSON.stringify(trace).replace(
    /\b(prof|site|sec|domain|email|chk|rcpt)_[a-z0-9]{20}\b/g,
    (match) => {
      if (!idMap.has(match)) idMap.set(match, `${match.split("_")[0]}_id${++seq}`);
      return idMap.get(match)!;
    },
  );
  return JSON.parse(json);
}
