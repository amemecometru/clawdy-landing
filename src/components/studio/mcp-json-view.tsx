/**
 * McpJsonView — read-only pretty-printed JSON, for MCP tool schemas and
 * request/response payloads.
 *
 * BRIDGE COMPONENT. Accepts the payload under several likely prop names so
 * the call site does not have to change; tighten once reviewed.
 */

import { useMemo, type ReactNode } from "react";
import clsx from "clsx";

export interface McpJsonViewProps {
  data?: unknown;
  /** Aliases for data. */
  value?: unknown;
  json?: unknown;
  body?: unknown;
  payload?: unknown;
  title?: ReactNode;
  /** Collapse to a fixed height with scroll. */
  maxHeight?: number | string;
  emptyLabel?: string;
  className?: string;
  /** Bridge: remove once call sites are reviewed. */
  [key: string]: unknown;
}

function stringify(input: unknown): string {
  if (input === undefined || input === null) return "";
  if (typeof input === "string") {
    // A JSON string is common from an API response — re-indent it.
    try {
      return JSON.stringify(JSON.parse(input), null, 2);
    } catch {
      return input;
    }
  }
  try {
    return JSON.stringify(input, null, 2);
  } catch {
    return String(input);
  }
}

export function McpJsonView({
  data,
  value,
  json,
  body,
  payload,
  title,
  maxHeight,
  emptyLabel = "No data",
  className,
}: McpJsonViewProps) {
  const source = data ?? value ?? json ?? body ?? payload;
  const text = useMemo(() => stringify(source), [source]);

  return (
    <div className={clsx("rounded-lg border border-border/60 bg-muted/30", className)}>
      {title ? (
        <div className="border-b border-border/60 px-3 py-2 text-xs font-medium text-muted-foreground">
          {title}
        </div>
      ) : null}

      {text ? (
        <pre
          className="overflow-auto p-3 text-xs leading-relaxed text-foreground"
          style={maxHeight ? { maxHeight } : undefined}
        >
          <code>{text}</code>
        </pre>
      ) : (
        <p className="p-3 text-xs text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}

export default McpJsonView;
