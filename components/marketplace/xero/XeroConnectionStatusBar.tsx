"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/relative-time";
import type { XeroConnectionStatus } from "@/hooks/use-integrations-catalog";
import { XeroBrand, XeroLogo } from "@/components/branding/xero-logo";
import { Activity, AlertTriangle, CheckCircle2, Wifi } from "lucide-react";

function healthMeta(health?: XeroConnectionStatus["connectionHealth"]) {
  switch (health) {
    case "healthy":
      return {
        label: "Healthy",
        className: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
        icon: CheckCircle2,
      };
    case "warning":
      return {
        label: "Needs attention",
        className: "bg-amber-500/15 text-amber-900 dark:text-amber-100",
        icon: AlertTriangle,
      };
    case "degraded":
      return {
        label: "Reconnect required",
        className: "bg-red-500/15 text-red-800 dark:text-red-200",
        icon: AlertTriangle,
      };
    default:
      return {
        label: "Not connected",
        className: "bg-muted text-muted-foreground",
        icon: Activity,
      };
  }
}

export function XeroConnectionStatusBar({
  connected,
  status,
  lastSyncAt,
  isLoading,
  totalOrganisations,
  activeOrganisations,
  onOrgBadgeClick,
}: {
  connected: boolean;
  status?: XeroConnectionStatus | null;
  lastSyncAt?: string | null;
  isLoading?: boolean;
  /** Total number of connected Xero tenants */
  totalOrganisations?: number;
  /** Number of active (non-ignored) tenants — used to show "2 of 3 active" */
  activeOrganisations?: number;
  /** Called when the "Connected" org-count badge is clicked */
  onOrgBadgeClick?: () => void;
}) {
  const health = healthMeta(status?.connectionHealth);
  const HealthIcon = health.icon;
  const tenantName = status?.tenant?.name ?? null;
  const syncLabel = lastSyncAt ? relativeTime(lastSyncAt) : "Never";

  const orgLabel =
    totalOrganisations && totalOrganisations > 0
      ? activeOrganisations !== undefined && activeOrganisations < totalOrganisations
        ? `${activeOrganisations} of ${totalOrganisations} active`
        : `${totalOrganisations} ${totalOrganisations === 1 ? "organisation" : "organisations"}`
      : null;

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <XeroLogo size={44} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {isLoading ? (
                "Checking connection…"
              ) : connected ? (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  Connected to <XeroBrand logoSize={22} textClassName="text-sm" />
                </span>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <XeroBrand logoSize={22} textClassName="text-sm" /> not connected
                </span>
              )}
            </p>
            {tenantName ? (
              <p className="truncate text-sm text-muted-foreground" title={tenantName}>
                {tenantName}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {connected ? "Organisation" : (
                  <Link
                    href="/marketplace/xero/connect"
                    className="inline-flex items-center gap-1.5 text-[#13B5EA] hover:underline"
                  >
                    Connect <XeroLogo size={20} framed={false} />
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {connected ? (
            <button
              type="button"
              onClick={onOrgBadgeClick}
              disabled={!onOrgBadgeClick}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200",
                onOrgBadgeClick && "cursor-pointer hover:bg-emerald-500/20 transition-colors",
                !onOrgBadgeClick && "cursor-default",
              )}
              title={onOrgBadgeClick ? "Scroll to Organisations panel" : undefined}
            >
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Connected{orgLabel ? ` · ${orgLabel}` : ""}
            </button>
          ) : null}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
              health.className,
            )}
          >
            <HealthIcon className="size-3.5" />
            {isLoading ? "…" : health.label}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-xs text-muted-foreground">
            <Wifi className="size-3.5" />
            Last sync {syncLabel}
          </span>
        </div>
      </div>

      {status?.reconnectRequired ? (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-100">
          Your <XeroBrand logoSize={18} textClassName="text-sm" /> connection needs to be refreshed.{" "}
          <Link
            href="/marketplace/xero/connect"
            className="inline-flex items-center gap-1 font-medium underline"
          >
            Reconnect to <XeroLogo size={18} framed={false} />
          </Link>
        </p>
      ) : null}
    </div>
  );
}
