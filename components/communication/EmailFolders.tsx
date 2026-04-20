"use client";

import { Archive, FileText, Inbox, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EmailFolder } from "@/hooks/email-center/use-email-center";

const FOLDERS: { folder: EmailFolder; label: string; icon: typeof Inbox }[] = [
  { folder: "INBOX", label: "Inbox", icon: Inbox },
  { folder: "SENT", label: "Sent", icon: Send },
  { folder: "DRAFT", label: "Drafts", icon: FileText },
  { folder: "ARCHIVE", label: "Archive", icon: Archive },
];

type EmailFoldersProps = {
  value: EmailFolder;
  onChange: (folder: EmailFolder) => void;
};

export function EmailFolders({ value, onChange }: EmailFoldersProps) {
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border bg-background px-3 py-2">
      <div className="flex min-w-0 gap-1 overflow-x-auto">
        {FOLDERS.map(({ folder, label, icon: Icon }) => {
          const active = value === folder;

          return (
            <button
              key={folder}
              type="button"
              onClick={() => onChange(folder)}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-3 text-sm transition",
                active
                  ? "bg-primary/10 font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
              >
              <Icon className="size-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
