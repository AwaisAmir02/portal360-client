"use client";

import * as React from "react";
import { Bell, BellOff, Mail, MessageSquare, Phone, Clock, CheckSquare } from "lucide-react";
import type { NotifPayload } from "@/hooks/use-notifications-socket";

const PREF_KEY = "portal360.inapp.banner.enabled";

function getBannerEnabled(): boolean {
  try {
    const v = localStorage.getItem(PREF_KEY);
    return v === null ? true : v !== "false";
  } catch {
    return true;
  }
}
function setBannerEnabled(v: boolean) {
  try { localStorage.setItem(PREF_KEY, String(v)); } catch { /* ignore */ }
}

const EVENT_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  chat_message:  { label: "Message",       icon: <MessageSquare className="size-4" />, color: "#6366F1" },
  incoming_call: { label: "Incoming Call",  icon: <Phone className="size-4" />,        color: "#22c55e" },
  reminder:      { label: "Reminder",       icon: <Clock className="size-4" />,        color: "#f59e0b" },
  task_update:   { label: "Task Update",    icon: <CheckSquare className="size-4" />,  color: "#3b82f6" },
  task_comment:  { label: "Comment",        icon: <MessageSquare className="size-4" />,color: "#8b5cf6" },
  email:         { label: "Email",          icon: <Mail className="size-4" />,         color: "#06b6d4" },
};
const DEFAULT_META = { label: "Notification", icon: <Bell className="size-4" />, color: "#6366F1" };

export function InAppNotificationBanner({ last }: { last: NotifPayload | null }) {
  const [visible, setVisible] = React.useState(false);
  const [current, setCurrent] = React.useState<NotifPayload | null>(null);
  const [enabled, setEnabled] = React.useState(true);
  const [progress, setProgress] = React.useState(100);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const DURATION = 5000;

  React.useEffect(() => { setEnabled(getBannerEnabled()); }, []);

  React.useEffect(() => {
    if (!last || !enabled) return;
    if (!last.title?.trim()) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    if (progressRef.current) clearInterval(progressRef.current);

    setCurrent(last);
    setProgress(100);
    setVisible(true);

    const startAt = Date.now();
    progressRef.current = setInterval(() => {
      const elapsed = Date.now() - startAt;
      const pct = Math.max(0, 100 - (elapsed / DURATION) * 100);
      setProgress(pct);
      if (pct <= 0 && progressRef.current) clearInterval(progressRef.current);
    }, 50);

    timerRef.current = setTimeout(() => {
      setVisible(false);
      if (progressRef.current) clearInterval(progressRef.current);
    }, DURATION);
  }, [last, enabled]);

  function dismiss() {
    setVisible(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (progressRef.current) clearInterval(progressRef.current);
  }

  function toggleEnabled() {
    const next = !enabled;
    setEnabled(next);
    setBannerEnabled(next);
    if (!next) { setVisible(false); dismiss(); }
  }

  const meta = current?.event ? (EVENT_META[current.event] ?? DEFAULT_META) : DEFAULT_META;

  return (
    <>
      {/* Bell toggle — top-right corner */}
      <button
        type="button"
        onClick={toggleEnabled}
        title={enabled ? "Turn off notifications" : "Turn on notifications"}
        className="fixed right-16 top-3 z-[60] hidden size-7 items-center justify-center rounded-full bg-black/20 text-white/60 backdrop-blur-sm transition hover:bg-black/40 hover:text-white md:flex"
      >
        {enabled ? <Bell className="size-3" /> : <BellOff className="size-3" />}
      </button>

      {/* iOS-style pill banner */}
      <div
        aria-live="polite"
        aria-atomic="true"
        style={{ pointerEvents: visible ? "auto" : "none" }}
        className={[
          "fixed left-1/2 z-[9999] w-[min(calc(100vw-2rem),380px)] -translate-x-1/2",
          "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
          visible ? "top-4 translate-y-0 opacity-100" : "-top-2 -translate-y-full opacity-0",
        ].join(" ")}
      >
        <div
          className="relative overflow-hidden rounded-[22px] shadow-[0_8px_40px_rgba(0,0,0,0.45)]"
          style={{
            background: "rgba(28,28,30,0.82)",
            backdropFilter: "blur(40px) saturate(180%)",
            WebkitBackdropFilter: "blur(40px) saturate(180%)",
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          {/* Main content row */}
          <div className="flex items-center gap-3 px-4 py-3">
            {/* App icon area */}
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-[12px] text-white"
              style={{ backgroundColor: meta.color, boxShadow: `0 0 12px ${meta.color}55` }}
            >
              {meta.icon}
            </div>

            {/* Text */}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: meta.color }}>
                  {meta.label}
                </p>
                <p className="shrink-0 text-[10px] text-white/35">now</p>
              </div>
              {current?.title && (
                <p className="mt-0.5 truncate text-[13px] font-semibold leading-snug text-white">
                  {current.title}
                </p>
              )}
              {current?.body && (
                <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-white/55">
                  {current.body}
                </p>
              )}
            </div>

            {/* Dismiss X */}
            <button
              type="button"
              onClick={dismiss}
              className="ml-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/50 transition hover:bg-white/20 hover:text-white"
            >
              <span className="text-[11px] font-bold leading-none">✕</span>
            </button>
          </div>

          {/* Progress bar — bottom */}
          <div className="h-[2px] w-full bg-white/10">
            <div
              className="h-full transition-none"
              style={{ width: `${progress}%`, backgroundColor: meta.color, opacity: 0.7 }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
