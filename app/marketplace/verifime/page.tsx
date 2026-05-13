"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { ShieldCheck, Unplug } from "lucide-react";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { useVerifimeConnectionQuery, useVerifimeDisconnectMutation } from "@/hooks/use-verifime";
import { useVerifimePricingQuery } from "@/hooks/use-verifime";
import { VerifimeOnboardingModal } from "@/components/verifime/VerifimeOnboardingModal";

function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={cn(
      "inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
      active ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-red-500/15 text-red-700 dark:text-red-300"
    )}>
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export default function VerifimeOverviewPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: connData, isLoading } = useVerifimeConnectionQuery();
  const { data: pricing } = useVerifimePricingQuery();
  const disconnectMut = useVerifimeDisconnectMutation();
  const [showDisconnect, setShowDisconnect] = React.useState(false);
  const [disconnectErr, setDisconnectErr] = React.useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = React.useState(false);

  React.useEffect(() => {
    if (searchParams.get("connect") === "1") {
      setShowOnboarding(true);
      router.replace("/marketplace/verifime", { scroll: false });
    }
  }, [searchParams, router]);

  const conn = connData?.connection ?? null;
  const isConnected = connData?.isConnected ?? false;

  const recommended = React.useMemo(() => {
    if (!pricing || !conn?.riskMappings) return [];
    return (conn.riskMappings.recommendedChecks ?? [])
      .map((k: string) => pricing[k]?.label ?? k)
      .filter(Boolean);
  }, [pricing, conn]);

  const other = React.useMemo(() => {
    if (!pricing || !conn?.riskMappings) return [];
    return (conn.riskMappings.otherChecks ?? [])
      .map((k: string) => pricing[k]?.label ?? k)
      .filter(Boolean);
  }, [pricing, conn]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }

  if (!isConnected) {
    return (
      <>
        <VerifimeOnboardingModal open={showOnboarding} onClose={() => setShowOnboarding(false)} />
        <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center">
          <ShieldCheck className="mx-auto size-10 text-muted-foreground/30" strokeWidth={1.2} />
          <p className="mt-4 text-sm font-medium text-foreground">VerifiMe is not connected</p>
          <p className="mt-2 text-xs text-muted-foreground">Connect your VerifiMe account to run AML/CTF verification checks.</p>
          <Button
            size="sm"
            className="mt-4 bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={() => setShowOnboarding(true)}
          >
            Connect VerifiMe
          </Button>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <VerifimeOnboardingModal open={showOnboarding} onClose={() => setShowOnboarding(false)} />
      <ConfirmDialog
        open={showDisconnect}
        onOpenChange={(open) => { if (!open) { setShowDisconnect(false); setDisconnectErr(null); } }}
        title="Disconnect VerifiMe?"
        description="This will remove your VerifiMe connection. You can reconnect later."
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={disconnectMut.isPending}
        onConfirm={async () => {
          setDisconnectErr(null);
          try {
            await disconnectMut.mutateAsync();
          } catch (e) {
            setDisconnectErr(apiErrorMessage(e));
            throw e;
          }
        }}
      />

      {disconnectErr && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          {disconnectErr}
        </p>
      )}

      {/* Status + stats row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Connection Status</p>
          <div className="mt-2"><StatusBadge active={isConnected} /></div>
          {conn?.connectedAt && (
            <p className="mt-1 text-xs text-muted-foreground">
              Since: {new Date(conn.connectedAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Total Orders</p>
          <p className="mt-2 text-lg font-semibold text-foreground">{conn?.totalOrders ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Total Spent</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            AUD ${(conn?.totalSpent ?? 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Org code */}
      {conn?.verifimeOrgCode && (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Organisation Code</p>
          <p className="mt-1 font-mono text-sm text-foreground">{conn.verifimeOrgCode}</p>
        </div>
      )}

      {/* Recommended checks */}
      {recommended.length > 0 && (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
          <p className="text-sm font-semibold text-foreground">Recommended Checks</p>
          <div className="flex flex-wrap gap-2">
            {recommended.map((label: string, i: number) => (
              <span key={i} className="rounded-full border border-emerald-500/40 bg-emerald-500/8 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Other checks */}
      {other.length > 0 && (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
          <p className="text-sm font-semibold text-foreground">Other Available Checks</p>
          <div className="flex flex-wrap gap-2">
            {other.map((label: string, i: number) => (
              <span key={i} className="rounded-full border border-border/60 bg-muted/30 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Disconnect */}
      <div className="flex justify-start">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-xs text-muted-foreground hover:text-destructive"
          onClick={() => setShowDisconnect(true)}
        >
          <Unplug className="size-3.5" />
          Disconnect VerifiMe
        </Button>
      </div>
    </div>
  );
}
