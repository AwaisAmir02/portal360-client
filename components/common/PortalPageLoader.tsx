"use client";

import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

export function PortalPageLoader({
  label = "Loading workspace…",
  fullScreen = true,
  className,
}: {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center bg-background",
        fullScreen ? "min-h-screen" : "min-h-[240px]",
        className,
      )}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card/90 p-6 shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-neutral-900/85">
        <div className="mb-5 flex items-center gap-3">
          <div className="relative size-11 shrink-0">
            <motion.span
              className="absolute inset-0 rounded-xl bg-[#6366F1]/20"
              animate={{ scale: [1, 1.08, 1], opacity: [0.5, 0.85, 0.5] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            <motion.div
              className="relative flex size-11 items-center justify-center rounded-xl bg-[#6366F1] text-xs font-bold text-white shadow-md shadow-[#6366F1]/30"
              animate={{ rotate: [0, 6, -6, 0] }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              P
            </motion.div>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">Portal 360</p>
            <p className="truncate text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="h-2 rounded-full bg-muted"
              initial={{ width: "18%" }}
              animate={{ width: ["18%", "92%", "40%"] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                delay: i * 0.18,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
