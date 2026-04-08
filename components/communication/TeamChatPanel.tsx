"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Theme as EmojiTheme } from "emoji-picker-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessageRow } from "@/hooks/use-chat-messages";
import { useChatFeedUplink, useChatTypingState } from "@/hooks/use-chat-socket";
import { useCallUi, type CallPeer } from "@/contexts/call-ui-context";
import { TeamMemberCallPicker } from "@/components/calls/TeamMemberCallPicker";
import { FilePickerModal } from "@/components/communication/FilePickerModal";
import {
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  Phone,
  Send,
  Smile,
  Square,
  Clock,
  X,
  Video,
  WifiOff,
} from "lucide-react";

const EmojiPicker = dynamic(
  () => import("emoji-picker-react").then((mod) => mod.default),
  { ssr: false, loading: () => <p className="p-2 text-xs text-muted-foreground">Loading…</p> },
);

type TeamChatPanelProps = {
  messages: ChatMessageRow[];
  currentUserId?: string;
  /** Hide team call UI for client portal accounts. */
  isClientPortalUser?: boolean;
  /** Company / workspace name under the channel title (Teams-style). */
  workspaceLabel?: string;
  /** Room key for typing and realtime (default workspace). */
  roomKey?: string;
  /** Shown in typing indicator. */
  displayName?: string;
  callContextEntityId?: string | null;
  /** True only on first load (no cached data). */
  isInitialLoading: boolean;
  /** Background refetch (e.g. after focus) — subtle indicator only. */
  isRefetching?: boolean;
  isSending: boolean;
  sendError?: string | null;
  onSend: (text: string) => void | Promise<unknown>;
  /** When set with a CRM client selected, composer can queue a scheduled send (same as Schedule tab). */
  scheduleFromChatEnabled?: boolean;
  scheduleClientLabel?: string;
  scheduleFromChatBusy?: boolean;
  onScheduleFromChat?: (atLocal: string, body: string) => void | Promise<unknown>;
};

function ChatSkeleton() {
  return (
    <div className="space-y-4 px-2 py-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className={cn("flex", i % 2 === 0 ? "justify-end" : "justify-start")}>
          <div className="h-14 max-w-[72%] animate-pulse rounded-2xl bg-muted/80" />
        </div>
      ))}
    </div>
  );
}

export function TeamChatPanel({
  messages,
  currentUserId,
  isClientPortalUser = false,
  workspaceLabel,
  roomKey = "general",
  displayName = "You",
  callContextEntityId,
  isInitialLoading,
  isRefetching,
  isSending,
  sendError,
  onSend,
  scheduleFromChatEnabled = false,
  scheduleClientLabel = "",
  scheduleFromChatBusy = false,
  onScheduleFromChat,
}: TeamChatPanelProps) {
  const { resolvedTheme } = useTheme();
  const callUi = useCallUi();
  const [callPeer, setCallPeer] = React.useState<CallPeer | null>(null);
  const [draft, setDraft] = React.useState("");
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [recording, setRecording] = React.useState(false);
  const [recordingSeconds, setRecordingSeconds] = React.useState(0);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const startedAtRef = React.useRef(0);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const emojiWrapRef = React.useRef<HTMLDivElement>(null);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [chatScheduleAt, setChatScheduleAt] = React.useState("");
  const [filePickerOpen, setFilePickerOpen] = React.useState(false);

  React.useEffect(() => {
    if (!scheduleFromChatEnabled) setScheduleOpen(false);
  }, [scheduleFromChatEnabled]);

  const chatFeed = useChatFeedUplink(!isInitialLoading);

  const { typingText } = useChatTypingState(roomKey, {
    enabled: !isInitialLoading,
    currentUserId,
    displayName,
    draft,
  });

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!emojiWrapRef.current?.contains(e.target as Node)) {
        setEmojiOpen(false);
      }
    }
    if (emojiOpen) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [emojiOpen]);

  React.useEffect(() => {
    if (!recording) {
      setRecordingSeconds(0);
      return;
    }
    setRecordingSeconds(0);
    const timer = window.setInterval(() => {
      setRecordingSeconds(
        Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
      );
    }, 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  const submit = async () => {
    const text = draft.trim();
    if (scheduleOpen && scheduleFromChatEnabled && onScheduleFromChat) {
      if (!text || scheduleFromChatBusy) return;
      if (!chatScheduleAt) return;
      try {
        await onScheduleFromChat(chatScheduleAt, text);
        setDraft("");
        setScheduleOpen(false);
        setChatScheduleAt("");
        textareaRef.current?.focus();
      } catch {
        /* parent surfaces timeline errors */
      }
      return;
    }
    if (!text || isSending) return;
    try {
      await onSend(text);
      setDraft("");
      textareaRef.current?.focus();
    } catch {
      /* parent / mutation surfaces error */
    }
  };

  const startStopVoice = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      mediaRecorderRef.current = rec;
      startedAtRef.current = Date.now();
      rec.onstop = () => {
        const sec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        stream.getTracks().forEach((t) => t.stop());
        void onSend(`Voice note recorded (${sec}s). Audio sync into chat is coming soon.`);
        setDraft("");
      };
      rec.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  const ordered = React.useMemo(
    () => [...messages].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [messages],
  );
  const scheduleTargetLabel = scheduleClientLabel.trim() || "Selected client";

  const ws = workspaceLabel?.trim();
  const ownInitial = displayName.trim().charAt(0).toUpperCase() || "Y";

  const connectionDot = (() => {
    if (chatFeed === "disconnected") {
      return (
        <span
          className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400"
          title="Reconnecting…"
        >
          <WifiOff className="size-3.5" aria-hidden />
        </span>
      );
    }
    if (chatFeed === "connecting" || isRefetching) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground" title="Syncing">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        </span>
      );
    }
    return (
      <span
        className="inline-flex size-2 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.25)]"
        title="Connected"
        aria-label="Chat connected"
      />
    );
  })();

  return (
    <>
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[24px] border border-white/8 bg-[#0d1522] shadow-[0_32px_90px_-54px_rgba(15,23,42,0.9)]">
        <div className="flex shrink-0 flex-col gap-4 border-b border-white/8 bg-[linear-gradient(180deg,#111c2a_0%,#101926_100%)] px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-[#182538] text-[#8ea1ff]">
                <MessageSquare className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-white">Internal Client Chat</h2>
                  <span className="rounded-full border border-white/10 bg-[#0c1420] px-2.5 py-1 text-[11px] font-medium text-slate-300">
                    {scheduleTargetLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Team-only discussion linked to this client workspace
                  {ws && ws !== scheduleTargetLabel ? ` in ${ws}` : ""}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#0c1420] px-3 py-1.5">
                {connectionDot}
                <span className="text-[11px] font-medium text-slate-300">
                  {chatFeed === "disconnected" ? "Reconnecting" : isRefetching ? "Syncing" : "Live"}
                </span>
              </div>
              {callUi ? (
                <>
                  <div className="min-w-0 flex-1 sm:max-w-[220px] sm:flex-initial">
                    <TeamMemberCallPicker
                      currentUserId={currentUserId}
                      enabled={!isClientPortalUser}
                      selected={callPeer}
                      onSelect={setCallPeer}
                      compact
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-xl border-white/10 bg-[#0c1420] text-slate-300 hover:bg-[#162133] hover:text-white"
                      title="Voice call"
                      disabled={isClientPortalUser || !callPeer || !callContextEntityId}
                      onClick={() =>
                        callPeer &&
                        callUi.startCall("audio", callPeer, {
                          entityId: callContextEntityId,
                        })
                      }
                    >
                      <Phone className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-xl border-white/10 bg-[#0c1420] text-slate-300 hover:bg-[#162133] hover:text-white"
                      title="Video call"
                      disabled={isClientPortalUser || !callPeer || !callContextEntityId}
                      onClick={() =>
                        callPeer &&
                        callUi.startCall("video", callPeer, {
                          entityId: callContextEntityId,
                        })
                      }
                    >
                      <Video className="size-4" />
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          </div>

        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(circle_at_top,rgba(84,104,255,0.1),transparent_26%),#0b111b]">
          <div className="h-full overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-5">
            {isInitialLoading ? (
              <ChatSkeleton />
            ) : ordered.length === 0 ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 py-20 text-center">
                <div className="rounded-3xl border border-white/8 bg-[#111c2a] p-4">
                  <MessageSquare className="size-8 text-slate-400" />
                </div>
                <p className="text-sm font-medium text-white">No messages yet</p>
                <p className="max-w-sm text-xs leading-relaxed text-slate-400">
                  Start an internal update, handoff, or follow-up note for this client.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {ordered.map((m) => {
                  const mine = Boolean(currentUserId && m.userId === currentUserId);
                  const label = m.user?.fullName?.trim() || m.user?.email?.split("@")[0] || "Member";
                  const senderName = mine ? "You" : label;
                  const time = new Date(m.createdAt).toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={m.id}
                      className={cn("flex w-full items-end gap-3", mine ? "justify-end" : "justify-start")}
                    >
                      {!mine ? (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-white/8 bg-[#111c2a] text-xs font-bold text-slate-200">
                          {senderName.charAt(0).toUpperCase()}
                        </div>
                      ) : null}
                      <div
                        className={cn(
                          "max-w-[min(88%,44rem)] rounded-[22px] px-4 py-3 text-sm shadow-sm",
                          mine
                            ? "rounded-br-md bg-[#5468ff] text-white shadow-[0_12px_32px_-20px_rgba(84,104,255,0.85)]"
                            : "rounded-bl-md border border-white/8 bg-[#111c2a] text-slate-100",
                        )}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <p
                            className={cn(
                              "text-[11px] font-semibold uppercase tracking-[0.14em]",
                              mine ? "text-white/75" : "text-[#8ea1ff]",
                            )}
                          >
                            {senderName}
                          </p>
                          <p
                            className={cn(
                              "text-[10px] tabular-nums",
                              mine ? "text-white/70" : "text-slate-500",
                            )}
                          >
                            {time}
                          </p>
                        </div>
                        <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                      </div>
                      {mine ? (
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-[#5468ff]/35 bg-[#1d2e57] text-xs font-bold text-white">
                          {ownInitial}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                <div ref={bottomRef} className="h-px shrink-0" aria-hidden />
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-white/8 bg-[#101926] px-3 py-3 sm:px-4">
          {typingText ? (
            <p className="mb-2 flex items-center gap-2 text-[11px] text-slate-400">
              <span className="inline-flex gap-0.5">
                <span className="size-1 animate-bounce rounded-full bg-[#6366F1] [animation-delay:-0.2s]" />
                <span className="size-1 animate-bounce rounded-full bg-[#6366F1] [animation-delay:-0.1s]" />
                <span className="size-1 animate-bounce rounded-full bg-[#6366F1]" />
              </span>
              {typingText}
            </p>
          ) : null}
          {sendError ? (
            <p className="mb-2 text-center text-xs text-red-400">{sendError}</p>
          ) : null}
          {recording ? (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              <div className="flex items-center gap-3">
                <span className="relative flex size-3 items-center justify-center">
                  <span className="absolute size-3 animate-ping rounded-full bg-red-500/45" />
                  <span className="relative size-2 rounded-full bg-red-500" />
                </span>
                <span className="font-semibold">Recording voice note</span>
                <span className="tabular-nums">{recordingSeconds}s</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-red-400/80">
                <span className="h-4 w-1 rounded-full bg-red-500/35" />
                <span className="h-6 w-1 rounded-full bg-red-500/60" />
                <span className="h-3 w-1 rounded-full bg-red-500/35" />
                <span className="h-5 w-1 rounded-full bg-red-500/60" />
              </div>
            </div>
          ) : null}
          <div className="relative" ref={emojiWrapRef}>
            {emojiOpen ? (
              <div className="absolute bottom-full right-0 z-50 mb-2 overflow-hidden rounded-xl border border-white/10 bg-[#0f1722] shadow-xl">
                <EmojiPicker
                  width={320}
                  height={380}
                  theme={resolvedTheme === "dark" ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                  onEmojiClick={(emojiData) => {
                    setDraft((d) => d + (emojiData.emoji ?? ""));
                    textareaRef.current?.focus();
                  }}
                  previewConfig={{ showPreview: false }}
                  skinTonesDisabled
                />
              </div>
            ) : null}
            {scheduleOpen && scheduleFromChatEnabled ? (
              <div className="absolute bottom-full left-0 right-0 z-40 mb-3 rounded-3xl border border-white/10 bg-[#0f1722] p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">Schedule send</p>
                    <p className="text-[11px] text-slate-400">
                      Queue this message for the selected client without leaving chat.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-white"
                    onClick={() => setScheduleOpen(false)}
                    title="Close schedule"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                  <div className="rounded-2xl border border-white/8 bg-[#111c2a] px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      Client
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-white">{scheduleTargetLabel}</p>
                  </div>
                  <input
                    type="datetime-local"
                    className="h-10 rounded-xl border border-white/10 bg-[#111c2a] px-3 text-sm text-slate-100"
                    value={chatScheduleAt}
                    onChange={(e) => setChatScheduleAt(e.target.value)}
                  />
                </div>
              </div>
            ) : null}
            <div className="rounded-[24px] border border-white/8 bg-[#0c1420] p-2.5">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-xl text-slate-400 hover:bg-white/5 hover:text-white"
                    title="Attach from File Center"
                    onClick={() => setFilePickerOpen(true)}
                  >
                    <Paperclip className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "size-9 rounded-xl text-slate-400 hover:bg-white/5 hover:text-white",
                      recording && "bg-red-500/15 text-red-400",
                    )}
                    title={recording ? "Stop recording" : "Record a voice note"}
                    onClick={() => void startStopVoice()}
                  >
                    {recording ? <Square className="size-3 fill-current" /> : <Mic className="size-4" />}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "size-9 rounded-xl text-slate-400 hover:bg-white/5 hover:text-white",
                      scheduleOpen && "bg-[#6366F1]/15 text-[#8ea1ff]",
                    )}
                    title="Schedule message"
                    onClick={() => setScheduleOpen((value) => !value)}
                    disabled={!scheduleFromChatEnabled}
                  >
                    <Clock className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "size-9 rounded-xl text-slate-400 hover:bg-white/5 hover:text-white",
                      emojiOpen && "bg-[#6366F1]/15 text-[#8ea1ff]",
                    )}
                    title="Emoji"
                    onClick={() => setEmojiOpen((o) => !o)}
                  >
                    <Smile className="size-4" />
                  </Button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-end gap-2">
                    <div className="relative min-w-0 flex-1">
                      <textarea
                        ref={textareaRef}
                        rows={2}
                        placeholder={scheduleOpen ? "Type the message you want to queue..." : "Write an update for the team..."}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        className="max-h-36 min-h-[56px] w-full resize-none rounded-2xl border border-white/10 bg-[#111c2a] px-3 py-3 text-sm text-slate-100 shadow-sm outline-none placeholder:text-slate-500 focus-visible:border-[#6366F1]/50 focus-visible:ring-2 focus-visible:ring-[#6366F1]/20"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void submit();
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      className={cn(
                        "h-11 shrink-0 rounded-2xl bg-[#5468ff] px-4 text-white shadow-[0_16px_32px_-20px_rgba(84,104,255,0.95)] hover:bg-[#4257fb]",
                        (scheduleOpen ? scheduleFromChatBusy : isSending) && "opacity-90",
                      )}
                      disabled={
                        scheduleOpen
                          ? !draft.trim() || scheduleFromChatBusy || !chatScheduleAt
                          : !draft.trim() || isSending
                      }
                      onClick={() => void submit()}
                      title={scheduleOpen ? "Queue send" : "Send"}
                      aria-busy={scheduleOpen ? scheduleFromChatBusy : isSending}
                    >
                      <span className="relative inline-flex items-center justify-center gap-1.5">
                        {scheduleOpen ? (
                          <>
                            <Clock className="size-5" aria-hidden />
                            <span className="hidden text-sm font-semibold sm:inline">Queue</span>
                          </>
                        ) : (
                          <>
                            <Send className={cn("size-5", isSending && "opacity-40")} aria-hidden />
                            {isSending ? (
                              <Loader2 className="absolute size-4 animate-spin text-white/90" aria-hidden />
                            ) : null}
                          </>
                        )}
                        {scheduleOpen && scheduleFromChatBusy ? (
                          <Loader2 className="size-4 animate-spin text-white/90" aria-hidden />
                        ) : null}
                      </span>
                    </Button>
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">
                    {scheduleOpen ? (
                      <>Pick a time, then this message will be queued for the selected client.</>
                    ) : (
                      <>
                        <kbd className="rounded border border-white/10 bg-white/5 px-1">Enter</kbd> send ·{" "}
                        <kbd className="rounded border border-white/10 bg-white/5 px-1">Shift+Enter</kbd> newline
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <FilePickerModal
        open={filePickerOpen}
        onOpenChange={setFilePickerOpen}
        onSelect={(file) => {
          setDraft((d) => `${d}${d.trim().length ? "\n" : ""}${file.fileUrl}`);
          setFilePickerOpen(false);
          textareaRef.current?.focus();
        }}
      />
    </>
  );
}
