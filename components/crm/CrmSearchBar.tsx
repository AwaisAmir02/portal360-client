"use client";

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type CrmSearchBarProps = {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  "aria-label"?: string;
};

/** Shared CRM search field — same look on Clients, Entities, Contacts, Leads. */
export function CrmSearchBar({
  value,
  onChange,
  placeholder = "Search…",
  className,
  inputClassName,
  "aria-label": ariaLabel = "Search",
}: CrmSearchBarProps) {
  return (
    <div className={cn("relative min-w-0 flex-1 max-w-md", className)}>
      <Search
        className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        className={cn(
          "h-11 rounded-xl border-border/60 bg-muted/20 pl-11 pr-10 shadow-sm transition-all",
          "placeholder:text-muted-foreground/60 font-medium",
          "focus-visible:border-indigo-500/50 focus-visible:ring-indigo-500/20 focus-visible:bg-background",
          "dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-100",
          inputClassName,
        )}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
      {value.trim() ? (
        <button
          type="button"
          className="absolute right-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted/80 text-muted-foreground transition hover:bg-muted hover:text-foreground dark:bg-white/10 dark:hover:bg-white/20"
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X className="size-3" />
        </button>
      ) : null}
    </div>
  );
}
