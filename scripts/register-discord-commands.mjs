#!/usr/bin/env node
/**
 * Register the /clawdy command tree with Discord (guild-scoped for instant
 * updates during the build; global registration comes later).
 *
 * Zero dependencies. Requires Node.js >= 18.
 *
 *   DISCORD_APP_ID    -> falls back to the value in wrangler.jsonc
 *   DISCORD_GUILD_ID  -> defaults to the clawdy server
 *   DISCORD_BOT_TOKEN -> required unless --dry-run
 *
 * Usage:
 *   node scripts/register-discord-commands.mjs --dry-run   # print payload only
 *   DISCORD_BOT_TOKEN=... node scripts/register-discord-commands.mjs
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const COMMANDS = [
  {
    name: "clawdy",
    description: "Clawdy command center",
    type: 1,
    options: [
      {
        type: 1,
        name: "ask",
        description: "Ask clawdy a question; the answer posts in channel",
        options: [
          { type: 3, name: "question", description: "What to ask", required: true },
        ],
      },
      {
        type: 1,
        name: "build",
        description: "Submit a build job; status follows in a thread",
        options: [
          { type: 3, name: "brief", description: "What to build", required: true },
        ],
      },
      {
        type: 1,
        name: "run",
        description: "Run a catalog template or skill by name",
        options: [
          { type: 3, name: "template", description: "Template or skill name", required: true },
        ],
      },
      { type: 1, name: "status", description: "Queue depth, running jobs, last runs" },
      { type: 1, name: "jobs", description: "Recent jobs with state" },
      { type: 1, name: "tools", description: "MCP tool list with per-call prices" },
      {
        type: 1,
        name: "project",
        description: "Switch project context",
        options: [
          {
            type: 3,
            name: "name",
            description: "clawdyclaw, dipdesigns, patchawall, puppyclaw",
            required: true,
          },
        ],
      },
      { type: 1, name: "deploy", description: "Worker version and domains answering" },
      { type: 1, name: "approvals", description: "Serious-only holds awaiting your tap (owner)" },
      { type: 1, name: "vault", description: "Connected providers and key health (owner)" },
    ],
  },
];

function readAppIdFromWrangler() {
  const here = dirname(fileURLToPath(import.meta.url));
  const config = readFileSync(join(here, "..", "wrangler.jsonc"), "utf8");
  const match = config.match(/"DISCORD_APP_ID"\s*:\s*"(\d+)"/);
  return match ? match[1] : "";
}

const dryRun = process.argv.includes("--dry-run");
const appId = process.env.DISCORD_APP_ID || readAppIdFromWrangler();
const guildId = process.env.DISCORD_GUILD_ID || "1580443029112754267";
const token = process.env.DISCORD_BOT_TOKEN || "";

if (!appId) {
  console.error("Missing DISCORD_APP_ID (env or wrangler.jsonc).");
  process.exit(1);
}

const url = `https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`;

if (dryRun) {
  console.log(`PUT ${url}`);
  console.log(JSON.stringify(COMMANDS, null, 2));
  process.exit(0);
}

if (!token) {
  console.error("Missing DISCORD_BOT_TOKEN (bot token is a secret; never commit it).");
  process.exit(1);
}

const res = await fetch(url, {
  method: "PUT",
  headers: {
    authorization: `Bot ${token}`,
    "content-type": "application/json",
  },
  body: JSON.stringify(COMMANDS),
});

const text = await res.text();
console.log(`HTTP ${res.status}`);
console.log(text);
if (!res.ok) process.exit(1);
