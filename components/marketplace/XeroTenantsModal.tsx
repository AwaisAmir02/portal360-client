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
        className="flex size-[30px] items-center justify-center rounded-lg border border-border/50 text-muted-foreground transition hover:bg-muted hover:text-foreground hover:border-border"
        aria-label="More options"
      >
        <MoreVertical className="size-3.5" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[280]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-9 z-[290] min-w-[160px] rounded-xl border border-border bg-popover py-1 shadow-xl">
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

type ConfirmVariant = "warning" | "danger";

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
      wrap: "border-amber-300/40 bg-amber-50/60 dark:bg-amber-950/20",
      icon: "text-amber-600 dark:text-amber-400",
      btn: "bg-amber-500 text-white hover:bg-amber-600",
      text: "text-amber-900 dark:text-amber-200",
    },
    danger: {
      wrap: "border-destructive/30 bg-destructive/5",
      icon: "text-destructive",
      btn: "bg-destructive text-white hover:bg-destructive/80",
      text: "text-destructive",
    },
  }[variant];

  return (
    <div className={cn("mt-1.5 rounded-xl border p-3.5", styles.wrap)}>
      <div className={cn("mb-3 flex items-start gap-2 text-xs leading-relaxed", styles.text)}>
        <AlertTriangle className={cn("mt-0.5 size-3.5 shrink-0", styles.icon)} />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={cn(
            "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50",
            styles.btn,
          )}
        >
          {loading ? <Loader2 className="size-3 animate-spin" /> : confirmLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground hover:bg-muted/50"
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
      <div className="size-10 shrink-0 rounded-xl bg-muted/60" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-36 rounded-full bg-muted/60" />
        <div className="h-3 w-24 rounded-full bg-muted/60" />
      </div>
    </div>
  );
}

// ─── Badge component ──────────────────────────────────────────────────────────

function Badge({
  children,
  variant,
}: {
  children: React.ReactNode;
  variant: "primary" | "active" | "ignored" | "type";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none",
        variant === "primary" &&
        "border border-amber-400/25 bg-amber-400/12 text-amber-700 dark:text-amber-400",
        variant === "active" &&
        "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        variant === "ignored" &&
        "border border-border/60 bg-muted text-muted-foreground",
        variant === "type" &&
        "border border-border/40 bg-muted/50 text-muted-foreground capitalize font-normal",
      )}
    >
      {children}
    </span>
  );
}

// ─── Single org row ───────────────────────────────────────────────────────────

function OrgRow({
  tenant,
  isLastOrg,
  onDisconnectedAll,
  showSuccess,
  showError,
}: {
  tenant: XeroTenant;
  isLastOrg: boolean;
  onDisconnectedAll: () => void;
  showSuccess: (text: string) => void;
  showError: (text: string) => void;
}) {
  const setIgnored = useXeroSetTenantIgnoredMutation();
  const setPrimary = useXeroSetPrimaryTenantMutation();
  const disconnectTenant = useXeroDisconnectTenantMutation();
  const disconnectAll = useDisconnectIntegrationMutation();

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
      showSuccess("Primary organisation updated. Sync has been queued.");
    } catch (e) {
      showError(apiErrorMessage(e));
    } finally {
      setPendingAction(null);
    }
  };

  const handleIgnoreConfirm = async () => {
    setPendingAction("ignore");
    setShowIgnoreConfirm(false);
    try {
      await setIgnored.mutateAsync({ tenantId: tenant.tenantId, ignored: true });
      showSuccess(`"${tenant.tenantName}" has been ignored.`);
    } catch (e) {
      showError(apiErrorMessage(e));
    } finally {
      setPendingAction(null);
    }
  };

  const handleActivate = async () => {
    setPendingAction("ignore");
    try {
      await setIgnored.mutateAsync({ tenantId: tenant.tenantId, ignored: false });
      showSuccess(`"${tenant.tenantName}" has been restored.`);
    } catch (e) {
      showError(apiErrorMessage(e));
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
        showSuccess(`"${tenant.tenantName}" disconnected.`);
        setShowDisconnectConfirm(false);
      }
    } catch (e) {
      showError(apiErrorMessage(e));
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
          "flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-all duration-200",
          isActive
            ? isPrimary
              ? "border-[#13B5EA]/30 bg-[#13B5EA]/[0.05] dark:border-[#13B5EA]/20 dark:bg-[#13B5EA]/[0.06]"
              : "border-border/60 bg-card hover:border-[#13B5EA]/25 dark:border-border"
            : "border-dashed border-border/50 bg-muted/15 opacity-65",
        )}
      >
        {/* Avatar + info */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* Avatar */}
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-semibold tracking-wide",
              isActive
                ? isPrimary
                  ? "bg-gradient-to-br from-[#1AB4D7] to-[#0c90ae] text-white"
                  : "bg-muted text-foreground"
                : "bg-muted/70 text-muted-foreground",
            )}
          >
            {initials}
          </div>

          {/* Name + badges + record counts */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "truncate text-sm font-semibold leading-tight",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )}
                title={tenant.tenantName}
              >
                {tenant.tenantName}
              </span>

              {isPrimary && (
                <Badge variant="primary">
                  <Star className="size-2.5 fill-amber-500 text-amber-500" />
                  Primary
                </Badge>
              )}

              {isActive && !isPrimary && (
                <Badge variant="active">Active</Badge>
              )}

              {tenant.isIgnored && (
                <Badge variant="ignored">Ignored</Badge>
              )}

              <Badge variant="type">
                {(tenant.tenantType ?? "Organisation").toLowerCase()}
              </Badge>
            </div>

            {recordSummary && (
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {recordSummary}
              </p>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex shrink-0 items-center gap-1.5 ml-2">
          {/* Set Primary — only for active non-primary orgs */}
          {isActive && !isPrimary && (
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void handleSetPrimary()}
              className="gap-1.5 px-3 text-xs font-semibold border-amber-300/50 text-amber-700 bg-amber-50/50 hover:bg-amber-100/70 hover:border-amber-300 dark:border-amber-900/40 dark:text-amber-400 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 disabled:opacity-50 rounded-lg"
            >
              {pendingAction === "primary" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Star className="size-3 fill-amber-400/30 text-amber-500" />
              )}
              {pendingAction === "primary" ? "Setting…" : "Set primary"}
            </Button>
          )}

          {/* Ignore / Activate toggle */}
          {isActive ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => setShowIgnoreConfirm(true)}
              className="gap-1.5 px-3 text-xs font-semibold text-muted-foreground hover:border-destructive/30 hover:text-destructive hover:bg-destructive/5 disabled:opacity-50 rounded-lg"
            >
              {pendingAction === "ignore" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <EyeOff className="size-3" />
              )}
              {pendingAction === "ignore" ? "Ignoring…" : "Ignore"}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void handleActivate()}
              className="gap-1.5 px-3 text-xs font-semibold border-emerald-500/25 text-emerald-700 bg-emerald-50/40 hover:bg-emerald-50/70 hover:border-emerald-500/40 dark:text-emerald-400 dark:bg-emerald-950/10 disabled:opacity-50 rounded-lg"
            >
              {pendingAction === "ignore" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3" />
              )}
              {pendingAction === "ignore" ? "Activating…" : "Activate"}
            </Button>
          )}

          <KebabMenu items={kebabItems} />
        </div>
      </div>

      {showIgnoreConfirm && (
        <InlineConfirm
          variant="warning"
          message="Hiding this organisation will remove its data from all financial views. The data is not deleted and can be restored at any time."
          confirmLabel="Confirm ignore"
          onConfirm={() => void handleIgnoreConfirm()}
          onCancel={() => setShowIgnoreConfirm(false)}
          loading={pendingAction === "ignore"}
        />
      )}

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

  const [addLoading, setAddLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const showSuccess = (text: string) => {
    setErrorMsg(null);
    setSuccessMsg(text);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const showError = (text: string) => {
    setSuccessMsg(null);
    setErrorMsg(text);
    setTimeout(() => setErrorMsg(null), 6000);
  };

  const activeCount = tenants.filter((t) => !t.isIgnored && (t.isActive ?? true)).length;
  const ignoredCount = tenants.filter((t) => t.isIgnored).length;
  const primaryTenant = tenants.find((t) => t.isPrimary && !t.isIgnored);
  const isLastOrg = activeCount <= 1;

  const handleAddOrg = async () => {
    setAddLoading(true);
    setErrorMsg(null);
    try {
      const { url } = await addOrg.mutateAsync();
      const popup = window.open(url, "xero-add-org", "width=700,height=700,left=200,top=100");

      const handleMessage = (e: MessageEvent) => {
        if (e.data?.type === "XERO_OAUTH_SUCCESS") {
          window.removeEventListener("message", handleMessage);
          setAddLoading(false);
          showSuccess("Organisation added successfully.");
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
      showError(apiErrorMessage(e));
    }
  };

  const handleDisconnectedAll = () => {
    onClose();
    router.push("/marketplace");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="w-full max-w-xl sm:max-w-2xl gap-0 p-0 overflow-hidden rounded-2xl">

        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-3 px-6 py-5 border-b border-border/60">
          <div className="flex items-center gap-3">
            <XeroLogo size={38} />
            <div>
              <DialogTitle className="text-[15px] font-semibold text-foreground leading-tight">
                Xero organisations
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Manage which Xero organisations are active in Portal&nbsp;360.
              </DialogDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={addLoading}
            onClick={() => void handleAddOrg()}
            className="shrink-0 gap-1.5 rounded-lg border-[#13B5EA]/40 text-[#13B5EA] hover:bg-[#13B5EA]/8 hover:border-[#13B5EA]/60 disabled:opacity-50"
          >
            {addLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Plus className="size-3.5" />
            )}
            Add organisation
          </Button>
        </div>

        {/* ── Org list ── */}
        <div className="px-6 py-4 space-y-2">
          {isLoading ? (
            <>
              <SkeletonRow />
              <SkeletonRow />
            </>
          ) : tenants.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center rounded-xl border border-dashed border-border/60 bg-muted/20">
              <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Building2 className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">No organisations found</p>
                <p className="mt-1 text-xs text-muted-foreground max-w-xs">
                  Use "Add organisation" above to connect a Xero organisation.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-0.5 -mr-0.5">
              {tenants.map((tenant) => (
                <OrgRow
                  key={tenant.tenantId}
                  tenant={tenant}
                  isLastOrg={isLastOrg}
                  onDisconnectedAll={handleDisconnectedAll}
                  showSuccess={showSuccess}
                  showError={showError}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Feedback messages ── */}
        {(errorMsg || successMsg) && (
          <div className="px-6 pb-2">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive animate-in fade-in slide-in-from-top-1 duration-200">
                <Info className="size-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-700 animate-in fade-in slide-in-from-top-1 duration-200 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* ── Footer area: summary + warning + close ── */}
        <div className="border-t border-border/60 bg-muted/20 px-6 py-4 space-y-2.5">
          {/* Summary pill */}
          {tenants.length > 0 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-border/50 bg-background px-3.5 py-2.5 text-xs text-muted-foreground">
              <Info className="size-3.5 shrink-0 text-[#13B5EA]" />
              <span>
                <strong className="text-foreground font-semibold">{activeCount}</strong> active ·{" "}
                <strong className="text-foreground font-semibold">{ignoredCount}</strong> ignored.{" "}
                Only active organisations are synced into Portal&nbsp;360.
              </span>
            </div>
          )}

          {/* No-primary warning */}
          {!isLoading && tenants.length > 0 && !primaryTenant && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/40 bg-amber-50/50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/10 dark:text-amber-300">
              <AlertTriangle className="size-3.5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                No primary organisation set. Click{" "}
                <strong className="font-semibold">Set primary</strong> on any active organisation to designate it.
              </span>
            </div>
          )}

          <div className="flex justify-end pt-0.5">
            <Button
              variant="outline"
              onClick={onClose}
              className="px-6 rounded-lg font-semibold"
            >
              Close
            </Button>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}