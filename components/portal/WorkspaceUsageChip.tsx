"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/format-bytes";
import { useTenantUsageQuery } from "@/hooks/use-tenant-usage";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { Building2, HardDrive, LayoutGrid, ListTodo, Users, UserSquare2, X } from "lucide-react";

function MeterBar({
  pct,
  danger,
}: {
  pct: number | null | undefined;
  danger?: boolean;
}) {
  if (pct == null) return null;
  return (
    <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-neutral-200/90 dark:bg-white/15">
      <span
        className={cn(
          "block h-full rounded-full transition-all",
          danger || pct >= 95 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-indigo-500",
        )}
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </span>
  );
}

/**
 * Platform plan usage: storage + seats + worksheets. Opens detail popover; links to Files & Plans.
 */
export function WorkspaceUsageChip() {
  const { data: u, isPending, isError } = useTenantUsageQuery();
  const { data: session } = usePortalSession();
  const { isClientPortalUser } = React.useMemo(() => derivePortalLabels(session), [session]);
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  if (isPending || isError || !u) {
    return null;
  }

  const {
    storage,
    users,
    worksheets,
    contacts,
    crmEntities,
    tasks,
    planName,
    planCode,
    subscriptionStatus,
  } = u;
  const hasCap = storage.limitBytes != null && storage.limitBytes > 0;
  const storagePct =
    storage.percentUsed ??
    (hasCap
      ? Math.min(100, Math.round((storage.usedBytes / storage.limitBytes!) * 100))
      : null);

  const worstPct = Math.max(
    storagePct ?? 0,
    users.percentUsed ?? 0,
    worksheets.percentUsed ?? 0,
    contacts.percentUsed ?? 0,
    crmEntities.percentUsed ?? 0,
    tasks.percentUsed ?? 0,
  );
  const warn = worstPct >= 80;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        title="Plan usage — storage, team, CRM, tasks"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "hidden max-w-[11rem] items-center gap-2 rounded-xl border border-border/60 bg-white/90 px-2.5 py-1.5 text-left shadow-sm transition-colors hover:bg-muted/80 dark:border-white/10 dark:bg-neutral-900/90 sm:inline-flex",
          warn && "border-amber-500/40 bg-amber-500/5",
        )}
      >
        <HardDrive className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Plan usage
          </span>
          <span className="block truncate text-[11px] font-semibold tabular-nums text-foreground">
            {formatBytes(storage.usedBytes)}
            {hasCap ? (
              <span className="font-normal text-muted-foreground"> / {formatBytes(storage.limitBytes!)}</span>
            ) : null}
          </span>
          {storagePct != null ? (
            <MeterBar pct={storagePct} danger={storagePct >= 95} />
          ) : null}
        </span>
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-[220] mt-1.5 max-h-[min(70vh,32rem)] w-[min(100vw-1.5rem,20rem)] overflow-y-auto rounded-xl border border-border/60 bg-popover p-3 shadow-xl dark:border-white/10 dark:bg-neutral-950 sm:left-0 sm:right-auto">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">Workspace usage</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {planName ?? "Plan"}
                {planCode ? <span className="text-muted-foreground"> · {planCode}</span> : null}
                {subscriptionStatus ? (
                  <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase">
                    {subscriptionStatus.replace(/_/g, " ")}
                  </span>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              aria-label="Close"
              onClick={() => setOpen(false)}
            >
              <X className="size-4" />
            </button>
          </div>

          <ul className="space-y-3 text-xs">
            <li>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <HardDrive className="size-3.5 text-indigo-500" />
                File storage
              </div>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {formatBytes(storage.usedBytes)}
                {hasCap ? (
                  <>
                    {" "}
                    / {formatBytes(storage.limitBytes!)}
                    {storagePct != null ? ` (${storagePct}%)` : null}
                  </>
                ) : (
                  <span className="text-muted-foreground"> · no fixed cap</span>
                )}
              </p>
              {storage.limitLabel ? (
                <p className="mt-0.5 text-[10px] text-muted-foreground">Plan: {storage.limitLabel}</p>
              ) : null}
              <MeterBar pct={storagePct} />
            </li>
            <li>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <Users className="size-3.5 text-violet-500" />
                Team seats
              </div>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {users.used}
                {users.limit != null ? ` / ${users.limit}` : " · unlimited"}
                {users.percentUsed != null ? ` (${users.percentUsed}%)` : null}
              </p>
              <MeterBar pct={users.percentUsed} danger={(users.percentUsed ?? 0) >= 95} />
            </li>
            <li>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <LayoutGrid className="size-3.5 text-emerald-500" />
                Worksheets
              </div>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {worksheets.used}
                {worksheets.limit != null ? ` / ${worksheets.limit}` : " · unlimited"}
                {worksheets.percentUsed != null ? ` (${worksheets.percentUsed}%)` : null}
              </p>
              <MeterBar pct={worksheets.percentUsed} danger={(worksheets.percentUsed ?? 0) >= 95} />
            </li>
            <li>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <UserSquare2 className="size-3.5 text-sky-500" />
                CRM contacts
              </div>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {contacts.used}
                {contacts.limit != null ? ` / ${contacts.limit}` : " · unlimited"}
                {contacts.percentUsed != null ? ` (${contacts.percentUsed}%)` : null}
              </p>
              <MeterBar pct={contacts.percentUsed} danger={(contacts.percentUsed ?? 0) >= 95} />
            </li>
            <li>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <Building2 className="size-3.5 text-amber-600" />
                CRM entities
              </div>
              <p className="mt-0.5 text-[10px] text-muted-foreground">Leads / records vs plan “clients” cap</p>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {crmEntities.used}
                {crmEntities.limit != null ? ` / ${crmEntities.limit}` : " · unlimited"}
                {crmEntities.percentUsed != null ? ` (${crmEntities.percentUsed}%)` : null}
              </p>
              <MeterBar pct={crmEntities.percentUsed} danger={(crmEntities.percentUsed ?? 0) >= 95} />
            </li>
            <li>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <ListTodo className="size-3.5 text-rose-500" />
                Tasks
              </div>
              <p className="mt-1 tabular-nums text-muted-foreground">
                {tasks.used}
                {tasks.limit != null ? ` / ${tasks.limit}` : " · unlimited"}
                {tasks.percentUsed != null ? ` (${tasks.percentUsed}%)` : null}
              </p>
              <MeterBar pct={tasks.percentUsed} danger={(tasks.percentUsed ?? 0) >= 95} />
            </li>
          </ul>

          <div className="mt-3 flex flex-wrap gap-2 border-t border-border/50 pt-3">
            <Link
              href="/file-center"
              className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-500"
              onClick={() => setOpen(false)}
            >
              Files
            </Link>
            {!isClientPortalUser ? (
              <>
                <Link
                  href="/tasks"
                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  Tasks
                </Link>
                <Link
                  href="/crm-v2"
                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  CRM
                </Link>
                <Link
                  href="/packages"
                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  Plans
                </Link>
                <Link
                  href="/team"
                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  Team
                </Link>
                <Link
                  href="/settings?tab=usage"
                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  Settings
                </Link>
              </>
            ) : null}
            {isClientPortalUser ? (
              <Link
                href="/settings?tab=usage"
                className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted"
                onClick={() => setOpen(false)}
              >
                Usage settings
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
