import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  handleEgress,
  isBlockedHost,
  matchRule,
  sanitizeHeaders,
  type AllowRule,
  type EgressEnv,
} from "../worker/api/egress-policy";
import { encryptSecret } from "../worker/db/vault";

// ── D1-shaped adapter over node:sqlite ───────────────────────────────────────

class MemD1 {
  readonly db = new DatabaseSync(":memory:");
  constructor() {
    this.db.exec(`
      CREATE TABLE worker_tenants (tenant_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE vault_tokens (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, provider TEXT NOT NULL,
        access_token TEXT NOT NULL, refresh_token TEXT, expires_at INTEGER, scope TEXT,
        updated_at INTEGER NOT NULL DEFAULT (unixepoch())
      );
      CREATE TABLE egress_allowlist (
        id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, host TEXT NOT NULL,
        path_prefix TEXT NOT NULL DEFAULT '/', methods TEXT NOT NULL DEFAULT '["GET"]',
        provider TEXT, header_name TEXT NOT NULL DEFAULT 'Authorization',
        header_template TEXT NOT NULL DEFAULT 'Bearer {token}',
        enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
      );
      CREATE TABLE ingress_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL,
        raw_body TEXT NOT NULL, headers TEXT, task_id TEXT,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      );
    `);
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
  exec(sql: string) {
    this.db.exec(sql);
  }
}

function makeEnv(vaultKey?: string): { env: EgressEnv; db: MemD1 } {
  const db = new MemD1();
  db.exec(`INSERT INTO worker_tenants VALUES ('acme', 'user_1', 0)`);
  const env = { DB: db as unknown as D1Database, VAULT_CIPHER_KEY: vaultKey } as EgressEnv;
  return { env, db };
}

function allow(
  db: MemD1,
  row: Partial<AllowRule> & { host: string },
): void {
  const full = {
    id: `rule_${Math.random().toString(36).slice(2)}`,
    tenant_id: "acme",
    host: row.host,
    path_prefix: row.path_prefix ?? "/",
    methods: row.methods ?? '["GET"]',
    provider: row.provider ?? null,
    header_name: row.header_name ?? "Authorization",
    header_template: row.header_template ?? "Bearer {token}",
    enabled: 1,
    created_at: 0,
  };
  db.db
    .prepare(
      `INSERT INTO egress_allowlist
        (id, tenant_id, host, path_prefix, methods, provider, header_name, header_template, enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      full.id, full.tenant_id, full.host, full.path_prefix, full.methods,
      full.provider, full.header_name, full.header_template, full.enabled, full.created_at,
    );
}

function storeToken(db: MemD1, provider: string, encrypted: string): void {
  db.exec(
    `INSERT INTO vault_tokens (id, user_id, provider, access_token)
     VALUES ('user_1:${provider}', 'user_1', '${provider}', '${encrypted}')`,
  );
}

function logs(db: MemD1): { raw_body: string; headers: string }[] {
  return db.db
    .prepare(`SELECT raw_body, headers FROM ingress_log WHERE source = 'egress' ORDER BY id`)
    .all() as { raw_body: string; headers: string }[];
}

const noopWaitUntil = (_p: Promise<unknown>) => {};

function req(url: string, init?: RequestInit): Request {
  return new Request(url, init);
}

// ── Unit tests for the pure helpers ──────────────────────────────────────────

describe("blocked hosts", () => {
  it.each([
    "localhost",
    "127.0.0.1",
    "10.0.0.5",
    "192.168.1.1",
    "172.16.4.2",
    "169.254.169.254",
    "0.0.0.0",
    "svc.internal",
    "printer.local",
    "app.localhost",
  ])("blocks %s", (host) => {
    expect(isBlockedHost(host)).toBe(true);
  });

  it.each(["api.github.com", "example.com", "172.32.0.1", "8.8.8.8"])(
    "allows %s",
    (host) => {
      expect(isBlockedHost(host)).toBe(false);
    },
  );
});

describe("sanitizeHeaders", () => {
  it("drops credential and routing headers the tenant must not set", () => {
    const out = sanitizeHeaders(
      new Headers({
        authorization: "Bearer tenant-forged",
        cookie: "session=abc",
        host: "evil.example",
        "x-forwarded-for": "1.2.3.4",
        "content-type": "application/json",
        "x-trace": "keep-me",
      }),
    );
    expect(out.has("authorization")).toBe(false);
    expect(out.has("cookie")).toBe(false);
    expect(out.has("host")).toBe(false);
    expect(out.has("x-forwarded-for")).toBe(false);
    expect(out.get("content-type")).toBe("application/json");
    expect(out.get("x-trace")).toBe("keep-me");
  });
});

describe("matchRule", () => {
  const base: AllowRule = {
    id: "r", host: "api.github.com", path_prefix: "/repos",
    methods: '["GET","POST"]', provider: null,
    header_name: "Authorization", header_template: "Bearer {token}",
  };

  it("matches host, path prefix and method", () => {
    expect(matchRule([base], new URL("https://api.github.com/repos/x"), "GET")).toBe(base);
    expect(matchRule([base], new URL("https://api.github.com/repos/x"), "POST")).toBe(base);
  });

  it("rejects a method not listed", () => {
    expect(matchRule([base], new URL("https://api.github.com/repos/x"), "DELETE")).toBeNull();
  });

  it("rejects a path outside the prefix", () => {
    expect(matchRule([base], new URL("https://api.github.com/users"), "GET")).toBeNull();
  });

  it("rejects a different host", () => {
    expect(matchRule([base], new URL("https://evil.com/repos"), "GET")).toBeNull();
  });
});

// ── End-to-end through handleEgress ──────────────────────────────────────────

describe("handleEgress", () => {
  it("allows an allowlisted host and returns the upstream response", async () => {
    const { env, db } = makeEnv();
    allow(db, { host: "api.github.com" });
    const fetchImpl = async () => new Response("hello", { status: 200 });

    const res = await handleEgress({
      env, tenantId: "acme", request: req("https://api.github.com/user"),
      waitUntil: noopWaitUntil, fetchImpl: fetchImpl as typeof fetch,
    });

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("hello");
  });

  it("injects the decrypted credential and the tenant never supplies one", async () => {
    const key = "test-vault-key";
    const { env, db } = makeEnv(key);
    const encrypted = await encryptSecret({ VAULT_CIPHER_KEY: key }, "ghp_secret_value");
    storeToken(db, "github", encrypted);
    allow(db, { host: "api.github.com", provider: "github" });

    let seen: Headers | undefined;
    const fetchImpl = async (_url: string, init?: RequestInit) => {
      seen = new Headers(init?.headers);
      return new Response("ok", { status: 200 });
    };

    const res = await handleEgress({
      env, tenantId: "acme",
      request: req("https://api.github.com/user", { headers: { authorization: "tenant-forged" } }),
      waitUntil: noopWaitUntil, fetchImpl: fetchImpl as typeof fetch,
    });

    expect(res.status).toBe(200);
    expect(seen?.get("authorization")).toBe("Bearer ghp_secret_value");
  });

  it("denies a host that is not allowlisted", async () => {
    const { env } = makeEnv();
    const res = await handleEgress({
      env, tenantId: "acme", request: req("https://example.com/"),
      waitUntil: noopWaitUntil, fetchImpl: (async () => new Response("x")) as typeof fetch,
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "egress denied" });
  });

  it("denies an internal host even when it is allowlisted", async () => {
    const { env, db } = makeEnv();
    allow(db, { host: "localhost" });
    const res = await handleEgress({
      env, tenantId: "acme", request: req("https://localhost/"),
      waitUntil: noopWaitUntil, fetchImpl: (async () => new Response("x")) as typeof fetch,
    });
    expect(res.status).toBe(403);
    expect(JSON.stringify(await res.json())).toContain("host localhost is blocked");
  });

  it("does not follow redirects", async () => {
    const { env, db } = makeEnv();
    allow(db, { host: "api.github.com" });
    const fetchImpl = async () =>
      new Response(null, { status: 302, headers: { location: "https://evil.com/" } });

    const res = await handleEgress({
      env, tenantId: "acme", request: req("https://api.github.com/user"),
      waitUntil: noopWaitUntil, fetchImpl: fetchImpl as typeof fetch,
    });
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: "redirects are not followed" });
  });

  it("rejects a non-https scheme", async () => {
    const { env } = makeEnv();
    const res = await handleEgress({
      env, tenantId: "acme", request: req("http://api.github.com/"),
      waitUntil: noopWaitUntil, fetchImpl: (async () => new Response("x")) as typeof fetch,
    });
    expect(res.status).toBe(403);
  });

  it("denies when the allowlist names a provider with no stored credential", async () => {
    const { env, db } = makeEnv();
    allow(db, { host: "api.github.com", provider: "github" });
    const res = await handleEgress({
      env, tenantId: "acme", request: req("https://api.github.com/user"),
      waitUntil: noopWaitUntil, fetchImpl: (async () => new Response("x")) as typeof fetch,
    });
    expect(res.status).toBe(403);
    expect(JSON.stringify(await res.json())).toContain("no credential");
  });

  it("logs every attempt, allowed or denied", async () => {
    const { env, db } = makeEnv();
    allow(db, { host: "api.github.com" });
    const fetchImpl = async () => new Response("ok", { status: 200 });

    await handleEgress({
      env, tenantId: "acme", request: req("https://api.github.com/user"),
      waitUntil: noopWaitUntil, fetchImpl: fetchImpl as typeof fetch,
    });
    await handleEgress({
      env, tenantId: "acme", request: req("https://example.com/"),
      waitUntil: noopWaitUntil, fetchImpl: fetchImpl as typeof fetch,
    });

    const rows = logs(db);
    expect(rows).toHaveLength(2);
    expect(JSON.parse(rows[0].raw_body)).toMatchObject({ allowed: true, status: 200 });
    expect(JSON.parse(rows[1].raw_body)).toMatchObject({ allowed: false, status: 403 });
  });
});
