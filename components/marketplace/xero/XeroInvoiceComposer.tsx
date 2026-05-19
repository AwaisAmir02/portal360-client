"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import {
  useCreateXeroInvoiceMutation,
  useIntegrationsQuery,
  useXeroCachedRecordsQuery,
  useXeroConnectionStatusQuery,
} from "@/hooks/use-integrations-catalog";
import { useXeroAccountingSettingsQuery as useXeroSettings } from "@/hooks/use-xero";
import { apiErrorMessage } from "@/lib/api-client";
import { Loader2, Plus, Trash2 } from "lucide-react";

export type InvoiceLineDraft = {
  key: string;
  itemCode: string;
  description: string;
  quantity: string;
  unitAmount: string;
};

function newLine(): InvoiceLineDraft {
  return {
    key: Math.random().toString(36).slice(2),
    itemCode: "",
    description: "",
    quantity: "1",
    unitAmount: "",
  };
}

function itemOptionsFromRows(
  rows: { summary: { label: string; sublabel?: string }; externalId: string; payload?: unknown }[],
) {
  return rows
    .map((row) => {
      const p = row.payload as { Code?: string; code?: string; Name?: string; name?: string } | undefined;
      const code = (p?.Code ?? p?.code ?? "").trim();
      const name = (p?.Name ?? p?.name ?? row.summary.label ?? "").trim();
      if (!code && !name) return null;
      return {
        code: code || row.externalId,
        label: code ? `${code} — ${name || row.summary.sublabel || "Item"}` : name,
        description: name || row.summary.sublabel || code,
      };
    })
    .filter((x): x is { code: string; label: string; description: string } => Boolean(x));
}

export function XeroInvoiceComposer({
  enabled,
  contactOptions,
  onCreated,
  embedded,
}: {
  enabled: boolean;
  contactOptions: { id: string; label: string }[];
  onCreated?: () => void;
  /** Inside a modal — drop outer card chrome. */
  embedded?: boolean;
}) {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(enabled && Boolean(xeroConn));
  const tenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;
  const currencyCode = status.data?.baseCurrencyCode ?? "AUD";
  const settingsQ = useXeroSettings(enabled);
  const itemsQ = useXeroCachedRecordsQuery({
    resourceType: "Items",
    tenantId,
    page: 1,
    pageSize: 200,
    enabled: enabled && Boolean(tenantId),
    sortBy: "label",
    sortDir: "asc",
  });
  const create = useCreateXeroInvoiceMutation();

  const [contactId, setContactId] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [lines, setLines] = React.useState<InvoiceLineDraft[]>([newLine()]);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const itemOptions = itemOptionsFromRows(itemsQ.data?.items ?? []);
  const hasRevenueAccount = Boolean(settingsQ.data?.settings?.revenueAccountCode);

  const lineTotal = lines.reduce((sum, li) => {
    const q = Number(li.quantity);
    const u = Number(li.unitAmount);
    if (!Number.isFinite(q) || !Number.isFinite(u)) return sum;
    return sum + q * u;
  }, 0);

  const updateLine = (key: string, patch: Partial<InvoiceLineDraft>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const applyItem = (key: string, code: string) => {
    const item = itemOptions.find((i) => i.code === code);
    if (!item) {
      updateLine(key, { itemCode: code });
      return;
    }
    updateLine(key, {
      itemCode: item.code,
      description: item.description,
    });
  };

  const onSubmit = async () => {
    setErr(null);
    setSuccess(null);
    if (!contactId) {
      setErr("Select a contact.");
      return;
    }
    if (!hasRevenueAccount) {
      setErr("Set a default sales account in Xero Settings first.");
      return;
    }
    const payloadLines = lines
      .map((li) => ({
        description: li.description.trim(),
        quantity: Number(li.quantity),
        unitAmount: Number(li.unitAmount),
        itemCode: li.itemCode.trim() || undefined,
      }))
      .filter((li) => li.description && li.quantity > 0);
    if (payloadLines.length === 0) {
      setErr("Add at least one line with description, quantity, and unit price.");
      return;
    }
    try {
      const res = await create.mutateAsync({
        contactId,
        lineItems: payloadLines,
        dueDate: dueDate || undefined,
        reference: reference.trim() || undefined,
        status: "DRAFT",
      });
      setSuccess(
        `Draft invoice created${res.invoiceNumber ? ` — ${res.invoiceNumber}` : ""}. It will appear in the list shortly.`,
      );
      setLines([newLine()]);
      setReference("");
      setDueDate("");
      onCreated?.();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  };

  if (!enabled) {
    return (
      <p className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-sm text-muted-foreground">
        Connect Xero to create invoices from Portal 360.
      </p>
    );
  }

  const shellClass = embedded ? "space-y-4" : "rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-6";

  return (
    <div className={shellClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        {!embedded ? (
          <div>
            <h2 className="text-base font-semibold text-foreground">New sales invoice (draft)</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Contact, line items, quantities, and optional inventory codes from{" "}
              <Link href="/marketplace/xero/items" className="font-medium text-[#13B5EA] hover:underline">
                Items
              </Link>
              .
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Pick a contact and line items. Item codes come from your{" "}
            <Link href="/marketplace/xero/items" className="font-medium text-[#13B5EA] hover:underline">
              Items
            </Link>{" "}
            list.
          </p>
        )}
        <p className="text-sm font-medium tabular-nums text-foreground">
          Total{" "}
          <span className="text-[#13B5EA]">
            {new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode }).format(
              lineTotal || 0,
            )}
          </span>
        </p>
      </div>

      {!hasRevenueAccount ? (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900">
          Map a default sales account in{" "}
          <Link href="/marketplace/xero/settings" className="font-medium underline">
            Xero Settings
          </Link>{" "}
          before creating invoices.
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Contact</label>
          <SelectField className="mt-1" value={contactId} onChange={(e) => setContactId(e.target.value)}>
            <option value="">Select contact…</option>
            {contactOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </SelectField>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Due date</label>
          <Input type="date" className="mt-1" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="text-xs font-medium text-muted-foreground">Reference</label>
          <Input
            className="mt-1"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Optional reference"
          />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-border/60">
        <div className="grid grid-cols-[1fr_1.2fr_72px_96px_40px] gap-2 border-b border-border/60 bg-muted/40 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span>Item</span>
          <span>Description</span>
          <span className="text-right">Qty</span>
          <span className="text-right">Unit price</span>
          <span />
        </div>
        {lines.map((line) => (
          <div
            key={line.key}
            className="grid grid-cols-[1fr_1.2fr_72px_96px_40px] gap-2 border-b border-border/40 px-3 py-2 last:border-0"
          >
            <SelectField
              value={line.itemCode}
              onChange={(e) => applyItem(line.key, e.target.value)}
              className="h-9 text-xs"
            >
              <option value="">—</option>
              {itemOptions.map((it) => (
                <option key={it.code} value={it.code}>
                  {it.label}
                </option>
              ))}
            </SelectField>
            <Input
              value={line.description}
              onChange={(e) => updateLine(line.key, { description: e.target.value })}
              placeholder="Line description"
              className="h-9"
            />
            <Input
              type="number"
              min="0"
              step="any"
              value={line.quantity}
              onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
              className="h-9 text-right"
            />
            <Input
              type="number"
              min="0"
              step="0.01"
              value={line.unitAmount}
              onChange={(e) => updateLine(line.key, { unitAmount: e.target.value })}
              className="h-9 text-right"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9"
              disabled={lines.length <= 1}
              onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
              aria-label="Remove line"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setLines((p) => [...p, newLine()])}>
          <Plus className="mr-1 size-4" />
          Add line
        </Button>
        <Button
          type="button"
          size="sm"
          className="ml-auto bg-[#13B5EA] text-white hover:bg-[#0fa3d4]"
          disabled={create.isPending}
          onClick={() => void onSubmit()}
        >
          {create.isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Creating…
            </>
          ) : (
            "Save draft in Xero"
          )}
        </Button>
      </div>

      {err ? <p className="mt-2 text-sm text-destructive">{err}</p> : null}
      {success ? <p className="mt-2 text-sm text-emerald-700">{success}</p> : null}
    </div>
  );
}
