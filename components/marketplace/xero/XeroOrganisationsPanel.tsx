"use client";

import { Fragment, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Info,
  Loader2,
  MoreVertical,
  Plus,
  Star,
  Unplug,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useXeroTenantsQuery,
  useXeroSetTenantIgnoredMutation,
  useXeroSetPrimaryTenantMutation,
  useXeroAddOrgMutation,
  useXeroDisconnectTenantMutation,
  useDisconnectIntegrationMutation,
  type XeroTenant,
} from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";

// ─── Toast ────────────────────────────────────────────────────────────────────

function useInlineToast() {
  const [toast, setToast] = useState<{ type: "success" | "info" | "error"; text: string } | null>(null);
  const show = (type: "success" | "info" | "error", text: string, ms = 4000) => {
    setToast({ type, text });
    if (ms > 0) setTimeout(() => setToast(null), ms);
  };
  return { toast, show };
}

function Toast({ toast }: { toast: { type: "success" | "info" | "error"; text: string } | null }) {
  if (!toast) return null;
  return (
    <div
      className={cn(
        "fixed bottom-5 right-5 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg animate-in slide-in-from-bottom-2 duration-200",
        toast.type === "success" && "border-emerald-300/50 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700/40",
        toast.type === "info" && "border-blue-300/50 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-700/40",
        toast.type === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
      )}
    >
      {toast.text}
    </div>
  );
}

// ─── Kebab Menu ───────────────────────────────────────────────────────────────

function KebabMenu({
  items,
}: {
  items: Array<
    | { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; divider?: false }
    | { divider: true }
  >;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-label="Actions"
        onClick={() => setOpen((o) => !o)}
        className="flex size-8 items-center justify-center rounded-lg border border-border/50 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        <MoreVertical className="size-4" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute right-0 top-9 z-50 min-w-[180px] rounded-xl border border-border/60 bg-background shadow-lg py-1">
            {items.map((item, i) =>
              "divider" in item && item.divider ? (
                <div key={i} className="my-1 border-t border-border/40" />
              ) : (
                <button
                  key={i}
                  type="button"
                  disabled={"disabled" in item ? item.disabled : false}
                  onClick={() => {
                    setOpen(false);
                    if ("onClick" in item) item.onClick();
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-sm transition hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed",
                    "danger" in item && item.danger ? "text-destructive hover:bg-destructive/5" : "text-foreground",
                  )}
                >
                  {"label" in item ? item.label : ""}
                </button>
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Inline Confirmation ──────────────────────────────────────────────────────

function InlineConfirm({
  variant,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  loading,
}: {
  variant: "warning" | "info" | "danger";
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  const styles = {
    warning: {
      box: "border-amber-300/50 bg-amber-50/80 dark:border-amber-700/30 dark:bg-amber-950/20",
      text: "text-amber-900 dark:text-amber-100",
      btn: "bg-amber-500 hover:bg-amber-600 text-white",
    },
    info: {
      box: "border-blue-300/50 bg-blue-50/80 dark:border-blue-700/30 dark:bg-blue-950/20",
      text: "text-blue-900 dark:text-blue-100",
      btn: "bg-blue-600 hover:bg-blue-700 text-white",
    },
    danger: {
      box: "border-destructive/30 bg-destructive/5",
      text: "text-destructive",
      btn: "bg-destructive hover:bg-destructive/90 text-white",
    },
  };
  const s = styles[variant];

  return (
    <div className={cn("mt-2 rounded-xl border p-3 text-sm animate-in fade-in slide-in-from-top-1 duration-200", s.box)}>
      <p className={cn("leading-relaxed", s.text)}>
        {variant === "warning" && <AlertTriangle className="mr-1.5 inline size-3.5" />}
        {variant === "info" && <Info className="mr-1.5 inline size-3.5" />}
        {message}
      </p>
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50", s.btn)}
        >
          {loading && <Loader2 className="size-3 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}

// ─── Disconnect One-Org Modal ─────────────────────────────────────────────────

function DisconnectConfirmModal({
  tenant,
  isLastOrg,
  onConfirm,
  onCancel,
  loading,
  error,
}: {
  tenant: XeroTenant;
  isLastOrg: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
  error?: string | null;
}) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border/60 bg-background p-6 shadow-xl animate-in zoom-in-95 duration-200">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10">
            <Unplug className="size-5 text-destructive" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">
              {isLastOrg ? "Disconnect Xero" : `Disconnect "${tenant.tenantName}"`}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {isLastOrg
                ? "This will remove your Xero connection entirely. All financial data from Xero will be hidden from Portal 360. Your data is not deleted and you can reconnect at any time."
                : `This will hide all data from "${tenant.tenantName}" in Portal 360. Your data is not deleted — reconnect or restore at any time.`}
            </p>
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-border/60 px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
          >
            {loading && <Loader2 className="size-3.5 animate-spin" />}
            {isLastOrg ? "Disconnect Xero" : "Disconnect organisation"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Skeleton Row ─────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-border/40 bg-card p-4 animate-pulse">
      <div className="size-10 rounded-xl bg-muted/50" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-40 rounded bg-muted/50" />
        <div className="h-3 w-24 rounded bg-muted/40" />
      </div>
      <div className="h-3 w-28 rounded bg-muted/40" />
    </div>
  );
}

// ─── Organisation Row ─────────────────────────────────────────────────────────

type ConfirmState =
  | { kind: "ignore" }
  | { kind: "restore" }
  | { kind: "setPrimary" }
  | { kind: "disconnect" }
  | null;

function OrgRow({
  tenant,
  isLastOrg,
  onToast,
}: {
  tenant: XeroTenant;
  isLastOrg: boolean;
  onToast: (type: "success" | "info" | "error", text: string) => void;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);

  const setIgnored = useXeroSetTenantIgnoredMutation();
  const setPrimary = useXeroSetPrimaryTenantMutation();
  const disconnectTenant = useXeroDisconnectTenantMutation();
  const disconnectAll = useDisconnectIntegrationMutation();

  const isActive = (tenant.isActive ?? true) && !tenant.isIgnored;
  const isPrimary = Boolean(tenant.isPrimary) && isActive;
  const initials = tenant.tenantName.slice(0, 2).toUpperCase();

  const recordSummary = (() => {
    const rc = tenant.recordCounts ?? {};
    const parts: string[] = [];
    if (rc.Contacts) parts.push(`${rc.Contacts.toLocaleString()} Contacts`);
    if (rc.Invoices) parts.push(`${rc.Invoices.toLocaleString()} Invoices`);
    if (rc.Items) parts.push(`${rc.Items.toLocaleString()} Items`);
    return parts.slice(0, 2).join(" · ");
  })();

  const run = async (fn: () => Promise<void>) => {
    setActionLoading(true);
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(apiErrorMessage(e));
    } finally {
      setActionLoading(false);
    }
  };

  const handleIgnoreConfirm = () =>
    void run(async () => {
      await setIgnored.mutateAsync({ tenantId: tenant.tenantId, ignored: true });
      setConfirm(null);
      onToast("success", "Organisation hidden. Its data will no longer appear in financial views.");
    });

  const handleRestoreConfirm = () =>
    void run(async () => {
      await setIgnored.mutateAsync({ tenantId: tenant.tenantId, ignored: false });
      setConfirm(null);
      onToast("success", "Organisation restored.");
    });

  const handleSetPrimaryConfirm = () =>
    void run(async () => {
      await setPrimary.mutateAsync({ tenantId: tenant.tenantId });
      setConfirm(null);
      onToast("success", "Primary organisation updated. Sync has been queued.");
    });

  const handleDisconnectConfirm = () =>
    void run(async () => {
      if (isLastOrg) {
        await disconnectAll.mutateAsync("XERO");
        setShowDisconnectModal(false);
        onToast("success", "Xero disconnected from your workspace.");
        router.push("/marketplace");
      } else {
        const result = await disconnectTenant.mutateAsync(tenant.tenantId);
        setShowDisconnectModal(false);
        onToast("success", "Organisation disconnected. Its data has been hidden.");
        if (result.remainingTenants === 0) {
          router.push("/marketplace");
        }
      }
    });

  const menuItems = [
    {
      label: "Set as Primary",
      disabled: isPrimary || tenant.isIgnored,
      onClick: () => setConfirm({ kind: "setPrimary" }),
    },
    tenant.isIgnored
      ? { label: "Restore", onClick: () => setConfirm({ kind: "restore" }) }
      : { label: "Ignore", onClick: () => setConfirm({ kind: "ignore" }) },
    { divider: true as const },
    {
      label: "Disconnect this organisation",
      danger: true,
      onClick: () => setShowDisconnectModal(true),
    },
  ];

  return (
    <Fragment>
      <div
        className={cn(
          "rounded-xl border p-4 transition-all duration-200",
          isActive
            ? isPrimary
              ? "border-amber-200 bg-amber-50/20 dark:border-amber-800/40 dark:bg-amber-950/10"
              : "border-border/60 bg-card hover:border-border"
            : "border-dashed border-border/40 bg-muted/10 opacity-70",
        )}
      >
        <div className="flex items-center gap-3">
          {/* Avatar */}
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold",
              isActive
                ? isPrimary
                  ? "bg-gradient-to-br from-amber-400 to-amber-500 text-white"
                  : "bg-muted text-muted-foreground"
                : "bg-muted/50 text-muted-foreground/50",
            )}
          >
            <Building2 className="size-5" />
          </div>

          {/* Name + badges */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "truncate font-semibold",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )}
                title={tenant.tenantName}
              >
                {tenant.tenantName}
              </span>
              {isPrimary && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                  <Star className="size-2.5 fill-amber-500 text-amber-500" />
                  Primary
                </span>
              )}
              {isActive && !isPrimary && (
                <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Active
                </span>
              )}
              {tenant.isIgnored && (
                <span className="rounded-full bg-muted border border-border/50 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  Ignored
                </span>
              )}
              {tenant.isActive === false && !tenant.isIgnored && (
                <span className="rounded-full bg-muted border border-border/50 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  Inactive
                </span>
              )}
              <span className="rounded-full border border-border/40 bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground capitalize">
                {(tenant.tenantType ?? "Organisation").toLowerCase()}
              </span>
            </div>
            {recordSummary && (
              <p className="mt-0.5 text-xs text-muted-foreground">{recordSummary}</p>
            )}
          </div>

          {/* Kebab */}
          <KebabMenu items={menuItems} />
        </div>

        {/* Inline confirmations */}
        {confirm?.kind === "ignore" && (
          <InlineConfirm
            variant="warning"
            message="Hiding this organisation will remove its data from all financial views. The data is not deleted and can be restored."
            confirmLabel="Confirm Ignore"
            onConfirm={handleIgnoreConfirm}
            onCancel={() => setConfirm(null)}
            loading={actionLoading}
          />
        )}
        {confirm?.kind === "restore" && (
          <InlineConfirm
            variant="info"
            message="Restoring this organisation will include its data back in financial views."
            confirmLabel="Restore"
            onConfirm={handleRestoreConfirm}
            onCancel={() => setConfirm(null)}
            loading={actionLoading}
          />
        )}
        {confirm?.kind === "setPrimary" && (
          <InlineConfirm
            variant="info"
            message={`Setting "${tenant.tenantName}" as primary will sync its data to all financial views.`}
            confirmLabel="Set as Primary"
            onConfirm={handleSetPrimaryConfirm}
            onCancel={() => setConfirm(null)}
            loading={actionLoading}
          />
        )}

        {actionError && (
          <p className="mt-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {actionError}
          </p>
        )}
      </div>

      {showDisconnectModal && (
        <DisconnectConfirmModal
          tenant={tenant}
          isLastOrg={isLastOrg}
          onConfirm={handleDisconnectConfirm}
          onCancel={() => { setShowDisconnectModal(false); setActionError(null); }}
          loading={actionLoading}
          error={actionError}
        />
      )}
    </Fragment>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────

export interface XeroOrganisationsPanelProps {
  /** Forwarded ref for scroll-to-panel from the disconnect button */
  panelRef?: React.RefObject<HTMLDivElement | null>;
  /** Called when the panel is highlighted (for scroll-highlight animation) */
  highlighted?: boolean;
}

export function XeroOrganisationsPanel({ panelRef, highlighted }: XeroOrganisationsPanelProps) {
  const { data: tenants, isLoading } = useXeroTenantsQuery(true);
  const addOrg = useXeroAddOrgMutation();
  const { toast, show: showToast } = useInlineToast();
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const handleAddOrg = async () => {
    setAddLoading(true);
    setAddError(null);
    try {
      const { url } = await addOrg.mutateAsync();
      const popup = window.open(url, "xero-add-org", "width=700,height=700,left=200,top=100");

      const handleMessage = (e: MessageEvent) => {
        if (e.data?.type === "XERO_OAUTH_SUCCESS") {
          window.removeEventListener("message", handleMessage);
          setAddLoading(false);
          showToast("success", "Organisation added successfully.");
        }
      };
      window.addEventListener("message", handleMessage);

      const pollTimer = setInterval(() => {
        if (popup?.closed) {
          clearInterval(pollTimer);
          window.removeEventListener("message", handleMessage);
          setAddLoading(false);
        }
      }, 500);
    } catch (e) {
      setAddLoading(false);
      setAddError(apiErrorMessage(e));
    }
  };

  const allTenants = tenants ?? [];
  const activeCount = allTenants.filter((t) => (t.isActive ?? true) && !t.isIgnored).length;

  return (
    <>
      <div
        ref={panelRef}
        id="xero-organisations-panel"
        className={cn(
          "rounded-2xl border border-border/60 bg-card shadow-sm transition-all duration-500",
          highlighted && "ring-2 ring-[#13B5EA] ring-offset-2",
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/40 px-5 py-4">
          <div>
            <h3 className="font-bold text-foreground">Xero Organisations</h3>
            <p className="text-xs text-muted-foreground">Manage your connected Xero files</p>
          </div>
          <button
            type="button"
            disabled={addLoading}
            onClick={() => void handleAddOrg()}
            aria-label="Add organisation"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border border-[#13B5EA]/40 bg-[#13B5EA]/5 px-3.5 py-2 text-xs font-semibold text-[#13B5EA] transition",
              "hover:bg-[#13B5EA]/10 hover:border-[#13B5EA]/60",
              "disabled:opacity-50 disabled:cursor-not-allowed",
            )}
          >
            {addLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Add Organisation
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-5">
          {addError && (
            <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {addError}
            </p>
          )}

          {isLoading ? (
            <>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </>
          ) : allTenants.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/60 py-12 text-center">
              <Building2 className="size-10 text-muted-foreground/30" />
              <div>
                <p className="font-semibold text-foreground">No organisations connected</p>
                <p className="text-sm text-muted-foreground">
                  Click &quot;Add Organisation&quot; to get started.
                </p>
              </div>
            </div>
          ) : (
            allTenants.map((tenant) => (
              <OrgRow
                key={tenant.tenantId}
                tenant={tenant}
                isLastOrg={activeCount <= 1}
                onToast={showToast}
              />
            ))
          )}
        </div>

        {/* Footer summary */}
        {allTenants.length > 0 && !isLoading && (
          <div className="flex items-center gap-2 border-t border-border/40 px-5 py-3 text-xs text-muted-foreground">
            <Info className="size-3.5 shrink-0 text-[#13B5EA]" />
            <span>
              <strong className="text-foreground">{activeCount}</strong> active ·{" "}
              <strong className="text-foreground">
                {allTenants.filter((t) => t.isIgnored).length}
              </strong>{" "}
              ignored · {allTenants.length} total
            </span>
          </div>
        )}
      </div>

      <Toast toast={toast} />
    </>
  );
}
