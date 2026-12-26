import { skillDisplay, TEAM_DISPLAY } from "../../../shared/skill-labels";
/**
 * Skills page (/studio/skills, /studio/skills/:team, /studio/skills/:team/:skill).
 *
 * One catalog, two consumers: this page reads it over /api/v1/skills, the agent
 * runtime loads the same files by slug. The rail (search, publisher filters,
 * sponsors) is the library's own sidebar inside the Studio shell; the card band
 * is grouped by team. Design: design-briefs/SKILLS-LIBRARY-DESIGN.md.
 */

import * as React from "react";
import clsx from "clsx";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  KeyRound,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { SectionHeader } from "@/components/studio/section-header";
import { InstallLine, SkillCard, TeamMonogram } from "@/components/skills/skill-card";
import { LibraryRail } from "@/components/skills/library-rail";
import { HermitPanel } from "@/components/skills/hermit-panel";
import { SkillBody } from "@/components/skills/skill-body";
import { fetchSkill, fetchSkills, type SkillDetail, type SkillList, type SkillSummary } from "@/lib/api";
import { matchesQuery, resolveSkillsRoute, SKILLS_BASE, teamRepo, type SkillsRoute } from "@/lib/skills-route";

const LABEL = "text-[11px] font-medium uppercase tracking-[0.08em] text-smoke";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seam/60";
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function teamName(list: SkillList | null, id: string): string {
  return TEAM_DISPLAY[id] ?? list?.teams.find((t) => t.id === id)?.name ?? id;
}

/** Turn the shell toward the chosen publisher: a small, stable rotation. */
function facingFor(team: string): number {
  let h = 0;
  for (const ch of team) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (h % 41) - 20;
}

// ── Small pieces ───────────────────────────────────────────────────────────

/**
 * One publisher tile: 0 radius, hairline-separated, hover sheen.
 *
 * The pill is gone on purpose: the rail is a bento grid of rectangles, and
 * the active tile is marked by a seam hairline along its top edge.
 */
function TeamTile({
  active,
  label,
  count,
  onClick,
  wide = false,
}: {
  active: boolean;
  label: string;
  count?: number;
  onClick: () => void;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-all={wide || undefined}
      className={clsx(
        "group relative flex min-w-0 overflow-hidden p-2 text-left",
        "transition-colors duration-200 ease-out cursor-pointer",
        active ? "bg-cinder" : "bg-pitch hover:bg-cinder",
        FOCUS
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(120% 140% at 0% 0%, rgba(47,184,166,0.16) 0%, rgba(227,82,52,0.08) 45%, transparent 70%)",
        }}
      />
      <span className="relative flex min-w-0 items-center gap-1.5">
        <span className="skills-library-publisher-label text-[11px] font-medium tracking-[0.02em] text-porcelain/80 transition-colors duration-200 group-hover:text-porcelain">
          {label}
        </span>
      </span>
      <span
        className={clsx(
          "relative shrink-0 font-mono text-[13px] leading-none tabular-nums transition-colors duration-200",
          active ? "text-seam" : "text-smoke group-hover:text-seam"
        )}
      >
        {count ?? "·"}
      </span>
      {active && <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-shell" />}
    </button>
  );
}

function FilterGrid({
  list,
  active,
  onPick,
}: {
  list: SkillList | null;
  active: string;
  onPick: (team: string) => void;
}) {
  return (
    <div className="skills-library-publisher-grid mt-2 gap-px border border-loam bg-loam">
      <TeamTile wide active={!active} label="All" count={list?.total} onClick={() => onPick("")} />
      {(list?.teams ?? []).map((team) => (
        <TeamTile
          key={team.id}
          active={active === team.id}
          label={teamName(list, team.id)}
          count={team.count}
          onClick={() => onPick(active === team.id ? "" : team.id)}
        />
      ))}
    </div>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative" role="search">
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-smoke" />
      <input
        data-skill-search
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search skills, teams, commands"
        aria-label="Search skills, teams, commands"
        className={clsx(
          "h-10 w-full rounded-md border border-loam bg-pitch pl-9 pr-9 text-[13px] text-porcelain placeholder:text-smoke/70",
          FOCUS
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm text-smoke transition-colors duration-150 hover:text-porcelain cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seam/60"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-loam px-1.5 font-mono text-[10px] text-smoke"
        >
          /
        </kbd>
      )}
    </div>
  );
}

function Crumbs({ items }: { items: Array<{ label: string; onClick?: () => void }> }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-[13px] text-smoke">
      {items.map((item, i) => (
        <React.Fragment key={`${item.label}-${i}`}>
          {i > 0 && <ChevronRight aria-hidden className="size-3.5 text-smoke/60" />}
          {item.onClick ? (
            <button
              type="button"
              onClick={item.onClick}
              className={clsx("rounded-sm transition-colors duration-150 hover:text-porcelain cursor-pointer", FOCUS)}
            >
              {item.label}
            </button>
          ) : (
            <span aria-current="page" className="text-porcelain/80">
              {item.label}
            </span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

function MetaBadge({
  icon: Icon,
  children,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-shell/20 bg-shell/5 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-shell"
    >
      <Icon aria-hidden className="size-3" />
      {children}
    </span>
  );
}

function SkeletonCards({ n = 4 }: { n?: number }) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="h-40 animate-pulse rounded-xl border border-loam bg-coal/60" />
      ))}
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-blood/40 bg-blood/10 px-4 py-3">
      <p className="font-mono text-xs text-porcelain">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className={clsx(
          "mt-2 inline-flex items-center gap-1.5 rounded-md border border-silver/25 px-2.5 py-1 text-xs text-porcelain transition-colors duration-150 hover:border-ember/50 cursor-pointer",
          FOCUS
        )}
      >
        <RefreshCw className="size-3" /> Retry
      </button>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────

export function SkillsPage() {
  const [route, setRoute] = React.useState<SkillsRoute>(() => resolveSkillsRoute(window.location.pathname));
  const [list, setList] = React.useState<SkillList | null>(null);
  const [detail, setDetail] = React.useState<SkillDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const [teamFilter, setTeamFilter] = React.useState(() => new URLSearchParams(window.location.search).get("team") ?? "");
  const [railOpen, setRailOpen] = React.useState(false);

  const navigate = React.useCallback((path: string) => {
    setRailOpen(false);
    window.history.pushState(null, "", path);
    setRoute(resolveSkillsRoute(path));
    window.scrollTo({ top: 0 });
  }, []);

  React.useEffect(() => {
    const onPop = () => {
      setRailOpen(false);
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

  // "/" focuses the visible search field; Escape closes the filter drawer.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRailOpen(false);
        return;
      }
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const input = [...document.querySelectorAll<HTMLInputElement>("[data-skill-search]")].find(
        (el) => el.offsetParent !== null
      );
      if (input) {
        e.preventDefault();
        input.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    if (!railOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [railOpen]);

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
    () =>
      (list?.skills ?? []).filter(
        (s) => (!teamFilter || s.team === teamFilter) && matchesQuery(s, query)
      ),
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

  const repos = React.useMemo(() => {
    const map = new Map<string, string | null>();
    for (const team of list?.teams ?? []) map.set(team.id, teamRepo(list?.skills ?? [], team.id));
    return map;
  }, [list]);

  const openSkill = React.useCallback((slug: string) => navigate(`${SKILLS_BASE}/${slug}`), [navigate]);
  const clearFilters = React.useCallback(() => {
    setQuery("");
    setTeamFilter("");
  }, []);

  const title =
    route.view === "home"
      ? "Skills"
      : route.view === "team"
        ? teamName(list, route.team)
        : skillDisplay(detail?.name ?? route.skill);

  const description =
    route.view === "home"
      ? "Find skills by publisher, task or tool."
      : route.view === "team"
        ? `Every skill in the catalog from ${teamName(list, route.team)}.`
        : detail?.description || `A skill from ${teamName(list, route.team)}.`;

  const renderRail = (onPick: (team: string) => void) => (
    <div className="flex h-full min-h-0 flex-col">
      <button
        type="button"
        onClick={() => navigate(SKILLS_BASE)}
        className={clsx("group flex w-full items-center gap-2.5 rounded-md text-left cursor-pointer", FOCUS)}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-shell/30 bg-shell/10 transition-colors duration-150 group-hover:border-shell/60">
          <span aria-hidden className="font-mono text-sm font-bold text-shell">~</span>
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-porcelain transition-colors duration-150 group-hover:text-lamp">
            Clawdy Skills
          </span>
          <span className="block text-[10px] uppercase tracking-[0.14em] text-smoke">Browse by publisher</span>
        </span>
      </button>

      <div className="mt-5">
        <SearchField value={query} onChange={setQuery} />
      </div>

      <div className="skills-library-publishers mt-5">
        <p className={LABEL}>Publishers</p>
        <FilterGrid list={list} active={teamFilter} onPick={onPick} />
        {(query || teamFilter) && (
          <button
            type="button"
            onClick={clearFilters}
            className={clsx(
              "mt-3 rounded-sm text-[11px] font-medium uppercase tracking-[0.08em] text-ember/90 transition-colors duration-150 hover:text-lamp cursor-pointer",
              FOCUS
            )}
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="mt-6 border-t border-loam pt-4">
        <p className={LABEL}>Client access</p>
        <p className="mt-2 text-[12px] leading-relaxed text-smoke">
          Public JSON, no key. Agents load a skill by slug before running it.
        </p>
        <div className="mt-2 space-y-1.5">
          <InstallLine command="curl https://clawdyclaw.com/api/v1/skills" />
          <InstallLine command="curl https://clawdyclaw.com/api/v1/skills/<team>/<skill>" />
        </div>
      </div>

      <div className="mt-auto pt-6">
        <div className="border-t border-loam pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-smoke">
          {filtered.length} of {list?.total ?? "·"} skills · {list?.teams.length ?? "·"} teams
        </div>
        <button
          type="button"
          onClick={() => {
            clearFilters();
            navigate(SKILLS_BASE);
          }}
          className={clsx(
            "mt-2 inline-flex items-center gap-1 rounded-sm text-[11px] font-medium uppercase tracking-[0.08em] text-smoke transition-colors duration-150 hover:text-porcelain cursor-pointer",
            FOCUS
          )}
        >
          Browse all skills <ChevronRight aria-hidden className="size-3" />
        </button>
      </div>
    </div>
  );

  let content: React.ReactNode;

  if (route.view === "skill") {
    content = (
      <div>
        <Crumbs
          items={[
            { label: "Skills", onClick: () => navigate(SKILLS_BASE) },
            { label: teamName(list, route.team), onClick: () => navigate(`${SKILLS_BASE}/${route.team}`) },
            { label: skillDisplay(route.skill) },
          ]}
        />
        <SectionHeader title={title} description={description} />

        {detailError && (
          <div className="mt-4">
            <ErrorCard
              message={detailError}
              onRetry={() => navigate(`${SKILLS_BASE}/${route.team}/${route.skill}`)}
            />
          </div>
        )}
        {!detail && !detailError && (
          <div className="flex items-center gap-2 py-16 text-sm text-smoke">
            <Loader2 className="size-4 animate-spin" /> Loading {route.skill}…
          </div>
        )}

        {detail && (
          <motion.article
            key={detail.slug}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="mt-5 max-w-[760px]"
          >
            <div className="rounded-xl border border-loam bg-coal p-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`${SKILLS_BASE}/${detail.team}`)}
                  className={clsx(
                    "inline-flex items-center gap-2 rounded-full border border-loam bg-pitch px-2 py-0.5 text-[11px] font-medium tracking-[0.08em] text-ember transition-colors duration-150 hover:border-bark hover:text-lamp cursor-pointer",
                    FOCUS
                  )}
                >
                  <TeamMonogram team={detail.team} size="sm" />
                  {teamName(list, detail.team)}
                </button>
                <MetaBadge icon={Scale} title={`License: ${detail.license}`}>
                  {detail.license}
                </MetaBadge>
                {detail.requiredKeys.map((key) => (
                  <MetaBadge key={key} icon={KeyRound} title={`Requires ${key}; the value lives in the vault`}>
                    {key}
                  </MetaBadge>
                ))}
                {detail.requiredKeys.length > 0 && (
                  <a
                    href="/studio/vault"
                    className={clsx(
                      "rounded-sm text-[11px] font-medium uppercase tracking-[0.08em] text-shell transition-colors duration-150 hover:text-seam",
                      FOCUS
                    )}
                  >
                    Open vault →
                  </a>
                )}
              </div>

              {detail.install && (
                <div className="mt-4">
                  <InstallLine command={detail.install} />
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {detail.sourceUrl && (
                  <a
                    href={detail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={clsx(
                      "inline-flex items-center gap-1.5 rounded-md border border-loam px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-smoke transition-colors duration-150 hover:border-bark hover:text-porcelain",
                      FOCUS
                    )}
                  >
                    Source on GitHub <ExternalLink aria-hidden className="size-3" />
                  </a>
                )}
                <span className="min-w-0 truncate font-mono text-[11px] text-smoke/80">{detail.file}</span>
              </div>
            </div>

            <section className="mt-6" aria-labelledby="client-access">
              <h2 id="client-access" className={LABEL}>
                Client access
              </h2>
              <div className="mt-2 max-w-[560px]">
                <InstallLine command={`curl https://clawdyclaw.com/api/v1/skills/${detail.slug}`} />
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-smoke">
                Agents load it by slug{" "}
                <code className="rounded-sm border border-loam bg-pitch px-1.5 py-0.5 font-mono text-[12px] text-seam">
                  {detail.slug}
                </code>
                {detail.bodyPublishable
                  ? "; the body ships in the response."
                  : "; the body links out to the source."}
              </p>
            </section>

            {detail.whenToUse.length > 0 && (
              <section className="mt-6" aria-labelledby="when-to-use">
                <h2 id="when-to-use" className={LABEL}>
                  When to use
                </h2>
                <ul className="mt-2 space-y-1.5">
                  {detail.whenToUse.map((item, i) => (
                    <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-porcelain/85">
                      <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-ember/80" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {detail.body ? (
              <div className="mt-6 border-t border-loam pt-6">
                <SkillBody markdown={detail.body} />
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-loam bg-pitch p-6">
                <p className={LABEL}>Body not republished</p>
                <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-porcelain/70">
                  {detail.bodyNote ?? "This skill's body is not republished here."}
                </p>
                {detail.sourceUrl && (
                  <a
                    href={detail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={clsx(
                      "mt-3 inline-flex items-center gap-1.5 rounded-sm text-[13px] text-ember underline underline-offset-2 transition-colors duration-150 hover:text-lamp",
                      FOCUS
                    )}
                  >
                    Read it at the source <ExternalLink aria-hidden className="size-3" />
                  </a>
                )}
              </div>
            )}
          </motion.article>
        )}
      </div>
    );
  } else if (route.view === "team") {
    const teamSkills = (list?.skills ?? []).filter((s) => s.team === route.team);
    const repo = repos.get(route.team) ?? null;
    content = (
      <div>
        <Crumbs
          items={[{ label: "Skills", onClick: () => navigate(SKILLS_BASE) }, { label: teamName(list, route.team) }]}
        />
        <SectionHeader title={title} description={description} />

        <div className="mb-5 mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(SKILLS_BASE)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-md border border-loam px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-smoke transition-colors duration-150 hover:border-bark hover:text-porcelain cursor-pointer",
              FOCUS
            )}
          >
            <ArrowLeft aria-hidden className="size-3" /> Skills
          </button>
          {repo && (
            <a
              href={repo}
              target="_blank"
              rel="noopener noreferrer"
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-sm font-mono text-[11px] text-smoke transition-colors duration-150 hover:text-porcelain",
                FOCUS
              )}
            >
              {repo.replace("https://github.com/", "")} <ExternalLink aria-hidden className="size-3" />
            </a>
          )}
          <span className="font-mono text-[11px] text-shell">{teamSkills.length} skills</span>
        </div>

        {error && <ErrorCard message={error} onRetry={() => void load()} />}
        {!list && !error && <SkeletonCards />}
        {list && teamSkills.length === 0 && (
          <div className="rounded-xl border border-loam bg-coal px-6 py-12 text-center text-sm text-smoke">
            No skills logged from this team yet.
          </div>
        )}
        <motion.div layout className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence>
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
        <SectionHeader title={title} description={description} />

        {error && <ErrorCard message={error} onRetry={() => void load()} />}
        {!list && !error && <SkeletonCards />}

        {list && grouped.length === 0 && (
          <div className="rounded-xl border border-loam bg-coal px-6 py-12 text-center">
            {list.total === 0 ? (
              <>
                <p className="text-sm text-porcelain">The catalog is empty.</p>
                <p className="mx-auto mt-1 max-w-[52ch] text-[13px] leading-relaxed text-smoke">
                  Publish skills to D1 with{" "}
                  <code className="rounded-sm border border-loam bg-pitch px-1.5 py-0.5 font-mono text-[12px] text-seam">
                    scripts/ingest-skills.ts
                  </code>
                  , then reload this page.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-porcelain">No skills match these filters.</p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className={clsx(
                    "mt-2 rounded-sm text-[11px] font-medium uppercase tracking-[0.08em] text-ember transition-colors duration-150 hover:text-lamp cursor-pointer",
                    FOCUS
                  )}
                >
                  Clear filters
                </button>
              </>
            )}
          </div>
        )}

        <LayoutGroup>
          <div className="space-y-10">
            {grouped.map(([team, items]) => (
              <section key={team} aria-labelledby={`team-${team}`}>
                <div className="sticky top-0 z-10 -mx-2 mb-3 flex items-center gap-2.5 border-b border-loam bg-obsidian/95 px-2 py-2.5 backdrop-blur">
                  <TeamMonogram team={team} />
                  <h2 id={`team-${team}`} className="text-[20px] font-semibold leading-tight text-ember">
                    {teamName(list, team)}
                  </h2>
                  <span className="font-mono text-[11px] text-shell">{items.length}</span>
                  {repos.get(team) && (
                    <a
                      href={repos.get(team)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={clsx(
                        "hidden items-center gap-1 rounded-sm font-mono text-[11px] text-smoke transition-colors duration-150 hover:text-porcelain sm:inline-flex",
                        FOCUS
                      )}
                    >
                      {repos.get(team)!.replace("https://github.com/", "")}
                      <ExternalLink aria-hidden className="size-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`${SKILLS_BASE}/${team}`)}
                    className={clsx(
                      "ml-auto shrink-0 rounded-sm text-[11px] font-medium uppercase tracking-[0.08em] text-smoke transition-colors duration-150 hover:text-porcelain cursor-pointer",
                      FOCUS
                    )}
                  >
                    View team →
                  </button>
                </div>
                <motion.div layout className="grid items-start gap-3 md:grid-cols-2">
                  <AnimatePresence>
                    {items.map((skill, i) => (
                      <SkillCard key={skill.slug} skill={skill} onOpen={openSkill} index={i} />
                    ))}
                  </AnimatePresence>
                </motion.div>
              </section>
            ))}
          </div>
        </LayoutGroup>
      </div>
    );
  }

  if (route.view !== "home") {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-obsidian px-4 py-6 text-porcelain lg:px-8">
          <div className="mx-auto max-w-5xl">{content}</div>
        </div>
      </MotionConfig>
    );
  }

  const hermitFacing = teamFilter ? facingFor(teamFilter) : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen items-start gap-6 bg-obsidian px-4 py-6 text-porcelain lg:px-8">
        <LibraryRail>
          {renderRail(setTeamFilter)}
        </LibraryRail>

        <AnimatePresence>
          {railOpen && (
            <motion.div
              key="filters"
              className="fixed inset-0 z-40 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setRailOpen(false)}
                className="absolute inset-0 bg-obsidian/80 backdrop-blur-sm"
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Skills filters"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.3, ease: EASE }}
                className="absolute inset-y-0 left-0 w-80 max-w-[85vw] overflow-y-auto border-r border-loam bg-coal p-5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className={LABEL}>Filters</p>
                  <button
                    type="button"
                    onClick={() => setRailOpen(false)}
                    aria-label="Close filters"
                    className={clsx("rounded-sm text-smoke transition-colors hover:text-porcelain cursor-pointer", FOCUS)}
                  >
                    <X className="size-4" />
                  </button>
                </div>
                {renderRail((team) => {
                  setTeamFilter(team);
                  setRailOpen(false);
                })}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="min-w-0 flex-1 pb-24 xl:pb-40">
          <div className="mb-3 flex items-center gap-2 lg:hidden">
            <div className="min-w-0 flex-1">
              <SearchField value={query} onChange={setQuery} />
            </div>
            <button
              type="button"
              onClick={() => setRailOpen(true)}
              aria-label="Open filters"
              className={clsx(
                "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-loam bg-cinder px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-porcelain transition-colors duration-150 hover:border-bark cursor-pointer",
                FOCUS
              )}
            >
              <SlidersHorizontal aria-hidden className="size-3.5" /> Filters
              {teamFilter && <span aria-hidden className="size-1.5 rounded-full bg-shell" />}
            </button>
          </div>

          {content}

          <div className="mt-10 xl:hidden">
            <HermitPanel facing={hermitFacing} />
          </div>
        </div>

        <div className="pointer-events-none fixed bottom-6 right-6 z-10 hidden w-80 xl:block">
          <div className="pointer-events-auto">
            <HermitPanel facing={hermitFacing} />
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
