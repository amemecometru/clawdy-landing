import * as React from "react";
import {
  AlertTriangle,
  BadgeCheck,
  ChevronRight,
  ExternalLink,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { SectionHeader, RawJson } from "@/components/studio/section-header";

interface MarketplaceTool {
  id: string;
  provider_id: string;
  provider_name: string;
  provider_health: string;
  provider_tool_name: string;
  local_tool_name: string;
  category: string;
  description: string | null;
  use_case: string | null;
  risk_level: "low" | "medium" | "high" | "critical" | "unknown";
  approval_required: boolean;
  approval_reason: string | null;
  side_effects: string | null;
  price_usd: number;
  price_explanation: string | null;
  x402_price_usd: number;
  previewable: boolean;
  dry_run_supported: boolean;
  requires_auth: boolean;
  input_schema: Record<string, unknown> | null;
  output_schema: Record<string, unknown> | null;
  example_request: unknown;
  example_response: unknown;
  docs_url: string | null;
  human_summary: string | null;
  warnings: string[];
  last_synced_at: number | null;
  trust_score: number;
  certification_level: string;
}

interface MarketplaceResponse {
  tools: MarketplaceTool[];
  count: number;
  generated_at: number;
}

const RISK_STYLE: Record<MarketplaceTool["risk_level"], string> = {
  low: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  medium: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  high: "border-orange-500/40 bg-orange-500/10 text-orange-300",
  critical: "border-red-500/50 bg-red-500/10 text-red-300",
  unknown: "border-neutral-600 bg-neutral-800/40 text-neutral-400",
};

function dollars(value: number): string {
  return value === 0 ? "free" : `$${value.toFixed(value < 0.01 ? 4 : 2)}`;
}

export function MarketplacePage({
  mode,
  onMode,
}: {
  mode: "operator" | "agent";
  onMode: (m: "operator" | "agent") => void;
}) {
  const [data, setData] = React.useState<MarketplaceResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [selected, setSelected] = React.useState<MarketplaceTool | null>(null);
  const [query, setQuery] = React.useState("");
  const [risk, setRisk] = React.useState<string>("all");
  const [approval, setApproval] = React.useState<string>("all");
  const [category, setCategory] = React.useState<string>("all");

  const load = React.useCallback(async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/marketplace/tools");
      if (!res.ok) throw new Error(`marketplace request failed (${res.status})`);
      setData((await res.json()) as MarketplaceResponse);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "marketplace unreachable");
    } finally {
      setBusy(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const tools = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data?.tools ?? []).filter((tool) => {
      if (category !== "all" && tool.category !== category) return false;
      if (risk !== "all" && tool.risk_level !== risk) return false;
      if (approval === "required" && !tool.approval_required) return false;
      if (approval === "free" && tool.approval_required) return false;
      if (!needle) return true;
      return [tool.local_tool_name, tool.provider_tool_name, tool.description, tool.use_case, tool.provider_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [data, query, category, risk, approval]);

  const categories = React.useMemo(
    () => Array.from(new Set((data?.tools ?? []).map((tool) => tool.category))).sort(),
    [data]
  );

  if (mode === "agent") {
    return (
      <div>
        <SectionHeader
          title="Marketplace — Agent View"
          description="The qualified catalog exactly as the marketplace API publishes it."
          mode={mode}
          onMode={onMode}
        />
        <RawJson data={data ?? { tools: [], loading: true }} />
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Marketplace"
        description="Provider tools that passed qualification. Every call still runs through /mcp/v1 with auth, pricing and approval."
        mode={mode}
        onMode={onMode}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools, providers, use cases…"
            className="h-9 w-full rounded-md border border-silver/25 border-input bg-background pl-9 pr-3 text-sm text-porcelain placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-silver/25 bg-background px-3 text-sm text-porcelain focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="all">All categories</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select
          value={risk}
          onChange={(e) => setRisk(e.target.value)}
          className="h-9 rounded-md border border-silver/25 bg-background px-3 text-sm text-porcelain focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="all">All risk levels</option>
          <option value="low">Low risk</option>
          <option value="medium">Medium risk</option>
          <option value="high">High risk</option>
          <option value="critical">Critical risk</option>
        </select>
        <select
          value={approval}
          onChange={(e) => setApproval(e.target.value)}
          className="h-9 rounded-md border border-silver/25 bg-background px-3 text-sm text-porcelain focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="all">Any approval</option>
          <option value="required">HITL required</option>
          <option value="free">No approval</option>
        </select>
        <button
          onClick={() => void load()}
          disabled={busy}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-silver/25 px-3 text-sm text-silver transition hover:border-ember/50 hover:text-porcelain disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-beacon/40 bg-beacon/10 px-4 py-2 font-mono text-xs text-beacon">
          <AlertTriangle className="mr-1 inline size-3" /> {error}
        </div>
      )}

      {!data && !error && (
        <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading qualified tools…
        </div>
      )}

      {data && tools.length === 0 && (
        <div className="rounded-xl border border-silver/25 bg-card px-6 py-12 text-center">
          <Layers className="mx-auto mb-3 size-6 text-muted-foreground" />
          <p className="text-sm text-porcelain">
            {data.tools.length === 0 ? "No marketplace-eligible tools yet." : "No tools match these filters."}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.tools.length === 0
              ? "Register a provider in the API, then run health + sync. Only tools with every qualification check passing appear here."
              : "Clear the search or filter controls to see the full catalog."}
          </p>
        </div>
      )}

      {data && tools.length > 0 && (
        <>
          <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {tools.length} qualified {tools.length === 1 ? "tool" : "tools"} · {categories.length}{" "}
            {categories.length === 1 ? "category" : "categories"} · updated{" "}
            {new Date(data.generated_at).toLocaleTimeString()}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {tools.map((tool) => (
              <button
                key={tool.id}
                onClick={() => setSelected(tool)}
                className="group flex flex-col rounded-xl border border-silver/25 bg-card p-4 text-left transition hover:border-ember/50 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-porcelain">{tool.local_tool_name}</div>
                    <div className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {tool.provider_name} · {tool.category}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] ${RISK_STYLE[tool.risk_level]}`}>
                    {tool.risk_level}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {tool.human_summary ?? tool.description ?? "No description supplied."}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">
                    {dollars(tool.price_usd)}
                  </span>
                  {tool.approval_required ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                      <Lock className="size-3" /> HITL
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      <ShieldCheck className="size-3" /> read-only
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">
                    <BadgeCheck className="size-3" /> {tool.trust_score}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-silver/15 pt-2 font-mono text-[10px] text-muted-foreground">
                  <span>{tool.certification_level.replace("_", " ")}</span>
                  <ChevronRight className="size-3.5 transition group-hover:translate-x-0.5 group-hover:text-ember" />
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {selected && <ToolDetail tool={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function ToolDetail({ tool, onClose }: { tool: MarketplaceTool; onClose: () => void }) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-obsidian/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-xl overflow-y-auto border-l border-silver/25 bg-card p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-porcelain">{tool.local_tool_name}</h2>
            <p className="mt-0.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              {tool.provider_name} · remote name {tool.provider_tool_name}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close details"
            className="rounded-md border border-silver/25 p-1.5 text-muted-foreground transition hover:text-porcelain cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${RISK_STYLE[tool.risk_level]}`}>
            {tool.risk_level} risk
          </span>
          <span className="rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">{dollars(tool.price_usd)} / call</span>
          <span className="rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">trust {tool.trust_score}</span>
          <span className="rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">{tool.certification_level.replace("_", " ")}</span>
          <span className="rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">health {tool.provider_health}</span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-silver">{tool.human_summary ?? tool.description}</p>
        {tool.use_case && <p className="mt-2 text-xs text-muted-foreground">Use when: {tool.use_case}</p>}

        <section className="mt-5 rounded-lg border border-silver/20 bg-obsidian/50 p-3">
          <h3 className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            {tool.approval_required ? <Lock className="size-3.5 text-amber-300" /> : <ShieldCheck className="size-3.5 text-emerald-300" />}
            Approval
          </h3>
          <p className="mt-1 text-xs text-porcelain">
            {tool.approval_required ? "HITL required before execution." : "Runs without approval (read-only)."}
          </p>
          {tool.approval_reason && <p className="mt-1 text-xs text-muted-foreground">{tool.approval_reason}</p>}
          {tool.side_effects && <p className="mt-1 text-xs text-muted-foreground">Side effects: {tool.side_effects}</p>}
        </section>

        {tool.price_explanation && (
          <p className="mt-3 font-mono text-[11px] text-muted-foreground">Pricing: {tool.price_explanation}</p>
        )}

        {tool.warnings.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
            <div className="mb-1 flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest">
              <AlertTriangle className="size-3" /> Warnings
            </div>
            {tool.warnings.join(", ")}
          </div>
        )}

        <h3 className="mt-5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Input schema</h3>
        <RawJson data={tool.input_schema ?? {}} className="mt-1 max-h-64" />

        {tool.output_schema && (
          <>
            <h3 className="mt-4 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Output schema</h3>
            <RawJson data={tool.output_schema} className="mt-1 max-h-64" />
          </>
        )}

        <h3 className="mt-4 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Example request</h3>
        <RawJson data={tool.example_request ?? {}} className="mt-1" />

        {tool.example_response != null && (
          <>
            <h3 className="mt-4 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Example response</h3>
            <RawJson data={tool.example_response} className="mt-1 max-h-48" />
          </>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-silver/20 pt-4">
          {tool.docs_url && (
            <a
              href={tool.docs_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-ember transition hover:underline"
            >
              Provider docs <ExternalLink className="size-3" />
            </a>
          )}
          <code className="rounded bg-muted/30 px-2 py-1 font-mono text-[10px] text-silver">
            /mcp/v1 · tools/call · {tool.local_tool_name}
          </code>
        </div>
      </aside>
    </div>
  );
}
