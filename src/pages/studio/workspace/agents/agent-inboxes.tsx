import { useState } from "react";
import type { InboxView } from "./contracts";
import { validInboxAddress, formatDate } from "./contracts";

export function AgentInboxes({ agentId, inboxes, onRegister, busy }: {
  agentId?: string; inboxes: InboxView[];
  onRegister?: (address: string) => Promise<void>; busy: boolean;
}) {
  const [address, setAddress] = useState("");
  const rows = inboxes.filter(i => i.agentId === agentId);
  return <section className="byo-panel">
    <h2>Agent inboxes</h2>
    {rows.map(row => <div className="byo-line" key={row.id}>
      <div><strong>{row.address}</strong><small>{row.lastDeliveryAt ? "Last delivery: " + formatDate(row.lastDeliveryAt) : "No delivery recorded"}</small></div>
      <span className="byo-status">{row.status}</span>
    </div>)}
    {!rows.length && <p className="byo-muted">No registered inboxes for this agent.</p>}
    {agentId && onRegister ? <form onSubmit={async e => {
      e.preventDefault();
      if (!busy && validInboxAddress(address.trim())) {
        try { await onRegister(address.trim()); setAddress(""); } catch { /* parent displays error */ }
      }
    }}>
      <label>Business email address<input type="email" required maxLength={254} disabled={busy} value={address} onChange={e => setAddress(e.target.value)} /></label>
      <button disabled={busy || !validInboxAddress(address.trim())} type="submit">Register inbox</button>
    </form> : <p className="byo-muted">{agentId ? "Inbox provisioning is not connected." : "Save the agent before registering an inbox."}</p>}
  </section>;
}
