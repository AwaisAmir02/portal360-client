"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { MessageSquareMore } from "lucide-react";

export type CommShellRailTab = {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number | null;
};

export function CommShellRail({
  tabs,
  activeTab,
  onSelect,
}: {
  tabs: CommShellRailTab[];
  activeTab: string;
  onSelect: (tabId: string) => void;
}) {
  return (
    <aside className="border-b border-border/60 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-neutral-950/95 lg:border-b-0 lg:border-r">
      <div className="flex items-center gap-2 overflow-x-auto px-3 py-3 lg:h-full lg:flex-col lg:items-stretch lg:gap-3 lg:px-2 lg:py-4">
        <div className="hidden items-center justify-center lg:flex">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-[#6366F1] text-white shadow-lg shadow-[#6366F1]/20">
            <MessageSquareMore className="size-5" />
          </div>
        </div>
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <Button
              key={tab.id}
              type="button"
              variant="ghost"
              onClick={() => onSelect(tab.id)}
              className={cn(
                "group relative h-11 shrink-0 justify-start gap-2 rounded-2xl border border-transparent px-3 text-sm font-medium text-muted-foreground transition lg:h-12 lg:w-12 lg:justify-center lg:px-0",
                active
                  ? "border-[#6366F1]/25 bg-[#6366F1]/12 text-[#6366F1] shadow-sm shadow-[#6366F1]/10"
                  : "hover:border-border/70 hover:bg-muted/50 hover:text-foreground dark:hover:border-white/10 dark:hover:bg-white/[0.04]",
              )}
              title={tab.label}
            >
              <tab.icon className="size-4 shrink-0" />
              <span className="lg:hidden">{tab.label}</span>
              {tab.badge ? (
                <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[#6366F1] px-1.5 py-0.5 text-[10px] font-semibold text-white lg:absolute lg:-right-1 lg:-top-1 lg:ml-0">
                  {tab.badge}
                </span>
              ) : null}
              {active ? (
                <span className="absolute left-0 top-1/2 hidden h-7 w-1 -translate-y-1/2 rounded-full bg-[#6366F1] lg:block" />
              ) : null}
            </Button>
          );
        })}
      </div>
    </aside>
  );
}
