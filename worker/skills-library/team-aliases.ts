/**
 * Team registry for the skills library.
 *
 * The manifest is the team registry: a skill's team is whatever section the
 * curator filed it under, and the URL org is only a fallback. This module
 * turns those messy headings and org names into stable lowercase ids.
 *
 * Data, not code: add an entry here instead of special-casing a string in the
 * fetch or parse step.
 */

/** Human display name per team id. Extend when a new team appears. */
export const TEAM_DISPLAY: Record<string, string> = {
  anthropic: "Anthropic",
  cloudflare: "Cloudflare",
  brave: "Brave",
  addyosmani: "Addy Osmani (Web Quality)",
  "minimax-ai": "MiniMax",
  apollographql: "Apollo GraphQL",
  auth0: "Auth0",
  "trail-of-bits": "Trail of Bits",
  microsoft: "Microsoft",
  openai: "OpenAI",
  getsentry: "Sentry",
  phuryn: "Paweł Huryn",
  deanpeters: "Dean Peters",
  coreyhaines: "Corey Haines",
  garrytan: "Garry Tan (gstack)",
  flutter: "Flutter",
  supabase: "Supabase",
  stripe: "Stripe",
  hashicorp: "HashiCorp",
  wordpress: "WordPress",
  notion: "Notion",
  "google-labs": "Google Labs",
  "google-gemini": "Google Gemini",
  "google-workspace": "Google Workspace",
  callstack: "CallStack",
  angular: "Angular",
  expo: "Expo",
  "better-auth": "Better Auth",
  tinybird: "Tinybird",
  sanity: "Sanity",
  neon: "Neon",
  clickhouse: "ClickHouse",
  huggingface: "Hugging Face",
  "fal-ai": "fal.ai",
  coderabbit: "CodeRabbit",
  coinbase: "Coinbase",
  datadog: "Datadog Labs",
  firebase: "Firebase",
  browserbase: "Browserbase",
  veniceai: "Venice.ai",
  resend: "Resend",
  mongodb: "MongoDB",
  gsap: "GSAP (GreenSock)",
  duckdb: "DuckDB",
  binance: "Binance",
  figma: "Figma",
  netlify: "Netlify",
  replicate: "Replicate",
  remotion: "Remotion",
  typefully: "Typefully",
  vercel: "Vercel",
  firecrawl: "Firecrawl",
  courier: "Courier",
  composio: "Composio",
  voltagent: "VoltAgent",
  community: "Community",
  other: "Other",
};

/**
 * URL org → team id. The publisher's GitHub/registry org does not always match
 * the id we use, and two spellings of one org would otherwise create two teams
 * (and two slugs) for the same skills.
 */
const ORG_ALIASES: Record<string, string> = {
  anthropics: "anthropic",
  "minimax-ai": "minimax-ai",
  minimax: "minimax-ai",
  callstackincubator: "callstack",
  wordpress: "wordpress",
  "google-labs-code": "google-labs",
  "google-gemini": "google-gemini",
  googleworkspace: "google-workspace",
  makenotion: "notion",
  phuryn: "phuryn",
  getsentry: "getsentry",
  trailofbits: "trail-of-bits",
  "fal-ai-community": "fal-ai",
  realkimbarrett: "kim-barrett",
  garrytan: "garrytan",
  addyosmani: "addyosmani",
  hashicorp: "hashicorp",
  "sanity-io": "sanity",
  tinybirdco: "tinybird",
  composiohq: "composio",
};

/** Section heading aliases, keyed by the cleaned heading. */
const SECTION_ALIASES: Record<string, string> = {
  "official claude": "anthropic",
  claude: "anthropic",
  voltagent: "voltagent",
  angular: "angular",
  composio: "composio",
  supabase: "supabase",
  "google gemini": "google-gemini",
  stripe: "stripe",
  courier: "courier",
  callstack: "callstack",
  "better auth": "better-auth",
  tinybird: "tinybird",
  hashicorp: "hashicorp",
  sanity: "sanity",
  firecrawl: "firecrawl",
  neon: "neon",
  clickhouse: "clickhouse",
  remotion: "remotion",
  replicate: "replicate",
  typefully: "typefully",
  vercel: "vercel",
  cloudflare: "cloudflare",
  netlify: "netlify",
  "google labs stitch": "google-labs",
  "google workspace cli": "google-workspace",
  "hugging face": "huggingface",
  "trail of bits": "trail-of-bits",
  sentry: "getsentry",
  microsoft: "microsoft",
  "fal ai": "fal-ai",
  wordpress: "wordpress",
  openai: "openai",
  figma: "figma",
  "corey haines": "coreyhaines",
  binance: "binance",
  "dean peters": "deanpeters",
  "pawel huryn": "phuryn",
  minimax: "minimax-ai",
  duckdb: "duckdb",
  gsap: "gsap",
  "garry tan gstack": "garrytan",
  notion: "notion",
  resend: "resend",
  "addy osmani": "addyosmani",
  mongodb: "mongodb",
  "kim barrett": "kim-barrett",
  "apollo graphql": "apollographql",
  auth0: "auth0",
  brave: "brave",
  browserbase: "browserbase",
  coderabbit: "coderabbit",
  coinbase: "coinbase",
  "datadog labs": "datadog",
  firebase: "firebase",
  flutter: "flutter",
  "venice ai": "veniceai",
  community: "community",
};

/** Letters NFD does not decompose into base + accent. */
const TRANSLITERATE: Record<string, string> = {
  ł: "l",
  ø: "o",
  đ: "d",
  ß: "ss",
  æ: "ae",
  œ: "oe",
};

function denoise(s: string): string {
  return s
    .replace(/[łøđßæœ]/gi, (c) => TRANSLITERATE[c.toLowerCase()] ?? c)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Lowercase, strip diacritics, drop punctuation-ish noise. */
export function normalizeTeam(team: string): string {
  return denoise(team)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Reduce a curator heading to the words that identify the team. */
function cleanSection(section: string): string {
  return denoise(section)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")     // drop parentheticals
    .replace(/\b(official|skills?|team|for|by|the|security|product manager|product management|marketing|advertising)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Team id from a manifest section heading, e.g.
 *   "Skills by Paweł Huryn" → phuryn
 *   "Skills by - Google Chrome team - Addy Osmani (Web Quality)" → addyosmani
 *   "Skills by HashiCorp Team for Terraform" → hashicorp
 */
export function teamFromSection(section: string): string | null {
  const cleaned = cleanSection(section);
  const direct = SECTION_ALIASES[cleaned];
  if (direct) return direct;

  // A heading may name several orgs; first alias hit wins.
  for (const [needle, team] of Object.entries(SECTION_ALIASES)) {
    if (cleaned.includes(needle)) return team;
  }
  return null;
}

/** Team id from a URL org: https://officialskills.sh/<org>/... */
export function teamFromOrg(org: string): string {
  const normalized = normalizeTeam(org);
  return ORG_ALIASES[normalized] ?? normalized;
}

/** Display name for a team id. */
export function teamDisplay(id: string): string {
  return TEAM_DISPLAY[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
}
