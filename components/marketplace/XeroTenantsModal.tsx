"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { XeroLogo } from "@/components/branding/xero-logo";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  EyeOff,
  Info,
  Loader2,
  MoreVertical,
  Plus,
  Star,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";

// ─── Inline toast ─────────────────────────────────────────────────────────────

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
        "fixed bottom-5 right-5 z-[300] rounded-xl border px-4 py-3 text-sm shadow-lg animate-in slide-in-from-bottom-2 duration-200",
        toast.type === "success" && "border-emerald-300/50 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700/40",
        toast.type === "info" && "border-blue-300/50 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-700/40",
        toast.type === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
      )}
    >
      {toast.text}
    </div>
  );
}

// ─── Kebab menu ───────────────────────────────────────────────────────────────

type KebabItem =
  | { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; divider?: false }
  | { divider: true };

function KebabMenu({ items }: { items: KebabItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label="More options"
      >
        <MoreVertical className="size-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[280]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-8 z-[290] min-w-[160px] rounded-xl border border-border bg-popover py-1 shadow-xl">
            {items.map((item, i) => {
              if ("divider" in item && item.divider) {
                return <div key={i} className="my-1 h-px bg-border/50" />;
              }
              const itm = item as Exclude<KebabItem, { divider: true }>;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={itm.disabled}
                  onClick={() => { setOpen(false); itm.onClick(); }}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-muted",
                    itm.danger ? "text-destructive" : "text-foreground",
                    itm.disabled && "pointer-events-none opacity-50",
                  )}
                >
                  {itm.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Inline confirmation banner ───────────────────────────────────────────────

type ConfirmVariant = "warning" | "info" | "danger";

function InlineConfirm({
  variant,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  loading,
}: {
  variant: ConfirmVariant;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  const styles = {
    warning: {
      wrap: "border-amber-300/40 bg-amber-50 dark:bg-amber-950/20",
      icon: "text-amber-600 dark:text-amber-400",
      btn: "bg-amber-500 text-white hover:bg-amber-600",
      text: "text-amber-900 dark:text-amber-200",
    },
    info: {
      wrap: "border-blue-300/40 bg-blue-50 dark:bg-blue-950/20",
      icon: "text-blue-600 dark:text-blue-400",
      btn: "bg-blue-500 text-white hover:bg-blue-600",
      text: "text-blue-900 dark:text-blue-200",
    },
    danger: {
      wrap: "border-destructive/30 bg-destructive/5",
      icon: "text-destructive",
      btn: "bg-destructive text-white hover:bg-destructive/80",
      text: "text-destructive",
    },
  }[variant];

  const Icon = variant === "warning" || variant === "danger" ? AlertTriangle : Info;

  return (
    <div className={cn("mt-2 rounded-lg border p-3", styles.wrap)}>
      <div className={cn("mb-2 flex items-start gap-2 text-xs", styles.text)}>
        <Icon className={cn("mt-0.5 size-3.5 shrink-0", styles.icon)} />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={cn(
            "rounded-md px-3 py-1 text-xs font-semibold transition disabled:opacity-50",
            styles.btn,
          )}
        >
          {loading ? <Loader2 className="size-3 animate-spin" /> : confirmLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          className="rounded-md px-3 py-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ─── Skeleton row ─────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-border/40 p-4 animate-pulse">
      <div className="size-11 shrink-0 rounded-xl bg-muted/40" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-36 rounded-md bg-muted/40" />
        <div className="h-3 w-24 rounded-md bg-muted/40" />
      </div>
    </div>
  );
}

// ─── Single org row ───────────────────────────────────────────────────────────

function OrgRow({
  tenant,
  isLastOrg,
  onDisconnectedAll,
  showToast,
}: {
  tenant: XeroTenant;
  isLastOrg: boolean;
  onDisconnectedAll: () => void;
  showToast: (type: "success" | "info" | "error", text: string) => void;
}) {
  const setIgnored = useXeroSetTenantIgnoredMutation();
  const setPrimary = useXeroSetPrimaryTenantMutation();
  const disconnectTenant = useXeroDisconnectTenantMutation();
  const disconnectAll = useDisconnectIntegrationMutation();

  // Track which specific action is in-flight so each button shows its own spinner
  // and all buttons are disabled simultaneously to prevent concurrent mutations.
  type PendingAction = "primary" | "ignore" | "disconnect" | null;
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [showIgnoreConfirm, setShowIgnoreConfirm] = useState(false);
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);

  const isBusy = pendingAction !== null;
  const isActive = !tenant.isIgnored && (tenant.isActive ?? true);
  const isPrimary = Boolean(tenant.isPrimary) && !tenant.isIgnored;
  const initials = tenant.tenantName.slice(0, 2).toUpperCase();

  const recordSummary = tenant.recordCounts
    ? Object.entries(tenant.recordCounts)
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `${v.toLocaleString()} ${k}`)
        .join(" · ")
    : null;

  const handleSetPrimary = async () => {
    setPendingAction("primary");
    try {
      await setPrimary.mutateAsync({ tenantId: tenant.tenantId });
      showToast("success", "Sync has been queued.");
    } catch (e) {
      showToast("error", apiErrorMessage(e));
    } finally {
      setPendingAction(null);
    }
  };

  const handleIgnoreConfirm = async () => {
    setPendingAction("ignore");
    setShowIgnoreConfirm(false);
    try {
      await setIgnored.mutateAsync({ tenantId: tenant.tenantId, ignored: true });
      showToast("success", `"${tenant.tenantName}" has been ignored.`);
    } catch (e) {
      showToast("error", apiErrorMessage(e));
    } finally {
      setPendingAction(null);
    }
  };

  const handleActivate = async () => {
    setPendingAction("ignore");
    try {
      await setIgnored.mutateAsync({ tenantId: tenant.tenantId, ignored: false });
      showToast("success", `"${tenant.tenantName}" has been restored.`);
    } catch (e) {
      showToast("error", apiErrorMessage(e));
    } finally {
      setPendingAction(null);
    }
  };

  const handleDisconnectConfirm = async () => {
    setPendingAction("disconnect");
    try {
      if (isLastOrg) {
        await disconnectAll.mutateAsync("XERO");
        onDisconnectedAll();
      } else {
        await disconnectTenant.mutateAsync(tenant.tenantId);
        showToast("success", `"${tenant.tenantName}" disconnected.`);
        setShowDisconnectConfirm(false);
      }
    } catch (e) {
      showToast("error", apiErrorMessage(e));
      setPendingAction(null);
    }
  };

  const kebabItems: KebabItem[] = [
    {
      label: "Disconnect",
      onClick: () => setShowDisconnectConfirm(true),
      danger: true,
      disabled: isBusy,
    },
  ];

  return (
    <Fragment>
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-xl border p-4 transition-all duration-200",
          isActive
            ? isPrimary
              ? "border-[#13B5EA] bg-[#13B5EA]/3 dark:border-[#13B5EA]/50 dark:bg-[#13B5EA]/5 shadow-xs"
              : "border-slate-200 bg-white hover:border-[#13B5EA]/40 dark:border-slate-800 dark:bg-slate-950"
            : "border-dashed border-slate-200/80 bg-slate-50/50 opacity-60 dark:border-slate-800/80 dark:bg-slate-900/30",
        )}
      >
        {/* Avatar + info */}
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-xs",
              isActive
                ? isPrimary
                  ? "bg-gradient-to-br from-[#13B5EA] to-[#0fa2d3] text-white"
                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600",
            )}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "truncate text-sm font-semibold leading-tight tracking-tight",
                  isActive ? "text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400",
                )}
                title={tenant.tenantName}
              >
                {tenant.tenantName}
              </span>
              {isPrimary && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/15 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 shadow-2xs dark:bg-amber-500/20 dark:text-amber-400">
                  <Star className="size-2.5 fill-amber-500 text-amber-500" />
                  Primary
                </span>
              )}
              {isActive && !isPrimary && (
                <span className="rounded-full border border-emerald-500/15 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Active
                </span>
              )}
              {tenant.isIgnored && (
                <span className="rounded-full border border-border/50 bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  Ignored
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
        </div>

        {/* Action buttons + kebab */}
        <div className="flex shrink-0 items-center gap-2 ml-3">
          {/* Make Primary — visible button, only for active non-primary orgs */}
          {isActive && !isPrimary && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleSetPrimary()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-1.5 text-xs font-semibold text-amber-700 transition shadow-2xs",
                "hover:bg-amber-100 hover:border-amber-300",
                "dark:border-amber-900/40 dark:text-amber-400 dark:bg-amber-950/20 dark:hover:bg-amber-950/40",
                "disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {pendingAction === "primary" ? (
                <Loader2 className="size-3 animate-spin text-amber-600 dark:text-amber-400" />
              ) : (
                <Star className="size-3 text-amber-500 fill-amber-500/20" />
              )}
              {pendingAction === "primary" ? "Setting…" : "Make Primary"}
            </button>
          )}

          {/* Ignore / Activate */}
          {isActive ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowIgnoreConfirm(true)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition shadow-2xs",
                "hover:border-destructive/30 hover:text-destructive hover:bg-destructive/5",
                "dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-destructive/30 dark:hover:text-destructive",
                "disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {pendingAction === "ignore" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <EyeOff className="size-3" />
              )}
              Ignore
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleActivate()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-600 transition shadow-2xs",
                "hover:bg-emerald-500/5 hover:border-emerald-500/40",
                "dark:bg-slate-950 dark:text-emerald-400 dark:hover:bg-emerald-500/10",
                "disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {pendingAction === "ignore" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3" />
              )}
              Activate
            </button>
          )}

          {/* Kebab — Disconnect only */}
          <KebabMenu items={kebabItems} />
        </div>
      </div>

      {/* Ignore confirmation (shown below the row) */}
      {showIgnoreConfirm && (
        <InlineConfirm
          variant="warning"
          message="Hiding this organisation will remove its data from all financial views. The data is not deleted and can be restored."
          confirmLabel="Confirm Ignore"
          onConfirm={() => void handleIgnoreConfirm()}
          onCancel={() => setShowIgnoreConfirm(false)}
          loading={pendingAction === "ignore"}
        />
      )}

      {/* Disconnect confirmation (shown below the row) */}
      {showDisconnectConfirm && (
        <InlineConfirm
          variant="danger"
          message={
            isLastOrg
              ? "This is your only Xero organisation. Disconnecting will remove all Xero data from Portal 360."
              : `Disconnecting "${tenant.tenantName}" will remove its synced records from Portal 360.`
          }
          confirmLabel="Disconnect"
          onConfirm={() => void handleDisconnectConfirm()}
          onCancel={() => setShowDisconnectConfirm(false)}
          loading={pendingAction === "disconnect"}
        />
      )}
    </Fragment>
  );
}

// ─── Main modal ───────────────────────────────────────────────────────────────

interface XeroTenantsModalProps {
  open: boolean;
  onClose: () => void;
}

export function XeroTenantsModal({ open, onClose }: XeroTenantsModalProps) {
  const router = useRouter();
  const { data: tenants = [], isLoading } = useXeroTenantsQuery(open);
  const addOrg = useXeroAddOrgMutation();
  const { toast, show: showToast } = useInlineToast();

  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const activeCount = tenants.filter((t) => !t.isIgnored && (t.isActive ?? true)).length;
  const ignoredCount = tenants.filter((t) => t.isIgnored).length;
  const primaryTenant = tenants.find((t) => t.isPrimary && !t.isIgnored);
  const isLastOrg = activeCount <= 1;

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

  const handleDisconnectedAll = () => {
    onClose();
    router.push("/marketplace");
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="w-full max-w-xl sm:max-w-2xl gap-5">
          <DialogHeader className="pb-1">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <XeroLogo size={44} />
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Xero Organisations
                </DialogTitle>
              </div>
              <button
                type="button"
                disabled={addLoading}
                onClick={() => void handleAddOrg()}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#13B5EA]/40 bg-[#13B5EA]/5 px-3 py-1.5 text-xs font-semibold text-[#13B5EA] transition",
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
            <DialogDescription className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Manage which Xero organisations are active in Portal&nbsp;360. Data is only synced
              from <strong>active</strong> organisations. Use the ⋮ menu to set primary, ignore, or
              disconnect an organisation.
            </DialogDescription>
          </DialogHeader>

          {/* Tenant list */}
          {isLoading ? (
            <div className="space-y-3">
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : tenants.length === 0 ? (
            <div className="flex flex-col items-center gap-3.5 py-12 text-center bg-slate-50/50 dark:bg-slate-900/10 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600">
                <Building2 className="size-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">No organisations found</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1">
                  Use "Add Organisation" above to connect a Xero organisation.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 -mr-1">
              {tenants.map((tenant) => (
                <OrgRow
                  key={tenant.tenantId}
                  tenant={tenant}
                  isLastOrg={isLastOrg}
                  onDisconnectedAll={handleDisconnectedAll}
                  showToast={showToast}
                />
              ))}
            </div>
          )}

          {addError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
              <Info className="size-3.5 shrink-0" />
              <span>{addError}</span>
            </div>
          )}

          {/* Summary row */}
          {tenants.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 text-xs text-slate-600 dark:border-slate-900 dark:bg-slate-900/20 dark:text-slate-400">
              <Info className="size-4 mt-0.5 shrink-0 text-[#13B5EA]" />
              <span>
                <strong className="text-slate-800 dark:text-slate-200">{activeCount}</strong> active ·{" "}
                <strong className="text-slate-800 dark:text-slate-200">{ignoredCount}</strong> ignored.
                {" "}Only active organisations are included in Portal 360 syncs.
              </span>
            </div>
          )}

          {!isLoading && tenants.length > 0 && !primaryTenant && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/10 dark:text-amber-300">
              <Info className="size-4 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>
                No primary organisation set. Use the ⋮ menu on any active organisation to set it as primary.
              </span>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={onClose}
              className="px-5 font-semibold text-slate-700 hover:text-slate-900 border-slate-200"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Toast toast={toast} />
    </>
  );
}
