"use client";

import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { PackagesPlansShowcase } from "@/components/packages-plans-showcase";

export function PlanUpgradeModal({
  open,
  onClose,
  reason,
}: {
  open: boolean;
  onClose: () => void;
  reason?: string | null;
}) {
  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Upgrade your plan"
      subtitle={reason ?? "Your workspace reached a plan limit. Upgrade to continue."}

      maxWidth="max-w-6xl"
      
      bodyClassName="max-h-[82vh] p-0"
    >
      <div className="max-h-[82vh] overflow-y-auto">
        <PackagesPlansShowcase upgradeMode canUpgrade />
      </div>
    </CrmModalShell>
  );
}

