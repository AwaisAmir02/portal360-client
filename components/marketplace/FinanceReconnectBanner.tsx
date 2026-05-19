"use client";

import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProviderStatus } from "@/lib/finance-types";
import { ManageAccountingFilesModal } from "@/components/marketplace/ManageAccountingFilesModal";

function providerLabel(p: ProviderStatus["provider"]) {
  if (p === "XERO") return "Xero";
  if (p === "QUICKBOOKS") return "QuickBooks";
  return "MYOB";
}

function providerReconnectUrl(p: ProviderStatus["provider"]) {
  if (p === "XERO") return "/marketplace/xero";
  if (p === "QUICKBOOKS") return "/marketplace/quickbooks";
  return "/marketplace/myob";
}

interface FinanceReconnectBannerProps {
  statuses: ProviderStatus[];
  lastSyncAt?: string | null;
  cacheOnly?: boolean;
}

export function FinanceReconnectBanner({ statuses, lastSyncAt, cacheOnly }: FinanceReconnectBannerProps) {
  const [manageOpen, setManageOpen] = useState(false);

  const needsAttention = statuses.filter(
    (s) => s.status === "needs_reauth" || s.status === "disconnected",
  );

  if (!needsAttention.length) return null;

  const isSingle = needsAttention.length === 1;
  const single = needsAttention[0]!;

  return (
    <>
      <div
        role="alert"
        className={cn(
          "flex flex-wrap items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3",
          "dark:border-amber-500/30 dark:bg-amber-500/15",
        )}
      >
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="min-w-0 flex-1 space-y-1">
          {isSingle ? (
            <>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {single.status === "disconnected"
                  ? `${providerLabel(single.provider)} file disconnected`
                  : `${providerLabel(single.provider)} connection needs re-authorisation`}
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
                {single.status === "disconnected"
                  ? `Your ${providerLabel(single.provider)} connection is no longer active. Reconnect to resume syncing.`
                  : `Your ${providerLabel(single.provider)} authorisation has expired. Reconnect to resume data access.`}
                {cacheOnly ? (
                  <>
                    {" "}
                    <span className="inline-flex items-center gap-1 font-medium">
                      <RefreshCw className="size-3" />
                      Showing cached data
                    </span>
                    {lastSyncAt
                      ? ` from ${new Date(lastSyncAt).toLocaleString()}.`
                      : "."}
                  </>
                ) : null}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {needsAttention.length} accounting connections need attention
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
                {needsAttention.map((s) => providerLabel(s.provider)).join(" · ")}
                {cacheOnly ? " — showing cached data." : ""}
              </p>
            </>
          )}
        </div>

        {isSingle ? (
          <a
            href={providerReconnectUrl(single.provider)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700",
            )}
          >
            <RefreshCw className="size-3" />
            Reconnect
          </a>
        ) : (
          <button
            type="button"
            onClick={() => setManageOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
          >
            Manage connections
          </button>
        )}
      </div>

      <ManageAccountingFilesModal open={manageOpen} onClose={() => setManageOpen(false)} />
    </>
  );
}
