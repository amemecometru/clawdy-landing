/**
 * The hermit carry mark and its panel.
 *
 * Inline SVG on purpose: the shell is the brand mark, it should stay crisp at
 * any size with no asset pipeline. Teal shell = system, warm interior = home,
 * cyan only as seam light. `facing` turns the shell toward the chosen team
 * (the signature moment when a publisher filter is picked).
 */

import * as React from "react";
import clsx from "clsx";
import { motion } from "framer-motion";

export function HermitMark({ className, facing = 0 }: { className?: string; facing?: number }) {
  const glowId = React.useId();

  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="The hermit carrying its workshop" className={className}>
      <defs>
        <radialGradient id={glowId} cx="46%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#f0b56a" stopOpacity="0.85" />
          <stop offset="45%" stopColor="#e35234" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#2fb8a6" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="62" cy="56" r="50" fill={`url(#${glowId})`} />

      <motion.g
        fill="none"
        stroke="#2fb8a6"
        strokeLinecap="round"
        animate={{ rotate: facing }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "62px 60px" }}
      >
        <path
          d="M96 60 C 96 80 80 96 60 96 C 42 96 28 82 28 64 C 28 47 42 34 58 34 C 72 34 83 45 83 58 C 83 69 74 78 63 78 C 54 78 47 71 47 62 C 47 55 52 50 59 50"
          strokeWidth="3"
          opacity="0.95"
        />
        <path
          d="M96 60 C 96 80 80 96 60 96 C 42 96 28 82 28 64 C 28 47 42 34 58 34 C 72 34 83 45 83 58"
          strokeWidth="9"
          opacity="0.12"
        />
        <path d="M90 38 C 80 28 66 22 52 24" strokeWidth="2" opacity="0.45" />
        <path d="M100 52 C 100 44 98 36 94 30" strokeWidth="2" opacity="0.35" />
      </motion.g>

      <g stroke="#2fb8a6" strokeWidth="2" strokeLinecap="round" opacity="0.55">
        <path d="M76 24 L 78 30" />
        <path d="M62 20 L 62 26" />
        <path d="M48 22 L 46 28" />
      </g>

      <g fill="#f0b56a">
        <circle cx="59" cy="50" r="4" fill="#f0b56a" opacity="0.95" />
        <circle cx="59" cy="50" r="10" fill="#f0b56a" opacity="0.18" />
      </g>

      <g stroke="#8fe8e1" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.8">
        <path d="M34 96 C 30 101 28 105 27 109" />
        <path d="M52 100 C 50 104 49 108 48 111" />
      </g>
      <g fill="#d7cac9">
        <circle cx="22" cy="112" r="2.4" />
        <circle cx="45" cy="113" r="2.4" />
      </g>
    </svg>
  );
}

export function HermitPanel({ className, facing = 0 }: { className?: string; facing?: number }) {
  return (
    <aside
      className={clsx(
        "relative overflow-hidden rounded-2xl border border-loam bg-pitch p-6",
        "shadow-[inset_0_1px_0_rgba(47,184,166,0.25),0_8px_24px_-12px_rgba(0,0,0,0.6)]",
        className
      )}
    >
      <div className="flex items-start gap-4">
        <HermitMark className="size-20 shrink-0" facing={facing} />
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-shell">The hermit</p>
          <p className="mt-1 text-[15px] font-medium text-porcelain">Carrying the workshop</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-smoke">
            Load any skill by slug. The same files agents read at runtime.
          </p>
        </div>
      </div>
      <div className="mt-4 rounded border border-loam bg-obsidian px-3 py-2 font-mono text-[11px] leading-relaxed text-smoke">
        <p className="truncate">
          <span className="text-ember">$</span> curl /api/v1/skills/cloudflare/web-perf
        </p>
        <p>
          <span className="text-shell">→</span> {"{ slug, license, requiredKeys, body }"}
        </p>
      </div>
    </aside>
  );
}
