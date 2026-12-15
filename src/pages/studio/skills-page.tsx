/**
 * Skills Library page (/studio/skills, /studio/skills/:team, /studio/skills/:team/:skill).
 *
 * One catalog, two consumers: this page reads it over /api/v1/skills, the agent
 * runtime loads the same files by slug. The rail (search, publisher filters) is
 * the screenshot's layout; the card grid is grouped by team.
 */

import * as React from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  X,
} from "lucide-react";
import { SectionHeader, RawJson } from "@/components/studio/section-header";
import { InstallLine, SkillCard, TeamMonogram } from "@/components/skills/skill-card";
import { HermitPanel } from "@/components/skills/hermit-panel";
import { SkillBody } from "@/components/skills/skill-body";
import { fetchSkill, fetchSkills, type SkillDetail, type SkillList, type SkillSummary } from "@/lib/api";
import { matchesQuery, resolveSkillsRoute, SKILLS_BASE, type SkillsRoute } from "@/lib/skills-route";

function teamName(list: SkillList | null, id: string): string {
  return list?.teams.find((t) => t.id === id)?.name ?? id;
}

function SkeletonCards({ n = 4 }: { n?: number }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="h-40 animate-pulse rounded-xl border border-silver/10 bg-coal/40" />
      ))}
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-blood/40 bg-blood/10 px-4 py-3">
      <p className="font-mono text-xs text-porcelain">{message}</p>
      <button
        onClick={onRetry}
        className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-silver/25 px-2.5 py-1 text-xs text-porcelain transition hover:border-ember/50 cursor-pointer"
      >
        <RefreshCw className="size-3" /> Retry
      </button>
    </div>
  );
}

export function SkillsPage({
  mode,
  onMode,
}: {
  mode: "operator" | "agent";
  onMode: (m: "operator" | "agent") => void;
}) {
  const [route, setRoute] = React.useState<SkillsRoute>(() => resolveSkillsRoute(window.location.pathname));
  const [list, setList] = React.useState<SkillList | null>(null);
  const [detail, setDetail] = React.useState<SkillDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const [teamFilter, setTeamFilter] = React.useState(() => new URLSearchParams(window.location.search).get("team") ?? "");
  const searchRef = React.useRef<HTMLInputElement>(null);

  const navigate = React.useCallback((path: string) => {
    window.history.pushState(null, "", path);
    setRoute(resolveSkillsRoute(path));
    window.scrollTo({ top: 0 });
  }, []);

  React.useEffect(() => {
    const onPop = () => {
      setRoute(resolveSkillsRoute(window.location.pathname));
      setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
      setTeamFilter(new URLSearchParams(window.location.search).get("team") ?? "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Filter state is shareable: keep it in the URL while browsing the home view.
  React.useEffect(() => {
    if (route.view !== "home") return;
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (teamFilter) params.set("team", teamFilter);
    const qs = params.toString();
    window.history.replaceState(null, "", `${SKILLS_BASE}${qs ? `?${qs}` : ""}`);
  }, [query, teamFilter, route.view]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const load = React.useCallback(async () => {
    try {
      setList(await fetchSkills());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The skills catalog is unreachable");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (route.view !== "skill") {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setDetailError(null);
    fetchSkill(route.team, route.skill)
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch((e) => {
        if (!cancelled) setDetailError(e instanceof Error ? e.message : "This skill is unreachable");
      });
    return () => {
      cancelled = true;
    };
  }, [route]);

  const filtered = React.useMemo(
    () => (list?.skills ?? []).filter((s) => (!teamFilter || s.team === teamFilter) && matchesQuery(s, query)),
    [list, teamFilter, query]
  );

  const grouped = React.useMemo(() => {
    const map = new Map<string, SkillSummary[]>();
    for (const skill of filtered) {
      const bucket = map.get(skill.team);
      if (bucket) bucket.push(skill);
      else map.set(skill.team, [skill]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [filtered]);

  const openSkill = React.useCallback((slug: string) => navigate(`${SKILLS_BASE}/${slug}`), [navigate]);

  const header =
    route.view === "home"
      ? {
          title: "Skills Library",
          description: "Curated agent skills by team. One catalog serves this library and the agents that run on it.",
        }
      : route.view === "team"
        ? {
            title: teamName(list, route.team),
            description: `Every skill we log from ${teamName(list, route.team)}.`,
          }
        : {
            title: detail?.name ?? route.skill,
            description: detail?.description || `Skill from ${teamName(list, route.team)}.`,
          };

  const rail = (
    <div className="rounded-xl border border-silver/15 bg-coal/60 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <button onClick={() => navigate(SKILLS_BASE)} className="flex w-full items-center gap-2 text-left cursor-pointer">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-shell/30 bg-shell/10">
          <span className="font-mono text-sm font-bold text-shell">~</span>
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-porcelain">Clawdy Skills</span>
          <span className="block font-mono text-[9px] uppercase tracking-widest text-ash">v1.0.0 · the library</span>
        </span>
      </button>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ash" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search skills, teams…"
          aria-label="Search skills"
          className="h-9 w-full rounded-md border border-silver/20 bg-[#050505] pl-8 pr-8 text-xs text-porcelain placeholder:text-ash focus:outline-none focus:ring-1 focus:ring-shell/50"
        />
        {query ? (
          <button
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-ash hover:text-porcelain cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-silver/20 px-1 font-mono text-[9px] text-ash">
            /
          </kbd>
        )}
      </div>

      <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.18em] text-ash">Filters</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          onClick={() => setTeamFilter("")}
          className={
            "rounded-full px-2.5 py-1 font-mono text-[10px] transition cursor-pointer " +
            (teamFilter === ""
              ? "bg-shell font-semibold text-obsidian"
              : "border border-silver/20 text-porcelain/60 hover:border-shell/40 hover:text-porcelain")
          }
        >
          All <span className="opacity-70">{list?.total ?? "·"}</span>
        </button>
        {(list?.teams ?? []).map((team) => (
          <button
            key={team.id}
            onClick={() => setTeamFilter(teamFilter === team.id ? "" : team.id)}
            className={
              "rounded-full px-2.5 py-1 font-mono text-[10px] transition cursor-pointer " +
              (teamFilter === team.id
                ? "bg-shell font-semibold text-obsidian"
                : "border border-silver/20 text-porcelain/60 hover:border-shell/40 hover:text-porcelain")
            }
          >
            {team.name} <span className="opacity-70">{team.count}</span>
          </button>
        ))}
      </div>
      {(query || teamFilter) && (
        <button
          onClick={() => {
            setQuery("");
            setTeamFilter("");
          }}
          className="mt-3 font-mono text-[10px] text-ember/80 underline-offset-2 hover:underline cursor-pointer"
        >
          Clear filters
        </button>
      )}

      <div className="mt-5 border-t border-silver/10 pt-3 font-mono text-[9px] uppercase tracking-widest text-ash">
        {filtered.length} of {list?.total ?? "·"} skills · {list?.teams.length ?? "·"} teams
      </div>
    </div>
  );

  let content: React.ReactNode;

  if (route.view === "skill") {
    content = (
      <div>
        <SectionHeader
          title={header.title}
          description={header.description}
          mode={mode}
          onMode={onMode}
        />
        <div className="mb-4 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-ash">
          <button onClick={() => navigate(SKILLS_BASE)} className="hover:text-porcelain cursor-pointer">Library</button>
          <ChevronRight className="size-3" />
          <button onClick={() => navigate(`${SKILLS_BASE}/${route.team}`)} className="hover:text-porcelain cursor-pointer">
            {teamName(list, route.team)}
          </button>
          <ChevronRight className="size-3" />
          <span className="text-porcelain/70">{route.skill}</span>
        </div>

        {detailError && <ErrorCard message={detailError} onRetry={() => navigate(`${SKILLS_BASE}/${route.team}/${route.skill}`)} />}
        {!detail && !detailError && (
          <div className="flex items-center gap-2 py-16 text-sm text-porcelain/50">
            <Loader2 className="size-4 animate-spin" /> Loading {route.skill}…
          </div>
        )}

        {detail && (
          <div className="max-w-4xl">
            <div className="rounded-xl border border-silver/15 bg-coal/60 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <TeamMonogram team={detail.team} />
                <span className="rounded-full border border-silver/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-ash">
                  {detail.team}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-silver/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-ash">
                  <Scale className="size-3" /> {detail.license}
                </span>
                {detail.requiredKeys.map((key) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 rounded-full border border-ember/30 bg-ember/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-ember"
                  >
                    <KeyRound className="size-3" /> {key}
                  </span>
                ))}
                <span className="font-mono text-[9px] text-ash">{detail.file}</span>
              </div>

              {detail.install && (
                <div className="mt-4">
                  <InstallLine command={detail.install} />
                </div>
              )}

              {detail.whenToUse.length > 0 && (
                <div className="mt-4">
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ash">When to use</p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs leading-relaxed text-porcelain/70">
                    {detail.whenToUse.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detail.sourceUrl && (
                <a
                  href={detail.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-silver/20 px-2.5 py-1.5 font-mono text-[10px] text-porcelain/70 transition hover:border-ember/50 hover:text-porcelain"
                >
                  View source <ExternalLink className="size-3" />
                </a>
              )}
            </div>

            {detail.body ? (
              <div className="mt-5 rounded-xl border border-silver/15 bg-coal/40 px-5 py-3">
                <SkillBody markdown={detail.body} />
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-silver/15 bg-coal/40 p-5">
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ash">Body withheld</p>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-porcelain/70">
                  {detail.bodyNote ?? "This skill's body is not republished here."}
                </p>
                {detail.sourceUrl && (
                  <a
                    href={detail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs text-ember underline underline-offset-2 hover:text-ember/80"
                  >
                    Read it at the source <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  } else if (route.view === "team") {
    const teamSkills = (list?.skills ?? []).filter((s) => s.team === route.team);
    const repo = teamSkills.find((s) => s.sourceUrl)?.sourceUrl?.match(/https:\/\/github\.com\/[^/]+\/[^/]+/)?.[0];
    content = (
      <div>
        <SectionHeader title={header.title} description={header.description} mode={mode} onMode={onMode} />
        <div className="mb-4 flex items-center gap-3">
          <button
            onClick={() => navigate(SKILLS_BASE)}
            className="inline-flex items-center gap-1.5 rounded-md border border-silver/20 px-2.5 py-1.5 font-mono text-[10px] text-porcelain/70 transition hover:border-shell/40 hover:text-porcelain cursor-pointer"
          >
            <ArrowLeft className="size-3" /> Library
          </button>
          {repo && (
            <a
              href={repo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-[10px] text-ash transition hover:text-porcelain"
            >
              {repo.replace("https://github.com/", "")} <ExternalLink className="size-3" />
            </a>
          )}
          <span className="font-mono text-[10px] text-ash">{teamSkills.length} skills</span>
        </div>

        {error && <ErrorCard message={error} onRetry={() => void load()} />}
        {!list && !error && <SkeletonCards />}
        {list && teamSkills.length === 0 && (
          <div className="rounded-xl border border-silver/15 bg-coal/40 px-6 py-12 text-center text-sm text-porcelain/60">
            No skills logged from this team yet.
          </div>
        )}
        <motion.div layout className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {teamSkills.map((skill, i) => (
              <SkillCard key={skill.slug} skill={skill} onOpen={openSkill} index={i} />
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    );
  } else {
    content = (
      <div>
        <SectionHeader title={header.title} description={header.description} mode={mode} onMode={onMode} />

        {error && <ErrorCard message={error} onRetry={() => void load()} />}
        {!list && !error && <SkeletonCards />}

        {list && grouped.length === 0 && (
          <div className="rounded-xl border border-silver/15 bg-coal/40 px-6 py-12 text-center">
            <p className="text-sm text-porcelain">No skills match these filters.</p>
            <button
              onClick={() => {
                setQuery("");
                setTeamFilter("");
              }}
              className="mt-2 font-mono text-[10px] text-ember underline-offset-2 hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        )}

        <div className="space-y-8">
          {grouped.map(([team, items]) => (
            <section key={team}>
              <div className="sticky top-0 z-10 -mx-1 mb-3 flex items-center gap-2 bg-obsidian/90 px-1 py-2 backdrop-blur">
                <TeamMonogram team={team} />
                <h2 className="text-base font-semibold text-porcelain">{teamName(list, team)}</h2>
                <span className="font-mono text-[10px] text-ash">{items.length}</span>
                <button
                  onClick={() => navigate(`${SKILLS_BASE}/${team}`)}
                  className="ml-auto font-mono text-[10px] uppercase tracking-widest text-ash transition hover:text-porcelain cursor-pointer"
                >
                  view team →
                </button>
              </div>
              <motion.div layout className="grid gap-3 md:grid-cols-2">
                <AnimatePresence initial={false}>
                  {items.map((skill, i) => (
                    <SkillCard key={skill.slug} skill={skill} onOpen={openSkill} index={i} />
                  ))}
                </AnimatePresence>
              </motion.div>
            </section>
          ))}
        </div>

        <div className="mt-10 flex justify-end">
          <HermitPanel className="w-full max-w-sm" />
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {mode === "agent" ? (
        <div>
          <SectionHeader
            title={`Skills Library${route.view === "home" ? "" : ` — ${route.view === "team" ? route.team : route.skill}`} — Agent View`}
            description="The catalog exactly as /api/v1/skills publishes it."
            mode={mode}
            onMode={onMode}
          />
          <RawJson data={route.view === "skill" ? (detail ?? { loading: true }) : (list ?? { loading: true })} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[288px_minmax(0,1fr)]">
          {rail}
          <div className="min-w-0">{content}</div>
        </div>
      )}
    </MotionConfig>
  );
}
