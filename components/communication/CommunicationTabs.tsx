"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Mail, MessageSquare, Phone, FileText, FolderOpen, CalendarDays, Workflow, Megaphone } from "lucide-react";

export type CommunicationTab = "email" | "chat" | "calls" | "notes" | "files" | "schedule" | "rules" | "broadcast";

const TABS: { id: CommunicationTab; label: string; icon: React.ElementType }[] = [
  { id: "email", label: "Email", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "files", label: "Files", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
  { id: "broadcast", label: "Broadcast", icon: Megaphone },
  // { id: "rules", label: "Rules", icon: Workflow },
];

type CommunicationTabsProps = {
  value: CommunicationTab;
  onChange: (tab: CommunicationTab) => void;
  /** Tabs to hide (e.g. tenant-only features for CLIENT_PORTAL users). */
  hideTabs?: CommunicationTab[];
};

export function CommunicationTabs({
  value,
  onChange,
  hideTabs,
}: CommunicationTabsProps) {
  const hidden = new Set(hideTabs ?? []);
  const visibleTabs = TABS.filter((tab) => !hidden.has(tab.id));
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-border/70 bg-card px-2">
      {visibleTabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            "flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition",
            value === tab.id
              ? "bg-primary/10 text-primary ring-1 ring-primary/20"
              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
          )}
        >
          <tab.icon className="size-3.5 shrink-0" />
          <span className="hidden sm:inline">{tab.label}</span>
        </button>
      ))}
    </div>
  );
}
