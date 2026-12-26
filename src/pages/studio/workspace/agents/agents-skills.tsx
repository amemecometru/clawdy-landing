import { useState } from "react";
import type { CatalogSkill, SkillRef } from "./contracts";
import { skillKey, toggleSkill } from "./contracts";

export function AgentSkills({ catalog, selected, onChange, disabled }: {
  catalog: CatalogSkill[]; selected: SkillRef[];
  onChange: (refs: SkillRef[]) => void; disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const keys = new Set(selected.map(skillKey));
  const filtered = catalog.filter(s => [s.title, s.slug, s.publisher].join(" ").toLowerCase().includes(search.toLowerCase()));
  const unavailable = selected.filter(ref => !catalog.some(s => s.executable && s.slug.trim() && s.version.trim() && skillKey(s) === skillKey(ref)));
  return <section className="byo-panel">
    <div className="byo-heading"><h2>Assigned skills</h2><span className="byo-muted">{selected.length} selected</span></div>
    {unavailable.map(ref => <div key={skillKey(ref)} className="byo-line">
      <span>{ref.slug} · {ref.version} — unavailable</span>
      <button type="button" disabled={disabled} onClick={() => onChange(toggleSkill(selected, ref))}>Remove</button>
    </div>)}
    <label>Search catalog<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Skill or publisher" /></label>
    <div className="byo-skill-list">
      {filtered.map(skill => <label key={skillKey(skill)} className="byo-skill">
        <input type="checkbox" checked={keys.has(skillKey(skill))} disabled={disabled || (!skill.executable || !skill.slug.trim() || !skill.version.trim())}
          onChange={() => onChange(toggleSkill(selected, skill))} />
        <span><strong>{skill.title}</strong><small>{skill.publisher} · {skill.version}</small>
          {skill.description && <small>{skill.description}</small>}
          {(!skill.executable || !skill.version.trim()) && <small>Not executable</small>}
        </span>
      </label>)}
      {!filtered.length && <p className="byo-muted">No matching catalog skills.</p>}
    </div>
  </section>;
}
