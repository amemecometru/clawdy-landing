import { beforeAll, describe, expect, it } from "vitest";
import { Hono } from "hono";
import discord, { type DiscordEnv } from "../worker/api/discord";

const TIMESTAMP = "1765500000";
const OWNER_ID = "owner-1";

const app = new Hono<{ Bindings: DiscordEnv }>();
app.route("/discord", discord);

let privateKey: CryptoKey;
let publicKeyHex: string;

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sign(timestamp: string, body: string): Promise<string> {
  const sig = await crypto.subtle.sign(
    { name: "Ed25519" },
    privateKey,
    new TextEncoder().encode(timestamp + body)
  );
  return toHex(sig);
}

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  privateKey = pair.privateKey;
  publicKeyHex = toHex(await crypto.subtle.exportKey("raw", pair.publicKey));
});

function fakeQueue() {
  const sent: unknown[] = [];
  const queue = {
    send: async (message: unknown) => {
      sent.push(message);
    },
  };
  return { sent, queue: queue as unknown as Queue };
}

function env(overrides: Partial<DiscordEnv> = {}): DiscordEnv {
  return {
    DISCORD_APP_ID: "1581410778932846678",
    DISCORD_PUBLIC_KEY: publicKeyHex,
    DISCORD_OWNER_ID: OWNER_ID,
    TASK_QUEUE: fakeQueue().queue,
    ...overrides,
  };
}

async function post(
  body: unknown,
  opts: { timestamp?: string; signature?: string; env?: DiscordEnv } = {}
) {
  const raw = JSON.stringify(body);
  const timestamp = opts.timestamp ?? TIMESTAMP;
  const signature = opts.signature ?? (await sign(timestamp, raw));
  const request = new Request("http://clawdyclaw.com/discord/interactions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-signature-ed25519": signature,
      "x-signature-timestamp": timestamp,
    },
    body: raw,
  });
  const res = await app.fetch(request, opts.env ?? env());
  return { res, json: await res.json() as Record<string, unknown> };
}

function commandInteraction(
  subcommand: string,
  options: { name: string; value: string }[] = [],
  userId = "user-1"
) {
  return {
    id: "inter-1",
    application_id: "1581410778932846678",
    type: 2,
    token: "interaction-token-abc",
    guild_id: "1580443029112754267",
    channel_id: "1581236795163676722",
    member: { user: { id: userId } },
    data: {
      name: "clawdy",
      options: [{ name: subcommand, type: 1, options }],
    },
  };
}

describe("discord interactions endpoint", () => {
  it("answers a signed PING with PONG", async () => {
    const { res, json } = await post({ id: "1", type: 1 });
    expect(res.status).toBe(200);
    expect(json).toEqual({ type: 1 });
  });

  it("rejects a bad signature with 401 and no body leak", async () => {
    const body = { id: "1", type: 1, secret: "do-not-echo" };
    const raw = JSON.stringify(body);
    const badSignature = await sign(TIMESTAMP, raw + "tampered");
    const { res, json } = await post(body, { signature: badSignature });
    expect(res.status).toBe(401);
    expect(json).toEqual({ error: "invalid request signature" });
    expect(JSON.stringify(json)).not.toContain("do-not-echo");
  });

  it("rejects missing signature headers with 401", async () => {
    const res = await app.fetch(
      new Request("http://clawdyclaw.com/discord/interactions", {
        method: "POST",
        body: JSON.stringify({ type: 1 }),
      }),
      env()
    );
    expect(res.status).toBe(401);
  });

  it("defers a command and enqueues a job with interaction token + channel", async () => {
    const { sent, queue } = fakeQueue();
    const { res, json } = await post(commandInteraction("ask", [{ name: "question", value: "what is up" }]), {
      env: env({ TASK_QUEUE: queue }),
    });
    expect(res.status).toBe(200);
    expect(json).toEqual({ type: 5 });
    expect(sent).toHaveLength(1);
    const job = sent[0] as Record<string, unknown>;
    expect(job.type).toBe("discord.command");
    expect(job.subcommand).toBe("ask");
    expect(job.options).toEqual({ question: "what is up" });
    const interaction = job.interaction as Record<string, unknown>;
    expect(interaction.token).toBe("interaction-token-abc");
    expect(interaction.channelId).toBe("1581236795163676722");
    expect(interaction.userId).toBe("user-1");
  });

  it("rejects owner-only subcommands from non-owners without enqueueing", async () => {
    const { sent, queue } = fakeQueue();
    const { json } = await post(commandInteraction("approvals", [], "someone-else"), {
      env: env({ TASK_QUEUE: queue }),
    });
    expect(json).toMatchObject({ type: 4, data: { flags: 64 } });
    expect(sent).toHaveLength(0);
  });

  it("fails closed on owner-only subcommands while DISCORD_OWNER_ID is unset", async () => {
    const { sent, queue } = fakeQueue();
    const { json } = await post(commandInteraction("vault", [], OWNER_ID), {
      env: env({ DISCORD_OWNER_ID: "", TASK_QUEUE: queue }),
    });
    expect(json).toMatchObject({ type: 4, data: { flags: 64 } });
    expect(sent).toHaveLength(0);
  });

  it("allows the owner to use owner-only subcommands", async () => {
    const { sent, queue } = fakeQueue();
    const { json } = await post(commandInteraction("approvals", [], OWNER_ID), {
      env: env({ TASK_QUEUE: queue }),
    });
    expect(json).toEqual({ type: 5 });
    expect(sent).toHaveLength(1);
  });

  it("answers an unknown command ephemerally", async () => {
    const interaction = commandInteraction("ask");
    interaction.data.name = "not-clawdy";
    const { json } = await post(interaction);
    expect(json).toMatchObject({ type: 4, data: { flags: 64 } });
  });
});
