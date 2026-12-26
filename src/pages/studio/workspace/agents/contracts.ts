/** Client-facing views only. The Worker must enforce tenancy, permissions,
 * skill availability, version pinning and inbox ownership independently. */
export type SkillRef = { slug: string; version: string };
export type CatalogSkill = SkillRef & {
  title: string;
  publisher: string;
  description?: string;
  executable: boolean;
};
export type AgentDraft = {
  id?: string;
  name: string;
  purpose: string;
  instructions: string;
  skills: SkillRef[];
};
export type AgentProfile = AgentDraft & {
  id: string;
  status: "draft" | "active" | "paused";
  updatedAt: string;
};
export type InboxView = {
  id: string;
  agentId: string;
  address: string;
  status: "active" | "pending" | "disabled" | "error";
  lastDeliveryAt?: string;
};
export type ActivityView = {
  id: string;
  agentId: string;
  type: string;
  summary: string;
  status: "queued" | "running" | "completed" | "failed" | "awaiting_approval";
  occurredAt: string;
  evidenceId?: string;
};
export type WorkspaceSnapshot = {
  agents: AgentProfile[];
  skills: CatalogSkill[];
  inboxes: InboxView[];
  activity: ActivityView[];
};
export type WorkspaceAdapter = {
  /** All methods must use authenticated, same-tenant server endpoints.
   * Never place provider/API keys or webhook signing secrets in this adapter. */
  load(signal?: AbortSignal): Promise<WorkspaceSnapshot>;
  saveDraft(draft: AgentDraft): Promise<AgentProfile>;
  /** Optional, server-side registration. No arbitrary callback URL supplied by browser. */
  registerInbox?(agentId: string, address: string): Promise<InboxView>;
};

export const emptyDraft = (): AgentDraft => ({
  name: "", purpose: "", instructions: "", skills: []
});
export const skillKey = (ref: SkillRef): string =>
  JSON.stringify([ref.slug, ref.version]);

export function validateDraft(draft: AgentDraft, catalog: CatalogSkill[]): string[] {
  const errors: string[] = [];
  if (!draft.name.trim() || draft.name.length > 120) errors.push("Enter an agent name (1–120 characters).");
  if (!draft.purpose.trim() || draft.purpose.length > 1000) errors.push("Describe its responsibility (1–1,000 characters).");
  if (draft.instructions.length > 8000) errors.push("Instructions must be at most 8,000 characters.");
  if (!draft.skills.length) errors.push("Assign at least one executable skill.");
  const selected = draft.skills.map(skillKey);
  if (new Set(selected).size !== selected.length) errors.push("Duplicate skill selections are not allowed.");
  const active = new Set(catalog.filter(s => s.executable && s.slug.trim() && s.version.trim()).map(skillKey));
  if (selected.some(key => !active.has(key))) errors.push("Remove unavailable or unversioned skills before saving.");
  return errors;
}
export function toggleSkill(refs: SkillRef[], ref: SkillRef): SkillRef[] {
  const key = skillKey(ref);
  return refs.some(r => skillKey(r) === key)
    ? refs.filter(r => skillKey(r) !== key)
    : [...refs, { slug: ref.slug, version: ref.version }];
}
export function validInboxAddress(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
export function formatDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.valueOf()) ? "Unknown time" : d.toLocaleString();
}
