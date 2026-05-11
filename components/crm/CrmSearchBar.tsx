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
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80"
        aria-hidden
      />
      <Input
        className={cn(
          "h-10 border-border/70 bg-background/95 pl-9 pr-9 shadow-sm",
          "placeholder:text-muted-foreground/70",
          "focus-visible:border-indigo-500/40 focus-visible:ring-indigo-500/20",
          "dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-100",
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
          className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
          onClick={() => onChange("")}
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
