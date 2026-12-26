/**
 * ClawdyClaw Skills — Parser
 *
 * Responsibilities:
 * - Parse authentic SKILL.md files and legacy flat Markdown files.
 * - Extract structured YAML frontmatter.
 * - Preserve original skill instructions.
 * - Identify publishers from the configured skills directory.
 * - Extract declared sources, installation and requirements.
 *
 * Publication permission and runtime trust are separate
 * review decisions, not parsing decisions.
 */

import { parseDocument } from "yaml";
import { teamFromOrg } from "./team-aliases.ts";

// ── Configuration ──────────────────────────────────────────

const SKILLS_ROOT = "worker/agents/skills/";

const PERMISSIVE_LICENSES = new Set([
  "MIT",
  "MIT-0",
  "Apache-2.0",
  "ISC",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Unlicense",
  "CC0-1.0",
]);

const ENV_KEY_PATTERN = /^[A-Z][A-Z0-9_]{2,}$/;

const SKILL_NAME_PATTERN =
  /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

// ── Interfaces ─────────────────────────────────────────────

export interface SkillEntry {
  slug: string;
  name: string;
  team: string;
  description: string;
  whenToUse: string[];
  install: string | null;
  sourceUrl: string | null;
  license: string;
  bodyPublishable: boolean;
  requiredKeys: string[];
  file: string;
  body: string;
}

export interface PublicSkill
  extends Omit<SkillEntry, "body"> {
  body: string | null;
  bodyNote: string | null;
}

type Metadata = Record<string, unknown>;

// ── Metadata helpers ───────────────────────────────────────

function asRecord(value: unknown): Metadata {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Metadata;
  }

  return {};
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const text = value.trim();

  return text || null;
}

function field(
  record: Metadata,
  key: string
): unknown {
  return Object.prototype.hasOwnProperty.call(
    record,
    key
  )
    ? record[key]
    : undefined;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(asString)
    .filter((item): item is string => item !== null);
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function httpsUrl(value: unknown): string | null {
  const text = asString(value);

  if (!text) return null;

  try {
    const url = new URL(text);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

// ── YAML frontmatter ───────────────────────────────────────

export function splitFrontmatter(
  raw: string
): {
  frontmatter: string;
  body: string;
} {
  const text = raw.replace(/^\uFEFF/, "");

  const opening = text.match(/^---[ \t]*\r?\n/);

  if (!opening) {
    return {
      frontmatter: "",
      body: text,
    };
  }

  const remainder = text.slice(opening[0].length);

  const closing =
    /^---[ \t]*(?:\r?\n|$)/m.exec(remainder);

  if (!closing) {
    throw new Error(
      "Unterminated YAML frontmatter"
    );
  }

  return {
    frontmatter: remainder.slice(0, closing.index),

    body: remainder.slice(
      closing.index + closing[0].length
    ),
  };
}

export function parseFrontmatter(
  frontmatter: string
): Metadata {
  if (!frontmatter.trim()) return {};

  const document = parseDocument(frontmatter, {
    uniqueKeys: true,
  });

  if (document.errors.length > 0) {
    throw new Error(
      "Invalid skill frontmatter: " +
      document.errors
        .map(error => error.message)
        .join("; ")
    );
  }

  const value = document.toJS({
    maxAliasCount: 20,
  });

  if (value === null) return {};

  if (
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new Error(
      "Skill frontmatter must be a YAML mapping"
    );
  }

  return asRecord(value);
}

export function frontmatterValue(
  frontmatter: string,
  key: string
): string | null {
  return asString(
    field(parseFrontmatter(frontmatter), key)
  );
}

// ── When to use ────────────────────────────────────────────

export function whenToUseFrom(
  body: string
): string[] {
  const lines = body.split(/\r?\n/);

  const results: string[] = [];

  let sectionLevel = 0;
  let fence: string | null = null;

  for (const line of lines) {
    const fenceMatch = line.match(
      /^\s*(`{3,}|~{3,})/
    );

    if (fenceMatch) {
      if (!fence) {
        fence = fenceMatch[1];
      } else if (
        fenceMatch[1][0] === fence[0] &&
        fenceMatch[1].length >= fence.length
      ) {
        fence = null;
      }

      continue;
    }

    if (fence) continue;

    const heading = line.match(
      /^(#{1,6})[ \t]+(.+)$/
    );

    if (heading) {
      const level = heading[1].length;

      const title = heading[2]
        .replace(/\s+#+$/, "")
        .trim();

      if (sectionLevel && level <= sectionLevel) {
        break;
      }

      if (
        !sectionLevel &&
        /^(when(?:\s+to)?\s+use\b|use\s+(?:this\s+)?when\b)/i
          .test(title)
      ) {
        sectionLevel = level;
      }

      continue;
    }

    if (!sectionLevel) continue;

    const item = line.match(
      /^\s*(?:[-*+]|\d+[.)])\s+(.+)$/
    );

    if (item) {
      results.push(item[1].trim());
    }

    if (results.length >= 8) break;
  }

  return unique(results);
}

// ── Installation ───────────────────────────────────────────

export function installFrom(
  body: string
): string | null {
  for (const line of body.split(/\r?\n/)) {
    const match = line.match(
      /(?:^|[\s`])((?:npx|pnpm dlx|bunx)\s+skills\s+add\s+[^`\r\n]+)/
    );

    if (match) {
      return match[1].trim();
    }
  }

  return null;
}

// ── Source identification ─────────────────────────────────

/**
 * Accept explicitly labelled source links.
 *
 * Never select an arbitrary GitHub URL appearing
 * inside an example or reference section.
 */
export function sourceUrlFrom(
  body: string
): string | null {
  for (const line of body.split(/\r?\n/)) {
    const match = line.match(
      /^\s*(?:[-*]\s+)?(?:\*\*)?(?:upstream\s+source|source\s+repository|source)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(?:\[[^\]]+\]\()?<?(https:\/\/[^\s)>`]+)>?/i
    );

    if (!match) continue;

    const url = httpsUrl(match[1]);

    if (url) return url;
  }

  return null;
}

function declaredSource(
  data: Metadata,
  metadata: Metadata,
  body: string
): string | null {
  return (
    httpsUrl(field(data, "source")) ??
    httpsUrl(field(data, "source_url")) ??
    httpsUrl(field(data, "repository")) ??
    httpsUrl(field(metadata, "source")) ??
    httpsUrl(field(metadata, "source_url")) ??
    httpsUrl(field(metadata, "repository")) ??
    sourceUrlFrom(body) ??
    installFrom(body)?.match(/^npx skills add (https:\/\/github\.com\/[\w.-]+\/[\w.-]+)(?:\s|$)/)?.[1] ??
    null
  );
}

// ── Environment requirements ───────────────────────────────

/**
 * Infer possible environment dependencies from
 * documented references.
 *
 * These are candidate requirements, not credentials.
 */
export function requiredKeysFrom(
  body: string
): string[] {
  const keys = new Set<string>();

  const patterns: RegExp[] = [
    /\$\{([A-Z][A-Z0-9_]{2,})\}/g,

    /\bprocess\.env\.([A-Z][A-Z0-9_]{2,})/g,

    /\benv\.([A-Z][A-Z0-9_]{2,})/g,

    /`([A-Z][A-Z0-9_]{2,}_KEY)`/g,
  ];

  for (const pattern of patterns) {
    for (const match of body.matchAll(pattern)) {
      if (ENV_KEY_PATTERN.test(match[1])) {
        keys.add(match[1]);
      }
    }
  }

  return [...keys].sort();
}

function declaredRequirements(
  data: Metadata,
  body: string
): string[] {
  const required = new Set<string>();
  const optional = new Set<string>();

  const inputs = field(data, "inputs");

  if (Array.isArray(inputs)) {
    for (const value of inputs) {
      const input = asRecord(value);

      const name = asString(field(input, "name"));

      if (!name || !ENV_KEY_PATTERN.test(name)) {
        continue;
      }

      if (field(input, "required") === true) {
        required.add(name);
      }

      if (field(input, "required") === false) {
        optional.add(name);
      }
    }
  }

  for (const key of asStringArray(
    field(data, "required_keys")
  )) {
    if (ENV_KEY_PATTERN.test(key)) {
      required.add(key);
    }
  }

  for (const key of requiredKeysFrom(body)) {
    if (!optional.has(key)) {
      required.add(key);
    }
  }

  return [...required].sort();
}

// ── License classification ─────────────────────────────────

/**
 * Recognize exact license identifiers eligible for
 * the initial permissive-license review workflow.
 *
 * This does NOT establish redistribution rights.
 * Applicable licenses, copyright notices and upstream
 * provenance must be verified separately.
 */
export function licenseIsOpen(
  license: string
): boolean {
  return PERMISSIVE_LICENSES.has(license.trim());
}

// ── Publisher and skill identity ───────────────────────────

export function teamFromPath(
  file: string
): string {
  const path = file
    .replace(/\\/g, "/")
    .replace(/^\.\//, "");

  const rootIndex = path.startsWith(SKILLS_ROOT)
    ? 0
    : path.indexOf("/" + SKILLS_ROOT) >= 0
      ? path.indexOf("/" + SKILLS_ROOT) + 1
      : -1;

  if (rootIndex === -1) return "";

  const relative = path.slice(
    rootIndex + SKILLS_ROOT.length
  );

  const parts = relative.split("/");

  if (
    parts.length < 2 ||
    parts.includes("..") ||
    parts.includes("") ||
    parts.includes(".")
  ) {
    return "";
  }

  return teamFromOrg(parts[0]);
}

function skillNameFromPath(
  file: string
): string | null {
  const parts = file
    .replace(/\\/g, "/")
    .split("/");

  const filename = parts[parts.length - 1];

  if (!filename) return null;

  if (filename.toLowerCase() === "skill.md") {
    return parts[parts.length - 2] ?? null;
  }

  return filename.replace(/\.md$/i, "");
}

// ── Skill assembly ─────────────────────────────────────────

export function parseSkill(
  file: string,
  raw: string
): SkillEntry {
  const { frontmatter, body } =
    splitFrontmatter(raw);

  const data = parseFrontmatter(frontmatter);

  const metadata = asRecord(
    field(data, "metadata")
  );

  const name =
    asString(field(data, "name")) ??
    skillNameFromPath(file);

  if (
    !name ||
    !SKILL_NAME_PATTERN.test(name)
  ) {
    throw new Error(
      `Invalid skill name: ${file}`
    );
  }

  const team = teamFromPath(file) || "other";

  const description =
    asString(field(data, "description")) ??
    "";

  const license =
    asString(field(data, "license")) ??
    asString(field(metadata, "license")) ??
    "unknown";

  const whenToUse = unique([
    ...asStringArray(field(data, "when_to_use")),
    ...asStringArray(field(data, "whenToUse")),
    ...whenToUseFrom(body),
  ]);

  const install =
    asString(field(data, "install")) ??
    asString(field(metadata, "install")) ??
    installFrom(body);

  return {
    slug: `${team}/${name}`,

    name,

    team,

    description,

    whenToUse,

    install,

    sourceUrl: declaredSource(
      data,
      metadata,
      body
    ),

    license,

    // The importer must establish review approval.
    bodyPublishable: false,

    requiredKeys: declaredRequirements(
      data,
      body
    ),

    file: file.replace(/\\/g, "/"),

    // No rewriting or AI-generated substitutions.
    body: body.trim(),
  };
}

// ── Public catalog representation ──────────────────────────

export function publicSkill(
  entry: SkillEntry
): PublicSkill {
  const { body, ...metadata } = entry;

  if (entry.bodyPublishable && body.trim()) {
    return {
      ...metadata,
      body,
      bodyNote: null,
    };
  }

  return {
    ...metadata,

    body: null,

    bodyNote: entry.sourceUrl
      ? "Skill body is unavailable. View the upstream source."
      : "Skill body and upstream source require verification.",
  };
}
