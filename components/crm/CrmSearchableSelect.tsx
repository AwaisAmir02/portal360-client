"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export type CrmSearchableOption = {
  value: string;
  label: string;
  /** Extra strings for search (e.g. client number, entity type). */
  searchText?: string;
  group?: string;
};

type CrmSearchableSelectProps = {
  options: CrmSearchableOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  allowCreate?: boolean;
  createLabel?: string;
};

export function CrmSearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyMessage = "No matches.",
  disabled,
  className,
  triggerClassName,
  allowCreate = false,
  createLabel = "Create new",
}: CrmSearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);

  const grouped = useMemo(() => {
    const m = new Map<string, CrmSearchableOption[]>();
    for (const o of options) {
      const g = o.group ?? "";
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push(o);
    }
    return [...m.entries()];
  }, [options]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        type="button"
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 text-left text-sm font-medium text-foreground shadow-sm outline-none transition hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-slate-900",
          triggerClassName,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        className={cn("max-h-[min(80vh,360px)] w-[min(calc(100vw-2rem),380px)] overflow-hidden p-0", className)}
        align="start"
        sideOffset={4}
      >
        <Command className="max-h-[min(80vh,360px)]">
          <CommandInput placeholder={searchPlaceholder} value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            {allowCreate && search.trim() ? (
              <CommandGroup>
                <CommandItem
                  value={`__create__\n${search.trim()}`}
                  onSelect={() => {
                    onValueChange(search.trim());
                    setSearch("");
                    setOpen(false);
                  }}
                >
                  <span className="min-w-0 truncate text-[#3A67EC]">
                    {createLabel}: {search.trim()}
                  </span>
                </CommandItem>
              </CommandGroup>
            ) : null}
            {grouped.map(([groupKey, items]) => (
              <CommandGroup key={groupKey || "__root"} heading={groupKey || undefined}>
                {items.map((o) => {
                  const kw = [o.label, o.searchText, o.value].filter(Boolean) as string[];
                  return (
                    <CommandItem
                      key={`${o.group ?? ""}:${o.value}:${o.label}`}
                      value={`${o.value}\n${o.label}\n${o.searchText ?? ""}`}
                      keywords={kw}
                      onSelect={() => {
                        onValueChange(o.value);
                        setOpen(false);
                      }}
                    >
                      <Check
                        className={cn("mr-2 size-4 shrink-0", value === o.value ? "opacity-100" : "opacity-0")}
                        aria-hidden
                      />
                      <span className="min-w-0 truncate">{o.label}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
