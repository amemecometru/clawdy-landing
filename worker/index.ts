/**
 * ClawdyClaw — Cloudflare Worker entry point.
 *
 * Hono-based edge server for the ClawdyClaw agency platform.
 * Static SPA assets are served automatically by Cloudflare's asset routing
 * (configured in wrangler.jsonc). This Worker handles all /api/* traffic,
 * including:
 *
 *   /api/auth/*          → shared identity (Google OAuth + sessions)
 *   /api/health          → liveness probe
 *   /api/v1/webhook/*    → universal ingestion endpoint
 *   /api/v1/tasks/*      → HITL task queue (approve / reject / execute)
 *
 * Domain dispatch happens at the edge: the same Worker serves
 * clawdyclaw.com (marketing) and agents.clawdyclaw.com (Central Station
 * Studio). Client-side routing handles which SPA view is shown.
 */

import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { routeAgentRequest } from "agents";
import { createAuthRouter } from "./auth/auth";
import webhook from "./api/webhook";
import tasks from "./api/tasks";
import mcp from "./api/mcp";
import integrations from "./api/integrations";
import telemetry from "./api/telemetry";
import sandbox from "./api/sandbox";
import feeds from "./api/feeds";
import models from "./api/models";
import tools from "./api/tools";
import mcpProviders from "./api/mcp-providers";
import marketplace from "./api/marketplace";
import professionals from "./api/professionals";
import professionalsPayment from "./api/professionals-payment";
import campaigns from "./api/campaigns";
import qualify from "./api/qualify";
import workers from "./api/workers";
import rooms from "./api/rooms";
import pages, { hosted as hostedPages } from "./api/pages";
import discord from "./api/discord";
import skills from "./api/skills";
import { consumeTaskQueue, type QueueEnv } from "./api/discord-queue";
import { consumeBuildQueue, type BuildEnv, type BuildJob } from "./api/worker-build";
import { migrate } from "./db/schema";
import { processDueFollowUps } from "./api/outreach";

// ── Env bindings ──────────────────────────────────────────────────────────────

export interface ClawdyEnv {
  DB: D1Database;
  SESSIONS: KVNamespace;
  /** Studio collaboration rooms. One instance per room; see worker/agents/studio-room.ts. */
  StudioRoom: DurableObjectNamespace;
  /** Workers AI backbone (bound in wrangler.jsonc). */
  AI: Ai;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  AUTH_SECRET: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  VAULT_CIPHER_KEY?: string;
  CF_ACCOUNT_ID?: string;
  /** Encrypted Worker secret (dashboard Settings > Variables). Never in repo. */
  CLOUDFLARE_API_TOKEN?: string;
  /** x402 settlement recipient — the only source of `payTo`. */
  X402_PAY_TO_ADDRESS?: string;
  /** Facilitator base URL (defaults to the public testnet facilitator). */
  X402_FACILITATOR_URL?: string;
  /** "base-sepolia" (default) or "base". */
  X402_NETWORK?: string;
  /** Exactly "true" selects mainnet settlement. */
  X402_MAINNET?: string;
  /** Exactly "true" disables the payment gate (local testing only). */
  X402_DEV_BYPASS?: string;
  /** Per-request facilitator timeout in milliseconds. */
  X402_FACILITATOR_TIMEOUT_MS?: string;
  /** JWKS endpoint for Monetization Gateway PAYMENT-CONTEXT JWTs. */
  X402_PAYMENT_CONTEXT_JWKS_URL?: string;
  /** Expected PAYMENT-CONTEXT issuer. */
  X402_PAYMENT_CONTEXT_ISSUER?: string;
  /** Expected PAYMENT-CONTEXT audience. */
  X402_PAYMENT_CONTEXT_AUDIENCE?: string;
  /** KV namespace holding paid-call idempotency records. */
  X402_IDEMPOTENCY?: KVNamespace;
  /** Base RPC for reading crypto payment receipts (workflow payment). */
  BASE_RPC_URL?: string;
  /** Stripe secret + webhook signing secret (workflow payment). */
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** Signs digital receipts; falls back to AUTH_SECRET. */
  RECEIPT_SIGNING_SECRET?: string;
  /** Origin Stripe redirects back to after checkout. */
  PUBLIC_ORIGIN?: string;
  /** Discord app credentials (public key is a var; bot token is a secret). */
  DISCORD_APP_ID?: string;
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_OWNER_ID?: string;
  /** Async execution pipeline producer (clawdyclaw-tasks). */
  TASK_QUEUE?: Queue;
  /** Discord bot token (secret). Posts results when an interaction token expired. */
  DISCORD_BOT_TOKEN?: string;
  /** Dynamic Worker loader: tenant code runs in isolates it creates. */
  LOADER: WorkerLoader;
  /** R2 bucket holding tenant source and built artifacts (clawdyclaw-artifacts). */
  ARTIFACTS: R2Bucket;
  /** Build pipeline producer (clawdyclaw-builds). */
  BUILD_QUEUE: Queue<BuildJob>;
}

// ── Root app ──────────────────────────────────────────────────────────────────

const app = new Hono<{ Bindings: ClawdyEnv }>();

// CORS for all /api/* routes (studio cross-origin calls, webhook sources)
app.use("/api/*", cors({
  origin: ["https://clawdyclaw.com", "https://agents.clawdyclaw.com", "http://localhost:5173"],
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  credentials: true,
}));

// ── Auth (shared identity across both hosts) ──────────────────────────────────

app.route("/api/auth", createAuthRouter());

// ── Webhook Ingress ───────────────────────────────────────────────────────────

app.route("/api/v1/webhook", webhook);

// ── Task Queue (HITL) ─────────────────────────────────────────────────────────

app.route("/api/v1/tasks", tasks);

// ── Integrations & Auth Vault (OAuth broker) ─────────────────────────────────

app.route("/api/v1", integrations);

// ── Telemetry feed (ingress_log + executions) ────────────────────────────────

app.route("/api/v1/telemetry", telemetry);

// ── Sandbox simulate (dry-run webhook) ───────────────────────────────────────

app.route("/api/v1/sandbox", sandbox);

// ── Platform feeds (live RSS + webhook events) ───────────────────────────────

app.route("/api/v1", feeds);

// ── Models registry (Cloudflare backbone + openWeights + legacy) ─────────────

app.route("/api/v1", models);

// ── Tool registry (agentic capability catalog; backs /mcp/v1) ────────────────

app.route("/api/v1", tools);

// ── MCP provider registry (one provider proof; discovery + sync) ──────────────
// Operator surface. Session-gated; no raw provider secrets are accepted.

app.route("/api/v1/mcp", mcpProviders);

// ── Marketplace catalog (qualified provider tools only) ──────────────────────
// Read-only storefront. Execution still goes through /mcp/v1.

app.route("/api/v1/marketplace", marketplace);

// ── Professional Personal Brand Sites ────────────────────────────────────────

app.route("/api/v1/professionals", professionals);

// ── Professionals workflow payment (one-time tier purchase) ───────────────────
// Mounted under the professionals prefix so a paid checkout sits next to the
// workflow it unlocks.

app.route("/api/v1/professionals/payment", professionalsPayment);

// ── Outreach campaigns (HITL-gated 3-step sequence) ───────────────────────────

app.route("/api/v1/campaigns", campaigns);

// ── Lead qualification (public, stateless) ───────────────────────────────────

app.route("/api/v1/qualify", qualify);

// ── Tenant Workers (deploy / versions / rollback / delete) ────────────────────
// Built asynchronously on clawdyclaw-builds, dispatched by version. Egress for
// tenant code is gated by HttpGateway below.

app.route("/api/v1/workers", workers);

// ── Studio rooms — identity tickets only ─────────────────────────────────────
// The collaborative surface itself is a WebSocket at /agents/studio-room/:room,
// dispatched by routeAgentRequest before Hono ever sees the request.

app.route("/api/v1/rooms", rooms);

// ── Agent-ordered pages — the marketplace deliverable ────────────────────────
// Two connections out of one order: this REST surface (spec in, hosted URL +
// source out) and the hosted pages themselves, served below.

app.route("/api/v1/pages", pages);

// ── Skills Library (the catalog agents load from) ────────────────────────────
// Public read API over worker/skills-library/catalog.ts. The Studio pages and
// the agent runtime read the same catalog.

app.route("/api/v1/skills", skills);

// Hosted page delivery. Mounted at the root because the public URL is
// https://mcp.clawdyclaw.com/p/<slug> with no /api prefix.
app.route("/", hostedPages);

// ── MCP Tool Server (JSON-RPC over HTTP) ──────────────────────────────────────
// Mounted explicitly (not via route()) so both the bare and trailing-slash
// forms dispatch to the MCP router regardless of asset-routing quirks.

const MCP_PATH = "/mcp/v1";
const callMcp = async (c: Context<{ Bindings: ClawdyEnv }>): Promise<Response> => {
  const url = new URL(c.req.url);
  url.pathname = "/";
  url.search = "";
  return mcp.fetch(new Request(url.toString(), c.req.raw), c.env, c.executionCtx);
};
app.post(MCP_PATH, callMcp);
app.post(`${MCP_PATH}/`, callMcp);

// Serve the MCP discovery manifest (asset routing hands it here via run_worker_first)
app.get("/mcp/v1/manifest.json", (c) =>
  c.json({
    name: "clawdyclaw-bridge",
    version: "1.0.0",
    protocol: "2024-11-05",
    servers: {
      mcp: {
        url: "https://clawdyclaw.com/mcp/v1",
        capabilities: {
          tools: {
            list_tasks: { description: "List the HITL task queue" },
            classify_intent: { description: "Classify an inbound payload" },
            send_email: { description: "Send personalized outreach (HITL-intercepted)" },
            search_threads: { description: "Search inbox threads" },
            draft_reply: { description: "Draft a reply (HITL-intercepted)" },
            run_scraper: { description: "Dispatch a marketplace scrape" },
            model_infer: { description: "Run inference on any connected model family" },
            hf_infer: { description: "Open-weights inference via HuggingFace router" },
            cloudflare_ai: { description: "Edge inference on Cloudflare Workers AI" },
            flux_image: { description: "Generate an image via FLUX.1-schnell" },
          },
        },
      },
    },
    semantic: "@id: clawdyclaw/bridge#mcp",
  })
);

// ── Discord interactions (slash commands -> task queue) ─────────────────────
// Discord POSTs every interaction here; the router verifies the Ed25519
// signature, answers PING, and defers commands to TASK_QUEUE.

app.route("/discord", discord);

// ── Health check ──────────────────────────────────────────────────────────────

app.get("/api/health", (c) =>
  c.json({
    status: "ok",
    domain: new URL(c.req.url).hostname,
    timestamp: new Date().toISOString(),
  })
);

// ── Everything else: static assets are handled by CF asset routing ────────────

// CF Asset serving strips hidden (dot) paths, so the well-known MCP discovery
// document is served explicitly from the worker.
const WELL_KNOWN_MCP = {
  name: "clawdyclaw",
  version: "1.1.0",
  type: "service-node",
  endpoints: {
    mcp: "https://clawdyclaw.com/mcp/v1/manifest.json",
    rpc: "https://clawdyclaw.com/mcp/v1",
    protocol: "https://clawdyclaw.com/.well-known/",
  },
  capabilities: {
    tools: [
      "list_tasks",
      "classify_intent",
      "send_email",
      "search_threads",
      "draft_reply",
      "run_scraper",
      "model_infer",
      "hf_infer",
      "cloudflare_ai",
      "flux_image",
    ],
    models: {
      registry: "https://clawdyclaw.com/api/v1/models",
      providers: ["cloudflare", "meta", "openai", "anthropic", "gemini", "grok", "deepseek", "mistral", "qwen", "kimi", "zai", "groq", "together", "cohere", "perplexity", "amazon", "openrouter", "unorouter", "freellmapi", "huggingface", "flux", "elevenlabs"],
      backbone: "worker-edge",
    },
    tool_registry: {
      registry: "https://clawdyclaw.com/api/v1/tools",
      categories: ["communication", "research", "inference", "creative", "automation", "commerce", "memory", "orchestration"],
    },
    feeds: {
      streams: ["youtube", "medium", "substack", "hackernoon"],
      webhook_events: ["x", "facebook"],
    },
    hitl: {
      enforcement: "interception-gate",
      intercepted: ["send_email", "draft_reply"],
      approval_queue: "https://clawdyclaw.com/api/v1/tasks",
    },
    settlement: ["lightning", "evm-402", "agentic-wallet"],
  },
  "@context": "https://schema.org",
};

app.get("/.well-known/mcp.json", (c) =>
  c.json(WELL_KNOWN_MCP, 200, { "content-type": "application/json; charset=utf-8" })
);

app.all("*", (c) => c.json({ error: "Not found" }, 404));

// ── Bootstrap: ensure D1 schema is applied ────────────────────────────────────

let dbReady = false;

async function ensureDB(db: D1Database) {
  if (!dbReady) {
    await migrate(db);
    dbReady = true;
  }
}

// ── Export for Cloudflare Workers ──────────────────────────────────────────────

export default {
  async fetch(request: Request, env: ClawdyEnv, ctx: ExecutionContext): Promise<Response> {
    // Studio rooms live at /agents/:class/:instance. routeAgentRequest handles both
    // the HTTP request and the WebSocket upgrade, and returns null when the path is
    // not an agent route — so this must run before the Hono app.
    const agentResponse = await routeAgentRequest(request, env);
    if (agentResponse) return agentResponse;

    await ensureDB(env.DB);
    return app.fetch(request, env, ctx);
  },
  /**
   * Scheduled (cron) handler — configure the cadence in the dashboard
   * (Worker > Triggers > Cron Triggers), e.g. every 15 minutes.
   * Turns due follow-ups into HITL approval tasks. Nothing auto-sends:
   * every follow-up still needs a human approval before execute().
   */
  async scheduled(_event: ScheduledEvent, env: ClawdyEnv, _ctx: ExecutionContext): Promise<void> {
    await ensureDB(env.DB);
    const { checked, queued } = await processDueFollowUps(env.DB);
    console.log(`[cron] follow-ups checked=${checked} queued=${queued}`);
  },
  /**
   * Queue consumer for clawdyclaw-tasks (declared in wrangler.jsonc).
   * Discord command jobs are dispatched and answered in channel by
   * worker/api/discord-queue.ts; retries and the dead-letter queue are
   * the platform's, configured in wrangler.jsonc.
   */
  async queue(batch: MessageBatch<unknown>, env: ClawdyEnv, _ctx: ExecutionContext): Promise<void> {
    await ensureDB(env.DB);
    // Build jobs are CPU-heavy and run on their own queue with their own DLQ,
    // so a poison build can never starve Discord task processing.
    if (batch.queue === "clawdyclaw-builds") {
      return consumeBuildQueue(env as unknown as BuildEnv, batch as MessageBatch<BuildJob>);
    }
    await consumeTaskQueue(env as unknown as QueueEnv, batch);
  },
};

// Durable Object classes must be exported from the Worker entry module for
// Wrangler to bind them. Re-exported here rather than defined inline so the
// class lives with the rest of the backend in worker/agents/.
export { StudioRoom } from "./agents/studio-room";

// The egress gateway must be a top-level export: tenant sandboxes reach it
// through ctx.exports.HttpGateway(...), and a class that isn't exported is
// unreachable from the sandbox.
export { HttpGateway } from "./api/egress";

// @cloudflare/codemode/vite only auto-exports this facet from src/ entries;
// our entry lives in worker/, so export it here for the v2 DO migration.
export { CodemodeRuntime } from "@cloudflare/codemode";