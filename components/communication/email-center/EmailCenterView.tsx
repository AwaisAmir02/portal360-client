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
import { TemplateManagerModal } from "./TemplateManagerModal";
import {
  useEmailAccountsQuery,
  useEmailTagsQuery,
  useSharedMailboxesQuery,
  useUnreadCountsQuery,
  useSyncAllMutation,
  emailCenterQK,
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
  AlertCircle,
  FileText,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { addToast } from "@heroui/react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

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

type EmailCenterViewProps = {
  selectedClientId?: string | null;
  clientEmails?: string[];
  clientLabel?: string | null;
};

export function EmailCenterView({ selectedClientId, clientEmails, clientLabel }: EmailCenterViewProps = {}) {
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
  const [composePrefillBody, setComposePrefillBody] = React.useState<string | undefined>();
  const [showAccountSetup, setShowAccountSetup] = React.useState(false);
  const [showTagManager, setShowTagManager] = React.useState(false);
  const [showRulesModal, setShowRulesModal] = React.useState(false);
  const [showSharedMailboxManager, setShowSharedMailboxManager] =
    React.useState(false);
  const [showSignatureManager, setShowSignatureManager] = React.useState(false);
  const [showTemplateManager, setShowTemplateManager] = React.useState(false);

  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const connectResultHandledRef = React.useRef(false);
  const recentConnectRef = React.useRef<number | null>(null);

  // Data
  const accountsQuery = useEmailAccountsQuery();
  const tagsQuery = useEmailTagsQuery();
  const sharedMailboxesQuery = useSharedMailboxesQuery();
  const unreadQuery = useUnreadCountsQuery();
  const syncAll = useSyncAllMutation();

  const accounts = accountsQuery.data ?? [];
  const hasAccounts = accounts.length > 0;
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
    setComposePrefillBody(undefined);
    openCompose({ mode: "reply", messageId });
  }

  function handleAiReplyCompose(messageId: string, body: string) {
    setComposePrefillBody(body);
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

  React.useEffect(() => {
    if (connectResultHandledRef.current) return;
    const provider = searchParams?.get("connect_result");
    const result = searchParams?.get("result");
    const error = searchParams?.get("error");
    if (!provider) return;
    connectResultHandledRef.current = true;
    if (result === "success") {
      recentConnectRef.current = Date.now();
      addToast({ title: `${provider} connected`, description: "Syncing emails…", color: "success" });
      void qc.invalidateQueries({ queryKey: emailCenterQK.accounts() });
      void qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      setTimeout(() => syncAll.mutate(), 1500);
    } else {
      const msg = error ? decodeURIComponent(error) : "OAuth failed";
      addToast({ title: `Failed to connect ${provider}`, description: msg, color: "danger" });
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("connect_result");
    url.searchParams.delete("result");
    url.searchParams.delete("error");
    window.history.replaceState(null, "", url.pathname + (url.search || ""));
  }, []);

  React.useEffect(() => {
    const shouldPoll =
      syncAll.isPending ||
      (recentConnectRef.current !== null &&
        Date.now() - recentConnectRef.current < 90_000);
    if (!shouldPoll) return;
    const timer = window.setInterval(() => {
      void qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      void qc.invalidateQueries({ queryKey: emailCenterQK.accounts() });
      void qc.invalidateQueries({ queryKey: emailCenterQK.unreadCounts() });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [qc, syncAll.isPending]);

  return (
    <div className="flex h-full min-h-[520px] flex-col overflow-hidden bg-background">
      {/* ── Slim toolbar ────────────────────────────────────────────────── */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border/60 bg-background px-3 py-2">
        <span className="text-sm font-semibold text-foreground">Email</span>

        {/* Status pill */}
        {hasAccounts ? (
          <Badge variant="secondary" className="rounded-full bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300">
            {accounts.length} mailbox{accounts.length === 1 ? "" : "es"}
          </Badge>
        ) : (
          <Badge variant="secondary" className="rounded-full bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300">
            No account
          </Badge>
        )}
        {erroredAccounts.length > 0 && (
          <Badge variant="destructive" className="gap-1 rounded-full text-[10px]">
            <AlertCircle className="size-2.5" />
            {erroredAccounts.length} error{erroredAccounts.length > 1 ? "s" : ""}
          </Badge>
        )}
        {clientLabel && (
          <Badge variant="secondary" className="rounded-full bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-300">
            {clientLabel}
          </Badge>
        )}

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncAll.isPending || !hasAccounts}
            className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
            title="Sync"
          >
            <RefreshCw className={cn("size-3.5", syncAll.isPending && "animate-spin")} />
            Sync
          </button>
          <button type="button" onClick={() => setShowTagManager(true)} className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <Settings2 className="size-3.5" />
            Tags
          </button>
          <button type="button" onClick={() => setShowRulesModal(true)} className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <Workflow className="size-3.5" />
            Rules
          </button>
          <button type="button" onClick={() => setShowSharedMailboxManager(true)} className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <Users className="size-3.5" />
            Shared
          </button>
          <button type="button" onClick={() => setShowSignatureManager(true)} className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <PenLine className="size-3.5" />
            Sigs
          </button>
          <button type="button" onClick={() => setShowTemplateManager(true)} className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <FileText className="size-3.5" />
            Templates
          </button>
          {/* <button type="button" onClick={() => setShowAccountSetup(true)} className="flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <Mail className="size-3.5" />
            Accounts
          </button> */}
          <button
            type="button"
            onClick={() => openCompose({ mode: "new" })}
            disabled={!hasAccounts}
            className="flex h-7 items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 text-xs font-medium text-white transition hover:bg-[#4F52D9] disabled:opacity-40"
          >
            <PenSquare className="size-3.5" />
            Compose
          </button>
        </div>
      </div>

      {/* No accounts → setup prompt */}
      {!hasAccounts && !accountsQuery.isLoading && (
        <div className="flex flex-1 items-center justify-center">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-[#6366F1]/10 text-[#6366F1]">
              <Mail className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Connect a mailbox</p>
              <p className="text-xs text-muted-foreground">Add Gmail or Outlook to start syncing.</p>
            </div>
            <Button
              size="sm"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#4F52D9]"
              onClick={() => setShowAccountSetup(true)}
            >
              Connect account
            </Button>
          </div>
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
          {view.type === "scheduled" ? (
            <ScheduledEmailPanel />
          ) : (
            <>
              <EmailList
                view={view}
                selectedMessageId={selectedMessageId}
                onSelectMessage={setSelectedMessageId}
                clientEmails={clientEmails}
                clientLabel={clientLabel ?? undefined}
              />

              {/* Right panel: email detail */}
              <EmailDetail
                messageId={selectedMessageId}
                onClose={() => setSelectedMessageId(null)}
                onReply={handleReply}
                onReplyAll={handleReplyAll}
                onForward={handleForward}
                onEditDraft={handleEditDraft}
                onAiReplyCompose={handleAiReplyCompose}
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
          prefillBody={composeState.mode === "reply" ? composePrefillBody : undefined}
          onClose={() => {
            setComposeState(null);
            setComposePrefillBody(undefined);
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

      {showTemplateManager && (
        <TemplateManagerModal
          onClose={() => setShowTemplateManager(false)}
        />
      )}
    </div>
  );
}
