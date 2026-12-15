/**
 * Discord reply transport — how a job's result gets back into the channel.
 *
 * Two routes, in order:
 *   1. Interaction webhook (POST /webhooks/{app}/{token}) while the
 *      interaction token is valid (~15 minutes). No bot token needed.
 *   2. Bot-token channel message when the token has expired, which is the
 *      normal case for long jobs. Needs DISCORD_BOT_TOKEN + channel ID.
 *
 * Kept separate from the interactions endpoint (discord.ts) and the queue
 * consumer (discord-queue.ts) so both speak to Discord the same way.
 */

const DISCORD_API = "https://discord.com/api/v10";

export interface DiscordReplyEnv {
  DISCORD_BOT_TOKEN?: string;
}

export interface InteractionRef {
  applicationId: string;
  token: string;
  channelId: string | null;
}

export interface ReplyOutcome {
  ok: boolean;
  /** Which route delivered the message. */
  via: "webhook" | "bot" | "none";
  status?: number;
  error?: string;
}

/** Discord rejects empty or oversized message content. */
export const MAX_CONTENT = 2000;

/** Clip long output to Discord's limit without splitting a code block mid-way. */
export function clipContent(content: string, max = MAX_CONTENT): string {
  if (content.length <= max) return content;
  const ellipsis = "…";
  return content.slice(0, max - ellipsis.length) + ellipsis;
}

function contentBody(content: string) {
  return JSON.stringify({ content: clipContent(content) });
}

async function post(url: string, body: string, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

/**
 * Post a followup through the interaction webhook. `@original` edits the
 * deferred placeholder in place; without it Discord posts a new message.
 */
export async function sendWebhookFollowup(
  interaction: InteractionRef,
  content: string,
  original = true
): Promise<ReplyOutcome> {
  const url = `${DISCORD_API}/webhooks/${interaction.applicationId}/${interaction.token}${original ? "/messages/@original" : ""}`;
  try {
    const method = original ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: contentBody(content),
    });
    return res.ok
      ? { ok: true, via: "webhook", status: res.status }
      : { ok: false, via: "webhook", status: res.status, error: await res.text().catch(() => "") };
  } catch (e) {
    return { ok: false, via: "webhook", error: e instanceof Error ? e.message : "network error" };
  }
}

/** Post a message into a channel as the bot. */
export async function sendChannelMessage(
  env: DiscordReplyEnv,
  channelId: string,
  content: string
): Promise<ReplyOutcome> {
  if (!env.DISCORD_BOT_TOKEN) {
    return { ok: false, via: "none", error: "DISCORD_BOT_TOKEN is not configured" };
  }
  try {
    const res = await post(
      `${DISCORD_API}/channels/${channelId}/messages`,
      contentBody(content),
      { authorization: `Bot ${env.DISCORD_BOT_TOKEN}` }
    );
    return res.ok
      ? { ok: true, via: "bot", status: res.status }
      : { ok: false, via: "bot", status: res.status, error: await res.text().catch(() => "") };
  } catch (e) {
    return { ok: false, via: "bot", error: e instanceof Error ? e.message : "network error" };
  }
}

/**
 * Deliver a result: interaction webhook first (edits the deferred message),
 * bot-token channel message when that token is gone or the channel is known.
 */
export async function replyToInteraction(
  env: DiscordReplyEnv,
  interaction: InteractionRef,
  content: string
): Promise<ReplyOutcome> {
  const first = await sendWebhookFollowup(interaction, content);
  if (first.ok) return first;
  if (interaction.channelId) return sendChannelMessage(env, interaction.channelId, content);
  return first;
}
