"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { EmailSidebar } from "./EmailSidebar";
import { EmailList } from "./EmailList";
import { EmailDetail } from "./EmailDetail";
import { ComposeModal } from "./ComposeModal";
import { AccountSetupModal } from "./AccountSetupModal";
import { TagManagerModal } from "./TagManagerModal";
import { EmailRulesModal } from "./EmailRulesModal";
import { SharedMailboxManagerModal } from "./SharedMailboxManagerModal";
import { ScheduledEmailPanel } from "./ScheduledEmailPanel";
import { SignatureManagerModal } from "./SignatureManagerModal";
import {
  useEmailAccountsQuery,
  useEmailTagsQuery,
  useSharedMailboxesQuery,
  useUnreadCountsQuery,
  type EmailFolder,
} from "@/hooks/email-center/use-email-center";
import { Button } from "@/components/ui/button";
import {
  PenSquare,
  Settings2,
  RefreshCw,
  Workflow,
  Users,
  PenLine,
  Mail,
  Inbox,
  AlertCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

type ComposeState =
  | { mode: "new" }
  | { mode: "reply"; messageId: string }
  | { mode: "replyAll"; messageId: string }
  | { mode: "forward"; messageId: string }
  | { mode: "draft"; messageId: string };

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
  const [composeState, setComposeState] = React.useState<ComposeState | null>(
    null,
  );
  const [showAccountSetup, setShowAccountSetup] = React.useState(false);
  const [showTagManager, setShowTagManager] = React.useState(false);
  const [showRulesModal, setShowRulesModal] = React.useState(false);
  const [showSharedMailboxManager, setShowSharedMailboxManager] =
    React.useState(false);
  const [showSignatureManager, setShowSignatureManager] = React.useState(false);

  // Data
  const accountsQuery = useEmailAccountsQuery();
  const tagsQuery = useEmailTagsQuery();
  const sharedMailboxesQuery = useSharedMailboxesQuery();
  const unreadQuery = useUnreadCountsQuery();
  const syncAll = useSyncAllMutation();

  const accounts = accountsQuery.data ?? [];
  const sharedMailboxes = sharedMailboxesQuery.data ?? [];
  const hasAccounts = accounts.length > 0;
  const inboxUnread = unreadQuery.data?.INBOX ?? 0;
  const erroredAccounts = accounts.filter((account) => account.status === "ERROR");

  function handleSync() {
    syncAll.mutate(undefined, {
      onSuccess: () => addToast({ title: "Sync complete", color: "success" }),
      onError: () => addToast({ title: "Sync failed", color: "danger" }),
    });
  }

  function openCompose(nextState: ComposeState) {
    setComposeState(nextState);
  }

  function handleReply(messageId: string) {
    openCompose({ mode: "reply", messageId });
  }

  function handleReplyAll(messageId: string) {
    openCompose({ mode: "replyAll", messageId });
  }

  function handleForward(messageId: string) {
    openCompose({ mode: "forward", messageId });
  }

  function handleEditDraft(messageId: string) {
    openCompose({ mode: "draft", messageId });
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
    <div className="flex h-full min-h-[520px] flex-col overflow-hidden bg-muted/20 p-4">
      <Card className="shrink-0 rounded-[28px] border-border/60 bg-card/95 shadow-sm">
        <CardHeader className="gap-4 border-b border-border/60 pb-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                  Communication Center
                </Badge>
                {hasAccounts ? (
                  <Badge variant="secondary" className="rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    {accounts.length} mailbox{accounts.length === 1 ? "" : "es"} connected
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300">
                    No mailbox connected
                  </Badge>
                )}
                {erroredAccounts.length > 0 ? (
                  <Badge variant="destructive" className="rounded-full">
                    {erroredAccounts.length} needs attention
                  </Badge>
                ) : null}
              </div>
              <div>
                <CardTitle className="text-2xl font-semibold tracking-tight">Email workspace</CardTitle>
                <CardDescription>
                  Connected inboxes, shared mailboxes, rules, signatures, and scheduled sends in one place.
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 rounded-xl text-xs"
                onClick={handleSync}
                disabled={syncAll.isPending || !hasAccounts}
              >
                <RefreshCw
                  className={cn("size-3.5", syncAll.isPending && "animate-spin")}
                />
                Sync
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 rounded-xl text-xs"
                onClick={() => setShowTagManager(true)}
              >
                <Settings2 className="size-3.5" />
                Tags
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 rounded-xl text-xs"
                onClick={() => setShowRulesModal(true)}
              >
                <Workflow className="size-3.5" />
                Rules
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 rounded-xl text-xs"
                onClick={() => setShowSharedMailboxManager(true)}
              >
                <Users className="size-3.5" />
                Shared
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 rounded-xl text-xs"
                onClick={() => setShowSignatureManager(true)}
              >
                <PenLine className="size-3.5" />
                Signatures
              </Button>
              <Button
                size="sm"
                className="h-9 gap-1.5 rounded-xl bg-[#6366F1] px-4 text-xs text-white hover:bg-[#4F52D9]"
                onClick={() => {
                  openCompose({ mode: "new" });
                }}
                disabled={!hasAccounts}
              >
                <PenSquare className="size-3.5" />
                Compose
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pb-4 pt-0">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                <Mail className="size-3.5" />
                Connected mailboxes
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">{accounts.length}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Gmail and Outlook inboxes available to this workspace.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                <Users className="size-3.5" />
                Shared mailboxes
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">{sharedMailboxes.length}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Internal and client-facing shared inboxes configured here.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/30 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                <Inbox className="size-3.5" />
                Inbox unread
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">{inboxUnread}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                New items waiting in the main inbox view.
              </p>
            </div>
          </div>

          {hasAccounts ? (
            <div className="flex flex-wrap gap-2">
              {accounts.map((account) => (
                <div
                  key={account.id}
                  className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-border/60 bg-background px-3 py-2"
                >
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/10 text-[11px] font-bold text-[#6366F1]">
                    {account.provider === "GMAIL" ? "G" : account.provider === "OUTLOOK" ? "O" : "M"}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {account.displayName ?? account.emailAddress}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{account.emailAddress}</p>
                  </div>
                  {account.isDefault ? <Badge variant="outline">Default</Badge> : null}
                  {account.status === "ERROR" ? (
                    <Badge variant="destructive" className="gap-1">
                      <AlertCircle className="size-3" />
                      Error
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                      Active
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* No accounts → setup prompt */}
      {!hasAccounts && !accountsQuery.isLoading && (
        <div className="flex flex-1 items-center justify-center py-4">
          <Card className="w-full max-w-3xl rounded-[28px] border-border/60 bg-card/95 shadow-sm">
            <CardContent className="flex flex-col items-center gap-5 px-8 py-10 text-center">
              <div className="flex size-16 items-center justify-center rounded-3xl bg-[#6366F1]/10 text-[#6366F1]">
                <Mail className="size-7" />
              </div>
              <div className="space-y-2">
                <p className="text-xl font-semibold text-foreground">Connect your first mailbox</p>
                <p className="text-sm text-muted-foreground">
                  Add Gmail or Outlook to start syncing emails, drafts, tags, shared mailboxes, and scheduled sends.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Badge variant="outline">Gmail</Badge>
                <Badge variant="outline">Outlook</Badge>
                <Badge variant="outline">Shared inboxes</Badge>
                <Badge variant="outline">Rules and tags</Badge>
              </div>
              <Button
                className="h-10 rounded-xl bg-[#6366F1] px-5 text-white hover:bg-[#4F52D9]"
                onClick={() => setShowAccountSetup(true)}
              >
                Connect email account
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Three-panel layout */}
      {hasAccounts && (
        <div className="mt-4 flex min-h-0 flex-1 overflow-hidden rounded-[28px] border border-border/60 bg-card/95 shadow-sm">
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
          {view.type === "scheduled" ? (
            <ScheduledEmailPanel />
          ) : (
            <>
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
                onReplyAll={handleReplyAll}
                onForward={handleForward}
                onEditDraft={handleEditDraft}
              />
            </>
          )}
        </div>
      )}

      {/* Modals */}
      {composeState && (
        <ComposeModal
          accounts={accountsQuery.data ?? []}
          mode={composeState.mode}
          sourceMessageId={
            composeState.mode === "new" ? undefined : composeState.messageId
          }
          onClose={() => {
            setComposeState(null);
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

      {showRulesModal && (
        <EmailRulesModal onClose={() => setShowRulesModal(false)} />
      )}

      {showSharedMailboxManager && (
        <SharedMailboxManagerModal
          onClose={() => setShowSharedMailboxManager(false)}
        />
      )}

      {showSignatureManager && (
        <SignatureManagerModal
          onClose={() => setShowSignatureManager(false)}
        />
      )}
    </div>
  );
}
