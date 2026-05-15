"use client";

import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { type MarketplaceApp } from "@/lib/marketplace-data";
import { type AppConnectionStatus } from "@/hooks/use-marketplace-connections";

export interface EnrichedApp {
  app: MarketplaceApp;
  status: AppConnectionStatus;
}

/* ── Status badge ─────────────────────────────────────── */
function StatusBadge({ status }: { status: AppConnectionStatus }) {
  const styles = {
    ok:       { dot: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
    warning:  { dot: "bg-amber-500",   text: "text-amber-600 dark:text-amber-400"    },
    critical: { dot: "bg-red-500",     text: "text-red-600 dark:text-red-400"        },
    neutral:  { dot: "bg-border",      text: "text-muted-foreground"                 },
  };
  const s = styles[status.tone];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", s.dot)} />
      <span className={cn("text-xs font-medium", s.text)}>{status.label}</span>
    </span>
  );
}

/* ── App logo cell ────────────────────────────────────── */
function AppCell({ app }: { app: MarketplaceApp }) {
  return (
    <Link href={`/marketplace/app/${app.id}`} className="flex items-center gap-3 group min-w-0">
      <div
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 border border-border/40 dark:border-white/10"
        style={{ backgroundColor: app.logo.bg, color: "#fff" }}
      >
        {app.logo.initials}
      </div>
      <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
        {app.name}
      </span>
    </Link>
  );
}

/* ── My Apps table ────────────────────────────────────── */
interface MyAppsTableProps {
  apps: EnrichedApp[];
}

export function MyAppsTable({ apps }: MyAppsTableProps) {
  if (apps.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/60 dark:border-white/10 px-4 py-10 text-center">
        <p className="text-sm font-medium text-foreground">No apps connected yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Go to the Marketplace to connect your first integration.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/60 dark:border-white/10 overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 dark:border-white/10 bg-muted/40">
            <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              App
            </th>
            <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Status
            </th>
            <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">
              Organisation
            </th>
            <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">
              Last Sync
            </th>
            <th className="px-4 py-2.5 w-32" />
          </tr>
        </thead>
        <tbody>
          {apps.map(({ app, status }) => (
            <tr
              key={app.id}
              className="border-b border-border/40 dark:border-white/[0.06] last:border-0 hover:bg-muted/20 transition-colors"
            >
              <td className="px-4 py-3">
                <AppCell app={app} />
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={status} />
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground hidden md:table-cell">
                {status.externalOrgName ?? "—"}
              </td>
              <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                {status.lastSyncAt
                  ? new Date(status.lastSyncAt).toLocaleDateString()
                  : "Not run yet"}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1 justify-end">
                  <Link
                    href={`/marketplace/app/${app.id}`}
                    className="px-2.5 py-1 text-xs font-medium text-muted-foreground border border-border/60 dark:border-white/10 rounded-lg hover:bg-muted hover:text-foreground transition-colors"
                  >
                    Overview
                  </Link>
                  <button className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
