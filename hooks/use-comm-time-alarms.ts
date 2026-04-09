"use client";

import * as React from "react";

export type CommAlarmEvent = {
  id: string;
  /** ISO time string */
  at: string;
  label: string;
  kind: "meeting" | "schedule" | "reminder";
};

type Phase = "m5" | "m3" | "m1" | "at";

const PHASE_LABEL: Record<Phase, string> = {
  m5: "5 minutes before",
  m3: "3 minutes before",
  m1: "1 minute before",
  at: "Time — now",
};

function triggerMs(phase: Phase, eventMs: number): number {
  switch (phase) {
    case "m5":
      return eventMs - 5 * 60 * 1000;
    case "m3":
      return eventMs - 3 * 60 * 1000;
    case "m1":
      return eventMs - 1 * 60 * 1000;
    case "at":
      return eventMs;
  }
}

function playCommBeep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.value = 0.07;
    o.frequency.value = 880;
    o.type = "sine";
    o.start();
    window.setTimeout(() => {
      try {
        o.stop();
        void ctx.close();
      } catch {
        /* ignore */
      }
    }, 200);
  } catch {
    /* ignore */
  }
}

export type CommAlarmBannerState = {
  id: string;
  label: string;
  phaseKey: Phase;
  phaseLabel: string;
};

export function useCommTimeAlarms(events: CommAlarmEvent[], enabled: boolean) {
  const prevTick = React.useRef(Date.now());
  const firedRef = React.useRef(new Set<string>());
  const mutedIdsRef = React.useRef(new Set<string>());
  const muteAllRef = React.useRef(false);
  const [banner, setBanner] = React.useState<CommAlarmBannerState | null>(null);

  React.useEffect(() => {
    const ids = new Set(events.map((e) => e.id));
    const next = new Set<string>();
    for (const k of firedRef.current) {
      const [id] = k.split("::");
      if (ids.has(id)) next.add(k);
    }
    firedRef.current = next;
  }, [events]);

  React.useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const now = Date.now();
      const prev = prevTick.current;
      prevTick.current = now;
      if (muteAllRef.current) return;

      const toFire: CommAlarmBannerState[] = [];
      const phases: Phase[] = ["m5", "m3", "m1", "at"];

      for (const ev of events) {
        if (mutedIdsRef.current.has(ev.id)) continue;
        const eventMs = new Date(ev.at).getTime();
        if (Number.isNaN(eventMs)) continue;
        if (eventMs + 90_000 < now) continue;

        for (const ph of phases) {
          const tr = triggerMs(ph, eventMs);
          const key = `${ev.id}::${ph}`;
          if (firedRef.current.has(key)) continue;
          if (prev < tr && now >= tr) {
            firedRef.current.add(key);
            toFire.push({
              id: ev.id,
              label: ev.label,
              phaseKey: ph,
              phaseLabel: PHASE_LABEL[ph],
            });
          }
        }
      }

      if (toFire.length === 0) return;

      const fireOne = (item: CommAlarmBannerState) => {
        playCommBeep();
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification(item.label, { body: item.phaseLabel });
          } catch {
            /* ignore */
          }
        }
        setBanner(item);
      };

      fireOne(toFire[0]!);
      toFire.slice(1).forEach((item, i) => {
        window.setTimeout(() => fireOne(item), 550 * (i + 1));
      });
    };

    const id = window.setInterval(tick, 2000);
    return () => window.clearInterval(id);
  }, [events, enabled]);

  const dismiss = React.useCallback(() => setBanner(null), []);

  const stopThisEvent = React.useCallback((eventId: string) => {
    mutedIdsRef.current.add(eventId);
    setBanner((b) => (b?.id === eventId ? null : b));
  }, []);

  const stopAllAlarms = React.useCallback(() => {
    muteAllRef.current = true;
    setBanner(null);
  }, []);

  const requestNotificationPermission = React.useCallback(async () => {
    if (typeof Notification === "undefined" || !Notification.requestPermission) return "denied" as NotificationPermission;
    return Notification.requestPermission();
  }, []);

  return {
    banner,
    dismiss,
    stopThisEvent,
    stopAllAlarms,
    requestNotificationPermission,
  };
}
