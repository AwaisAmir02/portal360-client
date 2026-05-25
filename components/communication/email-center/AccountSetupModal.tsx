"use client";

import * as React from "react";
import {
  Mail,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  addToast,
} from "@heroui/react";
import { cn } from "@/lib/utils";
import {
  useConnectEmailAccountMutation,
  useCreateSharedMailboxMutation,
  useEmailAccountsQuery,
  useDisconnectEmailAccountMutation,
  useSharedMailboxesQuery,
  useUpdateEmailAccountMutation,
  type EmailAccountRow,
  type EmailSyncTimeframe,
  type SharedMailboxRow,
} from "@/hooks/email-center/use-email-center";
import { apiErrorMessage, apiGet } from "@/lib/api-client";
import { GOOGLE_WEB_CLIENT_ID } from "@/lib/google-auth";
import { unwrapApiData, type ApiSuccessEnvelope } from "@/lib/api-envelope";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";


interface AccountSetupModalProps {
  onClose: () => void;
}

type Provider = "GMAIL" | "OUTLOOK" | "IMAP";

type SharedMailboxConnectTarget = Pick<
  SharedMailboxRow,
  "id" | "name" | "emailAddress" | "_count"
>;

const SYNC_TIMEFRAMES: Array<{ value: EmailSyncTimeframe; label: string }> = [
  { value: "FULL", label: "Full Mailbox" },
  { value: "LAST_12_MONTHS", label: "Last 12 Months" },
  { value: "LAST_2_YEARS", label: "Last 2 Years" },
  { value: "LAST_3_YEARS", label: "Last 3 Years" },
  { value: "CUSTOM", label: "Custom Date" },
];

const OUTLOOK_IMPORTED_FOLDERS = [
  "Inbox",
  "Sent",
  "Archive",
  "Junk",
  "Deleted",
];

const PROVIDER_PERMISSION_COPY: Record<Provider, string[]> = {
  GMAIL: [
    "Read synced inbox and sent email",
    "Send email from your mailbox",
    "Read your account email address",
  ],
  OUTLOOK: [
    "Read mailbox and send email",
    "Read Microsoft profile email",
    "Import Outlook system folders",
  ],
  IMAP: [
    "Read mailbox via IMAP/SMTP credentials",
    "Use app password for provider auth",
    "Control visibility and send permissions here",
  ],
};

const PROVIDER_CONFIG: {
  id: Provider;
  label: string;
  color: string;
  bgColor: string;
  description: string;
}[] = [
    {
      id: "GMAIL",
      label: "Gmail",
      color: "text-red-600",
      bgColor: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/40",
      description: "Connect via Google OAuth 2.0",
    },
    {
      id: "OUTLOOK",
      label: "Outlook / Microsoft 365",
      color: "text-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/40",
      description: "Connect via Microsoft OAuth 2.0",
    },
    // {
    //   id: "IMAP",
    //   label: "Other Email Provider (IMAP)",
    //   color: "text-slate-600", // Ek neutral professional color
    //   bgColor: "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800",
    //   description: "Connect Yahoo, iCloud, or your private work email",
    // },
    // {
    //   id: "IMAP",
    //   label: "Custom (IMAP)",
    //   color: "text-foreground",
    //   bgColor: "bg-muted/40 border-border/60",
    //   description: "Any email provider via IMAP/SMTP",
    // },
  ];

export function AccountSetupModal({ onClose }: AccountSetupModalProps) {
  const portalSession = usePortalSession();
  const portalLabels = React.useMemo(
    () => derivePortalLabels(portalSession.data),
    [portalSession.data],
  );
  const isClientPortalUser = portalLabels.isClientPortalUser;

  const { data: accounts = [] } = useEmailAccountsQuery();
  // Shared mailboxes are a tenant-owner feature. CLIENT_PORTAL users only
  // ever connect their own personal mailbox, so skip the query/UI entirely.
  const { data: sharedMailboxes = [] } = useSharedMailboxesQuery({
    enabled: !isClientPortalUser,
  });
  const { data: crmList } = useCrmEntities(undefined, { pageSize: 100 });
  const { data: teamMembers = [] } = useTeamMembersQuery({
    enabled: !isClientPortalUser,
  });
  const connectMutation = useConnectEmailAccountMutation();
  const createSharedMailbox = useCreateSharedMailboxMutation();
  const disconnectMutation = useDisconnectEmailAccountMutation();
  const updateAccountMutation = useUpdateEmailAccountMutation();

  const [setupType, setSetupType] = React.useState<"personal" | "shared">(
    "personal",
  );
  // Defensive: client-portal users are forced back onto "personal" even if
  // some upstream component sets the state.
  React.useEffect(() => {
    if (isClientPortalUser && setupType !== "personal") {
      setSetupType("personal");
    }
  }, [isClientPortalUser, setupType]);
  const [step, setStep] = React.useState<"choose" | "imap">("choose");
  const [connecting, setConnecting] = React.useState<Provider | null>(null);
  const [pendingRemoveId, setPendingRemoveId] = React.useState<string | null>(null);

  const [imapEmail, setImapEmail] = React.useState("");
  const [imapPassword, setImapPassword] = React.useState("");
  const [imapName, setImapName] = React.useState("");
  const [sharedMailboxLinkId, setSharedMailboxLinkId] = React.useState("");
  const [syncTimeframe, setSyncTimeframe] =
    React.useState<EmailSyncTimeframe>("LAST_12_MONTHS");
  const [syncFromDate, setSyncFromDate] = React.useState("");
  const [saveAttachments, setSaveAttachments] = React.useState(false);
  const [orgVisible, setOrgVisible] = React.useState(false);
  const [orgVisibleClientMapped, setOrgVisibleClientMapped] =
    React.useState(false);
  const [allowOrgSend, setAllowOrgSend] = React.useState(false);
  const [sharedName, setSharedName] = React.useState("");
  const [sharedEmail, setSharedEmail] = React.useState("");
  const [sharedDescription, setSharedDescription] = React.useState("");
  const [sharedMailboxType, setSharedMailboxType] =
    React.useState<"INTERNAL" | "CLIENT">("INTERNAL");
  const [sharedClientId, setSharedClientId] = React.useState("");
  const [autoCreateTasks, setAutoCreateTasks] = React.useState(false);
  const [defaultAssigneeIds, setDefaultAssigneeIds] = React.useState<string[]>([]);
  const [defaultDueDays, setDefaultDueDays] = React.useState("3");
  const [defaultBillingType, setDefaultBillingType] =
    React.useState<"TIME_BASED" | "VALUE_BASED">("TIME_BASED");
  const [defaultTaskValue, setDefaultTaskValue] = React.useState("");
  const [defaultTaskStatus, setDefaultTaskStatus] =
    React.useState<"TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED">("TODO");
  const [defaultTaskPriority, setDefaultTaskPriority] =
    React.useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const crmRows = crmList?.rows ?? [];

  const settingsPayload = React.useMemo(
    () => ({
      syncTimeframe,
      ...(syncTimeframe === "CUSTOM" && syncFromDate ? { syncFromDate } : {}),
      saveAttachments,
      orgVisible,
      orgVisibleClientMapped: orgVisible ? false : orgVisibleClientMapped,
      allowOrgSend,
    }),
    [
      allowOrgSend,
      orgVisible,
      orgVisibleClientMapped,
      saveAttachments,
      syncFromDate,
      syncTimeframe,
    ],
  );

  function validateSettings() {
    if (syncTimeframe === "CUSTOM" && !syncFromDate) {
      addToast({ title: "Select a custom sync date", color: "danger" });
      return false;
    }
    return true;
  }

  async function handleOAuthConnect(
    provider: "GMAIL" | "OUTLOOK",
    sharedMailboxIdOverride?: string,
    emailAddress?: string,
  ) {
    if (!validateSettings()) return;
    setConnecting(provider);
    try {
      const endpoint =
        provider === "GMAIL"
          ? "/api/email-center/accounts/gmail/authorize"
          : "/api/email-center/accounts/outlook/authorize";
      const params = new URLSearchParams();
      params.set("syncTimeframe", settingsPayload.syncTimeframe);
      if (settingsPayload.syncFromDate) {
        params.set("syncFromDate", settingsPayload.syncFromDate);
      }
      params.set("saveAttachments", String(settingsPayload.saveAttachments));
      params.set("orgVisible", String(settingsPayload.orgVisible));
      params.set(
        "orgVisibleClientMapped",
        String(settingsPayload.orgVisibleClientMapped),
      );
      params.set("allowOrgSend", String(settingsPayload.allowOrgSend));
      const targetSharedMailboxId = sharedMailboxIdOverride ?? sharedMailboxLinkId;
      if (targetSharedMailboxId) {
        params.set("sharedMailboxId", targetSharedMailboxId);
      }
      const res = await apiGet<
        ApiSuccessEnvelope<{
          url: string;
          oauthRedirectUri?: string;
          oauthClientId?: string;
        }>
      >(`${endpoint}?${params}`);
      const { url, oauthRedirectUri, oauthClientId } = unwrapApiData<{
        url: string;
        oauthRedirectUri?: string;
        oauthClientId?: string;
      }>(res);
      if (!url) {
        throw new Error("Missing OAuth redirect URL");
      }
      const parsed = new URL(url);
      const redirectFromUrl = parsed.searchParams.get("redirect_uri");
      const expectedRedirect = oauthRedirectUri?.trim() || redirectFromUrl;
      const expectedClient =
        oauthClientId?.trim() || GOOGLE_WEB_CLIENT_ID || parsed.searchParams.get("client_id");
      if (
        provider === "GMAIL" &&
        redirectFromUrl &&
        expectedRedirect &&
        redirectFromUrl !== expectedRedirect
      ) {
        throw new Error(
          `OAuth redirect mismatch (server config). Register in Google Console: ${expectedRedirect}`,
        );
      }
      if (provider === "GMAIL" && expectedRedirect && expectedClient) {
        addToast({
          title: "Gmail OAuth — verify Google Console",
          description: `Client ID: ${expectedClient}\nRedirect URI: ${expectedRedirect}`,
          color: "primary",
        });
      }
      window.location.assign(url);
    } catch (err) {
      const msg = apiErrorMessage(err);
      addToast({
        title: `Failed to start ${provider} OAuth`,
        description: msg,
        color: "danger",
      });
      setConnecting(null);
    }
  }

  function handleImapConnect(sharedMailboxIdOverride?: string) {
    if (!validateSettings()) return;
    if (!imapEmail || !imapPassword) {
      addToast({ title: "Enter email and password", color: "danger" });
      return;
    }
    connectMutation.mutate(
      {
        provider: "IMAP",
        emailAddress: imapEmail,
        displayName: imapName || imapEmail,
        accessToken: imapPassword,
        ...((sharedMailboxIdOverride ?? sharedMailboxLinkId)
          ? { sharedMailboxId: sharedMailboxIdOverride ?? sharedMailboxLinkId }
          : {}),
        ...settingsPayload,
      },
      {
        onSuccess: () => {
          addToast({ title: "IMAP account connected", color: "success" });
          setStep("choose");
          setImapEmail("");
          setImapPassword("");
          setImapName("");
          setSharedMailboxLinkId("");
          setSetupType("personal");
        },
        onError: () =>
          addToast({ title: "Failed to connect IMAP", color: "danger" }),
      },
    );
  }

  function openSharedMailboxConnection(
    mailbox: SharedMailboxConnectTarget,
    provider?: Provider,
  ) {
    setSetupType("personal");
    setSharedMailboxLinkId(mailbox.id);
    if (provider === "IMAP") {
      setStep("imap");
      return;
    }
    setStep("choose");
    addToast({
      title: `Connect ${mailbox.name}`,
      description: provider
        ? `Finish ${provider === "GMAIL" ? "Gmail" : "Outlook"} connection for ${mailbox.emailAddress}.`
        : `Choose Gmail, Outlook, or IMAP for ${mailbox.emailAddress}.`,
      color: "primary",
    });
    if (provider === "GMAIL" || provider === "OUTLOOK") {
      void handleOAuthConnect(provider, mailbox.id);
    }
  }

  function handleCreateSharedMailbox(closeModal: () => void) {
    if (!sharedName.trim() || !sharedEmail.trim()) {
      addToast({ title: "Enter shared mailbox name and email", color: "danger" });
      return;
    }
    if (sharedMailboxType === "CLIENT" && !sharedClientId) {
      addToast({ title: "Select a client for this mailbox", color: "danger" });
      return;
    }

    createSharedMailbox.mutate(
      {
        name: sharedName.trim(),
        emailAddress: sharedEmail.trim(),
        description: sharedDescription.trim() || undefined,
        mailboxType: sharedMailboxType,
        crmEntityId: sharedMailboxType === "CLIENT" ? sharedClientId : undefined,
        autoCreateTasks: sharedMailboxType === "CLIENT" ? autoCreateTasks : false,
        defaultTaskAssigneeIds: defaultAssigneeIds,
        defaultTaskDueDays: defaultDueDays ? Number(defaultDueDays) : undefined,
        defaultTaskBillingType: defaultBillingType,
        defaultTaskValue:
          defaultBillingType === "VALUE_BASED" && defaultTaskValue
            ? Number(defaultTaskValue)
            : undefined,
        defaultTaskStatus,
        defaultTaskPriority,
      },
      {
        onSuccess: (createdMailbox) => {
          addToast({ title: "Shared mailbox created successfully!", color: "success" });
          setSharedName("");
          setSharedEmail("");
          setSharedDescription("");
          setSharedMailboxType("INTERNAL");
          setSharedClientId("");
          setAutoCreateTasks(false);
          setDefaultAssigneeIds([]);
          setDefaultDueDays("3");
          const mailbox = createdMailbox as SharedMailboxConnectTarget | undefined;
          if (mailbox?.id) {
            setSharedMailboxLinkId(mailbox.id);
            setSetupType("personal");
            setStep("choose");
            addToast({
              title: "Now connect the mailbox provider",
              description: `Choose Gmail, Outlook, or IMAP for ${mailbox.emailAddress}.`,
              color: "primary",
            });
            return;
          }
          setTimeout(() => closeModal(), 500);
        },
        onError: () => {
          addToast({
            title: "Failed to create shared mailbox",
            color: "danger",
          });
        },
      },
    );
  }

  return (
    <Modal isOpen size="3xl" onClose={onClose} scrollBehavior="inside">
      <ModalContent>
        {(close) => (
          <>
            <ModalHeader className="border-b border-border/70">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Mail className="size-4" />
                </div>
                <div>
                  <p className="text-lg font-semibold leading-none">
                    Connect mailbox
                  </p>
                  <p className="mt-1 text-sm font-normal text-muted-foreground">
                    {isClientPortalUser
                      ? "Connect your Gmail, Outlook, or IMAP account."
                      : "Add a personal mailbox or set up a shared mailbox for the team."}
                  </p>
                </div>
              </div>
            </ModalHeader>
            <ModalBody className="gap-4">
              {/*
                Personal / Shared mailbox toggle is only rendered for tenant
                owners + STAFF. CLIENT_PORTAL users can only connect their own
                personal mailbox — shared/team mailboxes are a workspace-owner
                concept and the corresponding backend endpoints reject them.
              */}
              {!isClientPortalUser && (
                <div className="grid gap-2 rounded-2xl border border-border/70 bg-muted/20 p-1 sm:grid-cols-2">
                  {[
                    {
                      id: "personal",
                      label: "Personal mailbox",
                      description: "Connect Gmail, Outlook, or IMAP for one user.",
                    },
                    {
                      id: "shared",
                      label: "Shared mailbox",
                      description: "Team inbox for internal or client work.",
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSetupType(item.id as "personal" | "shared");
                        setStep("choose");
                      }}
                      className={cn(
                        "rounded-xl px-4 py-3 text-left transition",
                        setupType === item.id
                          ? "bg-background text-foreground shadow-sm ring-1 ring-border"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {setupType === "shared" && !isClientPortalUser && (
                <SharedMailboxSettings
                  name={sharedName}
                  onNameChange={setSharedName}
                  email={sharedEmail}
                  onEmailChange={setSharedEmail}
                  description={sharedDescription}
                  onDescriptionChange={setSharedDescription}
                  mailboxType={sharedMailboxType}
                  onMailboxTypeChange={setSharedMailboxType}
                  clientId={sharedClientId}
                  onClientIdChange={setSharedClientId}
                  clients={crmRows}
                  autoCreateTasks={autoCreateTasks}
                  onAutoCreateTasksChange={setAutoCreateTasks}
                  teamMembers={teamMembers}
                  defaultAssigneeIds={defaultAssigneeIds}
                  onDefaultAssigneeIdsChange={setDefaultAssigneeIds}
                  defaultDueDays={defaultDueDays}
                  onDefaultDueDaysChange={setDefaultDueDays}
                  defaultBillingType={defaultBillingType}
                  onDefaultBillingTypeChange={setDefaultBillingType}
                  defaultTaskValue={defaultTaskValue}
                  onDefaultTaskValueChange={setDefaultTaskValue}
                  defaultTaskStatus={defaultTaskStatus}
                  onDefaultTaskStatusChange={setDefaultTaskStatus}
                  defaultTaskPriority={defaultTaskPriority}
                  onDefaultTaskPriorityChange={setDefaultTaskPriority}
                  sharedMailboxes={sharedMailboxes}
                  onConnectSharedMailbox={openSharedMailboxConnection}
                />
              )}

              {setupType === "personal" && (
                <>
                  {step === "choose" && (
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                      <div className="space-y-3">
                        <div>
                          <p className="text-sm font-semibold">Connect new personal mailbox</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Choose provider first. Sync and privacy settings on the right apply to this connection.
                          </p>
                        </div>
                        <div className="grid gap-3">
                          {PROVIDER_CONFIG.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                if (p.id === "IMAP") {
                                  setStep("imap");
                                  return;
                                }
                                setSelectedOAuthProvider(p.id);
                                setSelectedOAuthEmail("");
                                setStep("providerEmail");
                              }}
                              disabled={connecting !== null}
                              className={cn(
                                "flex w-full items-center gap-3 rounded-2xl border bg-background px-4 py-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-primary/5 disabled:opacity-60",
                                connecting === p.id && "opacity-60",
                              )}
                            >
                              <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border", p.bgColor)}>
                                <Mail className={cn("size-5", p.color)} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold">
                                  Connect {p.label}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {p.description}
                                </p>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {PROVIDER_PERMISSION_COPY[p.id].map((line) => (
                                    <span
                                      key={line}
                                      className="rounded-full border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] text-muted-foreground"
                                    >
                                      {line}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-4">
                        {!isClientPortalUser && (
                          <MailboxLinkSettings
                            sharedMailboxes={sharedMailboxes}
                            value={sharedMailboxLinkId}
                            onChange={setSharedMailboxLinkId}
                          />
                        )}
                        <MailboxSettings
                          syncTimeframe={syncTimeframe}
                          onSyncTimeframeChange={setSyncTimeframe}
                          syncFromDate={syncFromDate}
                          onSyncFromDateChange={setSyncFromDate}
                          saveAttachments={saveAttachments}
                          onSaveAttachmentsChange={setSaveAttachments}
                          orgVisible={orgVisible}
                          onOrgVisibleChange={setOrgVisible}
                          orgVisibleClientMapped={orgVisibleClientMapped}
                          onOrgVisibleClientMappedChange={setOrgVisibleClientMapped}
                          allowOrgSend={allowOrgSend}
                          onAllowOrgSendChange={setAllowOrgSend}
                        />
                      </div>
                    </div>
                  )}

                  {step === "providerEmail" && selectedOAuthProvider && (
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                      <div className="space-y-4 rounded-2xl border border-border/70 bg-background p-4">
                        <button
                          onClick={() => {
                            setStep("choose");
                            setSelectedOAuthProvider(null);
                            setSelectedOAuthEmail("");
                          }}
                          className="text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                          Back to providers
                        </button>
                        <div>
                          <p className="text-sm font-semibold">
                            Choose email for {selectedOAuthProvider === "GMAIL" ? "Gmail" : "Outlook"}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Select the mailbox email address before continuing with OAuth.
                          </p>
                        </div>
                        <div className="space-y-3">
                          {accounts.filter((acc) => acc.provider === selectedOAuthProvider).length > 0 ? (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                                Existing {selectedOAuthProvider === "GMAIL" ? "Gmail" : "Outlook"} accounts
                              </p>
                              <div className="grid gap-2">
                                {accounts
                                  .filter((acc) => acc.provider === selectedOAuthProvider)
                                  .map((acc) => (
                                    <button
                                      key={acc.id}
                                      type="button"
                                      onClick={() => setSelectedOAuthEmail(acc.emailAddress)}
                                      className={cn(
                                        "flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition hover:border-primary/30 hover:bg-primary/5",
                                        selectedOAuthEmail === acc.emailAddress
                                          ? "border-primary bg-primary/10"
                                          : "border-border bg-background",
                                      )}
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold">
                                          {acc.displayName || acc.emailAddress}
                                        </p>
                                        <p className="truncate text-xs text-muted-foreground">
                                          {acc.emailAddress}
                                        </p>
                                      </div>
                                      {selectedOAuthEmail === acc.emailAddress ? (
                                        <CheckCircle2 className="size-4 text-emerald-500" />
                                      ) : null}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          ) : null}
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium">Or enter an email address</label>
                            <Input
                              value={selectedOAuthEmail}
                              onChange={(e) => setSelectedOAuthEmail(e.target.value)}
                              placeholder="user@example.com"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            This will be used as the mailbox email address for the OAuth connection.
                          </p>
                        </div>
                      </div>
                      <div className="space-y-4">
                        {!isClientPortalUser && (
                          <MailboxLinkSettings
                            sharedMailboxes={sharedMailboxes}
                            value={sharedMailboxLinkId}
                            onChange={setSharedMailboxLinkId}
                          />
                        )}
                        <MailboxSettings
                          syncTimeframe={syncTimeframe}
                          onSyncTimeframeChange={setSyncTimeframe}
                          syncFromDate={syncFromDate}
                          onSyncFromDateChange={setSyncFromDate}
                          saveAttachments={saveAttachments}
                          onSaveAttachmentsChange={setSaveAttachments}
                          orgVisible={orgVisible}
                          onOrgVisibleChange={setOrgVisible}
                          orgVisibleClientMapped={orgVisibleClientMapped}
                          onOrgVisibleClientMappedChange={setOrgVisibleClientMapped}
                          allowOrgSend={allowOrgSend}
                          onAllowOrgSendChange={setAllowOrgSend}
                        />
                      </div>
                    </div>
                  )}

                  {step === "imap" && (
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
                      <div className="space-y-4 rounded-2xl border border-border/70 bg-background p-4">
                        <button
                          onClick={() => setStep("choose")}
                          className="text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                          Back to providers
                        </button>
                        <div>
                          <p className="text-sm font-semibold">Connect IMAP mailbox</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Use an app password from your email provider.
                          </p>
                        </div>
                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium">Email address</label>
                            <Input
                              value={imapEmail}
                              onChange={(e) => setImapEmail(e.target.value)}
                              placeholder="you@example.com"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium">Display name (optional)</label>
                            <Input
                              value={imapName}
                              onChange={(e) => setImapName(e.target.value)}
                              placeholder="Your Name"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium">Password / App password</label>
                            <Input
                              type="password"
                              value={imapPassword}
                              onChange={(e) => setImapPassword(e.target.value)}
                              placeholder="••••••••"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-4">
                        {!isClientPortalUser && (
                          <MailboxLinkSettings
                            sharedMailboxes={sharedMailboxes}
                            value={sharedMailboxLinkId}
                            onChange={setSharedMailboxLinkId}
                          />
                        )}
                        <MailboxSettings
                          syncTimeframe={syncTimeframe}
                          onSyncTimeframeChange={setSyncTimeframe}
                          syncFromDate={syncFromDate}
                          onSyncFromDateChange={setSyncFromDate}
                          saveAttachments={saveAttachments}
                          onSaveAttachmentsChange={setSaveAttachments}
                          orgVisible={orgVisible}
                          onOrgVisibleChange={setOrgVisible}
                          orgVisibleClientMapped={orgVisibleClientMapped}
                          onOrgVisibleClientMappedChange={setOrgVisibleClientMapped}
                          allowOrgSend={allowOrgSend}
                          onAllowOrgSendChange={setAllowOrgSend}
                        />
                      </div>
                    </div>
                  )}
                  {accounts.length > 0 && (
                    <div className="space-y-2 rounded-2xl border border-border/70 bg-muted/15 p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Connected accounts
                      </p>
                      <div className="grid gap-3">
                        {accounts.map((acc) => (
                          <ConnectedAccountEditor
                            key={acc.id}
                            account={acc}
                            sharedMailboxes={sharedMailboxes}
                            busy={
                              updateAccountMutation.isPending ||
                              disconnectMutation.isPending
                            }
                            onSave={(data) =>
                              updateAccountMutation.mutate(
                                { accountId: acc.id, data },
                                {
                                  onSuccess: () =>
                                    addToast({
                                      title: "Mailbox updated",
                                      color: "success",
                                    }),
                                  onError: (error) =>
                                    addToast({
                                      title: "Failed to update mailbox",
                                      description: apiErrorMessage(error),
                                      color: "danger",
                                    }),
                                },
                              )
                            }
                            onRemove={() =>
                              disconnectMutation.mutate(acc.id, {
                                onSuccess: () =>
                                  addToast({
                                    title: "Mailbox removed",
                                    color: "success",
                                  }),
                                onError: () =>
                                  addToast({
                                    title: "Failed to remove mailbox",
                                    color: "danger",
                                  }),
                              })
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </ModalBody>
            <ModalFooter>
              <Button variant="outline" onClick={close}>
                Close
              </Button>
              {setupType === "shared" && (
                <Button
                  className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                  onClick={() => handleCreateSharedMailbox(close)}
                  disabled={createSharedMailbox.isPending}
                >
                  {createSharedMailbox.isPending ? "Creating…" : "Create shared mailbox"}
                </Button>
              )}
              {setupType === "personal" && step === "imap" && (
                <Button
                  className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                  onClick={() => handleImapConnect()}
                  disabled={connectMutation.isPending}
                >
                  {connectMutation.isPending ? "Connecting…" : "Connect IMAP"}
                </Button>
              )}
              {setupType === "personal" && step === "providerEmail" && selectedOAuthProvider && (
                <Button
                  className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                  onClick={() =>
                    void handleOAuthConnect(
                      selectedOAuthProvider,
                      undefined,
                      selectedOAuthEmail || undefined,
                    )
                  }
                  disabled={connectMutation.isPending || !selectedOAuthEmail || connecting !== null}
                >
                  {connecting === selectedOAuthProvider ? "Connecting…" : `Connect ${selectedOAuthProvider}`}
                </Button>
              )}
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

function MailboxLinkSettings({
  sharedMailboxes,
  value,
  onChange,
}: {
  sharedMailboxes: SharedMailboxRow[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Users className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            Shared mailbox link
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Optional. Link this Gmail, Outlook, or IMAP connection to a shared
            inbox so the team can work from one mailbox.
          </p>
        </div>
      </div>
      <select
        className="mt-3 h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Keep as personal mailbox</option>
        {sharedMailboxes.map((mailbox) => (
          <option key={mailbox.id} value={mailbox.id}>
            {mailbox.name} · {mailbox.emailAddress}
          </option>
        ))}
      </select>
      <div className="mt-3 grid gap-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-3.5 shrink-0 text-emerald-500" />
          OAuth permission is requested from the user before connection.
        </div>
        <div className="flex items-center gap-2">
          <FolderOpen className="size-3.5 shrink-0 text-sky-500" />
          Outlook imports these folders: {OUTLOOK_IMPORTED_FOLDERS.join(", ")}.
        </div>
      </div>
    </div>
  );
}

function ConnectedAccountEditor({
  account,
  sharedMailboxes,
  busy,
  onSave,
  onRemove,
}: {
  account: EmailAccountRow;
  sharedMailboxes: SharedMailboxRow[];
  busy?: boolean;
  onSave: (data: {
    displayName: string;
    sharedMailboxId: string;
    isDefault: boolean;
    syncTimeframe: EmailSyncTimeframe;
    syncFromDate?: string;
    saveAttachments: boolean;
    orgVisible: boolean;
    orgVisibleClientMapped: boolean;
    allowOrgSend: boolean;
  }) => void;
  onRemove: () => void;
}) {
  const [displayName, setDisplayName] = React.useState(
    account.displayName ?? account.emailAddress,
  );
  const [sharedMailboxId, setSharedMailboxId] = React.useState(
    account.sharedMailboxId ?? "",
  );
  const [visibility, setVisibility] = React.useState<
    "private" | "mapped" | "org"
  >(
    account.orgVisible
      ? "org"
      : account.orgVisibleClientMapped
        ? "mapped"
        : "private",
  );
  const [allowOrgSend, setAllowOrgSend] = React.useState(account.allowOrgSend);
  const [isDefault, setIsDefault] = React.useState(account.isDefault);
  const linkedMailbox = sharedMailboxes.find((mailbox) => mailbox.id === sharedMailboxId);

  React.useEffect(() => {
    setDisplayName(account.displayName ?? account.emailAddress);
    setSharedMailboxId(account.sharedMailboxId ?? "");
    setVisibility(
      account.orgVisible
        ? "org"
        : account.orgVisibleClientMapped
          ? "mapped"
          : "private",
    );
    setAllowOrgSend(account.allowOrgSend);
    setIsDefault(account.isDefault);
  }, [account]);

  return (
    <div className="rounded-2xl border border-border/60 bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <ProviderBadge provider={account.provider} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {account.emailAddress}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {linkedMailbox
                ? `Linked to ${linkedMailbox.name}`
                : "Personal mailbox"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {account.status === "ACTIVE" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-3.5" />
              Active
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-1 text-[10px] font-semibold text-red-700 dark:text-red-300">
              <AlertCircle className="size-3.5" />
              {account.status}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-muted-foreground">Display name</span>
          <Input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>
        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-muted-foreground">Shared mailbox</span>
          <select
            className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
            value={sharedMailboxId}
            onChange={(event) => setSharedMailboxId(event.target.value)}
          >
            <option value="">No shared mailbox</option>
            {sharedMailboxes.map((mailbox) => (
              <option key={mailbox.id} value={mailbox.id}>
                {mailbox.name} · {mailbox.emailAddress}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs">
          <span className="font-medium text-muted-foreground">Visibility</span>
          <select
            className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
            value={visibility}
            onChange={(event) =>
              setVisibility(event.target.value as "private" | "mapped" | "org")
            }
          >
            <option value="private">Private</option>
            <option value="mapped">Client-mapped only</option>
            <option value="org">Visible to whole org</option>
          </select>
        </label>
        <div className="grid gap-2 text-xs">
          <BooleanChoice
            label="Allow organisation send"
            value={allowOrgSend}
            onChange={setAllowOrgSend}
          />
          <BooleanChoice
            label="Make this default mailbox"
            value={isDefault}
            onChange={setIsDefault}
          />
        </div>
      </div>

      {account.provider === "OUTLOOK" ? (
        <div className="mt-3 rounded-xl border border-sky-500/20 bg-sky-500/5 px-3 py-2 text-[11px] text-sky-800 dark:text-sky-300">
          Outlook folders imported: {OUTLOOK_IMPORTED_FOLDERS.join(", ")}.
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          className="text-red-600 hover:text-red-700"
          onClick={onRemove}
          disabled={busy}
        >
          Remove
        </Button>
        <Button
          size="sm"
          className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
          onClick={() =>
            onSave({
              displayName,
              sharedMailboxId,
              isDefault,
              syncTimeframe: account.syncTimeframe,
              ...(account.syncTimeframe === "CUSTOM" && account.syncFromDate
                ? { syncFromDate: account.syncFromDate }
                : {}),
              saveAttachments: account.saveAttachments,
              orgVisible: visibility === "org",
              orgVisibleClientMapped: visibility === "mapped",
              allowOrgSend,
            })
          }
          disabled={busy}
        >
          Save changes
        </Button>
      </div>
    </div>
  );
}

function SharedMailboxSettings({
  name,
  onNameChange,
  email,
  onEmailChange,
  description,
  onDescriptionChange,
  mailboxType,
  onMailboxTypeChange,
  clientId,
  onClientIdChange,
  clients,
  autoCreateTasks,
  onAutoCreateTasksChange,
  teamMembers,
  defaultAssigneeIds,
  onDefaultAssigneeIdsChange,
  defaultDueDays,
  onDefaultDueDaysChange,
  defaultBillingType,
  onDefaultBillingTypeChange,
  defaultTaskValue,
  onDefaultTaskValueChange,
  defaultTaskStatus,
  onDefaultTaskStatusChange,
  defaultTaskPriority,
  onDefaultTaskPriorityChange,
  sharedMailboxes,
  onConnectSharedMailbox,
}: {
  name: string;
  onNameChange: (value: string) => void;
  email: string;
  onEmailChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  mailboxType: "INTERNAL" | "CLIENT";
  onMailboxTypeChange: (value: "INTERNAL" | "CLIENT") => void;
  clientId: string;
  onClientIdChange: (value: string) => void;
  clients: CrmEntityV2ListRow[];
  autoCreateTasks: boolean;
  onAutoCreateTasksChange: (value: boolean) => void;
  teamMembers: TeamMemberRow[];
  defaultAssigneeIds: string[];
  onDefaultAssigneeIdsChange: (value: string[]) => void;
  defaultDueDays: string;
  onDefaultDueDaysChange: (value: string) => void;
  defaultBillingType: "TIME_BASED" | "VALUE_BASED";
  onDefaultBillingTypeChange: (value: "TIME_BASED" | "VALUE_BASED") => void;
  defaultTaskValue: string;
  onDefaultTaskValueChange: (value: string) => void;
  defaultTaskStatus: "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
  onDefaultTaskStatusChange: (value: "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED") => void;
  defaultTaskPriority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  onDefaultTaskPriorityChange: (value: "LOW" | "MEDIUM" | "HIGH" | "URGENT") => void;
  sharedMailboxes: SharedMailboxRow[];
  onConnectSharedMailbox: (
    mailbox: SharedMailboxConnectTarget,
    provider?: Provider,
  ) => void;
}) {
  function toggleAssignee(id: string) {
    onDefaultAssigneeIdsChange(
      defaultAssigneeIds.includes(id)
        ? defaultAssigneeIds.filter((item) => item !== id)
        : [...defaultAssigneeIds, id],
    );
  }

  return (
    <div className="space-y-6">
      {/* Section 1: Basic Information */}
      <div className="space-y-4 rounded-xl border border-border/50 p-4 bg-background">
        {/* <h3 className="text-sm font-semibold text-foreground/80">Mailbox Details</h3> */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-muted-foreground">Mailbox name</label>
            <Input
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Support"
              className="h-10"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-muted-foreground">Email address</label>
            <Input
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="support@company.com"
              className="h-10"
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-muted-foreground">Description</label>
          <Input
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Brief description of this mailbox (Optional)"
            className="h-10"
          />
        </div>
      </div>

      {/* Section 2: Mailbox Type Selection */}
      <div className="space-y-3">
        <label className="text-xs font-medium text-muted-foreground ml-1">Select Mailbox Type</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onMailboxTypeChange("INTERNAL")}
            className={cn(
              "rounded-xl border px-3 py-3 text-left transition",
              mailboxType === "INTERNAL"
                ? "border-primary/40 bg-primary/10"
                : "border-border bg-background hover:bg-muted",
            )}
          >
            <p className="text-sm font-semibold">Internal shared mailbox</p>
            <p className="mt-1 text-xs text-muted-foreground">
              All staff can read, send, create tasks, and reminders.
            </p>
          </button>
          <button
            type="button"
            onClick={() => onMailboxTypeChange("CLIENT")}
            className={cn(
              "rounded-xl border px-3 py-3 text-left transition",
              mailboxType === "CLIENT"
                ? "border-primary/40 bg-primary/10"
                : "border-border bg-background hover:bg-muted",
            )}
          >
            <p className="text-sm font-semibold">Client mailbox</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Every incoming email is treated as related to one client.
            </p>
          </button>
        </div>
      </div>

      {/* Section 3: Conditional Client Settings */}
      {mailboxType === "CLIENT" && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-300 space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium">Assigned client</label>
            <select
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none"
              value={clientId}
              onChange={(e) => onClientIdChange(e.target.value)}
            >
              <option value="">Select client</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.entityName}
                </option>
              ))}
            </select>

          </div>

          <div className="pt-2">
            <BooleanChoice
              label="Automatically create tasks for every received email"
              value={autoCreateTasks}
              onChange={onAutoCreateTasksChange}
            />

          </div>

          {autoCreateTasks && (
            <div className="mt-4 space-y-4 border-t border-primary/10 pt-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Default assignees</p>

                {/* UI Update: Selected Users as Tags (No logic change) */}
                <div className="flex flex-wrap gap-1.5 min-h-6.5">
                  {teamMembers.filter(m => defaultAssigneeIds.includes(m.id)).length === 0 ? (
                    <span className="text-[10px] text-muted-foreground italic px-1">No one selected</span>
                  ) : (
                    teamMembers.filter(m => defaultAssigneeIds.includes(m.id)).map(member => (
                      <div
                        key={member.id}
                        className="flex items-center gap-1 bg-primary/10 border border-primary/20 text-primary px-2 py-0.5 rounded-full text-[10px] font-medium"
                      >
                        <span>{member.fullName || member.email}</span>
                        <button
                          type="button"
                          onClick={() => toggleAssignee(member.id)} // Same old function
                          className="hover:text-destructive transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="max-h-28 overflow-y-auto rounded-lg border border-border/60 bg-background p-1">
                  {teamMembers.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground">No staff members found</p>
                  ) : (
                    teamMembers.map((member) => {
                      const isSelected = defaultAssigneeIds.includes(member.id);
                      return (
                        <label
                          key={member.id}
                          className={cn(
                            "flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-all text-xs",
                            isSelected ? "bg-primary/5 font-medium" : "hover:bg-muted"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleAssignee(member.id)}
                            className="accent-primary h-3.5 w-3.5"
                          />
                          <span className={isSelected ? "text-primary" : "text-foreground"}>
                            {member.fullName || member.email}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Due within days</label>
                  <Input type="number" min={0} value={defaultDueDays} onChange={(e) => onDefaultDueDaysChange(e.target.value)} />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Task type</label>
                  <select
                    className="h-10.5 rounded-xl border bg-background px-3 text-sm outline-none"
                    value={defaultBillingType}
                    onChange={(e) =>
                      onDefaultBillingTypeChange(
                        e.target.value as "TIME_BASED" | "VALUE_BASED",
                      )
                    }
                  >
                    <option value="TIME_BASED">Time-based</option>
                    <option value="VALUE_BASED">Value-based</option>
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Default status</label>
                  <select
                    className="h-10.5 rounded-xl border bg-background px-3 text-sm outline-none"
                    value={defaultTaskStatus}
                    onChange={(e) => onDefaultTaskStatusChange(e.target.value as "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED")}
                  >
                    <option value="TODO">To do</option>
                    <option value="IN_PROGRESS">In progress</option>
                    <option value="REVIEW">Review</option>
                    <option value="COMPLETED">Completed</option>
                  </select>

                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium">Default priority</label>
                  <select
                    className="h-10.5 rounded-xl border bg-background px-3 text-sm outline-none"
                    value={defaultTaskPriority}
                    onChange={(e) => onDefaultTaskPriorityChange(e.target.value as "LOW" | "MEDIUM" | "HIGH" | "URGENT")}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>

                </div>

                {defaultBillingType === "VALUE_BASED" && (
                  <label className="space-y-1.5 text-xs font-medium">
                    <span>Default task value</span>
                    <Input
                      type="number"
                      min={0}
                      value={defaultTaskValue}
                      onChange={(e) => onDefaultTaskValueChange(e.target.value)}
                    />
                  </label>
                )}


              </div>
            </div>
          )}
        </div>
      )
      }

      {/* Info Footer */}
      {sharedMailboxes.length > 0 ? (
        <div className="space-y-3 rounded-xl border border-border/50 bg-background p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Connect provider to shared mailbox
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Shared inbox record banane ke baad usko direct Gmail, Outlook, ya IMAP
                connection ke sath attach karo.
              </p>
            </div>
          </div>
          <div className="grid gap-3">
            {sharedMailboxes.map((mailbox) => (
              <div
                key={mailbox.id}
                className="rounded-xl border border-border/60 bg-muted/20 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {mailbox.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {mailbox.emailAddress}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {mailbox._count.accounts} connected account
                      {mailbox._count.accounts === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onConnectSharedMailbox(mailbox, "GMAIL")}
                    >
                      Connect Gmail
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onConnectSharedMailbox(mailbox, "OUTLOOK")}
                    >
                      Connect Outlook
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onConnectSharedMailbox(mailbox, "IMAP")}
                    >
                      Connect IMAP
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex items-start gap-2 rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground border border-border/40">
        <div className="mt-0.5">ℹ️</div>
        <p>
          Attachments for shared mailboxes are marked to save in File Center. The
          mailbox folder is locked against rename/delete by design.
        </p>
      </div>
    </div >
  );
}

function MailboxSettings({
  syncTimeframe,
  onSyncTimeframeChange,
  syncFromDate,
  onSyncFromDateChange,
  saveAttachments,
  onSaveAttachmentsChange,
  orgVisible,
  onOrgVisibleChange,
  orgVisibleClientMapped,
  onOrgVisibleClientMappedChange,
  allowOrgSend,
  onAllowOrgSendChange,
}: {
  syncTimeframe: EmailSyncTimeframe;
  onSyncTimeframeChange: (value: EmailSyncTimeframe) => void;
  syncFromDate: string;
  onSyncFromDateChange: (value: string) => void;
  saveAttachments: boolean;
  onSaveAttachmentsChange: (value: boolean) => void;
  orgVisible: boolean;
  onOrgVisibleChange: (value: boolean) => void;
  orgVisibleClientMapped: boolean;
  onOrgVisibleClientMappedChange: (value: boolean) => void;
  allowOrgSend: boolean;
  onAllowOrgSendChange: (value: boolean) => void;
}) {
  const visibilityPreset = orgVisible
    ? "PUBLIC"
    : orgVisibleClientMapped
      ? "CLIENT_VISIBLE"
      : "PRIVATE";

  return (
    <div className="space-y-4 rounded-2xl border border-border/70 bg-muted/15 p-4">
      <div>
        <p className="text-sm font-semibold">Sync and privacy</p>
        <p className="mt-1 text-xs text-muted-foreground">
          These settings are saved with the mailbox.
        </p>
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-medium">Email sync timeframe</label>
        <select
          className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none"
          value={syncTimeframe}
          onChange={(e) =>
            onSyncTimeframeChange(e.target.value as EmailSyncTimeframe)
          }
        >
          {SYNC_TIMEFRAMES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {syncTimeframe === "CUSTOM" && (
          <Input
            type="date"
            value={syncFromDate}
            onChange={(e) => onSyncFromDateChange(e.target.value)}
          />
        )}
      </div>

      <BooleanChoice
        label="Save attachments from synced emails"
        value={saveAttachments}
        onChange={onSaveAttachmentsChange}
      />

      <div className="space-y-2">
        <p className="text-xs font-medium">Mailbox visibility</p>
        <div className="grid gap-2">
          {[
            {
              id: "PRIVATE",
              label: "Private mailbox",
              description: "Only the owner sees messages by default.",
            },
            {
              id: "CLIENT_VISIBLE",
              label: "Private + client emails visible",
              description: "Only emails linked to clients are shared. Individual emails can still be marked private.",
            },
            {
              id: "PUBLIC",
              label: "Public mailbox",
              description: "All synced emails are visible to the organization.",
            },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                if (preset.id === "PRIVATE") {
                  onOrgVisibleChange(false);
                  onOrgVisibleClientMappedChange(false);
                } else if (preset.id === "CLIENT_VISIBLE") {
                  onOrgVisibleChange(false);
                  onOrgVisibleClientMappedChange(true);
                } else {
                  onOrgVisibleChange(true);
                  onOrgVisibleClientMappedChange(false);
                }
              }}
              className={cn(
                "rounded-xl border px-3 py-3 text-left transition",
                visibilityPreset === preset.id
                  ? "border-primary/40 bg-primary/10"
                  : "border-border bg-background hover:bg-muted",
              )}
            >
              <p className="text-sm font-semibold">{preset.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      <BooleanChoice
        label="Allow others to send emails on behalf of this mailbox"
        value={allowOrgSend}
        onChange={onAllowOrgSendChange}
      />
    </div>
  );
}

function BooleanChoice({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-medium text-foreground">{label}</span>
      <div className="flex rounded-lg border border-border/70 p-0.5">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={cn(
            "rounded-md px-3 py-1 text-xs",
            value
              ? "bg-[#6366F1] text-white"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Yes
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={cn(
            "rounded-md px-3 py-1 text-xs",
            !value
              ? "bg-muted text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          No
        </button>
      </div>
    </div>
  );
}

function ProviderTag({ provider }: { provider: string }) {
  const config: Record<string, { label: string; className: string }> = {
    GMAIL: {
      label: "Gmail",
      className: "bg-red-50 text-red-600 border-red-200 dark:bg-red-950/30 dark:border-red-800/40",
    },
    OUTLOOK: {
      label: "Outlook",
      className: "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800/40",
    },
    IMAP: {
      label: "IMAP",
      className: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/40 dark:border-slate-700",
    },
  };
  const { label, className } = config[provider] ?? {
    label: provider,
    className: "bg-muted text-muted-foreground border-border",
  };
  return (
    <span className={cn("mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none", className)}>
      {label}
    </span>
  );
}

function ProviderBadge({ provider }: { provider: string }) {
  if (provider === "GMAIL")
    return (
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/40">
        <span className="text-xs font-bold text-red-600">G</span>
      </div>
    );
  if (provider === "OUTLOOK")
    return (
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950/40">
        <span className="text-xs font-bold text-blue-600">O</span>
      </div>
    );
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
      <Mail className="size-4 text-muted-foreground" />
    </div>
  );
}
