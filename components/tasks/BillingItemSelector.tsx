"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useBillingItems, useAddTaskBillingItemMutation } from "@/hooks/use-billing-items";
import { apiErrorMessage } from "@/lib/api-client";
import { Check, ChevronDown, Loader2 } from "lucide-react";

export function BillingItemSelector({
  taskId,
  onItemAdded,
}: {
  taskId: string;
  onItemAdded?: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [selectedItemId, setSelectedItemId] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);

  const { data: billingItems = [], isLoading } = useBillingItems();
  const addItemMut = useAddTaskBillingItemMutation();

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleSelectItem = async (itemId: string) => {
    setSelectedItemId(itemId);
    try {
      await addItemMut.mutateAsync({
        taskId,
        billingItemId: itemId,
        quantity: 1,
        discount: 0,
      });
      setOpen(false);
      onItemAdded?.();
    } catch (error) {
      // Error is handled by mutation state
    }
  };

  const selectedItem = billingItems.find((item) => item.id === selectedItemId);

  return (
    <div ref={ref} className="relative mt-1.5">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={isLoading || addItemMut.isPending}
        className={cn(
          "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors",
          open
            ? "border-[#6366F1]/50 bg-background ring-2 ring-[#6366F1]/20"
            : "border-border/60 bg-background hover:border-[#6366F1]/30 dark:border-white/10",
          (isLoading || addItemMut.isPending) && "cursor-not-allowed opacity-60"
        )}
      >
        <span className="flex-1 text-sm text-muted-foreground">
          {isLoading ? "Loading items..." : selectedItem ? selectedItem.name : "Choose an item..."}
        </span>
        {addItemMut.isPending ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : (
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
          />
        )}
      </button>

      {/* Error message */}
      {addItemMut.isError && (
        <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {apiErrorMessage(addItemMut.error)}
        </p>
      )}

      {/* Dropdown */}
      {open && !isLoading && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-[320px] overflow-y-auto rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {billingItems.length === 0 ? (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              No billing items available. Create one in settings.
            </p>
          ) : (
            billingItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleSelectItem(item.id)}
                disabled={addItemMut.isPending}
                className={cn(
                  "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60",
                  selectedItemId === item.id && "bg-[#6366F1]/5",
                  addItemMut.isPending && "cursor-not-allowed opacity-60"
                )}
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      selectedItemId === item.id && "text-[#6366F1]"
                    )}
                  >
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-emerald-600">
                    RATE: ${Number(item.unitPrice).toFixed(2)}
                  </p>
                  {item.description && (
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>
                {selectedItemId === item.id && (
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/15">
                    <Check className="size-3.5 text-[#6366F1]" />
                  </div>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
