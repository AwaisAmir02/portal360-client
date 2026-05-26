"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { format, isToday, isValid, isYesterday } from "date-fns";
import {
  Star,
  Paperclip,
  Pin,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  Tag,
  Archive,
  Trash2,
  CheckSquare,
  MailOpen,
  Mail,
  Clock,
  X,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Skeleton, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, addToast } from "@heroui/react";
import {
  useEmailMessagesQuery,
  useUpdateMessageMutation,
  useBulkUpdateMessagesMutation,
  useTrashMessageMutation,
  useEmailTagsQuery,
  useAddTagToMessageMutation,
  type EmailMessageRow,
} from "@/hooks/email-center/use-email-center";
import type { EmailView } from "./EmailCenterView";

function formatEmailDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (!isValid(d)) return "";
  if (isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return "Yesterday";
  return format(d, "MMM d");
}

function EmailRowSkeleton() {
  return (
    <div className="flex items-start gap-3 border-b border-border/40 px-4 py-3">
      <Skeleton className="mt-1 h-4 w-4 rounded" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3 w-32 rounded" />
        <Skeleton className="h-3 w-full rounded" />
        <Skeleton className="h-2 w-24 rounded" />
      </div>
      <Skeleton className="h-2 w-10 rounded" />
    </div>
  );
}

function TagPill({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium text-white"
      style={{ backgroundColor: color }}
    >
      {name}
    </span>
  );
}

function StatusDot({ status }: { status: string }) {
  if (status === "OPEN")
    return <span className="size-2 rounded-full bg-blue-400 shrink-0" title="Open" />;
  if (status === "IN_PROGRESS")
    return <span className="size-2 rounded-full bg-amber-400 shrink-0" title="In Progress" />;
  if (status === "CLOSED")
    return <span className="size-2 rounded-full bg-emerald-400 shrink-0" title="Closed" />;
  return null;
}

interface EmailRowProps {
  message: EmailMessageRow;
  selected: boolean;
  checked: boolean;
  onSelect: () => void;
  onCheck: (checked: boolean) => void;
}

function EmailRow({ message, selected, checked, onSelect, onCheck }: EmailRowProps) {
  const updateMsg = useUpdateMessageMutation();

  function toggleStar(e: React.MouseEvent) {
    e.stopPropagation();
    updateMsg.mutate({ messageId: message.id, data: { isStarred: !message.isStarred } });
  }

  return (
    <div
      onClick={onSelect}
      className={cn(
        "group relative flex cursor-pointer items-start gap-3 border-b border-border/40 px-4 py-3 transition-all hover:bg-muted/40",
        selected && "bg-[#6366F1]/8 hover:bg-[#6366F1]/10",
        !message.isRead && !selected && "bg-white dark:bg-neutral-900/60",
      )}
    >
      {/* Unread indicator */}
      {!message.isRead && (
        <span className="absolute left-1.5 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-[#6366F1]" />
      )}

      {/* Checkbox — visible on hover or when checked */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "mt-0.5 transition",
          checked ? "opacity-100" : "opacity-0 group-hover:opacity-100",
        )}
      >
        <Checkbox isSelected={checked} onValueChange={onCheck} size="sm" />
      </div>

      <div className="min-w-0 flex-1">
        {/* Row 1: Sender + date */}
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={cn(
              "truncate text-sm",
              !message.isRead ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
            )}
          >
            {message.fromName ?? message.fromAddress}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <StatusDot status={message.status ?? "OPEN"} />
            <span className="text-[11px] text-muted-foreground/60">
              {formatEmailDate(message.receivedAt)}
            </span>
          </div>
        </div>

        {/* Row 2: Subject */}
        <p
          className={cn(
            "truncate text-sm",
            !message.isRead ? "font-medium text-foreground" : "text-foreground/70",
          )}
        >
          {message.subject}
        </p>

        {/* Row 3: Snippet + icons */}
        <div className="mt-0.5 flex items-center gap-2">
          <p className="flex-1 truncate text-xs text-muted-foreground">{message.snippet}</p>
          <div className="flex shrink-0 items-center gap-1">
            {message.isPinned && <Pin className="size-3 text-amber-500" />}
            {message.hasAttachments && <Paperclip className="size-3 text-muted-foreground/50" />}
          </div>
        </div>

        {/* Row 4: Tags */}
        {message.tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {message.tags.slice(0, 3).map((t) => (
              <TagPill key={t.id} name={t.name} color={t.color} />
            ))}
            {message.tags.length > 3 && (
              <span className="text-[10px] text-muted-foreground">
                +{message.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Star */}
      <button
        onClick={toggleStar}
        className={cn(
          "mt-0.5 shrink-0 transition",
          message.isStarred ? "opacity-100" : "opacity-0 group-hover:opacity-100",
        )}
      >
        <Star
          className={cn(
            "size-4",
            message.isStarred ? "fill-amber-400 stroke-amber-400" : "stroke-muted-foreground/40",
          )}
        />
      </button>
    </div>
  );
}

/* ─── Bulk action toolbar ─────────────────────────────────── */

function BulkActionBar({
  count,
  checkedIds,
  messages,
  onClear,
}: {
  count: number;
  checkedIds: Set<string>;
  messages: EmailMessageRow[];
  onClear: () => void;
}) {
  const bulkUpdate = useBulkUpdateMessagesMutation();
  const trashMsg = useTrashMessageMutation();
  const addTagMutation = useAddTagToMessageMutation();
  const { data: allTags = [] } = useEmailTagsQuery();
  const ids = [...checkedIds];

  function markRead() {
    bulkUpdate.mutate({ messageIds: ids, isRead: true });
    onClear();
  }

  function markUnread() {
    bulkUpdate.mutate({ messageIds: ids, isRead: false });
    onClear();
  }

  function archive() {
    bulkUpdate.mutate({ messageIds: ids, folder: "ARCHIVE" });
    addToast({ title: `${count} email(s) archived`, color: "success" });
    onClear();
  }

  function trash() {
    ids.forEach((id) => trashMsg.mutate(id));
    addToast({ title: `${count} email(s) moved to trash`, color: "default" });
    onClear();
  }

  function applyTag(tagId: string) {
    ids.forEach((id) => addTagMutation.mutate({ messageId: id, tagId }));
    addToast({ title: "Tag applied", color: "success" });
    onClear();
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto rounded-lg border border-[#6366F1]/30 bg-[#6366F1]/5 px-3 py-1.5">
      <span className="flex-shrink-0 min-w-6 text-center text-xs font-semibold text-[#6366F1]">
        {count}
      </span>
      <span className="flex-shrink-0 text-xs text-muted-foreground">selected</span>
      <div className="mx-1 h-3 w-px bg-border/60" />

      <button
        onClick={markRead}
        className="flex-shrink-0 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
        title="Mark as read"
      >
        <MailOpen className="size-3.5" />
        Read
      </button>
      <button
        onClick={markUnread}
        className="flex-shrink-0 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
        title="Mark as unread"
      >
        <Mail className="size-3.5" />
        Unread
      </button>

      {allTags.length > 0 && (
        <Dropdown>
          <DropdownTrigger>
            <button className="flex-shrink-0 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground">
              <Tag className="size-3.5" />
              Tag
            </button>
          </DropdownTrigger>
          <DropdownMenu aria-label="Apply tag" onAction={(key) => applyTag(key as string)}>
            {allTags.map((t) => (
              <DropdownItem key={t.id}>
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ backgroundColor: t.color }} />
                  {t.name}
                </span>
              </DropdownItem>
            ))}
          </DropdownMenu>
        </Dropdown>
      )}

      <button
        onClick={archive}
        className="flex-shrink-0 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Archive className="size-3.5" />
        Archive
      </button>
      <button
        onClick={trash}
        className="flex-shrink-0 flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-red-500/70 hover:bg-muted hover:text-red-600"
      >
        <Trash2 className="size-3.5" />
        Delete
      </button>

      <button
        onClick={onClear}
        className="ml-auto flex-shrink-0 flex size-5 items-center justify-center rounded-md hover:bg-muted"
      >
        <X className="size-3 text-muted-foreground" />
      </button>
    </div>
  );
}

/* ─── Main component ───────────────────────────────────────── */

interface EmailListProps {
  view: EmailView;
  selectedMessageId: string | null;
  onSelectMessage: (id: string) => void;
  clientEmails?: string[];
  clientLabel?: string;
}

export function EmailList({ view, selectedMessageId, onSelectMessage, clientEmails, clientLabel }: EmailListProps) {
  const [page, setPage] = React.useState(1);
  const [checkedIds, setCheckedIds] = React.useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = React.useState<"receivedAt" | "fromAddress" | "subject">(
    "receivedAt",
  );
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const PAGE_SIZE = 30;

  const params = React.useMemo(() => {
    if (view.type === "folder")
      return { folder: view.folder, page, pageSize: PAGE_SIZE, sortBy, sortDir };
    if (view.type === "tag")
      return { tagId: view.tagId, page, pageSize: PAGE_SIZE, sortBy, sortDir };
    if (view.type === "shared")
      return { sharedMailboxId: view.mailboxId, page, pageSize: PAGE_SIZE, sortBy, sortDir };
    if (view.type === "starred")
      return { starredOnly: true as const, page, pageSize: PAGE_SIZE, sortBy, sortDir };
    if (view.type === "search")
      return { q: view.q, page, pageSize: PAGE_SIZE, sortBy, sortDir };
    if (view.type === "scheduled")
      return { folder: "DRAFT" as const, page, pageSize: PAGE_SIZE };
    if (view.type === "tasks")
      return { folder: "INBOX" as const, page, pageSize: PAGE_SIZE, sortBy, sortDir };
    return { page, pageSize: PAGE_SIZE, sortBy, sortDir };
  }, [view, page, sortBy, sortDir]);

  const { data, isLoading, isFetching } = useEmailMessagesQuery(params);
  const bulkUpdate = useBulkUpdateMessagesMutation();

  React.useEffect(() => {
    setPage(1);
    setCheckedIds(new Set());
  }, [view]);

  const rawMessages = Array.isArray(data?.data) ? data.data : [];
  const totalPages = data?.totalPages ?? 1;
  const unreadCount = data?.unreadCount ?? 0;

  const messages = React.useMemo(() => {
    if (!clientEmails || clientEmails.length === 0) return rawMessages;
    const normalised = clientEmails.map((e) => e.toLowerCase().trim());
    return rawMessages.filter(
      (m) =>
        normalised.includes(m.fromAddress.toLowerCase()) ||
        m.toAddresses.some((t) => normalised.includes(t.toLowerCase())),
    );
  }, [rawMessages, clientEmails]);

  function toggleCheck(id: string, val: boolean) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (val) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(val: boolean) {
    if (val) setCheckedIds(new Set(messages.map((m) => m.id)));
    else setCheckedIds(new Set());
  }

  // Reset page when client filter changes
  React.useEffect(() => { setPage(1); }, [clientEmails]);

  const viewLabel = React.useMemo(() => {
    if (view.type === "folder") {
      const map: Record<string, string> = {
        INBOX: "Inbox",
        SENT: "Sent",
        DRAFT: "Drafts",
        TRASH: "Trash",
        SPAM: "Spam",
        ARCHIVE: "Archive",
      };
      return map[view.folder] ?? view.folder;
    }
    if (view.type === "tag") return `#${view.tagName}`;
    if (view.type === "shared") return view.mailboxName;
    if (view.type === "starred") return "Starred";
    if (view.type === "search") return `"${view.q}"`;
    if (view.type === "scheduled") return "Scheduled";
    if (view.type === "tasks") return "Tasks";
    return "Messages";
  }, [view]);

  const allChecked = checkedIds.size > 0 && checkedIds.size === messages.length;

  return (
    <div className="flex w-[360px] shrink-0 flex-col border-r border-border/50 bg-background">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-2 border-b border-border/40 bg-background px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Checkbox
            isSelected={allChecked}
            isIndeterminate={checkedIds.size > 0 && !allChecked}
            onValueChange={toggleAll}
            size="sm"
          />
          <span className="text-sm font-semibold">{viewLabel}</span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#6366F1] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
          {isFetching && !isLoading && (
            <Loader2 className="size-3 animate-spin text-muted-foreground" />
          )}
          {view.type !== "scheduled" && (
            <Dropdown>
              <DropdownTrigger>
                <button className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground">
                  <ArrowUpDown className="size-3.5" />
                  Sort
                </button>
              </DropdownTrigger>
              <DropdownMenu
                aria-label="Sort emails"
                onAction={(key) => {
                  const [nextBy, nextDir] = String(key).split(":") as [
                    "receivedAt" | "fromAddress" | "subject",
                    "asc" | "desc",
                  ];
                  setSortBy(nextBy);
                  setSortDir(nextDir);
                  setPage(1);
                }}
              >
                <DropdownItem key="receivedAt:desc">Newest first</DropdownItem>
                <DropdownItem key="receivedAt:asc">Oldest first</DropdownItem>
                <DropdownItem key="fromAddress:asc">Sender A-Z</DropdownItem>
                <DropdownItem key="fromAddress:desc">Sender Z-A</DropdownItem>
                <DropdownItem key="subject:asc">Subject A-Z</DropdownItem>
                <DropdownItem key="subject:desc">Subject Z-A</DropdownItem>
              </DropdownMenu>
            </Dropdown>
          )}
        </div>

        {checkedIds.size > 0 && (
          <BulkActionBar
            count={checkedIds.size}
            checkedIds={checkedIds}
            messages={messages}
            onClear={() => setCheckedIds(new Set())}
          />
        )}
      </div>

      {/* Client filter banner */}
      {clientEmails && clientEmails.length > 0 && (
        <div className="flex shrink-0 items-center gap-2 border-b border-amber-200/60 bg-amber-50/60 px-4 py-1.5 dark:border-amber-900/40 dark:bg-amber-950/20">
          <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
          <span className="flex-1 truncate text-[11px] text-amber-700 dark:text-amber-300">
            Filtered by{clientLabel ? ` "${clientLabel}"` : " client"} · {messages.length} email{messages.length !== 1 ? "s" : ""}
          </span>
        </div>
      )}

      {/* Email rows */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => <EmailRowSkeleton key={i} />)
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Inbox className="size-10 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              {view.type === "search" ? "No results found" : "Nothing here yet"}
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <EmailRow
              key={msg.id}
              message={msg}
              selected={msg.id === selectedMessageId}
              checked={checkedIds.has(msg.id)}
              onSelect={() => onSelectMessage(msg.id)}
              onCheck={(v) => toggleCheck(msg.id, v)}
            />
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex shrink-0 items-center justify-between border-t border-border/40 px-4 py-2">
          <span className="text-[11px] text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="size-7 p-0"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="size-7 p-0"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
