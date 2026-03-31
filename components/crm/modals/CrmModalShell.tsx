"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function CrmModalShell({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  maxWidth = "max-w-3xl",
  bodyClassName,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  /** Override scroll area (e.g. tall wizards). */
  bodyClassName?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[130] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-label="Close modal" />
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ type: "spring", damping: 25, stiffness: 280 }}
            className={cn(
              "relative w-full overflow-hidden rounded-2xl border border-border/60 bg-white shadow-2xl dark:border-white/10 dark:bg-neutral-950",
              maxWidth,
            )}
          >
            <div className="flex items-start justify-between border-b border-border/60 px-5 py-4 dark:border-white/10">
              <div>
                <p className="text-2xl font-bold tracking-tight">{title}</p>
                {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
              </div>
              <button type="button" onClick={onClose} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <div className={cn("overflow-y-auto px-5 py-4", bodyClassName ?? "max-h-[70vh]")}>{children}</div>
            {footer ? <div className="flex items-center justify-end gap-2 border-t border-border/60 bg-muted/20 px-5 py-3 dark:border-white/10">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

