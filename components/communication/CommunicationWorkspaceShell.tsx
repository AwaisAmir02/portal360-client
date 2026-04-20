"use client";

import * as React from "react";
import { AccountSetupModal } from "@/components/communication/email-center/AccountSetupModal";
import { ClientSidebar } from "@/components/communication/ClientSidebar";
import { useCommunicationState } from "@/components/communication/CommunicationStateContext";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import {
  useEmailAccountsQuery,
  useSharedMailboxesQuery,
} from "@/hooks/email-center/use-email-center";

type CommunicationWorkspaceShellProps = {
  clients: CrmEntityV2ListRow[];
  selectedClientId: string | null;
  clientSearch: string;
  clientsLoading?: boolean;
  onClientSearchChange: (value: string) => void;
  onSelectClient: (id: string | null) => void;
  children: React.ReactNode;
};

export function CommunicationWorkspaceShell({
  clients,
  selectedClientId,
  clientSearch,
  clientsLoading,
  onClientSearchChange,
  onSelectClient,
  children,
}: CommunicationWorkspaceShellProps) {
  const [showAccountSetup, setShowAccountSetup] = React.useState(false);
  const {
    selectedAccountId,
    setSelectedAccountId,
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
        search={clientSearch}
        isLoading={clientsLoading}
        onSearchChange={onClientSearchChange}
        onAddAccount={() => setShowAccountSetup(true)}
        onSelectAccount={(id) => {
          setSelectedAccountId(id);
          setSelectedClientId(null);
          setSelectedEmailId(null);
          onSelectClient(null);
        }}
        onSelectClient={(id) => {
          setSelectedClientId(id);
          setSelectedAccountId(null);
          setSelectedEmailId(null);
          onSelectClient(id);
        }}
      />

      <div className="min-w-0 flex-1">{children}</div>

      {showAccountSetup ? (
        <AccountSetupModal onClose={() => setShowAccountSetup(false)} />
      ) : null}
    </div>
  );
}
