/**
 * Professionals data access.
 *
 * PHASE 3: there is one site model. A professional's site is a `page_builds`
 * row (kind = 'professional') carrying its content in `spec_json`; its domain
 * lives in `domains`, its address in `email_identities`, and its tier-gated
 * blocks in `page_sections`. The public interfaces below are unchanged so the
 * HTTP contract in worker/api/professionals.ts does not move.
 */

import {
  makeId,
  normalizeTld,
  nowSeconds,
  parseJson,
  stringifyJson,
  type ProfessionalTier,
  type ProfessionalStatus,
  type SiteStatus,
} from "../lib/brand";
import { qualifyProfessional } from "../lib/qualify";

export interface Professional {
  id: string;
  owner_sub: string;
  first_name: string;
  last_name: string;
  email: string;
  current_role: string;
  current_company: string | null;
  years_experience: number | null;
  target_role: string;
  target_industry: string | null;
  linkedin_url: string | null;
  resume_url: string | null;
  resume_content: string | null;
  source: string;
  status: ProfessionalStatus;
  tier: ProfessionalTier;
  domain_preference: string | null;
  domain_tld: string;
  domain_custom_tld: string | null;
  professional_email: string | null;
  budget_range: string;
  notes: string | null;
  qualification_score: number;
  qualified_at: number | null;
  created_at: number;
  updated_at: number;
  archived_at: number | null;
}

export interface ProfessionalSite {
  id: string;
  professional_id: string;
  tier: ProfessionalTier;
  status: SiteStatus;
  hero_headline: string | null;
  hero_tagline: string | null;
  about_summary: string | null;
  profile_image_url: string | null;
  domain_name: string | null;
  domain_tld: string;
  domain_status: string;
  domain_registrar: string | null;
  domain_nameservers: unknown;
  site_url: string | null;
  professional_email: string | null;
  email_routing_status: string;
  email_inbound_target: string | null;
  portfolio_items: unknown;
  meta_description: string | null;
  og_title: string | null;
  og_image: string | null;
  submitted_for_review_at: number | null;
  approved_by: string | null;
  approved_at: number | null;
  approval_notes: string | null;
  deployed_at: number | null;
  deployed_by: string | null;
  last_updated_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface SiteSection {
  id: string;
  professional_site_id: string;
  section_type: string;
  tier_minimum: ProfessionalTier;
  content: unknown;
  display_order: number;
  enabled: boolean;
  created_at: number;
}

export interface ProfessionalFilters {
  status?: string;
  tier?: string;
  source?: string;
  createdAfter?: number;
  limit: number;
  offset: number;
}

export interface NewProfessional {
  owner_sub: string;
  first_name: string;
  last_name: string;
  email: string;
  current_role: string;
  current_company: string | null;
  years_experience: number | null;
  target_role: string;
  target_industry: string | null;
  linkedin_url: string | null;
  resume_url: string | null;
  resume_content: string | null;
  source: string;
  status: ProfessionalStatus;
  tier: ProfessionalTier;
  domain_preference: string | null;
  domain_tld: string;
  domain_custom_tld: string | null;
  professional_email: string | null;
  budget_range: string;
  notes: string | null;
  qualification_score: number;
  qualified_at: number | null;
}

// ── spec_json shape for a professional site ─────────────────────────────────

interface SiteSpec {
  kind: "professional_site";
  professional_id: string;
  owner_sub: string;
  tier: ProfessionalTier;
  content: {
    hero_headline: string | null;
    hero_tagline: string | null;
    about_summary: string | null;
    profile_image_url: string | null;
    portfolio_items: unknown;
    site_url: string | null;
    meta_description: string | null;
    og_title: string | null;
    og_image: string | null;
  };
  review: {
    submitted_for_review_at: number | null;
    approved_by: string | null;
    approved_at: number | null;
    approval_notes: string | null;
    deployed_at: number | null;
    deployed_by: string | null;
    last_updated_at: number | null;
    updated_at: number | null;
  };
}

const EMPTY_CONTENT: SiteSpec["content"] = {
  hero_headline: null,
  hero_tagline: null,
  about_summary: null,
  profile_image_url: null,
  portfolio_items: null,
  site_url: null,
  meta_description: null,
  og_title: null,
  og_image: null,
};

const EMPTY_REVIEW: SiteSpec["review"] = {
  submitted_for_review_at: null,
  approved_by: null,
  approved_at: null,
  approval_notes: null,
  deployed_at: null,
  deployed_by: null,
  last_updated_at: null,
  updated_at: null,
};

function readSpec(raw: unknown): SiteSpec {
  const parsed = parseJson<Partial<SiteSpec>>(raw as string, {});
  return {
    kind: "professional_site",
    professional_id: parsed.professional_id ?? "",
    owner_sub: parsed.owner_sub ?? "",
    tier: (parsed.tier as ProfessionalTier) ?? "basic",
    content: { ...EMPTY_CONTENT, ...(parsed.content ?? {}) },
    review: { ...EMPTY_REVIEW, ...(parsed.review ?? {}) },
  };
}

// ── Professional ────────────────────────────────────────────────────────────

/** The person's current site tier, domain tld and address, read from the
 *  unified tables so no value is stored twice. */
async function derivedFields(
  db: D1Database,
  row: Omit<Professional, "tier" | "domain_tld" | "professional_email">,
): Promise<{ tier: ProfessionalTier; domain_tld: string; professional_email: string | null }> {
  const site = await db
    .prepare(
      `SELECT spec_json FROM page_builds
        WHERE kind = 'professional' AND json_extract(spec_json, '$.professional_id') = ?
        ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(row.id)
    .first<{ spec_json: string }>();
  const domain = await db
    .prepare(`SELECT tld FROM domains WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(row.owner_sub)
    .first<{ tld: string }>();
  const email = await db
    .prepare(`SELECT address FROM email_identities WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(row.owner_sub)
    .first<{ address: string }>();

  // Before any site exists there is no stored tier. Recompute the same
  // recommendation the create path made, from fields the person still carries,
  // so the pre-site response is unchanged.
  const tier: ProfessionalTier = site
    ? readSpec(site.spec_json).tier
    : qualifyProfessional({
        current_role: row.current_role,
        target_role: row.target_role,
        years_experience: row.years_experience ?? 0,
        source: row.source,
        budget_range: row.budget_range,
      }).tier_recommendation;

  return {
    tier,
    domain_tld: domain?.tld ?? ".com",
    professional_email: email?.address ?? null,
  };
}

async function enrich(db: D1Database, row: Omit<Professional, "tier" | "domain_tld" | "professional_email">): Promise<Professional> {
  const derived = await derivedFields(db, row);
  return { ...row, ...derived };
}

const PROFESSIONAL_COLUMNS = `id, owner_sub, first_name, last_name, email, current_role, current_company,
  years_experience, target_role, target_industry, linkedin_url, resume_url, resume_content, source, status,
  domain_preference, domain_custom_tld, budget_range, notes, qualification_score, qualified_at,
  created_at, updated_at, archived_at`;

type ProfessionalRow = Omit<Professional, "tier" | "domain_tld" | "professional_email">;

export async function createProfessional(db: D1Database, input: NewProfessional): Promise<Professional> {
  const id = makeId("prof");
  const now = nowSeconds();
  await db
    .prepare(
      `INSERT INTO professionals (
        id, owner_sub, first_name, last_name, email, current_role, current_company,
        years_experience, target_role, target_industry, linkedin_url, resume_url,
        resume_content, source, status, domain_preference, domain_custom_tld,
        budget_range, notes, qualification_score, qualified_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.owner_sub,
      input.first_name,
      input.last_name,
      input.email,
      input.current_role,
      input.current_company,
      input.years_experience,
      input.target_role,
      input.target_industry,
      input.linkedin_url,
      input.resume_url,
      input.resume_content,
      input.source,
      input.status,
      input.domain_preference,
      input.domain_custom_tld,
      input.budget_range,
      input.notes,
      input.qualification_score,
      input.qualified_at,
      now,
      now,
    )
    .run();

  // The chosen domain (name + tld) exists as a domain row before any site does;
  // domains.page_id is nullable for exactly this. A site later links its own.
  await db
    .prepare(
      `INSERT INTO domains (id, owner_sub, hostname, tld, status, registrar, nameservers, page_id, created_at)
       VALUES (?, ?, ?, ?, 'checking', NULL, NULL, NULL, ?)`,
    )
    .bind(makeId("domain"), input.owner_sub, input.domain_preference, normalizeTld(input.domain_tld), now)
    .run();

  if (input.professional_email) {
    await upsertEmailIdentity(db, input.owner_sub, input.professional_email, null, "pending");
  }
  return (await getProfessional(db, id, input.owner_sub))!;
}

export async function getProfessional(
  db: D1Database,
  id: string,
  ownerSub: string,
): Promise<Professional | null> {
  const row = await db
    .prepare(`SELECT ${PROFESSIONAL_COLUMNS} FROM professionals WHERE id = ? AND owner_sub = ?`)
    .bind(id, ownerSub)
    .first<ProfessionalRow>();
  return row ? enrich(db, row) : null;
}

export async function getProfessionalById(db: D1Database, id: string): Promise<Professional | null> {
  const row = await db
    .prepare(`SELECT ${PROFESSIONAL_COLUMNS} FROM professionals WHERE id = ?`)
    .bind(id)
    .first<ProfessionalRow>();
  return row ? enrich(db, row) : null;
}

export async function listProfessionals(
  db: D1Database,
  ownerSub: string,
  filters: ProfessionalFilters,
): Promise<Professional[]> {
  const clauses = ["owner_sub = ?", "archived_at IS NULL"];
  const binds: unknown[] = [ownerSub];
  if (filters.status) {
    clauses.push("status = ?");
    binds.push(filters.status);
  }
  if (filters.source) {
    clauses.push("source = ?");
    binds.push(filters.source);
  }
  if (filters.createdAfter !== undefined) {
    clauses.push("created_at >= ?");
    binds.push(filters.createdAfter);
  }
  const result = await db
    .prepare(
      `SELECT ${PROFESSIONAL_COLUMNS} FROM professionals WHERE ${clauses.join(" AND ")}
       ORDER BY created_at DESC`,
    )
    .bind(...binds)
    .all<ProfessionalRow>();

  let rows = await Promise.all(result.results.map((row) => enrich(db, row)));
  // tier now lives on the site, so it is filtered after enrichment.
  if (filters.tier) rows = rows.filter((row) => row.tier === filters.tier);
  return rows.slice(filters.offset, filters.offset + filters.limit);
}

const PROFESSIONAL_UPDATE_FIELDS = new Set([
  "first_name",
  "last_name",
  "email",
  "current_role",
  "current_company",
  "years_experience",
  "target_role",
  "target_industry",
  "linkedin_url",
  "resume_url",
  "resume_content",
  "source",
  "status",
  "domain_preference",
  "domain_custom_tld",
  "budget_range",
  "notes",
]);

export async function updateProfessional(
  db: D1Database,
  id: string,
  ownerSub: string,
  updates: Record<string, unknown>,
): Promise<Professional | null> {
  // The de-duplicated fields are routed to the table that now owns them.
  if (typeof updates.tier === "string") {
    await updateLatestSiteSpec(db, id, (spec) => {
      spec.tier = updates.tier as ProfessionalTier;
    });
  }
  if (typeof updates.domain_tld === "string") {
    await db
      .prepare(
        `UPDATE domains SET tld = ?
          WHERE id = (SELECT id FROM domains WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1)`,
      )
      .bind(normalizeTld(updates.domain_tld), ownerSub)
      .run();
  }
  if (updates.professional_email !== undefined) {
    const address = updates.professional_email;
    if (address === null) {
      await db
        .prepare(
          `DELETE FROM email_identities
            WHERE id = (SELECT id FROM email_identities WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1)`,
        )
        .bind(ownerSub)
        .run();
    } else if (typeof address === "string") {
      await upsertEmailIdentity(db, ownerSub, address, null, "pending");
    }
  }

  const columns: string[] = [];
  const binds: unknown[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (!PROFESSIONAL_UPDATE_FIELDS.has(key)) continue;
    columns.push(`${key} = ?`);
    binds.push(value);
  }
  if (columns.length > 0) {
    const now = nowSeconds();
    await db
      .prepare(
        `UPDATE professionals SET ${columns.join(", ")}, updated_at = ? WHERE id = ? AND owner_sub = ?`,
      )
      .bind(...binds, now, id, ownerSub)
      .run();
  }
  return getProfessional(db, id, ownerSub);
}

export async function archiveProfessional(
  db: D1Database,
  id: string,
  ownerSub: string,
): Promise<number | null> {
  const professional = await getProfessional(db, id, ownerSub);
  if (!professional) return null;
  const now = nowSeconds();
  await db.batch([
    db
      .prepare(
        `UPDATE professionals SET status = 'cancelled', archived_at = ?, updated_at = ?
         WHERE id = ? AND owner_sub = ?`,
      )
      .bind(now, now, id, ownerSub),
    db
      .prepare(
        `UPDATE page_builds SET status = 'archived'
          WHERE kind = 'professional' AND json_extract(spec_json, '$.professional_id') = ?`,
      )
      .bind(id),
    db
      .prepare(
        `UPDATE campaign_leads SET sequence_status = 'stopped', stop_reason = 'professional_archived', updated_at = ?
         WHERE professional_id = ?`,
      )
      .bind(now, id),
    db
      .prepare(
        `UPDATE professional_subscriptions SET status = 'cancelled', cancel_reason = 'professional_archived', cancelled_at = ?, updated_at = ?
         WHERE professional_id = ?`,
      )
      .bind(now, now, id),
  ]);
  return now;
}

// ── Site (a page_builds row) ────────────────────────────────────────────────

async function loadSiteRow(
  db: D1Database,
  id: string,
  ownerSub: string,
): Promise<{ row: Record<string, unknown>; spec: SiteSpec } | null> {
  const row = await db
    .prepare(`SELECT * FROM page_builds WHERE id = ? AND kind = 'professional'`)
    .bind(id)
    .first<Record<string, unknown>>();
  if (!row) return null;
  const spec = readSpec(row.spec_json);
  const owner = await db
    .prepare(`SELECT owner_sub, archived_at FROM professionals WHERE id = ?`)
    .bind(spec.professional_id)
    .first<{ owner_sub: string; archived_at: number | null }>();
  if (!owner || owner.owner_sub !== ownerSub || owner.archived_at !== null) return null;
  return { row, spec };
}

async function assembleSite(db: D1Database, row: Record<string, unknown>, spec: SiteSpec): Promise<ProfessionalSite> {
  const id = String(row.id);
  const domain = await db
    .prepare(`SELECT * FROM domains WHERE page_id = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(id)
    .first<Record<string, unknown>>();
  const email = await db
    .prepare(`SELECT * FROM email_identities WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(spec.owner_sub)
    .first<Record<string, unknown>>();

  return {
    id,
    professional_id: spec.professional_id,
    tier: spec.tier,
    status: String(row.status) as SiteStatus,
    hero_headline: spec.content.hero_headline,
    hero_tagline: spec.content.hero_tagline,
    about_summary: spec.content.about_summary,
    profile_image_url: spec.content.profile_image_url,
    domain_name: (domain?.hostname as string | null) ?? null,
    domain_tld: (domain?.tld as string | null) ?? ".com",
    domain_status: (domain?.status as string | null) ?? "checking",
    domain_registrar: (domain?.registrar as string | null) ?? null,
    domain_nameservers: parseJson<unknown>(domain?.nameservers as string | null, null),
    site_url: spec.content.site_url,
    professional_email: (email?.address as string | null) ?? null,
    email_routing_status: (email?.routing_status as string | null) ?? "pending",
    email_inbound_target: (email?.inbound_target as string | null) ?? null,
    portfolio_items: spec.content.portfolio_items,
    meta_description: spec.content.meta_description,
    og_title: spec.content.og_title,
    og_image: spec.content.og_image,
    submitted_for_review_at: spec.review.submitted_for_review_at,
    approved_by: spec.review.approved_by,
    approved_at: spec.review.approved_at,
    approval_notes: spec.review.approval_notes,
    deployed_at: spec.review.deployed_at,
    deployed_by: spec.review.deployed_by,
    last_updated_at: spec.review.last_updated_at,
    created_at: Number(row.created_at),
    updated_at: spec.review.updated_at ?? Number(row.created_at),
  };
}

async function saveSpec(db: D1Database, id: string, spec: SiteSpec, status?: string): Promise<void> {
  if (status !== undefined) {
    await db
      .prepare(`UPDATE page_builds SET spec_json = ?, status = ? WHERE id = ?`)
      .bind(JSON.stringify(spec), status, id)
      .run();
  } else {
    await db
      .prepare(`UPDATE page_builds SET spec_json = ? WHERE id = ?`)
      .bind(JSON.stringify(spec), id)
      .run();
  }
}

async function updateLatestSiteSpec(db: D1Database, professionalId: string, mutate: (spec: SiteSpec) => void): Promise<void> {
  const row = await db
    .prepare(
      `SELECT id, spec_json FROM page_builds
        WHERE kind = 'professional' AND json_extract(spec_json, '$.professional_id') = ?
        ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(professionalId)
    .first<{ id: string; spec_json: string }>();
  if (!row) return;
  const spec = readSpec(row.spec_json);
  mutate(spec);
  await saveSpec(db, row.id, spec);
}

export async function listProfessionalSites(
  db: D1Database,
  professionalId: string,
  ownerSub: string,
): Promise<ProfessionalSite[]> {
  const rows = await db
    .prepare(
      `SELECT pb.* FROM page_builds pb
        JOIN professionals p ON p.id = json_extract(pb.spec_json, '$.professional_id')
        WHERE pb.kind = 'professional' AND json_extract(pb.spec_json, '$.professional_id') = ?
          AND p.owner_sub = ? AND p.archived_at IS NULL
        ORDER BY pb.created_at DESC`,
    )
    .bind(professionalId, ownerSub)
    .all<Record<string, unknown>>();
  return Promise.all(rows.results.map((row) => assembleSite(db, row, readSpec(row.spec_json))));
}

export async function getProfessionalSite(
  db: D1Database,
  id: string,
  ownerSub: string,
): Promise<ProfessionalSite | null> {
  const loaded = await loadSiteRow(db, id, ownerSub);
  return loaded ? assembleSite(db, loaded.row, loaded.spec) : null;
}

export async function createProfessionalSite(
  db: D1Database,
  professional: Professional,
  domainName: string | null,
  domainTld: string,
): Promise<ProfessionalSite> {
  const id = makeId("site");
  const now = nowSeconds();
  const title = `${professional.first_name} ${professional.last_name}`.trim();
  const spec: SiteSpec = {
    kind: "professional_site",
    professional_id: professional.id,
    owner_sub: professional.owner_sub,
    tier: professional.tier,
    content: { ...EMPTY_CONTENT },
    review: { ...EMPTY_REVIEW, last_updated_at: now, updated_at: now },
  };

  await db
    .prepare(
      `INSERT INTO page_builds (id, slug, kind, status, title, brand, agent_name, spec_json, html,
        created_at, built_at, published_at, price_micros, sold_count, revenue_micros)
       VALUES (?, ?, 'professional', 'draft', ?, NULL, NULL, ?, NULL, ?, NULL, NULL, 0, 0, 0)`,
    )
    .bind(id, id, title, JSON.stringify(spec), now)
    .run();

  await db
    .prepare(
      `INSERT INTO domains (id, owner_sub, hostname, tld, status, registrar, nameservers, page_id, created_at)
       VALUES (?, ?, ?, ?, 'checking', NULL, NULL, ?, ?)`,
    )
    .bind(makeId("domain"), professional.owner_sub, domainName, normalizeTld(domainTld), id, now)
    .run();

  return (await getProfessionalSite(db, id, professional.owner_sub))!;
}

const SITE_CONTENT_FIELDS = new Set([
  "hero_headline",
  "hero_tagline",
  "about_summary",
  "profile_image_url",
  "site_url",
  "meta_description",
  "og_title",
  "og_image",
]);
const SITE_DOMAIN_FIELDS = new Set(["domain_name", "domain_tld", "domain_status", "domain_registrar", "domain_nameservers"]);
const SITE_EMAIL_FIELDS = new Set(["professional_email", "email_routing_status", "email_inbound_target"]);

export async function updateProfessionalSite(
  db: D1Database,
  id: string,
  ownerSub: string,
  updates: Record<string, unknown>,
): Promise<ProfessionalSite | null> {
  const loaded = await loadSiteRow(db, id, ownerSub);
  if (!loaded) return null;
  const { spec } = loaded;
  const now = nowSeconds();

  for (const [key, value] of Object.entries(updates)) {
    if (SITE_CONTENT_FIELDS.has(key)) {
      (spec.content as Record<string, unknown>)[key] = value;
    } else if (key === "portfolio_items") {
      spec.content.portfolio_items = value;
    } else if (SITE_DOMAIN_FIELDS.has(key)) {
      await updateDomain(db, id, ownerSub, key, value);
    } else if (SITE_EMAIL_FIELDS.has(key)) {
      const email = await db
        .prepare(`SELECT * FROM email_identities WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1`)
        .bind(spec.owner_sub)
        .first<Record<string, unknown>>();
      if (email) {
        const column = key === "professional_email" ? "address" : key === "email_routing_status" ? "routing_status" : "inbound_target";
        await db
          .prepare(`UPDATE email_identities SET ${column} = ? WHERE id = ?`)
          .bind(value, email.id)
          .run();
      } else if (key === "professional_email" && typeof value === "string") {
        await upsertEmailIdentity(db, spec.owner_sub, value, null, "pending");
      }
    }
  }

  spec.review.last_updated_at = now;
  spec.review.updated_at = now;
  await saveSpec(db, id, spec);
  return getProfessionalSite(db, id, ownerSub);
}

async function updateDomain(
  db: D1Database,
  pageId: string,
  ownerSub: string,
  key: string,
  value: unknown,
): Promise<void> {
  const column = key === "domain_name" ? "hostname" : key === "domain_nameservers" ? "nameservers" : key.replace("domain_", "");
  const stored = key === "domain_tld" ? normalizeTld(value) : key === "domain_nameservers" ? stringifyJson(value) : value;
  const existing = await db
    .prepare(`SELECT id FROM domains WHERE page_id = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(pageId)
    .first<{ id: string }>();
  if (existing) {
    await db.prepare(`UPDATE domains SET ${column} = ? WHERE id = ?`).bind(stored, existing.id).run();
  } else {
    await db
      .prepare(
        `INSERT INTO domains (id, owner_sub, ${column}, page_id, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(makeId("domain"), ownerSub, stored, pageId, nowSeconds())
      .run();
  }
}

export async function setSiteReviewState(
  db: D1Database,
  id: string,
  ownerSub: string,
  state: "awaiting_approval" | "approved" | "draft",
  actorSub: string,
  note: string | null,
): Promise<ProfessionalSite | null> {
  const loaded = await loadSiteRow(db, id, ownerSub);
  if (!loaded) return null;
  const { spec } = loaded;
  const now = nowSeconds();

  if (state === "awaiting_approval") {
    spec.review.submitted_for_review_at = now;
    spec.review.approved_by = null;
    spec.review.approved_at = null;
  } else if (state === "approved") {
    spec.review.approved_by = actorSub;
    spec.review.approved_at = now;
    spec.review.approval_notes = note;
  } else {
    spec.review.approved_by = null;
    spec.review.approved_at = null;
    spec.review.approval_notes = note;
  }
  spec.review.last_updated_at = now;
  spec.review.updated_at = now;
  await saveSpec(db, id, spec, state);
  return getProfessionalSite(db, id, ownerSub);
}

export async function setSiteDomain(
  db: D1Database,
  id: string,
  ownerSub: string,
  domainName: string,
  tld: string,
  status: "available" | "reserved" | "failed",
  registrar: string | null,
): Promise<ProfessionalSite | null> {
  const loaded = await loadSiteRow(db, id, ownerSub);
  if (!loaded) return null;
  const existing = await db
    .prepare(`SELECT id FROM domains WHERE page_id = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(id)
    .first<{ id: string }>();
  if (existing) {
    await db
      .prepare(`UPDATE domains SET hostname = ?, tld = ?, status = ?, registrar = ? WHERE id = ?`)
      .bind(domainName, normalizeTld(tld), status, registrar, existing.id)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO domains (id, owner_sub, hostname, tld, status, registrar, page_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(makeId("domain"), loaded.spec.owner_sub, domainName, normalizeTld(tld), status, registrar, id, nowSeconds())
      .run();
  }
  await touchSite(db, id, loaded.spec);
  return getProfessionalSite(db, id, ownerSub);
}

export async function setSiteEmailRouting(
  db: D1Database,
  id: string,
  ownerSub: string,
  email: string,
  inboundTarget: string,
  status: "pending" | "configured" | "failed",
): Promise<ProfessionalSite | null> {
  const loaded = await loadSiteRow(db, id, ownerSub);
  if (!loaded) return null;
  await upsertEmailIdentity(db, loaded.spec.owner_sub, email, inboundTarget, status);
  await touchSite(db, id, loaded.spec);
  return getProfessionalSite(db, id, ownerSub);
}

async function touchSite(db: D1Database, id: string, spec: SiteSpec): Promise<void> {
  const now = nowSeconds();
  spec.review.last_updated_at = now;
  spec.review.updated_at = now;
  await saveSpec(db, id, spec);
}

async function upsertEmailIdentity(
  db: D1Database,
  ownerSub: string,
  address: string,
  inboundTarget: string | null,
  status: "pending" | "configured" | "failed",
): Promise<void> {
  const existing = await db
    .prepare(`SELECT id FROM email_identities WHERE owner_sub = ? ORDER BY created_at DESC LIMIT 1`)
    .bind(ownerSub)
    .first<{ id: string }>();
  if (existing) {
    await db
      .prepare(`UPDATE email_identities SET address = ?, inbound_target = ?, routing_status = ? WHERE id = ?`)
      .bind(address, inboundTarget, status, existing.id)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO email_identities (id, owner_sub, address, routing_status, inbound_target, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(makeId("email"), ownerSub, address, status, inboundTarget, nowSeconds())
      .run();
  }
}

export async function listSiteSections(
  db: D1Database,
  siteId: string,
  ownerSub: string,
): Promise<SiteSection[]> {
  const result = await db
    .prepare(
      `SELECT sec.* FROM page_sections sec
        JOIN page_builds pb ON pb.id = sec.page_id
        JOIN professionals p ON p.id = json_extract(pb.spec_json, '$.professional_id')
        WHERE sec.page_id = ? AND p.owner_sub = ? AND p.archived_at IS NULL
        ORDER BY sec.display_order ASC`,
    )
    .bind(siteId, ownerSub)
    .all<Record<string, unknown>>();
  return result.results.map((row) => ({
    id: String(row.id),
    professional_site_id: String(row.page_id),
    section_type: String(row.section_type),
    tier_minimum: row.tier_minimum as ProfessionalTier,
    content: parseJson<unknown>(row.content as string | null, {}),
    display_order: Number(row.display_order),
    enabled: Boolean(row.enabled),
    created_at: Number(row.created_at),
  }));
}

export async function listSubscriptions(
  db: D1Database,
  professionalId: string,
  ownerSub: string,
): Promise<unknown[]> {
  const result = await db
    .prepare(
      `SELECT sub.* FROM professional_subscriptions sub
       JOIN professionals p ON p.id = sub.professional_id
       WHERE sub.professional_id = ? AND p.owner_sub = ? AND p.archived_at IS NULL
       ORDER BY sub.created_at DESC`,
    )
    .bind(professionalId, ownerSub)
    .all();
  return result.results;
}

export async function seedSiteSections(
  db: D1Database,
  siteId: string,
  seeds: { section_type: string; tier_minimum: ProfessionalTier; content: string; display_order: number }[],
): Promise<void> {
  if (seeds.length === 0) return;
  const now = nowSeconds();
  await db.batch(
    seeds.map((seed) =>
      db
        .prepare(
          `INSERT INTO page_sections
            (id, page_id, section_type, tier_minimum, content, display_order, enabled, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        )
        .bind(makeId("sec"), siteId, seed.section_type, seed.tier_minimum, seed.content, seed.display_order, now),
    ),
  );
}

export async function replaceSiteSections(
  db: D1Database,
  siteId: string,
  ownerSub: string,
  sections: { section_type: string; tier_minimum: ProfessionalTier; content: string; display_order: number }[],
): Promise<SiteSection[] | null> {
  const site = await getProfessionalSite(db, siteId, ownerSub);
  if (!site) return null;
  const now = nowSeconds();
  const statements = [db.prepare(`DELETE FROM page_sections WHERE page_id = ?`).bind(siteId)];
  for (const section of sections) {
    statements.push(
      db
        .prepare(
          `INSERT INTO page_sections
            (id, page_id, section_type, tier_minimum, content, display_order, enabled, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        )
        .bind(makeId("sec"), siteId, section.section_type, section.tier_minimum, section.content, section.display_order, now),
    );
  }
  await db.batch(statements);
  return listSiteSections(db, siteId, ownerSub);
}
