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
    setSelectedAccountId,
    setSelectedSharedMailboxId,
    setSelectedClientId,
    setSelectedEmailId,
  } = useCommunicationState();
  const accountsQuery = useEmailAccountsQuery();
  const sharedMailboxesQuery = useSharedMailboxesQuery();

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-background">
      <ClientSidebar
        clients={clients}
        accounts={accountsQuery.data ?? []}
        sharedMailboxes={sharedMailboxesQuery.data ?? []}
        selectedClientId={selectedClientId}
        selectedAccountId={selectedAccountId}
        selectedSharedMailboxId={selectedSharedMailboxId}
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
          setSelectedClientId(null);
          setSelectedEmailId(null);
          onSelectClient(null);
        }}
        onSelectSharedMailbox={(id) => {
          setSelectedSharedMailboxId(id);
          setSelectedAccountId(null);
          setSelectedClientId(null);
          setSelectedEmailId(null);
          onSelectClient(null);
        }}
        onSelectClient={(id) => {
          setSelectedClientId(id);
          setSelectedAccountId(null);
          setSelectedSharedMailboxId(null);
          setSelectedEmailId(null);
          onSelectClient(id);
        }}
      />

      <div className="h-full min-w-0 flex-1">{children}</div>

      {showAccountSetup ? (
        <AccountSetupModal onClose={() => setShowAccountSetup(false)} />
      ) : null}
    </div>
  );
}
