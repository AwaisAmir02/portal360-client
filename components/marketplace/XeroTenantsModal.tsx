"use client";

import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  EyeOff,
  Loader2,
  Info,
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
} from "@/hooks/use-integrations-catalog";
import { cn } from "@/lib/utils";

interface XeroTenantsModalProps {
  open: boolean;
  onClose: () => void;
}

export function XeroTenantsModal({ open, onClose }: XeroTenantsModalProps) {
  const { data: tenants = [], isLoading } = useXeroTenantsQuery(open);
  const setIgnored = useXeroSetTenantIgnoredMutation();
  const setPrimary = useXeroSetPrimaryTenantMutation();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const handleToggle = async (tenantId: string, currentIgnored: boolean) => {
    setPendingId(tenantId);
    setToggleError(null);
    try {
      await setIgnored.mutateAsync({ tenantId, ignored: !currentIgnored });
    } catch (err) {
      setToggleError(
        err instanceof Error ? err.message : "Failed to update organisation. Please try again.",
      );
    } finally {
      setPendingId(null);
    }
  };

  const activeTenants = tenants.filter((t) => !t.isIgnored);
  const ignoredTenants = tenants.filter((t) => t.isIgnored);
  const primaryTenant = activeTenants.find((t) => t.isPrimary);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="w-full max-w-xl sm:max-w-2xl gap-5">
        <DialogHeader className="pb-1">
          <div className="flex items-center gap-3 mb-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#13B5EA]/10 border border-[#13B5EA]/20 shadow-xs">
              <Building2 className="h-5.5 w-5.5 text-[#13B5EA]" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Connected Xero Organisations
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Manage which Xero organisations are active in Portal&nbsp;360. Data is only synced
            from <strong>active</strong> organisations. Ignored organisations remain authorised
            in Xero but will not be synced.
          </DialogDescription>
        </DialogHeader>

        {/* Tenant list */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="size-6 animate-spin text-[#13B5EA]" />
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Loading your organisations…
            </span>
          </div>
        ) : tenants.length === 0 ? (
          <div className="flex flex-col items-center gap-3.5 py-12 text-center bg-slate-50/50 dark:bg-slate-900/10 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600">
              <Building2 className="size-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">No organisations found</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1">
                Connect Xero from the Marketplace to authorise and see your organisations here.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 -mr-1">
            {tenants.map((tenant) => {
              const isActive = !tenant.isIgnored;
              const isPending = pendingId === tenant.tenantId;
              const initials = tenant.tenantName.slice(0, 2).toUpperCase();
              const isPrimary = Boolean(tenant.isPrimary) && isActive;

              return (
                <div
                  key={tenant.tenantId}
                  className={cn(
                    "flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border p-4 transition-all duration-200",
                    isActive
                      ? isPrimary
                        ? "border-[#13B5EA] bg-[#13B5EA]/3 dark:border-[#13B5EA]/50 dark:bg-[#13B5EA]/5 shadow-xs"
                        : "border-slate-200 bg-white hover:border-[#13B5EA]/40 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-[#13B5EA]/30"
                      : "border-dashed border-slate-200/80 bg-slate-50/50 opacity-60 dark:border-slate-800/80 dark:bg-slate-900/30"
                  )}
                >
                  {/* Left: Organisation details */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Avatar */}
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-xs transition-transform duration-200",
                        isActive
                          ? isPrimary
                            ? "bg-gradient-to-br from-[#13B5EA] to-[#0fa2d3] text-white"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600"
                      )}
                    >
                      {initials}
                    </div>

                    {/* Info */}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4
                          className={cn(
                            "text-sm font-semibold truncate leading-tight tracking-tight",
                            isActive ? "text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400",
                          )}
                          title={tenant.tenantName}
                        >
                          {tenant.tenantName}
                        </h4>
                        {isPrimary && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 border border-amber-500/15 shadow-2xs">
                            <Star className="size-2.5 fill-amber-500 text-amber-500" />
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                        <span className="capitalize font-medium">
                          {(tenant.tenantType ?? "Organisation").toLowerCase()}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                            isActive
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/15"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50 dark:border-slate-700/50",
                          )}
                        >
                          {isActive ? "Active" : "Ignored"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-end mt-3.5 sm:mt-0">
                    {isActive && !isPrimary ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={async () => {
                          setPendingId(tenant.tenantId);
                          setToggleError(null);
                          try {
                            await setPrimary.mutateAsync({ tenantId: tenant.tenantId });
                          } catch (err) {
                            setToggleError(
                              err instanceof Error
                                ? err.message
                                : "Failed to set primary organisation. Please try again.",
                            );
                          } finally {
                            setPendingId(null);
                          }
                        }}
                        className="px-3.5 text-xs gap-1.5 font-semibold border-amber-200 text-amber-700 bg-amber-50/40 hover:bg-amber-100 hover:border-amber-300 dark:border-amber-900/40 dark:text-amber-400 dark:bg-amber-950/20 dark:hover:bg-amber-950/40 transition-colors shadow-2xs"
                      >
                        {isPending ? (
                          <Loader2 className="size-3 animate-spin text-amber-600 dark:text-amber-400" />
                        ) : (
                          <>
                            <Star className="size-3 text-amber-500 fill-amber-500/20" />
                            <span>Make Primary</span>
                          </>
                        )}
                      </Button>
                    ) : null}

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => void handleToggle(tenant.tenantId, tenant.isIgnored ?? false)}
                      className={cn(
                        "px-3.5 text-xs gap-1.5 font-semibold transition-colors shadow-2xs",
                        isActive
                          ? "border-slate-200 text-slate-600 hover:border-destructive/30 hover:text-destructive hover:bg-destructive/5 dark:border-slate-800 dark:text-slate-400 dark:hover:border-destructive/30 dark:hover:text-destructive"
                          : "border-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/5 hover:border-emerald-500/40 dark:hover:bg-emerald-500/10"
                      )}
                    >
                      {isPending ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : isActive ? (
                        <>
                          <EyeOff className="size-3" />
                          <span>Ignore</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-3" />
                          <span>Activate</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Error */}
        {toggleError && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 dark:bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-center gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
            <Info className="size-3.5 shrink-0" />
            <span>{toggleError}</span>
          </div>
        )}

        {/* Summary + info row */}
        {tenants.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 text-xs text-slate-600 dark:border-slate-900 dark:bg-slate-900/20 dark:text-slate-400">
            <Info className="size-4 shrink-0 mt-0.5 text-[#13B5EA]" />
            <span>
              <strong className="text-slate-800 dark:text-slate-200">{activeTenants.length}</strong> active ·{" "}
              <strong className="text-slate-800 dark:text-slate-200">{ignoredTenants.length}</strong> ignored.
              {" "}Only active organisations are included in Portal 360 syncs.
            </span>
          </div>
        )}

        {!isLoading && tenants.length > 0 && !primaryTenant ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/10 dark:text-amber-300">
            <Info className="size-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            <span>
              No primary organisation is set. Pick a primary so the dashboard can show a reconnect alert against the correct Xero file.
            </span>
          </div>
        ) : null}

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
  );
}

