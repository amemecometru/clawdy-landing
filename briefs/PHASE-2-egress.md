# PHASE 2 — Egress gateway

**Status:** not started. Blocked on Phase 1 (skills ingest) landing.

**Why phase 2 and not now:** Phase 1 changes where skill data lives and how
the Worker is bundled. Adding a second network path before that settles means
debugging two moving parts at once. Ship the catalog split first.

---

## What it is

Tenant Workers run with `globalOutbound: null` — no network at all. That is
the correct default and it stays the default. `HttpGateway` is the single
door out, passed to the sandbox as `globalOutbound`, so **every** `fetch()`
a tenant makes arrives there.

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
| `worker/api/egress.ts` | `HttpGateway extends WorkerEntrypoint` |
| `migrations/0013_egress.sql` | `egress_allowlist` + `ingress_log` index |
| `worker/api/worker-runtime.ts` | Updated — passes `ctx.exports.HttpGateway(...)` |

## Wiring

**1. Export the class from the Worker entry module.** This is required; the
sandbox cannot reach a class that isn't exported.

```ts
// worker/index.ts
export { HttpGateway } from "./api/egress";
```

**2. Update the dispatch call site.** `dispatchToTenant` now takes `ctx`:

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

## Known gap to fix before this ships

`vault_tokens.access_token` is stored as **plaintext**. The gateway is the
only place a token is ever read, so it is also the right place to decrypt —
`VAULT_CIPHER_KEY` already exists in the Worker env. Encrypt at write time
in the OAuth broker, decrypt in `resolveToken()`, and this becomes a real
vault rather than a table named one.

## Explicitly out of scope

- Wildcard hosts. A wildcard is an allowlist you cannot audit.
- Per-request rate limiting. Add it here later if tenants start hammering.
- Response caching. Tenants should not see each other's cached responses.
