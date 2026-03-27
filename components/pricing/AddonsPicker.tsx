"use client";

import type { Addon } from "@/lib/plans";
import { AddonCard } from "@/components/pricing/AddonCard";
import { motion } from "framer-motion";

export function AddonsPicker({
  addons,
  selectedAddonIds,
  onChange,
}: {
  addons: Addon[] | undefined;
  selectedAddonIds: string[];
  onChange: (next: string[]) => void;
}) {
  const safeAddons = addons ?? [];

  const onToggle = (addonId: string) => {
    const exists = selectedAddonIds.includes(addonId);
    if (exists) onChange(selectedAddonIds.filter((id) => id !== addonId));
    else onChange([...selectedAddonIds, addonId]);
  };

  if (!safeAddons.length) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Upgrade your plan</p>
            <p className="mt-2 text-sm text-muted-foreground">
              No add-ons available for this plan right now.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const selectedAddons = safeAddons.filter((a) => selectedAddonIds.includes(a.id));
  const selectedTotal = selectedAddons.reduce((sum, a) => {
    if (typeof a.price === "number" && Number.isFinite(a.price)) return sum + a.price;
    if (typeof a.price === "string") {
      const n = Number(a.price);
      return Number.isFinite(n) ? sum + n : sum;
    }
    return sum;
  }, 0);

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="rounded-2xl border border-border/60 bg-card p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Upgrade your plan</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Add extra capabilities to match your workflow.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-full border border-border/60 bg-background/50 px-4 py-2 text-sm text-muted-foreground">
            {selectedAddonIds.length ? (
              <>
                Selected: <span className="font-semibold text-foreground">{selectedAddonIds.length}</span> •{" "}
                +${selectedTotal}/mo
              </>
            ) : (
              <>Optional add-ons</>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {safeAddons.map((addon) => (
          <AddonCard
            key={addon.id}
            addon={addon}
            selected={selectedAddonIds.includes(addon.id)}
            onToggle={onToggle}
          />
        ))}
      </div>
    </motion.section>
  );
}

