"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import { AnimatePresence, motion } from "framer-motion";
import { useUserPersonalWorkspaceQuery, type UserPersonalFileRow } from "@/hooks/use-user-personal-workspace";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBytes } from "@/lib/format-bytes";
import { Loader2, Search, X, Link2 } from "lucide-react";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSelect: (file: UserPersonalFileRow) => void;
  title?: string;
  description?: string;
  emptyLabel?: string;
  fileFilter?: (file: UserPersonalFileRow) => boolean;
};

export function FilePickerModal({
  open,
  onOpenChange,
  onSelect,
  title = "Attach from File Center",
  description = "Pick an existing upload; click to insert the link.",
  emptyLabel = "No files found. Upload in File Center, then try again.",
  fileFilter,
}: Props) {
  const { data, isLoading, isError, refetch } = useUserPersonalWorkspaceQuery();
  const [q, setQ] = React.useState("");

  React.useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const files = React.useMemo(() => {
    const rows = (data?.files ?? []).filter((file) => (fileFilter ? fileFilter(file) : true));
    if (!q.trim()) return rows;
    const term = q.trim().toLowerCase();
    return rows.filter((f) =>
      [f.fileName, f.fileUrl]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(term)),
    );
  }, [data?.files, q]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        onClick={() => onOpenChange(false)}
      />
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ type: "spring", damping: 26, stiffness: 240 }}
          className="relative z-10 w-full max-w-3xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl dark:border-white/10 dark:bg-neutral-900"
        >
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3 dark:border-white/10">
            <div>
              <p className="text-sm font-semibold text-foreground">{title}</p>
              <p className="text-[11px] text-muted-foreground">{description}</p>
            </div>
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted/60"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="border-b border-border/60 px-4 py-3 dark:border-white/10">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search files by name or URL"
                  className="pl-9"
                />
              </div>
              <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isLoading}>
                Refresh
              </Button>
            </div>
          </div>

          <div className="max-h-[60vh] overflow-y-auto px-4 py-3">
            {isLoading ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" /> Loading files…
              </div>
            ) : isError ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                Could not load File Center. Check connection and try again.
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
                {emptyLabel}
              </div>
            ) : (
              <ul className="space-y-2">
                {files.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      className="group flex w-full items-center gap-3 rounded-xl border border-border/60 bg-background/60 p-3 text-left transition hover:border-[#6366F1] hover:bg-[#6366F1]/5 dark:border-white/10 dark:bg-neutral-900/60"
                      onClick={() => onSelect(f)}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/10 text-[#6366F1]">
                        <Link2 className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground group-hover:text-[#6366F1]">
                          {f.fileName || f.fileUrl}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">{f.fileUrl}</p>
                        <p className="text-[10px] text-muted-foreground/80">
                          {formatBytes(f.sizeBytes ?? 0)} · Updated {formatDistanceToNow(new Date(f.updatedAt), { addSuffix: true })}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
