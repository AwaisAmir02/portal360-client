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
          <div className="h-1.5 w-full bg-[#6366F1]/15">
            <motion.div
              className="h-full w-1/3 rounded-r-full bg-[#6366F1] shadow-[0_0_16px_rgba(99,102,241,0.6)]"
              animate={{ x: ["-40%", "220%"] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
