"use client";

import { format, isToday, isValid, isYesterday } from "date-fns";
import { Paperclip, Star } from "lucide-react";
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
      </span>
    </button>
  );
}
