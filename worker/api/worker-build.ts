/**
 * Build consumer for tenant Workers.
 *
 * Runs on the `clawdyclaw-builds` queue — deliberately separate from
 * `clawdyclaw-tasks` so a poison build cannot starve Discord slash commands
 * of consumer concurrency, and so builds get their own DLQ.
 *
 * Wire it in worker/index.ts:
 *
 *   async queue(batch, env, ctx) {
 *     if (batch.queue === "clawdyclaw-builds") {
 *       return consumeBuildQueue(env as unknown as BuildEnv, batch);
 *     }
 *     return consumeTaskQueue(env as unknown as QueueEnv, batch);
 *   }
 *
 * Each message is acked or retried individually. One bad build never
 * redelivers the rest of the batch.
 */

import { createWorker } from "@cloudflare/worker-bundler";

/** Pinned by us, never by the tenant. Changing this changes runtime semantics. */
export const USER_COMPAT_DATE = "2026-10-13";

/** CPU ceiling for tenant code. They spend our budget, so cap it hard. */
export const USER_CPU_MS = 50;

/** Wall-clock ceiling for the smoke test. */
const PROBE_TIMEOUT_MS = 5_000;

/** Attempts before a version is marked failed. Matches max_retries: 2. */
const MAX_ATTEMPTS = 3;

export interface BuildJob {
  tenantId: string;
  versionId: string;
  version: number;
}

export interface BuildEnv {
  DB: D1Database;
  ARTIFACTS: R2Bucket;
  LOADER: WorkerLoader;
}

export async function consumeBuildQueue(
  env: BuildEnv,
  batch: MessageBatch<BuildJob>,
): Promise<void> {
  for (const message of batch.messages) {
    const { tenantId, versionId, version } = message.body;

    try {
      await setStatus(env, versionId, "building");

      // ── 1. Load the source the deploy endpoint stored ──────────────────────
      const source = await env.ARTIFACTS.get(`source/${tenantId}/${version}.js`);
      if (!source) throw new Error(`source missing for ${tenantId}:${version}`);
      const code = await source.text();

      // ── 2. Bundle ──────────────────────────────────────────────────────────
      // createWorker handles TypeScript compilation, npm resolution, bundling.
      const { mainModule, modules, warnings } = await createWorker({
        files: { "src/index.ts": code },
        bundle: true,
        minify: false,
      });

      if (!mainModule || !modules || Object.keys(modules).length === 0) {
        throw new Error("bundler produced no modules");
      }

      // ── 3. Smoke test BEFORE it can go live ────────────────────────────────
      // Without this, the first thing to exercise tenant code is a real request.
      const probe = env.LOADER.load({
        compatibilityDate: USER_COMPAT_DATE,
        mainModule,
        modules,
        globalOutbound: null,
        limits: { cpuMs: USER_CPU_MS },
      });

      const res = await withTimeout(
        probe.getEntrypoint().fetch(new Request("https://probe.invalid/")),
        PROBE_TIMEOUT_MS,
      );

      if (!res || typeof res.status !== "number") {
        throw new Error("smoke test did not return a Response");
      }

      // ── 4. Store the artifact ──────────────────────────────────────────────
      // JSON is safe here because v1 is JavaScript-only. If you later accept
      // Wasm modules (ArrayBuffer values), store those as separate R2 objects.
      await env.ARTIFACTS.put(
        `artifact/${tenantId}/${version}.json`,
        JSON.stringify({ mainModule, modules }),
        { httpMetadata: { contentType: "application/json" } },
      );

      // ── 5. Flip the live pointer atomically ────────────────────────────────
      await env.DB.batch([
        env.DB.prepare(
          `UPDATE worker_versions SET status = 'superseded'
            WHERE tenant_id = ? AND status = 'live'`,
        ).bind(tenantId),
        env.DB.prepare(
          `UPDATE worker_versions
              SET status = 'live', warnings = ?, error = NULL, updated_at = ?
            WHERE id = ?`,
        ).bind(JSON.stringify(warnings ?? []), Date.now(), versionId),
      ]);

      message.ack();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error(`[build] ${tenantId}:${version} failed (attempt ${message.attempts})`, reason);

      // On the final attempt, record the failure so the UI can show it.
      if (message.attempts >= MAX_ATTEMPTS) {
        await setStatus(env, versionId, "failed", reason);
        message.ack(); // stop retrying; the DLQ copy is for us, not the user
      } else {
        await setStatus(env, versionId, "queued", reason);
        message.retry({ delaySeconds: 30 });
      }
    }
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function setStatus(
  env: BuildEnv,
  versionId: string,
  status: "queued" | "building" | "failed",
  error?: string,
): Promise<void> {
  await env.DB.prepare(
    `UPDATE worker_versions SET status = ?, error = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(status, error ?? null, Date.now(), versionId)
    .run();
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
