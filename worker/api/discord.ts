/**
 * Discord Interactions — POST /discord/interactions
 *
 * Receives slash commands from the clawdy Discord app, verifies every
 * request's Ed25519 signature with native WebCrypto (no SDK dependency),
 * answers PING with PONG, and defers application commands to the task
 * queue. No model or tool work ever runs inline in the first response:
 * the handler answers deferred (type 5) and the queue consumer posts the
 * result back through the interaction webhook.
 */

import { Hono } from "hono";

export interface DiscordEnv {
  DISCORD_APP_ID?: string;
  DISCORD_PUBLIC_KEY?: string;
  /** Owner's Discord user ID. Operator subcommands fail closed while unset. */
  DISCORD_OWNER_ID?: string;
  TASK_QUEUE?: Queue;
}

/** Queue message shape for Discord-origin jobs (consumed in Phase 3). */
export interface DiscordCommandJob {
  type: "discord.command";
  command: string;
  subcommand: string;
  options: Record<string, string | number | boolean>;
  interaction: {
    id: string;
    token: string;
    applicationId: string;
    channelId: string | null;
    guildId: string | null;
    userId: string | null;
  };
  createdAt: number;
}

/** Subcommands that only the owner may invoke. */
export const OWNER_ONLY_SUBCOMMANDS = new Set(["approvals", "vault"]);

const INTERACTION_PING = 1;
const INTERACTION_APPLICATION_COMMAND = 2;

const RESPONSE_PONG = 1;
const RESPONSE_CHANNEL_MESSAGE = 4;
const RESPONSE_DEFERRED = 5;
const FLAG_EPHEMERAL = 64;

interface DiscordOption {
  name: string;
  type: number;
  value?: string | number | boolean;
  options?: DiscordOption[];
}

interface DiscordInteraction {
  id: string;
  application_id: string;
  type: number;
  token: string;
  guild_id?: string;
  channel_id?: string;
  member?: { user?: { id?: string } };
  user?: { id?: string };
  data?: { name?: string; options?: DiscordOption[] };
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length === 0 || hex.length % 2 !== 0) return null;
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Verify X-Signature-Ed25519 over `${timestamp}${rawBody}` against the
 * app's public key. Fails closed on anything malformed.
 */
export async function verifyDiscordSignature(
  publicKeyHex: string,
  signatureHex: string,
  timestamp: string,
  rawBody: string
): Promise<boolean> {
  try {
    const keyBytes = hexToBytes(publicKeyHex);
    const sigBytes = hexToBytes(signatureHex);
    if (!keyBytes || !sigBytes || timestamp.length === 0) return false;
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      sigBytes,
      new TextEncoder().encode(timestamp + rawBody)
    );
  } catch {
    return false;
  }
}

function ephemeral(content: string) {
  return {
    type: RESPONSE_CHANNEL_MESSAGE,
    data: { content, flags: FLAG_EPHEMERAL },
  };
}

function invokerId(interaction: DiscordInteraction): string | null {
  return interaction.member?.user?.id ?? interaction.user?.id ?? null;
}

function collectOptions(options: DiscordOption[] | undefined): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const option of options ?? []) {
    if (option.value !== undefined) out[option.name] = option.value;
  }
  return out;
}

const discord = new Hono<{ Bindings: DiscordEnv }>();

discord.post("/interactions", async (c) => {
  const signature = c.req.header("x-signature-ed25519") ?? "";
  const timestamp = c.req.header("x-signature-timestamp") ?? "";
  const publicKey = c.env.DISCORD_PUBLIC_KEY ?? "";

  // Raw body before parsing: the signature covers the exact bytes sent.
  const rawBody = await c.req.text();

  const valid =
    signature.length > 0 &&
    timestamp.length > 0 &&
    publicKey.length > 0 &&
    (await verifyDiscordSignature(publicKey, signature, timestamp, rawBody));
  if (!valid) {
    // Discord answers must never echo request content on a failed check.
    return c.json({ error: "invalid request signature" }, 401);
  }

  let interaction: DiscordInteraction;
  try {
    interaction = JSON.parse(rawBody) as DiscordInteraction;
  } catch {
    return c.json({ error: "invalid payload" }, 400);
  }

  // Endpoint validation handshake.
  if (interaction.type === INTERACTION_PING) {
    return c.json({ type: RESPONSE_PONG });
  }

  if (interaction.type !== INTERACTION_APPLICATION_COMMAND) {
    return c.json(ephemeral("This interaction is not supported."));
  }

  const commandName = interaction.data?.name ?? "";
  if (commandName !== "clawdy") {
    return c.json(ephemeral(`Unknown command: ${commandName}`));
  }

  const sub = interaction.data?.options?.[0];
  const subcommand = sub?.name ?? "";
  if (subcommand.length === 0) {
    return c.json(ephemeral("Missing subcommand."));
  }

  const userId = invokerId(interaction);
  if (OWNER_ONLY_SUBCOMMANDS.has(subcommand)) {
    const ownerId = c.env.DISCORD_OWNER_ID ?? "";
    if (ownerId.length === 0 || userId !== ownerId) {
      return c.json(ephemeral("Owner only."));
    }
  }

  if (!c.env.TASK_QUEUE) {
    return c.json(ephemeral("Task queue is not configured."));
  }

  const job: DiscordCommandJob = {
    type: "discord.command",
    command: commandName,
    subcommand,
    options: collectOptions(sub?.options),
    interaction: {
      id: interaction.id,
      token: interaction.token,
      applicationId: interaction.application_id,
      channelId: interaction.channel_id ?? null,
      guildId: interaction.guild_id ?? null,
      userId,
    },
    createdAt: Date.now(),
  };

  try {
    await c.env.TASK_QUEUE.send(job);
  } catch {
    return c.json(ephemeral("Could not queue the job. Try again."));
  }

  // Acknowledge inside Discord's 3-second deadline; the consumer follows up.
  return c.json({ type: RESPONSE_DEFERRED });
});

export default discord;
