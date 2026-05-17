"use client";

import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  EyeOff,
  Loader2,
  Info,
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
} from "@/hooks/use-integrations-catalog";
import { cn } from "@/lib/utils";

interface XeroTenantsModalProps {
  open: boolean;
  onClose: () => void;
}

export function XeroTenantsModal({ open, onClose }: XeroTenantsModalProps) {
  const { data: tenants = [], isLoading } = useXeroTenantsQuery(open);
  const setIgnored = useXeroSetTenantIgnoredMutation();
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

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#13B5EA]/10">
              <Building2 className="h-5 w-5 text-[#13B5EA]" />
            </div>
            <DialogTitle className="text-base">Connected Xero Organisations</DialogTitle>
          </div>
          <DialogDescription>
            Manage which Xero organisations are active in Portal&nbsp;360. Data is only synced
            from <strong>active</strong> organisations. Ignored organisations remain authorised
            in Xero but will not be synced.
          </DialogDescription>
        </DialogHeader>

        {/* Tenant list */}
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
            <span className="ml-2.5 text-sm text-muted-foreground">Loading organisations…</span>
          </div>
        ) : tenants.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <Building2 className="size-8 text-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">No organisations found</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Connect Xero from the Marketplace to authorise and see your organisations here.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 -mr-1">
            {tenants.map((tenant) => {
              const isActive = !tenant.isIgnored;
              const isPending = pendingId === tenant.tenantId;
              const initials = tenant.tenantName.slice(0, 2).toUpperCase();

              return (
                <div
                  key={tenant.tenantId}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors",
                    isActive
                      ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10"
                      : "border-border/60 bg-muted/20 dark:border-white/10",
                  )}
                >
                  {/* Avatar */}
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white",
                      isActive ? "bg-[#13B5EA]" : "bg-muted-foreground/25",
                    )}
                  >
                    {initials}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        "text-sm font-semibold truncate leading-tight",
                        isActive ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {tenant.tenantName}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground capitalize">
                        {(tenant.tenantType ?? "Organisation").toLowerCase()}
                      </span>
                      <span className="text-muted-foreground/40 text-xs">·</span>
                      <span
                        className={cn(
                          "text-xs font-medium",
                          isActive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground",
                        )}
                      >
                        {isActive ? "Active" : "Ignored"}
                      </span>
                    </div>
                  </div>

                  {/* Toggle button */}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => void handleToggle(tenant.tenantId, tenant.isIgnored ?? false)}
                    className={cn(
                      "h-7 text-xs shrink-0 gap-1",
                      isActive
                        ? "border-muted-foreground/30 text-muted-foreground hover:border-destructive/40 hover:text-destructive hover:bg-destructive/5"
                        : "border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10",
                    )}
                  >
                    {isPending ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : isActive ? (
                      <>
                        <EyeOff className="size-3" />
                        Ignore
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="size-3" />
                        Activate
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {/* Error */}
        {toggleError && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {toggleError}
          </p>
        )}

        {/* Summary + info row */}
        {tenants.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
            <Info className="size-3.5 shrink-0 mt-0.5 text-muted-foreground/60" />
            <span>
              <strong className="text-foreground">{activeTenants.length}</strong> active ·{" "}
              <strong className="text-foreground">{ignoredTenants.length}</strong> ignored.
              {" "}Only active organisations are included in Portal 360 syncs.
            </span>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
