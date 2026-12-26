import * as React from "react";
import { SectionHeader, RawJson } from "@/components/studio/section-header";
import {
  fetchTelemetry,
  simulatePayload,
  type IngressRecord,
  type ExecutionRecord,
  type SandboxStep,
} from "@/lib/api";

const PRESETS: Array<{ label: string; source: string; payload: Record<string, unknown> }> = [
  {
    label: "New lead from Facebook",
    source: "facebook_ads",
    payload: { client_name: "Avery Shields", contact: "avery@shields.dev", intent: "Want a site refresh before holiday promo — 2 weeks.", estimated_value: 4800, url: "https://fb.me/lead/8291" },
  },
  {
    label: "Urgent Gmail note",
    source: "gmail",
    payload: { sender: "ops@corekit.co", subject: "RE: proposal — need today", body: "Can you bump the timeline? Client approved the numbers.", estimated_value: 12500 },
  },
  {
    label: "Marketplace listing caught",
    source: "scraper",
    payload: { listing_title: "Beachfront condo — seller motivated", price: 340000, location: "Panama City Beach", url: "https://market.example/listing/773" },
  },
];

/**
 * Activity — what came in, what ran, and a place to try it before it does.
 *
 * Folds the old Telemetry and Sandbox pages together: the simulate box and
 * the live ingress/execution tables are two readings of the same pipeline.
 *   Operator: presets + payload → simulate trace, then the live tables.
 *   Agent:    raw stored rows and the exact proposed task JSON.
 */
export function ActivityPage({
  mode,
  onMode,
}: {
  mode: "operator" | "agent";
  onMode: (m: "operator" | "agent") => void;
}) {
  const [ingress, setIngress] = React.useState<IngressRecord[]>([]);
  const [executions, setExecutions] = React.useState<ExecutionRecord[]>([]);
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [toolFilter, setToolFilter] = React.useState("all");
  const [error, setError] = React.useState<string | null>(null);

  const [source, setSource] = React.useState(PRESETS[0].source);
  const [json, setJson] = React.useState(JSON.stringify(PRESETS[0].payload, null, 2));
  const [result, setResult] = React.useState<{ trace: SandboxStep[]; proposed_task: Record<string, unknown> } | null>(null);
  const [simError, setSimError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const data = await fetchTelemetry();
      setIngress(data.ingress);
      setExecutions(data.executions);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "telemetry load failed");
    }
  }, []);

  React.useEffect(() => {
    void load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [load]);

  function applyPreset(i: number) {
    setSource(PRESETS[i].source);
    setJson(JSON.stringify(PRESETS[i].payload, null, 2));
  }

  async function run() {
    setBusy(true);
    setSimError(null);
    try {
      const payload = JSON.parse(json) as Record<string, unknown>;
      const res = await simulatePayload({ source, payload });
      setResult({ trace: res.trace, proposed_task: res.proposed_task });
    } catch (e) {
      setSimError(e instanceof Error ? e.message : "simulate failed");
    } finally {
      setBusy(false);
    }
  }

  const sources = Array.from(new Set(ingress.map((i) => i.source)));
  const tools = Array.from(new Set(executions.map((e) => e.tool)));
  const inRows = ingress.filter((i) => sourceFilter === "all" || i.source === sourceFilter).slice(0, 30);
  const exRows = executions.filter((e) => toolFilter === "all" || e.tool === toolFilter).slice(0, 30);

  if (mode === "agent") {
    return (
      <div>
        <SectionHeader
          title="Activity — MCP Schema"
          description="Raw D1 rows exactly as stored, plus the last simulated task."
          mode={mode}
          onMode={onMode}
        />
        <RawJson data={{ ingress_log: inRows, executions: exRows, limit: 30, poll_interval_ms: 15000, last_simulation: result }} />
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Activity"
        description="Try an inbound payload against the live pipeline, then watch what actually came in and ran."
        mode={mode}
        onMode={onMode}
      />

      {(error || simError) && (
        <div className="mb-4 rounded-lg border border-beacon/40 bg-beacon/10 px-4 py-2 font-mono text-xs text-beacon">⚠ {error ?? simError}</div>
      )}

      {/* Simulate */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-silver/20 bg-card p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            {PRESETS.map((p, i) => (
              <button
                key={p.label}
                onClick={() => applyPreset(i)}
                className="cursor-pointer rounded-full border border-silver/25 bg-muted/30 px-3 py-1 text-xs text-porcelain transition hover:border-ember/60"
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className="mb-1 block text-[10px] uppercase tracking-widest text-muted-foreground">Source</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="mb-3 h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="facebook_ads">facebook_ads</option>
            <option value="gmail">gmail</option>
            <option value="scraper">scraper</option>
            <option value="manual">manual</option>
          </select>

          <label className="mb-1 block text-[10px] uppercase tracking-widest text-muted-foreground">Payload (JSON)</label>
          <textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            rows={10}
            spellCheck={false}
            className="w-full resize-y rounded-md border border-input bg-obsidian/80 p-3 font-mono text-xs leading-relaxed text-emerald-300 focus:outline-none focus:ring-1 focus:ring-ring"
          />

          <button
            onClick={() => void run()}
            disabled={busy}
            className="mt-3 h-10 w-full cursor-pointer rounded-md bg-ember font-semibold text-chrome transition hover:bg-ember/85 disabled:opacity-50"
          >
            {busy ? "Simulating…" : "▶ Simulate Agent Run"}
          </button>
        </section>

        <section className="min-h-[360px] rounded-xl border border-silver/20 bg-card p-5">
          {!result ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground">
              <span className="font-mono text-3xl">⌁</span>
              <p>Run a simulation to see the normalize → classify → enqueue trace.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Pipeline Trace</h2>
              {result.trace.map((t, i) => (
                <div key={i} className="rounded-lg border border-silver/20 bg-obsidian/70 p-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-full bg-ember/20 font-mono text-[10px] text-ember">{i + 1}</span>
                    <span className="font-mono text-xs text-ember">{t.step}</span>
                  </div>
                  <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-porcelain/80">{JSON.stringify(t.detail, null, 2)}</pre>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Live tables */}
      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-widest text-muted-foreground">Live</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-silver/20 bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Ingress Log</h3>
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="h-7 rounded-md border border-input bg-background px-2 text-xs focus:outline-none">
              <option value="all">all sources</option>
              {sources.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="text-muted-foreground">
                <tr><th className="px-2 py-1">Source</th><th className="px-2 py-1">Payload</th><th className="px-2 py-1">Task</th><th className="px-2 py-1">At</th></tr>
              </thead>
              <tbody>
                {inRows.map((r) => (
                  <tr key={r.id} className="border-t border-silver/10 align-top">
                    <td className="px-2 py-1.5"><span className="rounded-full bg-rust/20 px-2 py-0.5 text-[10px] text-rust-foreground">{r.source}</span></td>
                    <td className="max-w-[260px] truncate px-2 py-1.5 text-porcelain/70">{truncate(r.raw_body, 90)}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{r.task_id ?? "—"}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{new Date(r.created_at * 1000).toLocaleTimeString()}</td>
                  </tr>
                ))}
                {inRows.length === 0 && <tr><td colSpan={4} className="px-2 py-6 text-center text-muted-foreground">No inbound signals yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-silver/20 bg-card p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Executions</h3>
            <select value={toolFilter} onChange={(e) => setToolFilter(e.target.value)} className="h-7 rounded-md border border-input bg-background px-2 text-xs focus:outline-none">
              <option value="all">all tools</option>
              {tools.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="text-muted-foreground">
                <tr><th className="px-2 py-1">Tool</th><th className="px-2 py-1">Status</th><th className="px-2 py-1">Result</th><th className="px-2 py-1">At</th></tr>
              </thead>
              <tbody>
                {exRows.map((e) => (
                  <tr key={e.id} className="border-t border-silver/10 align-top">
                    <td className="px-2 py-1.5 text-porcelain">{e.tool}</td>
                    <td className="px-2 py-1.5"><span className={e.ok ? "text-emerald-400" : "text-beacon"}>{e.ok ? "✓ ok" : "✕ failed"}</span></td>
                    <td className="max-w-[240px] truncate px-2 py-1.5 text-porcelain/70">{truncate(e.result ?? "", 90)}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{new Date(e.created_at * 1000).toLocaleTimeString()}</td>
                  </tr>
                ))}
                {exRows.length === 0 && <tr><td colSpan={4} className="px-2 py-6 text-center text-muted-foreground">No executions yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n) + "…" : s;
}
