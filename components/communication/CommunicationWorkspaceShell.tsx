"use client";

import * as React from "react";
import { AccountSetupModal } from "@/components/communication/email-center/AccountSetupModal";
import { ClientSidebar, type ClientSidebarSortMode } from "@/components/communication/ClientSidebar";
import { useCommunicationState } from "@/components/communication/CommunicationStateContext";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import {
  useEmailAccountsQuery,
  useSharedMailboxesQuery,
} from "@/hooks/email-center/use-email-center";

type CommunicationWorkspaceShellProps = {
  clients: CrmEntityV2ListRow[];
  selectedClientId: string | null;
  clientSearch: string;
  clientsLoading?: boolean;
  favoriteClientIds?: string[];
  canManageFavorites?: boolean;
  sortMode?: ClientSidebarSortMode;
  /**
   * When true, the left-hand "All clients" picker (entity list + shared
   * mailbox / accounts switcher) is hidden. CLIENT_PORTAL users can only act
   * inside their own entity, so the workspace switcher does not apply.
   */
  isClientPortalUser?: boolean;
  onClientSearchChange: (value: string) => void;
  onSelectClient: (id: string | null) => void;
  onToggleFavoriteClient?: (id: string) => void;
  onFavoriteReorder?: (orderedIds: string[]) => void;
  onSortModeChange?: (mode: ClientSidebarSortMode) => void;
  children: React.ReactNode;
};

export function CommunicationWorkspaceShell({
  clients,
  selectedClientId,
  clientSearch,
  clientsLoading,
  favoriteClientIds,
  canManageFavorites,
  sortMode,
  isClientPortalUser = false,
  onClientSearchChange,
  onSelectClient,
  onToggleFavoriteClient,
  onFavoriteReorder,
  onSortModeChange,
  children,
}: CommunicationWorkspaceShellProps) {
  const [showAccountSetup, setShowAccountSetup] = React.useState(false);
  const {
    selectedAccountId,
    selectedSharedMailboxId,
    selectedMailboxScope,
    setSelectedAccountId,
    setSelectedSharedMailboxId,
    setSelectedMailboxScope,
    setSelectedClientId,
    setSelectedEmailId,
  } = useCommunicationState();
  const accountsQuery = useEmailAccountsQuery();
  const sharedMailboxesQuery = useSharedMailboxesQuery();

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-background">
      {!isClientPortalUser && (
        <ClientSidebar
          clients={clients}
          accounts={accountsQuery.data ?? []}
          sharedMailboxes={sharedMailboxesQuery.data ?? []}
          selectedClientId={selectedClientId}
          selectedAccountId={selectedAccountId}
          selectedSharedMailboxId={selectedSharedMailboxId}
          selectedMailboxScope={selectedMailboxScope}
          search={clientSearch}
          isLoading={clientsLoading}
          favoriteClientIds={favoriteClientIds}
          canManageFavorites={canManageFavorites}
          sortMode={sortMode}
          onSearchChange={onClientSearchChange}
          onAddAccount={() => setShowAccountSetup(true)}
          onToggleFavoriteClient={onToggleFavoriteClient}
          onFavoriteReorder={onFavoriteReorder}
          onSortModeChange={onSortModeChange}
          onSelectAccount={(id) => {
            setSelectedAccountId(id);
            setSelectedSharedMailboxId(null);
            setSelectedMailboxScope("accounts");
            setSelectedClientId(null);
            setSelectedEmailId(null);
            onSelectClient(null);
          }}
          onSelectMailboxScope={(scope) => {
            setSelectedMailboxScope(scope);
            setSelectedAccountId(null);
            setSelectedSharedMailboxId(null);
            setSelectedClientId(null);
            setSelectedEmailId(null);
            onSelectClient(null);
          }}
          onSelectSharedMailbox={(id) => {
            setSelectedSharedMailboxId(id);
            setSelectedAccountId(null);
            setSelectedMailboxScope("shared");
            setSelectedClientId(null);
            setSelectedEmailId(null);
            onSelectClient(null);
          }}
          onSelectClient={(id) => {
            setSelectedClientId(id);
            setSelectedAccountId(null);
            setSelectedSharedMailboxId(null);
            setSelectedMailboxScope("all");
            setSelectedEmailId(null);
            onSelectClient(id);
          }}
        />
      )}

      <div className="flex h-full min-h-0 min-w-0 flex-1 overflow-hidden">{children}</div>

      {showAccountSetup ? (
        <AccountSetupModal onClose={() => setShowAccountSetup(false)} />
      ) : null}
    </div>
  );
}
