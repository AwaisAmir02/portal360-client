"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  UserPlus,
  ChevronDown,
  Search,
  X,
} from "lucide-react";
import type { TeamMemberRow } from "@/hooks/use-team-members";

export function AssigneeDropdown({
  teamMembers,
  selectedIds,
  onChange,
  disabled,
  placeholder = "Select Assignee",
  className,
}: {
  teamMembers: TeamMemberRow[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Focus search input when dropdown opens
  React.useEffect(() => {
    if (open && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [open]);

  // Clear search when dropdown closes
  React.useEffect(() => {
    if (!open) {
      setSearchQuery("");
    }
  }, [open]);

  const getLabel = (m: TeamMemberRow) => m.fullName?.trim() || `${m.firstName || ''} ${m.lastName || ''}`.trim() || m.email || m.id;
  const selectedMembers = teamMembers.filter(m => selectedIds.includes(m.id));

  // Filter team members based on search query
  const filteredMembers = teamMembers.filter(member => {
    if (!searchQuery.trim()) return true;
    const label = getLabel(member).toLowerCase();
    const email = member.email.toLowerCase();
    const query = searchQuery.toLowerCase();
    return label.includes(query) || email.includes(query);
  });

  const toggle = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter(x => x !== id) : [...selectedIds, id]);
  };

  const removeAssignee = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(selectedIds.filter(x => x !== id));
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        className={cn(
          "flex w-full items-center gap-2 rounded-lg border border-border/50 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10",
          open && "border-[#6366F1]/50 bg-background ring-2 ring-[#6366F1]/20"
        )}
      >
        <UserPlus className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          {selectedMembers.length === 0 ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            <div className="flex flex-wrap gap-1">
              {selectedMembers.map((member) => (
                <span
                  key={member.id}
                  className="inline-flex items-center gap-1 rounded-md bg-[#6366F1]/10 px-2 py-0.5 text-xs font-medium text-[#6366F1]"
                >
                  <span className="max-w-[120px] truncate">{getLabel(member)}</span>
                  <button
                    type="button"
                    onClick={(e) => removeAssignee(member.id, e)}
                    className="hover:bg-[#6366F1]/20 rounded-sm p-0.5 transition-colors"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 w-full min-w-[200px] overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {/* Search Input */}
          <div className="border-b border-border/60 p-2 dark:border-white/10">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search team members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-border/50 bg-background pl-8 pr-3 py-1.5 text-sm outline-none focus:border-[#6366F1]/50 focus:ring-2 focus:ring-[#6366F1]/20 dark:border-white/10"
              />
            </div>
          </div>

          {/* Members List */}
          <div className="max-h-48 overflow-y-auto">
            {filteredMembers.length === 0 ? (
              <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                {searchQuery.trim() ? "No members found" : "No team members available"}
              </div>
            ) : (
              filteredMembers.map((member) => {
                const isSelected = selectedIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggle(member.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                      isSelected && "bg-[#6366F1]/5",
                    )}
                  >
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/15 text-xs font-semibold text-[#6366F1]">
                      {getLabel(member).slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={cn("font-medium truncate", isSelected && "text-[#6366F1]")}>
                        {getLabel(member)}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {member.email}
                      </div>
                    </div>
                    {isSelected && (
                      <svg className="size-4 text-[#6366F1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer with selection count */}
          {selectedMembers.length > 0 && (
            <div className="border-t border-border/60 px-3 py-2 dark:border-white/10">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{selectedMembers.length} selected</span>
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-[#6366F1] hover:underline"
                >
                  Clear all
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}