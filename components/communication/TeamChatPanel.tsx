"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Theme as EmojiTheme } from "emoji-picker-react";
import { addToast } from "@heroui/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatMessageRow, PostChatMessageInput } from "@/hooks/use-chat-messages";
import { useChatFeedUplink, useChatTypingState } from "@/hooks/use-chat-socket";
import type { PickedFile } from "@/components/communication/FileCenterPickerModal";
import { VoiceNoteClip } from "@/components/communication/VoiceNoteClip";
import {
  useCreatePersonalFolderMutation,
  useUploadPersonalFileMutation,
  useUserPersonalWorkspaceQuery,
} from "@/hooks/use-user-personal-workspace";
import {
  ArrowDown,
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  Phone,
  Send,
  Smile,
  Square,
  Clock,
  Download,
  File as FileIcon,
  FolderOpen,
  Image as ImageIcon,
  Upload,
  Video,
  X,
  WifiOff,
} from "lucide-react";

const FileCenterPickerModal = dynamic(
  () =>
    import("@/components/communication/FileCenterPickerModal").then((m) => ({
      default: m.FileCenterPickerModal,
    })),
  { ssr: false },
);

const EmojiPicker = dynamic(
  () => import("emoji-picker-react").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <p className="p-2 text-xs text-muted-foreground">Loading…</p>
    ),
  },
);

type TeamChatPanelProps = {
  messages: ChatMessageRow[];
  currentUserId?: string;
  /** Company / workspace name under the channel title (Teams-style). */
  workspaceLabel?: string;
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
  onSend: (input: PostChatMessageInput) => void | Promise<unknown>;
  /** When set with a CRM client selected, composer can queue a scheduled send (same as Schedule tab). */
  scheduleFromChatEnabled?: boolean;
  scheduleClientLabel?: string;
  scheduleFromChatBusy?: boolean;
  onScheduleFromChat?: (
    atLocal: string,
    body: string,
  ) => void | Promise<unknown>;
  onStartAudioCall?: () => void;
  onStartVideoCall?: () => void;
};

const CHAT_RICH_PREFIX = "chat_rich:v1:";
const CHAT_UPLOAD_FOLDER = "Chat Uploads";

type ParsedRichMessage = {
  body: string;
  messageType: "text" | "file" | "voice";
  attachments: Array<{
    fileName: string;
    fileUrl: string;
    mimeType?: string | null;
    sizeBytes?: number | null;
  }>;
};

function parseRichMessage(body: string): ParsedRichMessage | null {
  if (!body.startsWith(CHAT_RICH_PREFIX)) return null;
  const raw = body.slice(CHAT_RICH_PREFIX.length);
  try {
    const parsed = JSON.parse(raw) as ParsedRichMessage;
    if (!parsed || typeof parsed !== "object") return null;
    const messageType =
      parsed.messageType === "file" || parsed.messageType === "voice" ? parsed.messageType : "text";
    return {
      body: typeof parsed.body === "string" ? parsed.body : "",
      messageType,
      attachments: Array.isArray(parsed.attachments)
        ? parsed.attachments.filter((a) => Boolean(a?.fileName && a?.fileUrl)).slice(0, 5)
        : [],
    };
  } catch {
    return null;
  }
}

function formatBytes(value?: number | null): string {
  if (!value || value <= 0) return "";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function ChatSkeleton() {
  return (
    <div className="space-y-4 px-2 py-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className={cn("flex", i % 2 === 0 ? "justify-end" : "justify-start")}
        >
          <div className="h-14 max-w-[72%] animate-pulse rounded-2xl bg-muted/80" />
        </div>
      ))}
    </div>
  );
}

export function TeamChatPanel({
  messages,
  currentUserId,
  workspaceLabel,
  roomKey = "general",
  displayName = "You",
  isInitialLoading,
  isRefetching,
  isSending,
  sendError,
  onSend,
  scheduleFromChatEnabled = false,
  scheduleClientLabel = "",
  scheduleFromChatBusy = false,
  onScheduleFromChat,
  onStartAudioCall,
  onStartVideoCall,
}: TeamChatPanelProps) {
  const { resolvedTheme } = useTheme();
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
  const [fileCenterAttachments, setFileCenterAttachments] = React.useState<PickedFile[]>([]);
  const localFileInputRef = React.useRef<HTMLInputElement>(null);
  const imageFileInputRef = React.useRef<HTMLInputElement>(null);
  const [attachMenuOpen, setAttachMenuOpen] = React.useState(false);
  const attachMenuRef = React.useRef<HTMLDivElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [density, setDensity] = React.useState<"comfortable" | "compact">(
    "comfortable",
  );
  const [showJumpToLatest, setShowJumpToLatest] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [unreadStartIdx, setUnreadStartIdx] = React.useState<number | null>(
    null,
  );
  const prevMessageCountRef = React.useRef(0);
  const { data: personalWorkspace } = useUserPersonalWorkspaceQuery();
  const createFolder = useCreatePersonalFolderMutation();
  const uploadPersonalFile = useUploadPersonalFileMutation();
  const composerBusy =
    isSending || uploadPersonalFile.isPending || createFolder.isPending;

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

  const isNearBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return true;
    const distanceToBottom = el.scrollHeight - (el.scrollTop + el.clientHeight);
    return distanceToBottom < 56;
  }, []);

  const scrollToLatest = React.useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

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
    function onDoc(e: MouseEvent) {
      if (!attachMenuRef.current?.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    }
    if (attachMenuOpen) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [attachMenuOpen]);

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
    const hasAttachments = fileCenterAttachments.length > 0;
    if (!text && !hasAttachments) return;
    if (composerBusy) return;
    try {
      await onSend({
        body: text || " ",
        messageType: hasAttachments ? "file" : "text",
        attachments: hasAttachments
          ? fileCenterAttachments.map((f) => ({
            fileName: f.fileName,
            fileUrl: f.fileUrl,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
          }))
          : undefined,
      });
      setDraft("");
      setFileCenterAttachments([]);
      textareaRef.current?.focus();
    } catch {
      /* parent / mutation surfaces error */
    }
  };

  const ensureChatUploadFolderId = React.useCallback(async () => {
    const existing = (personalWorkspace?.folders ?? []).find(
      (folder) =>
        !folder.parentId &&
        folder.name.trim().toLowerCase() === CHAT_UPLOAD_FOLDER.toLowerCase(),
    );
    if (existing) return existing.id;
    const created = await createFolder.mutateAsync({
      name: CHAT_UPLOAD_FOLDER,
      parentId: null,
    });
    return created.id;
  }, [createFolder, personalWorkspace?.folders]);

  const uploadAndSendAttachment = React.useCallback(
    async (file: File, type: "file" | "voice") => {
      try {
        const folderId = await ensureChatUploadFolderId();
        const uploaded = await uploadPersonalFile.mutateAsync({ folderId, file });
        await onSend({
          body: type === "voice" ? "Voice note" : uploaded.fileName,
          messageType: type,
          attachments: [
            {
              fileName: uploaded.fileName,
              fileUrl: uploaded.fileUrl,
              mimeType: uploaded.mimeType,
              sizeBytes: uploaded.sizeBytes,
            },
          ],
        });
        textareaRef.current?.focus();
      } catch {
        addToast({
          title: type === "voice" ? "Voice note failed" : "File upload failed",
          description: "Please try again.",
          color: "danger",
        });
        throw new Error("Attachment upload failed");
      }
    },
    [ensureChatUploadFolderId, onSend, uploadPersonalFile],
  );

  const startStopVoice = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mediaRecorderRef.current = rec;
      startedAtRef.current = Date.now();
      rec.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      rec.onstop = () => {
        const sec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, {
          type: rec.mimeType || "audio/webm",
        });
        const ext = blob.type.includes("ogg")
          ? "ogg"
          : blob.type.includes("mp4")
            ? "m4a"
            : "webm";
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, {
          type: blob.type || "audio/webm",
        });
        void uploadAndSendAttachment(file, "voice").catch(() => {
          addToast({
            title: "Voice note was recorded but not sent",
            description: `${sec}s recording could not be uploaded.`,
            color: "danger",
          });
        });
      };
      rec.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  const ordered = React.useMemo(
    () =>
      [...messages].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      ),
    [messages],
  );
  const formatDayLabel = React.useCallback((iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isSameDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    if (isSameDay(d, now)) return "Today";
    if (isSameDay(d, yesterday)) return "Yesterday";
    return d.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }, []);

  const handleScroll = React.useCallback(() => {
    const nearBottom = isNearBottom();
    setShowJumpToLatest(!nearBottom);
    if (nearBottom) {
      setUnreadCount(0);
      setUnreadStartIdx(null);
    }
  }, [isNearBottom]);

  React.useEffect(() => {
    const prev = prevMessageCountRef.current;
    const next = ordered.length;
    if (next <= prev) {
      prevMessageCountRef.current = next;
      return;
    }
    if (isNearBottom()) {
      scrollToLatest();
      setUnreadCount(0);
      setUnreadStartIdx(null);
    } else {
      if (unreadStartIdx === null) setUnreadStartIdx(prev);
      setUnreadCount((count) => count + (next - prev));
      setShowJumpToLatest(true);
    }
    prevMessageCountRef.current = next;
  }, [ordered.length, isNearBottom, scrollToLatest, unreadStartIdx]);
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
        <span
          className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
          title="Syncing"
        >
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
      <div className="flex h-full min-h-0 w-full max-w-none flex-1 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
        <div className="flex shrink-0 flex-col gap-4 border-b border-border/60 bg-muted/20 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-border/60 bg-background text-primary">
                <MessageSquare className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    Internal Client Chat
                  </h2>
                  <span className="rounded-full border border-border/60 bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    {scheduleTargetLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Team-only discussion linked to this client workspace
                  {ws && ws !== scheduleTargetLabel ? ` in ${ws}` : ""}.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(onStartAudioCall || onStartVideoCall) && (
                <div className="flex items-center gap-1">
                  {onStartAudioCall && (
                    <button
                      type="button"
                      onClick={onStartAudioCall}
                      className="flex size-8 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground transition hover:border-emerald-400/60 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-900/20 dark:hover:text-emerald-400"
                      title="Start audio call"
                    >
                      <Phone className="size-3.5" />
                    </button>
                  )}
                  {onStartVideoCall && (
                    <button
                      type="button"
                      onClick={onStartVideoCall}
                      className="flex size-8 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground transition hover:border-[#6366F1]/40 hover:bg-[#EEF2FF] hover:text-[#6366F1] dark:hover:bg-[#6366F1]/20"
                      title="Start video call"
                    >
                      <Video className="size-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="inline-flex items-center rounded-lg border border-border/60 bg-background p-0.5">
                <button
                  type="button"
                  className={cn(
                    "rounded-md px-2 py-1 text-[10px] font-medium",
                    density === "comfortable"
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground",
                  )}
                  onClick={() => setDensity("comfortable")}
                >
                  Comfortable
                </button>
                <button
                  type="button"
                  className={cn(
                    "rounded-md px-2 py-1 text-[10px] font-medium",
                    density === "compact"
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground",
                  )}
                  onClick={() => setDensity("compact")}
                >
                  Compact
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-border/60 bg-background px-3 py-1.5">
                {connectionDot}
                <span className="text-[11px] font-medium text-muted-foreground">
                  {chatFeed === "disconnected"
                    ? "Reconnecting"
                    : isRefetching
                      ? "Syncing"
                      : "Live"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-5"
          >
            {isInitialLoading ? (
              <ChatSkeleton />
            ) : ordered.length === 0 ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 py-20 text-center">
                <div className="rounded-3xl border border-border/60 bg-muted/30 p-4">
                  <MessageSquare className="size-8 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground dark:text-white">
                  No messages yet
                </p>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground dark:text-slate-400">
                  Start an internal update, handoff, or follow-up note for this
                  client.
                </p>
              </div>
            ) : (
              <div
                className={cn(
                  "mx-auto flex w-full max-w-5xl flex-col",
                  density === "compact" ? "gap-1.5" : "gap-3",
                )}
              >
                {ordered.map((m, idx) => {
                  const mine = Boolean(
                    currentUserId && m.userId === currentUserId,
                  );
                  const prev = idx > 0 ? ordered[idx - 1] : null;
                  const prevMine = Boolean(prev && currentUserId && prev.userId === currentUserId);
                  const sameSenderAsPrev = Boolean(prev && prevMine === mine);
                  const sameDayAsPrev = Boolean(
                    prev &&
                    new Date(prev.createdAt).toDateString() ===
                    new Date(m.createdAt).toDateString(),
                  );
                  const showDayDivider = !sameDayAsPrev;
                  const showAvatar = !mine && !sameSenderAsPrev;
                  const label =
                    m.user?.fullName?.trim() ||
                    m.user?.email?.split("@")[0] ||
                    "Member";
                  const senderName = mine ? "You" : label;
                  const time = new Date(m.createdAt).toLocaleTimeString(
                    undefined,
                    {
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  );
                  const rich = parseRichMessage(m.body);
                  return (
                    <React.Fragment key={m.id}>
                      {showDayDivider ? (
                        <div className="sticky top-2 z-10 my-2 flex items-center gap-3">
                          <div className="h-px flex-1 bg-border/60" />
                          <span className="rounded-full border border-border/60 bg-background px-3 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                            {formatDayLabel(m.createdAt)}
                          </span>
                          <div className="h-px flex-1 bg-border/60" />
                        </div>
                      ) : null}
                      {unreadStartIdx === idx ? (
                        <div className="my-2 flex items-center gap-3">
                          <div className="h-px flex-1 bg-primary/30" />
                          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                            New messages
                          </span>
                          <div className="h-px flex-1 bg-primary/30" />
                        </div>
                      ) : null}
                      <div
                        className={cn(
                          "flex w-full items-end gap-3",
                          mine ? "justify-end" : "justify-start",
                          sameSenderAsPrev
                            ? density === "compact"
                              ? "mt-0"
                              : "mt-0.5"
                            : density === "compact"
                              ? "mt-1"
                              : "mt-1.5",
                        )}
                      >
                        {!mine ? (
                          showAvatar ? (
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border/60 bg-muted/30 text-xs font-bold text-foreground">
                              {senderName.charAt(0).toUpperCase()}
                            </div>
                          ) : (
                            <div className={cn("shrink-0", density === "compact" ? "size-8" : "size-10")} />
                          )
                        ) : null}
                        <div
                          className={cn(
                            "w-auto max-w-[78%] rounded-2xl text-sm shadow-sm",
                            density === "compact" ? "px-3 py-2" : "px-4 py-3",
                            mine
                              ? "rounded-br-md bg-primary text-primary-foreground shadow-[0_12px_32px_-20px_rgba(99,102,241,0.65)]"
                              : "rounded-bl-md border border-border/60 bg-muted/30 text-foreground",
                          )}
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-3">
                            {!sameSenderAsPrev || mine ? (
                              <p
                                className={cn(
                                  "text-[11px] font-semibold uppercase tracking-[0.14em]",
                                  mine ? "text-white/75" : "text-primary",
                                )}
                              >
                                {senderName}
                              </p>
                            ) : (
                              <span />
                            )}
                            <p
                              className={cn(
                                "text-[10px] tabular-nums",
                                mine ? "text-white/70" : "text-muted-foreground",
                              )}
                            >
                              {time}
                            </p>
                          </div>
                          {rich ? (
                            <div className="space-y-2">
                              {rich.body ? (
                                <p className="whitespace-pre-wrap break-words leading-relaxed">{rich.body}</p>
                              ) : null}
                              {rich.attachments.map((attachment) =>
                                rich.messageType === "voice" ? (
                                  <div
                                    key={`${m.id}:${attachment.fileUrl}`}
                                    className={cn(
                                      "rounded-xl",
                                      mine && "[&_*]:text-white",
                                    )}
                                  >
                                    <VoiceNoteClip
                                      url={attachment.fileUrl}
                                      title="Voice note"
                                      compact
                                    />
                                  </div>
                                ) : attachment.mimeType?.startsWith("image/") ? (
                                  <a
                                    key={`${m.id}:${attachment.fileUrl}`}
                                    href={attachment.fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block"
                                    title={attachment.fileName}
                                  >
                                    <img
                                      src={attachment.fileUrl}
                                      alt={attachment.fileName}
                                      className="max-w-[200px] rounded-xl border border-white/20 object-cover"
                                      style={{ maxHeight: 160 }}
                                      loading="lazy"
                                    />
                                    <p
                                      className={cn(
                                        "mt-1 truncate text-[10px]",
                                        mine ? "text-white/60" : "text-muted-foreground",
                                      )}
                                    >
                                      {attachment.fileName}
                                      {attachment.sizeBytes
                                        ? ` · ${formatBytes(attachment.sizeBytes)}`
                                        : ""}
                                    </p>
                                  </a>
                                ) : (
                                  <a
                                    key={`${m.id}:${attachment.fileUrl}`}
                                    href={attachment.fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={cn(
                                      "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-xs transition",
                                      mine
                                        ? "border-white/30 bg-white/10 hover:bg-white/15"
                                        : "border-border/60 bg-background/80 hover:bg-background",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                                        mine ? "bg-white/15 text-white" : "bg-[#6366F1]/10 text-[#6366F1]",
                                      )}
                                    >
                                      <FileIcon className="size-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate font-semibold">
                                        {attachment.fileName}
                                      </span>
                                      <span className={cn("block truncate", mine ? "text-white/80" : "text-muted-foreground")}>
                                        {attachment.mimeType || "File"}
                                        {attachment.sizeBytes
                                          ? ` · ${formatBytes(attachment.sizeBytes)}`
                                          : ""}
                                      </span>
                                    </span>
                                    <Download className={cn("size-4 shrink-0", mine ? "text-white/80" : "text-muted-foreground")} />
                                  </a>
                                ),
                              )}
                            </div>
                          ) : (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {m.body}
                            </p>
                          )}
                        </div>
                        {mine ? (
                          <div className={cn("flex shrink-0 items-center justify-center rounded-2xl border border-primary/35 bg-primary/20 text-xs font-bold text-foreground", density === "compact" ? "size-8" : "size-10")}>
                            {ownInitial}
                          </div>
                        ) : null}
                      </div>
                    </React.Fragment>
                  );
                })}
                <div ref={bottomRef} className="h-px shrink-0" aria-hidden />
              </div>
            )}
          </div>
          {showJumpToLatest ? (
            <div className="pointer-events-none absolute bottom-4 right-4 z-20">
              <Button
                type="button"
                size="sm"
                className="pointer-events-auto h-9 rounded-full bg-primary px-3 text-primary-foreground shadow-lg hover:bg-primary/90"
                onClick={() => {
                  scrollToLatest();
                  setUnreadCount(0);
                  setUnreadStartIdx(null);
                  setShowJumpToLatest(false);
                }}
              >
                <ArrowDown className="mr-1.5 size-4" />
                Latest
                {unreadCount > 0 ? (
                  <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                    {unreadCount}
                  </span>
                ) : null}
              </Button>
            </div>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-border/60 bg-card/80 px-3 py-3 sm:px-4">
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
            <p className="mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {sendError}
            </p>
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
              <div className="absolute bottom-full right-0 z-50 mb-2 overflow-hidden rounded-xl border border-border/60 bg-popover shadow-xl dark:border-white/10 dark:bg-[#0f1722]">
                <EmojiPicker
                  width={320}
                  height={380}
                  theme={
                    resolvedTheme === "dark"
                      ? EmojiTheme.DARK
                      : EmojiTheme.LIGHT
                  }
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
              <div className="absolute bottom-full left-0 right-0 z-40 mb-3 rounded-3xl border border-border/60 bg-popover p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Schedule send
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Queue this message for the selected client without leaving
                      chat.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={() => setScheduleOpen(false)}
                    title="Close schedule"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                  <div className="rounded-2xl border border-border/60 bg-muted/30 px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      Client
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-foreground">
                      {scheduleTargetLabel}
                    </p>
                  </div>
                  <input
                    type="datetime-local"
                    className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm text-foreground"
                    value={chatScheduleAt}
                    onChange={(e) => setChatScheduleAt(e.target.value)}
                  />
                </div>
              </div>
            ) : null}
            <div className="rounded-[24px] border border-border/60 bg-muted/20 p-2.5">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">

                {/* Hidden File Inputs - Logic untouched */}
                <input
                  ref={localFileInputRef}
                  type="file"
                  className="hidden"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    event.currentTarget.value = "";
                    try {
                      const folderId = await ensureChatUploadFolderId();
                      const uploaded = await uploadPersonalFile.mutateAsync({ folderId, file });
                      setFileCenterAttachments((prev) => [
                        ...prev,
                        {
                          id: uploaded.id,
                          fileName: uploaded.fileName,
                          fileUrl: uploaded.fileUrl,
                          mimeType: uploaded.mimeType,
                          sizeBytes: uploaded.sizeBytes,
                        },
                      ]);
                    } catch {
                      addToast({ title: "Upload failed", description: "Please try again.", color: "danger" });
                    }
                  }}
                />
                <input
                  ref={imageFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    event.currentTarget.value = "";
                    try {
                      const folderId = await ensureChatUploadFolderId();
                      const uploaded = await uploadPersonalFile.mutateAsync({ folderId, file });
                      setFileCenterAttachments((prev) => [
                        ...prev,
                        {
                          id: uploaded.id,
                          fileName: uploaded.fileName,
                          fileUrl: uploaded.fileUrl,
                          mimeType: uploaded.mimeType,
                          sizeBytes: uploaded.sizeBytes,
                        },
                      ]);
                    } catch {
                      addToast({ title: "Upload failed", description: "Please try again.", color: "danger" });
                    }
                  }}
                />

                {/* Main Input Wrapper - Structural Fix */}
                <div className="min-w-0 flex-1">
                  {/* 1. Attachments Preview Area (Logic intact) */}
                  {fileCenterAttachments.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {fileCenterAttachments.map((f) => (
                        <span
                          key={f.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                        >
                          <span className="max-w-[140px] truncate">{f.fileName}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${f.fileName}`}
                            className="shrink-0 rounded p-0.5 hover:bg-indigo-500/20"
                            onClick={() =>
                              setFileCenterAttachments((prev) =>
                                prev.filter((x) => x.id !== f.id),
                              )
                            }
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* 2. Textarea and Send Button Container */}
                  <div className="flex items-end gap-2 rounded-2xl border border-border/60 bg-background p-1 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                    <div className="relative min-w-0 flex-1">
                      <textarea
                        ref={textareaRef}
                        rows={2}
                        placeholder={
                          scheduleOpen
                            ? "Type the message you want to queue..."
                            : "Write an update for the team..."
                        }
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        className="max-h-36 min-h-[56px] w-full resize-none border-none bg-transparent px-3 py-3 text-sm text-foreground outline-none ring-0 placeholder:text-muted-foreground focus:ring-0"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void submit();
                          }
                        }}
                      />
                    </div>

                    {/* Action Button - Moved inside the container for better alignment */}
                    <Button
                      type="button"
                      className={cn(
                        "h-11 shrink-0 rounded-2xl bg-primary px-4 text-primary-foreground shadow-sm hover:bg-primary/90",
                        (scheduleOpen ? scheduleFromChatBusy : composerBusy) && "opacity-90",
                      )}
                      disabled={
                        scheduleOpen
                          ? !draft.trim() || scheduleFromChatBusy || !chatScheduleAt
                          : (!draft.trim() && fileCenterAttachments.length === 0) || composerBusy
                      }
                      onClick={() => void submit()}
                      title={scheduleOpen ? "Queue send" : "Send"}
                      aria-busy={scheduleOpen ? scheduleFromChatBusy : composerBusy}
                    >
                      <span className="relative inline-flex items-center justify-center gap-1.5">
                        {scheduleOpen ? (
                          <>
                            <Clock className="size-5" aria-hidden />
                            <span className="hidden text-sm font-semibold sm:inline">Queue</span>
                          </>
                        ) : (
                          <>
                            <Send className={cn("size-5", composerBusy && "opacity-40")} aria-hidden />
                            {composerBusy ? (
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

                  {/* 3. Toolbar (Icons) and Shortcuts Hint */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex shrink-0 items-center gap-1">
                      {/* Attach dropdown logic remains exact same */}
                      <div className="relative" ref={attachMenuRef}>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn(
                            "size-9 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground",
                            attachMenuOpen && "bg-muted text-foreground",
                          )}
                          title="Attach file"
                          onClick={() => setAttachMenuOpen((v) => !v)}
                          disabled={uploadPersonalFile.isPending || createFolder.isPending}
                        >
                          <Paperclip className="size-4" />
                        </Button>
                        {attachMenuOpen && (
                          <div className="absolute bottom-full left-0 z-50 mb-2 w-52 overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-xl dark:border-white/10 dark:bg-[#0f1722]">
                            <div className="px-3 py-2 border-b border-border/40">
                              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Attach</p>
                            </div>
                            <button
                              type="button"
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-foreground transition hover:bg-muted"
                              onClick={() => { localFileInputRef.current?.click(); setAttachMenuOpen(false); }}
                            >
                              <Upload className="size-4 shrink-0 text-muted-foreground" />
                              <div className="text-left">
                                <p className="font-medium">Upload file</p>
                                <p className="text-[11px] text-muted-foreground">From your device</p>
                              </div>
                            </button>
                            <button
                              type="button"
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-foreground transition hover:bg-muted"
                              onClick={() => { setFilePickerOpen(true); setAttachMenuOpen(false); }}
                            >
                              <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
                              <div className="text-left">
                                <p className="font-medium">File Center</p>
                                <p className="text-[11px] text-muted-foreground">Pick from workspace</p>
                              </div>
                            </button>
                            <button
                              type="button"
                              className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-foreground transition hover:bg-muted"
                              onClick={() => { imageFileInputRef.current?.click(); setAttachMenuOpen(false); }}
                            >
                              <ImageIcon className="size-4 shrink-0 text-muted-foreground" />
                              <div className="text-left">
                                <p className="font-medium">Image</p>
                                <p className="text-[11px] text-muted-foreground">JPG, PNG, GIF, etc.</p>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "size-9 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground",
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
                          "size-9 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground",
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
                          "size-9 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground",
                          emojiOpen && "bg-[#6366F1]/15 text-[#8ea1ff]",
                        )}
                        title="Emoji"
                        onClick={() => setEmojiOpen((o) => !o)}
                      >
                        <Smile className="size-4" />
                      </Button>
                    </div>

                    {/* Keyboard hints at the bottom right */}
                    <p className="text-[10px] text-muted-foreground dark:text-slate-500">
                      {scheduleOpen ? (
                        <>Pick a time, then this message will be queued for the selected client.</>
                      ) : (
                        <>
                          {/* <kbd className="rounded border border-border/60 bg-muted/40 px-1 dark:border-white/10 dark:bg-white/5">Enter</kbd>
                          {" "}send ·{" "}
                          <kbd className="rounded border border-border/60 bg-muted/40 px-1 dark:border-white/10 dark:bg-white/5">Shift+Enter</kbd>
                          {" "}newline */}
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <FileCenterPickerModal
        open={filePickerOpen}
        onClose={() => setFilePickerOpen(false)}
        onSelect={(files) => {
          setFileCenterAttachments((prev) => [
            ...prev,
            ...files.filter((f) => !prev.some((p) => p.id === f.id)),
          ]);
          setFilePickerOpen(false);
          textareaRef.current?.focus();
        }}
        multiSelect
      />
    </>
  );
}
