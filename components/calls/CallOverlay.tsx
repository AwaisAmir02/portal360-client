"use client";

import * as React from "react";
import { motion, useDragControls } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CallKind } from "@/contexts/call-ui-context";
import type { IncomingCallPayload, MediaPermissionGate } from "@/hooks/use-calls-session";
import { GripVertical, Maximize2, Minimize2, MonitorUp, Phone, PhoneOff, Shield, Video } from "lucide-react";

type CallOverlayProps = {
  incoming: IncomingCallPayload | null;
  phase: "idle" | "calling" | "in_call";
  /** Outgoing: name of the teammate being rung. */
  ringingPeerName?: string | null;
  activeCallKind: CallKind;
  error: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  /** Monotonic ms when WebRTC connected; drives call timer. */
  callConnectedAtMs: number | null;
  onBeginAnswer: () => void;
  onReject: () => void;
  onEndCall: () => void;
  mediaPermissionGate: MediaPermissionGate | null;
  onConfirmMediaPermission: () => void;
  onCancelMediaPermission: () => void;
  screenSharing: boolean;
  onToggleScreenShare: () => void;
};

function permissionCopy(kind: CallKind, intent: "call" | "answer") {
  const media = kind === "video" ? "camera and microphone" : "microphone";
  if (intent === "answer") {
    return {
      title: "Join this call",
      body: `Your browser will ask to use your ${media}. Allow access so others can hear you${kind === "video" ? " and see you" : ""}.`,
    };
  }
  return {
    title: "Start call",
    body: `Your browser will ask to use your ${media}. Portal 360 only uses this for the live call — nothing is recorded here.`,
  };
}

function formatCallDuration(connectedAtMs: number | null) {
  if (connectedAtMs == null) return null;
  const sec = Math.max(0, Math.floor((Date.now() - connectedAtMs) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function CallOverlay({
  incoming,
  phase,
  ringingPeerName,
  activeCallKind,
  error,
  localStream,
  remoteStream,
  callConnectedAtMs,
  onBeginAnswer,
  onReject,
  onEndCall,
  mediaPermissionGate,
  onConfirmMediaPermission,
  onCancelMediaPermission,
  screenSharing,
  onToggleScreenShare,
}: CallOverlayProps) {
  const localRef = React.useRef<HTMLVideoElement>(null);
  const remoteRef = React.useRef<HTMLVideoElement>(null);
  const activeWindowRef = React.useRef<HTMLDivElement>(null);
  const incomingDrag = useDragControls();
  const activeDrag = useDragControls();
  const [timerTick, setTimerTick] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  function toggleFullscreen() {
    const el = activeWindowRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => undefined);
    } else {
      void document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => undefined);
    }
  }

  React.useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const durationLabel = React.useMemo(
    () => formatCallDuration(callConnectedAtMs),
    [callConnectedAtMs, timerTick],
  );

  React.useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.srcObject = localStream;
    void el.play().catch(() => undefined);
  }, [localStream]);

  React.useEffect(() => {
    const el = remoteRef.current;
    if (!el) return;
    el.srcObject = remoteStream;
    void el.play().catch(() => undefined);
  }, [remoteStream]);

  React.useEffect(() => {
    if (phase !== "in_call" || callConnectedAtMs == null) return;
    const id = window.setInterval(() => setTimerTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase, callConnectedAtMs]);

  const showIncomingBar = Boolean(incoming) && phase !== "in_call" && !mediaPermissionGate;
  const showActive = phase === "in_call" || phase === "calling";
  const isVideoCall = activeCallKind === "video";

  if (!showIncomingBar && !showActive && !error && !mediaPermissionGate) return null;

  return (
    <>
      {mediaPermissionGate ? (
        <div
          className="pointer-events-auto fixed inset-0 z-[110] flex items-center justify-center bg-black/55 px-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="call-permission-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-neutral-900 to-neutral-950 p-6 text-white shadow-2xl">
            <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#6366F1]/20 text-[#6366F1] ring-2 ring-[#6366F1]/30">
              <Shield className="size-6" aria-hidden />
            </div>
            <h2 id="call-permission-title" className="text-lg font-semibold tracking-tight">
              {permissionCopy(mediaPermissionGate.kind, mediaPermissionGate.intent).title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              {permissionCopy(mediaPermissionGate.kind, mediaPermissionGate.intent).body}
            </p>
            <div className="mt-8 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl border-white/20 bg-white/5 text-white hover:bg-white/10"
                onClick={onCancelMediaPermission}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="rounded-xl bg-[#6366F1] px-6 text-white shadow-lg shadow-[#6366F1]/30 hover:bg-[#5558E3]"
                onClick={() => void onConfirmMediaPermission()}
              >
                Continue
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {showIncomingBar && incoming ? (
        <motion.div
          drag
          dragListener={false}
          dragControls={incomingDrag}
          dragMomentum={false}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="pointer-events-auto fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[100] w-[min(100%-1.5rem,26rem)] -translate-x-1/2 cursor-default"
        >
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border border-white/10 shadow-2xl",
              "bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#1e1b4b] text-white",
            )}
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.35),_transparent_60%)]" />
            <div className="relative flex items-center gap-3 px-3 py-3.5">
              <button
                type="button"
                className="cursor-grab touch-none rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white active:cursor-grabbing"
                aria-label="Move call banner"
                onPointerDown={(e) => incomingDrag.start(e)}
              >
                <GripVertical className="size-5" />
              </button>
              <div className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-2 ring-emerald-400/40 ring-offset-2 ring-offset-transparent">
                <span className="absolute inset-0 animate-ping rounded-2xl bg-emerald-400/20" />
                {incoming.kind === "video" ? (
                  <Video className="relative size-6 text-white" />
                ) : (
                  <Phone className="relative size-6 text-white" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-white/60">Incoming call</p>
                <p className="truncate text-base font-semibold">{incoming.fromName}</p>
                <p className="text-xs text-white/65">{incoming.kind === "video" ? "Video" : "Voice"} · Workspace</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-white/25 bg-white/10 text-white hover:bg-white/20"
                  onClick={onReject}
                >
                  Decline
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl bg-emerald-500 px-4 font-semibold text-white shadow-lg shadow-emerald-900/40 hover:bg-emerald-600"
                  onClick={onBeginAnswer}
                >
                  Accept
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}

      {showActive ? (
        <motion.div
          drag={!isFullscreen}
          dragListener={false}
          dragControls={activeDrag}
          dragMomentum={false}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            "pointer-events-auto z-[99]",
            isFullscreen
              ? "fixed inset-0"
              : "fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 w-[min(100%-1rem,56rem)] -translate-x-1/2",
          )}
        >
          <div
            ref={activeWindowRef}
            className={cn(
              "overflow-hidden border border-white/10 shadow-2xl",
              "bg-gradient-to-b from-neutral-900 to-neutral-950 text-white",
              isFullscreen ? "flex h-full flex-col rounded-none" : "rounded-2xl",
            )}
          >
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
              <button
                type="button"
                className="cursor-grab touch-none rounded-lg p-1 text-white/45 hover:bg-white/10 hover:text-white active:cursor-grabbing"
                aria-label="Move call window"
                onPointerDown={(e) => activeDrag.start(e)}
              >
                <GripVertical className="size-4" />
              </button>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {phase === "calling" ? (
                  <>
                    <span className="relative flex size-2 shrink-0">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#6366F1]/70" />
                      <span className="relative inline-flex size-2 rounded-full bg-[#6366F1]" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        Ringing{ringingPeerName ? ` ${ringingPeerName}` : ""}…
                      </p>
                      <p className="text-[10px] text-white/50">
                        {ringingPeerName
                          ? "Waiting for them to answer (shown in their call log)"
                          : "Waiting for someone to answer"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                      <Video className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">Connected</p>
                      {durationLabel ? (
                        <p className="font-mono text-xs tabular-nums text-emerald-400/90">{durationLabel}</p>
                      ) : (
                        <p className="text-[10px] text-white/45">Live</p>
                      )}
                    </div>
                  </>
                )}
              </div>
              {phase === "in_call" && isVideoCall ? (
                <Button
                  type="button"
                  size="sm"
                  variant={screenSharing ? "secondary" : "outline"}
                  className="shrink-0 gap-1 rounded-xl border-white/20 bg-white/5 text-xs text-white hover:bg-white/15"
                  onClick={() => void onToggleScreenShare()}
                >
                  <MonitorUp className="size-3.5" />
                  {screenSharing ? "Stop" : "Share"}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0 rounded-xl border-white/20 bg-white/5 p-2 text-white hover:bg-white/15"
                onClick={toggleFullscreen}
                title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
              </Button>
              <Button
                type="button"
                size="sm"
                className="shrink-0 gap-1.5 rounded-xl bg-red-600 px-3 text-white hover:bg-red-700"
                onClick={onEndCall}
              >
                <PhoneOff className="size-4" />
                End
              </Button>
            </div>

            <div className={cn("relative grid gap-px bg-black/50 p-px sm:grid-cols-2", isFullscreen && "flex-1")}>
              <div className={cn("relative bg-black", isFullscreen ? "h-full" : "aspect-video")}>
                <video
                  ref={remoteRef}
                  className="size-full object-cover"
                  playsInline
                  autoPlay
                  muted={false}
                />
                {!remoteStream ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs text-white/55">
                    <span className="size-2 animate-pulse rounded-full bg-white/40" />
                    Waiting for video…
                  </div>
                ) : null}
                <span className="absolute bottom-2 left-2 rounded-lg bg-black/55 px-2 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm">
                  Remote
                </span>
              </div>
              <div className={cn("relative bg-neutral-950", isFullscreen ? "h-full" : "aspect-video")}>
                <video
                  ref={localRef}
                  className="size-full scale-x-[-1] object-cover"
                  playsInline
                  autoPlay
                  muted
                />
                {!localStream ? (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-white/50">
                    Camera off
                  </div>
                ) : null}
                <span className="absolute bottom-2 left-2 rounded-lg bg-black/55 px-2 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm">
                  You
                </span>
              </div>
            </div>

            {error ? (
              <p className="border-t border-white/10 px-4 py-2 text-center text-xs text-red-300">{error}</p>
            ) : null}
          </div>
        </motion.div>
      ) : null}

      {error && !showActive && !showIncomingBar && !mediaPermissionGate ? (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 z-[100] max-w-md -translate-x-1/2 rounded-xl border border-red-500/30 bg-red-950/90 px-4 py-2 text-center text-xs text-red-100 shadow-lg">
          {error}
        </div>
      ) : null}
    </>
  );
}
