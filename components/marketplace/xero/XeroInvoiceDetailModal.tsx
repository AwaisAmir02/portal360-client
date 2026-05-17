"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { X } from "lucide-react";

function formatMoney(amount?: number, currency?: string) {
  if (amount == null || Number.isNaN(amount)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency && currency.length === 3 ? currency : "AUD",
    }).format(amount);
  } catch {
    return String(amount);
  }
}

export function XeroInvoiceDetailModal({
  invoice,
  onClose,
}: {
  invoice: SyncedDataItemRow;
  onClose: () => void;
}) {
  const inv = invoice.detail?.xeroInvoice;
  const contactName = inv?.contact?.name ?? invoice.summary.sublabel ?? "—";
  const invoiceNumber = inv?.invoiceNumber ?? invoice.summary.label;
  const lineItems = React.useMemo(() => {
    const payload = invoice.payload as Record<string, unknown> | undefined;
    const raw = (payload?.LineItems ?? payload?.lineItems) as unknown;
    if (!Array.isArray(raw)) return [] as Array<{
      description: string;
      itemCode?: string;
      qty: number | null;
      unitAmount: number | null;
      lineAmount: number | null;
      taxAmount: number | null;
    }>;
    return raw.map((item) => {
      const r = (item ?? {}) as Record<string, unknown>;
      const num = (v: unknown) => (typeof v === "number" ? v : null);
      return {
        description:
          (typeof r.Description === "string" ? r.Description : undefined) ??
          (typeof r.description === "string" ? r.description : undefined) ??
          "—",
        itemCode:
          (typeof r.ItemCode === "string" ? r.ItemCode : undefined) ??
          (typeof r.itemCode === "string" ? r.itemCode : undefined),
        qty: num(r.Quantity ?? r.quantity),
        unitAmount: num(r.UnitAmount ?? r.unitAmount),
        lineAmount: num(r.LineAmount ?? r.lineAmount),
        taxAmount: num(r.TaxAmount ?? r.taxAmount),
      };
    });
  }, [invoice.payload]);

  React.useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border/60 bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold text-foreground">{invoiceNumber}</p>
            <p className="text-sm text-muted-foreground">{contactName}</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <Stat label="Status" value={invoice.summary.status ?? inv?.status ?? "—"} />
          <Stat label="Total" value={formatMoney(invoice.summary.amount, invoice.summary.currency)} />
          <Stat label="Amount due" value={formatMoney(inv?.amountDue ?? undefined, invoice.summary.currency)} />
          <Stat label="Due date" value={inv?.dueDate ?? "—"} />
        </div>

        <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          <p>
            <span className="font-medium text-foreground">Invoice date:</span> {inv?.date ?? "—"}
          </p>
          <p>
            <span className="font-medium text-foreground">Reference:</span> {inv?.reference ?? "—"}
          </p>
          <p>
            <span className="font-medium text-foreground">Contact email:</span> {inv?.contact?.email ?? "—"}
          </p>
          <p>
            <span className="font-medium text-foreground">Type:</span> {inv?.type ?? "—"}
          </p>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-border/60">
          <div className="border-b border-border/60 bg-muted/30 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Line items
          </div>
          {lineItems.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted-foreground">No line items in synced data.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-left">Item</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Unit</th>
                  <th className="px-3 py-2 text-right">Tax</th>
                  <th className="px-3 py-2 text-right">Line</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((li, idx) => (
                  <tr key={idx} className="border-t border-border/40">
                    <td className="px-3 py-2">{li.description}</td>
                    <td className="px-3 py-2 text-muted-foreground">{li.itemCode ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{li.qty ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{li.unitAmount ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{li.taxAmount ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{li.lineAmount ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Subtotal" value={inv?.subTotal != null ? String(inv.subTotal) : "—"} />
          <Stat label="Tax" value={inv?.totalTax != null ? String(inv.totalTax) : "—"} />
          <Stat label="Currency" value={inv?.currencyCode ?? invoice.summary.currency ?? "—"} />
        </div>

        <div className="mt-6 flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}
