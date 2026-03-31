"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getOAuthAuthorizeUrl,
  useDisconnectIntegrationMutation,
  useEnqueueSyncMutation,
  useIntegrationsQuery,
  useXeroContactsSyncedQuery,
  type IntegrationConnectionRow,
  type SyncedDataItemRow,
} from "@/hooks/use-integrations-catalog";
import Link from "next/link";
import { Loader2, Mail, RefreshCw, Unplug, Users } from "lucide-react";
import { apiErrorMessage } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/common/AppDialog";

type CatalogItem = {
  id: "XERO" | "MYOB" | "QUICKBOOKS";
  name: string;
  description: string;
  accent: string;
};

const CATALOG: CatalogItem[] = [
  {
    id: "XERO",
    name: "Xero",
    description: "Accounting, invoices, contacts — sync into Portal 360.",
    accent: "from-sky-500/20 to-blue-600/10",
  },
  {
    id: "MYOB",
    name: "MYOB",
    description: "Business management & tax workflows.",
    accent: "from-violet-500/20 to-fuchsia-600/10",
  },
  {
    id: "QUICKBOOKS",
    name: "QuickBooks Online",
    description: "Financials and company info from Intuit.",
    accent: "from-emerald-500/20 to-teal-600/10",
  },
];

function connectionFor(
  list: IntegrationConnectionRow[] | undefined,
  id: CatalogItem["id"],
) {
  return list?.find((c) => c.provider === id);
}

function xeroContactRow(item: SyncedDataItemRow) {
  const xc = item.detail?.xeroContact;
  const name = (xc?.name ?? item.summary.label).trim() || "—";
  const email = (xc?.email ?? item.summary.sublabel ?? "").trim() || "—";
  const phone = (xc?.phone ?? "").trim() || "—";
  const status = (xc?.contactStatus ?? item.summary.status ?? "").trim() || "—";
  let typeLabel = "—";
  if (xc?.isCustomer && xc?.isSupplier) typeLabel = "Customer & supplier";
  else if (xc?.isCustomer) typeLabel = "Customer";
  else if (xc?.isSupplier) typeLabel = "Supplier";
  return { name, email, phone, status, typeLabel };
}

export function IntegrationsMarketplace() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: connections = [], isLoading, refetch, isError } =
    useIntegrationsQuery();
  const disconnect = useDisconnectIntegrationMutation();
  const enqueue = useEnqueueSyncMutation();
  const [busy, setBusy] = React.useState<CatalogItem["id"] | null>(null);
  const [connectErr, setConnectErr] = React.useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = React.useState<CatalogItem | null>(null);
  const [oauthBanner, setOauthBanner] = React.useState<{
    kind: "ok" | "err";
    message: string;
  } | null>(null);
  const oauthReturnHandled = React.useRef(false);

  const searchParams = useSearchParams();
  const connectProvider = (searchParams.get("connect") ?? "").toUpperCase();

  const xeroConnected = Boolean(connectionFor(connections, "XERO"));
  const xeroContacts = useXeroContactsSyncedQuery(!isLoading && xeroConnected);

  React.useEffect(() => {
    if (oauthReturnHandled.current) return;
    const cr = searchParams.get("connect_result");
    if (!cr) return;
    oauthReturnHandled.current = true;
    void refetch();
    if (cr === "XERO") {
      const rs = searchParams.get("result");
      if (rs === "success") {
        void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
        setOauthBanner({
          kind: "ok",
          message:
            "Xero connected. Initial sync is running; contacts and other data appear below when ready. Use Sync now if something looks empty.",
        });
      } else if (rs === "error") {
        const er = searchParams.get("error");
        setOauthBanner({
          kind: "err",
          message: er ? decodeURIComponent(er) : "Xero callback failed.",
        });
      }
    }
    router.replace("/marketplace", { scroll: false });
  }, [searchParams, refetch, router, qc]);

  const connect = async (id: CatalogItem["id"]) => {
    const path =
      id === "XERO"
        ? "xero"
        : id === "MYOB"
          ? "myob"
          : "quickbooks";
    setConnectErr(null);
    setBusy(id);
    try {
      const { url } = await getOAuthAuthorizeUrl(path);
      window.location.href = url;
    } catch (e) {
      setBusy(null);
      setConnectErr(apiErrorMessage(e));
    }
  };

  React.useEffect(() => {
    if (isLoading) return;
    if (connectProvider !== "XERO") return;
    // If already connected, don't trigger OAuth again.
    const xeroConn = connectionFor(connections, "XERO");
    if (xeroConn) return;
    // Don't trigger while we're already busy with another provider.
    if (busy) return;
    void connect("XERO");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectProvider, connections, isLoading]);

  return (
    <div className="mx-auto max-w-[1100px] space-y-8 p-4 md:p-8">
      <ConfirmDialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => !open && setDisconnectTarget(null)}
        title="Disconnect integration?"
        description={
          disconnectTarget
            ? `Disconnect ${disconnectTarget.name}? You can reconnect later.`
            : undefined
        }
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={disconnect.isPending}
        onConfirm={async () => {
          if (!disconnectTarget) return;
          await disconnect.mutateAsync(disconnectTarget.id);
        }}
      />
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">
          App Marketplace
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight text-foreground dark:text-white">
          Connect your stack
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Accounting (OAuth) is live below. Email/calendar (Microsoft Graph) follows the same pattern — enable{" "}
          <code className="rounded bg-muted px-1 text-xs">MICROSOFT_*</code> environment variables on the API host when
          you add the controller. Users & client access:{" "}
          <Link className="font-medium text-[#6366F1] underline" href="/team">
            Team
          </Link>
          .
        </p>
      </div>

      <div>
        <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-muted-foreground">Accounting</h2>
      </div>

      {oauthBanner ? (
        <p
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            oauthBanner.kind === "ok"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
              : "border-destructive/40 bg-destructive/10 text-destructive",
          )}
        >
          {oauthBanner.message}
        </p>
      ) : null}
      {connectErr ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {connectErr}
        </p>
      ) : null}
      {enqueue.isError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Sync failed: {apiErrorMessage(enqueue.error)}
        </p>
      ) : null}
      {disconnect.isError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Disconnect failed: {apiErrorMessage(disconnect.error)}
        </p>
      ) : null}

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="size-10 animate-spin text-[#6366F1]" />
        </div>
      ) : isError ? (
        <p className="text-sm text-destructive">Could not load connections. Sign in and retry.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CATALOG.map((app) => {
            const conn = connectionFor(connections, app.id);
            const connected = Boolean(conn);
            return (
              <div
                key={app.id}
                className={cn(
                  "flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 shadow-sm dark:border-white/10",
                  app.accent,
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-foreground dark:text-white">{app.name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{app.description}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                      connected
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {connected ? "Connected" : "Not connected"}
                  </span>
                </div>
                {conn?.externalOrgName ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Org: <span className="font-medium text-foreground">{conn.externalOrgName}</span>
                  </p>
                ) : null}
                {conn?.lastSyncError ? (
                  <p className="mt-1 text-xs text-amber-600">Last sync: {conn.lastSyncError}</p>
                ) : null}
                {app.id === "XERO" && connected ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    Contacts synced from your organisation appear in the table below. Run{" "}
                    <span className="font-medium text-foreground">Sync now</span> to refresh.
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  {!connected ? (
                    <Button
                      size="sm"
                      className="rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]"
                      disabled={busy === app.id}
                      onClick={() => void connect(app.id)}
                    >
                      {busy === app.id ? "Opening…" : "Connect"}
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 rounded-lg"
                        disabled={enqueue.isPending}
                        onClick={() => enqueue.mutate(app.id)}
                      >
                        <RefreshCw className="size-3.5" /> Sync now
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1 text-destructive hover:text-destructive"
                        disabled={disconnect.isPending}
                        onClick={() => setDisconnectTarget(app)}
                      >
                        <Unplug className="size-3.5" /> Disconnect
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {xeroConnected ? (
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-4 dark:border-white/10 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Users className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Xero contacts</h2>
                <p className="text-xs text-muted-foreground">
                  Synced from your organisation (same fields as Xero: name, email, phone, status, customer/supplier).
                </p>
              </div>
            </div>
            {xeroContacts.data ? (
              <span className="text-xs font-medium text-muted-foreground">
                {xeroContacts.data.total} contact{xeroContacts.data.total === 1 ? "" : "s"}
              </span>
            ) : null}
          </div>

          {xeroContacts.isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-8 animate-spin text-[#6366F1]" />
            </div>
          ) : xeroContacts.isError ? (
            <p className="text-sm text-destructive">
              Could not load contacts: {apiErrorMessage(xeroContacts.error)}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border/60 dark:border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border/60 bg-muted/30 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground dark:border-white/10">
                  <tr>
                    <th className="px-3 py-2.5">Name</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Phone</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Type</th>
                  </tr>
                </thead>
                <tbody>
                  {(xeroContacts.data?.items ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">
                        No contacts in Portal yet. Run <span className="font-medium text-foreground">Sync now</span> on the
                        Xero card above and wait for the job to finish—then refresh this page.
                      </td>
                    </tr>
                  ) : (
                    (xeroContacts.data?.items ?? []).map((row) => {
                      const r = xeroContactRow(row);
                      return (
                        <tr
                          key={row.id}
                          className="border-b border-border/40 last:border-0 dark:border-white/5"
                        >
                          <td className="px-3 py-2.5 font-medium text-foreground">{r.name}</td>
                          <td className="px-3 py-2.5 text-muted-foreground">{r.email}</td>
                          <td className="px-3 py-2.5 text-muted-foreground">{r.phone}</td>
                          <td className="px-3 py-2.5 text-muted-foreground">{r.status}</td>
                          <td className="px-3 py-2.5">
                            <span className="text-xs text-muted-foreground">{r.typeLabel}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-muted-foreground">Email & calendar</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br from-muted/40 to-transparent p-5 dark:border-white/10">
            <div className="flex items-start gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-[#6366F1]/15 text-[#6366F1]">
                <Mail className="size-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold">Microsoft 365 / Outlook</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Connect Microsoft Graph for mailbox and calendar sync (same OAuth flow as Xero; requires
                  Azure app registration + redirect URI on the API).
                </p>
                <span className="mt-2 inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-200">
                  Coming soon
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Until Graph is enabled, use{" "}
              <Link className="font-medium text-[#6366F1] underline" href="/communicationcenter?tab=inbox">
                Communication → Inbox
              </Link>{" "}
              for messaging and{" "}
              <Link className="font-medium text-[#6366F1] underline" href="/communicationcenter?tab=schedule">
                scheduled sends
              </Link>
              .
            </p>
          </div>
          <div className="rounded-2xl border border-dashed border-border/60 p-5 text-sm text-muted-foreground dark:border-white/10">
            <p className="font-semibold text-foreground">Google Workspace</p>
            <p className="mt-2">
              Sign-in with Google is available on <Link href="/sign-in" className="text-[#6366F1] underline">Sign in</Link>.
              Gmail API integration can follow the same marketplace pattern as OAuth providers above.
            </p>
          </div>
        </div>
      </div>

      <Button variant="outline" size="sm" onClick={() => void refetch()}>
        Refresh status
      </Button>
    </div>
  );
}
