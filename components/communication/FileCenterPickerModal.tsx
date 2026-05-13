"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  Code2,
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Music2,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/format-bytes";
import { usePersonalFilesQuery } from "@/hooks/use-user-personal-workspace";

export type PickedFile = {
  id: string;
  fileName: string;
  fileUrl: string;
  mimeType: string | null;
  sizeBytes: number | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (files: PickedFile[]) => void;
  multiSelect?: boolean;
};

const CHAT_SHARED_FOLDER = "Chat Shared Files";

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function FileTypeIcon({ mimeType, fileName }: { mimeType: string | null; fileName: string }) {
  const mime = mimeType ?? "";
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";

  if (mime.startsWith("image/")) return <ImageIcon className="size-4" />;
  if (mime.startsWith("video/")) return <Film className="size-4" />;
  if (mime.startsWith("audio/")) return <Music2 className="size-4" />;
  if (mime === "application/pdf" || ext === "pdf") return <FileText className="size-4" />;
  if (
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    ["xls", "xlsx", "csv"].includes(ext)
  )
    return <FileSpreadsheet className="size-4" />;
  if (
    ["text/javascript", "application/json", "text/html", "text/css"].includes(mime) ||
    ["js", "ts", "jsx", "tsx", "json", "html", "css", "py", "rb", "java"].includes(ext)
  )
    return <Code2 className="size-4" />;
  if (
    ["application/zip", "application/x-zip-compressed", "application/gzip"].includes(mime) ||
    ["zip", "tar", "gz", "rar", "7z"].includes(ext)
  )
    return <Archive className="size-4" />;
  if (mime.startsWith("text/") || ["doc", "docx", "txt", "md", "rtf"].includes(ext))
    return <FileText className="size-4" />;
  return <FileIcon className="size-4" />;
}

export function FileCenterPickerModal({ open, onClose, onSelect, multiSelect = true }: Props) {
  const [q, setQ] = React.useState("");
  const debouncedQ = useDebounce(q, 300);
  const [selected, setSelected] = React.useState<Map<string, PickedFile>>(new Map());

  const { data: files = [], isLoading, isError } = usePersonalFilesQuery(debouncedQ);

  React.useEffect(() => {
    if (!open) {
      setQ("");
      setSelected(new Map());
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const toggle = (file: PickedFile) => {
    if (!multiSelect) {
      onSelect([file]);
      return;
    }
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(file.id)) next.delete(file.id);
      else next.set(file.id, file);
      return next;
    });
  };

  const handleConfirm = () => {
    const picked = Array.from(selected.values());
    if (!picked.length) return;
    onSelect(picked);
  };

  if (!open) return null;

  const selectedCount = selected.size;

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pick files from File Center"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        onClick={onClose}
        tabIndex={-1}
      />
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98 }}
          transition={{ type: "spring", damping: 26, stiffness: 240 }}
          className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl dark:border-white/10 dark:bg-neutral-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 dark:border-white/10">
            <div>
              <p className="text-sm font-semibold text-foreground">Attach from File Center</p>
              <p className="text-[11px] text-muted-foreground">
                {multiSelect
                  ? "Select one or more files, then click Attach."
                  : "Click a file to attach it."}
              </p>
            </div>
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted/60"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Search */}
          <div className="border-b border-border/60 px-5 py-3 dark:border-white/10">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search files…"
                className="pl-9 pr-9"
                aria-label="Search files"
              />
              {q && (
                <button
                  type="button"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  onClick={() => setQ("")}
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* File list */}
          <div className="max-h-[52vh] overflow-y-auto px-5 py-3">
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl border border-border/40 p-3"
                  >
                    <div className="size-9 animate-pulse rounded-lg bg-muted" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
                      <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isError ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                Could not load File Center. Check your connection and try again.
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/70 p-8 text-center">
                <FileIcon className="mx-auto mb-2 size-8 text-muted-foreground/30" />
                <p className="text-sm font-medium text-muted-foreground">No files found</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {q
                    ? "Try a different search term."
                    : "Upload files in File Center, then try again."}
                </p>
              </div>
            ) : (
              <ul className="space-y-1.5" role="listbox" aria-multiselectable={multiSelect}>
                {files.map((f) => {
                  const picked: PickedFile = {
                    id: f.id,
                    fileName: f.fileName,
                    fileUrl: f.fileUrl,
                    mimeType: f.mimeType,
                    sizeBytes: f.sizeBytes,
                  };
                  const isChecked = selected.has(f.id);
                  const isChatFolder = f.folder.name === CHAT_SHARED_FOLDER;

                  return (
                    <li key={f.id} role="option" aria-selected={isChecked}>
                      <button
                        type="button"
                        onClick={() => toggle(picked)}
                        className={cn(
                          "group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                          isChecked
                            ? "border-indigo-500/50 bg-indigo-500/[0.08]"
                            : "border-border/60 bg-background/60 hover:border-indigo-400/40 hover:bg-indigo-500/[0.04] dark:border-white/10 dark:bg-neutral-900/60",
                        )}
                        aria-label={`${isChecked ? "Deselect" : "Select"} ${f.fileName}`}
                      >
                        {multiSelect && (
                          <span
                            className={cn(
                              "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition-colors",
                              isChecked
                                ? "border-indigo-500 bg-indigo-500"
                                : "border-border/70 bg-background group-hover:border-indigo-400/60",
                            )}
                            aria-hidden
                          >
                            {isChecked && (
                              <svg
                                className="size-2.5 text-white"
                                viewBox="0 0 10 10"
                                fill="none"
                              >
                                <path
                                  d="M2 5.5l2.5 2.5 4-5"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </span>
                        )}
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-lg",
                            isChecked
                              ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
                              : "bg-muted text-muted-foreground group-hover:bg-indigo-500/10 group-hover:text-indigo-600",
                          )}
                        >
                          <FileTypeIcon mimeType={f.mimeType} fileName={f.fileName} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p
                              className={cn(
                                "truncate text-sm font-medium",
                                isChecked
                                  ? "text-indigo-700 dark:text-indigo-300"
                                  : "text-foreground",
                              )}
                            >
                              {f.fileName}
                            </p>
                            {isChatFolder && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-sky-400/40 bg-sky-400/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                                <MessageSquare className="size-2.5" />
                                Chat
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {f.folder.name}
                            {" · "}
                            {f.sizeBytes != null ? formatBytes(f.sizeBytes) : "—"}
                            {" · "}
                            {new Date(f.createdAt).toLocaleDateString(undefined, {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        {!multiSelect && (
                          <Loader2 className="size-4 shrink-0 text-muted-foreground/0 group-hover:text-muted-foreground/50 transition-colors" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Footer — confirm row for multi-select */}
          {multiSelect && (
            <div className="flex items-center justify-between gap-3 border-t border-border/60 px-5 py-3 dark:border-white/10">
              <p className="text-xs text-muted-foreground">
                {selectedCount > 0
                  ? `${selectedCount} file${selectedCount === 1 ? "" : "s"} selected`
                  : "No files selected"}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="rounded-xl" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
                  disabled={selectedCount === 0}
                  onClick={handleConfirm}
                >
                  Attach{selectedCount > 0 ? ` ${selectedCount} file${selectedCount === 1 ? "" : "s"}` : ""}
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
