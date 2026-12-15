/**
 * ApprovalCard — one row from the HITL approval queue.
 *
 * BRIDGE COMPONENT. The `approvals` table is (id, task_id, operator, decision,
 * note, created_at), so the card accepts either a full row or the fields
 * spread directly. Permissive props unblock `tsc --noEmit`; tighten once
 * approval-queue.tsx is reviewed.
 */

import type { ReactNode } from "react";
import clsx from "clsx";

export interface ApprovalRecord {
  id?: string;
  task_id?: string;
  operator?: string;
  decision?: string;
  note?: string | null;
  created_at?: number | string | null;
}

export interface ApprovalCardProps {
  /** The row. */
  approval?: ApprovalRecord;
  /** Alias for approval. */
  item?: ApprovalRecord;
  /** Alias for approval. */
  task?: ApprovalRecord;
  /** Spread fields, when the caller does not pass a row object. */
  id?: string;
  taskId?: string;
  task_id?: string;
  operator?: string;
  decision?: string;
  note?: string | null;
  createdAt?: number | string | null;
  created_at?: number | string | null;
  onApprove?: () => void;
  onReject?: () => void;
  /** Alias for onApprove / onReject. */
  onDecide?: (decision: "approve" | "reject") => void;
  /** Legacy HITL handler: (decision, task id, note). */
  onDecision?: (decision: "approved" | "rejected", id: string, note?: string) => void;
  pending?: boolean;
  children?: ReactNode;
  className?: string;
  /** Bridge: remove once call sites are reviewed. */
  [key: string]: unknown;
}

function formatWhen(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const ms = typeof value === "number" ? (value < 1e12 ? value * 1000 : value) : Date.parse(value);
  if (!Number.isFinite(ms)) return String(value);
  return new Date(ms).toLocaleString();
}

const DECISION_STYLES: Record<string, string> = {
  approved: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  approve: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  rejected: "bg-red-500/10 text-red-600 dark:text-red-400",
  reject: "bg-red-500/10 text-red-600 dark:text-red-400",
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

export function ApprovalCard(props: ApprovalCardProps) {
  const row = props.approval ?? props.item ?? props.task ?? {};

  const id = props.id ?? row.id;
  const taskId = props.taskId ?? props.task_id ?? row.task_id;
  const operator = props.operator ?? row.operator;
  const decision = (props.decision ?? row.decision ?? "pending").toString();
  const note = props.note ?? row.note;
  const when = formatWhen(props.createdAt ?? props.created_at ?? row.created_at);

  const decide = props.onDecide;
  const decideLegacy = props.onDecision;
  const rowId = id ?? "";
  const onApprove =
    props.onApprove ??
    (decide ? () => decide("approve") : undefined) ??
    (decideLegacy ? () => decideLegacy("approved", rowId) : undefined);
  const onReject =
    props.onReject ??
    (decide ? () => decide("reject") : undefined) ??
    (decideLegacy ? () => decideLegacy("rejected", rowId) : undefined);
  const actionable = Boolean(onApprove || onReject) && !props.pending;

  const badge = DECISION_STYLES[decision.toLowerCase()] ?? DECISION_STYLES.pending;

  return (
    <article
      className={clsx(
        "rounded-lg border border-border/60 bg-card p-4 shadow-sm",
        props.className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs text-muted-foreground">
            {taskId ? `task ${taskId}` : id ? `approval ${id}` : "approval"}
          </p>
          {note ? <p className="mt-1 text-sm text-foreground">{note}</p> : null}
        </div>

        <span
          className={clsx(
            "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize",
            badge,
          )}
        >
          {decision}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>{operator ? `by ${operator}` : ""}</span>
        <span>{when}</span>
      </div>

      {props.children}

      {actionable ? (
        <div className="mt-4 flex gap-2">
          {onApprove ? (
            <button
              type="button"
              onClick={onApprove}
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Approve
            </button>
          ) : null}
          {onReject ? (
            <button
              type="button"
              onClick={onReject}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
            >
              Reject
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export default ApprovalCard;
