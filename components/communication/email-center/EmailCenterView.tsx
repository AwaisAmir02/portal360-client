"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { EmailSidebar } from "./EmailSidebar";
import { EmailList } from "./EmailList";
import { EmailDetail } from "./EmailDetail";
import { ComposeModal } from "./ComposeModal";
import { AccountSetupModal } from "./AccountSetupModal";
import { TagManagerModal } from "./TagManagerModal";
import {
  useEmailAccountsQuery,
  useEmailTagsQuery,
  useSharedMailboxesQuery,
  useUnreadCountsQuery,
  type EmailFolder,
} from "@/hooks/email-center/use-email-center";
import { Button } from "@/components/ui/button";
import { PenSquare, Settings2, RefreshCw } from "lucide-react";
import { useSyncAllMutation } from "@/hooks/email-center/use-email-center";
import { addToast } from "@heroui/react";

export type EmailView =
  | { type: "folder"; folder: EmailFolder }
  | { type: "tag"; tagId: string; tagName: string }
  | { type: "shared"; mailboxId: string; mailboxName: string }
  | { type: "starred" }
  | { type: "search"; q: string }
  | { type: "scheduled" }
  | { type: "tasks" };

export function EmailCenterView() {
  // Current view selection
  const [view, setView] = React.useState<EmailView>({
    type: "folder",
    folder: "INBOX",
  });
  const [selectedMessageId, setSelectedMessageId] = React.useState<
    string | null
  >(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isComposing, setIsComposing] = React.useState(false);
  const [replyToId, setReplyToId] = React.useState<string | undefined>();
  const [showAccountSetup, setShowAccountSetup] = React.useState(false);
  const [showTagManager, setShowTagManager] = React.useState(false);

  // Data
  const accountsQuery = useEmailAccountsQuery();
  const tagsQuery = useEmailTagsQuery();
  const sharedMailboxesQuery = useSharedMailboxesQuery();
  const unreadQuery = useUnreadCountsQuery();
  const syncAll = useSyncAllMutation();

  const hasAccounts = (accountsQuery.data?.length ?? 0) > 0;

  function handleSync() {
    syncAll.mutate(undefined, {
      onSuccess: () => addToast({ title: "Sync complete", color: "success" }),
      onError: () => addToast({ title: "Sync failed", color: "danger" }),
    });
  }

  function handleReply(messageId: string) {
    setReplyToId(messageId);
    setIsComposing(true);
  }

  function handleSearch(q: string) {
    setSearchQuery(q);
    if (q.trim()) {
      setView({ type: "search", q: q.trim() });
      setSelectedMessageId(null);
    } else {
      setView({ type: "folder", folder: "INBOX" });
    }
  }

  return (
    <div className="flex h-full min-h-[520px] flex-col overflow-hidden bg-background">
      {/* Top bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/50 bg-background px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">Mailbox</span>
          {hasAccounts && (
            <span className="text-xs text-muted-foreground">
              {accountsQuery.data?.[0]?.emailAddress}
            </span>
          )}
          {!hasAccounts && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              No accounts connected
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 rounded-lg text-xs"
            onClick={handleSync}
            disabled={syncAll.isPending}
          >
            <RefreshCw
              className={cn("size-3.5", syncAll.isPending && "animate-spin")}
            />
            Sync
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 rounded-lg text-xs"
            onClick={() => setShowTagManager(true)}
          >
            <Settings2 className="size-3.5" />
            Tags
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 rounded-lg bg-[#6366F1] text-xs text-white hover:bg-[#4F52D9]"
            onClick={() => {
              setReplyToId(undefined);
              setIsComposing(true);
            }}
            disabled={!hasAccounts}
          >
            <PenSquare className="size-3.5" />
            Compose
          </Button>
        </div>
      </div>

      {/* No accounts → setup prompt */}
      {!hasAccounts && !accountsQuery.isLoading && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-[#6366F1]/10 text-[#6366F1]">
            <PenSquare className="size-7" />
          </div>
          <div>
            <p className="font-semibold">No email accounts connected</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Connect Gmail or Outlook to start managing emails.
            </p>
          </div>
          <Button
            className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
            onClick={() => setShowAccountSetup(true)}
          >
            Connect email account
          </Button>
        </div>
      )}

      {/* Three-panel layout */}
      {hasAccounts && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left sidebar */}
          <EmailSidebar
            view={view}
            onViewChange={(v) => {
              setView(v);
              setSelectedMessageId(null);
            }}
            accounts={accountsQuery.data ?? []}
            tags={tagsQuery.data ?? []}
            sharedMailboxes={sharedMailboxesQuery.data ?? []}
            unreadCounts={unreadQuery.data ?? {}}
            onAddAccount={() => setShowAccountSetup(true)}
            searchQuery={searchQuery}
            onSearch={handleSearch}
          />

          {/* Middle panel: email list */}
          <EmailList
            view={view}
            selectedMessageId={selectedMessageId}
            onSelectMessage={setSelectedMessageId}
          />

          {/* Right panel: email detail */}
          <EmailDetail
            messageId={selectedMessageId}
            onClose={() => setSelectedMessageId(null)}
            onReply={handleReply}
          />
        </div>
      )}

      {/* Modals */}
      {isComposing && (
        <ComposeModal
          accounts={accountsQuery.data ?? []}
          replyToMessageId={replyToId}
          onClose={() => {
            setIsComposing(false);
            setReplyToId(undefined);
          }}
        />
      )}

      {showAccountSetup && (
        <AccountSetupModal onClose={() => setShowAccountSetup(false)} />
      )}

      {showTagManager && (
        <TagManagerModal
          tags={tagsQuery.data ?? []}
          onClose={() => setShowTagManager(false)}
        />
      )}
    </div>
  );
}
