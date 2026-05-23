"use client";

import * as React from "react";
import { createPortal } from "react-dom";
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
  maxWidth = "max-w-2xl",
  bodyClassName,
  panelClassName,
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
  /** Extra classes on the modal panel (border, shadow). */
  panelClassName?: string;
}) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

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

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" className="absolute inset-0 bg-slate-950/60 backdrop-blur-md" onClick={onClose} aria-label="Close modal" />
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ type: "spring", damping: 25, stiffness: 280 }}
            className={cn(
              "relative w-full overflow-hidden rounded-[20px] border border-border/70 bg-card shadow-2xl dark:border-white/10 dark:bg-neutral-950 z-10",
              maxWidth,
              panelClassName,
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border/60 bg-gradient-to-r from-indigo-500/[0.07] via-transparent to-violet-500/[0.06] px-5 py-4 dark:border-white/10 dark:from-indigo-500/10 dark:to-violet-500/10">
              <div>
                <p className="text-xl font-semibold tracking-tight">{title}</p>
                {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
              </div>
              <button type="button" onClick={onClose} className="flex size-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <div className={cn("overflow-y-auto px-5 py-4", bodyClassName ?? "max-h-[72vh] space-y-4")}>{children}</div>
            {footer ? <div className="flex items-center justify-end gap-2 border-t border-border/60 bg-muted/20 px-5 py-3 dark:border-white/10">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
