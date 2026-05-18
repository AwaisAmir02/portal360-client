"use client";

import { motion } from "framer-motion";
import Image from "next/image";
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
        "relative flex items-center justify-center overflow-hidden bg-background",
        fullScreen ? "min-h-screen" : "min-h-[240px]",
        className,
      )}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      <motion.div
        className="pointer-events-none absolute -top-24 right-[-10%] h-64 w-64 rounded-full bg-[#6366F1]/15 blur-3xl"
        animate={{ x: [0, -20, 0], y: [0, 20, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="pointer-events-none absolute -bottom-24 left-[-10%] h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl"
        animate={{ x: [0, 24, 0], y: [0, -18, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="w-full max-w-sm rounded-3xl border border-border/60 bg-card/90 p-6 shadow-xl backdrop-blur-sm dark:border-white/10 dark:bg-neutral-900/88">
        <div className="mb-5 flex items-center gap-3">
          <div className="relative size-11 shrink-0">
            <motion.span
              className="absolute inset-0 rounded-2xl bg-[#6366F1]/20"
              animate={{ scale: [1, 1.1, 1], opacity: [0.45, 0.9, 0.45] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            <motion.div
              className="relative flex size-11 items-center justify-center rounded-2xl bg-[#6366F1] text-lg font-bold text-white shadow-md shadow-[#6366F1]/30"
              animate={{ rotate: [0, 6, -6, 0] }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <Image
                src="/favIcon.png"
                alt="Portal 360"
                width={34}
                height={34}
                priority
                className="h-7 w-auto max-w-full object-contain"
              />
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
