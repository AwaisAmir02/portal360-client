"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { Loader2 } from "lucide-react";

function formatMoney(amount?: number, currency?: string) {
  if (amount == null || Number.isNaN(amount)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency && currency.length === 3 ? currency : "AUD",
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency ?? ""}`.trim();
  }
}

export function XeroSyncedRecordsTable({
  title,
  description,
  items,
  total,
  page,
  pageSize,
  onPageChange,
  isLoading,
  isError,
  emptyLabel,
  variant,
  crmFromXero,
  onInvoiceSelect,
}: {
  title: string;
  description?: string;
  items: SyncedDataItemRow[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
  isLoading: boolean;
  isError: boolean;
  emptyLabel: string;
  variant: "contacts" | "invoices";
  /** Xero contacts: create/open CRM entity linked to this synced row. */
  crmFromXero?: {
    onCreateEntity: (row: SyncedDataItemRow) => void;
    pendingSyncedRecordId: string | null;
    entityIdByXeroExternalId: Map<string, string>;
  };
  onInvoiceSelect?: (row: SyncedDataItemRow) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-4 py-10 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading synced records…
        </div>
      ) : isError ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Could not load data. Run a sync from Marketplace or Xero overview.
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/60">
          <div className="max-h-[62vh] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-border/60 bg-muted/60 backdrop-blur text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Name / number</th>
                <th className="px-4 py-3">Detail</th>
                {variant === "invoices" ? (
                  <>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </>
                ) : (
                  <th className="px-4 py-3">Status</th>
                )}
                {variant === "contacts" && crmFromXero ? (
                  <th className="px-4 py-3 text-right">CRM</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => {
                const s = row.summary;
                const linkedEntityId =
                  variant === "contacts" && crmFromXero
                    ? crmFromXero.entityIdByXeroExternalId.get(row.externalId)
                    : undefined;
                const isPending =
                  variant === "contacts" && crmFromXero && crmFromXero.pendingSyncedRecordId === row.id;
                return (
                  <tr
                    key={row.id}
                    className="border-b border-border/40 last:border-0 hover:bg-muted/20"
                  >
                    <td className="px-4 py-3 font-medium text-foreground">{s.label}</td>
                    <td className="max-w-[16rem] truncate px-4 py-3 text-muted-foreground">{s.sublabel ?? "—"}</td>
                    {variant === "invoices" ? (
                      <>
                        <td className="px-4 py-3 font-medium">{s.status ?? "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatMoney(s.amount, s.currency)}
                        </td>
                      </>
                    ) : (
                      <td className="px-4 py-3">{s.status ?? "—"}</td>
                    )}
                    {variant === "invoices" ? (
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onInvoiceSelect?.(row)}
                        >
                          View bill
                        </Button>
                      </td>
                    ) : null}
                    {variant === "contacts" && crmFromXero ? (
                      <td className="px-4 py-3 text-right">
                        {linkedEntityId ? (
                          <Link
                            href={`/crm/entities?entity=${encodeURIComponent(linkedEntityId)}`}
                            className="inline-flex h-8 items-center justify-center rounded-md bg-secondary px-3 text-xs font-medium text-secondary-foreground ring-offset-background transition-colors hover:bg-secondary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          >
                            Open in CRM
                          </Link>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => crmFromXero.onCreateEntity(row)}
                          >
                            {isPending ? (
                              <>
                                <Loader2 className="mr-1 size-3 animate-spin" />
                                Creating…
                              </>
                            ) : (
                              "Create entity"
                            )}
                          </Button>
                        )}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {!isLoading && !isError && total > pageSize ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages} · {total} records
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : !isLoading && !isError && total > 0 ? (
        <p className="text-xs text-muted-foreground">{total} record{total === 1 ? "" : "s"} synced to your workspace database.</p>
      ) : null}
    </div>
  );
}
