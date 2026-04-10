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
            className="pointer-events-none fixed inset-0 z-[399] bg-gradient-to-b from-indigo-950/25 via-transparent to-emerald-950/20"
          />
          <motion.div
            key="welcome-v2"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: "spring", damping: 20, stiffness: 260 }}
            className="pointer-events-none fixed inset-0 z-[400] flex items-center justify-center p-6"
          >
            <div
              className="relative w-full max-w-[min(96vw,560px)] overflow-hidden rounded-[28px] border border-white/20 px-10 py-12 shadow-[0_32px_120px_rgba(15,23,42,0.55)] sm:px-14 sm:py-14"
              style={{
                background:
                  "linear-gradient(145deg, rgba(79,70,229,0.98) 0%, rgba(99,102,241,0.95) 38%, rgba(16,185,129,0.55) 100%)",
              }}
            >
              <motion.div
                className="pointer-events-none absolute -left-1/4 top-0 h-[120%] w-[70%] rounded-full opacity-35 blur-3xl"
                style={{ background: "radial-gradient(circle, rgba(255,255,255,0.45) 0%, transparent 65%)" }}
                animate={{ x: [0, 24, 0], opacity: [0.25, 0.4, 0.25] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              />
              <div className="relative text-center">
                <p className="text-xs font-bold uppercase tracking-[0.35em] text-white/85 sm:text-sm">
                  Portal 360
                </p>
                <h2 className="mt-4 text-3xl font-black tracking-tight text-white drop-shadow-md sm:text-4xl md:text-5xl">
                  Welcome to Portal 360
                </h2>
                <p className="mt-3 text-lg font-semibold text-white/95 sm:text-xl">Version 2</p>
                <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-white/85">
                  Your workspace is ready — tasks, CRM, files, and automation in one place.
                </p>
              </div>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
