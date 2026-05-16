"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";

const STORAGE_KEY = "portal360.welcome.v2.shown";

/**
 * One-time large welcome hero after login (dashboard) — non-blocking.
 */
export function PostLoginWelcomeOverlay({
  visible,
}: {
  visible: boolean;
}) {
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    if (!visible || typeof window === "undefined") return;
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "1") return;
      setShow(true);
      const t = window.setTimeout(() => {
        setShow(false);
        window.sessionStorage.setItem(STORAGE_KEY, "1");
      }, 5200);
      return () => window.clearTimeout(t);
    } catch {
      setShow(false);
    }
  }, [visible]);

  return (
    <AnimatePresence>
      {show ? (
        <>
          <motion.div
            key="welcome-v2-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-[399] bg-slate-950/40 backdrop-blur-[10px]"
          />
          <motion.div
            key="welcome-v2"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -5 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="pointer-events-none fixed inset-0 z-[400] flex items-center justify-center p-4"
          >
            {/* Card Width reduced to max-w-md (448px) and padding adjusted */}
            <div
              className="relative w-full max-w-[420px] overflow-hidden rounded-[24px] border border-white/30 px-8 py-10 shadow-[0_20px_50px_rgba(0,0,0,0.3)] sm:px-10 sm:py-12"
              style={{
                background:
                  "linear-gradient(135deg, rgba(79,70,229,1) 0%, rgba(99,102,241,0.95) 40%, rgba(16,185,129,0.7) 100%)",
              }}
            >
              {/* Subtle animated light effect */}
              <motion.div
                className="pointer-events-none absolute -right-1/4 -top-1/4 h-[100%] w-[100%] rounded-full opacity-30 blur-3xl"
                style={{ background: "radial-gradient(circle, rgba(255,255,255,0.5) 0%, transparent 70%)" }}
                animate={{ x: [0, -20, 0], y: [0, 10, 0] }}
                transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
              />

              <div className="relative text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-white/80">
                  Portal 360
                </p>

                {/* Reduced font sizes for a cleaner look */}
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Welcome Back!
                </h2>

                <div className="mx-auto mt-2 w-fit rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-sm border border-white/10">
                  Version 2.0
                </div>

                <p className="mx-auto mt-5 max-w-[280px] text-xs leading-relaxed text-white/80 sm:text-sm">
                  Your workspace is ready with tasks, CRM, and files in one place.
                </p>
              </div>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
