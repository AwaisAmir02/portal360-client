"use client";

import * as React from "react";
import {
  Bell,
  Building2,
  Calendar,
  Check,
  Copy,
  FileText,
  LayoutGrid,
  ListTodo,
  Mail,
  Sparkles,
  User,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AiAssistantRelatedRecord } from "@/hooks/use-ai-assistant";

type BubbleProps = {
  role: "user" | "assistant";
  text: string;
  relatedRecords?: AiAssistantRelatedRecord[];
  isLoading?: boolean;
  onCopy?: () => void;
  copied?: boolean;
  variant?: "default" | "welcome";
  isError?: boolean;
};

function looksLikeImage(r: AiAssistantRelatedRecord) {
  return r.mimeType?.startsWith("image/") && Boolean(r.previewUrl?.trim());
}

function TypeIcon({ type }: { type: AiAssistantRelatedRecord["type"] }) {
  const cls = "size-3.5 shrink-0 text-violet-600 dark:text-violet-400";
  switch (type) {
    case "email":
      return <Mail className={cls} />;
    case "client":
      return <Building2 className={cls} />;
    case "task":
      return <ListTodo className={cls} />;
    case "file":
      return <FileText className={cls} />;
    case "worksheet":
      return <LayoutGrid className={cls} />;
    case "meeting":
      return <Calendar className={cls} />;
    case "notification":
    case "reminder":
      return <Bell className={cls} />;
    default:
      return <FileText className={cls} />;
  }
}

export function AiAssistantMessageBubble({
  role,
  text,
  relatedRecords,
  isLoading,
  onCopy,
  copied,
  variant = "default",
  isError,
}: BubbleProps) {
  const isUser = role === "user";
  const isWelcome = !isUser && variant === "welcome";

  const bubble = (
    <div
      className={cn(
        "min-w-0 max-w-[min(100%,18.5rem)] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-md transition-shadow sm:max-w-[min(100%,21rem)]",
        isUser &&
          "rounded-tr-md bg-gradient-to-br from-[#6366F1] via-violet-600 to-[#7C3AED] text-white shadow-violet-500/25",
        !isUser &&
          !isWelcome &&
          !isError &&
          "rounded-tl-md border border-border/50 border-l-[3px] border-l-violet-500 bg-card text-foreground shadow-black/[0.04] dark:border-white/[0.08] dark:bg-zinc-900/90 dark:shadow-black/30",
        !isUser &&
          isWelcome &&
          "rounded-tl-md border border-violet-200/70 bg-gradient-to-br from-violet-50/95 via-background to-fuchsia-50/45 shadow-violet-500/15 dark:border-violet-500/25 dark:from-violet-950/55 dark:via-zinc-900/85 dark:to-fuchsia-950/35",
        !isUser &&
          isError &&
          "rounded-tl-md border border-red-200/80 bg-red-50/95 text-red-950 shadow-red-500/10 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-50",
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div
          className={cn(
            "text-[10px] font-semibold uppercase tracking-[0.14em]",
            isUser ? "text-white/85" : "text-muted-foreground",
            isWelcome && "text-violet-700 dark:text-violet-300",
            isError && "text-red-800 dark:text-red-200",
          )}
        >
          {isUser ? "You" : isError ? "Couldn’t complete" : "Assistant"}
        </div>
        {!isUser && onCopy && !isLoading ? (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={cn(
              "h-7 w-7 shrink-0 rounded-lg",
              isWelcome &&
                "text-violet-700 hover:bg-violet-500/12 hover:text-violet-900 dark:text-violet-300 dark:hover:bg-violet-500/15",
              !isWelcome &&
                !isError &&
                "text-muted-foreground hover:bg-muted hover:text-foreground",
              isError && "text-red-800 hover:bg-red-500/10 dark:text-red-200",
            )}
            onClick={onCopy}
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="size-3.5" />
            )}
          </Button>
        ) : null}
      </div>
      {isLoading ? (
        <TypingIndicator />
      ) : (
        <p className="whitespace-pre-wrap break-words">{text}</p>
      )}
      {!isUser && relatedRecords && relatedRecords.length > 0 ? (
        <div
          className={cn(
            "mt-3 space-y-2 border-t pt-3 dark:border-white/10",
            isWelcome ? "border-violet-200/55 dark:border-violet-500/25" : "border-border/50",
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Related
          </p>
          <div className="flex flex-col gap-2">
            {relatedRecords.map((r) => (
              <RelatedRecordCard key={`${r.type}-${r.id}`} record={r} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  if (isUser) {
    return (
      <div className="flex w-full justify-end gap-2">
        {bubble}
        <div
          className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-md ring-2 ring-white/35 dark:from-slate-500 dark:to-slate-700 dark:ring-white/10"
          aria-hidden
        >
          <User className="size-4" strokeWidth={2} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full justify-start gap-2">
      <div
        className={cn(
          "mt-1 flex size-8 shrink-0 items-center justify-center rounded-xl text-white shadow-md ring-2 ring-white/50 dark:ring-white/10",
          "bg-gradient-to-br from-violet-600 to-fuchsia-600",
          isError && "from-red-500 to-rose-600 ring-red-200/45 dark:ring-red-900/40",
        )}
        aria-hidden
      >
        {isError ? (
          <span className="text-xs font-bold">!</span>
        ) : (
          <Sparkles className="size-4" strokeWidth={2} />
        )}
      </div>
      {bubble}
    </div>
  );
}

function RelatedRecordCard({ record }: { record: AiAssistantRelatedRecord }) {
  const img = looksLikeImage(record);
  return (
    <a
      href={record.url}
      className="group flex gap-2.5 overflow-hidden rounded-xl border border-border/45 bg-muted/35 p-2.5 transition-all hover:border-violet-400/35 hover:bg-muted/55 dark:border-white/[0.06] dark:bg-white/[0.04] dark:hover:border-violet-500/25 dark:hover:bg-white/[0.07]"
    >
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element -- external blob URLs
        <img
          src={record.previewUrl!}
          alt=""
          className="size-11 shrink-0 rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10"
        />
      ) : (
        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/15 to-fuchsia-500/10 ring-1 ring-violet-500/15 dark:from-violet-500/25 dark:to-fuchsia-500/15 dark:ring-violet-400/20">
          <TypeIcon type={record.type} />
        </div>
      )}
      <div className="min-w-0 flex-1 py-0.5">
        <p className="line-clamp-2 text-xs font-medium leading-snug text-foreground group-hover:text-violet-700 dark:group-hover:text-violet-300">
          {record.title}
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-[10px] font-medium capitalize text-muted-foreground">
          <TypeIcon type={record.type} />
          {record.type}
        </p>
      </div>
    </a>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-1.5 pl-0.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="inline-block size-2 rounded-full bg-gradient-to-b from-violet-400 to-fuchsia-500 motion-safe:animate-bounce"
          style={{ animationDelay: `${i * 140}ms`, animationDuration: "0.65s" }}
        />
      ))}
      <span className="ml-1 text-[11px] font-medium text-muted-foreground">Thinking…</span>
    </div>
  );
}
