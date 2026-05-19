"use client";

import { Archive, FileText, Inbox, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EmailFolder } from "@/hooks/email-center/use-email-center";

const FOLDERS: { folder: EmailFolder; label: string; icon: typeof Inbox }[] = [
  { folder: "INBOX", label: "Received", icon: Inbox },
  { folder: "SENT", label: "Sent", icon: Send },
  { folder: "DRAFT", label: "Drafts", icon: FileText },
  { folder: "ARCHIVE", label: "Archive", icon: Archive },
];

type EmailFoldersProps = {
  value: EmailFolder;
  onChange: (folder: EmailFolder) => void;
  unreadCounts?: Partial<Record<EmailFolder, number>>;
};

export function EmailFolders({
  value,
  onChange,
  unreadCounts,
}: EmailFoldersProps) {
  return (
    <div className="shrink-0 border-b border-border bg-background px-3 py-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Main folders
          </p>
          <p className="text-xs text-muted-foreground">
            Received, sent, drafts, and archive always visible here.
          </p>
        </div>
      </div>
      <div className="flex min-w-0 gap-2 overflow-x-auto">
        {FOLDERS.map(({ folder, label, icon: Icon }) => {
          const active = value === folder;
          const unread = unreadCounts?.[folder] ?? 0;

          return (
            <button
              key={folder}
              type="button"
              onClick={() => onChange(folder)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm transition",
                active
                  ? "border-primary/20 bg-primary/10 font-medium text-foreground shadow-sm"
                  : "border-border/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{label}</span>
              {unread > 0 ? (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  {unread}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
