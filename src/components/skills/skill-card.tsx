/**
 * Skill card: one catalog entry in the library grid.
 *
 * Whole card links to the skill page; the install copy button and the source
 * link stop propagation so they act on their own.
 */

import * as React from "react";
import { Check, Copy, ExternalLink, KeyRound, Scale } from "lucide-react";
import { motion } from "framer-motion";
import type { SkillSummary } from "@/lib/api";

export function TeamMonogram({ team, size = "md" }: { team: string; size?: "sm" | "md" }) {
  const letter = team.charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={
        (size === "sm" ? "size-5 text-[10px] " : "size-7 text-xs ") +
        "inline-flex shrink-0 items-center justify-center rounded-md border border-shell/30 bg-shell/10 font-mono font-semibold text-shell"
      }
    >
      {letter}
    </span>
  );
}

export function InstallLine({ command }: { command: string }) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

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
    <div className="flex items-center gap-2 rounded-md border border-silver/10 bg-[#050505] px-2.5 py-1.5">
      <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-seam/85">$ {command}</code>
      <button
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy install command"}
        className="shrink-0 text-ash transition hover:text-porcelain cursor-pointer"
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
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      className="group flex flex-col gap-3 rounded-xl border border-silver/15 bg-coal/70 p-4 transition-colors hover:border-shell/35 hover:bg-coal"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <TeamMonogram team={skill.team} size="sm" />
          <button
            onClick={() => onOpen(skill.slug)}
            className="min-w-0 truncate text-left text-sm font-semibold text-porcelain transition group-hover:text-chrome cursor-pointer"
          >
            {skill.name}
          </button>
        </div>
        <span className="shrink-0 rounded-full border border-silver/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-ash">
          {skill.team}
        </span>
      </div>

      <p className="line-clamp-2 text-xs leading-relaxed text-porcelain/60">
        {skill.description || "No description in this skill's frontmatter."}
      </p>

      {skill.install && <InstallLine command={skill.install} />}

      <div className="mt-auto flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-widest text-ash">
        <span className="inline-flex items-center gap-1" title={`License: ${skill.license}`}>
          <Scale className="size-3" /> {skill.license === "unknown" ? "license n/a" : skill.license.split(".")[0].slice(0, 24)}
        </span>
        {skill.requiredKeys.length > 0 && (
          <span className="inline-flex items-center gap-1 text-ember/80" title={skill.requiredKeys.join(", ")}>
            <KeyRound className="size-3" /> key
          </span>
        )}
        {skill.sourceUrl && (
          <a
            href={skill.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="ml-auto inline-flex items-center gap-1 normal-case tracking-normal text-ash transition hover:text-porcelain"
          >
            GitHub <ExternalLink className="size-3" />
          </a>
        )}
      </div>
    </motion.article>
  );
}
