"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

type AlertDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  actionLabel?: string;
};

/** Single-action info/error dialog (replaces `window.alert`). */
export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  actionLabel = "OK",
}: AlertDialogProps) {
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="app-alert-title">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Dismiss"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
        <div className="flex items-start justify-between gap-3">
          <h2 id="app-alert-title" className="text-lg font-semibold text-foreground dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>
        {description ? <div className="mt-3 text-sm text-muted-foreground">{description}</div> : null}
        <div className="mt-6 flex justify-end">
          <Button type="button" className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={() => onOpenChange(false)}>
            {actionLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
};

/** Two-action confirmation (replaces `window.confirm`). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (!open) setBusy(false);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const pending = loading || busy;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="app-confirm-title">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        disabled={pending}
        onClick={() => !pending && onOpenChange(false)}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
        <h2 id="app-confirm-title" className="text-lg font-semibold text-foreground dark:text-white">
          {title}
        </h2>
        {description ? <div className="mt-3 text-sm text-muted-foreground">{description}</div> : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="rounded-xl" disabled={pending} onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            className={cn(
              "rounded-xl text-white",
              variant === "danger" ? "bg-red-600 hover:bg-red-700" : "bg-[#6366F1] hover:bg-[#5558E3]",
            )}
            disabled={pending}
            onClick={() => {
              void (async () => {
                setBusy(true);
                try {
                  await Promise.resolve(onConfirm());
                  onOpenChange(false);
                } catch {
                  /* parent may show toast / alert */
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            {pending ? "Please wait…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
