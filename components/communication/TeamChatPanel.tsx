"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { Theme as EmojiTheme } from "emoji-picker-react";
import { addToast } from "@heroui/react";
import { Button } from "@/components/ui/button";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { cn } from "@/lib/utils";
import type { ChatMessageRow, PostChatMessageInput } from "@/hooks/use-chat-messages";
import { exportChatCsv, exportChatPdf } from "@/hooks/use-chat-messages";
import {
  getChatPlainBody,
  parseChatMessageBody,
  resolveChatAssetHref,
} from "@/lib/chat-message-body";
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
  Reply,
  Send,
  Smile,
  Sparkles,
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
  Palette,
  FileDown,
  FileText,
  MoreHorizontal,
  Bell,
  ShieldCheck,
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

// ── Bubble colour palette ────────────────────────────────────────────────────
const BUBBLE_COLORS = [
  {
    key: "indigo",
    label: "Indigo",
    mine: "bg-indigo-600 text-white shadow-[0_12px_32px_-20px_rgba(99,102,241,0.65)]",
    avatar: "border-indigo-400/40 bg-indigo-500/20 text-indigo-300",
    dot: "bg-indigo-500",
  },
  {
    key: "blue",
    label: "Blue",
    mine: "bg-blue-600 text-white shadow-[0_12px_32px_-20px_rgba(37,99,235,0.65)]",
    avatar: "border-blue-400/40 bg-blue-500/20 text-blue-300",
    dot: "bg-blue-500",
  },
  {
    key: "emerald",
    label: "Green",
    mine: "bg-emerald-600 text-white shadow-[0_12px_32px_-20px_rgba(5,150,105,0.65)]",
    avatar: "border-emerald-400/40 bg-emerald-500/20 text-emerald-300",
    dot: "bg-emerald-500",
  },
  {
    key: "rose",
    label: "Pink",
    mine: "bg-rose-600 text-white shadow-[0_12px_32px_-20px_rgba(225,29,72,0.65)]",
    avatar: "border-rose-400/40 bg-rose-500/20 text-rose-300",
    dot: "bg-rose-500",
  },
  {
    key: "amber",
    label: "Amber",
    mine: "bg-amber-500 text-white shadow-[0_12px_32px_-20px_rgba(245,158,11,0.65)]",
    avatar: "border-amber-400/40 bg-amber-500/20 text-amber-300",
    dot: "bg-amber-400",
  },
  {
    key: "violet",
    label: "Violet",
    mine: "bg-violet-600 text-white shadow-[0_12px_32px_-20px_rgba(124,58,237,0.65)]",
    avatar: "border-violet-400/40 bg-violet-500/20 text-violet-300",
    dot: "bg-violet-500",
  },
] as const;

type BubbleColorKey = (typeof BUBBLE_COLORS)[number]["key"];

function getBubbleColor(key: string) {
  return BUBBLE_COLORS.find((c) => c.key === key) ?? BUBBLE_COLORS[0]!;
}

const CHAT_COLOR_STORAGE_KEY = "portal360.chat.bubbleColor";

// ── Types ────────────────────────────────────────────────────────────────────
const CHAT_UPLOAD_FOLDER = "Chat Uploads";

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

// ── Props ────────────────────────────────────────────────────────────────────
export type TeamChatPanelProps = {
  messages: ChatMessageRow[];
  currentUserId?: string;
  workspaceLabel?: string;
  roomKey?: string;
  displayName?: string;
  isInitialLoading: boolean;
  isRefetching?: boolean;
  isSending: boolean;
  sendError?: string | null;
  onSend: (input: PostChatMessageInput) => void | Promise<unknown>;
  scheduleFromChatEnabled?: boolean;
  scheduleClientLabel?: string;
  scheduleFromChatBusy?: boolean;
  onScheduleFromChat?: (
    atLocal: string,
    body: string,
  ) => void | Promise<unknown>;
  onStartAudioCall?: () => void;
  onStartVideoCall?: () => void;
  /** Callback when user sets a reminder on a message */
  onCreateReminder?: (messageId: string, messagePreview: string) => void;
  /** AI reply suggestions: pass recent chat context, receive suggestion strings */
  onAiReply?: (context: string) => Promise<string[]>;
  /** Kept for backward-compatible callers; the shell now positions the assistant outside the composer. */
  reserveAssistantSpace?: boolean;
};

// ── Component ────────────────────────────────────────────────────────────────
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
  onCreateReminder,
  onAiReply,
}: TeamChatPanelProps) {
  const { resolvedTheme } = useTheme();

  // ── Composer state ──────────────────────────────────────────────────────
  const [draft, setDraft] = React.useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // ── Reply-to ────────────────────────────────────────────────────────────
  const [replyToMessage, setReplyToMessage] =
    React.useState<ChatMessageRow | null>(null);

  // ── Hover actions ───────────────────────────────────────────────────────
  const [hoveredMessageId, setHoveredMessageId] = React.useState<
    string | null
  >(null);
  const [messageMenuId, setMessageMenuId] = React.useState<string | null>(null);
  const messageMenuRef = React.useRef<HTMLDivElement>(null);

  // ── AI suggestions ──────────────────────────────────────────────────────
  const [aiSuggestions, setAiSuggestions] = React.useState<string[]>([]);
  const [aiLoading, setAiLoading] = React.useState(false);

  async function fetchAiSuggestions() {
    if (!onAiReply || aiLoading) return;
    setAiLoading(true);
    setAiSuggestions([]);
    try {
      const lastMessages = messages
        .slice(-6)
        .map((m) => getChatPlainBody(m.body).trim())
        .filter(Boolean)
        .join("\n");
      if (!lastMessages.trim()) {
        addToast({ title: "No messages to generate suggestions from", color: "default" });
        return;
      }
      const suggestions = await onAiReply(lastMessages);
      if (!suggestions.length) {
        addToast({ title: "AI returned no suggestions", color: "default" });
        return;
      }
      setAiSuggestions(suggestions.slice(0, 4));
    } catch {
      addToast({ title: "AI suggestions failed", description: "Could not reach AI. Check configuration.", color: "danger" });
    } finally {
      setAiLoading(false);
    }
  }

  // ── Bubble colour ───────────────────────────────────────────────────────
  const [bubbleColorKey, setBubbleColorKey] = React.useState<BubbleColorKey>(
    () => {
      if (typeof window === "undefined") return "indigo";
      const saved = window.localStorage.getItem(CHAT_COLOR_STORAGE_KEY);
      return (BUBBLE_COLORS.find((c) => c.key === saved)?.key ??
        "indigo") as BubbleColorKey;
    },
  );
  const [colorPickerOpen, setColorPickerOpen] = React.useState(false);
  const colorPickerRef = React.useRef<HTMLDivElement>(null);

  // ── Export ──────────────────────────────────────────────────────────────
  const [exportBusy, setExportBusy] = React.useState(false);
  const [exportPdfBusy, setExportPdfBusy] = React.useState(false);

  // ── Recording ───────────────────────────────────────────────────────────
  const [recording, setRecording] = React.useState(false);
  const [recordingSeconds, setRecordingSeconds] = React.useState(0);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const startedAtRef = React.useRef(0);

  // ── Emoji ───────────────────────────────────────────────────────────────
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const emojiWrapRef = React.useRef<HTMLDivElement>(null);

  // ── Schedule ────────────────────────────────────────────────────────────
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [chatScheduleAt, setChatScheduleAt] = React.useState("");

  // ── File attachments ────────────────────────────────────────────────────
  const [filePickerOpen, setFilePickerOpen] = React.useState(false);
  const [fileCenterAttachments, setFileCenterAttachments] = React.useState<
    PickedFile[]
  >([]);
  const [attachMenuOpen, setAttachMenuOpen] = React.useState(false);
  const attachMenuRef = React.useRef<HTMLDivElement>(null);
  const localFileInputRef = React.useRef<HTMLInputElement>(null);
  const imageFileInputRef = React.useRef<HTMLInputElement>(null);

  // ── Scroll + unread ─────────────────────────────────────────────────────
  const [density, setDensity] = React.useState<"comfortable" | "compact">(
    "comfortable",
  );
  const [showJumpToLatest, setShowJumpToLatest] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [unreadStartIdx, setUnreadStartIdx] = React.useState<number | null>(
    null,
  );
  const prevMessageCountRef = React.useRef(0);

  // ── Hooks ───────────────────────────────────────────────────────────────
  const { data: personalWorkspace } = useUserPersonalWorkspaceQuery();
  const createFolder = useCreatePersonalFolderMutation();
  const uploadPersonalFile = useUploadPersonalFileMutation();
  const composerBusy =
    isSending || uploadPersonalFile.isPending || createFolder.isPending;

  const chatFeed = useChatFeedUplink(!isInitialLoading);
  const { typingText } = useChatTypingState(roomKey, {
    enabled: !isInitialLoading,
    currentUserId,
    displayName,
    draft,
  });

  // ── Colour persistence ──────────────────────────────────────────────────
  const setAndSaveColor = React.useCallback((key: BubbleColorKey) => {
    setBubbleColorKey(key);
    try {
      window.localStorage.setItem(CHAT_COLOR_STORAGE_KEY, key);
    } catch {
      // ignore
    }
    setColorPickerOpen(false);
  }, []);

  const currentColor = getBubbleColor(bubbleColorKey);

  // ── Schedule guard ──────────────────────────────────────────────────────
  React.useEffect(() => {
    if (!scheduleFromChatEnabled) setScheduleOpen(false);
  }, [scheduleFromChatEnabled]);

  // ── Click-outside handlers ──────────────────────────────────────────────
  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!emojiWrapRef.current?.contains(e.target as Node))
        setEmojiOpen(false);
    }
    if (emojiOpen) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [emojiOpen]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!attachMenuRef.current?.contains(e.target as Node))
        setAttachMenuOpen(false);
    }
    if (attachMenuOpen) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [attachMenuOpen]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!colorPickerRef.current?.contains(e.target as Node))
        setColorPickerOpen(false);
    }
    if (colorPickerOpen) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [colorPickerOpen]);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!messageMenuRef.current?.contains(e.target as Node))
        setMessageMenuId(null);
    }
    if (messageMenuId) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [messageMenuId]);

  // ── Recording timer ─────────────────────────────────────────────────────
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

  // ── Scroll helpers ──────────────────────────────────────────────────────
  const isNearBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return true;
    return el.scrollHeight - (el.scrollTop + el.clientHeight) < 56;
  }, []);

  const scrollToLatest = React.useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  React.useEffect(() => {
    if (!scheduleOpen) return;
    const id = window.setTimeout(() => {
      scrollToLatest();
    }, 0);
    return () => window.clearTimeout(id);
  }, [scheduleOpen, scrollToLatest]);

  const handleScroll = React.useCallback(() => {
    const nearBottom = isNearBottom();
    setShowJumpToLatest(!nearBottom);
    if (nearBottom) {
      setUnreadCount(0);
      setUnreadStartIdx(null);
    }
  }, [isNearBottom]);

  const ordered = React.useMemo(
    () =>
      [...messages].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      ),
    [messages],
  );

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
      setUnreadCount((c) => c + (next - prev));
      setShowJumpToLatest(true);
    }
    prevMessageCountRef.current = next;
  }, [ordered.length, isNearBottom, scrollToLatest, unreadStartIdx]);

  const formatDayLabel = React.useCallback((iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const sameDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
    if (sameDay(d, now)) return "Today";
    if (sameDay(d, yesterday)) return "Yesterday";
    return d.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }, []);

  // ── Send ────────────────────────────────────────────────────────────────
  const submit = async () => {
    const text = draft.trim();
    if (scheduleOpen && scheduleFromChatEnabled && onScheduleFromChat) {
      if (!text || scheduleFromChatBusy || !chatScheduleAt) return;
      try {
        await onScheduleFromChat(chatScheduleAt, text);
        setDraft("");
        setScheduleOpen(false);
        setChatScheduleAt("");
        textareaRef.current?.focus();
      } catch {
        /* parent surfaces errors */
      }
      return;
    }
    const hasAttachments = fileCenterAttachments.length > 0;
    if (!text && !hasAttachments) return;
    if (composerBusy) return;
    try {
      await onSend({
        body: text,
        messageType: hasAttachments ? "file" : "text",
        attachments: hasAttachments
          ? fileCenterAttachments.map((f) => ({
              fileName: f.fileName,
              fileUrl: f.fileUrl,
              mimeType: f.mimeType,
              sizeBytes: f.sizeBytes,
            }))
          : undefined,
        replyToId: replyToMessage?.id ?? undefined,
      });
      setDraft("");
      setFileCenterAttachments([]);
      setReplyToMessage(null);
      textareaRef.current?.focus();
    } catch {
      /* parent / mutation surfaces error */
    }
  };

  // ── File upload helpers ─────────────────────────────────────────────────
  const ensureChatUploadFolderId = React.useCallback(async () => {
    const existing = (personalWorkspace?.folders ?? []).find(
      (f) =>
        !f.parentId &&
        f.name.trim().toLowerCase() === CHAT_UPLOAD_FOLDER.toLowerCase(),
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
        const uploaded = await uploadPersonalFile.mutateAsync({
          folderId,
          file,
        });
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

  const uploadLocalFile = React.useCallback(
    async (file: File) => {
      try {
        const folderId = await ensureChatUploadFolderId();
        const uploaded = await uploadPersonalFile.mutateAsync({
          folderId,
          file,
        });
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
        addToast({
          title: "Upload failed",
          description: "Please try again.",
          color: "danger",
        });
      }
    },
    [ensureChatUploadFolderId, uploadPersonalFile],
  );

  // ── Voice recording ─────────────────────────────────────────────────────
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
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const sec = Math.max(
          1,
          Math.round((Date.now() - startedAtRef.current) / 1000),
        );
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

  // ── Export ──────────────────────────────────────────────────────────────
  const handleExport = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      await exportChatCsv(roomKey);
    } catch {
      addToast({
        title: "Export failed",
        description: "Could not export chat. Please try again.",
        color: "danger",
      });
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (exportPdfBusy) return;
    setExportPdfBusy(true);
    try {
      await exportChatPdf(roomKey);
    } catch {
      addToast({
        title: "PDF export failed",
        description: "Could not export chat as PDF. Please try again.",
        color: "danger",
      });
    } finally {
      setExportPdfBusy(false);
    }
  };

  // ── Derived ─────────────────────────────────────────────────────────────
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
        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        </span>
      );
    }
    return (
      <span
        className={cn(
          "inline-flex size-2 shrink-0 rounded-full shadow-[0_0_0_2px_rgba(16,185,129,0.25)]",
          "bg-emerald-500",
        )}
        title="Connected"
        aria-label="Chat connected"
      />
    );
  })();

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <>
      <div className="flex h-full min-h-0 w-full max-w-none flex-1 flex-col overflow-hidden bg-card">

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-border/60 bg-card px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Title */}
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-primary">
                <MessageSquare className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    {ws ?? "Chat"}
                  </h2>
                  {scheduleTargetLabel && ws !== scheduleTargetLabel && (
                    <span className="rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {scheduleTargetLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Header actions */}
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {/* Calls */}
              {onStartAudioCall && (
                <button
                  type="button"
                  onClick={onStartAudioCall}
                  className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-background text-muted-foreground transition hover:border-emerald-400/60 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-900/20 dark:hover:text-emerald-400"
                  title="Audio call"
                >
                  <Phone className="size-3.5" />
                </button>
              )}
              {onStartVideoCall && (
                <button
                  type="button"
                  onClick={onStartVideoCall}
                  className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-background text-muted-foreground transition hover:border-blue-400/60 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/20 dark:hover:text-blue-400"
                  title="Video call"
                >
                  <Video className="size-3.5" />
                </button>
              )}

              {/* Bubble colour picker */}
              <div className="relative" ref={colorPickerRef}>
                <button
                  type="button"
                  onClick={() => setColorPickerOpen((v) => !v)}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-md border border-border/60 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground",
                    colorPickerOpen && "bg-muted text-foreground",
                  )}
                  title="Bubble colour"
                >
                  <Palette className="size-3.5" />
                </button>
                {colorPickerOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-border/60 bg-popover p-3 shadow-xl dark:border-white/10 dark:bg-[#0f1722]">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      Bubble colour
                    </p>
                    <div className="grid grid-cols-6 gap-2">
                      {BUBBLE_COLORS.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          title={c.label}
                          onClick={() => setAndSaveColor(c.key)}
                          className={cn(
                            "size-7 rounded-full transition hover:scale-110",
                            c.dot,
                            bubbleColorKey === c.key &&
                              "ring-2 ring-white ring-offset-1 ring-offset-popover",
                          )}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Export CSV */}
              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={exportBusy}
                className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                title="Export chat as CSV"
              >
                {exportBusy ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <FileDown className="size-3.5" />
                )}
              </button>

              {/* Export PDF */}
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                disabled={exportPdfBusy}
                className="flex size-8 items-center justify-center rounded-md border border-border/60 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                title="Export chat as PDF"
              >
                {exportPdfBusy ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <FileText className="size-3.5" />
                )}
              </button>

              {/* Density toggle */}
              <div className="inline-flex items-center rounded-md border border-border/60 bg-background p-0.5">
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
                  Normal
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

              {/* Connection status */}
              <div className="flex h-8 items-center gap-2 rounded-md border border-border/60 bg-background px-2.5">
                {connectionDot}
                <span className="text-[10px] font-medium text-muted-foreground">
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

        {/* ── Messages area ───────────────────────────────────────────── */}
        <div className="relative min-h-0 flex-1 overflow-hidden bg-muted/10">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className={cn(
              "h-full overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6",
              scheduleOpen && "pb-44",
            )}
          >
            {isInitialLoading ? (
              <ChatSkeleton />
            ) : ordered.length === 0 ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 py-20 text-center">
                <div className="rounded-xl border border-border/60 bg-background p-4">
                  <MessageSquare className="size-8 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  No messages yet
                </p>
                <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Start an internal update, handoff, or follow-up note for this
                  client.
                </p>
              </div>
            ) : (
              <div
                className={cn(
                  "mx-auto flex w-full max-w-5xl flex-col",
                  density === "compact" ? "gap-1" : "gap-2.5",
                )}
              >
                {ordered.map((m, idx) => {
                  const mine = Boolean(
                    currentUserId && m.userId === currentUserId,
                  );
                  const prev = idx > 0 ? ordered[idx - 1] : null;
                  const prevMine = Boolean(
                    prev && currentUserId && prev.userId === currentUserId,
                  );
                  const sameSenderAsPrev = Boolean(
                    prev && prevMine === mine,
                  );
                  const sameDayAsPrev = Boolean(
                    prev &&
                      new Date(prev.createdAt).toDateString() ===
                        new Date(m.createdAt).toDateString(),
                  );
                  const showDayDivider = !sameDayAsPrev;
                  const showAvatar = !mine && !sameSenderAsPrev;
                  const isSupport = Boolean(m.fromSupport);
                  const label = isSupport
                    ? "Portal360 Security"
                    : m.user?.fullName?.trim() ||
                    m.user?.email?.split("@")[0] ||
                    "Member";
                  const senderName = mine ? "You" : label;
                  const time = new Date(m.createdAt).toLocaleTimeString(
                    undefined,
                    { hour: "2-digit", minute: "2-digit" },
                  );
                  const rich = parseChatMessageBody(m.body);
                  const isHovered = hoveredMessageId === m.id;
                  const menuOpen = messageMenuId === m.id;

                  return (
                    <React.Fragment key={m.id}>
                      {showDayDivider && (
                        <div className="sticky top-2 z-10 my-2 flex items-center gap-3">
                          <div className="h-px flex-1 bg-border/60" />
                          <span className="rounded-full border border-border/60 bg-background px-3 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                            {formatDayLabel(m.createdAt)}
                          </span>
                          <div className="h-px flex-1 bg-border/60" />
                        </div>
                      )}
                      {unreadStartIdx === idx && (
                        <div className="my-2 flex items-center gap-3">
                          <div className="h-px flex-1 bg-primary/30" />
                          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                            New messages
                          </span>
                          <div className="h-px flex-1 bg-primary/30" />
                        </div>
                      )}

                      {/* Message row */}
                      <div
                        className={cn(
                          "group relative flex w-full items-end gap-2.5",
                          mine ? "justify-end" : "justify-start",
                          sameSenderAsPrev ? "mt-0" : "mt-1",
                        )}
                        onMouseEnter={() => setHoveredMessageId(m.id)}
                        onMouseLeave={() => {
                          if (!menuOpen) setHoveredMessageId(null);
                        }}
                      >
                        {/* Left avatar (others) */}
                        {!mine ? (
                          showAvatar ? (
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-2xl border border-border/60 bg-muted/40 text-xs font-bold text-foreground">
                              {senderName.charAt(0).toUpperCase()}
                            </div>
                          ) : (
                            <div className="size-9 shrink-0" />
                          )
                        ) : null}

                        {/* Hover actions — left side for mine, right for others */}
                        {isHovered && (
                          <div
                            className={cn(
                              "absolute top-1/2 z-20 flex -translate-y-1/2 items-center gap-1",
                              mine ? "right-12" : "left-12",
                            )}
                          >
                            {/* Reply */}
                            <button
                              type="button"
                              onClick={() => {
                                setReplyToMessage(m);
                                textareaRef.current?.focus();
                              }}
                              className="flex size-7 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                              title="Reply"
                            >
                              <Reply className="size-3.5" />
                            </button>

                            {/* Reminder */}
                            {onCreateReminder && (
                              <button
                                type="button"
                                onClick={() => {
                                  const preview = getChatPlainBody(m.body).slice(
                                    0,
                                    60,
                                  );
                                  onCreateReminder(m.id, preview);
                                }}
                                className="flex size-7 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                                title="Set reminder"
                              >
                                <Bell className="size-3.5" />
                              </button>
                            )}

                            {/* More */}
                            <div className="relative" ref={menuOpen ? messageMenuRef : undefined}>
                              <button
                                type="button"
                                onClick={() =>
                                  setMessageMenuId((prev) =>
                                    prev === m.id ? null : m.id,
                                  )
                                }
                                className="flex size-7 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground shadow-sm transition hover:bg-muted hover:text-foreground"
                                title="More actions"
                              >
                                <MoreHorizontal className="size-3.5" />
                              </button>
                              {menuOpen && (
                                <div
                                  ref={messageMenuRef}
                                  className={cn(
                                    "absolute top-full z-50 mt-1 w-40 overflow-hidden rounded-xl border border-border/60 bg-popover shadow-xl dark:border-white/10 dark:bg-[#0f1722]",
                                    mine ? "right-0" : "left-0",
                                  )}
                                >
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-sm text-foreground transition hover:bg-muted"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(
                                        getChatPlainBody(m.body),
                                      );
                                      setMessageMenuId(null);
                                    }}
                                  >
                                    Copy text
                                  </button>
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2.5 px-3 py-2.5 text-sm text-foreground transition hover:bg-muted"
                                    onClick={() => {
                                      setReplyToMessage(m);
                                      setMessageMenuId(null);
                                      textareaRef.current?.focus();
                                    }}
                                  >
                                    Reply
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Bubble */}
                        <div
                          className={cn(
                            "w-auto max-w-[74%] rounded-xl text-sm shadow-sm",
                            density === "compact" ? "px-3 py-2" : "px-4 py-3",
                            mine
                              ? cn("rounded-br-md", currentColor.mine)
                              : "rounded-bl-md border border-border/60 bg-background text-foreground",
                          )}
                        >
                          {/* Sender label */}
                          {(!sameSenderAsPrev || mine) && (
                            <div className="mb-1 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-1.5">
                                <p
                                  className={cn(
                                    "text-[11px] font-semibold uppercase tracking-[0.14em]",
                                    mine ? "text-white/75" : "text-primary",
                                  )}
                                >
                                  {senderName}
                                </p>
                                {isSupport && !mine ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                    <ShieldCheck className="size-3" />
                                    Verified
                                  </span>
                                ) : null}
                              </div>
                              <p
                                className={cn(
                                  "text-[10px] tabular-nums",
                                  mine
                                    ? "text-white/65"
                                    : "text-muted-foreground",
                                )}
                              >
                                {time}
                              </p>
                            </div>
                          )}

                          {/* Reply-to quoted block */}
                          {m.replyTo && (
                            <div
                              className={cn(
                                "mb-2 rounded-xl border-l-2 px-3 py-2 text-xs",
                                mine
                                  ? "border-white/40 bg-white/10 text-white/80"
                                  : "border-primary/40 bg-primary/5 text-muted-foreground",
                              )}
                            >
                              <p
                                className={cn(
                                  "mb-0.5 font-semibold",
                                  mine ? "text-white/90" : "text-primary",
                                )}
                              >
                                {m.replyTo.user?.fullName?.trim() ||
                                  m.replyTo.user?.email?.split("@")[0] ||
                                  "Member"}
                              </p>
                              <p className="line-clamp-2 break-words">
                                {getChatPlainBody(m.replyTo.body)}
                              </p>
                            </div>
                          )}

                          {/* Message content */}
                          {rich ? (
                            <MessageContent
                              rich={rich}
                              mine={mine}
                              messageId={m.id}
                            />
                          ) : (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {m.body}
                            </p>
                          )}

                          {/* Timestamp (compact mode — no header) */}
                          {sameSenderAsPrev && !mine && (
                            <p className="mt-1 text-[10px] tabular-nums text-muted-foreground">
                              {time}
                            </p>
                          )}
                        </div>

                        {/* Right avatar (mine) */}
                        {mine && (
                          <div
                            className={cn(
                              "flex shrink-0 items-center justify-center rounded-2xl border text-xs font-bold",
                              density === "compact" ? "size-8" : "size-9",
                              currentColor.avatar,
                            )}
                          >
                            {ownInitial}
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
                <div ref={bottomRef} className="h-px shrink-0" aria-hidden />
              </div>
            )}
          </div>

          {/* Jump to latest */}
          {showJumpToLatest && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2">
              <Button
                type="button"
                size="sm"
                className={cn(
                  "pointer-events-auto h-8 rounded-md px-3 text-xs shadow-lg",
                  currentColor.mine,
                )}
                onClick={() => {
                  scrollToLatest();
                  setUnreadCount(0);
                  setUnreadStartIdx(null);
                  setShowJumpToLatest(false);
                }}
              >
                <ArrowDown className="mr-1.5 size-4" />
                Latest
                {unreadCount > 0 && (
                  <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                    {unreadCount}
                  </span>
                )}
              </Button>
            </div>
          )}
        </div>

        {/* ── Composer ────────────────────────────────────────────────── */}
        <div className="shrink-0 border-t border-border/60 bg-card px-3 py-3 sm:px-4">
          {/* Typing indicator */}
          {typingText && (
            <p className="mb-2 flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="size-1 animate-bounce rounded-full bg-primary"
                    style={{ animationDelay: `${-0.2 + i * 0.1}s` }}
                  />
                ))}
              </span>
              {typingText}
            </p>
          )}

          {/* Error */}
          {sendError && (
            <p className="mb-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {sendError}
            </p>
          )}

          {/* Recording indicator */}
          {recording && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              <div className="flex items-center gap-3">
                <span className="relative flex size-3 items-center justify-center">
                  <span className="absolute size-3 animate-ping rounded-full bg-red-500/45" />
                  <span className="relative size-2 rounded-full bg-red-500" />
                </span>
                <span className="font-semibold">Recording</span>
                <span className="tabular-nums">{recordingSeconds}s</span>
              </div>
              <div className="flex items-center gap-1 text-red-400/80">
                {[3, 5, 2, 4, 3].map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-red-500/60"
                    style={{ height: `${h * 4}px` }}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="relative" ref={emojiWrapRef}>
            {/* Emoji picker */}
            {emojiOpen && (
              <div className="absolute bottom-full right-0 z-50 mb-2 overflow-hidden rounded-xl border border-border/60 bg-popover shadow-xl dark:border-white/10 dark:bg-[#0f1722]">
                <EmojiPicker
                  width={300}
                  height={360}
                  theme={
                    resolvedTheme === "dark" ? EmojiTheme.DARK : EmojiTheme.LIGHT
                  }
                  onEmojiClick={(ed) => {
                    setDraft((d) => d + (ed.emoji ?? ""));
                    textareaRef.current?.focus();
                  }}
                  previewConfig={{ showPreview: false }}
                  skinTonesDisabled
                />
              </div>
            )}

            {/* Schedule popup */}
            {scheduleOpen && scheduleFromChatEnabled && (
              <div className="absolute bottom-full left-0 right-0 z-40 mb-3 rounded-xl border border-border/60 bg-popover p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Schedule send
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Queue this message for the selected client.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                    onClick={() => setScheduleOpen(false)}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <div className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      Client
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-foreground">
                      {scheduleTargetLabel}
                    </p>
                  </div>
                  <DateTimePicker
                    value={chatScheduleAt}
                    onChange={setChatScheduleAt}
                  />
                </div>
              </div>
            )}

            {/* Composer box */}
            <div className="rounded-xl border border-border/60 bg-muted/20 p-2">
              {/* Reply-to strip */}
              {replyToMessage && (
                <div className="mb-2 flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
                  <Reply className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-primary">
                      Replying to{" "}
                      {replyToMessage.user?.fullName?.trim() ||
                        replyToMessage.user?.email?.split("@")[0] ||
                        "Member"}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {getChatPlainBody(replyToMessage.body)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyToMessage(null)}
                    className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )}

              {/* Pending attachments */}
              {fileCenterAttachments.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5 px-1">
                  {fileCenterAttachments.map((f) => (
                    <span
                      key={f.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                    >
                      <span className="max-w-[120px] truncate">
                        {f.fileName}
                      </span>
                      <button
                        type="button"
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

              {/* AI suggestion chips — above textarea */}
              {aiSuggestions.length > 0 && (
                <div className="mb-1.5 flex flex-wrap gap-1.5">
                  {aiSuggestions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setDraft(s);
                        setAiSuggestions([]);
                        textareaRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-300/50 bg-violet-50 px-2.5 py-1 text-xs text-violet-700 transition hover:bg-violet-100 dark:border-violet-700/40 dark:bg-violet-950/30 dark:text-violet-300 dark:hover:bg-violet-950/50"
                    >
                      <Sparkles className="size-3 shrink-0" />
                      <span className="line-clamp-1 max-w-[200px] text-left">{s}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAiSuggestions([])}
                    className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )}

              {/* Textarea — full width */}
              <textarea
                ref={textareaRef}
                rows={2}
                placeholder={
                  scheduleOpen
                    ? "Type the message you want to queue…"
                    : replyToMessage
                      ? "Write your reply…"
                      : "Write a message…"
                }
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="max-h-32 min-h-[46px] w-full resize-none rounded-lg border border-border/60 bg-background px-3 py-2.5 text-sm text-foreground shadow-sm outline-none placeholder:text-muted-foreground focus-visible:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void submit();
                  }
                }}
              />

              {/* Bottom toolbar — tools left, send right */}
              <div className="mt-1.5 flex items-center gap-0.5">
                {/* Hidden file inputs */}
                <input
                    ref={localFileInputRef}
                    type="file"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      e.currentTarget.value = "";
                      await uploadLocalFile(file);
                    }}
                  />
                  <input
                    ref={imageFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      e.currentTarget.value = "";
                      await uploadLocalFile(file);
                    }}
                  />

                  {/* Attach menu */}
                  <div className="relative" ref={attachMenuRef}>
                    <button
                      type="button"
                      onClick={() => setAttachMenuOpen((v) => !v)}
                      disabled={
                        uploadPersonalFile.isPending || createFolder.isPending
                      }
                      className={cn(
                        "flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground",
                        attachMenuOpen && "bg-muted text-foreground",
                      )}
                      title="Attach"
                    >
                      <Paperclip className="size-4" />
                    </button>
                    {attachMenuOpen && (
                      <div className="absolute bottom-full left-0 z-50 mb-2 w-48 overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-xl dark:border-white/10 dark:bg-[#0f1722]">
                        <div className="border-b border-border/40 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                            Attach
                          </p>
                        </div>
                        {[
                          {
                            icon: Upload,
                            label: "Upload file",
                            sub: "From your device",
                            action: () => {
                              localFileInputRef.current?.click();
                              setAttachMenuOpen(false);
                            },
                          },
                          {
                            icon: FolderOpen,
                            label: "File Center",
                            sub: "From workspace",
                            action: () => {
                              setFilePickerOpen(true);
                              setAttachMenuOpen(false);
                            },
                          },
                          {
                            icon: ImageIcon,
                            label: "Image",
                            sub: "JPG, PNG, GIF…",
                            action: () => {
                              imageFileInputRef.current?.click();
                              setAttachMenuOpen(false);
                            },
                          },
                        ].map(({ icon: Icon, label, sub, action }) => (
                          <button
                            key={label}
                            type="button"
                            className="flex w-full items-center gap-3 px-3 py-2.5 text-sm text-foreground transition hover:bg-muted"
                            onClick={action}
                          >
                            <Icon className="size-4 shrink-0 text-muted-foreground" />
                            <div className="text-left">
                              <p className="font-medium">{label}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {sub}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Voice */}
                  <button
                    type="button"
                    onClick={() => void startStopVoice()}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground",
                      recording && "bg-red-500/15 text-red-400",
                    )}
                    title={recording ? "Stop recording" : "Record voice note"}
                  >
                    {recording ? (
                      <Square className="size-3 fill-current" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                  </button>

                  {/* Schedule */}
                  <button
                    type="button"
                    onClick={() => setScheduleOpen((v) => !v)}
                    disabled={!scheduleFromChatEnabled}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40",
                      scheduleOpen && "bg-primary/10 text-primary",
                    )}
                    title="Schedule message"
                  >
                    <Clock className="size-4" />
                  </button>

                  {/* Emoji */}
                  <button
                    type="button"
                    onClick={() => setEmojiOpen((v) => !v)}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground",
                      emojiOpen && "bg-primary/10 text-primary",
                    )}
                    title="Emoji"
                  >
                    <Smile className="size-4" />
                  </button>

                  {/* AI reply suggestions */}
                  {onAiReply && (
                    <button
                      type="button"
                      onClick={() => void fetchAiSuggestions()}
                      disabled={aiLoading}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-md transition hover:bg-muted",
                        aiSuggestions.length > 0
                          ? "bg-violet-500/10 text-violet-600 dark:text-violet-300"
                          : "text-muted-foreground hover:text-foreground",
                        aiLoading && "animate-pulse",
                      )}
                      title="AI reply suggestions"
                    >
                      {aiLoading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Sparkles className="size-4" />
                      )}
                    </button>
                  )}

                  <div className="flex-1" />

                  {/* Send button */}
                  <Button
                    type="button"
                    className={cn(
                      "h-8 shrink-0 rounded-lg px-3 shadow-md",
                      currentColor.mine,
                      "hover:opacity-90",
                    )}
                    disabled={
                      scheduleOpen
                        ? !draft.trim() || scheduleFromChatBusy || !chatScheduleAt
                        : (!draft.trim() && fileCenterAttachments.length === 0) ||
                          composerBusy
                    }
                    onClick={() => void submit()}
                    title={scheduleOpen ? "Queue send" : "Send"}
                  >
                    <span className="relative inline-flex items-center justify-center gap-1.5">
                      {scheduleOpen ? (
                        <>
                          <Clock className="size-3.5" aria-hidden />
                          <span className="hidden text-xs font-semibold sm:inline">Queue</span>
                        </>
                      ) : (
                        <>
                          <Send className={cn("size-3.5", composerBusy && "opacity-40")} aria-hidden />
                          {composerBusy && (
                            <Loader2 className="absolute size-3 animate-spin text-white/90" aria-hidden />
                          )}
                        </>
                      )}
                    </span>
                  </Button>
                </div>

              {/* Hint */}
              {/* <p className="mt-1.5 px-1 text-[10px] text-muted-foreground">
                <kbd className="rounded border border-border/60 bg-muted/40 px-1 dark:border-white/10 dark:bg-white/5">
                  Enter
                </kbd>{" "}
                send ·{" "}
                <kbd className="rounded border border-border/60 bg-muted/40 px-1 dark:border-white/10 dark:bg-white/5">
                  Shift+Enter
                </kbd>{" "}
                newline
              </p> */}
            </div>
          </div>
        </div>
      </div>

      {/* File picker modal */}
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

// ── MessageContent sub-component ─────────────────────────────────────────────
function MessageContent({
  rich,
  mine,
  messageId,
}: {
  rich: ReturnType<typeof parseChatMessageBody>;
  mine: boolean;
  messageId: string;
}) {
  if (!rich) return null;
  return (
    <div className="space-y-2">
      {rich.body && (
        <p className="whitespace-pre-wrap break-words leading-relaxed">
          {rich.body}
        </p>
      )}
      {rich.attachments.map((a) => {
        const assetHref = resolveChatAssetHref(a.fileUrl);
        return rich.messageType === "voice" ? (
          <div
            key={`${messageId}:${a.fileUrl}`}
            className={cn("rounded-xl", mine && "[&_*]:text-white")}
          >
            <VoiceNoteClip url={assetHref} title="Voice note" compact />
          </div>
        ) : a.mimeType?.startsWith("image/") ? (
          <a
            key={`${messageId}:${a.fileUrl}`}
            href={assetHref}
            target="_blank"
            rel="noreferrer"
            className="block"
            title={a.fileName}
          >
            <img
              src={assetHref}
              alt={a.fileName}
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
              {a.fileName}
              {a.sizeBytes ? ` · ${formatBytes(a.sizeBytes)}` : ""}
            </p>
          </a>
        ) : (
          <a
            key={`${messageId}:${a.fileUrl}`}
            href={assetHref}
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
                mine ? "bg-white/15 text-white" : "bg-primary/10 text-primary",
              )}
            >
              <FileIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{a.fileName}</span>
              <span
                className={cn(
                  "block truncate",
                  mine ? "text-white/75" : "text-muted-foreground",
                )}
              >
                {a.mimeType || "File"}
                {a.sizeBytes ? ` · ${formatBytes(a.sizeBytes)}` : ""}
              </span>
            </span>
            <Download
              className={cn(
                "size-4 shrink-0",
                mine ? "text-white/75" : "text-muted-foreground",
              )}
            />
          </a>
        );
      })}
    </div>
  );
}
