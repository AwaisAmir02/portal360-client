"use client";

import * as React from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LodgementItem {
  _id: string;
  organisationId?: string;
  organisationName: string;
  type: string;
  frequency: string;
  financialYear: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  status: string;
  quarter?: number;
  month?: number;
}

interface LodgementSelectorProps {
  lodgements: LodgementItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
}

export function LodgementSelector({
  lodgements,
  selectedId,
  onSelect,
  disabled = false,
}: LodgementSelectorProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const safeLodgements = Array.isArray(lodgements) ? lodgements : [];
  const selectedLodgement = safeLodgements.find((l) => l._id === selectedId);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const filteredLodgements = React.useMemo(() => {
    if (!searchQuery.trim()) return safeLodgements;
    const q = searchQuery.toLowerCase();
    return safeLodgements.filter(
      (l) =>
        l.organisationName.toLowerCase().includes(q) ||
        l.type.toLowerCase().includes(q) ||
        l.periodLabel.toLowerCase().includes(q),
    );
  }, [safeLodgements, searchQuery]);

  const displayName = (l: LodgementItem) =>
    `${l.organisationName} — ${l.periodLabel} (${l.type})`;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen((v) => !v)}
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-between rounded-lg border border-border/60 bg-background px-3 py-2.5 text-left text-sm transition-colors hover:border-[#6366F1]/40 dark:border-white/10",
          disabled && "cursor-not-allowed opacity-50",
          isOpen && "border-[#6366F1]/60 ring-2 ring-[#6366F1]/20",
        )}
      >
        <span className={cn("flex-1 truncate", !selectedLodgement && "text-muted-foreground")}>
          {selectedLodgement ? displayName(selectedLodgement) : "Select a lodgement…"}
        </span>
        <ChevronDown
          className={cn("ml-2 size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")}
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-border/60 bg-card shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {/* Search */}
          <div className="border-b border-border/60 p-2 dark:border-white/10">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="h-8 w-full rounded-lg border border-border/60 bg-background pl-8 pr-3 text-xs outline-none focus:border-[#6366F1]/60 focus:ring-2 focus:ring-[#6366F1]/20 dark:border-white/10"
              />
            </div>
          </div>

          {/* List */}
          <div className="max-h-65 overflow-y-auto py-1">
            {filteredLodgements.length === 0 ? (
              <p className="py-5 text-center text-xs text-muted-foreground">
                {searchQuery ? "No matches" : "No lodgements available"}
              </p>
            ) : (
              filteredLodgements.map((l) => {
                const isSelected = l._id === selectedId;
                return (
                  <button
                    key={l._id}
                    type="button"
                    onClick={() => {
                      onSelect(l._id);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-[#6366F1]/8",
                      isSelected
                        ? "bg-[#6366F1]/10 font-semibold text-[#6366F1] dark:bg-[#6366F1]/20"
                        : "text-foreground",
                    )}
                  >
                    <span className="truncate">{displayName(l)}</span>
                    {isSelected && <Check className="size-3.5 shrink-0 text-[#6366F1]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
