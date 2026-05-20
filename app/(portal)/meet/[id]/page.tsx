"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { format, isValid } from "date-fns";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  Copy,
  Loader2,
  LogOut,
  Mail,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Users,
  Video,
} from "lucide-react";
import { addToast } from "@heroui/react";
import { io, Socket } from "socket.io-client";
import SimplePeer from "simple-peer";
import { fetchTimelineItem } from "@/lib/crm/api";
import { getSocketBaseUrl } from "@/lib/socket-base-url";
import { usePortalSession } from "@/hooks/use-portal-session";
import type { CrmTimelineItem } from "@/lib/crm/types";

const PLATFORM_COLORS: Record<string, string> = {
  PORTAL360: "#6366F1",
  GOOGLE_MEET: "#1DA462",
  TEAMS: "#6264A7",
  ZOOM: "#2D8CFF",
  EXTERNAL: "#64748B",
};
const PLATFORM_LABELS: Record<string, string> = {
  PORTAL360: "Portal 360",
  GOOGLE_MEET: "Google Meet",
  TEAMS: "Microsoft Teams",
  ZOOM: "Zoom",
  EXTERNAL: "External",
};

function parseMeta(item: CrmTimelineItem) {
  const meta =
    item.metadata != null && typeof item.metadata === "object" && !Array.isArray(item.metadata)
      ? (item.metadata as Record<string, unknown>)
      : {};
  return {
    platform: typeof meta.platform === "string" ? meta.platform : "PORTAL360",
    externalLink: typeof meta.externalLink === "string" ? meta.externalLink : null,
    durationMinutes: typeof meta.durationMinutes === "number" ? meta.durationMinutes : 60,
  };
}

function fmtTime(iso: string | null | undefined) {
  if (!iso) return "Time not set";
  const d = new Date(iso);
  return isValid(d) ? format(d, "EEEE, MMMM d, yyyy 'at' h:mm a") : "Invalid date";
}

type PeerState = { displayName: string; stream: MediaStream | null };
type Phase = "loading" | "lobby" | "room" | "ended";

// ── Video tile ────────────────────────────────────────────────────────────────
function VideoTile({
  stream,
  label,
  muted = false,
  isScreen = false,
}: {
  stream: MediaStream | null;
  label: string;
  muted?: boolean;
  isScreen?: boolean;
}) {
  const ref = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-zinc-800">
      {stream ? (
        <video
          ref={ref}
          autoPlay
          playsInline
          muted={muted}
          className={`h-full w-full ${isScreen ? "object-contain" : "object-cover"}`}
        />
      ) : (
        <div className="flex flex-col items-center gap-2">
          <div className="flex size-16 items-center justify-center rounded-full bg-zinc-700 text-2xl font-bold text-white">
            {label.slice(0, 1).toUpperCase()}
          </div>
          <span className="text-xs text-zinc-400">{label}</span>
        </div>
      )}
      <span className="absolute bottom-2 left-3 rounded-md bg-black/60 px-2 py-0.5 text-xs text-white backdrop-blur-sm">
        {label}
        {isScreen && " (screen)"}
      </span>
    </div>
  );
}

// ── Lobby camera preview ───────────────────────────────────────────────────────
function LocalPreview({ camOn }: { camOn: boolean }) {
  const ref = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  React.useEffect(() => {
    if (!camOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (ref.current) ref.current.srcObject = null;
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: false })
      .then((s) => {
        streamRef.current = s;
        if (ref.current) ref.current.srcObject = s;
      })
      .catch(() => {/* permission denied */});
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [camOn]);

  return (
    <div className="relative mx-auto aspect-video w-full overflow-hidden rounded-2xl bg-zinc-900">
      {camOn ? (
        <video ref={ref} autoPlay muted playsInline className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <CameraOff className="size-12 text-zinc-600" />
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MeetPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params?.id === "string" ? params.id : "";

  const { data: sessionData } = usePortalSession();
  const myUserId = React.useMemo(() => {
    const u = sessionData?.userRes?.data as Record<string, unknown> | undefined;
    return typeof u?.id === "string" ? u.id : "me";
  }, [sessionData]);
  const myDisplayName = React.useMemo(() => {
    const u = sessionData?.userRes?.data as Record<string, unknown> | undefined;
    return (typeof u?.fullName === "string" && u.fullName.trim()) ||
      (typeof u?.email === "string" ? u.email.split("@")[0] : "") ||
      "Me";
  }, [sessionData]);

  const { data: item, isLoading, isError } = useQuery({
    queryKey: ["crm-activity", id],
    queryFn: () => fetchTimelineItem(id),
    enabled: !!id,
    retry: 1,
  });

  const [phase, setPhase] = React.useState<Phase>("loading");
  const [micOn, setMicOn] = React.useState(true);
  const [camOn, setCamOn] = React.useState(true);
  const [isSharing, setIsSharing] = React.useState(false);
  const [localStream, setLocalStream] = React.useState<MediaStream | null>(null);
  const [peerStates, setPeerStates] = React.useState<Map<string, PeerState>>(new Map());
  const [copied, setCopied] = React.useState(false);
  const [inviteCopied, setInviteCopied] = React.useState(false);

  // Refs that are always up-to-date (no stale closure issues)
  const socketRef = React.useRef<Socket | null>(null);
  const localStreamRef = React.useRef<MediaStream | null>(null);
  // Map<userId, SimplePeer.Instance> — updated synchronously for signal routing
  const peerMapRef = React.useRef<Map<string, SimplePeer.Instance>>(new Map());
  const myUserIdRef = React.useRef(myUserId);
  React.useEffect(() => { myUserIdRef.current = myUserId; }, [myUserId]);

  const meetingLink =
    typeof window !== "undefined" ? `${window.location.origin}/meet/${id}` : "";

  React.useEffect(() => {
    if (item) setPhase("lobby");
  }, [item]);

  // ── Peer helpers ─────────────────────────────────────────────────────────
  function upsertPeerState(userId: string, update: Partial<PeerState>) {
    setPeerStates((prev) => {
      const next = new Map(prev);
      const existing = next.get(userId) ?? { displayName: "Teammate", stream: null };
      next.set(userId, { ...existing, ...update });
      return next;
    });
  }

  function removePeerState(userId: string) {
    setPeerStates((prev) => {
      const next = new Map(prev);
      next.delete(userId);
      return next;
    });
  }

  function getOrCreatePeer(
    userId: string,
    displayName: string,
    initiator: boolean,
    stream: MediaStream,
    socket: Socket,
  ): SimplePeer.Instance {
    const existing = peerMapRef.current.get(userId);
    if (existing && !existing.destroyed) return existing;

    const peer = new SimplePeer({ initiator, stream, trickle: true });
    peerMapRef.current.set(userId, peer);
    upsertPeerState(userId, { displayName });

    peer.on("signal", (data) => {
      socket.emit("meeting:signal", { meetingId: id, toUserId: userId, data });
    });

    peer.on("stream", (remoteStream) => {
      upsertPeerState(userId, { stream: remoteStream });
    });

    peer.on("error", () => {
      peerMapRef.current.delete(userId);
      removePeerState(userId);
    });

    peer.on("close", () => {
      peerMapRef.current.delete(userId);
      removePeerState(userId);
    });

    return peer;
  }

  // ── Join room ────────────────────────────────────────────────────────────
  async function joinRoom() {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: camOn, audio: micOn });
    } catch {
      addToast({ title: "Camera/mic access denied", color: "danger" });
      return;
    }
    localStreamRef.current = stream;
    setLocalStream(stream);

    const token = window.localStorage.getItem("portal360-access-token") ?? undefined;
    const socket = io(`${getSocketBaseUrl()}/calls`, {
      auth: { token },
      transports: ["websocket"],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on("connect", async () => {
      const res = await socket.emitWithAck("meeting:join", {
        meetingId: id,
        displayName: myDisplayName,
      }) as { ok: boolean; peers?: { userId: string }[] };

      if (res?.ok && res.peers) {
        for (const p of res.peers) {
          if (p.userId && p.userId !== myUserIdRef.current) {
            getOrCreatePeer(p.userId, "Teammate", true, stream, socket);
          }
        }
      }
      setPhase("room");
    });

    socket.on(
      "meeting:peer_joined",
      (data: { userId: string; displayName: string; meetingId: string }) => {
        if (data.meetingId !== id || data.userId === myUserIdRef.current) return;
        getOrCreatePeer(data.userId, data.displayName || "Teammate", false, stream, socket);
      },
    );

    socket.on(
      "meeting:signal",
      (data: { fromUserId: string; meetingId: string; data: unknown }) => {
        if (data.meetingId !== id || data.fromUserId === myUserIdRef.current) return;
        // Lazy create peer if signal arrives before peer_joined (race condition fix)
        const peer = peerMapRef.current.get(data.fromUserId)
          ?? getOrCreatePeer(data.fromUserId, "Teammate", false, stream, socket);
        try {
          peer.signal(data.data as Parameters<SimplePeer.Instance["signal"]>[0]);
        } catch {
          // stale peer — recreate
          peerMapRef.current.delete(data.fromUserId);
          const fresh = getOrCreatePeer(data.fromUserId, "Teammate", false, stream, socket);
          try { fresh.signal(data.data as Parameters<SimplePeer.Instance["signal"]>[0]); } catch { /* ignore */ }
        }
      },
    );

    socket.on("meeting:peer_left", (data: { userId: string }) => {
      const peer = peerMapRef.current.get(data.userId);
      peer?.destroy();
      peerMapRef.current.delete(data.userId);
      removePeerState(data.userId);
    });
  }

  // ── Leave room ───────────────────────────────────────────────────────────
  function leaveRoom() {
    socketRef.current?.emit("meeting:leave", { meetingId: id });
    socketRef.current?.disconnect();
    socketRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    peerMapRef.current.forEach((p) => p.destroy());
    peerMapRef.current.clear();
    setPeerStates(new Map());
    setIsSharing(false);
    setPhase("ended");
  }

  // ── Mic / Cam ────────────────────────────────────────────────────────────
  function toggleMic() {
    localStreamRef.current?.getAudioTracks().forEach((t) => { t.enabled = !micOn; });
    setMicOn((v) => !v);
  }

  function toggleCam() {
    localStreamRef.current?.getVideoTracks().forEach((t) => { t.enabled = !camOn; });
    setCamOn((v) => !v);
  }

  // ── Screen share ─────────────────────────────────────────────────────────
  async function startScreenShare() {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const videoTrack = displayStream.getVideoTracks()[0];
      if (!videoTrack) return;

      // Replace video track in all peer connections
      peerMapRef.current.forEach((peer) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pc = (peer as any)._pc as RTCPeerConnection | undefined;
        pc?.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(videoTrack).catch(() => {});
      });

      // Update local display
      if (localStreamRef.current) {
        const oldVideo = localStreamRef.current.getVideoTracks()[0];
        if (oldVideo) localStreamRef.current.removeTrack(oldVideo);
        localStreamRef.current.addTrack(videoTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      }

      setIsSharing(true);
      videoTrack.onended = () => stopScreenShare();
    } catch {
      addToast({ title: "Screen sharing cancelled", color: "default" });
    }
  }

  async function stopScreenShare() {
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const videoTrack = camStream.getVideoTracks()[0];
      if (!videoTrack) return;

      peerMapRef.current.forEach((peer) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const pc = (peer as any)._pc as RTCPeerConnection | undefined;
        pc?.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(videoTrack).catch(() => {});
      });

      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => { t.stop(); localStreamRef.current!.removeTrack(t); });
        localStreamRef.current.addTrack(videoTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      }
      setIsSharing(false);
    } catch {
      setIsSharing(false);
    }
  }

  // ── Copy helpers ─────────────────────────────────────────────────────────
  function copyLink() {
    void navigator.clipboard.writeText(meetingLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function copyInvite() {
    if (!item) return;
    const text = [
      `You're invited to: ${item.title}`,
      `When: ${fmtTime(item.meetingDate ?? item.happenedAt)}`,
      `Join link: ${meetingLink}`,
    ].join("\n");
    void navigator.clipboard.writeText(text).then(() => {
      setInviteCopied(true);
      addToast({ title: "Invite copied", color: "success" });
      setTimeout(() => setInviteCopied(false), 2000);
    });
  }

  // ── Cleanup on unmount ───────────────────────────────────────────────────
  React.useEffect(() => {
    return () => {
      socketRef.current?.emit("meeting:leave", { meetingId: id });
      socketRef.current?.disconnect();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerMapRef.current.forEach((p) => p.destroy());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Loading ──────────────────────────────────────────────────────────────
  if (isLoading || phase === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-[#6366F1]" />
      </div>
    );
  }

  if (isError || !item || item.type !== "MEETING") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-muted/40">
          <Video className="size-8 text-muted-foreground/40" />
        </div>
        <p className="font-semibold">Meeting not found</p>
        <button
          type="button"
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Go back
        </button>
      </div>
    );
  }

  const meta = parseMeta(item);
  const platformColor = PLATFORM_COLORS[meta.platform] ?? "#6366F1";
  const platformLabel = PLATFORM_LABELS[meta.platform] ?? meta.platform;

  // ── Ended ────────────────────────────────────────────────────────────────
  if (phase === "ended") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-muted/40">
          <LogOut className="size-8 text-muted-foreground/40" />
        </div>
        <p className="font-semibold">You left the meeting</p>
        <button
          type="button"
          onClick={() => router.push("/communicationcenter?tab=meetings")}
          className="rounded-xl bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          Back to meetings
        </button>
      </div>
    );
  }

  // ── Lobby ────────────────────────────────────────────────────────────────
  if (phase === "lobby") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <button
          type="button"
          onClick={() => router.back()}
          className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back
        </button>

        <div
          className="mb-5 rounded-2xl px-6 py-8 text-white"
          style={{ background: `linear-gradient(135deg, ${platformColor}ee, ${platformColor}99)` }}
        >
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
            <Video className="size-3.5" /> {platformLabel}
          </div>
          <h1 className="text-2xl font-bold">{item.title}</h1>
          <p className="mt-1 text-sm text-white/75">{fmtTime(item.meetingDate ?? item.happenedAt)}</p>
          {meta.durationMinutes > 0 && (
            <p className="mt-0.5 text-xs text-white/60">{meta.durationMinutes} minutes</p>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
          <LocalPreview camOn={camOn} />
          <div className="p-5">
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                className={`flex size-11 items-center justify-center rounded-full border text-sm font-medium transition ${
                  micOn
                    ? "border-border bg-background hover:bg-muted"
                    : "border-red-500 bg-red-500 text-white"
                }`}
              >
                {micOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                className={`flex size-11 items-center justify-center rounded-full border text-sm font-medium transition ${
                  camOn
                    ? "border-border bg-background hover:bg-muted"
                    : "border-red-500 bg-red-500 text-white"
                }`}
              >
                {camOn ? <Camera className="size-4" /> : <CameraOff className="size-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => { void joinRoom(); }}
              className="mt-4 w-full rounded-xl py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-90"
              style={{ backgroundColor: platformColor }}
            >
              Join Meeting
            </button>
            <div className="mt-3 flex justify-center gap-2">
              <button
                type="button"
                onClick={copyLink}
                className="flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-2 text-xs text-muted-foreground hover:bg-muted"
              >
                {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                {copied ? "Copied!" : "Copy link"}
              </button>
              <button
                type="button"
                onClick={copyInvite}
                className="flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-2 text-xs text-muted-foreground hover:bg-muted"
              >
                {inviteCopied ? <Check className="size-3.5 text-emerald-500" /> : <Mail className="size-3.5" />}
                {inviteCopied ? "Copied!" : "Copy invite"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Room ─────────────────────────────────────────────────────────────────
  const participants = Array.from(peerStates.entries());
  const total = participants.length + 1; // +1 for local

  const gridClass =
    total === 1
      ? "grid-cols-1"
      : total === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : total <= 4
          ? "grid-cols-2"
          : "grid-cols-2 md:grid-cols-3";

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col bg-zinc-950 text-white">
      {/* Top bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-3">
        <div>
          <p className="text-sm font-semibold">{item.title}</p>
          <p className="text-xs text-zinc-400">{fmtTime(item.meetingDate ?? item.happenedAt)}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Users className="size-3.5" />
          {total} participant{total !== 1 ? "s" : ""}
          {isSharing && (
            <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-400">
              Sharing screen
            </span>
          )}
        </div>
      </div>

      {/* Video grid */}
      <div className={`flex-1 grid gap-2 p-3 overflow-hidden ${gridClass}`}>
        <VideoTile
          stream={localStream}
          label={`${myDisplayName} (You)`}
          muted
          isScreen={isSharing}
        />
        {participants.map(([uid, st]) => (
          <VideoTile key={uid} stream={st.stream} label={st.displayName} />
        ))}
      </div>

      {/* Controls */}
      <div className="shrink-0 flex items-center justify-center gap-3 border-t border-white/10 px-4 py-4">
        <CtrlBtn active={micOn} onClick={toggleMic} activeIcon={<Mic className="size-5" />} inactiveIcon={<MicOff className="size-5" />} label={micOn ? "Mute" : "Unmute"} />
        <CtrlBtn active={camOn} onClick={toggleCam} activeIcon={<Camera className="size-5" />} inactiveIcon={<CameraOff className="size-5" />} label={camOn ? "Stop cam" : "Start cam"} />
        <CtrlBtn
          active={!isSharing}
          onClick={isSharing ? () => { void stopScreenShare(); } : () => { void startScreenShare(); }}
          activeIcon={<Monitor className="size-5" />}
          inactiveIcon={<MonitorOff className="size-5" />}
          label={isSharing ? "Stop share" : "Share screen"}
          highlightWhenActive={isSharing}
        />
        <button
          type="button"
          onClick={copyLink}
          title="Copy meeting link"
          className="flex size-12 items-center justify-center rounded-full bg-zinc-700 text-white transition hover:bg-zinc-600"
        >
          {copied ? <Check className="size-5 text-emerald-400" /> : <Copy className="size-5" />}
        </button>
        <button
          type="button"
          onClick={leaveRoom}
          className="flex size-12 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-700"
          title="Leave meeting"
        >
          <LogOut className="size-5" />
        </button>
      </div>
    </div>
  );
}

function CtrlBtn({
  active,
  onClick,
  activeIcon,
  inactiveIcon,
  label,
  highlightWhenActive = false,
}: {
  active: boolean;
  onClick: () => void;
  activeIcon: React.ReactNode;
  inactiveIcon: React.ReactNode;
  label: string;
  highlightWhenActive?: boolean;
}) {
  const isOff = !active;
  const isHighlit = highlightWhenActive && active;
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className={`flex size-12 items-center justify-center rounded-full transition ${
        isOff
          ? "bg-red-600 text-white hover:bg-red-700"
          : isHighlit
            ? "bg-amber-500 text-white hover:bg-amber-600"
            : "bg-zinc-700 text-white hover:bg-zinc-600"
      }`}
    >
      {active ? activeIcon : inactiveIcon}
    </button>
  );
}
