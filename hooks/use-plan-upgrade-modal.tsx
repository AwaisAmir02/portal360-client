"use client";

import { useCallback, useState } from "react";

import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { apiErrorMessage } from "@/lib/api-client";
import { isPlanLimitError } from "@/lib/limit-errors";

/** Shared plan-limit UX: detect API errors and open upgrade modal. */
export function usePlanUpgradeModal() {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);

  const openUpgrade = useCallback((err: unknown) => {
    setReason(apiErrorMessage(err));
    setOpen(true);
  }, []);

  const closeUpgrade = useCallback(() => {
    setOpen(false);
    setReason(null);
  }, []);

  /** Returns true when the error was handled as a plan limit. */
  const handlePlanLimitError = useCallback(
    (err: unknown): boolean => {
      if (!isPlanLimitError(err)) return false;
      openUpgrade(err);
      return true;
    },
    [openUpgrade],
  );

  const modal = (
    <PlanUpgradeModal open={open} onClose={closeUpgrade} reason={reason} />
  );

  return {
    planUpgradeOpen: open,
    planUpgradeReason: reason,
    openUpgrade,
    closeUpgrade,
    handlePlanLimitError,
    PlanUpgradeModal: modal,
  };
}
