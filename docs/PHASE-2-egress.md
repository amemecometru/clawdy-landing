# PHASE 2 — Egress gateway

**Status:** implemented. See `briefs/PHASE-2-egress.md` for the original brief.

## What it is

Tenant Workers run with no network of their own. `HttpGateway` is the single
door out, passed to the sandbox as `globalOutbound`, so **every** `fetch()` a
tenant makes arrives there. The default with no gateway is still total
isolation.

| Guarantee | How |
|---|---|
| Only allowlisted hosts are reachable | `egress_allowlist` row per tenant per host |
| The tenant never holds a credential | Gateway injects from `vault_tokens` after the tenant's request is sanitized |
| Every attempt is recorded | `ingress_log`, `source = 'egress'` |
| Redirects cannot bypass the allowlist | `redirect: "manual"`, 3xx becomes a 502 |
| Internal addresses stay unreachable | Blocked patterns for localhost, RFC1918, link-local, `.internal`, `.local` |

## Files

| File | Role |
|---|---|
| `worker/api/egress-policy.ts` | Pure policy core: allowlist match, host blocking, credential resolution, logging |
| `worker/api/egress.ts` | `HttpGateway extends WorkerEntrypoint` — thin entrypoint over the policy |
| `worker/api/worker-runtime.ts` | Dispatch — passes `ctx.exports.HttpGateway({ props: { tenantId } })` as `globalOutbound` |
| `worker/api/worker-build.ts` | Build queue consumer (bundle, smoke test, store, flip live) |
| `worker/api/workers.ts` | Deploy / versions / rollback / delete API |
| `migrations/0010_worker_versions.sql` | `worker_tenants`, `worker_versions` |
| `migrations/0013_egress.sql` | `egress_allowlist` + `ingress_log` index |

The policy is split out from the entrypoint so it can be tested in the plain
Node Vitest pool: `egress.ts` imports `cloudflare:workers`, which only exists
inside the Workers runtime.

## Wiring

**1. Export the class from the Worker entry module.** Required; the sandbox
cannot reach a class that isn't exported.

```ts
// worker/index.ts
export { HttpGateway } from "./api/egress";
```

**2. Dispatch with `ctx`:**

```ts
return dispatchToTenant(env, c.executionCtx, tenantId, c.req.raw);
```

**3. Grant a tenant a destination.**

```sql
INSERT INTO egress_allowlist
  (id, tenant_id, host, path_prefix, methods, provider, created_at)
VALUES
  ('rule_1', 'acme', 'api.github.com', '/', '["GET"]', 'github', unixepoch() * 1000);
```

`provider` must match a `vault_tokens.provider` for the tenant's owner.

## Credentials

`vault_tokens.access_token` is written encrypted by the OAuth broker
(`worker/db/vault.ts`, AES-256-GCM under `VAULT_CIPHER_KEY`). The gateway is the
only place a token is ever read, so `resolveToken()` decrypts there. A token
that cannot be decrypted is treated as absent, and the request is denied.

## Acceptance test

```sh
# 1. allowlisted host works, credential is injected server-side
#    tenant code: fetch("https://api.github.com/user")
#    expect 200, and the tenant never saw the token

# 2. non-allowlisted host is refused
#    tenant code: fetch("https://example.com/")
#    expect 403 {"error":"egress denied"}

# 3. redirect is not followed
#    allowlist a host that 302s to another host
#    expect 502 {"error":"redirects are not followed"}

# 4. internal address is refused even if allowlisted
#    allowlist "localhost", then fetch it
#    expect 403 "host localhost is blocked"

# 5. every attempt is logged
npx wrangler d1 execute clawdyclaw-db --remote \
  --command "SELECT raw_body FROM ingress_log WHERE source='egress' ORDER BY id DESC LIMIT 5"
```

## Explicitly out of scope

- Wildcard hosts. A wildcard is an allowlist you cannot audit.
- Per-request rate limiting. Add it here later if tenants start hammering.
- Response caching. Tenants should not see each other's cached responses.
