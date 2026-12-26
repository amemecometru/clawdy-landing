import * as React from "react";
import { SectionHeader, RawJson } from "@/components/studio/section-header";
import {
  fetchModels,
  fetchIntegrations,
  runModel,
  testModelProvider,
  getConnectMeta,
  bindApiKey,
  type ModelDef,
  type Integration,
} from "@/lib/api";

/**
 * Capabilities — everything the agent can do, in one place.
 *
 * The old Models page and Tool Registry were two cards grids over two
 * provider lists with the same connect/test story. They are one surface now:
 *   Inference   model providers (test a key, fire a real run)
 *   Integrations OAuth / API-key providers
 *   Operator:     cards with actions;   Agent: the combined MCP manifest.
 */
export function CapabilitiesPage({
  mode,
  onMode,
}: {
  mode: "operator" | "agent";
  onMode: (m: "operator" | "agent") => void;
}) {
  const [models, setModels] = React.useState<ModelDef[]>([]);
  const [integrations, setIntegrations] = React.useState<Integration[]>([]);
  const [runnerNote, setRunnerNote] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [testing, setTesting] = React.useState<Record<string, "pending" | "ok" | "fail">>({});
  const [activeModel, setActiveModel] = React.useState<string | null>(null);
  const [prompt, setPrompt] = React.useState("Generate a warm engineering status update for the ops feed.");
  const [imagePrompt, setImagePrompt] = React.useState("A lone server rack in a neon-lit data center");
  const [runResult, setRunResult] = React.useState<{ ok: boolean; output: string; latency_ms: number; model: string } | null>(null);
  const [running, setRunning] = React.useState(false);

  const [keyInput, setKeyInput] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const [modelData, integrationData] = await Promise.all([fetchModels(), fetchIntegrations()]);
      setModels(modelData.models);
      setRunnerNote(`${modelData.inference_backbone.runner} · ${modelData.inference_backbone.providers_bound} providers bound`);
      setIntegrations(integrationData.integrations);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "capabilities sync failed");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function test(provider: string) {
    setTesting((t) => ({ ...t, [provider]: "pending" }));
    try {
      const res = await testModelProvider(provider);
      setTesting((t) => ({ ...t, [provider]: res.ok ? "ok" : "fail" }));
    } catch {
      setTesting((t) => ({ ...t, [provider]: "fail" }));
    }
  }

  async function run(provider: string) {
    const def = models.find((m) => m.provider === provider);
    if (!def) return;
    setActiveModel(def.name);
    setRunning(true);
    setRunResult(null);
    try {
      const body = def.category === "imaging" ? { model: def.models[0], image_prompt: imagePrompt } : { model: def.models[0], prompt };
      const res = await runModel(provider, body);
      setRunResult({ ok: res.ok, output: renderOutput(res.output), latency_ms: res.latency_ms, model: res.model });
    } catch (e) {
      setRunResult({ ok: false, output: e instanceof Error ? e.message : "run failed", latency_ms: 0, model: def.models[0] });
    } finally {
      setRunning(false);
    }
  }

  async function connect(provider: string) {
    setBusy(provider);
    try {
      const meta = await getConnectMeta(provider);
      if (meta.mode === "core") {
        setError(`${provider} is built in — no credential needed.`);
        return;
      }
      if (meta.mode === "oauth") {
        window.location.href = `/api/v1/auth/${provider}/connect`;
        return;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : `connect failed for ${provider}`);
    } finally {
      setBusy(null);
    }
  }

  async function saveKey(provider: string) {
    const key = keyInput[provider];
    if (!key) return;
    setBusy(provider);
    try {
      await bindApiKey(provider, key);
      setKeyInput((k) => ({ ...k, [provider]: "" }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "key save failed");
    } finally {
      setBusy(null);
    }
  }

  if (mode === "agent") {
    return (
      <div>
        <SectionHeader
          title="Capabilities — MCP Manifest"
          description="The full tool surface the agent sees: model providers and integration tools, as JSON-RPC."
          mode={mode}
          onMode={onMode}
        />
        <RawJson
          data={{
            jsonrpc: "2.0",
            method: "tools/list",
            inference: models.map((m) => ({ provider: m.provider, category: m.category, mode: m.mode, models: m.models, connected: m.connected ?? false })),
            integrations: integrations.flatMap((i) =>
              i.tools.map((t) => ({ name: t, description: `${t} — provider ${i.provider} (${i.mode})`, provider_connected: i.connected })),
            ),
            mcp_tools: [
              { name: "model_infer", args: { provider: "string", model: "string", prompt: "string" } },
              { name: "hf_infer", args: { org: "string", model: "string", prompt: "string" } },
              { name: "cloudflare_ai", args: { worker_run: "string", model: "string", prompt: "string" } },
              { name: "flux_image", args: { prompt: "string", steps: "number" } },
            ],
            secrets_at_rest: "AES-256-GCM in D1 vault (env-provider chain)",
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Capabilities"
        description="Everything the agent can do: model providers you can test and run, integrations you can connect."
        mode={mode}
        onMode={onMode}
      />

      {error && (
        <div className="mb-4 rounded-lg border border-beacon/40 bg-beacon/10 px-4 py-2 font-mono text-xs text-beacon">⚠ {error}</div>
      )}

      <div className="mb-4 flex items-center gap-2 rounded-lg border border-silver/20 bg-muted/30 px-4 py-2 font-mono text-[11px] text-muted-foreground">
        <span className="size-1.5 rounded-full bg-emerald-400" />
        {runnerNote ?? "inference backbone · worker-edge"}
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-muted-foreground">Inference</h2>
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-silver/20 bg-muted/30" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {models.map((m) => (
            <ModelCard key={m.provider} model={m} testing={testing[m.provider]} onTest={() => void test(m.provider)} onRun={() => void run(m.provider)} />
          ))}
        </div>
      )}

      {/* Run console */}
      <div className="mt-4 rounded-xl border border-silver/25 bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Live Inference Run {activeModel && <span className="text-ember">· {activeModel}</span>}
          </h2>
          {running && <span className="animate-pulse font-mono text-xs text-ember">running…</span>}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-widest text-muted-foreground">Prompt (text models)</span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-silver/25 bg-obsidian px-3 py-2 text-sm text-porcelain outline-none transition focus:border-ember/60"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-widest text-muted-foreground">Image prompt (flux)</span>
            <textarea
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-silver/25 bg-obsidian px-3 py-2 text-sm text-porcelain outline-none transition focus:border-ember/60"
            />
          </label>
        </div>
        {runResult && (
          <div className={`mt-3 rounded-lg border px-4 py-3 font-mono text-xs ${runResult.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-beacon/40 bg-beacon/10 text-beacon"}`}>
            <div className="mb-1 flex items-center gap-3">
              <span>{runResult.ok ? "✓" : "✗"}</span>
              <span className="text-porcelain">{runResult.model}</span>
              <span className="ml-auto text-muted-foreground">{runResult.latency_ms} ms</span>
            </div>
            <pre className="whitespace-pre-wrap leading-relaxed">{runResult.output}</pre>
          </div>
        )}
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-widest text-muted-foreground">Integrations</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {integrations.map((it) => (
          <div key={it.provider} className="flex flex-col rounded-xl border border-silver/25 bg-card p-4 transition hover:border-ember/50">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted/40 font-mono text-lg text-chrome">{it.icon}</div>
              <div className="min-w-0">
                <div className="truncate font-semibold text-porcelain">{it.name}</div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {it.mode} · <span className={it.connected ? "text-emerald-400" : "text-ember"}>{it.connected ? "● connected" : "○ not connected"}</span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{it.description}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {it.tools.map((t) => (
                <span key={t} className="rounded-full bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-silver">{t}</span>
              ))}
            </div>
            <div className="mt-auto pt-3">
              {it.mode === "api_key" ? (
                <div className="flex gap-2">
                  <input
                    value={keyInput[it.provider] ?? ""}
                    onChange={(e) => setKeyInput((k) => ({ ...k, [it.provider]: e.target.value }))}
                    placeholder={it.connected ? "rotate key…" : "paste API key"}
                    type="password"
                    className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                  <button
                    onClick={() => void saveKey(it.provider)}
                    disabled={busy === it.provider || !keyInput[it.provider]}
                    className="h-8 cursor-pointer rounded-md bg-ember px-3 text-xs font-semibold text-chrome transition hover:bg-ember/85 disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              ) : it.mode === "oauth" ? (
                <button
                  onClick={() => void connect(it.provider)}
                  disabled={busy === it.provider}
                  className="h-8 w-full cursor-pointer rounded-md bg-rust px-3 text-xs font-semibold text-chrome transition hover:bg-rust/90 disabled:opacity-50"
                >
                  {it.connected ? "Reconnect" : "Connect"}
                </button>
              ) : (
                <div className="text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">✦ built into worker edge</div>
              )}
            </div>
          </div>
        ))}
        {!loading && integrations.length === 0 && (
          <p className="text-xs text-muted-foreground">No integrations registered.</p>
        )}
      </div>
    </div>
  );
}

function ModelCard({
  model,
  testing,
  onTest,
  onRun,
}: {
  model: ModelDef;
  testing: "pending" | "ok" | "fail" | undefined;
  onTest: () => void;
  onRun: () => void;
}) {
  const stateColor = model.connected ? "bg-emerald-400" : "bg-silver/40";
  return (
    <div className="flex flex-col rounded-xl border border-silver/25 bg-card p-4 transition hover:border-ember/40">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-muted/40 font-mono text-sm">{model.icon}</span>
          <div>
            <div className="text-sm font-semibold text-porcelain">{model.name}</div>
            <div className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
              {model.category} · {model.mode}
            </div>
          </div>
        </div>
        <span className="mt-1 flex items-center gap-1 rounded-full bg-muted/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
          <span className={`size-1.5 rounded-full ${stateColor} ${model.connected ? "animate-pulse" : ""}`} />
          {model.connected ? "live" : "unbound"}
        </span>
      </div>

      <p className="mt-3 min-h-8 text-xs leading-relaxed text-muted-foreground">{model.description}</p>

      <div className="mt-2 flex flex-wrap gap-1">
        {model.models.map((m) => (
          <span key={m} className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${model.accent ?? "bg-muted/40 text-muted-foreground"}`}>
            {m}
          </span>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-silver/15 pt-3">
        <button
          onClick={onTest}
          disabled={!model.connected || testing === "pending"}
          className="cursor-pointer rounded-md border border-silver/25 px-3 py-1.5 font-mono text-[11px] text-porcelain/80 transition hover:border-ember/50 hover:text-ember disabled:cursor-not-allowed disabled:opacity-40"
        >
          {testing === "pending" ? "ping…" : testing === "ok" ? "✓ reachable" : testing === "fail" ? "✗ unreachable" : "test"}
        </button>
        <button onClick={onRun} className="ml-auto cursor-pointer rounded-md bg-rust px-3 py-1.5 font-mono text-[11px] font-semibold text-chrome transition hover:bg-ember">
          run
        </button>
      </div>
    </div>
  );
}

function renderOutput(output: unknown): string {
  if (typeof output === "string") return output.slice(0, 1200);
  if (Array.isArray(output)) {
    const first = output[0];
    if (first && typeof first === "string") return first.slice(0, 1200);
  }
  return JSON.stringify(output).slice(0, 1200);
}
