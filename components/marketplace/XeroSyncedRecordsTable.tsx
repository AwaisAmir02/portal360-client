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
  toolbar,
}: {
  title: string;
  description?: string;
  toolbar?: React.ReactNode;
  items: SyncedDataItemRow[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
  isLoading: boolean;
  isError: boolean;
  emptyLabel: string;
  variant: "contacts" | "invoices" | "items";
  crmFromXero?: {
    onCreateEntity: (row: SyncedDataItemRow) => void;
    pendingSyncedRecordId: string | null;
    entityIdByXeroExternalId: Map<string, string>;
  };
  onInvoiceSelect?: (row: SyncedDataItemRow) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {toolbar ? <div className="flex shrink-0 flex-wrap items-center gap-2">{toolbar}</div> : null}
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
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border/60 bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">
                  {variant === "invoices" ? "Invoice" : variant === "items" ? "Code" : "Name"}
                </th>
                <th className="px-4 py-3">
                  {variant === "invoices" ? "Contact" : variant === "items" ? "Name" : "Detail"}
                </th>
                {variant === "invoices" ? (
                  <>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </>
                ) : variant === "items" ? (
                  <th className="px-4 py-3 text-right">Unit price</th>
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
                const invoiceContact =
                  variant === "invoices"
                    ? (row.detail?.xeroInvoice?.contact?.name ?? row.summary.sublabel ?? "—")
                    : null;
                const contactDetail =
                  variant === "contacts"
                    ? [row.detail?.xeroContact?.email, row.detail?.xeroContact?.phone]
                        .filter(Boolean)
                        .join(" · ") || s.sublabel
                    : null;
                const itemPayload = row.payload as
                  | {
                      Code?: string;
                      code?: string;
                      Name?: string;
                      name?: string;
                      SalesDetails?: { UnitPrice?: number };
                      salesDetails?: { unitPrice?: number };
                    }
                  | undefined;
                const itemCode =
                  variant === "items"
                    ? (itemPayload?.Code ?? itemPayload?.code ?? s.label ?? row.externalId)
                    : null;
                const itemName =
                  variant === "items"
                    ? (itemPayload?.Name ?? itemPayload?.name ?? s.sublabel ?? "—")
                    : null;
                const itemPrice =
                  variant === "items"
                    ? (itemPayload?.SalesDetails?.UnitPrice ??
                      itemPayload?.salesDetails?.unitPrice ??
                      s.amount)
                    : null;
                const linkedEntityId =
                  variant === "contacts" && crmFromXero
                    ? crmFromXero.entityIdByXeroExternalId.get(row.externalId)
                    : undefined;
                const isPending =
                  variant === "contacts" &&
                  crmFromXero &&
                  crmFromXero.pendingSyncedRecordId === row.id;
                return (
                  <tr
                    key={row.id}
                    className="border-b border-border/40 last:border-0 hover:bg-muted/20"
                  >
                    <td className="px-4 py-3 font-medium text-foreground">
                      {variant === "items" ? itemCode : s.label}
                    </td>
                    <td className="max-w-[16rem] truncate px-4 py-3 text-muted-foreground">
                      {invoiceContact ?? itemName ?? contactDetail ?? s.sublabel ?? "—"}
                    </td>
                    {variant === "invoices" ? (
                      <>
                        <td className="px-4 py-3 font-medium">{s.status ?? "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatMoney(s.amount, s.currency)}
                        </td>
                      </>
                    ) : variant === "items" ? (
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatMoney(itemPrice ?? undefined, s.currency)}
                      </td>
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
                          View
                        </Button>
                      </td>
                    ) : null}
                    {variant === "contacts" && crmFromXero ? (
                      <td className="px-4 py-3 text-right">
                        {linkedEntityId ? (
                          <Link
                            href={`/crm/entities?entity=${encodeURIComponent(linkedEntityId)}`}
                            className="inline-flex h-8 items-center justify-center rounded-md bg-secondary px-3 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary/90"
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
      )}

      {!isLoading && !isError && total > pageSize ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Page {page} of {totalPages} · {total} records
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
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
        <p className="text-xs text-muted-foreground">
          {total} record{total === 1 ? "" : "s"} synced to your workspace database.
        </p>
      ) : null}
    </div>
  );
}
