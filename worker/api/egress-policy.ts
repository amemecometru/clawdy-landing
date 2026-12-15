/**
 * PHASE 2 — Egress policy core.
 *
 * The decision-making half of the egress gateway, kept free of
 * `cloudflare:workers` so it runs (and is tested) in plain Node. The gateway
 * entrypoint in egress.ts is a thin wrapper that calls handleEgress().
 *
 * The contract:
 *   · Only hosts on the tenant's allowlist are reachable.
 *   · The tenant never sees a credential. The gateway injects it.
 *   · Every attempt — allowed or denied — lands in ingress_log.
 *   · Redirects are not followed. A 302 to an unlisted host is a bypass.
 *   · Internal addresses stay unreachable even when allowlisted.
 */

import { decryptSecret } from "../db/vault";

export interface EgressEnv {
  DB: D1Database;
  VAULT_CIPHER_KEY?: string;
}

export interface AllowRule {
  id: string;
  host: string;
  path_prefix: string;
  methods: string;
  provider: string | null;
  header_name: string;
  header_template: string;
}

export interface EgressDeps {
  env: EgressEnv;
  tenantId: string;
  request: Request;
  /** Schedule background work (D1 logging) without delaying the response. */
  waitUntil: (promise: Promise<unknown>) => void;
  /** Injectable for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
}

/** Headers a tenant must never be able to set on an outbound request. */
export const STRIPPED_HEADERS = new Set([
  // hop-by-hop
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  // identity / routing we control
  "host",
  "cookie",
  "authorization",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
]);

/** Hostnames that are never reachable, allowlist or not. */
export const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1\]?$/,
  /\.internal$/i,
  /\.local$/i,
  /\.localhost$/i,
];

export function isBlockedHost(hostname: string): boolean {
  return BLOCKED_HOST_PATTERNS.some((re) => re.test(hostname));
}

export function sanitizeHeaders(input: Headers): Headers {
  const out = new Headers();
  for (const [k, v] of input.entries()) {
    if (STRIPPED_HEADERS.has(k.toLowerCase())) continue;
    out.set(k, v);
  }
  return out;
}

export function matchRule(
  rules: AllowRule[],
  url: URL,
  method: string,
): AllowRule | null {
  const m = method.toUpperCase();
  return (
    rules.find((r) => {
      if (r.host.toLowerCase() !== url.hostname.toLowerCase()) return false;
      if (!url.pathname.startsWith(r.path_prefix)) return false;
      return safeJson<string[]>(r.methods, ["GET"]).includes(m);
    }) ?? null
  );
}

/**
 * Look up the credential for this tenant's owner and decrypt it.
 *
 * vault_tokens is keyed by (user_id, provider); the tenant's owner comes from
 * worker_tenants. Tokens are AES-GCM encrypted at write time by the OAuth
 * broker (worker/db/vault.ts storeToken), so this is the one place they are
 * decrypted. A token that cannot be decrypted is treated as absent.
 */
export async function resolveToken(
  env: EgressEnv,
  tenantId: string,
  provider: string,
): Promise<string | null> {
  const row = await env.DB.prepare(
    `SELECT v.access_token
       FROM worker_tenants t
       JOIN vault_tokens v ON v.user_id = t.user_id
      WHERE t.tenant_id = ? AND v.provider = ?
      LIMIT 1`,
  )
    .bind(tenantId, provider)
    .first<{ access_token: string }>();

  if (!row?.access_token) return null;
  return decryptSecret(env, row.access_token);
}

export async function handleEgress(deps: EgressDeps): Promise<Response> {
  const { env, tenantId, request, waitUntil } = deps;
  const doFetch = deps.fetchImpl ?? fetch;
  const started = Date.now();

  const log = (
    status: number,
    allowed: boolean,
    reason: string | null,
  ): Promise<void> => {
    const promise = writeLog(env, tenantId, request, status, started, allowed, reason);
    waitUntil(promise);
    return promise;
  };

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    await log(403, false, "malformed url");
    return deny("malformed url");
  }

  // ── 1. Transport and host sanity ─────────────────────────────────────────
  if (url.protocol !== "https:") {
    await log(403, false, `scheme ${url.protocol} not allowed`);
    return deny(`scheme ${url.protocol} not allowed`);
  }
  if (isBlockedHost(url.hostname)) {
    await log(403, false, `host ${url.hostname} is blocked`);
    return deny(`host ${url.hostname} is blocked`);
  }

  // ── 2. Allowlist ─────────────────────────────────────────────────────────
  const { results: rules } = await env.DB.prepare(
    `SELECT id, host, path_prefix, methods, provider, header_name, header_template
       FROM egress_allowlist
      WHERE tenant_id = ? AND enabled = 1`,
  )
    .bind(tenantId)
    .all<AllowRule>();

  const rule = matchRule(rules ?? [], url, request.method);
  if (!rule) {
    const reason = `no allowlist rule for ${request.method} ${url.hostname}${url.pathname}`;
    await log(403, false, reason);
    return deny(reason);
  }

  // ── 3. Credential injection ──────────────────────────────────────────────
  // The tenant never supplies this and never sees it.
  const headers = sanitizeHeaders(request.headers);

  if (rule.provider) {
    const token = await resolveToken(env, tenantId, rule.provider);
    if (!token) {
      const reason = `no credential for provider "${rule.provider}"`;
      await log(403, false, reason);
      return deny(reason);
    }
    headers.set(rule.header_name, rule.header_template.replace("{token}", token));
  }

  // ── 4. Outbound ──────────────────────────────────────────────────────────
  const hasBody = !["GET", "HEAD"].includes(request.method.toUpperCase());

  let upstream: Response;
  try {
    upstream = await doFetch(url.toString(), {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // Never follow a redirect: a 302 to an unlisted host would bypass the
      // allowlist entirely.
      redirect: "manual",
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    await log(502, true, `upstream error: ${reason}`);
    return new Response(JSON.stringify({ error: "upstream request failed" }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    await log(upstream.status, false, "redirect not followed");
    return new Response(JSON.stringify({ error: "redirects are not followed" }), {
      status: 502,
      headers: { "content-type": "application/json" },
    });
  }

  await log(upstream.status, true, null);

  // Strip anything upstream leaked back that the tenant should not see.
  const out = new Headers(upstream.headers);
  out.delete("set-cookie");
  out.delete("cf-ray");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  });
}

function deny(reason: string): Response {
  return new Response(JSON.stringify({ error: "egress denied", reason }), {
    status: 403,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Write to ingress_log. ingress_log.raw_body is NOT NULL, so the structured
 * record goes there as JSON. headers holds the redacted request headers.
 */
export async function writeLog(
  env: EgressEnv,
  tenantId: string,
  request: Request,
  status: number,
  started: number,
  allowed: boolean,
  reason: string | null,
): Promise<void> {
  const record = {
    tenantId,
    method: request.method,
    url: request.url,
    status,
    ms: Date.now() - started,
    allowed,
    reason,
  };

  const redacted = [...request.headers.entries()]
    .filter(([k]) => !STRIPPED_HEADERS.has(k.toLowerCase()))
    .map(([k, v]) => [k, k.toLowerCase().includes("token") ? "[redacted]" : v]);

  try {
    await env.DB.prepare(
      `INSERT INTO ingress_log (source, raw_body, headers, created_at)
       VALUES (?, ?, ?, ?)`,
    )
      .bind("egress", JSON.stringify(record), JSON.stringify(redacted), Date.now())
      .run();
  } catch {
    /* logging must never break the request */
  }
}

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
