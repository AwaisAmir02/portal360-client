"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Theme as EmojiTheme } from "emoji-picker-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessageRow } from "@/hooks/use-chat-messages";
import { useChatTypingState } from "@/hooks/use-chat-socket";
import { useCallUi } from "@/contexts/call-ui-context";
import { Loader2, MessageSquare, Mic, Paperclip, Phone, Send, Smile, Square, Video } from "lucide-react";

const EmojiPicker = dynamic(
  () => import("emoji-picker-react").then((mod) => mod.default),
  { ssr: false, loading: () => <p className="p-2 text-xs text-muted-foreground">Loading…</p> },
);

type TeamChatPanelProps = {
  messages: ChatMessageRow[];
  currentUserId?: string;
  /** Room key for typing and realtime (default workspace). */
  roomKey?: string;
  /** Shown in typing indicator. */
  displayName?: string;
  /** True only on first load (no cached data). */
  isInitialLoading: boolean;
  /** Background refetch (e.g. after focus) — subtle indicator only. */
  isRefetching?: boolean;
  isSending: boolean;
  sendError?: string | null;
  onSend: (text: string) => void | Promise<unknown>;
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
  roomKey = "general",
  displayName = "You",
  isInitialLoading,
  isRefetching,
  isSending,
  sendError,
  onSend,
}: TeamChatPanelProps) {
  const { resolvedTheme } = useTheme();
  const callUi = useCallUi();
  const [draft, setDraft] = React.useState("");
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [recording, setRecording] = React.useState(false);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const startedAtRef = React.useRef(0);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const emojiWrapRef = React.useRef<HTMLDivElement>(null);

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

  const submit = async () => {
    const text = draft.trim();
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
        void onSend(
          `🎤 Voice note (~${sec}s). For audio files, upload in File Center — chat attachments API coming soon.`,
        );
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

  return (
    <div className="flex h-[min(100vh-14rem,780px)] min-h-[380px] max-h-[min(100vh-14rem,780px)] flex-col overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-b from-background via-background to-muted/30 shadow-sm dark:border-white/10 dark:to-neutral-950/80">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4 py-3 dark:border-white/10">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/15 text-[#6366F1]">
            <MessageSquare className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">Team chat</p>
            <p className="text-[11px] text-muted-foreground">
              Workspace · Live updates ·{" "}
              <Link href="/file-center" className="font-medium text-[#6366F1] underline-offset-2 hover:underline">
                Files
              </Link>
            </p>
          </div>
          {callUi ? (
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9 rounded-xl border-border/60"
                title="Start audio call (same workspace)"
                onClick={() => callUi.startCall("audio")}
              >
                <Phone className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9 rounded-xl border-border/60"
                title="Start video call (same workspace)"
                onClick={() => callUi.startCall("video")}
              >
                <Video className="size-4" />
              </Button>
            </div>
          ) : null}
        </div>
        {isRefetching ? (
          <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            Syncing
          </span>
        ) : (
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Ready</span>
        )}
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto overflow-x-hidden px-3 py-3 sm:px-4">
          {isInitialLoading ? (
            <ChatSkeleton />
          ) : ordered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <div className="rounded-full bg-muted/80 p-4">
                <MessageSquare className="size-8 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground">No messages yet</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Say hello to your team. Messages stay in this workspace for everyone who can sign in here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {ordered.map((m) => {
                const mine = Boolean(currentUserId && m.userId === currentUserId);
                const label = m.user?.fullName?.trim() || m.user?.email?.split("@")[0] || "Member";
                const time = new Date(m.createdAt).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <div
                    key={m.id}
                    className={cn("flex w-full", mine ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[min(92%,28rem)] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm",
                        mine
                          ? "rounded-br-md bg-[#6366F1] text-white"
                          : "rounded-bl-md border border-border/60 bg-card text-foreground dark:border-white/10",
                      )}
                    >
                      {!mine ? (
                        <p className="mb-1 text-[11px] font-semibold text-[#6366F1]">{label}</p>
                      ) : null}
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>
                      <p
                        className={cn(
                          "mt-1.5 text-[10px] tabular-nums",
                          mine ? "text-white/75" : "text-muted-foreground",
                        )}
                      >
                        {time}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} className="h-px shrink-0" aria-hidden />
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-border/60 bg-muted/30 p-3 dark:border-white/10 dark:bg-neutral-950/50">
        {typingText ? (
          <p className="mb-2 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex gap-0.5">
              <span className="size-1 animate-bounce rounded-full bg-[#6366F1] [animation-delay:-0.2s]" />
              <span className="size-1 animate-bounce rounded-full bg-[#6366F1] [animation-delay:-0.1s]" />
              <span className="size-1 animate-bounce rounded-full bg-[#6366F1]" />
            </span>
            {typingText}
          </p>
        ) : null}
        {sendError ? (
          <p className="mb-2 text-center text-xs text-destructive">{sendError}</p>
        ) : null}
        <div className="relative flex items-end gap-2" ref={emojiWrapRef}>
          {emojiOpen ? (
            <div className="absolute bottom-full right-0 z-50 mb-2 overflow-hidden rounded-xl border border-border/60 bg-popover shadow-xl dark:border-white/10">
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
          <div className="flex shrink-0 flex-col gap-1 pb-0.5">
            <Link
              href="/file-center"
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className:
                  "size-9 rounded-xl text-muted-foreground hover:bg-background hover:text-foreground",
              })}
              title="Upload files — File Center"
            >
              <Paperclip className="size-4" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                "size-9 rounded-xl text-muted-foreground hover:bg-background hover:text-foreground",
                recording && "bg-red-500/15 text-red-600 dark:text-red-400",
              )}
              title={recording ? "Stop recording" : "Voice note (sends a short text placeholder)"}
              onClick={() => void startStopVoice()}
            >
              {recording ? <Square className="size-3 fill-current" /> : <Mic className="size-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                "size-9 rounded-xl text-muted-foreground hover:bg-background hover:text-foreground",
                emojiOpen && "bg-[#6366F1]/15 text-[#6366F1]",
              )}
              title="Emoji"
              onClick={() => setEmojiOpen((o) => !o)}
            >
              <Smile className="size-4" />
            </Button>
          </div>
          <div className="min-w-0 flex-1">
            <textarea
              ref={textareaRef}
              rows={2}
              placeholder="Message…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="max-h-36 min-h-[52px] w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm shadow-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:border-[#6366F1]/50 focus-visible:ring-2 focus-visible:ring-[#6366F1]/20 dark:border-white/10 dark:bg-neutral-900"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit();
                }
              }}
            />
            <p className="mt-1 text-[10px] text-muted-foreground">
              <kbd className="rounded border border-border/60 bg-muted/50 px-1">Enter</kbd> send ·{" "}
              <kbd className="rounded border border-border/60 bg-muted/50 px-1">Shift+Enter</kbd> new line
            </p>
          </div>
          <Button
            type="button"
            className={cn(
              "h-11 shrink-0 rounded-xl bg-[#6366F1] px-4 text-white shadow-md shadow-[#6366F1]/25 hover:bg-[#5558E3]",
              isSending && "opacity-90",
            )}
            disabled={!draft.trim() || isSending}
            onClick={() => void submit()}
            title="Send"
            aria-busy={isSending}
          >
            <span className="relative inline-flex items-center justify-center">
              <Send className={cn("size-5", isSending && "opacity-40")} aria-hidden />
              {isSending ? (
                <Loader2 className="absolute size-4 animate-spin text-white/90" aria-hidden />
              ) : null}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
