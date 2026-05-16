"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { ChevronDown, X } from "lucide-react";
import type { XeroDashboardTenant } from "@/lib/xero-dashboard-types";

type Props = {
  tenants: XeroDashboardTenant[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
};

export function XeroTenantMultiSelect({ tenants, selected, onChange, disabled }: Props) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = tenants.filter((t) =>
    t.tenantName.toLowerCase().includes(search.toLowerCase()),
  );

  const label =
    selected.length === 0
      ? "All organisations"
      : selected.length === 1
        ? (tenants.find((t) => t.tenantId === selected[0])?.tenantName ?? "1 organisation")
        : `${selected.length} organisations`;

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  }

  return (
    <div ref={ref} className="relative w-64">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2 text-sm text-foreground shadow-sm transition",
          "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <span className="truncate">{label}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-xl border border-border/60 bg-card shadow-xl">
          <div className="flex items-center gap-1 border-b border-border/40 px-3 py-2">
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {search ? (
              <button type="button" onClick={() => setSearch("")}>
                <X className="size-3.5 text-muted-foreground" />
              </button>
            ) : null}
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">No organisations found</p>
            ) : (
              filtered.map((t) => (
                <button
                  key={t.tenantId}
                  type="button"
                  onClick={() => toggle(t.tenantId)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-sm transition hover:bg-muted",
                    selected.includes(t.tenantId) && "font-medium text-[#6366F1]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded border border-border/60",
                      selected.includes(t.tenantId) && "border-[#6366F1] bg-[#6366F1]",
                    )}
                  >
                    {selected.includes(t.tenantId) ? (
                      <svg viewBox="0 0 10 10" className="size-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="1.5,5 4,8 8.5,2" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="truncate">{t.tenantName}</span>
                </button>
              ))
            )}
          </div>
          {selected.length > 0 ? (
            <div className="border-t border-border/40 px-3 py-2">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear selection (show all)
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
