"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  PENDING_INVITE:       { label: "Pending Invite",    cls: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200" },
  INVITE_SENT:          { label: "Invite Sent",       cls: "border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-200" },
  PROCESSING:           { label: "In Progress",       cls: "border-violet-500/30 bg-violet-500/10 text-violet-800 dark:text-violet-200" },
  COMPLETED:            { label: "Completed",         cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" },
  FAILED:               { label: "Failed",            cls: "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200" },
  EXPIRED:              { label: "Expired",           cls: "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300" },
  PASS:                 { label: "Pass",              cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" },
  FAIL:                 { label: "Fail",              cls: "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200" },
  PARTIAL:              { label: "Partial",           cls: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200" },
  ACTIVE:               { label: "Active",            cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" },
  PENDING_CONFIRMATION: { label: "Pending",           cls: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200" },
  OVERDUE:              { label: "Overdue",           cls: "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200" },
  ONE_TIME_DONE:        { label: "Done",              cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" },
  SKIPPED:              { label: "Skipped",           cls: "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300" },
  AML_FLAGGED:          { label: "AML Flagged",       cls: "border-red-600/30 bg-red-600/10 text-red-900 dark:text-red-200" },
  CLEARED:              { label: "Cleared",           cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200" },
};

export function VerifimeStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const meta = STATUS_MAP[status] ?? {
    label: status.replace(/_/g, " "),
    cls: "border-border bg-muted text-muted-foreground",
  };
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full text-[10px] font-bold uppercase", meta.cls, className)}
    >
      {meta.label}
    </Badge>
  );
}
