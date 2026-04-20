"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Inbox, Loader2, Search } from "lucide-react";
import { EmailItem } from "@/components/communication/EmailItem";
import {
  useEmailMessagesQuery,
  type EmailFolder,
  type EmailMessageRow,
} from "@/hooks/email-center/use-email-center";

const PAGE_SIZE = 100;

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function matchesClient(
  message: EmailMessageRow,
  selectedClientId: string,
  clientEmails: string[],
) {
  if (message.crmEntityId === selectedClientId) return true;

  const emailSet = new Set(clientEmails.map(normalizeEmail).filter(Boolean));
  if (emailSet.size === 0) return false;

  const messageEmails = [
    message.fromAddress,
    ...message.toAddresses,
    ...message.ccAddresses,
  ].map(normalizeEmail);

  return messageEmails.some((email) => emailSet.has(email));
}

type EmailListProps = {
  folder: EmailFolder;
  search: string;
  selectedAccountId?: string | null;
  selectedClientId?: string | null;
  clientEmails: string[];
  selectedMessageId: string | null;
  onSelectMessage: (id: string) => void;
  onSearchChange: (value: string) => void;
};

export function EmailList({
  folder,
  search,
  selectedAccountId,
  selectedClientId,
  clientEmails,
  selectedMessageId,
  onSelectMessage,
  onSearchChange,
}: EmailListProps) {
  const [page, setPage] = React.useState(1);

  const params = React.useMemo(() => {
    return {
      folder,
      accountId: selectedAccountId || undefined,
      q: search.trim() || undefined,
      page,
      pageSize: PAGE_SIZE,
    };
  }, [folder, selectedAccountId, search, page]);

  const { data, isLoading, isFetching } = useEmailMessagesQuery(params);

  React.useEffect(() => {
    setPage(1);
  }, [folder, selectedClientId, selectedAccountId, search]);

  const messages = React.useMemo(() => {
    const rows = Array.isArray(data?.data) ? data.data : [];
    if (!selectedClientId) return rows;
    return rows.filter((message) =>
      matchesClient(message, selectedClientId, clientEmails),
    );
  }, [data, selectedClientId, clientEmails]);

  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="min-w-0 flex-1 border-r border-border/70 bg-background">
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b border-border/70 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search email"
              className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-sm outline-none transition focus:border-primary"
            />
          </div>
        </div>

        <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/70 px-3">
          <span className="text-xs text-muted-foreground">
            {isLoading ? "Loading" : `${messages.length} emails`}
          </span>
          {isFetching && !isLoading ? (
            <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="divide-y divide-border/70">
              {Array.from({ length: 10 }).map((_, index) => (
                <div key={index} className="px-3 py-2">
                  <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                  <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-muted/70" />
                  <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-muted/50" />
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full items-center justify-center px-4 text-center">
              <div>
                <Inbox className="mx-auto size-8 text-muted-foreground/40" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No emails for this client
                </p>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <EmailItem
                key={message.id}
                message={message}
                selected={message.id === selectedMessageId}
                onSelect={() => onSelectMessage(message.id)}
              />
            ))
          )}
        </div>

        {totalPages > 1 ? (
          <div className="flex h-9 shrink-0 items-center justify-between border-t border-border/70 px-3 text-xs text-muted-foreground">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="rounded-md p-1 hover:bg-muted disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                className="rounded-md p-1 hover:bg-muted disabled:opacity-40"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
