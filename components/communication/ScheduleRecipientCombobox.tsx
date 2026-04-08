"use client";

import * as React from "react";
import { ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Opt = { email: string; label: string };

export function ScheduleRecipientCombobox({
  options,
  value,
  onChange,
  disabled,
  placeholder = "name@example.com",
}: {
  options: Opt[];
  value: string;
  onChange: (email: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);

  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return options;
    return options.filter(
      (o) =>
        o.email.toLowerCase().includes(s) || o.label.toLowerCase().includes(s),
    );
  }, [options, q]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex gap-2">
        <Input
          className="min-w-0 flex-1"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          autoComplete="email"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="shrink-0 rounded-lg"
          disabled={disabled || options.length === 0}
          title="Choose from CRM list"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          <ChevronsUpDown className="size-4 opacity-70" />
        </Button>
      </div>
      {open && options.length > 0 ? (
        <div
          className="absolute left-0 right-0 top-full z-[70] mt-1 overflow-hidden rounded-xl border border-border/60 bg-popover shadow-lg dark:border-white/10 dark:bg-neutral-900"
          role="listbox"
        >
          <div className="flex items-center gap-2 border-b border-border/60 px-2 py-2 dark:border-white/10">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
              placeholder="Search email or name…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
          </div>
          <ul className="max-h-48 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-muted-foreground">No matches.</li>
            ) : (
              filtered.map((o) => (
                <li key={o.email}>
                  <button
                    type="button"
                    role="option"
                    className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left text-sm transition hover:bg-muted/80"
                    onClick={() => {
                      onChange(o.email);
                      setOpen(false);
                      setQ("");
                    }}
                  >
                    <span className="font-mono text-[13px] font-medium text-foreground">{o.email}</span>
                    <span className="text-[11px] text-muted-foreground">{o.label}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
