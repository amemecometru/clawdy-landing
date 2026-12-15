import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import discord, { type DiscordCommandJob, type DiscordEnv } from "../worker/api/discord";
import {
  consumeTaskQueue,
  parseMessage,
  PROJECT_CONTEXTS,
  runCommand,
  type QueueEnv,
} from "../worker/api/discord-queue";
import { SCHEMA_SQL, splitStatements } from "../worker/db/schema";
import { getTask } from "../worker/db/tasks";

// ── Test doubles ─────────────────────────────────────────────────────────────

class MemD1 {
  readonly db = new DatabaseSync(":memory:");
  constructor() {
    for (const stmt of splitStatements(SCHEMA_SQL)) this.db.exec(stmt);
    // A few catalog rows so /clawdy run has something to load.
    this.db.exec(`
      INSERT INTO skills (slug, name, team, description, license, body_publishable,
                          required_keys, file, install, body_r2_key, trusted, ingested_at)
      VALUES
        ('brave/local-pois', 'local-pois', 'brave', 'Find nearby places.', 'MIT', 1,
         '["BRAVE_SEARCH_API_KEY"]', 'worker/agents/skills/local-pois.md',
         'npx skills add https://github.com/brave/skills --skill local-pois',
         'skills/brave/local-pois.md', 1, 0);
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
  async batch(s: { run(): Promise<unknown> }[]) {
    return Promise.all(s.map((x) => x.run()));
  }
}

class MemKV {
  map = new Map<string, string>();
  async get(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async put(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
  async delete(key: string): Promise<void> {
    this.map.delete(key);
  }
}

function fakeAI(reply: () => unknown) {
  const calls: unknown[] = [];
  return {
    calls,
    binding: {
      async run(model: string, input: unknown) {
        calls.push({ model, input });
        return reply() as never;
      },
    } as unknown as Ai,
  };
}

interface Sent {
  url: string;
  method: string;
  body: string;
}

/**
 * Stub fetch. `handler` may return a Response, or undefined to fall back to the
 * default (Discord accepts everything).
 */
function stubFetch(handler?: (sent: Sent) => Response | undefined) {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const s: Sent = {
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : "",
    };
    sent.push(s);
    return handler?.(s) ?? new Response("{}", { status: 200 });
  });
  return sent;
}

interface FakeMessage {
  id: string;
  body: unknown;
  attempts: number;
  acks: number;
  retries: number;
  ack(): void;
  retry(): void;
}

function fakeBatch(bodies: unknown[], attempts = 1) {
  const messages: FakeMessage[] = bodies.map((body, i) => {
    const m: FakeMessage = {
      id: `msg-${i}`,
      body,
      attempts,
      acks: 0,
      retries: 0,
      ack() {
        m.acks++;
      },
      retry() {
        m.retries++;
      },
    };
    return m;
  });
  return { batch: { messages, queue: "clawdyclaw-tasks" } as unknown as MessageBatch<unknown>, messages };
}

function job(overrides: Partial<DiscordCommandJob> = {}): DiscordCommandJob {
  return {
    type: "discord.command",
    command: "clawdy",
    subcommand: "ask",
    options: { question: "what is up" },
    interaction: {
      id: "inter-1",
      token: "interaction-token-abc",
      applicationId: "1581410778932846678",
      channelId: "1581236795163676722",
      guildId: "1580443029112754267",
      userId: "user-1",
    },
    createdAt: 0,
    ...overrides,
  };
}

function env(overrides: Partial<QueueEnv> = {}): QueueEnv {
  // loadSkill reads the body from R2; the catalog metadata is in MemD1.
  const artifacts = {
    async get() {
      return { async text() { return "# local-pois\n\nUse the Brave API."; } };
    },
  };
  return {
    DB: new MemD1() as unknown as D1Database,
    ARTIFACTS: artifacts as never,
    SESSIONS: new MemKV() as unknown as KVNamespace,
    DISCORD_BOT_TOKEN: "bot-token",
    DISCORD_OWNER_ID: "owner-1",
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// ── parseMessage ─────────────────────────────────────────────────────────────

describe("parseMessage", () => {
  it("recognizes a discord.command job", () => {
    const parsed = parseMessage(job());
    expect(parsed.kind).toBe("job");
  });

  it("ignores other producers' jobs", () => {
    expect(parseMessage({ type: "page.render" }).kind).toBe("ignore");
    expect(parseMessage(null).kind).toBe("invalid");
  });

  it("rejects a discord command with no interaction token", () => {
    const parsed = parseMessage({ ...job(), interaction: { ...job().interaction, token: "" } });
    expect(parsed).toEqual({
      kind: "invalid",
      reason: "discord.command without interaction id/token/applicationId",
    });
  });
});

// ── Consumer: dispatch, ack, retry ──────────────────────────────────────────

describe("task queue consumer", () => {
  it("runs an ask job, posts the answer back and acks", async () => {
    const ai = fakeAI(() => ({ response: "All quiet on the hermit front." }));
    const sent = stubFetch();
    const e = env({ AI: ai.binding });
    const { batch, messages } = fakeBatch([job()]);

    await consumeTaskQueue(e, batch);

    expect(messages[0].acks).toBe(1);
    expect(messages[0].retries).toBe(0);
    // Posted to the interaction webhook, editing the deferred placeholder.
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe(
      "https://discord.com/api/v10/webhooks/1581410778932846678/interaction-token-abc/messages/@original"
    );
    expect(sent[0].method).toBe("PATCH");
    expect(JSON.parse(sent[0].body).content).toBe("All quiet on the hermit front.");

    const task = await getTask(e.DB, "DX-inter-1");
    expect(task?.status).toBe("executed");
    expect(task?.source).toBe("discord");
  });

  it("acks and ignores jobs that belong to another producer", async () => {
    const sent = stubFetch();
    const { batch, messages } = fakeBatch([{ type: "studio.room", payload: {} }]);
    await consumeTaskQueue(env(), batch);
    expect(messages[0].acks).toBe(1);
    expect(sent).toHaveLength(0);
  });

  it("acks malformed messages instead of retrying them forever", async () => {
    stubFetch();
    const { batch, messages } = fakeBatch([{ type: "discord.command", subcommand: "ask" }]);
    await consumeTaskQueue(env(), batch);
    expect(messages[0].acks).toBe(1);
    expect(messages[0].retries).toBe(0);
  });

  it("retries when the model fails, and marks the task failed", async () => {
    const ai = fakeAI(() => {
      throw new Error("upstream 500");
    });
    stubFetch();
    const e = env({ AI: ai.binding });
    const { batch, messages } = fakeBatch([job()], 2);

    await consumeTaskQueue(e, batch);

    expect(messages[0].retries).toBe(1);
    expect(messages[0].acks).toBe(0);
    const task = await getTask(e.DB, "DX-inter-1");
    expect(task?.status).toBe("failed");
    expect(task?.operator_note).toContain("upstream 500");
  });

  it("retries when Discord rejects the delivery", async () => {
    const ai = fakeAI(() => ({ response: "answer" }));
    stubFetch(() => new Response("rate limited", { status: 429 }));
    const { batch, messages } = fakeBatch([job()], 1);
    await consumeTaskQueue(env({ AI: ai.binding }), batch);
    expect(messages[0].retries).toBe(1);
  });

  it("does not re-run the command when retrying after a failed delivery", async () => {
    const ai = fakeAI(() => ({ response: "expensive answer" }));
    stubFetch(() => new Response("down", { status: 503 }));
    const e = env({ AI: ai.binding });

    const first = fakeBatch([job()], 1);
    await consumeTaskQueue(e, first.batch);
    expect(first.messages[0].retries).toBe(1);
    expect(ai.calls).toHaveLength(1);

    // Retry: Discord is back. The cached result is delivered, the model is not called again.
    const sent = stubFetch();
    const second = fakeBatch([job()], 2);
    await consumeTaskQueue(e, second.batch);
    expect(second.messages[0].acks).toBe(1);
    expect(ai.calls).toHaveLength(1);
    expect(JSON.parse(sent[0].body).content).toBe("expensive answer");
  });

  it("falls back to a bot-token channel message when the interaction token is gone", async () => {
    const ai = fakeAI(() => ({ response: "late answer" }));
    const sent = stubFetch((s) =>
      s.url.includes("/webhooks/") ? new Response("Unknown Webhook", { status: 404 }) : undefined
    );
    const { batch, messages } = fakeBatch([job()]);
    await consumeTaskQueue(env({ AI: ai.binding }), batch);

    expect(messages[0].acks).toBe(1);
    expect(sent).toHaveLength(2);
    expect(sent[1].url).toBe("https://discord.com/api/v10/channels/1581236795163676722/messages");
    expect(JSON.parse(sent[1].body).content).toBe("late answer");
  });

  it("re-checks owner-only subcommands in the consumer", async () => {
    const ai = fakeAI(() => ({ response: "never" }));
    stubFetch();
    const { batch, messages } = fakeBatch([
      job({ subcommand: "vault", interaction: { ...job().interaction, userId: "someone-else" } }),
    ]);
    await consumeTaskQueue(env({ AI: ai.binding }), batch);
    expect(messages[0].acks).toBe(1);
    expect(ai.calls).toHaveLength(0);
  });

  it("runs a /clawdy run job end to end: queue -> catalog -> channel reply", async () => {
    const sent = stubFetch();
    const { batch, messages } = fakeBatch([
      job({ subcommand: "run", options: { template: "local-pois" } }),
    ]);
    await consumeTaskQueue(env(), batch);

    expect(messages[0].acks).toBe(1);
    const content = JSON.parse(sent[0].body).content as string;
    // The agent loaded the same file the public library serves.
    expect(content).toContain("Loaded brave/local-pois");
    expect(content).toContain("npx skills add");
    expect(content).toContain("BRAVE_SEARCH_API_KEY");
  });

  it("run fails closed on a skill that is not in the catalog", async () => {
    const out = await runCommand(env(), job({ subcommand: "run", options: { template: "no-such-skill" } }));
    expect(out.text).toContain("No skill named");
    expect(out.retryable).toBe(false);
  });
});

// ── Individual commands ─────────────────────────────────────────────────────

describe("discord commands", () => {
  it("tools lists MCP tools with their prices", async () => {
    const out = await runCommand(env(), job({ subcommand: "tools", options: {} }));
    expect(out.text).toContain("MCP tools");
    expect(out.text).toMatch(/\$\d\.\d{3}\s+cloudflare_ai/);
  });

  it("status reports task states", async () => {
    const out = await runCommand(env(), job({ subcommand: "status", options: {} }));
    expect(out.text).toContain("Tasks by state: empty");
  });

  it("project switches context and remembers it", async () => {
    const kv = new MemKV();
    const e = env({ SESSIONS: kv as unknown as KVNamespace });
    const out = await runCommand(e, job({ subcommand: "project", options: { name: "puppyclaw" } }));
    expect(out.text).toContain("puppyclaw");
    expect(kv.map.get("discord:project:user-1")).toBe("puppyclaw");
  });

  it("project rejects names outside the v1 map", async () => {
    const out = await runCommand(env(), job({ subcommand: "project", options: { name: "nope" } }));
    expect(out.text).toContain(PROJECT_CONTEXTS.join(", "));
  });

  it("vault lists providers but never secret values", async () => {
    const e = env();
    await e.DB.prepare(
      "INSERT INTO vault_tokens (id, user_id, provider, access_token, updated_at) VALUES (?, ?, ?, ?, ?)"
    )
      .bind("v1", "u1", "openrouter", "SECRET-TOKEN-VALUE", 0)
      .run();
    const out = await runCommand(
      e,
      job({ subcommand: "vault", options: {}, interaction: { ...job().interaction, userId: "owner-1" } })
    );
    expect(out.text).toContain("openrouter: 1 key(s)");
    expect(out.text).not.toContain("SECRET-TOKEN-VALUE");
  });

  it("build says it is not wired rather than pretending", async () => {
    const out = await runCommand(env(), job({ subcommand: "build", options: { brief: "x" } }));
    expect(out.text).toContain("not wired yet");
    expect(out.retryable).toBe(false);
  });
});

// ── End to end: enqueue through the endpoint, consume, post back ───────────

describe("end to end: enqueue -> run -> result", () => {
  let privateKey: CryptoKey;
  let publicKeyHex: string;

  beforeAll(async () => {
    const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair;
    privateKey = pair.privateKey;
    publicKeyHex = [...new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  });

  it("carries one job from a signed slash command to the channel answer", async () => {
    const enqueued: unknown[] = [];
    const queue = { send: async (m: unknown) => void enqueued.push(m) } as unknown as Queue;

    const app = new Hono<{ Bindings: DiscordEnv }>();
    app.route("/discord", discord);

    const timestamp = "1765500000";
    const body = JSON.stringify({
      id: "inter-e2e",
      application_id: "1581410778932846678",
      type: 2,
      token: "e2e-token",
      guild_id: "1580443029112754267",
      channel_id: "1581236795163676722",
      member: { user: { id: "user-1" } },
      data: {
        name: "clawdy",
        options: [{ name: "ask", type: 1, options: [{ name: "question", type: 3, value: "hello?" }] }],
      },
    });
    const signature = [
      ...new Uint8Array(
        await crypto.subtle.sign({ name: "Ed25519" }, privateKey, new TextEncoder().encode(timestamp + body))
      ),
    ]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const res = await app.fetch(
      new Request("http://clawdyclaw.com/discord/interactions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-signature-ed25519": signature,
          "x-signature-timestamp": timestamp,
        },
        body,
      }),
      {
        DISCORD_APP_ID: "1581410778932846678",
        DISCORD_PUBLIC_KEY: publicKeyHex,
        DISCORD_OWNER_ID: "owner-1",
        TASK_QUEUE: queue,
      } as DiscordEnv
    );
    expect(await res.json()).toEqual({ type: 5 });
    expect(enqueued).toHaveLength(1);

    const ai = fakeAI(() => ({ response: "Hello back." }));
    const sent = stubFetch();
    const { batch, messages } = fakeBatch(enqueued);
    await consumeTaskQueue(env({ AI: ai.binding }), batch);

    expect(messages[0].acks).toBe(1);
    expect(JSON.parse(sent[0].body).content).toBe("Hello back.");
  });
});
