"use client";

import type { Addon } from "@/lib/plans";
import { CheckCircle2, PlusCircle, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function AddonCard({
  addon,
  selected,
  onToggle,
}: {
  addon: Addon;
  selected: boolean;
  onToggle: (addonId: string) => void;
}) {
  return (
    <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.18, ease: "easeOut" }}>
      <Card
        className={`rounded-2xl border-border/60 ${selected ? "border-primary/60 ring-1 ring-primary/20" : ""}`}
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">{addon.name ?? "Addon"}</p>
              {addon.description ? (
                <p className="mt-1 text-sm text-muted-foreground">{addon.description}</p>
              ) : null}
            </div>
            <p className="text-sm font-semibold text-foreground">
              {typeof addon.price === "number" && Number.isFinite(addon.price)
                ? `$${addon.price}`
                : addon.price ?? "—"}
            </p>
          </div>

          <div className="mt-5">
            <Button
              type="button"
              variant={selected ? "default" : "secondary"}
              className="w-full"
              onClick={() => onToggle(addon.id)}
            >
              {selected ? (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="size-4" />
                  Added
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <PlusCircle className="size-4" />
                  Add
                </span>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

