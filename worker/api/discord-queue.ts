/**
 * Task queue consumer for Discord-origin jobs (clawdyclaw-tasks).
 *
 * The interactions endpoint (discord.ts) verifies the signature, answers
 * deferred and enqueues a `discord.command` job carrying the interaction
 * token + channel. This consumer runs the command off Discord's 3-second
 * deadline and posts the result back through the interaction webhook, with
 * the bot-token channel message as the fallback once the token expires.
 *
 * Delivery contract (no silent drops):
 *   - A job that succeeded and was delivered is acked.
 *   - A job that failed transiently (model error, Discord outage, DB down)
 *     is retried; wrangler.jsonc caps that at max_retries=3, then the
 *     platform parks it on clawdyclaw-tasks-dlq.
 *   - A malformed message, or one that is not a Discord job, is acked and
 *     logged: retrying it can never succeed. Studio/API jobs are untouched.
 *   - Every Discord job also gets a `tasks` row (id `DX-<interaction id>`)
 *     so a job that dies in the DLQ is still visible in D1, not lost.
 */

import type { DiscordCommandJob } from "./discord";
import { OWNER_ONLY_SUBCOMMANDS } from "./discord";
import { createTask, getTask, listTasks, updateTaskStatus } from "../db/tasks";
import { execute, type ExecutorContext } from "./executor";
import { replyToInteraction, type DiscordReplyEnv } from "./discord-reply";
import { TOOL_DEFS } from "./tools";
import { loadSkill } from "../skills-library/catalog";

export interface QueueEnv extends DiscordReplyEnv {
  DB: D1Database;
  SESSIONS?: KVNamespace;
  AI?: Ai;
  VAULT_CIPHER_KEY?: string;
  CF_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  DISCORD_APP_ID?: string;
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_OWNER_ID?: string;
  TASK_QUEUE?: Queue;
}

export interface CommandOutcome {
  /** Message posted back to the channel. */
  text: string;
  /** True → the job is retried (and may reach the dead-letter queue). */
  retryable: boolean;
  /** Why it failed, for the task row. Never includes secrets. */
  detail?: string;
}

/** Project contexts the /clawdy project subcommand accepts (brief v1 map). */
export const PROJECT_CONTEXTS = ["clawdyclaw", "dipdesigns", "patchawall", "puppyclaw"] as const;

/** Answer model on the bound Workers AI (same backbone the rest of the Worker uses). */
const ANSWER_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

/** Cached results survive retries (but not the 15-minute interaction token). */
const RESULT_TTL_SECONDS = 60 * 60;

// ── Message parsing ──────────────────────────────────────────────────────────

export type ParsedMessage =
  | { kind: "ignore" }
  | { kind: "invalid"; reason: string }
  | { kind: "job"; job: DiscordCommandJob };

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Classify a queue body. Anything that is not a Discord command belongs to
 * another producer and is ignored; a Discord command missing its interaction
 * identity can never be answered, so it is invalid rather than retryable.
 */
export function parseMessage(body: unknown): ParsedMessage {
  if (!body || typeof body !== "object") return { kind: "invalid", reason: "body is not an object" };
  const b = body as Record<string, unknown>;
  if (b.type !== "discord.command") return { kind: "ignore" };

  const interaction = (b.interaction ?? {}) as Record<string, unknown>;
  const id = str(interaction.id);
  const token = str(interaction.token);
  const applicationId = str(interaction.applicationId);
  const subcommand = str(b.subcommand);
  if (!id || !token || !applicationId) {
    return { kind: "invalid", reason: "discord.command without interaction id/token/applicationId" };
  }
  if (!subcommand) return { kind: "invalid", reason: "discord.command without subcommand" };

  const options = (b.options ?? {}) as Record<string, string | number | boolean>;
  return {
    kind: "job",
    job: {
      type: "discord.command",
      command: str(b.command) ?? "clawdy",
      subcommand,
      options,
      interaction: {
        id,
        token,
        applicationId,
        channelId: str(interaction.channelId),
        guildId: str(interaction.guildId),
        userId: str(interaction.userId),
      },
      createdAt: typeof b.createdAt === "number" ? b.createdAt : Date.now(),
    },
  };
}

// ── Batch consumption ────────────────────────────────────────────────────────

export async function consumeTaskQueue(env: QueueEnv, batch: MessageBatch<unknown>): Promise<void> {
  for (const message of batch.messages) {
    await consumeMessage(env, message);
  }
}

async function consumeMessage(env: QueueEnv, message: Message<unknown>): Promise<void> {
  const parsed = parseMessage(message.body);
  if (parsed.kind === "ignore") {
    // Another producer's job (studio/API). This consumer owns Discord only.
    message.ack();
    return;
  }
  if (parsed.kind === "invalid") {
    console.error(`[queue] dropping malformed message ${message.id}: ${parsed.reason}`);
    message.ack();
    return;
  }

  const job = parsed.job;
  const taskId = `DX-${job.interaction.id}`;

  try {
    const existing = await getTask(env.DB, taskId);
    if (!existing) {
      await createTask(env.DB, {
        id: taskId,
        source: "discord",
        action: `discord.${job.subcommand}`,
        payload: job as unknown as Record<string, unknown>,
      });
    }

    // A retry after a failed delivery must not re-run the command.
    const cached = await readCachedResult(env, job.interaction.id);
    const outcome: CommandOutcome = cached !== null
      ? { text: cached, retryable: false }
      : await runCommand(env, job);
    if (cached === null && !outcome.retryable) {
      await writeCachedResult(env, job.interaction.id, outcome.text);
    }

    const delivery = await replyToInteraction(env, job.interaction, outcome.text);

    if (outcome.retryable || !delivery.ok) {
      const reason = outcome.retryable
        ? `command failed: ${outcome.detail ?? "transient error"}`
        : `delivery failed via ${delivery.via}${delivery.status ? ` (${delivery.status})` : ""}${delivery.error ? `: ${delivery.error}` : ""}`;
      console.warn(`[queue] retry ${taskId} attempt ${message.attempts}: ${reason}`);
      await updateTaskStatus(env.DB, taskId, "failed", reason.slice(0, 500));
      message.retry();
      return;
    }

    await updateTaskStatus(env.DB, taskId, "executed");
    console.log(`[queue] done ${taskId} (${job.subcommand}) via ${delivery.via}`);
    message.ack();
  } catch (e) {
    // Unexpected (DB unavailable, etc.) → retry; the platform moves it to the
    // dead-letter queue after max_retries instead of dropping it.
    console.error(`[queue] error ${taskId}: ${e instanceof Error ? e.message : String(e)}`);
    message.retry();
  }
}

async function readCachedResult(env: QueueEnv, interactionId: string): Promise<string | null> {
  if (!env.SESSIONS) return null;
  return env.SESSIONS.get(`discord:result:${interactionId}`);
}

async function writeCachedResult(env: QueueEnv, interactionId: string, text: string): Promise<void> {
  if (!env.SESSIONS) return;
  await env.SESSIONS.put(`discord:result:${interactionId}`, text, { expirationTtl: RESULT_TTL_SECONDS });
}

// ── Command dispatch ────────────────────────────────────────────────────────

export async function runCommand(env: QueueEnv, job: DiscordCommandJob): Promise<CommandOutcome> {
  const sub = job.subcommand;

  // The endpoint already refuses owner-only subcommands from non-owners; the
  // consumer re-checks because a queue message is trusted input.
  if (OWNER_ONLY_SUBCOMMANDS.has(sub)) {
    const owner = env.DISCORD_OWNER_ID ?? "";
    if (owner.length === 0 || job.interaction.userId !== owner) {
      return { text: "Owner only.", retryable: false };
    }
  }

  switch (sub) {
    case "ask":
      return askCommand(env, job);
    case "tools":
      return toolsCommand();
    case "jobs":
      return jobsCommand(env);
    case "status":
      return statusCommand(env);
    case "project":
      return projectCommand(env, job);
    case "approvals":
      return approvalsCommand(env);
    case "vault":
      return vaultCommand(env);
    case "run":
      return runSkillCommand(env, job);
    case "build":
    case "deploy":
      // Registered in the v1 map but nothing behind them yet: these need the
      // build/deploy surfaces wired, not a guess.
      return {
        text: `/${sub} is registered but not wired yet. Nothing was run.`,
        retryable: false,
      };
    default:
      return { text: `Unknown subcommand: ${sub}`, retryable: false };
  }
}

// ── Run work ────────────────────────────────────────────────────────────────

/**
 * /clawdy run <skill> — load a catalog skill by slug or name for the agent.
 * This is the runtime consumer of worker/skills-library/catalog.ts: the same
 * file the public library shows, read here with its full body.
 */
async function runSkillCommand(env: QueueEnv, job: DiscordCommandJob): Promise<CommandOutcome> {
  const template = String(job.options.template ?? "").trim();
  if (!template) return { text: "Usage: /clawdy run <skill>", retryable: false };

  const skill = await loadSkill(env, template);
  if (!skill) {
    return {
      text: `No skill named "${template}" in the catalog. See the skills library for what is logged.`,
      retryable: false,
    };
  }

  const lines = [
    `Loaded ${skill.slug} (${skill.team})`,
    skill.license !== "unknown" ? `License: ${skill.license}` : "",
    skill.install ? `Install: ${skill.install}` : "",
    skill.whenToUse.length
      ? `When to use:\n${skill.whenToUse.slice(0, 5).map((w) => `- ${w}`).join("\n")}`
      : "",
    skill.requiredKeys.length ? `Needs: ${skill.requiredKeys.join(", ")} (connect in the vault)` : "",
    `${skill.body.length} chars of instructions loaded for the agent.`,
  ].filter(Boolean);
  return { text: lines.join("\n"), retryable: false };
}

async function askCommand(env: QueueEnv, job: DiscordCommandJob): Promise<CommandOutcome> {
  const question = String(job.options.question ?? "").trim();
  if (!question) return { text: "Usage: /clawdy ask <question>", retryable: false };

  const project = await currentProject(env, job.interaction.userId);
  const system = [
    "You are Clawdy, a hermit-shell assistant for the clawdyclaw platform.",
    "Answer briefly and concretely for a Discord channel.",
    project ? `Current project context: ${project}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  // Bound Workers AI first: no extra credential needed at runtime.
  if (env.AI) {
    try {
      const result = (await env.AI.run(ANSWER_MODEL, {
        messages: [
          { role: "system", content: system },
          { role: "user", content: question },
        ],
      })) as { response?: string };
      const text = result.response?.trim();
      if (text) return { text, retryable: false };
      return { text: "The model returned an empty answer. Retrying.", retryable: true, detail: "empty model answer" };
    } catch (e) {
      const detail = e instanceof Error ? e.message : "unknown";
      return {
        text: `Model call failed (${detail}). Retrying.`,
        retryable: true,
        detail: `model call: ${detail}`,
      };
    }
  }

  // No AI binding: fall back to the executor's model path, which uses the
  // caller's vault key (BYOK) or the platform token.
  const result = await execute("model_infer", { provider: "cloudflare", prompt: question }, executorContext(env, job));
  if (!result.ok) {
    const out = (result.output ?? {}) as { error?: string; message?: string };
    return {
      text: `Model call failed: ${out.error ?? "model_infer failed"}${out.message ? ` — ${out.message}` : ""}`,
      retryable: false,
    };
  }
  return { text: answerText(result.output) ?? "No answer returned.", retryable: false };
}

/** Pull the human-readable answer out of whichever inference shape came back. */
export function answerText(output: unknown): string | null {
  if (typeof output === "string") return output;
  if (!output || typeof output !== "object") return null;
  const o = output as Record<string, unknown>;
  const nested = (o.result ?? {}) as Record<string, unknown>;
  const choices = Array.isArray(o.choices) ? (o.choices as Array<{ message?: { content?: unknown } }>) : [];
  const candidates: unknown[] = [o.response, nested.response, choices[0]?.message?.content, o.output];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) return candidate.trim();
  }
  try {
    return JSON.stringify(output);
  } catch {
    return null;
  }
}

function executorContext(env: QueueEnv, job: DiscordCommandJob): ExecutorContext {
  const operator = { sub: `discord:${job.interaction.userId ?? "unknown"}`, email: null };
  return { ...(env as unknown as object), operator } as unknown as ExecutorContext;
}

// ── See state ──────────────────────────────────────────────────────────────

function toolsCommand(): CommandOutcome {
  const lines = TOOL_DEFS.filter((t) => t.mcpName).map(
    (t) => `$${t.x402_price_usd.toFixed(3).padEnd(6)} ${t.mcpName}${t.intercepted ? " [HITL]" : ""}`
  );
  return { text: `MCP tools\n\`\`\`\n${lines.join("\n")}\n\`\`\``, retryable: false };
}

async function jobsCommand(env: QueueEnv): Promise<CommandOutcome> {
  try {
    const recent = await listTasks(env.DB, { limit: 10 });
    if (recent.length === 0) return { text: "No jobs yet.", retryable: false };
    const lines = recent.map((t) => `${t.id.padEnd(18)} ${t.status.padEnd(9)} ${t.action}`);
    return { text: `Recent jobs\n\`\`\`\n${lines.join("\n")}\n\`\`\``, retryable: false };
  } catch {
    return { text: "Could not read the job list. Retrying.", retryable: true, detail: "listTasks failed" };
  }
}

async function statusCommand(env: QueueEnv): Promise<CommandOutcome> {
  try {
    const counts = await env.DB
      .prepare("SELECT status, COUNT(*) AS n FROM tasks GROUP BY status ORDER BY n DESC")
      .all<{ status: string; n: number }>();
    const runs = await env.DB
      .prepare("SELECT tool, ok, created_at FROM executions ORDER BY created_at DESC LIMIT 5")
      .all<{ tool: string; ok: number; created_at: number }>();
    const state = counts.results.map((r) => `${r.status}: ${r.n}`).join(", ") || "empty";
    const lastRuns = runs.results.length
      ? runs.results.map((r) => `${r.tool} ${r.ok ? "ok" : "failed"}`).join(", ")
      : "none yet";
    return {
      text: `Queue\n\`\`\`\nTasks by state: ${state}\nLast runs: ${lastRuns}\n\`\`\``,
      retryable: false,
    };
  } catch {
    return { text: "Could not read queue status. Retrying.", retryable: true, detail: "status query failed" };
  }
}

// ── Projects ──────────────────────────────────────────────────────────────

function projectKey(userId: string | null): string {
  return `discord:project:${userId ?? "unknown"}`;
}

async function currentProject(env: QueueEnv, userId: string | null): Promise<string | null> {
  if (!env.SESSIONS) return null;
  return env.SESSIONS.get(projectKey(userId));
}

async function projectCommand(env: QueueEnv, job: DiscordCommandJob): Promise<CommandOutcome> {
  const name = String(job.options.name ?? "").trim().toLowerCase();
  if (!(PROJECT_CONTEXTS as readonly string[]).includes(name)) {
    return { text: `Unknown project. One of: ${PROJECT_CONTEXTS.join(", ")}`, retryable: false };
  }
  if (env.SESSIONS) {
    await env.SESSIONS.put(projectKey(job.interaction.userId), name, { expirationTtl: 60 * 60 * 24 * 30 });
    return { text: `Project context is now ${name}.`, retryable: false };
  }
  return { text: `Project context: ${name} (not persisted — no session store bound).`, retryable: false };
}

// ── Operator (owner only) ───────────────────────────────────────────────────

async function approvalsCommand(env: QueueEnv): Promise<CommandOutcome> {
  try {
    const pending = await listTasks(env.DB, { status: "pending", limit: 20 });
    if (pending.length === 0) return { text: "No holds awaiting your tap.", retryable: false };
    const lines = pending.map((t) => `${t.id.padEnd(18)} ${t.action}`);
    return { text: `Pending holds\n\`\`\`\n${lines.join("\n")}\n\`\`\``, retryable: false };
  } catch {
    return { text: "Could not read approvals. Retrying.", retryable: true, detail: "approvals query failed" };
  }
}

async function vaultCommand(env: QueueEnv): Promise<CommandOutcome> {
  try {
    // Providers and key health only. Token values never leave the vault.
    const rows = await env.DB
      .prepare(
        "SELECT provider, COUNT(*) AS keys, MAX(expires_at) AS expires_at FROM vault_tokens GROUP BY provider ORDER BY provider"
      )
      .all<{ provider: string; keys: number; expires_at: number | null }>();
    if (rows.results.length === 0) return { text: "No providers connected.", retryable: false };
    const lines = rows.results.map((r) => {
      const expiry = r.expires_at ? `, expires ${new Date(r.expires_at * 1000).toISOString().slice(0, 10)}` : "";
      return `${r.provider}: ${r.keys} key(s)${expiry}`;
    });
    return { text: `Vault\n\`\`\`\n${lines.join("\n")}\n\`\`\``, retryable: false };
  } catch {
    return { text: "Could not read the vault. Retrying.", retryable: true, detail: "vault query failed" };
  }
}
