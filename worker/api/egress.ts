/**
 * PHASE 2 — Egress gateway for tenant Workers.
 *
 * Tenant code runs with no network of its own. This WorkerEntrypoint is the
 * only door out. It is passed to the sandbox as `globalOutbound`, so every
 * `fetch()` a tenant makes arrives here. The policy itself lives in
 * egress-policy.ts (kept free of `cloudflare:workers` so it is testable in
 * plain Node); this file is just the entrypoint.
 *
 * Export it from worker/index.ts:
 *   export { HttpGateway } from "./api/egress";
 *
 * Pass it from worker-runtime.ts:
 *   globalOutbound: ctx.exports.HttpGateway({ props: { tenantId } })
 */

import { WorkerEntrypoint } from "cloudflare:workers";
import { handleEgress, type EgressEnv } from "./egress-policy";

export type { EgressEnv } from "./egress-policy";

export interface EgressProps {
  tenantId: string;
}

export class HttpGateway extends WorkerEntrypoint<EgressEnv, EgressProps> {
  async fetch(request: Request): Promise<Response> {
    return handleEgress({
      env: this.env,
      tenantId: this.ctx.props.tenantId,
      request,
      waitUntil: (promise) => this.ctx.waitUntil(promise),
    });
  }
}
