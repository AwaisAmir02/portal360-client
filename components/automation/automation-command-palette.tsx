"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PaletteItem = {
  id: string;
  label: string;
  description: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  popular?: boolean;
};

type AutomationCommandPaletteProps = {
  open: boolean;
  title: string;
  subtitle?: string;
  items: PaletteItem[];
  /** ids shown first when no search */
  popularIds?: string[];
  onClose: () => void;
  onSelect: (id: string) => void;
};

export function AutomationCommandPalette({
  open,
  title,
  subtitle,
  items,
  popularIds = [],
  onClose,
  onSelect,
}: AutomationCommandPaletteProps) {
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState<string | "All">("All");

  React.useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const categories = React.useMemo(
    () => Array.from(new Set(items.map((i) => i.category))),
    [items],
  );

  const filtered = React.useMemo(() => {
    const ql = q.trim().toLowerCase();
    return items.filter((i) => {
      const matchQ =
        !ql ||
        `${i.label} ${i.description} ${i.category}`.toLowerCase().includes(ql);
      const matchC = cat === "All" || i.category === cat;
      return matchQ && matchC;
    });
  }, [items, q, cat]);

  const sorted = React.useMemo(() => {
    if (q.trim()) return filtered;
    const pop = new Set(popularIds);
    return [...filtered].sort((a, b) => {
      const ap = pop.has(a.id) ? 0 : 1;
      const bp = pop.has(b.id) ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return a.label.localeCompare(b.label);
    });
  }, [filtered, popularIds, q]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, PaletteItem[]>();
    for (const i of sorted) {
      const arr = map.get(i.category) ?? [];
      arr.push(i);
      map.set(i.category, arr);
    }
    return map;
  }, [sorted]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-[min(8vh,4rem)] backdrop-blur-sm dark:bg-black/70"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="relative w-full max-w-lg rounded-2xl border border-border/80 bg-card shadow-2xl dark:border-white/[0.08] dark:bg-[#10161f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-border/60 px-4 pb-3 pt-4 dark:border-white/[0.06]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                  {subtitle ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  onClick={onClose}
                  aria-label="Close"
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="relative mt-3">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search…"
                  className="h-10 rounded-xl border-border/80 bg-muted/30 pl-9 dark:bg-black/30"
                  autoFocus
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setCat("All")}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                    cat === "All"
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border/60 text-muted-foreground hover:bg-muted/50",
                  )}
                >
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCat(c)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      cat === c
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border/60 text-muted-foreground hover:bg-muted/50",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[min(60vh,420px)] overflow-y-auto px-2 py-3">
              {!q.trim() && popularIds.length > 0 ? (
                <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Popular
                </p>
              ) : null}
              {Array.from(grouped.entries()).map(([category, list]) => (
                <div key={category} className="mb-3 last:mb-0">
                  <p className="sticky top-0 z-[1] bg-card/95 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground backdrop-blur-sm dark:bg-[#10161f]/95">
                    {category}
                  </p>
                  <ul className="space-y-1">
                    {list.map((item) => {
                      const Icon = item.icon;
                      const isPop = popularIds.includes(item.id);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onSelect(item.id);
                              onClose();
                            }}
                            className={cn(
                              "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all",
                              "border-transparent hover:border-primary/25 hover:bg-primary/[0.06]",
                              isPop && !q.trim() && "border-primary/15 bg-primary/[0.04]",
                            )}
                          >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 dark:bg-black/30">
                              <Icon className="size-4 text-foreground/85" />
                            </div>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <span className="text-sm font-medium text-foreground">
                                  {item.label}
                                </span>
                                {isPop && !q.trim() ? (
                                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary">
                                    Popular
                                  </span>
                                ) : null}
                              </span>
                              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                {item.description}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              {sorted.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No matches. Try another search or category.
                </p>
              ) : null}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
