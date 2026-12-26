import type { AgentDraft, CatalogSkill } from "./contracts";
import { validateDraft } from "./contracts";
import { AgentSkills } from "./agents-skills";

export function AgentEditor({ draft, catalog, onChange, onSave, busy }: {
  draft: AgentDraft; catalog: CatalogSkill[];
  onChange: (draft: AgentDraft) => void; onSave: () => void; busy: boolean;
}) {
  const errors = validateDraft(draft, catalog);
  return <form className="byo-editor" onSubmit={e => { e.preventDefault(); if (!errors.length && !busy) onSave(); }}>
    <section className="byo-panel">
      <h2>Agent profile</h2>
      <label>Agent name<input required maxLength={120} value={draft.name} disabled={busy} onChange={e => onChange({...draft, name:e.target.value})} /></label>
      <label>Business responsibility<textarea required maxLength={1000} rows={3} value={draft.purpose} disabled={busy} onChange={e => onChange({...draft, purpose:e.target.value})}/></label>
      <label>Instructions<textarea maxLength={8000} rows={5} value={draft.instructions} disabled={busy} onChange={e => onChange({...draft, instructions:e.target.value})} /></label>
      <p className="byo-muted">Draft instructions are not a permission grant. Activation and tool access are controlled by the server.</p>
    </section>
    <AgentSkills catalog={catalog} selected={draft.skills} disabled={busy} onChange={skills => onChange({...draft, skills})}/>
    <section className="byo-panel">
      <h2>Execution policy</h2>
      <p>Saving a draft does not activate an agent or send email. External actions require server-side authorization; payment execution is outside this workspace's scope.</p>
      {errors.length > 0 && <ul className="byo-errors">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
      <button type="submit" className="byo-primary" disabled={busy || !!errors.length}>{busy ? "Saving…" : "Save draft"}</button>
    </section>
  </form>;
}
