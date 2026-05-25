"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getOAuthAuthorizeUrl,
  useDisconnectIntegrationMutation,
  useEnqueueSyncMutation,
  useIntegrationsQuery,
  useXeroConnectionStatusQuery,
  type AccountingProvider,
  type IntegrationConnectionRow,
} from "@/hooks/use-integrations-catalog";
import { useVerifimeConnectionQuery } from "@/hooks/use-verifime";
import { VerifimeOnboardingModal } from "@/components/verifime/VerifimeOnboardingModal";
import { QuickbooksOrgManagerModal } from "@/components/marketplace/QuickbooksOrgManagerModal";
import { MyobOrgManagerModal } from "@/components/marketplace/MyobOrgManagerModal";
import { useQBDashboardHealthQuery } from "@/hooks/use-quickbooks-dashboard";
import { useMyobDashboardHealthQuery } from "@/hooks/use-myob-dashboard";
import { PiIntelligenceHub } from "@/components/pi-intelligence/PiIntelligenceHub";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Mail,
  RefreshCw,
  Search,
  Settings,
  Unplug,
  X,
  Zap,
} from "lucide-react";
import { apiErrorMessage } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { XeroBrand, XeroLogo } from "@/components/branding/xero-logo";
import { MarketplaceProviderLogo } from "@/components/marketplace/MarketplaceProviderLogo";

type CatalogItem = {
  id: "XERO" | "MYOB" | "QUICKBOOKS" | "GMAIL" | "OUTLOOK" | "XPM" | "VERIFIME";
  name: string;
  description: string;
  accent: string;
  badgeColor: string;
  logo: string;
  searchBlob: string;
  category: "accounting" | "communication" | "compliance";
  comingSoon?: boolean;
  supportsSync: boolean;
};

const CATALOG: CatalogItem[] = [
  {
    id: "XERO",
    name: "Xero",
    description: "GST, invoices, contacts and payroll — fully synced into Portal 360.",
    accent: "from-sky-500/15 to-blue-600/5 dark:from-sky-500/10 dark:to-blue-900/10",
    badgeColor: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    logo: "𝕏",
    searchBlob: "xero accounting cloud gst bas invoices contacts payroll bank feeds practice australia nz",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "MYOB",
    name: "MYOB",
    description: "Ledger and tax workflows synced from your MYOB file.",
    accent: "from-violet-500/15 to-fuchsia-600/5 dark:from-violet-500/10 dark:to-fuchsia-900/10",
    badgeColor: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
    logo: "M",
    searchBlob: "myob accountright essentials business ledger tax supplier customer australia",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "QUICKBOOKS",
    name: "QuickBooks Online",
    description: "QBO customers, suppliers and financials synced for your firm.",
    accent: "from-emerald-500/15 to-teal-600/5 dark:from-emerald-500/10 dark:to-teal-900/10",
    badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    logo: "Q",
    searchBlob: "quickbooks qbo intuit online financials customer supplier gst australia",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "XPM",
    name: "Xero Practice Manager",
    description: "Jobs, clients, staff, tasks, and rolling time entries from XPM synced into Portal 360.",
    accent: "from-amber-500/15 to-orange-600/5 dark:from-amber-500/10 dark:to-orange-900/10",
    badgeColor: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    logo: "P",
    searchBlob: "xero practice manager xpm jobs clients staff tasks time entries australia new zealand",
    category: "accounting",
    supportsSync: false,
  },
  {
    id: "GMAIL",
    name: "Gmail",
    description: "Send and receive email using your Google Workspace or Gmail account.",
    accent: "from-red-500/15 to-amber-500/5 dark:from-red-500/10 dark:to-amber-900/10",
    badgeColor: "bg-red-500/15 text-red-700 dark:text-red-300",
    logo: "G",
    searchBlob: "gmail google mail workspace smtp send inbox",
    category: "communication",
    supportsSync: false,
  },
  {
    id: "OUTLOOK",
    name: "Microsoft 365",
    description: "Send and receive mail via Microsoft Graph — Outlook and Exchange Online.",
    accent: "from-blue-600/15 to-slate-600/5 dark:from-blue-600/10 dark:to-slate-900/10",
    badgeColor: "bg-blue-600/15 text-blue-700 dark:text-blue-300",
    logo: "⊞",
    searchBlob: "outlook microsoft 365 exchange m365 graph email teams",
    category: "communication",
    supportsSync: false,
  },
  // {
  //   id: "VERIFIME",
  //   name: "VerifiMe",
  //   description: "AML/CTF compliant identity verification for Australian businesses.",
  //   accent: "from-emerald-500/15 to-green-600/5 dark:from-emerald-500/10 dark:to-green-900/10",
  //   badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  //   logo: "VM",
  //   searchBlob: "verifime kyc aml ctf identity verification compliance austrac australia",
  //   category: "compliance",
  //   supportsSync: false,
  // },
];

function connectionFor(list: IntegrationConnectionRow[] | undefined, id: string) {
  return list?.find((c) => c.provider === id);
}

function catalogMatchesQuery(item: CatalogItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const terms = q.split(/\s+/).filter(Boolean);
  const hay = `${item.name} ${item.description} ${item.searchBlob}`.toLowerCase();
  return terms.every((t) => hay.includes(t));
}

function connectionHealth(conn: IntegrationConnectionRow | undefined) {
  if (!conn) return { label: "Not connected", tone: "neutral" as const };
  if (conn.lastSyncError) return { label: "Needs attention", tone: "warning" as const };
  if (conn.tokenExpiresAt && new Date(conn.tokenExpiresAt).getTime() < Date.now() + 15 * 60 * 1000) {
    return { label: "Reconnect soon", tone: "warning" as const };
  }
  return { label: "Connected", tone: "ok" as const };
}

function IntegrationCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border/50 bg-muted/10 p-5 dark:border-white/10" aria-hidden>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="size-11 animate-pulse rounded-xl bg-muted" />
          <div className="space-y-1.5">
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            <div className="h-3 w-16 animate-pulse rounded bg-muted/70" />
          </div>
        </div>
        <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="h-3 w-full animate-pulse rounded bg-muted/70" />
      <div className="h-3 w-4/5 animate-pulse rounded bg-muted/50" />
      <div className="h-9 w-28 animate-pulse rounded-lg bg-muted/60" />
    </div>
  );
}

function QuickbooksCard({
  app,
  connections,
  busy,
  marketplaceEnabled,
  disconnect,
  connect,
  setDisconnectTarget,
  setShowQBModal,
}: {
  app: CatalogItem;
  connections: IntegrationConnectionRow[];
  busy: CatalogItem["id"] | null;
  marketplaceEnabled: boolean;
  disconnect: ReturnType<typeof useDisconnectIntegrationMutation>;
  connect: (id: CatalogItem["id"]) => void;
  setDisconnectTarget: (item: CatalogItem) => void;
  setShowQBModal: (open: boolean) => void;
}) {
  const conn = connectionFor(connections, "QUICKBOOKS");
  const connected = Boolean(conn);

  // ✅ Hook ab top-level pe hai proper component mein
  const { data: healthData } = useQBDashboardHealthQuery(connected);

  const healthStatus = healthData?.status ?? (connected ? "connected" : "disconnected");
  const primaryName = healthData?.primaryCompanyName ?? conn?.externalOrgName ?? "—";

  let statusLabel = "Not connected";
  let statusColor = "bg-muted/60 text-muted-foreground";
  if (connected) {
    if (healthStatus === "connected") {
      statusLabel = "Connected";
      statusColor = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    } else if (healthStatus === "needs_reauth") {
      statusLabel = "Needs Reauth";
      statusColor = "bg-amber-500/15 text-amber-700 dark:text-amber-300";
    } else {
      statusLabel = "Disconnected";
      statusColor = "bg-rose-500/15 text-rose-700 dark:text-rose-300";
    }
  }

  return (
    <div className={cn(
      "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
      app.accent,
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <MarketplaceProviderLogo id={app.id} size={44} fallbackLetter={app.logo} />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
            <span className={cn("mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", statusColor)}>
              {statusLabel}
            </span>
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{app.description}</p>

      {connected && (
        <div className="mt-3 space-y-0.5 rounded-xl border border-border/40 bg-background/60 px-3 py-2.5 dark:border-white/10">
          <p className="text-[11px] text-muted-foreground">
            Primary: <span className="font-semibold text-foreground">{primaryName}</span>
          </p>
          <p className="text-[11px] text-muted-foreground">
            Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Not run yet"}
          </p>
          {conn?.lastSyncError && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">{conn.lastSyncError}</p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {!connected ? (
          <Button
            size="sm"
            className="h-9 gap-1.5 rounded-lg bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#5558E3]"
            disabled={busy === app.id || !marketplaceEnabled}
            onClick={() => connect(app.id)}
          >
            {busy === app.id ? (
              <span className="flex items-center gap-1.5">
                <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Connecting…
              </span>
            ) : (
              <><Zap className="size-3.5" /> Connect</>
            )}
          </Button>
        ) : (
          <>
            <Link
              href="/dashboard/integrations/quickbooks"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2CA01C] px-3.5 text-xs font-semibold text-white transition hover:bg-[#207a14]"
            >
              View Dashboard
            </Link>
            <Button size="sm" variant="outline" className="h-9 gap-1.5 rounded-lg px-3 text-xs"
              onClick={() => setShowQBModal(true)}>
              <Settings className="size-3.5" /> Manage Organisations
            </Button>
            <Button size="sm" variant="ghost"
              className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
              disabled={disconnect.isPending}
              onClick={() => setDisconnectTarget(app)}>
              <Unplug className="size-3.5" /> Disconnect
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function MyobCard({
  app,
  connections,
  busy,
  marketplaceEnabled,
  disconnect,
  connect,
  setDisconnectTarget,
  setShowMyobModal,
}: {
  app: CatalogItem;
  connections: IntegrationConnectionRow[];
  busy: CatalogItem["id"] | null;
  marketplaceEnabled: boolean;
  disconnect: ReturnType<typeof useDisconnectIntegrationMutation>;
  connect: (id: CatalogItem["id"]) => void;
  setDisconnectTarget: (item: CatalogItem) => void;
  setShowMyobModal: (open: boolean) => void;
}) {
  const conn = connectionFor(connections, "MYOB");
  const connected = Boolean(conn);

  // ✅ Hook top-level pe
  const { data: healthData } = useMyobDashboardHealthQuery(connected);

  const healthStatus = healthData?.status ?? (connected ? "connected" : "disconnected");
  const primaryName = healthData?.primaryCompanyFileName ?? conn?.externalOrgName ?? "—";

  let statusLabel = "Not connected";
  let statusColor = "bg-muted/60 text-muted-foreground";
  if (connected) {
    if (healthStatus === "connected") {
      statusLabel = "Connected";
      statusColor = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    } else if (healthStatus === "needs_reauth") {
      statusLabel = "Needs Reauth";
      statusColor = "bg-amber-500/15 text-amber-700 dark:text-amber-300";
    } else {
      statusLabel = "Disconnected";
      statusColor = "bg-rose-500/15 text-rose-700 dark:text-rose-300";
    }
  }

  return (
    <div className={cn(
      "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
      app.accent,
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <MarketplaceProviderLogo id={app.id} size={44} fallbackLetter={app.logo} />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
            <span className={cn("mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", statusColor)}>
              {statusLabel}
            </span>
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{app.description}</p>

      {connected && (
        <div className="mt-3 space-y-0.5 rounded-xl border border-border/40 bg-background/60 px-3 py-2.5 dark:border-white/10">
          <p className="text-[11px] text-muted-foreground">
            Primary: <span className="font-semibold text-foreground">{primaryName}</span>
          </p>
          <p className="text-[11px] text-muted-foreground">
            Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Not run yet"}
          </p>
          {conn?.lastSyncError && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">{conn.lastSyncError}</p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {!connected ? (
          <Button
            size="sm"
            className="h-9 gap-1.5 rounded-lg bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#5558E3]"
            disabled={busy === app.id || !marketplaceEnabled}
            onClick={() => connect(app.id)}
          >
            {busy === app.id ? (
              <span className="flex items-center gap-1.5">
                <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Connecting…
              </span>
            ) : (
              <><Zap className="size-3.5" /> Connect</>
            )}
          </Button>
        ) : (
          <>
            <Link
              href="/dashboard/integrations/myob"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6A1B9A] px-3.5 text-xs font-semibold text-white transition hover:bg-[#56157e]"
            >
              View Dashboard
            </Link>
            <Button size="sm" variant="outline" className="h-9 gap-1.5 rounded-lg px-3 text-xs"
              onClick={() => setShowMyobModal(true)}>
              <Settings className="size-3.5" /> Manage Organisations
            </Button>
            <Button size="sm" variant="ghost"
              className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
              disabled={disconnect.isPending}
              onClick={() => setDisconnectTarget(app)}>
              <Unplug className="size-3.5" /> Disconnect
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export function IntegrationsMarketplace() {
  const marketplaceEnabled =
    (process.env.NEXT_PUBLIC_XERO_MARKETPLACE_ENABLED ?? "true").toLowerCase() !== "false";
  const router = useRouter();
  const qc = useQueryClient();
  const { data: connections = [], isLoading, refetch, isError } = useIntegrationsQuery();
  const disconnect = useDisconnectIntegrationMutation();
  const enqueue = useEnqueueSyncMutation();
  const { data: xeroStatus } = useXeroConnectionStatusQuery(true);
  const { data: verifimeConn } = useVerifimeConnectionQuery();
  const verifimeConnected = verifimeConn?.isConnected ?? false;
  const [busy, setBusy] = React.useState<CatalogItem["id"] | null>(null);
  const [connectErr, setConnectErr] = React.useState<string | null>(null);
  const [disconnectErr, setDisconnectErr] = React.useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = React.useState<CatalogItem | null>(null);
  const [detailItem, setDetailItem] = React.useState<CatalogItem | null>(null);
  const [showVerifimeOnboarding, setShowVerifimeOnboarding] = React.useState(false);
  const [oauthBanner, setOauthBanner] = React.useState<{ kind: "ok" | "err"; message: string } | null>(null);
  const oauthReturnHandled = React.useRef(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showQBModal, setShowQBModal] = React.useState(false);
  const [showMyobModal, setShowMyobModal] = React.useState(false);

  const searchParams = useSearchParams();
  const connectProvider = (searchParams.get("connect") ?? "").toUpperCase();

  const filteredCatalog = React.useMemo(
    () => CATALOG.filter((c) => catalogMatchesQuery(c, searchQuery)),
    [searchQuery],
  );
  const accountingCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.category === "accounting" && !c.comingSoon),
    [filteredCatalog],
  );
  const communicationCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.category === "communication" && !c.comingSoon),
    [filteredCatalog],
  );
  const complianceCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.category === "compliance" && !c.comingSoon),
    [filteredCatalog],
  );
  const plannedCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.comingSoon),
    [filteredCatalog],
  );
  const connectedCount = React.useMemo(
    () =>
      CATALOG.filter((c) => {
        if (c.id === "XPM")
          return Boolean(connectionFor(connections, "XERO")) && Boolean(xeroStatus?.readiness?.practiceManager);
        if (c.id === "VERIFIME") return verifimeConnected;
        return connectionFor(connections, c.id as Exclude<CatalogItem["id"], "XPM" | "VERIFIME">);
      }).length,
    [connections, xeroStatus, verifimeConnected],
  );

  React.useEffect(() => {
    if (oauthReturnHandled.current) return;
    const cr = searchParams.get("connect_result");
    if (!cr) return;
    oauthReturnHandled.current = true;
    void refetch();
    if (cr === "XERO" || cr === "GMAIL" || cr === "OUTLOOK" || cr === "QUICKBOOKS" || cr === "MYOB") {
      const rs = searchParams.get("result");
      if (rs === "success") {
        void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "status"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "myob", "status"] });
        const needsCompany = searchParams.get("needs_company") === "true";
        const successMessage =
          cr === "XERO"
            ? "Xero connected. Open Marketplace → Xero hub and click Run full sync — new data is not shown until sync completes."
            : cr === "QUICKBOOKS"
              ? "QuickBooks connected. Open the QuickBooks hub and click Run full sync to import your data."
              : cr === "MYOB"
                ? needsCompany
                  ? "MYOB connected. Open the MYOB hub to select your company file, then run a full sync."
                  : "MYOB connected. Open the MYOB hub and click Run full sync to import your data."
                : `${cr === "GMAIL" ? "Gmail" : "Outlook"} connected. You can now send mail from Communication → Inbox.`;
        setOauthBanner({ kind: "ok", message: successMessage });
      } else if (rs === "error") {
        const er = searchParams.get("error");
        const ec = searchParams.get("error_code");
        setOauthBanner({
          kind: "err",
          message: er ? `${ec ? `[${ec}] ` : ""}${decodeURIComponent(er)}` : `${cr} callback failed.`,
        });
      }
    }
    router.replace("/marketplace", { scroll: false });
  }, [searchParams, refetch, router, qc]);

  const connect = async (id: CatalogItem["id"]) => {
    if (id === "XERO") {
      router.push("/marketplace/xero/connect");
      return;
    }
    const path =
      id === "MYOB" ? "myob" :
        id === "QUICKBOOKS" ? "quickbooks" :
          id === "XPM" ? "xero" :
            id === "GMAIL" ? "gmail" : "outlook";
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
    const xeroConn = connectionFor(connections, "XERO");
    if (xeroConn) return;
    router.push("/marketplace/xero/connect");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectProvider, connections, isLoading]);

  const renderXpmCard = (app: CatalogItem) => {
    const xeroConn = connectionFor(connections, "XERO");
    const pmReady = xeroStatus?.readiness?.practiceManager;
    const connected = Boolean(xeroConn) && Boolean(pmReady);
    const xeroConnected = Boolean(xeroConn);

    return (
      <div
        key={app.id}
        className={cn(
          "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
          app.accent,
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MarketplaceProviderLogo id={app.id} size={44} fallbackLetter={app.logo} />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
              <span
                className={cn(
                  "mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  connected
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : xeroConnected
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : "bg-muted/60 text-muted-foreground",
                )}
              >
                {connected ? "Connected" : xeroConnected ? "Needs PM scopes" : "Not connected"}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{app.description}</p>

        {xeroConn && (
          <div className="mt-3 space-y-0.5 rounded-xl border border-border/40 bg-background/60 px-3 py-2.5 dark:border-white/10">
            <p className="text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">{xeroConn.externalOrgName?.trim() || "—"}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Last sync: {xeroConn.lastSyncAt ? new Date(xeroConn.lastSyncAt).toLocaleString() : "Not run yet"}
            </p>
            <p className="text-[11px] text-amber-600 dark:text-amber-400">
              {connected
                ? "PM scopes active — data syncs with Xero."
                : "XPM requires additional Xero permissions. Reconnect your Xero account to enable XPM access."}
            </p>
          </div>
        )}

        <p className="mt-3 text-[11px] text-muted-foreground">
          XPM authenticates through your existing Xero account.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {!xeroConnected ? (
            <Button
              size="sm"
              className="h-9 gap-1.5 rounded-lg bg-[#D97706] px-4 text-sm font-medium text-white hover:bg-[#B45309]"
              disabled={busy === "XPM" || !marketplaceEnabled}
              onClick={() => void connect("XPM")}
            >
              {busy === "XPM" ? (
                <span className="flex items-center gap-1.5">
                  <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Connecting…
                </span>
              ) : (
                <>
                  <Zap className="size-3.5" />
                  <>
                    Connect via <XeroLogo size={18} framed={false} className="ml-0.5 align-middle" />
                  </>
                </>
              )}
            </Button>
          ) : connected ? (
            <Link
              href="/marketplace/xpm"
              title="XPM hub"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Settings className="size-4" />
            </Link>
          ) : (
            <Link
              href="/marketplace/xero"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              <ExternalLink className="size-3.5" />
              <>
                Configure in <XeroBrand logoSize={18} textClassName="text-xs" /> hub
              </>
            </Link>
          )}
          {connected && (
            <Link
              href="/marketplace/xpm"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              <ArrowRight className="size-3.5" />
              Open XPM
            </Link>
          )}
        </div>
      </div>
    );
  };

  const renderVerifimeCard = (app: CatalogItem) => {
    return (
      <div
        key={app.id}
        className={cn(
          "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
          app.accent,
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/40 bg-background text-sm font-bold shadow-sm dark:border-white/10">
              {app.logo}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
              <span className={cn(
                "mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                verifimeConnected
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-muted/60 text-muted-foreground",
              )}>
                {verifimeConnected ? "Connected" : "Not connected"}
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{app.description}</p>
        {verifimeConnected && verifimeConn?.connection && (
          <div className="mt-3 space-y-0.5 rounded-xl border border-border/40 bg-background/60 px-3 py-2.5 dark:border-white/10">
            <p className="text-[11px] text-muted-foreground">
              Total orders: <span className="font-medium text-foreground">{verifimeConn.connection.totalOrders}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Total spent: <span className="font-medium text-foreground">${verifimeConn.connection.totalSpent.toFixed(2)} AUD</span>
            </p>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!verifimeConnected ? (
            <Button
              size="sm"
              className="h-9 gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              onClick={() => setShowVerifimeOnboarding(true)}
            >
              <Zap className="size-3.5" />
              Connect
            </Button>
          ) : (
            <>
              <Link
                href="/marketplace/verifime"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                <Settings className="size-3.5" />
                Manage
              </Link>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderCard = (app: CatalogItem) => {

    if (app.id === "QUICKBOOKS") return (
      <QuickbooksCard
        key={app.id}
        app={app}
        connections={connections}
        busy={busy}
        marketplaceEnabled={marketplaceEnabled}
        disconnect={disconnect}
        connect={connect}
        setDisconnectTarget={setDisconnectTarget}
        setShowQBModal={setShowQBModal}
      />
    );

    if (app.id === "MYOB") return (
      <MyobCard
        key={app.id}
        app={app}
        connections={connections}
        busy={busy}
        marketplaceEnabled={marketplaceEnabled}
        disconnect={disconnect}
        connect={connect}
        setDisconnectTarget={setDisconnectTarget}
        setShowMyobModal={setShowMyobModal}
      />
    );

    if (app.id === "XPM") return renderXpmCard(app);
    if (app.id === "VERIFIME") return renderVerifimeCard(app);

    const conn = connectionFor(connections, app.id);
    const connected = Boolean(conn);
    const health = connectionHealth(conn);

    return (
      <div
        key={app.id}
        className={cn(
          "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
          app.accent,
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <MarketplaceProviderLogo
              id={app.id}
              size={44}
              fallbackLetter={typeof app.logo === "string" ? app.logo : undefined}
            />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
              <span className={cn(
                "mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                app.comingSoon
                  ? "bg-muted text-muted-foreground"
                  : connected
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted/60 text-muted-foreground",
              )}>
                {app.comingSoon ? "Coming soon" : connected ? health.label : "Not connected"}
              </span>
            </div>
          </div>
          {health.tone === "warning" && !app.comingSoon && (
            <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
              {health.label}
            </span>
          )}
        </div>

        {/* Description */}
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{app.description}</p>

        {/* Sync info */}
        {connected && (
          <div className="mt-3 space-y-0.5 rounded-xl border border-border/40 bg-background/60 px-3 py-2.5 dark:border-white/10">
            <p className="text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">{conn?.externalOrgName?.trim() || "—"}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Not run yet"}
            </p>
            {conn?.lastSyncError && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">{conn.lastSyncError}</p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {app.comingSoon ? (
            <span className="inline-flex h-9 items-center rounded-lg border border-border/50 bg-muted/40 px-3 text-xs font-medium text-muted-foreground">
              On the roadmap
            </span>
          ) : !connected ? (
            <Button
              size="sm"
              className="h-9 gap-1.5 rounded-lg bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#5558E3]"
              disabled={busy === app.id || !marketplaceEnabled}
              onClick={() => void connect(app.id)}
            >
              {busy === app.id ? (
                <span className="flex items-center gap-1.5">
                  <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Connecting…
                </span>
              ) : (
                <>
                  <Zap className="size-3.5" />
                  Connect
                </>
              )}
            </Button>
          ) : (
            <>
              {app.supportsSync && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 gap-1.5 rounded-lg px-3 text-xs"
                  disabled={enqueue.isPending}
                  onClick={() => enqueue.mutate(app.id as AccountingProvider)}
                >
                  <RefreshCw className={cn("size-3.5", enqueue.isPending && "animate-spin")} />
                  Sync now
                </Button>
              )}
              {(app.id === "XERO") && (
                <Link
                  href={`/marketplace/${app.id.toLowerCase()}`}
                  title="Integration settings & overview"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Settings className="size-4" />
                </Link>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                disabled={disconnect.isPending}
                onClick={() => setDisconnectTarget(app)}
              >
                <Unplug className="size-3.5" />
                Disconnect
              </Button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderSection = (title: string, subtitle: string, items: CatalogItem[], icon: React.ReactNode) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground shadow-sm">
            {icon}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(renderCard)}
        </div>
      </section>
    );
  };

  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <ConfirmDialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => { if (!open) { setDisconnectTarget(null); setDisconnectErr(null); } }}
        title="Disconnect integration?"
        description={disconnectTarget ? `Disconnect ${disconnectTarget.name}? You can reconnect later.` : undefined}
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={disconnect.isPending}
        onConfirm={async () => {
          if (!disconnectTarget) return;
          setDisconnectErr(null);
          const providerId = disconnectTarget.id === "XPM" ? "XERO" : disconnectTarget.id;
          try {
            await disconnect.mutateAsync(providerId as Parameters<typeof disconnect.mutateAsync>[0]);
          } catch (e) {
            setDisconnectErr(apiErrorMessage(e));
            throw e;
          }
        }}
      />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/50 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">Marketplace</h1>
            {!isLoading && (
              <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {connectedCount} / {CATALOG.length} connected
              </span>
            )}
          </div>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Connect your accounting and communication tools. Data syncs automatically once connected.
          </p>
        </div>
        <Button variant="ghost" size="sm" className="h-9 shrink-0 px-4 text-sm" onClick={() => void refetch()}>
          <RefreshCw className="mr-1.5 size-3.5" />
          Refresh
        </Button>
      </div>

      {/* Banners */}
      {!marketplaceEnabled && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Marketplace integrations are temporarily disabled by workspace configuration.
        </div>
      )}
      {oauthBanner && (
        <div className={cn(
          "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
          oauthBanner.kind === "ok"
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
            : "border-destructive/35 bg-destructive/10 text-destructive",
        )}>
          <CheckCircle2 className={cn("mt-0.5 size-4 shrink-0", oauthBanner.kind === "err" && "text-destructive")} />
          <p>{oauthBanner.message}</p>
          <button onClick={() => setOauthBanner(null)} className="ml-auto shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
      {connectErr && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p className="flex-1">{connectErr}</p>
          <button onClick={() => setConnectErr(null)} className="shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
      {enqueue.isError && (
        <p className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Sync failed: {apiErrorMessage(enqueue.error)}
        </p>
      )}
      {disconnectErr && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p className="flex-1">Disconnect failed: {disconnectErr}</p>
          <button onClick={() => setDisconnectErr(null)} className="shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search integrations…"
          className="h-10 rounded-xl border-border/70 bg-background pl-10 pr-10 text-sm"
          aria-label="Search integrations"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* Catalog */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5].map((i) => <IntegrationCardSkeleton key={i} />)}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center text-sm text-destructive">
          Could not load integrations. <button className="underline" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : filteredCatalog.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center dark:border-white/10">
          <p className="text-sm font-medium text-foreground">No results for &ldquo;{searchQuery}&rdquo;</p>
          <button className="mt-2 text-xs text-muted-foreground underline hover:text-foreground" onClick={() => setSearchQuery("")}>
            Clear search
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {renderSection("Accounting", "Sync invoices, contacts, and GST with your accounting platform.", accountingCatalog, <span className="text-base">🧾</span>)}
          {renderSection("Communication", "Mailbox integrations for sending and receiving email.", communicationCatalog, <Mail className="size-4" />)}
          {renderSection("Compliance", "Identity verification and AML/CTF compliance tools.", complianceCatalog, <span className="text-base">🛡️</span>)}
          {plannedCatalog.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-muted-foreground">Coming soon</h2>
                <div className="h-px flex-1 bg-border/50" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plannedCatalog.map(renderCard)}
              </div>
            </section>
          )}
        </div>
      )}

      <VerifimeOnboardingModal
        open={showVerifimeOnboarding}
        onClose={() => setShowVerifimeOnboarding(false)}
      />

      <QuickbooksOrgManagerModal
        open={showQBModal}
        onClose={() => setShowQBModal(false)}
      />

      <MyobOrgManagerModal
        open={showMyobModal}
        onClose={() => setShowMyobModal(false)}
      />

      {/* Detail panel */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex">
          <button className="h-full flex-1 bg-black/45 backdrop-blur-sm" onClick={() => setDetailItem(null)} aria-label="Close" />
          <aside className="h-full w-full max-w-sm overflow-y-auto border-l border-border/70 bg-background p-6 shadow-2xl dark:border-white/10">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <MarketplaceProviderLogo
                  id={detailItem.id}
                  size={40}
                  fallbackLetter={typeof detailItem.logo === "string" ? detailItem.logo : undefined}
                />
                <div>
                  <h3 className="text-base font-semibold">{detailItem.name}</h3>
                  <p className="text-xs text-muted-foreground">Integration details</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setDetailItem(null)}>
                <X className="size-4" />
              </Button>
            </div>
            {(() => {
              const conn = connectionFor(connections, detailItem.id);
              const health = connectionHealth(conn);
              return (
                <div className="mt-5 space-y-3 text-sm">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="mt-1 font-semibold">{health.label}</p>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                    <p className="text-xs text-muted-foreground">Organisation</p>
                    <p className="mt-1 font-semibold">{conn?.externalOrgName || "Not linked"}</p>
                    {conn?.externalOrgId && <p className="text-xs text-muted-foreground">{conn.externalOrgId}</p>}
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                    <p className="text-xs text-muted-foreground">Token expires</p>
                    <p className="mt-1 font-semibold">{conn?.tokenExpiresAt ? new Date(conn.tokenExpiresAt).toLocaleString() : "N/A"}</p>
                  </div>
                  {detailItem.id === "XERO" && (
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                      <p className="text-xs text-muted-foreground">Xero readiness</p>
                      <p className="mt-1 font-semibold">
                        Accounting: {xeroStatus?.readiness.accounting ? "✓ Ready" : "Not ready"} ·{" "}
                        Practice Manager: {xeroStatus?.readiness.practiceManager ? "✓ Ready" : "Not ready"}
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!conn ? (
                      <Button size="sm" disabled={!marketplaceEnabled} className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={() => { void connect(detailItem.id); setDetailItem(null); }}>
                        <Zap className="mr-1.5 size-3.5" /> Connect
                      </Button>
                    ) : (
                      <>
                        {detailItem.supportsSync && (
                          <Button size="sm" variant="outline" onClick={() => enqueue.mutate(detailItem.id as AccountingProvider)}>
                            <RefreshCw className="mr-1.5 size-3.5" /> Run sync
                          </Button>
                        )}
                        {(detailItem.id === "XERO" || detailItem.id === "QUICKBOOKS" || detailItem.id === "MYOB" || detailItem.id === "XPM") && (
                          <Link
                            href={
                              detailItem.id === "XERO" ? "/marketplace/xero"
                                : detailItem.id === "QUICKBOOKS" ? "/marketplace/quickbooks"
                                  : detailItem.id === "XPM" ? "/marketplace/xpm"
                                    : "/marketplace/myob"
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
                            onClick={() => setDetailItem(null)}
                          >
                            <Settings className="size-3.5" /> Settings
                          </Link>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => { setDisconnectTarget(detailItem); setDetailItem(null); }}>
                          <Unplug className="mr-1.5 size-3.5" /> Disconnect
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}
          </aside>
        </div>
      )}

      {/* AI search */}
      <div className="border-t border-border/50 pt-6 dark:border-white/10">
        <PiIntelligenceHub embedded marketplaceSearch={searchQuery} />
      </div>
    </div>
  );
}
