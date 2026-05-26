"use client";

import * as React from "react";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Building2,
  Clock3,
  GripVertical,
  Inbox,
  Mail,
  Plus,
  Search,
  Share2,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import { resolveEntityPrimaryEmail } from "@/lib/crm/entity-email";
import type {
  EmailAccountRow,
  SharedMailboxRow,
} from "@/hooks/email-center/use-email-center";

export type ClientSidebarSortMode =
  | "alpha-asc"
  | "alpha-desc"
  | "modified-desc"
  | "modified-asc";

type ClientSidebarProps = {
  clients: CrmEntityV2ListRow[];
  accounts?: EmailAccountRow[];
  sharedMailboxes?: SharedMailboxRow[];
  selectedClientId: string | null;
  selectedAccountId?: string | null;
  selectedSharedMailboxId?: string | null;
  selectedMailboxScope?: "all" | "accounts" | "shared";
  search: string;
  isLoading?: boolean;
  favoriteClientIds?: string[];
  canManageFavorites?: boolean;
  sortMode?: ClientSidebarSortMode;
  onSearchChange: (value: string) => void;
  onSelectClient: (id: string | null) => void;
  onSelectAccount?: (id: string | null) => void;
  onSelectSharedMailbox?: (id: string | null) => void;
  onSelectMailboxScope?: (scope: "all" | "accounts" | "shared") => void;
  onAddAccount?: () => void;
  onToggleFavoriteClient?: (id: string) => void;
  onFavoriteReorder?: (orderedIds: string[]) => void;
  onSortModeChange?: (mode: ClientSidebarSortMode) => void;
};

export function ClientSidebar({
  clients,
  accounts = [],
  sharedMailboxes = [],
  selectedClientId,
  selectedAccountId = null,
  selectedSharedMailboxId = null,
  selectedMailboxScope = "all",
  search,
  isLoading,
  favoriteClientIds = [],
  canManageFavorites = false,
  sortMode = "modified-desc",
  onSearchChange,
  onSelectClient,
  onSelectAccount,
  onSelectSharedMailbox,
  onSelectMailboxScope,
  onAddAccount,
  onToggleFavoriteClient,
  onFavoriteReorder,
  onSortModeChange,
}: ClientSidebarProps) {
  const [draggingFavoriteId, setDraggingFavoriteId] = React.useState<string | null>(null);
  const favoriteIdSet = React.useMemo(
    () => new Set(favoriteClientIds),
    [favoriteClientIds],
  );
  const favoriteCount = React.useMemo(
    () => clients.filter((client) => favoriteIdSet.has(client.id)).length,
    [clients, favoriteIdSet],
  );

  const sortMeta = React.useMemo(() => {
    switch (sortMode) {
      case "alpha-asc":
        return { label: "A-Z", icon: ArrowUpAZ };
      case "alpha-desc":
        return { label: "Z-A", icon: ArrowDownAZ };
      case "modified-asc":
        return { label: "Oldest", icon: Clock3 };
      default:
        return { label: "Newest", icon: Clock3 };
    }
  }, [sortMode]);
  const SortIcon = sortMeta.icon;

  const moveFavorite = React.useCallback(
    (targetId: string) => {
      if (!draggingFavoriteId || draggingFavoriteId === targetId) return;
      const ordered = favoriteClientIds.filter((id) => favoriteIdSet.has(id));
      const from = ordered.indexOf(draggingFavoriteId);
      const to = ordered.indexOf(targetId);
      if (from === -1 || to === -1) return;
      const next = [...ordered];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      onFavoriteReorder?.(next);
    },
    [draggingFavoriteId, favoriteClientIds, favoriteIdSet, onFavoriteReorder],
  );

  return (
    <aside className="flex h-screen min-h-0 w-[260px] shrink-0 flex-col border-r border-border bg-gradient-to-b from-background to-muted/20">
      <div className="space-y-2 border-b border-border/70 p-3">
        <button
          type="button"
          onClick={() => {
            onSelectClient(null);
            onSelectAccount?.(null);
            onSelectSharedMailbox?.(null);
          }}
          className={cn(
            "flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm font-medium transition",
            !selectedClientId &&
              !selectedAccountId &&
              !selectedSharedMailboxId &&
              selectedMailboxScope === "all"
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
          {accounts.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                onSelectMailboxScope?.("accounts");
                onSelectAccount?.(null);
                onSelectSharedMailbox?.(null);
                onSelectClient(null);
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition",
                selectedMailboxScope === "accounts" &&
                  !selectedAccountId &&
                  !selectedSharedMailboxId &&
                  !selectedClientId
                  ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
                  : "text-muted-foreground hover:bg-background hover:text-foreground",
              )}
            >
              <Inbox className="size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  All personal accounts
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  View every connected user mailbox
                </span>
              </span>
            </button>
          ) : null}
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
                    onSelectMailboxScope?.("accounts");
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
          {sharedMailboxes.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                onSelectMailboxScope?.("shared");
                onSelectSharedMailbox?.(null);
                onSelectAccount?.(null);
                onSelectClient(null);
              }}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition",
                selectedMailboxScope === "shared" &&
                  !selectedSharedMailboxId &&
                  !selectedAccountId &&
                  !selectedClientId
                  ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
                  : "text-muted-foreground hover:bg-background hover:text-foreground",
              )}
            >
              <Share2 className="size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  All shared inboxes
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  View every shared team mailbox
                </span>
              </span>
            </button>
          ) : null}
          {sharedMailboxes.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              No shared inboxes
            </p>
          ) : (
            sharedMailboxes.map((mailbox) => (
              <button
                key={mailbox.id}
                type="button"
                onClick={() => {
                  onSelectMailboxScope?.("shared");
                  onSelectSharedMailbox?.(mailbox.id);
                  onSelectClient(null);
                  onSelectAccount?.(null);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition",
                  selectedSharedMailboxId === mailbox.id
                    ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
                    : "text-muted-foreground hover:bg-background hover:text-foreground",
                )}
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
        <div className="flex items-center justify-between gap-2">
          <SidebarHeading>Clients</SidebarHeading>
          <div className="flex items-center gap-1">
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground">
              <SortIcon className="size-3" />
              <select
                value={sortMode}
                onChange={(event) =>
                  onSortModeChange?.(event.target.value as ClientSidebarSortMode)
                }
                className="bg-transparent outline-none"
                aria-label="Sort clients"
              >
                <option value="modified-desc">Newest</option>
                <option value="modified-asc">Oldest</option>
                <option value="alpha-asc">A-Z</option>
                <option value="alpha-desc">Z-A</option>
              </select>
            </div>
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search clients"
            className="mt-2 h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-sm outline-none transition focus:border-primary"
          />
        </div>
        {canManageFavorites ? (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {favoriteCount > 0
              ? `${favoriteCount} favourites pinned first. Drag starred clients to reorder.`
              : "Star clients to pin them at the top."}
          </p>
        ) : null}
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
              const isFavorite = favoriteIdSet.has(client.id);

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => onSelectClient(client.id)}
                  draggable={canManageFavorites && isFavorite}
                  onDragStart={() => setDraggingFavoriteId(client.id)}
                  onDragOver={(event) => {
                    if (!canManageFavorites || !isFavorite || !draggingFavoriteId) return;
                    event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (!canManageFavorites || !isFavorite) return;
                    moveFavorite(client.id);
                    setDraggingFavoriteId(null);
                  }}
                  onDragEnd={() => setDraggingFavoriteId(null)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition",
                    active
                      ? "bg-primary/10 text-foreground ring-1 ring-primary/15"
                      : "text-muted-foreground hover:bg-background hover:text-foreground",
                    draggingFavoriteId === client.id && "opacity-60",
                  )}
                  >
                  <Building2 className="mt-0.5 size-4 shrink-0" />
                  {canManageFavorites && isFavorite ? (
                    <GripVertical className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/70" />
                  ) : null}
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
                  {canManageFavorites ? (
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="text-[10px] text-muted-foreground">
                        {client.updatedAt ? new Date(client.updatedAt).toLocaleDateString() : ""}
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleFavoriteClient?.(client.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            onToggleFavoriteClient?.(client.id);
                          }
                        }}
                        className="inline-flex size-7 items-center justify-center rounded-md hover:bg-muted"
                        aria-label={isFavorite ? "Remove favourite client" : "Add favourite client"}
                      >
                        <Star
                          className={cn(
                            "size-3.5",
                            isFavorite
                              ? "fill-amber-400 text-amber-500"
                              : "text-muted-foreground/70",
                          )}
                        />
                      </span>
                    </span>
                  ) : null}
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
