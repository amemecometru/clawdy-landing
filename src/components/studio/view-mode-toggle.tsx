/**
 * ViewModeToggle — segmented control for switching a page between views.
 *
 * BRIDGE COMPONENT. Accepts options as strings or objects, and the current
 * value under several likely prop names. Tighten once reviewed.
 */

import clsx from "clsx";

export type ViewModeOption =
  | string
  | { id: string; label?: string; icon?: React.ReactNode };

export interface ViewModeToggleProps {
  /** Current value. */
  value?: string;
  /** Aliases for value. */
  mode?: string;
  selected?: string;
  /** Options. Defaults to a generic pair when omitted. */
  options?: ViewModeOption[];
  views?: ViewModeOption[];
  onChange?: (value: string) => void;
  onValueChange?: (value: string) => void;
  onSelect?: (value: string) => void;
  label?: string;
  className?: string;
  /** Bridge: remove once call sites are reviewed. */
  [key: string]: unknown;
}

const DEFAULT_OPTIONS: ViewModeOption[] = [
  { id: "grid", label: "Grid" },
  { id: "list", label: "List" },
];

function normalize(option: ViewModeOption): { id: string; label: string; icon?: React.ReactNode } {
  return typeof option === "string"
    ? { id: option, label: option.charAt(0).toUpperCase() + option.slice(1) }
    : { id: option.id, label: option.label ?? option.id, icon: option.icon };
}

export function ViewModeToggle(props: ViewModeToggleProps) {
  const current = props.value ?? props.mode ?? props.selected ?? "";
  const raw = props.options ?? props.views ?? DEFAULT_OPTIONS;
  const options = raw.map(normalize);

  const change = props.onChange ?? props.onValueChange ?? props.onSelect;

  return (
    <div
      role="group"
      aria-label={props.label ?? "View mode"}
      className={clsx(
        "inline-flex items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1",
        props.className,
      )}
    >
      {options.map((option) => {
        const active = option.id === current;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => change?.(option.id)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default ViewModeToggle;
