/**
 * Dispatch to a tenant's live Dynamic Worker.
 *
 * The cache id is `${tenantId}:${version}` — NOT the tenant id alone.
 * Worker Loader caches isolates by id, so reusing an id across a redeploy
 * keeps serving the old code from a warm isolate. The version suffix is
 * what makes a redeploy take effect.
 *
 * PHASE 2: `globalOutbound` points at the HttpGateway entrypoint, so tenant
 * code can reach allowlisted hosts without ever holding a credential. That
 * requires `ctx`, which is why this signature takes it.
 */

import { USER_COMPAT_DATE, USER_CPU_MS, type BuildEnv } from "./worker-build";

export async function dispatchToTenant(
  env: BuildEnv,
  ctx: ExecutionContext,
  tenantId: string,
  request: Request,
): Promise<Response> {
  const live = await env.DB.prepare(
    `SELECT version FROM worker_versions
      WHERE tenant_id = ? AND status = 'live'
      LIMIT 1`,
  )
    .bind(tenantId)
    .first<{ version: number }>();

  if (!live) {
    return new Response("No live version for this tenant", { status: 404 });
  }

  const cacheId = `${tenantId}:${live.version}`;

  const worker = env.LOADER.get(cacheId, async () => {
    // Only runs on a cold isolate for this exact version.
    const obj = await env.ARTIFACTS.get(`artifact/${tenantId}/${live.version}.json`);
    if (!obj) throw new Error(`artifact missing for ${cacheId}`);

    const { mainModule, modules } = (await obj.json()) as {
      mainModule: string;
      modules: Record<string, string>;
    };

    return {
      compatibilityDate: USER_COMPAT_DATE,
      mainModule,
      modules,
      // Every fetch() the tenant makes lands in HttpGateway, which enforces
      // the per-tenant allowlist and injects credentials it never sees.
      // Requires `export { HttpGateway } from "./api/egress"` in index.ts.
      globalOutbound: ctx.exports.HttpGateway({ props: { tenantId } }),
      limits: { cpuMs: USER_CPU_MS },
    };
  });

  return worker.getEntrypoint().fetch(request);
}
