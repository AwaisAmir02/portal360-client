"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  useIntegrationsQuery,
  useXeroCachedRecordsQuery,
  useXeroConnectionStatusQuery,
  useXeroRefreshCachedRecordsMutation,
} from "@/hooks/use-integrations-catalog";
import {
  useUpdateXeroAccountingSettingsMutation,
  useXeroAccountingSettingsQuery,
  useXeroSyncLogsQuery,
} from "@/hooks/use-xero";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/relative-time";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";

function accountOptionsFromSync(
  rows: {
    summary: { label: string };
    payload?: unknown;
    detail?: { xeroAccount?: { code?: string; name?: string; type?: string; status?: string } };
  }[],
  typeFilter?: RegExp,
) {
  const out: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const p = row.payload as Record<string, unknown> | undefined;
    const acc = row.detail?.xeroAccount;
    const code = (acc?.code ?? (typeof p?.Code === "string" ? p.Code : typeof p?.code === "string" ? p.code : "")).trim();
    if (!code || seen.has(code)) continue;
    const status = String(acc?.status ?? p?.Status ?? p?.status ?? "ACTIVE").toUpperCase();
    if (status !== "ACTIVE") continue;
    const type = String(acc?.type ?? p?.Type ?? p?.type ?? "");
    if (typeFilter && type && !typeFilter.test(type)) continue;
    seen.add(code);
    const name =
      acc?.name ??
      (typeof p?.Name === "string" ? p.Name : typeof p?.name === "string" ? p.name : row.summary.label);
    out.push({ value: code, label: `${code} — ${name || code}` });
  }
  return out.sort((a, b) => a.value.localeCompare(b.value));
}

function taxOptionsFromSync(
  rows: { summary: { label: string }; payload?: unknown }[],
) {
  const out: { value: string; label: string }[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const p = row.payload as
      | { TaxType?: string; taxType?: string; Name?: string; name?: string }
      | undefined;
    const value = (p?.TaxType ?? p?.taxType ?? "").trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    const name = (p?.Name ?? p?.name ?? row.summary.label ?? value).trim();
    out.push({ value, label: `${name} (${value})` });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

function FieldSelect({
  id,
  label,
  hint,
  value,
  onChange,
  options,
  placeholder,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
          "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function XeroSettingsPage() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn));
  const tenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;

  const settingsQuery = useXeroAccountingSettingsQuery(Boolean(xeroConn));
  const saveSettings = useUpdateXeroAccountingSettingsMutation();
  const [logEntityFilter, setLogEntityFilter] = React.useState("");
  const [logStatusFilter, setLogStatusFilter] = React.useState("");
  const syncLogs = useXeroSyncLogsQuery({
    enabled: Boolean(xeroConn),
    take: 100,
    entityType: logEntityFilter || undefined,
    status: logStatusFilter || undefined,
  });
  const refreshCache = useXeroRefreshCachedRecordsMutation();
  const [loadHint, setLoadHint] = React.useState<string | null>(null);

  const accounts = useXeroCachedRecordsQuery({
    resourceType: "Accounts",
    tenantId,
    page: 1,
    pageSize: 500,
    enabled: Boolean(xeroConn && tenantId),
  });
  const taxRates = useXeroCachedRecordsQuery({
    resourceType: "TaxRates",
    tenantId,
    page: 1,
    pageSize: 200,
    enabled: Boolean(xeroConn && tenantId),
  });

  const loadChartFromXero = React.useCallback(async () => {
    if (!tenantId) return;
    setLoadHint(null);
    try {
      await Promise.all([
        refreshCache.mutateAsync({ tenantId, resourceType: "Accounts" }),
        refreshCache.mutateAsync({ tenantId, resourceType: "TaxRates" }),
      ]);
      await Promise.all([accounts.refetch(), taxRates.refetch()]);
      setLoadHint("Accounts and tax rates loaded from Xero.");
    } catch (e) {
      setLoadHint(apiErrorMessage(e));
    }
  }, [tenantId, refreshCache, accounts, taxRates]);

  const [form, setForm] = React.useState({
    revenueAccountCode: "",
    expenseAccountCode: "",
    paymentAccountCode: "",
    defaultSalesTaxType: "",
    defaultPurchaseTaxType: "",
  });
  const [saveMsg, setSaveMsg] = React.useState<string | null>(null);
  const [saveErr, setSaveErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    const s = settingsQuery.data?.settings;
    if (!s) return;
    setForm({
      revenueAccountCode: s.revenueAccountCode ?? "",
      expenseAccountCode: s.expenseAccountCode ?? "",
      paymentAccountCode: s.paymentAccountCode ?? "",
      defaultSalesTaxType: s.defaultSalesTaxType ?? "",
      defaultPurchaseTaxType: s.defaultPurchaseTaxType ?? "",
    });
  }, [settingsQuery.data?.settings]);

  const revenueAccounts = accountOptionsFromSync(
    accounts.data?.items ?? [],
    /REVENUE|INCOME|SALES/i,
  );
  const expenseAccounts = accountOptionsFromSync(
    accounts.data?.items ?? [],
    /EXPENSE|DIRECTCOSTS|OVERHEADS/i,
  );
  const bankAccounts = accountOptionsFromSync(
    accounts.data?.items ?? [],
    /BANK/i,
  );
  const allAccounts = accountOptionsFromSync(accounts.data?.items ?? []);
  const taxOpts = taxOptionsFromSync(taxRates.data?.items ?? []);

  const revenueOpts = revenueAccounts.length > 0 ? revenueAccounts : allAccounts;
  const expenseOpts = expenseAccounts.length > 0 ? expenseAccounts : allAccounts;
  const paymentOpts = bankAccounts.length > 0 ? bankAccounts : allAccounts;

  const onSave = async () => {
    setSaveMsg(null);
    setSaveErr(null);
    try {
      await saveSettings.mutateAsync({
        revenueAccountCode: form.revenueAccountCode || undefined,
        expenseAccountCode: form.expenseAccountCode || undefined,
        paymentAccountCode: form.paymentAccountCode || undefined,
        defaultSalesTaxType: form.defaultSalesTaxType || undefined,
        defaultPurchaseTaxType: form.defaultPurchaseTaxType || undefined,
      });
      setSaveMsg("Settings saved.");
    } catch (e) {
      setSaveErr(apiErrorMessage(e));
    }
  };

  if (!xeroConn) {
    return (
      <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Connect Xero from the{" "}
          <Link href="/marketplace" className="font-medium text-[#13B5EA] hover:underline">
            Marketplace
          </Link>{" "}
          before configuring account mapping.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Account &amp; tax mapping</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Defaults used when Portal 360 pushes invoices or payments to Xero. Accounts and tax rates
          are loaded directly from Xero when you open this page.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          <strong className="text-foreground">Inventory items</strong> (product codes) are picked on{" "}
          <Link href="/marketplace/xero/billing" className="text-[#13B5EA] hover:underline">
            Invoices → New sales invoice
          </Link>
          , in each line&apos;s Item column — not on this settings screen.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!tenantId || refreshCache.isPending || accounts.isLoading}
            onClick={() => void loadChartFromXero()}
            className="gap-2"
          >
            <RefreshCw
              className={
                refreshCache.isPending || accounts.isFetching ? "size-4 animate-spin" : "size-4"
              }
            />
            Reload accounts &amp; tax from Xero
          </Button>
          <span className="text-xs text-muted-foreground">
            {accounts.data?.total ?? 0} accounts · {taxRates.data?.total ?? 0} tax rates
          </span>
        </div>
        {loadHint ? <p className="mt-2 text-xs text-muted-foreground">{loadHint}</p> : null}

        {settingsQuery.isLoading || accounts.isLoading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading settings…
          </div>
        ) : allAccounts.length === 0 ? (
          <p className="mt-6 rounded-lg border border-dashed border-border/60 px-4 py-6 text-sm text-muted-foreground">
            No accounts returned from Xero yet. Click{" "}
            <strong className="text-foreground">Reload accounts &amp; tax from Xero</strong> or run a
            full sync from the Xero overview.
          </p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FieldSelect
              id="revenueAccount"
              label="Default sales account (ACCREC)"
              hint="Required before creating draft invoices from Portal 360."
              value={form.revenueAccountCode}
              onChange={(v) => setForm((f) => ({ ...f, revenueAccountCode: v }))}
              options={revenueOpts}
              placeholder="Select revenue account…"
            />
            <FieldSelect
              id="expenseAccount"
              label="Default purchase account (ACCPAY)"
              value={form.expenseAccountCode}
              onChange={(v) => setForm((f) => ({ ...f, expenseAccountCode: v }))}
              options={expenseOpts}
              placeholder="Select expense account…"
            />
            <FieldSelect
              id="paymentAccount"
              label="Default bank account (payments)"
              value={form.paymentAccountCode}
              onChange={(v) => setForm((f) => ({ ...f, paymentAccountCode: v }))}
              options={paymentOpts}
              placeholder="Select bank account…"
            />
            <FieldSelect
              id="salesTax"
              label="Default sales tax type"
              value={form.defaultSalesTaxType}
              onChange={(v) => setForm((f) => ({ ...f, defaultSalesTaxType: v }))}
              options={taxOpts}
              placeholder="Optional — select tax rate…"
            />
            <FieldSelect
              id="purchaseTax"
              label="Default purchase tax type"
              value={form.defaultPurchaseTaxType}
              onChange={(v) => setForm((f) => ({ ...f, defaultPurchaseTaxType: v }))}
              options={taxOpts}
              placeholder="Optional — select tax rate…"
            />
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={() => void onSave()}
            disabled={saveSettings.isPending}
            className="bg-[#13B5EA] text-white hover:bg-[#0fa3d4]"
          >
            {saveSettings.isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save mapping"
            )}
          </Button>
          {saveMsg ? (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-600">
              <CheckCircle2 className="size-4" />
              {saveMsg}
            </span>
          ) : null}
          {saveErr ? (
            <span className="inline-flex items-center gap-1 text-sm text-destructive">
              <AlertCircle className="size-4" />
              {saveErr}
            </span>
          ) : null}
        </div>
      </section>

      <section className="rounded-xl border border-border/60 bg-card p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Sync &amp; error logs</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Recent inbound and outbound sync activity for your Xero connection.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <select
            value={logEntityFilter}
            onChange={(e) => setLogEntityFilter(e.target.value)}
            className={cn(
              "h-9 rounded-md border border-input bg-background px-3 text-sm",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
            aria-label="Filter by entity type"
          >
            <option value="">All entities</option>
            <option value="Contacts">Contacts</option>
            <option value="Invoices">Invoices</option>
            <option value="Items">Items</option>
            <option value="Payments">Payments</option>
            <option value="Accounts">Accounts</option>
          </select>
          <select
            value={logStatusFilter}
            onChange={(e) => setLogStatusFilter(e.target.value)}
            className={cn(
              "h-9 rounded-md border border-input bg-background px-3 text-sm",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="success">Success</option>
            <option value="error">Error</option>
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={syncLogs.isFetching}
            onClick={() => void syncLogs.refetch()}
            className="gap-2"
          >
            <RefreshCw className={syncLogs.isFetching ? "size-3.5 animate-spin" : "size-3.5"} />
            Refresh logs
          </Button>
        </div>

        {syncLogs.isLoading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading logs…
          </div>
        ) : syncLogs.data?.records.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">No sync logs yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border/60 text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">When</th>
                  <th className="py-2 pr-4 font-medium">Direction</th>
                  <th className="py-2 pr-4 font-medium">Entity</th>
                  <th className="py-2 pr-4 font-medium">Operation</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 font-medium">Error</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.data?.records.map((row) => (
                  <tr key={row.id} className="border-b border-border/40">
                    <td className="py-2 pr-4 whitespace-nowrap text-muted-foreground">
                      {relativeTime(row.createdAt)}
                    </td>
                    <td className="py-2 pr-4 capitalize">{row.syncDirection}</td>
                    <td className="py-2 pr-4">{row.entityType}</td>
                    <td className="py-2 pr-4">{row.operation}</td>
                    <td className="py-2 pr-4">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          row.status === "success"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : row.status === "error"
                              ? "bg-red-500/15 text-red-700"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2 max-w-xs truncate text-destructive" title={row.errorMessage ?? ""}>
                      {row.errorMessage ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {syncLogs.data && syncLogs.data.total > syncLogs.data.records.length ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Showing {syncLogs.data.records.length} of {syncLogs.data.total} entries.
              </p>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
