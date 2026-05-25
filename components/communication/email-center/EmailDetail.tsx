"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { format, isValid } from "date-fns";
import {
  Bell,
  Reply,
  Forward,
  Star,
  Trash2,
  Archive,
  Pin,
  Tag,
  X,
  Paperclip,
  MoreHorizontal,
  CheckCircle2,
  Clock,
  ChevronDown,
  Loader2,
  Sparkles,
  CheckSquare,
  ExternalLink,
  StickyNote,
  FileText,
  Lock,
  LockOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Skeleton,
  Tooltip,
  addToast,
} from "@heroui/react";
import { apiErrorMessage } from "@/lib/api-client";
import { COMM_META } from "@/lib/comm-activity-meta";
import { parseDatetimeLocalToIso } from "@/lib/comm-datetime";
import { useQueryClient } from "@tanstack/react-query";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import {
  useEmailMessageDetailQuery,
  useUpdateMessageMutation,
  useTrashMessageMutation,
  useEmailTagsQuery,
  useAddTagToMessageMutation,
  useRemoveTagFromMessageMutation,
  useMarkEmailMutation,
} from "@/hooks/email-center/use-email-center";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { useCreateCrmLeadMutation } from "@/hooks/use-crm-leads";
import { Bookmark, Copy, Check, UserPlus } from "lucide-react";
import { TaskCreateFromEmailModal } from "./TaskCreateFromEmailModal";
import { useAiAssistantChatMutation } from "@/hooks/use-ai-assistant";

interface EmailDetailProps {
  messageId: string | null;
  onClose: () => void;
  onReply: (messageId: string) => void;
  onReplyAll: (messageId: string) => void;
  onForward: (messageId: string) => void;
  onEditDraft: (messageId: string) => void;
  onAiReplyCompose?: (messageId: string, body: string) => void;
}

function formatEmailDateTime(value: unknown): string {
  if (!value) return "Date unavailable";
  const date = value instanceof Date ? value : new Date(String(value));
  return isValid(date) ? format(date, "MMM d, yyyy h:mm a") : "Date unavailable";
}

function normalizeAiReplySuggestion(value: string): string {
  const normalized = value
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();

  const withGreeting = normalized.replace(
    /^(Hi|Hello|Dear)([^\n,]*?)(,?)[ \t]+([A-Z][^\n]*)/,
    (_, greeting, rest, comma, nextText) =>
      `${greeting}${rest}${comma}\n${nextText}`,
  );

  return withGreeting.replace(
    /([^\n])\s+(Best Regards|Kind Regards|Warm regards|Warm Regards|Regards|Sincerely)\b/gi,
    "$1\n$2",
  );
}

export function EmailDetail({
  messageId,
  onClose,
  onReply,
  onReplyAll,
  onForward,
  onEditDraft,
  onAiReplyCompose,
}: EmailDetailProps) {
  const {
    data: message,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useEmailMessageDetailQuery(messageId);
  const { data: allTags = [] } = useEmailTagsQuery();
  const { createTimelineItem } = useCrmMutations();
  const updateMsg = useUpdateMessageMutation();
  const trashMsg = useTrashMessageMutation();
  const addTag = useAddTagToMessageMutation();
  const removeTag = useRemoveTagFromMessageMutation();
  const markEmail = useMarkEmailMutation();
  const qc = useQueryClient();
  const { data: crmData } = useCrmEntities(undefined, { pageSize: 100 });
  const crmEntities = crmData?.rows ?? [];

  const [showTagPicker, setShowTagPicker] = React.useState(false);
  const [showMarkPicker, setShowMarkPicker] = React.useState(false);
  const [markSearch, setMarkSearch] = React.useState("");
  const markPickerRef = React.useRef<HTMLDivElement>(null);
  const [showAllHeaders, setShowAllHeaders] = React.useState(false);
  const [showTaskModal, setShowTaskModal] = React.useState(false);
  const [internalNoteInput, setInternalNoteInput] = React.useState("");
  const [showNoteInput, setShowNoteInput] = React.useState(false);
  const [showReminderForm, setShowReminderForm] = React.useState(false);
  const [aiReplySuggestion, setAiReplySuggestion] = React.useState<string | null>(null);
  const [aiReplyLoading, setAiReplyLoading] = React.useState(false);
  const [aiReplyCopied, setAiReplyCopied] = React.useState(false);
  const aiChat = useAiAssistantChatMutation();
  const createLead = useCreateCrmLeadMutation();
  const [reminderAt, setReminderAt] = React.useState(() =>
    format(new Date(Date.now() + 24 * 60 * 60 * 1000), "yyyy-MM-dd'T'HH:mm"),
  );

  const tagPickerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (tagPickerRef.current && !tagPickerRef.current.contains(e.target as Node)) {
        setShowTagPicker(false);
      }
      if (markPickerRef.current && !markPickerRef.current.contains(e.target as Node)) {
        setShowMarkPicker(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (!messageId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-muted/40">
          <MoreHorizontal className="size-6 text-muted-foreground/30" />
        </div>
        <p className="text-sm text-muted-foreground">Select an email to read</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-6">
        <Skeleton className="h-6 w-3/4 rounded-lg" />
        <Skeleton className="h-4 w-1/2 rounded-lg" />
        <Skeleton className="h-4 w-1/3 rounded-lg" />
        <Skeleton className="mt-4 h-64 w-full rounded-lg" />
      </div>
    );
  }

  if (!message) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-center">
        <div className="max-w-sm space-y-3">
          <p className="text-sm font-medium text-foreground">
            Message could not be loaded
          </p>
          {isError && (
            <p className="text-xs text-muted-foreground">
              {apiErrorMessage(error)}
            </p>
          )}
          <Button
            size="sm"
            variant="outline"
            className="h-8"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Loading..." : "Try again"}
          </Button>
        </div>
      </div>
    );
  }

  const messageTags = message.tags ?? [];
  const availableTags = allTags.filter(
    (t) => !messageTags.some((mt) => mt.id === t.id),
  );
  const isDraft = message.folder === "DRAFT";

  function toggleStar() {
    updateMsg.mutate({ messageId: message!.id, data: { isStarred: !message!.isStarred } });
  }

  function togglePin() {
    updateMsg.mutate({ messageId: message!.id, data: { isPinned: !message!.isPinned } });
  }

  function handleArchive() {
    updateMsg.mutate(
      { messageId: message!.id, data: { folder: "ARCHIVE" } },
      {
        onSuccess: () => {
          addToast({ title: "Archived", color: "success" });
          onClose();
        },
      },
    );
  }

  function handleTrash() {
    trashMsg.mutate(message!.id, {
      onSuccess: () => {
        addToast({ title: "Moved to Trash", color: "default" });
        onClose();
      },
    });
  }

  function handleSetStatus(status: "OPEN" | "IN_PROGRESS" | "CLOSED") {
    updateMsg.mutate({ messageId: message!.id, data: { status } });
  }

  function togglePrivate() {
    const isCurrentlyPrivate = message!.isPrivate;
    updateMsg.mutate(
      { messageId: message!.id, data: { isPrivate: !isCurrentlyPrivate } },
      {
        onSuccess: () =>
          addToast({
            title: isCurrentlyPrivate
              ? "Email made visible"
              : "Email marked private",
            color: "success",
          }),
      },
    );
  }

  function handleAddTag(tagId: string) {
    addTag.mutate({ messageId: message!.id, tagId });
    setShowTagPicker(false);
  }

  function handleRemoveTag(tagId: string) {
    removeTag.mutate({ messageId: message!.id, tagId });
  }

  function handleSaveNote() {
    if (!internalNoteInput.trim()) return;
    updateMsg.mutate(
      { messageId: message!.id, data: { internalNote: internalNoteInput.trim() } },
      {
        onSuccess: () => {
          addToast({ title: "Note saved", color: "success" });
          setShowNoteInput(false);
          setInternalNoteInput("");
        },
      },
    );
  }

  function handleCreateReminder() {
    if (!message?.crmEntityId || !reminderAt) return;
    const dueDate = parseDatetimeLocalToIso(reminderAt);
    createTimelineItem.mutate(
      {
        entityId: message.crmEntityId,
        type: "TASK",
        title: `Follow up: ${message.subject || "(no subject)"}`,
        description: `Email follow-up reminder for ${message.fromName ?? message.fromAddress}.`,
        dueDate,
        status: "OPEN",
        metadata: {
          ...COMM_META.reminder,
          sourceEmailMessageId: message.id,
          source: "email_center",
        },
      },
      {
        onSuccess: () => {
          addToast({ title: "Email reminder added", color: "success" });
          setShowReminderForm(false);
        },
        onError: (err) =>
          addToast({ title: apiErrorMessage(err), color: "danger" }),
      },
    );
  }

  async function handleAiReply() {
    if (!message || aiReplyLoading) return;
    setAiReplyLoading(true);
    setAiReplySuggestion(null);
    try {
      const emailContext = [
        `Subject: ${message.subject}`,
        `From: ${message.fromName ?? message.fromAddress}`,
        `Body: ${(message.bodyText ?? "").slice(0, 1500)}`,
      ].join("\n");
      const result = await aiChat.mutateAsync({
        message: `Write a professional email reply for this email. Return only the reply body text, no subject line:\n\n${emailContext}`,
        pageKey: "email_center",
      });
      setAiReplySuggestion(normalizeAiReplySuggestion(result.answer));
    } catch {
      addToast({ title: "AI reply failed", color: "danger" });
    } finally {
      setAiReplyLoading(false);
    }
  }

  function copyAiReply() {
    if (!aiReplySuggestion) return;
    void navigator.clipboard.writeText(aiReplySuggestion);
    setAiReplyCopied(true);
    setTimeout(() => setAiReplyCopied(false), 2000);
  }

  function handleCreateLead() {
    if (!message) return;
    const fromAddress = message.fromAddress ?? "";
    const fromName = message.fromName?.trim() ?? "";
    const [firstName, ...rest] = fromName ? fromName.split(" ") : [""];
    const lastName = rest.join(" ") || undefined;
    createLead.mutate(
      {
        title: fromName || fromAddress,
        firstName: firstName || undefined,
        lastName,
        email: fromAddress || undefined,
        source: "email_center",
        notes: `Created from email: ${message.subject ?? "(no subject)"}`,
      },
      {
        onSuccess: () => {
          addToast({ title: "Lead created", description: fromName || fromAddress, color: "success" });
          void qc.invalidateQueries({ queryKey: ["email-center", "messages", message.id] });
          void qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
        },
        onError: (err) =>
          addToast({ title: apiErrorMessage(err), color: "danger" }),
      },
    );
  }

  const receivedDateLabel = formatEmailDateTime(message.receivedAt);

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border/40 bg-background px-3 py-2">
        {isDraft ? (
          <Button
            size="sm"
            className="h-8 gap-1.5 bg-[#6366F1] text-xs text-white hover:bg-[#4F52D9]"
            onClick={() => onEditDraft(message.id)}
          >
            <FileText className="size-3.5" />
            Edit draft
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              className="h-8 gap-1.5 bg-[#6366F1] text-xs text-white hover:bg-[#4F52D9]"
              onClick={() => onReply(message.id)}
            >
              <Reply className="size-3.5" />
              Reply
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
              onClick={() => onReplyAll(message.id)}
            >
              Reply all
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
              onClick={() => onForward(message.id)}
            >
              <Forward className="size-3.5" />
              Forward
            </Button>
          </>
        )}

        <div className="mx-0.5 h-4 w-px bg-border/60" />

        <Tooltip content={message.isStarred ? "Unstar" : "Star"}>
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={toggleStar}>
            <Star
              className={cn(
                "size-4",
                message.isStarred ? "fill-amber-400 stroke-amber-400" : "text-muted-foreground",
              )}
            />
          </Button>
        </Tooltip>

        <Tooltip content={message.isPinned ? "Unpin" : "Pin"}>
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={togglePin}>
            <Pin
              className={cn(
                "size-4",
                message.isPinned ? "text-amber-500" : "text-muted-foreground",
              )}
            />
          </Button>
        </Tooltip>

        <Tooltip content="Archive">
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={handleArchive}>
            <Archive className="size-4 text-muted-foreground" />
          </Button>
        </Tooltip>

        <Tooltip content="Move to Trash">
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={handleTrash}>
            <Trash2 className="size-4 text-muted-foreground" />
          </Button>
        </Tooltip>

        <div className="mx-0.5 h-4 w-px bg-border/60" />

        <Tooltip content="Create task from this email">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-[#6366F1]"
            onClick={() => setShowTaskModal(true)}
          >
            <CheckSquare className="size-3.5" />
            Task
          </Button>
        </Tooltip>

        <Tooltip
          content={
            message.crmEntityId
              ? "Add follow-up reminder"
              : "Map this email to a client before adding a reminder"
          }
        >
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-[#6366F1]"
            onClick={() => setShowReminderForm((v) => !v)}
            disabled={!message.crmEntityId}
          >
            <Bell className="size-3.5" />
            Reminder
          </Button>
        </Tooltip>

        <Tooltip content="Add internal note">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0"
            onClick={() => setShowNoteInput((v) => !v)}
          >
            <StickyNote className="size-4 text-muted-foreground" />
          </Button>
        </Tooltip>

        <Tooltip content={message.isPrivate ? "Make visible" : "Mark private"}>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 px-2 text-xs text-muted-foreground"
            onClick={togglePrivate}
          >
            {message.isPrivate ? (
              <Lock className="size-3.5 text-amber-500" />
            ) : (
              <LockOpen className="size-3.5" />
            )}
            {message.isPrivate ? "Private" : "Public"}
          </Button>
        </Tooltip>

        {/* MARK button */}
        <div className="relative" ref={markPickerRef}>
          <Tooltip content="Mark email (link to entity)">
            <Button
              size="sm"
              variant="ghost"
              className={cn(
                "h-8 gap-1 px-2 text-xs",
                message.markedEntityId
                  ? "text-indigo-600 dark:text-indigo-400"
                  : "text-muted-foreground",
              )}
              onClick={() => setShowMarkPicker((p) => !p)}
            >
              <Bookmark className={cn("size-3.5", message.markedEntityId && "fill-current")} />
              {message.markLabel ?? (message.markedEntityId ? "Marked" : "Mark")}
            </Button>
          </Tooltip>
          {showMarkPicker && (
            <div className="absolute left-0 top-10 z-50 w-64 rounded-xl border border-border/60 bg-popover p-2 shadow-lg">
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase text-muted-foreground">
                Mark as
              </p>
              <input
                className="mb-2 w-full rounded-lg border border-border/50 bg-background px-2 py-1.5 text-xs outline-none focus:border-indigo-400/60"
                placeholder="Search clients…"
                value={markSearch}
                onChange={(e) => setMarkSearch(e.target.value)}
              />
              <div className="max-h-48 overflow-y-auto">
                {message.markedEntityId && (
                  <button
                    className="mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      markEmail.mutate({ messageId: message.id, markedEntityId: null, markLabel: null });
                      setShowMarkPicker(false);
                    }}
                  >
                    <X className="size-3" /> Remove mark
                  </button>
                )}
                {crmEntities
                  .filter((e) =>
                    !markSearch.trim() ||
                    e.entityName.toLowerCase().includes(markSearch.toLowerCase()),
                  )
                  .slice(0, 15)
                  .map((e) => (
                    <button
                      key={e.id}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-muted"
                      onClick={() => {
                        markEmail.mutate({ messageId: message.id, markedEntityId: e.id, markLabel: e.entityName });
                        setShowMarkPicker(false);
                        setMarkSearch("");
                      }}
                    >
                      <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700">
                        {e.entityName[0]?.toUpperCase()}
                      </div>
                      <span className="truncate">{e.entityName}</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        <Button
          size="sm"
          variant="ghost"
          className={cn(
            "h-8 gap-1 px-2 text-xs transition",
            aiReplySuggestion
              ? "bg-violet-500/10 text-violet-600 dark:text-violet-300"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => void handleAiReply()}
          disabled={aiReplyLoading}
          title="Generate AI reply"
        >
          {aiReplyLoading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Sparkles className="size-3.5" />
          )}
          AI Reply
        </Button>

        <Dropdown>
          <DropdownTrigger>
            <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-xs">
              <StatusIcon status={message.status} />
              {statusLabel(message.status)}
              <ChevronDown className="size-3" />
            </Button>
          </DropdownTrigger>
          <DropdownMenu
            onAction={(key) => handleSetStatus(key as "OPEN" | "IN_PROGRESS" | "CLOSED")}
          >
            <DropdownItem key="OPEN">Open</DropdownItem>
            <DropdownItem key="IN_PROGRESS">In Progress</DropdownItem>
            <DropdownItem key="CLOSED">Closed</DropdownItem>
          </DropdownMenu>
        </Dropdown>

        <div className="relative" ref={tagPickerRef}>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0"
            onClick={() => setShowTagPicker((p) => !p)}
          >
            <Tag className="size-4 text-muted-foreground" />
          </Button>
          {showTagPicker && (
            <div className="absolute left-0 top-10 z-50 min-w-48 rounded-xl border border-border/60 bg-popover p-2 shadow-lg">
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase text-muted-foreground">
                Add tag
              </p>
              {availableTags.length === 0 ? (
                <p className="px-2 py-1 text-xs text-muted-foreground">All tags applied</p>
              ) : (
                availableTags.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleAddTag(t.id)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted"
                  >
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                    {t.name}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="ml-auto">
          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <h2 className="text-xl font-semibold leading-tight text-foreground">
          {message.subject}
        </h2>

        {(messageTags.length > 0 || message.isPrivate) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.isPrivate ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                <Lock className="size-3" />
                Private
              </span>
            ) : null}
            {messageTags.map((t) => (
              <span
                key={t.id}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                style={{ backgroundColor: t.color }}
              >
                {t.name}
                <button onClick={() => handleRemoveTag(t.id)} className="ml-0.5 opacity-70 hover:opacity-100">
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Sender card */}
        <div className="mt-4 rounded-xl border border-border/40 bg-muted/30 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <SenderAvatar name={message.fromName ?? message.fromAddress} />
              <div>
                <p className="text-sm font-semibold">
                  {message.fromName ?? message.fromAddress}
                </p>
                {message.fromName && (
                  <p className="text-xs text-muted-foreground">{message.fromAddress}</p>
                )}
                {showAllHeaders && (
                  <div className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                    <div>
                      <span className="font-medium">To:</span> {message.toAddresses.join(", ")}
                    </div>
                    {message.ccAddresses.length > 0 && (
                      <div>
                        <span className="font-medium">CC:</span> {message.ccAddresses.join(", ")}
                      </div>
                    )}
                  </div>
                )}
                {!message.crmEntityId && (
                  <button
                    type="button"
                    onClick={handleCreateLead}
                    disabled={createLead.isPending}
                    className="mt-1.5 flex items-center gap-1 rounded-md bg-[#6366F1]/10 px-2 py-0.5 text-[11px] font-medium text-[#6366F1] transition hover:bg-[#6366F1]/20 disabled:opacity-50"
                  >
                    {createLead.isPending ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <UserPlus className="size-3" />
                    )}
                    Create Lead
                  </button>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-xs text-muted-foreground">
                {receivedDateLabel}
              </span>
              <button
                onClick={() => setShowAllHeaders((v) => !v)}
                className="text-[10px] text-muted-foreground hover:text-foreground"
              >
                {showAllHeaders ? "Less" : "Details"}
              </button>
            </div>
          </div>
        </div>

        {showReminderForm && (
          <div className="mt-3 rounded-xl border border-[#6366F1]/20 bg-[#6366F1]/5 p-3">
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-56 flex-1 space-y-1 text-xs">
                <span className="font-medium text-[#6366F1]">
                  Follow-up reminder
                </span>
                <input
                  type="datetime-local"
                  className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-sm outline-none focus:border-[#6366F1]/50"
                  value={reminderAt}
                  onChange={(e) => setReminderAt(e.target.value)}
                />
              </label>
              <Button
                size="sm"
                className="h-9 bg-[#6366F1] text-white hover:bg-[#5558E3]"
                onClick={handleCreateReminder}
                disabled={!reminderAt || createTimelineItem.isPending}
              >
                {createTimelineItem.isPending ? "Saving..." : "Add reminder"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9"
                onClick={() => setShowReminderForm(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Attachments */}
        {message.hasAttachments && message.attachments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.attachments.map(
              (att: { name?: string; url?: string; fileUrl?: string }, i: number) => {
                const href = att.url ?? att.fileUrl;
                const content = (
                  <>
                    <Paperclip className="size-3.5 text-muted-foreground" />
                    <span className="max-w-32 truncate font-medium">
                      {att.name ?? "Attachment"}
                    </span>
                    {href ? (
                      <ExternalLink className="size-3 text-muted-foreground/50" />
                    ) : null}
                  </>
                );

                if (!href) {
                  return (
                    <div
                      key={i}
                      className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-2 text-xs"
                    >
                      {content}
                    </div>
                  );
                }

                return (
                  <a
                    key={i}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-2 text-xs hover:bg-muted/60"
                  >
                    {content}
                  </a>
                );
              },
            )}
          </div>
        )}

        {/* Note input */}
        {showNoteInput && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-500/30 dark:bg-amber-950/25">
            <p className="mb-2 text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
              Internal Note
            </p>
            <textarea
              className="w-full resize-none rounded-lg border border-amber-200/60 bg-transparent px-2 py-1.5 text-sm text-amber-900 outline-none placeholder:text-amber-600/40 dark:text-amber-100"
              rows={3}
              value={internalNoteInput}
              onChange={(e) => setInternalNoteInput(e.target.value)}
              placeholder="Private note for your team…"
              autoFocus
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => { setShowNoteInput(false); setInternalNoteInput(""); }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="h-7 bg-amber-500 text-xs text-white hover:bg-amber-600"
                onClick={handleSaveNote}
                disabled={!internalNoteInput.trim() || updateMsg.isPending}
              >
                Save
              </Button>
            </div>
          </div>
        )}

        {/* Existing note */}
        {message.internalNote && !showNoteInput && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-500/30 dark:bg-amber-950/25">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                Internal note
              </p>
              <button
                onClick={() => { setInternalNoteInput(message.internalNote ?? ""); setShowNoteInput(true); }}
                className="text-[10px] text-amber-600/70 hover:text-amber-700"
              >
                Edit
              </button>
            </div>
            <p className="mt-1 text-sm text-amber-900 dark:text-amber-100">
              {message.internalNote}
            </p>
          </div>
        )}

        {/* AI reply suggestion panel */}
        {aiReplySuggestion && (
          <div className="mt-4 rounded-xl border border-violet-200/60 bg-violet-50/60 p-3 dark:border-violet-800/40 dark:bg-violet-950/20">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                <Sparkles className="size-3.5" />
                AI suggested reply
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copyAiReply}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-violet-600 transition hover:bg-violet-100 dark:text-violet-300 dark:hover:bg-violet-900/40"
                >
                  {aiReplyCopied ? <Check className="size-3" /> : <Copy className="size-3" />}
                  {aiReplyCopied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onAiReplyCompose && aiReplySuggestion) {
                      onAiReplyCompose(message.id, normalizeAiReplySuggestion(aiReplySuggestion));
                    } else {
                      onReply(message.id);
                    }
                    setAiReplySuggestion(null);
                  }}
                  className="flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-violet-700"
                >
                  <Reply className="size-3" />
                  Reply with this
                </button>
                <button
                  type="button"
                  onClick={() => setAiReplySuggestion(null)}
                  className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-violet-900 dark:text-violet-100">
              {aiReplySuggestion}
            </p>
          </div>
        )}

        {/* Body */}
        <div className="mt-4">
          {message.bodyHtml ? (
            <div
              className="overflow-hidden rounded-xl border border-border/30"
              style={{ colorScheme: "light" }}
            >
              <div
                className="prose prose-sm max-w-none bg-white p-4 text-sm leading-relaxed [&_a]:text-blue-600 [&_a]:underline [&_img]:max-w-full"
                dangerouslySetInnerHTML={{ __html: message.bodyHtml }}
              />
            </div>
          ) : message.bodyText ? (
            <pre className="whitespace-pre-wrap rounded-xl border border-border/30 bg-muted/20 p-4 text-sm leading-relaxed text-foreground">
              {message.bodyText}
            </pre>
          ) : message.snippet ? (
            <div className="rounded-xl border border-border/30 bg-muted/20 p-4 text-sm text-foreground">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Preview</p>
              <p className="leading-relaxed">{message.snippet}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/60 p-8 text-center">
              <p className="text-sm text-muted-foreground">No email body content available.</p>
            </div>
          )}
        </div>

        <div className="mt-6 pb-6">
          {isDraft ? (
            <Button
              className="gap-2 bg-[#6366F1] text-white hover:bg-[#4F52D9]"
              onClick={() => onEditDraft(message.id)}
            >
              <FileText className="size-4" />
              Edit draft
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                className="gap-2 bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                onClick={() => onReply(message.id)}
              >
                <Reply className="size-4" />
                Reply
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => onReplyAll(message.id)}
              >
                Reply all
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => onForward(message.id)}
              >
                <Forward className="size-4" />
                Forward
              </Button>
            </div>
          )}
        </div>
      </div>

      {showTaskModal && (
        <TaskCreateFromEmailModal
          emailSubject={message.subject}
          emailBody={message.bodyText ?? undefined}
          onClose={() => setShowTaskModal(false)}
        />
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  if (status === "OPEN") return <Clock className="size-3.5 text-blue-500" />;
  if (status === "IN_PROGRESS") return <Loader2 className="size-3.5 text-amber-500" />;
  return <CheckCircle2 className="size-3.5 text-green-500" />;
}

function statusLabel(status: string) {
  if (status === "OPEN") return "Open";
  if (status === "IN_PROGRESS") return "In Progress";
  return "Closed";
}

function SenderAvatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const colors = [
    "bg-violet-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-rose-500",
    "bg-amber-500",
    "bg-pink-500",
  ];
  const colorIdx =
    name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) % colors.length;

  return (
    <div
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white",
        colors[colorIdx],
      )}
    >
      {initials || "?"}
    </div>
  );
}
