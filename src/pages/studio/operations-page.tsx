import * as React from "react";
import { SectionHeader, RawJson } from "@/components/studio/section-header";
import { ApprovalCard } from "@/components/studio/approval-card";
import { TelemetryStream, type TelemetryEvent } from "@/components/studio/telemetry-stream";
import {
  fetchTasks,
  approveTask,
  rejectTask,
  executeTask,
  type Task,
} from "@/lib/api";

/**
 * Operations — the one live surface for running the agent economy.
 *
 * Folds the old Command Center and Approval Queue together so the queue
 * stats, the ticker and the HITL cards read from a single task poll instead
 * of two pages fetching the same rows.
 *   Operator: pulse + ticker, then approve / reject / execute.
 *   Agent:    the gating ledger and task graph as JSON-RPC.
 */
export function OperationsPage({
  mode,
  onMode,
}: {
  mode: "operator" | "agent";
  onMode: (m: "operator" | "agent") => void;
}) {
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [health, setHealth] = React.useState<Record<string, unknown> | null>(null);
  const [events, setEvents] = React.useState<TelemetryEvent[]>([
    { ts: Date.now(), level: "info", message: "Operations online — connecting to edge worker" },
  ]);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [busyKind, setBusyKind] = React.useState<"approved" | "rejected" | "executed">("approved");

  const load = React.useCallback(async () => {
    try {
      const [healthRes, taskRes] = await Promise.all([
        fetch("/api/health").then((r) => (r.ok ? (r.json() as Promise<Record<string, unknown>>) : null)),
        fetchTasks(),
      ]);
      setHealth(healthRes);
      setTasks(taskRes);
      setError(null);
      setEvents((prev) =>
        [
          ...prev.slice(-39),
          {
            ts: Date.now(),
            level: "info" as const,
            message: `queue sync — ${taskRes.length} tasks · ${taskRes.filter((t) => t.status === "pending").length} awaiting approval`,
          },
        ],
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "sync failed");
    }
  }, []);

  React.useEffect(() => {
    void load();
    const interval = setInterval(load, 12000);
    return () => clearInterval(interval);
  }, [load]);

  const pending = tasks.filter((t) => t.status === "pending");
  const resolved = tasks.filter((t) => t.status !== "pending");
  const executed = tasks.filter((t) => t.status === "executed").length;
  const approved = tasks.filter((t) => t.status === "approved").length;

  async function decide(decision: "approved" | "rejected", id: string, note?: string) {
    setBusy(id);
    setBusyKind(decision);
    try {
      if (decision === "approved") await approveTask(id, { operator: "studio@clawdyclaw.com", note });
      else await rejectTask(id, { operator: "studio@clawdyclaw.com", note });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "decision failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleExecute(id: string) {
    setBusy(id);
    setBusyKind("executed");
    try {
      await executeTask(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "execution failed");
    } finally {
      setBusy(null);
    }
  }

  if (mode === "agent") {
    return (
      <div>
        <SectionHeader
          title="Operations — MCP View"
          description="The machine-readable ledger: task graph, HITL gate and the pending queue."
          mode={mode}
          onMode={onMode}
        />
        <RawJson
          data={{
            jsonrpc: "2.0",
            worker_health: health,
            task_graph: { total: tasks.length, pending: pending.length, approved, executed },
            gate: {
              intercept_on: ["send_email", "draft_reply"],
              pending_count: pending.length,
              resolved_count: resolved.length,
            },
            queue: pending.map((t) => ({
              task_id: t.id,
              source: t.source,
              action: t.action,
              autonomy_required: t.priority === "critical" ? "block" : "review",
              payload: safeParse(t.payload),
            })),
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Operations"
        description="Your agent economy, live. Watch the pulse, then approve, reject or execute."
        mode={mode}
        onMode={onMode}
      />

      {error && (
        <div className="mb-4 rounded-lg border border-beacon/40 bg-beacon/10 px-4 py-2 font-mono text-xs text-beacon">
          ⚠ {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Edge Worker" value={health ? "● online" : "…"} accent={health ? "text-emerald-400" : "text-silver"} />
        <Stat label="Inbound Tasks" value={String(tasks.length)} accent="text-silver" />
        <Stat label="Awaiting HITL" value={String(pending.length)} accent="text-ember" />
        <Stat label="Executed" value={String(executed)} accent="text-beacon" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-silver/20 bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Agent Ticker</h2>
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">● LIVE</span>
          </div>
          <TelemetryStream events={events} className="h-[200px]" />
        </div>
        <div className="rounded-xl border border-silver/20 bg-card p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-widest text-muted-foreground">Recent Executions</h2>
          {executed === 0 ? (
            <p className="text-sm text-muted-foreground">No executions yet — approve from the queue.</p>
          ) : (
            <div className="font-mono text-xs">
              {tasks
                .filter((t) => t.status === "executed")
                .slice(0, 6)
                .map((t) => (
                  <div key={t.id} className="flex justify-between border-b border-silver/10 py-2 last:border-0">
                    <span className="text-muted-foreground">{t.id}</span>
                    <span className="text-porcelain">{t.action}</span>
                    <span className="text-emerald-400">✓</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-widest text-muted-foreground">
        Approval Queue · {pending.length} pending
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {pending.length === 0 && (
          <div className="rounded-xl border border-dashed border-silver/20 p-8 text-center text-sm text-muted-foreground lg:col-span-2">
            Queue clear ✦ nothing awaiting human approval.
          </div>
        )}
        {pending.map((t) => (
          <ApprovalCard
            key={t.id}
            task={t}
            pending={busy === t.id && (busyKind === "approved" || busyKind === "rejected")}
            onDecision={decide}
          />
        ))}
        {busy && busyKind === "executed" && (
          <div className="rounded-xl border border-silver/20 bg-card p-6 text-center text-sm text-chrome lg:col-span-2">
            Executing task… the agent is firing the downstream tool. Trace will appear in Activity.
          </div>
        )}
      </div>

      {resolved.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-muted-foreground">Resolved History</h2>
          <div className="overflow-hidden rounded-xl border border-silver/20">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 font-mono uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Task</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Note</th>
                  <th className="px-3 py-2">Replay</th>
                </tr>
              </thead>
              <tbody className="bg-card">
                {resolved.slice(0, 25).map((t) => (
                  <tr key={t.id} className="border-t border-silver/10">
                    <td className="px-3 py-2 font-mono text-muted-foreground">{t.id}</td>
                    <td className="px-3 py-2">{t.action}</td>
                    <td className="px-3 py-2">
                      <StatusPill status={t.status} />
                    </td>
                    <td className="max-w-[200px] truncate px-3 py-2 text-muted-foreground">{t.operator_note || "—"}</td>
                    <td className="px-3 py-2">
                      {t.status === "approved" && (
                        <button
                          onClick={() => void handleExecute(t.id)}
                          disabled={busy === t.id}
                          className="cursor-pointer rounded-md bg-ember px-2 py-1 font-semibold text-chrome transition hover:bg-ember/85 disabled:opacity-50"
                        >
                          ▶ Execute
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-silver/25 bg-card p-4">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`mt-1 font-mono text-xl tabular-nums ${accent ?? "text-porcelain"}`}>{value}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved: "bg-emerald-500/10 text-emerald-400",
    rejected: "bg-beacon/10 text-beacon",
    executed: "bg-ember/10 text-ember",
  };
  return (
    <span
      className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${styles[status] ?? "bg-silver/10 text-silver"}`}
    >
      {status}
    </span>
  );
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return { raw: s };
  }
}
