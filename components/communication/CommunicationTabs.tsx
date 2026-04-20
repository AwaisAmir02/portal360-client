"use client";

import { cn } from "@/lib/utils";

export type CommunicationTab = "email" | "chat" | "calls" | "notes" | "files";

const TABS: { id: CommunicationTab; label: string }[] = [
  { id: "email", label: "Email" },
  { id: "chat", label: "Chat" },
  { id: "calls", label: "Calls" },
  { id: "notes", label: "Notes" },
  { id: "files", label: "Files" },
];

type CommunicationTabsProps = {
  value: CommunicationTab;
  onChange: (tab: CommunicationTab) => void;
};

export function CommunicationTabs({ value, onChange }: CommunicationTabsProps) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border/70 bg-background px-3">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            "h-8 rounded-lg px-3 text-sm font-medium transition",
            value === tab.id
              ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
