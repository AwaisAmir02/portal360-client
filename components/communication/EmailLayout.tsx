"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Inbox, PenSquare, RefreshCw, Settings2, Share2, X } from "lucide-react";
import { AccountSetupModal } from "@/components/communication/email-center/AccountSetupModal";
import { ComposeDrawer } from "@/components/communication/ComposeDrawer";
import { useCommunicationState } from "@/components/communication/CommunicationStateContext";
import { EmailFolders } from "@/components/communication/EmailFolders";
import { EmailList } from "@/components/communication/EmailList";
import { EmailPreview } from "@/components/communication/EmailPreview";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import {
  useEmailAccountsQuery,
  useSharedMailboxesQuery,
  useSyncAllMutation,
  useUnreadCountsQuery,
} from "@/hooks/email-center/use-email-center";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { addToast } from "@heroui/react";
import { emailCenterQK } from "@/hooks/email-center/use-email-center";

type EmailLayoutProps = {
  clients: CrmEntityV2ListRow[];
  selectedClientId: string | null;
  clientEmails: string[];
};

export function EmailLayout({
  clients,
  selectedClientId,
  clientEmails,
}: EmailLayoutProps) {
  const [replyToId, setReplyToId] = React.useState<string | undefined>();
  const [showAccountSetup, setShowAccountSetup] = React.useState(false);
  const searchParams = useSearchParams();
  const composeToParam = (searchParams?.get("to") ?? "").trim();
  const openedFromUrlRef = React.useRef(false);
  const {
    selectedEmailId,
    selectedAccountId,
    selectedSharedMailboxId,
    selectedMailboxScope,
    emailFolder,
    emailSearch,
    composeOpen,
    setSelectedAccountId,
    setSelectedSharedMailboxId,
    setSelectedMailboxScope,
    setSelectedClientId,
    setSelectedEmailId,
    setEmailFolder,
    setEmailSearch,
    setComposeOpen,
  } = useCommunicationState();

  const qc = useQueryClient();
  const accountsQuery = useEmailAccountsQuery();
  const sharedMailboxesQuery = useSharedMailboxesQuery();
  const unreadCountsQuery = useUnreadCountsQuery(selectedAccountId ?? undefined);
  const syncAll = useSyncAllMutation();
  const accounts = accountsQuery.data ?? [];
  const sharedMailboxes = sharedMailboxesQuery.data ?? [];
  const hasAccounts = accounts.length > 0;
  const selectedAccount = accounts.find((account) => account.id === selectedAccountId) ?? null;
  const selectedSharedMailbox =
    sharedMailboxes.find((mailbox) => mailbox.id === selectedSharedMailboxId) ?? null;
  const selectedClient = clients.find((client) => client.id === selectedClientId) ?? null;
  const selectedClientLabel = selectedClient?.entityName?.trim() || null;
  const connectResultHandledRef = React.useRef(false);
  const recentConnectRef = React.useRef<number | null>(null);

  function handleReply(messageId: string) {
    setReplyToId(messageId);
    setComposeOpen(true);
  }

  React.useEffect(() => {
    if (!composeToParam || openedFromUrlRef.current) return;
    openedFromUrlRef.current = true;
    setReplyToId(undefined);
    setComposeOpen(true);
  }, [composeToParam, setComposeOpen]);

  // Handle post-OAuth redirect: show toast, refetch accounts, trigger sync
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
    // Remove query params without navigation
    const url = new URL(window.location.href);
    url.searchParams.delete("connect_result");
    url.searchParams.delete("result");
    url.searchParams.delete("error");
    window.history.replaceState(null, "", url.pathname + (url.search || ""));
  // eslint-disable-next-line react-hooks/exhaustive-deps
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
    <div className="flex h-full min-h-0 bg-background">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-border/70 bg-background px-3 py-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold leading-none">Email</h1>
                <Badge variant="outline" className="rounded-full">
                  {selectedSharedMailbox
                    ? "Shared inbox"
                    : selectedAccount
                      ? "Selected mailbox"
                      : selectedMailboxScope === "shared"
                        ? "All shared inboxes"
                        : selectedMailboxScope === "accounts"
                          ? "All personal accounts"
                      : "All mailboxes"}
                </Badge>
                {selectedClientId ? (
                  <Badge variant="secondary" className="rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300">
                    Filtered by client
                  </Badge>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {selectedClientId
                  ? `${selectedClientLabel ?? "Selected client"} is filtering the inbox.`
                  : selectedSharedMailbox
                    ? `${selectedSharedMailbox.name} · ${selectedSharedMailbox.emailAddress}`
                    : selectedMailboxScope === "shared"
                      ? "All shared team inboxes"
                      : selectedMailboxScope === "accounts"
                        ? "Every personal mailbox you can access"
                  : selectedAccount
                    ? selectedAccount.emailAddress
                    : "All connected inboxes"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedClientId ? (
                <button
                  type="button"
                  onClick={() => setSelectedClientId(null)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition hover:bg-muted"
                >
                  <Inbox className="size-3.5" />
                  View full inbox
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setSelectedAccountId(null);
                  setSelectedSharedMailboxId(null);
                  setSelectedMailboxScope("all");
                  setSelectedClientId(null);
                }}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition",
                  !selectedAccountId &&
                    !selectedClientId &&
                    !selectedSharedMailboxId &&
                    selectedMailboxScope === "all"
                    ? "border-primary/20 bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                All inboxes
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedMailboxScope("accounts");
                  setSelectedAccountId(null);
                  setSelectedSharedMailboxId(null);
                  setSelectedClientId(null);
                }}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition",
                  selectedMailboxScope === "accounts" &&
                    !selectedAccountId &&
                    !selectedClientId &&
                    !selectedSharedMailboxId
                    ? "border-primary/20 bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedMailboxScope("shared");
                  setSelectedAccountId(null);
                  setSelectedSharedMailboxId(null);
                  setSelectedClientId(null);
                }}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition",
                  selectedMailboxScope === "shared" &&
                    !selectedSharedMailboxId &&
                    !selectedClientId &&
                    !selectedAccountId
                    ? "border-primary/20 bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                Shared
              </button>
              {sharedMailboxes.map((mailbox) => (
                <button
                  key={mailbox.id}
                  type="button"
                  onClick={() => {
                    setSelectedMailboxScope("shared");
                    setSelectedSharedMailboxId(mailbox.id);
                    setSelectedAccountId(null);
                    setSelectedClientId(null);
                  }}
                  className={cn(
                    "inline-flex h-8 max-w-[220px] items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition",
                    selectedSharedMailboxId === mailbox.id
                      ? "border-primary/20 bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                  title={mailbox.emailAddress}
                >
                  <Share2 className="size-3.5 shrink-0" />
                  <span className="truncate">{mailbox.name}</span>
                </button>
              ))}
              {accounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => {
                    setSelectedMailboxScope("accounts");
                    setSelectedAccountId(account.id);
                    setSelectedSharedMailboxId(null);
                    setSelectedClientId(null);
                  }}
                  className={cn(
                    "inline-flex h-8 max-w-[220px] items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition",
                    selectedAccountId === account.id
                      ? "border-primary/20 bg-primary/10 text-foreground"
                      : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                  title={account.emailAddress}
                >
                  <span className="truncate">{account.displayName || account.emailAddress}</span>
                  {selectedAccountId === account.id ? <X className="size-3 opacity-60" /> : null}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={() => {
                if (!hasAccounts) {
                  setShowAccountSetup(true);
                  return;
                }
                setReplyToId(undefined);
                setComposeOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/15 transition hover:bg-primary/90"
            >
              <PenSquare className="size-3.5" />
              Compose
            </button>
            {hasAccounts && (
              <button
                type="button"
                onClick={() => {
                  syncAll.mutate(undefined, {
                    onSuccess: () => addToast({ title: "Inbox synced", color: "success" }),
                    onError: () => addToast({ title: "Sync failed", color: "danger" }),
                  });
                }}
                disabled={syncAll.isPending}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                title="Sync emails now"
              >
                <RefreshCw className={cn("size-3.5", syncAll.isPending && "animate-spin")} />
                {syncAll.isPending ? "Syncing…" : "Sync"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAccountSetup(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title="Manage email accounts"
            >
              <Settings2 className="size-3.5" />
              Accounts
            </button>
          </div>
        </div>

        {!hasAccounts && !accountsQuery.isLoading ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                Connect an email account to view client emails.
              </p>
              <button
                type="button"
                onClick={() => setShowAccountSetup(true)}
                className="mt-3 h-8 rounded-lg border border-border px-3 text-sm hover:bg-muted"
              >
                Connect account
              </button>
            </div>
          </div>
        ) : (
          <>
            <EmailFolders
              value={emailFolder}
              onChange={setEmailFolder}
              unreadCounts={unreadCountsQuery.data}
            />
            <div className="flex min-h-0 flex-1">
              <EmailList
                folder={emailFolder}
                search={emailSearch}
                selectedAccountId={selectedAccountId}
                selectedSharedMailboxId={selectedSharedMailboxId}
                mailboxScope={selectedMailboxScope}
                selectedClientId={selectedClientId}
                selectedClientLabel={selectedClientLabel}
                selectedSharedMailboxLabel={selectedSharedMailbox?.name ?? null}
                selectedAccountLabel={selectedAccount?.emailAddress ?? null}
                clientEmails={clientEmails}
                selectedMessageId={selectedEmailId}
                onSelectMessage={setSelectedEmailId}
                onSearchChange={setEmailSearch}
                onClearClientFilter={() => setSelectedClientId(null)}
              />

              <EmailPreview
                messageId={selectedEmailId}
                onClose={() => setSelectedEmailId(null)}
                onReply={handleReply}
              />
            </div>
          </>
        )}

        <ComposeDrawer
          open={composeOpen}
          accounts={accounts}
          clients={clients}
          selectedClientId={selectedClientId}
          sidebarClientEmails={clientEmails}
          replyToMessageId={replyToId}
          prefillTo={composeToParam}
          onClose={() => {
            setComposeOpen(false);
            setReplyToId(undefined);
          }}
        />

        {showAccountSetup ? (
          <AccountSetupModal onClose={() => setShowAccountSetup(false)} />
        ) : null}
      </div>
    </div>
  );
}
