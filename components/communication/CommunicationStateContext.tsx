"use client";

import * as React from "react";
import type { CommunicationTab } from "@/components/communication/CommunicationTabs";
import type { EmailFolder } from "@/hooks/email-center/use-email-center";

type CommunicationState = {
  activeTab: CommunicationTab;
  selectedClientId: string | null;
  selectedEmailId: string | null;
  selectedAccountId: string | null;
  selectedSharedMailboxId: string | null;
  selectedMailboxScope: "all" | "accounts" | "shared";
  emailFolder: EmailFolder;
  emailSearch: string;
  composeOpen: boolean;
};

type CommunicationStateContextValue = CommunicationState & {
  setActiveTab: (tab: CommunicationTab) => void;
  setSelectedClientId: (id: string | null) => void;
  setSelectedEmailId: (id: string | null) => void;
  setSelectedAccountId: (id: string | null) => void;
  setSelectedSharedMailboxId: (id: string | null) => void;
  setSelectedMailboxScope: (scope: "all" | "accounts" | "shared") => void;
  setEmailFolder: (folder: EmailFolder) => void;
  setEmailSearch: (value: string) => void;
  setComposeOpen: (open: boolean) => void;
};

const CommunicationStateContext =
  React.createContext<CommunicationStateContextValue | null>(null);

export function CommunicationStateProvider({
  children,
  initialClientId = null,
}: {
  children: React.ReactNode;
  initialClientId?: string | null;
}) {
  const [activeTab, setActiveTab] = React.useState<CommunicationTab>("email");
  const [selectedClientId, setSelectedClientId] = React.useState<string | null>(
    initialClientId,
  );
  const [selectedEmailId, setSelectedEmailId] = React.useState<string | null>(
    null,
  );
  const [selectedAccountId, setSelectedAccountId] = React.useState<string | null>(
    null,
  );
  const [selectedSharedMailboxId, setSelectedSharedMailboxId] = React.useState<string | null>(
    null,
  );
  const [selectedMailboxScope, setSelectedMailboxScope] = React.useState<
    "all" | "accounts" | "shared"
  >("all");
  const [emailFolder, setEmailFolder] = React.useState<EmailFolder>("INBOX");
  const [emailSearch, setEmailSearch] = React.useState("");
  const [composeOpen, setComposeOpen] = React.useState(false);

  React.useEffect(() => {
    setSelectedEmailId(null);
  }, [
    selectedClientId,
    selectedAccountId,
    selectedSharedMailboxId,
    selectedMailboxScope,
    emailFolder,
    emailSearch,
  ]);

  const value = React.useMemo(
    () => ({
      activeTab,
      selectedClientId,
      selectedEmailId,
      selectedAccountId,
      selectedSharedMailboxId,
      selectedMailboxScope,
      emailFolder,
      emailSearch,
      composeOpen,
      setActiveTab,
      setSelectedClientId,
      setSelectedEmailId,
      setSelectedAccountId,
      setSelectedSharedMailboxId,
      setSelectedMailboxScope,
      setEmailFolder,
      setEmailSearch,
      setComposeOpen,
    }),
    [
      activeTab,
      selectedClientId,
      selectedEmailId,
      selectedAccountId,
      selectedSharedMailboxId,
      selectedMailboxScope,
      emailFolder,
      emailSearch,
      composeOpen,
    ],
  );

  return (
    <CommunicationStateContext.Provider value={value}>
      {children}
    </CommunicationStateContext.Provider>
  );
}

export function useCommunicationState() {
  const value = React.useContext(CommunicationStateContext);
  if (!value) {
    throw new Error(
      "useCommunicationState must be used within CommunicationStateProvider",
    );
  }
  return value;
}
