"use client";

import * as React from "react";
import {
  Mail,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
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
  type EmailSyncTimeframe,
} from "@/hooks/email-center/use-email-center";
import { apiErrorMessage, apiGet } from "@/lib/api-client";
import { GOOGLE_WEB_CLIENT_ID } from "@/lib/google-auth";
import { unwrapApiData, type ApiSuccessEnvelope } from "@/lib/api-envelope";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";


interface AccountSetupModalProps {
  onClose: () => void;
}

type Provider = "GMAIL" | "OUTLOOK" | "IMAP";

const SYNC_TIMEFRAMES: Array<{ value: EmailSyncTimeframe; label: string }> = [
  { value: "FULL", label: "Full Mailbox" },
  { value: "LAST_12_MONTHS", label: "Last 12 Months" },
  { value: "LAST_2_YEARS", label: "Last 2 Years" },
  { value: "LAST_3_YEARS", label: "Last 3 Years" },
  { value: "CUSTOM", label: "Custom Date" },
];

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
    {
      id: "IMAP",
      label: "Other Email Provider (IMAP)",
      color: "text-slate-600", // Ek neutral professional color
      bgColor: "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800",
      description: "Connect Yahoo, iCloud, or your private work email",
    },
    // {
    //   id: "IMAP",
    //   label: "Custom (IMAP)",
    //   color: "text-foreground",
    //   bgColor: "bg-muted/40 border-border/60",
    //   description: "Any email provider via IMAP/SMTP",
    // },
  ];

export function AccountSetupModal({ onClose }: AccountSetupModalProps) {
  const { data: accounts = [] } = useEmailAccountsQuery();
  const { data: crmList } = useCrmEntities(undefined, { pageSize: 100 });
  const { data: teamMembers = [] } = useTeamMembersQuery();
  const connectMutation = useConnectEmailAccountMutation();
  const createSharedMailbox = useCreateSharedMailboxMutation();
  const disconnectMutation = useDisconnectEmailAccountMutation();

  const [setupType, setSetupType] = React.useState<"personal" | "shared">("personal");
  const [step, setStep] = React.useState<"choose" | "imap">("choose");
  const [connecting, setConnecting] = React.useState<Provider | null>(null);
  const [pendingRemoveId, setPendingRemoveId] = React.useState<string | null>(null);

  const [imapEmail, setImapEmail] = React.useState("");
  const [imapPassword, setImapPassword] = React.useState("");
  const [imapName, setImapName] = React.useState("");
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

  async function handleOAuthConnect(provider: "GMAIL" | "OUTLOOK") {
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

  function handleImapConnect() {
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
        ...settingsPayload,
      },
      {
        onSuccess: () => {
          addToast({ title: "IMAP account connected", color: "success" });
          setStep("choose");
          setImapEmail("");
          setImapPassword("");
          setImapName("");
        },
        onError: () =>
          addToast({ title: "Failed to connect IMAP", color: "danger" }),
      },
    );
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
        onSuccess: (data) => {
          addToast({ title: "Shared mailbox created successfully!", color: "success" });
          setSharedName("");
          setSharedEmail("");
          setSharedDescription("");
          setSharedMailboxType("INTERNAL");
          setSharedClientId("");
          setAutoCreateTasks(false);
          setDefaultAssigneeIds([]);
          setDefaultDueDays("3");
          setTimeout(() => closeModal(), 500);
        },
        onError: (error) => {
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
                    Add a personal mailbox or set up a shared mailbox for the team.
                  </p>
                </div>
              </div>
            </ModalHeader>
            <ModalBody className="gap-4">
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

              {setupType === "shared" && (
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
                                if (p.id === "IMAP") setStep("imap");
                                else void handleOAuthConnect(p.id);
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
                              </div>
                              <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
                            </button>
                          ))}
                        </div>
                      </div>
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
                  )}
                  {accounts.length > 0 && (
                    <div className="space-y-2 rounded-2xl border border-border/70 bg-muted/15 p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Connected accounts
                      </p>
                      {/* {console.log(accounts, "acaccountsaccountscounts")} */}
                      <div className="grid gap-2 sm:grid-cols-2">
                        {accounts.map((acc) => (
                          <div
                            key={acc.id}
                            className="flex items-center gap-3 rounded-xl border border-border/60 bg-background px-3 py-2.5"
                          >
                            <ProviderBadge provider={acc.provider} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">
                                {acc.displayName ?? acc.emailAddress}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {acc.emailAddress}
                              </p>
                              <ProviderTag provider={acc.provider} />
                            </div>
                            {acc.status === "ACTIVE" ? (
                              <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                            ) : (
                              <AlertCircle className="size-4 shrink-0 text-red-500" />
                            )}
                            {pendingRemoveId === acc.id ? (
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-red-500 hover:bg-red-50 hover:text-red-600"
                                  disabled={disconnectMutation.isPending}
                                  onClick={() => {
                                    disconnectMutation.mutate(acc.id, {
                                      onSuccess: () => setPendingRemoveId(null),
                                      onError: () => setPendingRemoveId(null),
                                    });
                                  }}
                                >
                                  {disconnectMutation.isPending ? "Removing…" : "Confirm"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-muted-foreground"
                                  disabled={disconnectMutation.isPending}
                                  onClick={() => setPendingRemoveId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs text-red-500 hover:text-red-600"
                                onClick={() => setPendingRemoveId(acc.id)}
                              >
                                Remove
                              </Button>
                            )}
                          </div>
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
                  onClick={handleImapConnect}
                  disabled={connectMutation.isPending}
                >
                  {connectMutation.isPending ? "Connecting…" : "Connect IMAP"}
                </Button>
              )}
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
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
                    onChange={(e) => onDefaultBillingTypeChange(e.target.value as any)}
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
