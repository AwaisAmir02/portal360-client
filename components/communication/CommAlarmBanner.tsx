"use client";

import * as React from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CommAlarmBannerState } from "@/hooks/use-comm-time-alarms";

type CommAlarmBannerProps = {
  banner: CommAlarmBannerState | null;
  onDismiss: () => void;
  onStopThis: (id: string) => void;
  onStopAll: () => void;
  onRequestNotifications: () => Promise<NotificationPermission>;
};

export function CommAlarmBanner({
  banner,
  onDismiss,
  onStopThis,
  onStopAll,
  onRequestNotifications,
}: CommAlarmBannerProps) {
  const [notifState, setNotifState] = React.useState<NotificationPermission | "unsupported">(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );

  React.useEffect(() => {
    if (typeof Notification === "undefined") return;
    setNotifState(Notification.permission);
  }, []);

  if (!banner) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[400] flex justify-center p-4"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto flex w-full max-w-lg flex-col gap-2 rounded-2xl border border-amber-500/40 bg-amber-50 p-4 shadow-2xl dark:border-amber-500/30 dark:bg-amber-950/90">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-100">
            <Bell className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-amber-950 dark:text-amber-50">{banner.label}</p>
            <p className="mt-0.5 text-xs text-amber-900/90 dark:text-amber-100/90">{banner.phaseLabel}</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-amber-900/70 hover:bg-amber-500/20 dark:text-amber-100/80"
            onClick={onDismiss}
            aria-label="Close banner"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-amber-500/25 pt-3 dark:border-amber-400/20">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-amber-600/40 bg-white/80 text-amber-950 hover:bg-amber-100 dark:bg-neutral-900/80 dark:text-amber-50"
            onClick={() => onStopThis(banner.id)}
          >
            Stop this event
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-amber-600/40 bg-white/80 text-amber-950 hover:bg-amber-100 dark:bg-neutral-900/80 dark:text-amber-50"
            onClick={onStopAll}
          >
            Stop all alarms
          </Button>
          {notifState === "default" ? (
            <Button
              type="button"
              size="sm"
              className="bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-600 dark:hover:bg-amber-500"
              onClick={() => void onRequestNotifications().then((p) => setNotifState(p))}
            >
              Enable browser alerts
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
