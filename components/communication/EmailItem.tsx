"use client";

import { format, isToday, isValid, isYesterday } from "date-fns";
import { Lock, Paperclip, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EmailMessageRow } from "@/hooks/email-center/use-email-center";

function formatEmailTime(value: string) {
  const date = new Date(value);
  if (!isValid(date)) return "";
  if (isToday(date)) return format(date, "h:mm a");
  if (isYesterday(date)) return "Yesterday";
  return format(date, "MMM d");
}

type EmailItemProps = {
  message: EmailMessageRow;
  selected: boolean;
  onSelect: () => void;
};

export function EmailItem({ message, selected, onSelect }: EmailItemProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full gap-2 border-b border-border px-3 py-2 text-left transition hover:bg-muted/60",
        selected && "bg-primary/10 hover:bg-primary/10",
        !message.isRead && "bg-background",
      )}
    >
      <span
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          !message.isRead ? "bg-primary" : "bg-transparent",
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center justify-between gap-2">
          <span
            className={cn(
              "truncate text-sm",
              !message.isRead ? "font-semibold" : "font-medium",
            )}
          >
            {message.fromName || message.fromAddress}
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">
            {formatEmailTime(message.receivedAt)}
          </span>
        </span>
        <span
          className={cn(
            "mt-0.5 block truncate text-sm",
            !message.isRead ? "font-medium text-foreground" : "text-foreground/80",
          )}
        >
          {message.subject || "(no subject)"}
        </span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <span className="truncate">{message.snippet || "No preview"}</span>
          {message.hasAttachments ? <Paperclip className="size-3 shrink-0" /> : null}
          {message.isStarred ? (
            <Star className="size-3 shrink-0 fill-amber-400 stroke-amber-400" />
          ) : null}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {message.account.displayName || message.account.emailAddress}
          </span>
          {message.crmEntityId ? (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
              Client linked
            </span>
          ) : null}
          {message.isPrivate ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
              <Lock className="size-3" />
              Private
            </span>
          ) : null}
          {message.tags.slice(0, 2).map((tag) => (
            <span
              key={tag.id}
              className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white"
              style={{ backgroundColor: tag.color || "#6366F1" }}
            >
              {tag.name}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}
