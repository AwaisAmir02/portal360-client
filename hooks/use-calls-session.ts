"use client";

import * as React from "react";
import SimplePeer from "simple-peer";
import { io, type Socket } from "socket.io-client";
import { getSocketBaseUrl } from "@/lib/socket-base-url";
import type { CallKind, CallPeer } from "@/contexts/call-ui-context";
import { appendCallLog } from "@/lib/call-log-api";

/** Public STUN only — if calls still fail across networks, add a TURN server (env / Coturn). */

function startRingtone(): () => void {
  let stopped = false;
  let ctx: AudioContext | null = null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return () => undefined;
  ctx = new Ctx();

  const playBurst = (delay: number) => {
    if (stopped || !ctx) return;
    const freqs = [880, 1108, 880, 1108];
    freqs.forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx!.destination);
      const t = ctx!.currentTime + delay + i * 0.15;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  };

  const BURST_INTERVAL = 2500;
  playBurst(0);
  const timer = window.setInterval(() => {
    if (stopped) { window.clearInterval(timer); return; }
    playBurst(0);
  }, BURST_INTERVAL);

  return () => {
    stopped = true;
    window.clearInterval(timer);
    void ctx?.close().catch(() => undefined);
    ctx = null;
  };
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

type PeerSignalArg = Parameters<SimplePeer.Instance["signal"]>[0];

export type IncomingCallPayload = {
  roomId: string;
  kind: CallKind;
  entityId?: string;
  fromUserId: string;
  fromName: string;
};

export type MediaPermissionGate = {
  kind: CallKind;
  intent: "call" | "answer";
};

type UseCallsSessionOptions = {
  displayName: string;
  currentUserId?: string;
};

type CallLogCtx = {
  roomId: string;
  kind: CallKind;
  direction: "outgoing" | "incoming";
  entityId?: string;
  peerName: string;
  peerUserId?: string;
  sessionStartedAt: string;
  connectedAtMs: number | null;
  outcomeOverride?: "completed" | "missed" | "cancelled" | "failed";
};

const RING_TIMEOUT_MS = 45_000;

export function useCallsSession({ displayName, currentUserId }: UseCallsSessionOptions) {
  const [incoming, setIncoming] = React.useState<IncomingCallPayload | null>(null);
  const [phase, setPhase] = React.useState<"idle" | "calling" | "in_call">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [localStream, setLocalStream] = React.useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = React.useState<MediaStream | null>(null);
  const [mediaPermissionGate, setMediaPermissionGate] = React.useState<MediaPermissionGate | null>(null);
  const [screenSharing, setScreenSharing] = React.useState(false);
  /** UI: video vs audio (screen share only for video). */
  const [activeCallKind, setActiveCallKind] = React.useState<CallKind>("video");
  /** Wall time when WebRTC connected (for UI timer). */
  const [callConnectedAtMs, setCallConnectedAtMs] = React.useState<number | null>(null);

  const socketRef = React.useRef<Socket | null>(null);
  const peerRef = React.useRef<import("simple-peer").Instance | null>(null);
  const roomRef = React.useRef<string | null>(null);
  const pendingSignals = React.useRef<unknown[]>([]);
  const kindRef = React.useRef<CallKind>("video");
  const cameraVideoTrackRef = React.useRef<MediaStreamTrack | null>(null);
  const screenVideoTrackRef = React.useRef<MediaStreamTrack | null>(null);
  const callLogCtxRef = React.useRef<CallLogCtx | null>(null);
  /** Callee (outgoing) or caller (incoming) — used for targeted `end` / `signal`. */
  const remotePeerUserIdRef = React.useRef<string | null>(null);
  const targetPeerRef = React.useRef<CallPeer | null>(null);
  const ringTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const ringtoneStopRef = React.useRef<(() => void) | null>(null);
  const phaseRef = React.useRef<"idle" | "calling" | "in_call">("idle");
  const [outgoingPeerLabel, setOutgoingPeerLabel] = React.useState<string | null>(null);
  const pendingEntityIdRef = React.useRef<string | null>(null);

  const localStreamRef = React.useRef<MediaStream | null>(null);
  React.useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  const currentUserIdRef = React.useRef<string | undefined>(currentUserId);
  React.useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  const emitCallPresence = React.useCallback((active: boolean) => {
    const socket = socketRef.current;
    const roomId = roomRef.current;
    if (!socket?.connected || !roomId) return;
    socket.emit("call:presence", { roomId, active });
  }, []);

  const clearRingTimer = React.useCallback(() => {
    if (ringTimerRef.current) {
      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
  }, []);

  const cleanupMedia = React.useCallback(() => {
    emitCallPresence(false);
    clearRingTimer();
    ringtoneStopRef.current?.();
    ringtoneStopRef.current = null;
    try {
      peerRef.current?.destroy();
    } catch {
      /* ignore */
    }
    peerRef.current = null;
    screenVideoTrackRef.current?.stop();
    screenVideoTrackRef.current = null;
    cameraVideoTrackRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setScreenSharing(false);
    setActiveCallKind("video");
    roomRef.current = null;
    pendingSignals.current = [];
    setPhase("idle");
    phaseRef.current = "idle";
    setIncoming(null);
    setError(null);
    callLogCtxRef.current = null;
    remotePeerUserIdRef.current = null;
    targetPeerRef.current = null;
    pendingEntityIdRef.current = null;
    setOutgoingPeerLabel(null);
    setCallConnectedAtMs(null);
  }, [clearRingTimer, emitCallPresence]);

  React.useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const markCallConnected = React.useCallback(() => {
    clearRingTimer();
    const c = callLogCtxRef.current;
    if (c && c.connectedAtMs == null) {
      const t = Date.now();
      c.connectedAtMs = t;
      setCallConnectedAtMs(t);
      emitCallPresence(true);
    }
  }, [clearRingTimer, emitCallPresence]);

  const flushCallLog = React.useCallback(() => {
    const ctx = callLogCtxRef.current;
    if (!ctx) return;
    const endedAt = new Date().toISOString();
    let outcome: "completed" | "missed" | "cancelled" | "failed";
    let durationSec: number | undefined;
    if (ctx.outcomeOverride) {
      outcome = ctx.outcomeOverride;
    } else if (ctx.connectedAtMs != null) {
      outcome = "completed";
      durationSec = Math.max(0, Math.floor((Date.now() - ctx.connectedAtMs) / 1000));
    } else if (ctx.direction === "incoming") {
      outcome = "missed";
    } else {
      outcome = "cancelled";
    }
    void appendCallLog({
      roomId: ctx.roomId,
      kind: ctx.kind,
      direction: ctx.direction,
      outcome,
      peerName: ctx.peerName,
      peerUserId: ctx.peerUserId,
      ...(ctx.entityId ? { entityId: ctx.entityId } : {}),
      startedAt: ctx.sessionStartedAt,
      endedAt,
      ...(outcome === "completed" && durationSec != null ? { durationSec } : {}),
    });
    callLogCtxRef.current = null;
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const token = window.localStorage.getItem("portal360-access-token");
    if (!token) return;

    const socket = io(`${getSocketBaseUrl()}/calls`, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 10,
      path: "/socket.io",
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on("incoming_call", (p: IncomingCallPayload) => {
      const uid = currentUserIdRef.current;
      if (p?.fromUserId && uid && p.fromUserId === uid) return;
      /** Must match `call_signal` before user accepts — otherwise offer/ICE are dropped. */
      roomRef.current = p.roomId;
      pendingSignals.current = [];
      remotePeerUserIdRef.current = p.fromUserId || null;
      callLogCtxRef.current = {
        roomId: p.roomId,
        kind: p.kind,
        direction: "incoming",
        entityId: p.entityId,
        peerName: p.fromName?.trim() || "Team member",
        peerUserId: p.fromUserId,
        sessionStartedAt: new Date().toISOString(),
        connectedAtMs: null,
      };
      setIncoming(p);
      if (typeof window !== "undefined") {
        ringtoneStopRef.current?.();
        ringtoneStopRef.current = startRingtone();
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Incoming call", {
              body: `${p.fromName} — ${p.kind === "video" ? "Video" : "Audio"}`,
              tag: `call-${p.roomId}`,
            });
          } catch {
            /* ignore */
          }
        }
      }
    });

    socket.on("call_signal", (payload: { roomId?: string; fromUserId?: string; data?: unknown }) => {
      if (!payload?.roomId || payload.roomId !== roomRef.current) return;
      const uid = currentUserIdRef.current;
      if (uid && payload.fromUserId === uid) return;
      const data = payload.data;
      if (!data) return;
      if (peerRef.current) {
        try {
          peerRef.current.signal(data as PeerSignalArg);
        } catch {
          /* ignore */
        }
      } else {
        pendingSignals.current.push(data);
      }
    });

    socket.on("call_ended", (payload: { roomId?: string }) => {
      if (payload?.roomId && payload.roomId === roomRef.current) {
        flushCallLog();
        cleanupMedia();
      }
    });

    // When socket disconnects mid-call, clean up stale state
    socket.on("disconnect", () => {
      if (phaseRef.current !== "idle") {
        flushCallLog();
        cleanupMedia();
      }
      ringtoneStopRef.current?.();
      ringtoneStopRef.current = null;
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      try {
        peerRef.current?.destroy();
      } catch {
        /* ignore */
      }
      peerRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, [currentUserId, cleanupMedia, flushCallLog]);

  const flushPending = React.useCallback(() => {
    const p = peerRef.current;
    if (!p) return;
    for (const d of pendingSignals.current) {
      try {
        p.signal(d as PeerSignalArg);
      } catch {
        /* ignore */
      }
    }
    pendingSignals.current = [];
  }, []);

  const buildConstraints = (kind: CallKind): MediaStreamConstraints =>
    kind === "audio"
      ? { audio: true, video: false }
      : { audio: true, video: { facingMode: "user" } };

  const attachPeerOutgoing = React.useCallback(
    (roomId: string, stream: MediaStream, socket: Socket, calleeUserId: string) => {
      remotePeerUserIdRef.current = calleeUserId;
      /** Notify peer first so their `roomRef` is set before offer/ICE arrive. */
      socket.emit("invite", {
        roomId,
        kind: kindRef.current,
        entityId: pendingEntityIdRef.current ?? undefined,
        fromName: displayName?.trim() || "Teammate",
        targetUserId: calleeUserId,
      });
      setPhase("calling");
      phaseRef.current = "calling";

      const peer = new SimplePeer({
        initiator: true,
        trickle: true,
        stream,
        config: ICE_SERVERS,
      });
      peer.on("signal", (data: unknown) => {
        socket.emit("signal", { roomId, data, toUserId: calleeUserId });
      });
      peer.on("stream", (s: MediaStream) => {
        setRemoteStream(s);
        setPhase("in_call");
        markCallConnected();
      });
      peer.on("error", (err: Error) => setError(err?.message ?? "Call error"));
      peerRef.current = peer;
      flushPending();

      clearRingTimer();
      ringTimerRef.current = setTimeout(() => {
        if (phaseRef.current !== "calling" || roomRef.current !== roomId) return;
        const ctx = callLogCtxRef.current;
        if (ctx) ctx.outcomeOverride = "failed";
        const to = remotePeerUserIdRef.current;
        if (socket.connected && to) {
          socket.emit("end", { roomId, toUserId: to });
        }
        flushCallLog();
        cleanupMedia();
      }, RING_TIMEOUT_MS);
    },
    [clearRingTimer, cleanupMedia, displayName, flushCallLog, flushPending, markCallConnected],
  );

  const attachPeerAnswer = React.useCallback(
    (roomId: string, stream: MediaStream, socket: Socket, inv: IncomingCallPayload) => {
      const peer = new SimplePeer({
        initiator: false,
        trickle: true,
        stream,
        config: ICE_SERVERS,
      });
      peer.on("signal", (data: unknown) => {
        socket.emit("signal", { roomId, data, toUserId: inv.fromUserId });
      });
      peer.on("stream", (s: MediaStream) => {
        clearRingTimer();
        setRemoteStream(s);
        setPhase("in_call");
        phaseRef.current = "in_call";
        markCallConnected();
      });
      peer.on("error", (err: Error) => setError(err?.message ?? "Call error"));
      peerRef.current = peer;
      setIncoming(null);
      // Show "calling" (connecting) UI while WebRTC negotiates
      setPhase("calling");
      phaseRef.current = "calling";
      flushPending();
      // 30s connection timeout on callee side
      clearRingTimer();
      ringTimerRef.current = setTimeout(() => {
        if (phaseRef.current !== "calling" || roomRef.current !== roomId) return;
        setError("Could not connect — check network or try again.");
        if (socket.connected) socket.emit("end", { roomId, toUserId: inv.fromUserId });
        flushCallLog();
        cleanupMedia();
      }, 30_000);
    },
    [flushPending, markCallConnected],
  );

  const executeOutgoingAfterMedia = React.useCallback(
    async (kind: CallKind) => {
      setError(null);
      const socket = socketRef.current;
      if (!socket?.connected) {
        setError("Calls not connected. Check network and sign-in.");
        return;
      }
      const peer = targetPeerRef.current;
      if (!peer?.userId?.trim()) {
        setError("Select a teammate to call.");
        return;
      }
      const roomId = crypto.randomUUID();
      roomRef.current = roomId;
      kindRef.current = kind;
      setActiveCallKind(kind);
      setOutgoingPeerLabel(peer.displayName.trim() || peer.userId);
      callLogCtxRef.current = {
        roomId,
        kind,
        direction: "outgoing",
        entityId: pendingEntityIdRef.current ?? undefined,
        peerName: peer.displayName.trim() || "Teammate",
        peerUserId: peer.userId,
        sessionStartedAt: new Date().toISOString(),
        connectedAtMs: null,
      };
      remotePeerUserIdRef.current = peer.userId;
      try {
        const stream = await navigator.mediaDevices.getUserMedia(buildConstraints(kind));
        cameraVideoTrackRef.current = stream.getVideoTracks()[0] ?? null;
        setLocalStream(stream);

        attachPeerOutgoing(roomId, stream, socket, peer.userId);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not access camera or microphone");
        cleanupMedia();
      }
    },
    [attachPeerOutgoing, cleanupMedia],
  );

  const executeAnswerAfterMedia = React.useCallback(
    async (inv: IncomingCallPayload) => {
      setError(null);
      const socket = socketRef.current;
      if (!socket?.connected) return;

      const roomId = inv.roomId;
      const kind = inv.kind;
      roomRef.current = roomId;
      kindRef.current = kind;
      setActiveCallKind(kind);

      try {
        const stream = await navigator.mediaDevices.getUserMedia(buildConstraints(kind));
        cameraVideoTrackRef.current = stream.getVideoTracks()[0] ?? null;
        setLocalStream(stream);

        attachPeerAnswer(roomId, stream, socket, inv);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not answer");
        cleanupMedia();
      }
    },
    [attachPeerAnswer, cleanupMedia],
  );

  const startCall = React.useCallback(
    (
      kind: CallKind,
      peer: CallPeer,
      options?: { entityId?: string | null },
    ) => {
      setError(null);
      if (!peer?.userId?.trim()) {
        setError("Select a teammate to call.");
        return;
      }
      pendingEntityIdRef.current = options?.entityId?.trim() || null;
      targetPeerRef.current = peer;
      const socket = socketRef.current;
      if (!socket?.connected) {
        setError("Calls not connected. Check network and sign-in.");
        return;
      }
      setMediaPermissionGate({ kind, intent: "call" });
    },
    [],
  );

  const confirmMediaPermission = React.useCallback(async () => {
    if (!mediaPermissionGate) return;
    const gate = mediaPermissionGate;
    const snapshotIncoming = incoming;
    setMediaPermissionGate(null);

    if (gate.intent === "call") {
      await executeOutgoingAfterMedia(gate.kind);
    } else if (gate.intent === "answer" && snapshotIncoming) {
      await executeAnswerAfterMedia(snapshotIncoming);
    }
  }, [mediaPermissionGate, incoming, executeOutgoingAfterMedia, executeAnswerAfterMedia]);

  const cancelMediaPermission = React.useCallback(() => {
    setMediaPermissionGate(null);
  }, []);

  const beginAnswerCall = React.useCallback(() => {
    if (!incoming) return;
    setError(null);
    setMediaPermissionGate({ kind: incoming.kind, intent: "answer" });
  }, [incoming]);

  const reject = React.useCallback(() => {
    const inv = incoming;
    const socket = socketRef.current;
    if (inv && socket?.connected) {
      socket.emit("end", { roomId: inv.roomId, toUserId: inv.fromUserId });
    }
    flushCallLog();
    cleanupMedia();
  }, [cleanupMedia, flushCallLog, incoming]);

  const toggleScreenShare = React.useCallback(async () => {
    const peer = peerRef.current;
    const stream = localStreamRef.current;
    if (!peer || !stream || kindRef.current !== "video") return;

    if (screenSharing) {
      const screenT = screenVideoTrackRef.current;
      const camT = cameraVideoTrackRef.current;
      if (screenT && camT) {
        try {
          peer.replaceTrack(screenT, camT, stream);
        } catch {
          /* ignore */
        }
        screenT.stop();
        screenVideoTrackRef.current = null;
        setLocalStream(new MediaStream([...stream.getAudioTracks(), camT]));
        setScreenSharing(false);
      }
      return;
    }

    const oldVideo = stream.getVideoTracks()[0];
    if (!oldVideo) return;

    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const v = display.getVideoTracks()[0];
      if (!v) return;
      peer.replaceTrack(oldVideo, v, stream);
      screenVideoTrackRef.current = v;
      v.onended = () => {
        void (async () => {
          if (!peerRef.current || !localStreamRef.current || !screenVideoTrackRef.current) return;
          const cur = localStreamRef.current;
          const st = screenVideoTrackRef.current;
          const camT = cameraVideoTrackRef.current;
          if (camT && st) {
            try {
              peerRef.current.replaceTrack(st, camT, cur);
            } catch {
              /* ignore */
            }
            st.stop();
            screenVideoTrackRef.current = null;
            setLocalStream(new MediaStream([...cur.getAudioTracks(), camT]));
            setScreenSharing(false);
          }
        })();
      };
      setLocalStream(new MediaStream([...stream.getAudioTracks(), v]));
      setScreenSharing(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Screen share failed");
    }
  }, [screenSharing]);

  const endCall = React.useCallback(() => {
    const socket = socketRef.current;
    const room = roomRef.current;
    const toUserId = remotePeerUserIdRef.current;
    if (socket?.connected && room) {
      socket.emit("end", { roomId: room, ...(toUserId ? { toUserId } : {}) });
    }
    flushCallLog();
    cleanupMedia();
  }, [cleanupMedia, flushCallLog]);

  return {
    incoming,
    phase,
    error,
    localStream,
    remoteStream,
    /** Label for outgoing ring UI (WhatsApp-style). */
    outgoingPeerLabel,
    startCall,
    /** Incoming banner: user chose to answer — browser permission sheet follows. */
    beginAnswerCall,
    reject,
    endCall,
    mediaPermissionGate,
    confirmMediaPermission,
    cancelMediaPermission,
    screenSharing,
    toggleScreenShare,
    activeCallKind,
    callConnectedAtMs,
  };
}
