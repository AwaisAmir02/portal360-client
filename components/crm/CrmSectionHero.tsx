"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

/** Sections that show a short CRM page label (avoids importing CrmHub and circular refs). */
export type CrmHierarchyHeroSection = "clients" | "entities" | "contacts" | "leads";

function sectionCopy(section: CrmHierarchyHeroSection): {
  title: string;
  oneLiner: string;
} | null {
  switch (section) {
    case "clients":
      return {
        title: "Client records",
        oneLiner: "Firm’s client — link people and legal entities here.",
      };
    case "entities":
      return {
        title: "Entities",
        oneLiner: "Legal entity (company, trust, etc.) — tax, banking, tasks.",
      };
    case "contacts":
      return {
        title: "Contacts",
        oneLiner: "People — on an entity or in the directory only.",
      };
    case "leads":
      return {
        title: "Leads",
        oneLiner: "Pipeline before a client; convert when you win.",
      };
    default:
      return null;
  }
}

export function CrmSectionHero({
  activeSection,
  className,
  refetch,
  isFetching,
}: {
  activeSection: CrmHierarchyHeroSection;
  className?: string;
  refetch?: () => void;
  isFetching?: boolean;
}) {
  const copy = sectionCopy(activeSection);
  if (!copy) return null;

  return (
    <div className={cn("mb-4", className)}>
      <div className="flex justify-between items-center">

        <div>
          <h2 className="text-base font-semibold text-foreground sm:text-lg">{copy.title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{copy.oneLiner}</p>
        </div>
        <div>

          <Button
            type="button"
            variant="outline"
            className="h-12 gap-2 rounded-2xl border-border bg-card px-5 shadow-sm dark:border-white/10 dark:bg-neutral-900/50"
            onClick={() => void refetch?.()}
          >
            <RefreshCw className={cn("size-4", isFetching && "animate-spin")} /> Refresh
          </Button>

        </div>
      </div>
    </div>
  );
}
