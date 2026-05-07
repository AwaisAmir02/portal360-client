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

  // Safety check for lodgements array
  const safeLodgements = Array.isArray(lodgements) ? lodgements : [];
  const selectedLodgement = safeLodgements.find((l) => l._id === selectedId);

  // Close dropdown when clicking outside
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

  // Filter lodgements based on search
  const filteredLodgements = React.useMemo(() => {
    if (!searchQuery.trim()) return safeLodgements;
    const q = searchQuery.toLowerCase();
    return safeLodgements.filter(
      (l) =>
        l.organisationName.toLowerCase().includes(q) ||
        l.type.toLowerCase().includes(q) ||
        l.periodLabel.toLowerCase().includes(q)
    );
  }, [safeLodgements, searchQuery]);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" });
  };

  const getStatusBadgeClass = (status: string) => {
    const statusUpper = status.toUpperCase();
    if (statusUpper === "OVERDUE") {
      return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
    }
    return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
  };

  const getTypeBadgeClass = (type: string) => {
    const typeUpper = type.toUpperCase();
    if (typeUpper.includes("INCOME") || typeUpper.includes("TAX")) {
      return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400";
    }
    if (typeUpper.includes("BAS")) {
      return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
    }
    if (typeUpper.includes("IAS")) {
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
    }
    return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-between rounded-lg border border-border/60 bg-background px-4 py-3 text-left text-sm transition-colors hover:border-[#6366F1]/40 dark:border-white/10",
          disabled && "cursor-not-allowed opacity-50",
          isOpen && "border-[#6366F1]/60 ring-2 ring-[#6366F1]/20"
        )}
      >
        <span className={cn("flex-1", !selectedLodgement && "text-muted-foreground")}>
          {selectedLodgement
            ? `${selectedLodgement.organisationName} - ${selectedLodgement.periodLabel} (${selectedLodgement.type})`
            : "Select a lodgement"}
        </span>
        <ChevronDown
          className={cn(
            "ml-2 size-4 text-muted-foreground transition-transform",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute z-50 mt-2 w-full rounded-xl border border-border/60 bg-card shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {/* Search Bar */}
          <div className="border-b border-border/60 p-2.5 dark:border-white/10">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search lodgements..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 w-full rounded-lg border border-border/60 bg-background pl-8 pr-3 text-xs outline-none focus:border-[#6366F1]/60 focus:ring-2 focus:ring-[#6366F1]/20 dark:border-white/10"
              />
            </div>
          </div>

          {/* Lodgement Cards List */}
          <div className="max-h-[350px] overflow-y-auto p-2">
            {filteredLodgements.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                {searchQuery ? "No lodgements match your search" : "No lodgements available"}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredLodgements.map((lodgement) => {
                  const isSelected = lodgement._id === selectedId;
                  return (
                    <button
                      key={lodgement._id}
                      type="button"
                      onClick={() => {
                        onSelect(lodgement._id);
                        setIsOpen(false);
                        setSearchQuery("");
                      }}
                      className={cn(
                        "group relative w-full rounded-lg border p-2.5 text-left transition-all hover:border-[#6366F1]/60 hover:bg-[#6366F1]/5",
                        isSelected
                          ? "border-[#6366F1] bg-[#6366F1]/10 dark:bg-[#6366F1]/20"
                          : "border-border/60 bg-card dark:border-white/10"
                      )}
                    >
                      {/* Selected Checkmark */}
                      {isSelected && (
                        <div className="absolute right-2 top-2">
                          <div className="flex size-4 items-center justify-center rounded-full bg-[#6366F1]">
                            <Check className="size-2.5 text-white" />
                          </div>
                        </div>
                      )}

                      {/* Row 1: Client Name + Badges */}
                      <div className="mb-1.5 flex items-center justify-between gap-2 pr-6">
                        <div className="text-sm font-semibold text-foreground truncate">
                          {lodgement.organisationName}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                              getStatusBadgeClass(lodgement.status)
                            )}
                          >
                            {lodgement.status.toUpperCase() === "OVERDUE" ? "Overdue" : "Upcoming"}
                          </span>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                              getTypeBadgeClass(lodgement.type)
                            )}
                          >
                            {lodgement.type}
                          </span>
                        </div>
                      </div>

                      {/* Row 2: Period + Date Range + Due Date */}
                      <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
                        <div className="font-medium">{lodgement.periodLabel}</div>
                        <div className="flex items-center gap-2 text-[10px]">
                          <span>
                            {formatDate(lodgement.periodStart)} - {formatDate(lodgement.periodEnd)}
                          </span>
                          <span className="text-muted-foreground/60">•</span>
                          <span>
                            <span className="font-medium">Due:</span> {formatDate(lodgement.dueDate)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
