"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { addToast } from "@heroui/react";

import { AddonsPicker } from "@/components/pricing/AddonsPicker";
import { Button } from "@/components/ui/button";
import { apiErrorMessage, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import type { Addon } from "@/lib/plans";
import { qk } from "@/lib/query-keys";
import { useSubscriptionQuery } from "@/hooks/use-subscription";
import { invalidateTenantUsageQuery } from "@/hooks/use-tenant-usage";

type BillingAddonRow = Addon & {
  unit?: string;
  code?: string;
};

type SubscriptionAddonRow = {
  id: string;
  quantity: number;
  addOn: {
    id: string;
    name: string;
    price: number;
    unit?: string;
    description?: string | null;
  };
};

export function SubscriptionAddonsPanel() {
  const qc = useQueryClient();
  const { data: subscription, isPending: subPending } = useSubscriptionQuery();
  const [selectedAddonIds, setSelectedAddonIds] = React.useState<string[]>([]);

  const addonsQuery = useQuery({
    queryKey: qk.billingAddons,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<BillingAddonRow[]>>(
        "/api/billing/addons",
      );
      return unwrapApiData(raw);
    },
  });

  const activeAddons = React.useMemo(
    () => subscription?.addOns ?? [],
    [subscription?.addOns],
  );

  const availableAddons = React.useMemo(() => {
    const activeIds = new Set(activeAddons.map((row) => row.addOn.id));
    return (addonsQuery.data ?? []).filter((addon) => !activeIds.has(addon.id));
  }, [activeAddons, addonsQuery.data]);

  const purchaseMut = useMutation({
    mutationFn: async (addOnId: string) =>
      apiPost("/api/billing/add-addon", { addOnId, quantity: 1 }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.billingSubscription });
      invalidateTenantUsageQuery(qc);
      setSelectedAddonIds([]);
      addToast({ title: "Add-on added to your subscription.", color: "success" });
    },
    onError: (err) => {
      addToast({ title: apiErrorMessage(err), color: "danger" });
    },
  });

  const removeMut = useMutation({
    mutationFn: async (addOnId: string) =>
      apiPost("/api/billing/remove-addon", { addOnId }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.billingSubscription });
      invalidateTenantUsageQuery(qc);
      addToast({ title: "Add-on removed.", color: "success" });
    },
    onError: (err) => {
      addToast({ title: apiErrorMessage(err), color: "danger" });
    },
  });

  const onPurchaseSelected = async () => {
    if (!selectedAddonIds.length) return;
    for (const addOnId of selectedAddonIds) {
      await purchaseMut.mutateAsync(addOnId);
    }
  };

  if (subPending || addonsQuery.isPending) {
    return (
      <div className="rounded-[24px] border border-border/70 bg-white/85 p-6 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
        <p className="text-sm text-muted-foreground">Loading add-ons…</p>
      </div>
    );
  }

  const busy = purchaseMut.isPending || removeMut.isPending;

  return (
    <section className="space-y-4">
      {activeAddons.length ? (
        <div className="rounded-[24px] border border-border/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Active add-ons
          </p>
          <div className="mt-4 space-y-3">
            {activeAddons.map((row: SubscriptionAddonRow) => (
              <div
                key={row.id}
                className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-neutral-950/70"
              >
                <div>
                  <p className="font-semibold text-foreground">{row.addOn.name}</p>
                  {row.addOn.description ? (
                    <p className="mt-1 text-sm text-muted-foreground">{row.addOn.description}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    Qty {row.quantity}
                    {row.addOn.unit ? ` · ${row.addOn.unit}` : null}
                    {typeof row.addOn.price === "number" ? ` · $${row.addOn.price}/mo` : null}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => removeMut.mutate(row.addOn.id)}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <AddonsPicker
        addons={availableAddons}
        selectedAddonIds={selectedAddonIds}
        onChange={setSelectedAddonIds}
      />

      {selectedAddonIds.length ? (
        <div className="flex justify-end">
          <Button type="button" disabled={busy} onClick={() => void onPurchaseSelected()}>
            {busy ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                Updating…
              </span>
            ) : (
              `Add ${selectedAddonIds.length} add-on${selectedAddonIds.length > 1 ? "s" : ""}`
            )}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
