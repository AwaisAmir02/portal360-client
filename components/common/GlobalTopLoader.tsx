"use client";

import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

export function GlobalTopLoader() {
  const fetching = useIsFetching();
  const mutating = useIsMutating();
  const active = fetching + mutating > 0;

  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key="global-top-loader"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          className="pointer-events-none fixed inset-x-0 top-0 z-[220]"
          aria-hidden
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500/10 via-violet-500/15 to-emerald-500/10">
            <motion.div
              className="h-full w-[38%] rounded-r-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 shadow-[0_0_20px_rgba(99,102,241,0.55)]"
              animate={{ x: ["-45%", "240%"] }}
              transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
