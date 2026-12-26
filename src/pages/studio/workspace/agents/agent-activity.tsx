import type { ActivityView } from "./contracts";
import { formatDate } from "./contracts";
export function AgentActivity({ agentId, activity }: { agentId?: string; activity: ActivityView[] }) {
  const rows = activity.filter(row => row.agentId === agentId).sort((a,b) => b.occurredAt.localeCompare(a.occurredAt));
  return <section className="byo-panel">
    <h2>Activity &amp; evidence</h2>
    {!rows.length && <p className="byo-muted">No execution records for this agent.</p>}
    <ol className="byo-activity">
      {rows.map(row => <li key={row.id}>
        <div className="byo-line"><strong>{row.type}</strong><span className="byo-status">{row.status.replaceAll("_", " ")}</span></div>
        <p>{row.summary}</p>
        <small>{formatDate(row.occurredAt)}{row.evidenceId ? " · Evidence: " + row.evidenceId : ""}</small>
      </li>)}
    </ol>
  </section>;
}
