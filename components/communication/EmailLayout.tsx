"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { PenSquare } from "lucide-react";
import { AccountSetupModal } from "@/components/communication/email-center/AccountSetupModal";
import { ComposeDrawer } from "@/components/communication/ComposeDrawer";
import { useCommunicationState } from "@/components/communication/CommunicationStateContext";
import { EmailFolders } from "@/components/communication/EmailFolders";
import { EmailList } from "@/components/communication/EmailList";
import { EmailPreview } from "@/components/communication/EmailPreview";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import { useEmailAccountsQuery } from "@/hooks/email-center/use-email-center";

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
    emailFolder,
    emailSearch,
    composeOpen,
    setSelectedEmailId,
    setEmailFolder,
    setEmailSearch,
    setComposeOpen,
  } = useCommunicationState();

  const accountsQuery = useEmailAccountsQuery();
  const accounts = accountsQuery.data ?? [];
  const hasAccounts = accounts.length > 0;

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

  return (
    <div className="flex h-full min-h-0 bg-background">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/70 bg-background px-3">
          <div>
            <h1 className="text-lg font-semibold leading-none">Email</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {selectedClientId ? "Client filtered inbox" : "All inbox"}
            </p>
          </div>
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
            <EmailFolders value={emailFolder} onChange={setEmailFolder} />
            <div className="flex min-h-0 flex-1">
              <EmailList
                folder={emailFolder}
                search={emailSearch}
                selectedAccountId={selectedAccountId}
                selectedClientId={selectedClientId}
                clientEmails={clientEmails}
                selectedMessageId={selectedEmailId}
                onSelectMessage={setSelectedEmailId}
                onSearchChange={setEmailSearch}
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
