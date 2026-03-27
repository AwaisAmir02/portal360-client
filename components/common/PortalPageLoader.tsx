"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function PortalPageLoader({
  label = "Loading workspace...",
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
        "flex items-center justify-center bg-[#F3F4F6] dark:bg-neutral-950",
        fullScreen ? "min-h-screen" : "min-h-[240px]",
        className
      )}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-white/85 p-6 shadow-sm dark:border-white/10 dark:bg-neutral-900/80">
        <div className="mb-4 flex items-center gap-3">
          <motion.div
            className="size-9 rounded-xl bg-[#6366F1]"
            animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.06, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          />
          <div>
            <p className="text-sm font-semibold text-foreground dark:text-white">Portal 360</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="h-2 rounded-full bg-muted"
              initial={{ width: "20%" }}
              animate={{ width: ["20%", "100%", "35%"] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

