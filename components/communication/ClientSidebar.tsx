"use client";

import * as React from "react";
import {
  Building2,
  Inbox,
  Mail,
  Plus,
  Search,
  Share2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import { resolveEntityPrimaryEmail } from "@/lib/crm-v2/entity-email";
import type {
  EmailAccountRow,
  SharedMailboxRow,
} from "@/hooks/email-center/use-email-center";

type ClientSidebarProps = {
  clients: CrmEntityV2ListRow[];
  accounts?: EmailAccountRow[];
  sharedMailboxes?: SharedMailboxRow[];
  selectedClientId: string | null;
  selectedAccountId?: string | null;
  search: string;
  isLoading?: boolean;
  onSearchChange: (value: string) => void;
  onSelectClient: (id: string | null) => void;
  onSelectAccount?: (id: string | null) => void;
  onAddAccount?: () => void;
};

export function ClientSidebar({
  clients,
  accounts = [],
  sharedMailboxes = [],
  selectedClientId,
  selectedAccountId = null,
  search,
  isLoading,
  onSearchChange,
  onSelectClient,
  onSelectAccount,
  onAddAccount,
}: ClientSidebarProps) {
  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-border bg-gradient-to-b from-background to-muted/20">
      <div className="space-y-2 border-b border-border/70 p-3">
        <button
          type="button"
          onClick={() => {
            onSelectClient(null);
            onSelectAccount?.(null);
          }}
          className={cn(
            "flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm font-medium transition",
            !selectedClientId && !selectedAccountId
              ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
              : "text-muted-foreground hover:bg-background hover:text-foreground",
          )}
        >
          <Inbox className="size-4" />
          My Inbox
        </button>
      </div>

      <div className="border-b border-border/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <SidebarHeading>All Accounts</SidebarHeading>
          {onAddAccount ? (
            <button
              type="button"
              onClick={onAddAccount}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[11px] font-medium text-muted-foreground transition hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
            >
              <Plus className="size-3" />
              Add
            </button>
          ) : null}
        </div>
        <div className="mt-2 space-y-1">
          {accounts.length === 0 ? (
            <button
              type="button"
              onClick={onAddAccount}
              className="flex w-full items-center gap-2 rounded-lg border border-dashed border-border bg-background/70 px-2 py-2 text-left text-xs text-muted-foreground transition hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
            >
              <Plus className="size-4" />
              Connect email account
            </button>
          ) : (
            accounts.map((account) => {
              const active = selectedAccountId === account.id;
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => {
                    onSelectAccount?.(account.id);
                    onSelectClient(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition",
                    active
                      ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
                      : "text-muted-foreground hover:bg-background hover:text-foreground",
                  )}
                >
                  <Mail className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {account.displayName || account.emailAddress}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {account.emailAddress}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="border-b border-border/70 p-3">
        <SidebarHeading>Shared Inbox</SidebarHeading>
        <div className="mt-2 space-y-1">
          {sharedMailboxes.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              No shared inboxes
            </p>
          ) : (
            sharedMailboxes.map((mailbox) => (
              <button
                key={mailbox.id}
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-muted-foreground transition hover:bg-background hover:text-foreground"
              >
                <Share2 className="size-4 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {mailbox.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {mailbox.emailAddress}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="border-b border-border/70 p-3">
        <SidebarHeading>Clients</SidebarHeading>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search clients"
            className="mt-2 h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-sm outline-none transition focus:border-primary"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="space-y-2 p-1">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="h-12 animate-pulse rounded-md bg-muted/50"
              />
            ))}
          </div>
        ) : clients.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">
            No clients found
          </p>
        ) : (
          <div className="space-y-1">
            {clients.map((client) => {
              const active = client.id === selectedClientId;
              const email = resolveEntityPrimaryEmail(client);

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => onSelectClient(client.id)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition",
                    active
                      ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
                      : "text-muted-foreground hover:bg-background hover:text-foreground",
                  )}
                  >
                  <Building2 className="mt-0.5 size-4 shrink-0" />
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      active ? "bg-primary" : "bg-border",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {client.entityName}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {email || client.tradingName || "No email"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

function SidebarHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </p>
  );
}
