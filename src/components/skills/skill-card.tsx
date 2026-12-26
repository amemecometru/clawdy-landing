import { skillDisplay, teamDisplay } from "../../../shared/skill-labels";
/**
 * Skill card: one catalog entry in the library grid.
 *
 * The whole card links to its skill page: the name anchor stretches an
 * overlay across the card, and the install copy button and GitHub link sit
 * above that overlay so they act on their own.
 */

import * as React from "react";
import clsx from "clsx";
import { Check, Copy, ExternalLink, KeyRound, Scale } from "lucide-react";
import { motion } from "framer-motion";
import type { SkillSummary } from "@/lib/api";
import { SKILLS_BASE } from "@/lib/skills-route";

export function TeamMonogram({ team, size = "md" }: { team: string; size?: "sm" | "md" }) {
  const letter = team.charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-md border border-shell/30 bg-shell/10 font-mono font-semibold text-shell",
        size === "sm" ? "size-5 text-[10px]" : "size-7 text-xs"
      )}
    >
      {letter}
    </span>
  );
}

export function InstallLine({ command }: { command: string }) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const copy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="relative z-10 flex min-w-0 items-center gap-2 rounded border border-loam bg-pitch px-2.5 py-2">
      <code className="min-w-0 flex-1 truncate font-mono text-[12px] leading-normal text-seam/90">
        <span className="text-smoke">$ </span>
        {command}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy install command"}
        className="shrink-0 rounded-sm text-smoke transition-colors duration-150 hover:text-porcelain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seam/60 cursor-pointer"
      >
        {copied ? <Check className="size-3.5 text-ember" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}

export function SkillCard({
  skill,
  onOpen,
  index = 0,
}: {
  skill: SkillSummary;
  onOpen: (slug: string) => void;
  index?: number;
}) {
  const href = `${SKILLS_BASE}/${skill.slug}`;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      viewport={{ once: true, margin: "-32px" }}
      transition={{ duration: 0.6, delay: Math.min(index * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      className="group relative flex min-w-0 flex-col gap-3 rounded-xl border border-loam bg-coal p-5 transition-colors duration-150 hover:border-bark hover:bg-cinder hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <TeamMonogram team={skill.team} size="sm" />
          <h3 className="min-w-0 truncate text-[16px] font-semibold leading-snug text-porcelain">
            <a
              href={href}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onOpen(skill.slug);
              }}
              className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-seam/60"
            >
              {skillDisplay(skill.name)}
            </a>
          </h3>
        </div>
        <span className="shrink-0 rounded-full border border-loam bg-pitch px-2 py-0.5 font-mono text-[10px] tracking-wide text-smoke">
          {teamDisplay(skill.team)}
        </span>
      </div>

      <p className="line-clamp-2 text-[13px] leading-relaxed text-smoke">
        {skill.description || "No description in this skill's frontmatter."}
      </p>

      {skill.install && <InstallLine command={skill.install} />}

      <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-smoke">
        <span
          className="inline-flex items-center gap-1 rounded-full border border-shell/20 bg-shell/5 px-1.5 py-0.5 text-shell"
          title={`License: ${skill.license}`}
        >
          <Scale aria-hidden className="size-3" />
          {skill.license === "unknown" ? "license n/a" : skill.license.split(".")[0].slice(0, 24)}
        </span>
        {skill.requiredKeys.length > 0 && (
          <span
            className="inline-flex items-center gap-1 rounded-full border border-shell/20 bg-shell/5 px-1.5 py-0.5 text-shell"
            title={`Requires: ${skill.requiredKeys.join(", ")}`}
          >
            <KeyRound aria-hidden className="size-3" /> key
          </span>
        )}
        {skill.sourceUrl && (
          <a
            href={skill.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 ml-auto inline-flex items-center gap-1 normal-case tracking-normal text-smoke transition-colors duration-150 hover:text-porcelain"
          >
            GitHub <ExternalLink aria-hidden className="size-3" />
          </a>
        )}
      </div>
    </motion.article>
  );
}
