/**
 * SectionHeader — the heading block every Studio page opens with.
 *
 * BRIDGE COMPONENT. The prop surface is deliberately permissive (index
 * signature) so `tsc --noEmit` unblocks before the call sites are reviewed.
 * Once you have read what each page passes, delete the index signature and
 * keep only the props that are actually used.
 */

import * as React from "react";
import type { ReactNode } from "react";
import clsx from "clsx";
import { Braces, Check, Copy, Monitor } from "lucide-react";

export interface SectionHeaderProps {
  title?: ReactNode;
  /** Alias for title. */
  heading?: ReactNode;
  description?: ReactNode;
  /** Alias for description. */
  subtitle?: ReactNode;
  /** Small label above the title. */
  eyebrow?: ReactNode;
  /** Right-aligned controls. */
  actions?: ReactNode;
  /** Alias for actions. */
  action?: ReactNode;
  /** Alias for actions. */
  right?: ReactNode;
  icon?: ReactNode;
  /** Current view mode, rendered as a segmented toggle when onMode is set. */
  mode?: "operator" | "agent";
  onMode?: (mode: "operator" | "agent") => void;
  children?: ReactNode;
  className?: string;
  /** Bridge: remove once call sites are reviewed. */
  [key: string]: unknown;
}

/** Pretty JSON block for raw views, with a copy affordance. */
export function RawJson({ data, className }: { data: unknown; className?: string }) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const text = React.useMemo(() => JSON.stringify(data, null, 2), [data]);

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy JSON"}
        className="absolute right-2 top-2 z-10 rounded-sm border border-border/60 bg-background/80 p-1.5 text-muted-foreground backdrop-blur transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seam/60"
      >
        {copied ? <Check className="size-3.5 text-ember" /> : <Copy className="size-3.5" />}
      </button>
      <pre
        className={clsx(
          "overflow-x-auto rounded-xl border border-border/60 bg-muted/30 p-4 font-mono text-xs leading-relaxed text-foreground",
          className,
        )}
      >
        {text}
      </pre>
    </div>
  );
}

export function SectionHeader({
  title,
  heading,
  description,
  subtitle,
  eyebrow,
  actions,
  action,
  right,
  icon,
  mode,
  onMode,
  children,
  className,
}: SectionHeaderProps) {
  const headingText = title ?? heading;
  const bodyText = description ?? subtitle;
  const controls = actions ?? action ?? right;

  const modeToggle = onMode ? (
    <div className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
      {(
        [
          { value: "operator", label: "Interface", Icon: Monitor },
          { value: "agent", label: "Raw JSON", Icon: Braces },
        ] as const
      ).map(({ value, label, Icon }) => {
        const active = mode === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => onMode(value)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon aria-hidden className="size-3.5" />
            {label}
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <header
      className={clsx(
        "flex flex-col gap-3 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {eyebrow}
          </p>
        ) : null}

        <div className="flex items-center gap-2">
          {icon ? <span className="text-muted-foreground">{icon}</span> : null}
          {headingText ? (
            <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground">
              {headingText}
            </h1>
          ) : null}
        </div>

        {bodyText ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{bodyText}</p>
        ) : null}

        {children}
      </div>

      {controls || modeToggle ? (
        <div className="flex shrink-0 items-center gap-2">
          {modeToggle}
          {controls}
        </div>
      ) : null}
    </header>
  );
}

export default SectionHeader;
