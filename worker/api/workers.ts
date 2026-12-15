/**
 * Tenant Worker API — the user-facing side of Dynamic Workers.
 *
 * Mount at: app.route("/api/v1/workers", workers)
 *
 * Contract (deliberately small):
 *   POST   /api/v1/workers/:tenantId/deploy          → queue a build
 *   GET    /api/v1/workers/:tenantId/versions        → list versions
 *   GET    /api/v1/workers/:tenantId/versions/:id    → poll one version
 *   POST   /api/v1/workers/:tenantId/rollback        → point live at an older version
 *   DELETE /api/v1/workers/:tenantId                 → remove all versions
 *
 * The deploy endpoint never bundles. It validates cheaply, stores the source,
 * and enqueues. Bundling happens in worker/api/worker-build.ts.
 */

import { Hono } from "hono";
import type { ClawdyEnv } from "../index";
import { getSessionUser } from "../lib/session";
import type { BuildJob } from "./worker-build";

/** Hard ceiling on uploaded source. Reject before touching storage. */
const MAX_CODE_BYTES = 256 * 1024;

/** Keep history bounded so a tenant cannot grow the table without limit. */
const MAX_VERSIONS_PER_TENANT = 20;

type Vars = { Bindings: ClawdyEnv; Variables: { userId: string } };

const app = new Hono<Vars>();

// ── Auth ──────────────────────────────────────────────────────────────────────
// Shared ClawdyClaw identity: the same session cookie every API route reads.
app.use("/:tenantId/*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  c.set("userId", user.sub);
  await next();
});

// ── Deploy ────────────────────────────────────────────────────────────────────

app.post("/:tenantId/deploy", async (c) => {
  const tenantId = c.req.param("tenantId");
  const userId = c.get("userId");

  // A tenant id is used in an R2 key and a Worker Loader cache id.
  // Keep it to a safe character set so neither can be escaped.
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(tenantId)) {
    return c.json({ error: "invalid tenant id" }, 400);
  }

  const body = (await c.req.json().catch(() => null)) as { code?: string } | null;
  const code = body?.code;

  if (typeof code !== "string" || code.trim().length === 0) {
    return c.json({ error: "code is required" }, 400);
  }
  if (new TextEncoder().encode(code).byteLength > MAX_CODE_BYTES) {
    return c.json({ error: `code exceeds ${MAX_CODE_BYTES} bytes` }, 413);
  }
  // Cheap sanity check only. The real validation is the build + smoke test.
  if (!/export\s+default/.test(code)) {
    return c.json({ error: "code must contain `export default`" }, 400);
  }

  // Ownership: a tenant belongs to exactly one user.
  const owner = await c.env.DB.prepare(
    `SELECT user_id FROM worker_tenants WHERE tenant_id = ?`,
  )
    .bind(tenantId)
    .first<{ user_id: string }>();

  if (owner && owner.user_id !== userId) {
    return c.json({ error: "forbidden" }, 403);
  }
  if (!owner) {
    await c.env.DB.prepare(
      `INSERT INTO worker_tenants (tenant_id, user_id, created_at) VALUES (?, ?, ?)`,
    )
      .bind(tenantId, userId, Date.now())
      .run();
  }

  // Next version number for this tenant.
  const next = await c.env.DB.prepare(
    `SELECT COALESCE(MAX(version), 0) + 1 AS v FROM worker_versions WHERE tenant_id = ?`,
  )
    .bind(tenantId)
    .first<{ v: number }>();
  const version = next?.v ?? 1;

  const versionId = crypto.randomUUID();
  const now = Date.now();

  // Source goes to R2, not D1 — keeps rows small and lets you diff later.
  await c.env.ARTIFACTS.put(`source/${tenantId}/${version}.js`, code, {
    httpMetadata: { contentType: "application/javascript" },
  });

  await c.env.DB.prepare(
    `INSERT INTO worker_versions
       (id, tenant_id, version, status, created_at, updated_at)
     VALUES (?, ?, ?, 'queued', ?, ?)`,
  )
    .bind(versionId, tenantId, version, now, now)
    .run();

  const job: BuildJob = { tenantId, versionId, version };
  await c.env.BUILD_QUEUE.send(job);

  // Trim history. Never delete a live or queued version.
  await c.env.DB.prepare(
    `DELETE FROM worker_versions
      WHERE tenant_id = ?
        AND status IN ('superseded', 'failed')
        AND version <= (
          SELECT MAX(version) - ? FROM worker_versions WHERE tenant_id = ?
        )`,
  )
    .bind(tenantId, MAX_VERSIONS_PER_TENANT, tenantId)
    .run();

  return c.json({ versionId, version, status: "queued" }, 202);
});

// ── Read ──────────────────────────────────────────────────────────────────────

app.get("/:tenantId/versions", async (c) => {
  const tenantId = c.req.param("tenantId");

  const { results } = await c.env.DB.prepare(
    `SELECT id, version, status, error, warnings, created_at, updated_at
       FROM worker_versions
      WHERE tenant_id = ?
      ORDER BY version DESC
      LIMIT ?`,
  )
    .bind(tenantId, MAX_VERSIONS_PER_TENANT)
    .all();

  return c.json({ tenantId, versions: results ?? [] });
});

app.get("/:tenantId/versions/:versionId", async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT id, version, status, error, warnings, created_at, updated_at
       FROM worker_versions
      WHERE tenant_id = ? AND id = ?`,
  )
    .bind(c.req.param("tenantId"), c.req.param("versionId"))
    .first();

  if (!row) return c.json({ error: "not found" }, 404);
  return c.json(row);
});

// ── Rollback ──────────────────────────────────────────────────────────────────

app.post("/:tenantId/rollback", async (c) => {
  const tenantId = c.req.param("tenantId");
  const body = (await c.req.json().catch(() => null)) as { version?: number } | null;

  if (typeof body?.version !== "number") {
    return c.json({ error: "version is required" }, 400);
  }

  const target = await c.env.DB.prepare(
    `SELECT id FROM worker_versions
      WHERE tenant_id = ? AND version = ? AND status IN ('superseded', 'live')`,
  )
    .bind(tenantId, body.version)
    .first<{ id: string }>();

  if (!target) return c.json({ error: "version not found or never built" }, 404);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE worker_versions SET status = 'superseded'
        WHERE tenant_id = ? AND status = 'live'`,
    ).bind(tenantId),
    c.env.DB.prepare(
      `UPDATE worker_versions SET status = 'live', updated_at = ? WHERE id = ?`,
    ).bind(Date.now(), target.id),
  ]);

  return c.json({ tenantId, liveVersion: body.version });
});

// ── Delete ────────────────────────────────────────────────────────────────────

app.delete("/:tenantId", async (c) => {
  const tenantId = c.req.param("tenantId");

  const { results } = await c.env.DB.prepare(
    `SELECT version FROM worker_versions WHERE tenant_id = ?`,
  )
    .bind(tenantId)
    .all<{ version: number }>();

  for (const row of results ?? []) {
    await c.env.ARTIFACTS.delete(`source/${tenantId}/${row.version}.js`);
    await c.env.ARTIFACTS.delete(`artifact/${tenantId}/${row.version}.json`);
  }

  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM worker_versions WHERE tenant_id = ?`).bind(tenantId),
    c.env.DB.prepare(`DELETE FROM worker_tenants WHERE tenant_id = ?`).bind(tenantId),
  ]);

  return c.json({ tenantId, deleted: true });
});

export default app;
