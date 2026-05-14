"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";

// ─── Types ────────────────────────────────────────────────────────────────────

export type EmailFolder =
  | "INBOX"
  | "SENT"
  | "DRAFT"
  | "TRASH"
  | "SPAM"
  | "ARCHIVE";

export type EmailProvider = "GMAIL" | "OUTLOOK" | "IMAP";
export type EmailSyncTimeframe =
  | "FULL"
  | "LAST_12_MONTHS"
  | "LAST_2_YEARS"
  | "LAST_3_YEARS"
  | "CUSTOM";

export type EmailAccountRow = {
  id: string;
  userId: string;
  provider: EmailProvider;
  emailAddress: string;
  displayName: string | null;
  status: "ACTIVE" | "ERROR" | "DISCONNECTED";
  isDefault: boolean;
  isShared: boolean;
  syncTimeframe: EmailSyncTimeframe;
  syncFromDate: string | null;
  saveAttachments: boolean;
  orgVisible: boolean;
  orgVisibleClientMapped: boolean;
  allowOrgSend: boolean;
  isOwner: boolean;
  canViewAll: boolean;
  canSend: boolean;
  sharedMailboxId: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  createdAt: string;
};

export type EmailTag = {
  id: string;
  name: string;
  color: string;
  _count?: { messages: number };
};

export type EmailMessageRow = {
  id: string;
  accountId: string;
  threadId: string | null;
  externalId: string;
  subject: string;
  snippet: string | null;
  fromName: string | null;
  fromAddress: string;
  toAddresses: string[];
  ccAddresses: string[];
  folder: EmailFolder;
  isRead: boolean;
  isStarred: boolean;
  isPinned: boolean;
  isFlagged: boolean;
  isPrivate: boolean;
  status: "OPEN" | "IN_PROGRESS" | "CLOSED";
  hasAttachments: boolean;
  receivedAt: string;
  sentAt: string | null;
  assignedToId: string | null;
  crmEntityId: string | null;
  tags: EmailTag[];
  account: {
    emailAddress: string;
    provider: EmailProvider;
    displayName: string | null;
  };
  assignedTo: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
  } | null;
};

export type EmailMessageDetail = EmailMessageRow & {
  bodyHtml: string | null;
  bodyText: string | null;
  bccAddresses: string[];
  internalNote: string | null;
  attachments: Array<{ name: string; url: string; size?: number }>;
  thread: { id: string; subject: string; messageCount: number } | null;
};

export type EmailMessagesPage = {
  data: EmailMessageRow[];
  total: number;
  unreadCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

function normalizeEmailMessagesPage(
  response:
    | EmailMessagesPage
    | { data?: EmailMessagesPage | EmailMessageRow[] }
    | EmailMessageRow[],
): EmailMessagesPage {
  const page =
    !Array.isArray(response) &&
    response.data &&
    !Array.isArray(response.data) &&
    "totalPages" in response.data
      ? response.data
      : response;

  if (Array.isArray(page)) {
    return {
      data: page,
      total: page.length,
      unreadCount: page.filter((message) => !message.isRead).length,
      page: 1,
      pageSize: page.length,
      totalPages: 1,
    };
  }

  const normalizedPage = page as Partial<EmailMessagesPage>;
  const messages = Array.isArray(normalizedPage.data) ? normalizedPage.data : [];
  return {
    data: messages,
    total:
      typeof normalizedPage.total === "number"
        ? normalizedPage.total
        : messages.length,
    unreadCount:
      typeof normalizedPage.unreadCount === "number"
        ? normalizedPage.unreadCount
        : messages.filter((message) => !message.isRead).length,
    page: typeof normalizedPage.page === "number" ? normalizedPage.page : 1,
    pageSize:
      typeof normalizedPage.pageSize === "number"
        ? normalizedPage.pageSize
        : messages.length,
    totalPages:
      typeof normalizedPage.totalPages === "number"
        ? normalizedPage.totalPages
        : 1,
  };
}

function normalizeEmailMessageDetail(
  response: EmailMessageDetail | { data?: EmailMessageDetail },
): EmailMessageDetail {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    response.data
  ) {
    return response.data;
  }
  return response as EmailMessageDetail;
}

export type SharedMailboxRow = {
  id: string;
  name: string;
  emailAddress: string;
  description: string | null;
  isActive: boolean;
  mailboxType?: "INTERNAL" | "CLIENT";
  crmEntityId?: string | null;
  autoCreateTasks?: boolean;
  defaultTaskAssigneeIds?: string[];
  defaultTaskDueDays?: number | null;
  defaultTaskBillingType?: "TIME_BASED" | "VALUE_BASED";
  defaultTaskValue?: number | string | null;
  defaultTaskStatus?: "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
  defaultTaskPriority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  saveAttachmentsToFileCenter?: boolean;
  fileCenterFolderId?: string | null;
  fileCenterFolderLocked?: boolean;
  _count: { members: number; accounts: number };
  members: Array<{ role: string }>;
};

export type EmailTemplateRow = {
  id: string;
  name: string;
  subject: string;
  isShared: boolean;
  createdById: string;
  createdAt: string;
};

export type EmailSignatureRow = {
  id: string;
  accountId: string;
  name: string;
  bodyHtml: string;
  isDefault: boolean;
};

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const emailCenterQK = {
  accounts: () => ["email-center", "accounts"] as const,
  messages: (params: object) => ["email-center", "messages", params] as const,
  messageDetail: (id: string) => ["email-center", "messages", id] as const,
  unreadCounts: (accountId?: string) =>
    ["email-center", "unread-counts", accountId ?? "all"] as const,
  tags: () => ["email-center", "tags"] as const,
  sharedMailboxes: () => ["email-center", "shared-mailboxes"] as const,
  sharedMailboxDetail: (id: string) =>
    ["email-center", "shared-mailboxes", id] as const,
  templates: () => ["email-center", "templates"] as const,
  templateDetail: (id: string) => ["email-center", "templates", id] as const,
  signatures: () => ["email-center", "signatures"] as const,
  rules: () => ["email-center", "rules"] as const,
};

// ─── Accounts ─────────────────────────────────────────────────────────────────

export function useEmailAccountsQuery() {
  return useQuery({
    queryKey: emailCenterQK.accounts(),
    queryFn: () =>
      apiGet<{ data?: EmailAccountRow[] } | EmailAccountRow[]>(
        "/api/email-center/accounts",
      ).then((r) => (Array.isArray(r) ? r : r.data ?? [])),
    staleTime: 30_000,
  });
}

export function useConnectEmailAccountMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      provider: EmailProvider;
      emailAddress: string;
      displayName?: string;
      accessToken: string;
      refreshToken?: string;
      isDefault?: boolean;
      syncTimeframe?: EmailSyncTimeframe;
      syncFromDate?: string;
      saveAttachments?: boolean;
      orgVisible?: boolean;
      orgVisibleClientMapped?: boolean;
      allowOrgSend?: boolean;
    }) => apiPost("/api/email-center/accounts", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: emailCenterQK.accounts() }),
  });
}

export function useDisconnectEmailAccountMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      apiDelete(`/api/email-center/accounts/${accountId}`),
    onMutate: async (accountId: string) => {
      await qc.cancelQueries({ queryKey: emailCenterQK.accounts() });
      const previous = qc.getQueryData<EmailAccountRow[]>(emailCenterQK.accounts());
      qc.setQueryData<EmailAccountRow[]>(
        emailCenterQK.accounts(),
        (old) => old?.filter((a) => a.id !== accountId) ?? [],
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(emailCenterQK.accounts(), ctx.previous);
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: emailCenterQK.accounts() }),
  });
}

export function useSyncAccountMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      apiPost(`/api/email-center/accounts/${accountId}/sync`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      qc.invalidateQueries({ queryKey: emailCenterQK.unreadCounts() });
    },
  });
}

export function useSyncAllMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost("/api/email-center/sync", {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      qc.invalidateQueries({ queryKey: emailCenterQK.unreadCounts() });
    },
  });
}

// ─── Messages ─────────────────────────────────────────────────────────────────

export function useEmailMessagesQuery(params: {
  folder?: EmailFolder;
  accountId?: string;
  sharedMailboxId?: string;
  tagId?: string;
  q?: string;
  from?: string;
  unreadOnly?: boolean;
  starredOnly?: boolean;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: emailCenterQK.messages(params),
    queryFn: () => {
      const sp = new URLSearchParams();
      if (params.folder) sp.set("folder", params.folder);
      if (params.accountId) sp.set("accountId", params.accountId);
      if (params.sharedMailboxId) sp.set("sharedMailboxId", params.sharedMailboxId);
      if (params.tagId) sp.set("tagId", params.tagId);
      if (params.q) sp.set("q", params.q);
      if (params.from) sp.set("from", params.from);
      if (params.unreadOnly) sp.set("unreadOnly", "true");
      if (params.starredOnly) sp.set("starredOnly", "true");
      if (params.page) sp.set("page", String(params.page));
      if (params.pageSize) sp.set("pageSize", String(params.pageSize));
      return apiGet<
        EmailMessagesPage | { data?: EmailMessagesPage | EmailMessageRow[] }
      >(
        `/api/email-center/messages?${sp.toString()}`,
      ).then(normalizeEmailMessagesPage);
    },
    staleTime: 15_000,
    placeholderData: (prev) => prev,
  });
}

export function useEmailMessageDetailQuery(messageId: string | null) {
  return useQuery({
    queryKey: emailCenterQK.messageDetail(messageId ?? ""),
    queryFn: () =>
      apiGet<EmailMessageDetail | { data?: EmailMessageDetail }>(
        `/api/email-center/messages/${messageId}`,
      ).then(normalizeEmailMessageDetail),
    enabled: !!messageId,
    staleTime: 30_000,
  });
}

export function useUnreadCountsQuery(accountId?: string) {
  return useQuery({
    queryKey: emailCenterQK.unreadCounts(accountId),
    queryFn: () => {
      const sp = accountId ? `?accountId=${accountId}` : "";
      return apiGet<Record<string, number>>(
        `/api/email-center/messages/unread-counts${sp}`,
      );
    },
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
}

export function useUpdateMessageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      messageId,
      data,
    }: {
      messageId: string;
      data: Partial<{
        isRead: boolean;
        isStarred: boolean;
        isPinned: boolean;
        isFlagged: boolean;
        isPrivate: boolean;
        folder: EmailFolder;
        status: "OPEN" | "IN_PROGRESS" | "CLOSED";
        assignedToId: string;
        internalNote: string;
        crmEntityId: string;
      }>;
    }) => apiPatch(`/api/email-center/messages/${messageId}`, data),
    onSuccess: (_, { messageId }) => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      qc.invalidateQueries({ queryKey: emailCenterQK.messageDetail(messageId) });
      qc.invalidateQueries({ queryKey: emailCenterQK.unreadCounts() });
    },
  });
}

export function useBulkUpdateMessagesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      messageIds?: string[];
      isRead?: boolean;
      folder?: EmailFolder;
    }) => apiPatch("/api/email-center/messages", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      qc.invalidateQueries({ queryKey: emailCenterQK.unreadCounts() });
    },
  });
}

export function useTrashMessageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) =>
      apiDelete(`/api/email-center/messages/${messageId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
    },
  });
}

export function useAddTagToMessageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, tagId }: { messageId: string; tagId: string }) =>
      apiPost(`/api/email-center/messages/${messageId}/tags/${tagId}`, {}),
    onSuccess: (_, { messageId }) => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      qc.invalidateQueries({ queryKey: emailCenterQK.messageDetail(messageId) });
    },
  });
}

export function useRemoveTagFromMessageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, tagId }: { messageId: string; tagId: string }) =>
      apiDelete(`/api/email-center/messages/${messageId}/tags/${tagId}`),
    onSuccess: (_, { messageId }) => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
      qc.invalidateQueries({ queryKey: emailCenterQK.messageDetail(messageId) });
    },
  });
}

export function useSendEmailMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      accountId: string;
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject: string;
      bodyHtml?: string;
      bodyText?: string;
      replyToMessageId?: string;
      signatureId?: string;
      scheduledAt?: string;
      attachmentUrls?: string[];
      attachmentFiles?: Array<{
        name: string;
        contentType?: string;
        contentBase64: string;
      }>;
    }) => apiPost("/api/email-center/messages/send", dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["email-center", "messages"] });
    },
  });
}

// ─── Tags ─────────────────────────────────────────────────────────────────────

export function useEmailTagsQuery() {
  return useQuery({
    queryKey: emailCenterQK.tags(),
    queryFn: () =>
      apiGet<{ data?: EmailTag[] } | EmailTag[]>(
        "/api/email-center/tags",
      ).then((r) => (Array.isArray(r) ? r : (r as { data?: EmailTag[] }).data ?? [])),
    staleTime: 60_000,
  });
}

export function useCreateEmailTagMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: { name: string; color?: string }) =>
      apiPost("/api/email-center/tags", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: emailCenterQK.tags() }),
  });
}

export function useUpdateEmailTagMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...dto }: { id: string; name?: string; color?: string }) =>
      apiPatch(`/api/email-center/tags/${id}`, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: emailCenterQK.tags() }),
  });
}

export function useDeleteEmailTagMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tagId: string) =>
      apiDelete(`/api/email-center/tags/${tagId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: emailCenterQK.tags() }),
  });
}

// ─── Shared Mailboxes ─────────────────────────────────────────────────────────

export function useSharedMailboxesQuery() {
  return useQuery({
    queryKey: emailCenterQK.sharedMailboxes(),
    queryFn: () =>
      apiGet<SharedMailboxRow[] | { data?: SharedMailboxRow[] }>(
        "/api/email-center/shared-mailboxes",
      ).then((r) => (Array.isArray(r) ? r : (r as { data?: SharedMailboxRow[] }).data ?? [])),
    staleTime: 60_000,
  });
}

export function useCreateSharedMailboxMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      name: string;
      emailAddress: string;
      description?: string;
      mailboxType?: "INTERNAL" | "CLIENT";
      crmEntityId?: string;
      autoCreateTasks?: boolean;
      defaultTaskAssigneeIds?: string[];
      defaultTaskDueDays?: number;
      defaultTaskBillingType?: "TIME_BASED" | "VALUE_BASED";
      defaultTaskValue?: number;
      defaultTaskStatus?: "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
      defaultTaskPriority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    }) => apiPost("/api/email-center/shared-mailboxes", dto),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: emailCenterQK.sharedMailboxes() }),
  });
}

// ─── Templates & Signatures ───────────────────────────────────────────────────

export function useEmailTemplatesQuery() {
  return useQuery({
    queryKey: emailCenterQK.templates(),
    queryFn: () =>
      apiGet<EmailTemplateRow[] | { data?: EmailTemplateRow[] }>(
        "/api/email-center/templates",
      ).then((r) => (Array.isArray(r) ? r : (r as { data?: EmailTemplateRow[] }).data ?? [])),
    staleTime: 60_000,
  });
}

export function useEmailTemplateDetailQuery(templateId: string | null) {
  return useQuery({
    queryKey: emailCenterQK.templateDetail(templateId ?? ""),
    queryFn: () =>
      apiGet<{ subject: string; bodyHtml: string }>(
        `/api/email-center/templates/${templateId}`,
      ),
    enabled: !!templateId,
  });
}

export function useCreateEmailTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      name: string;
      subject: string;
      bodyHtml: string;
      isShared?: boolean;
    }) => apiPost("/api/email-center/templates", dto),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: emailCenterQK.templates() }),
  });
}

export function useEmailSignaturesQuery() {
  return useQuery({
    queryKey: emailCenterQK.signatures(),
    queryFn: () =>
      apiGet<EmailSignatureRow[] | { data?: EmailSignatureRow[] }>(
        "/api/email-center/signatures",
      ).then((r) => (Array.isArray(r) ? r : (r as { data?: EmailSignatureRow[] }).data ?? [])),
    staleTime: 60_000,
  });
}

export function useCreateEmailSignatureMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      accountId: string;
      name: string;
      bodyHtml: string;
      isDefault?: boolean;
    }) => apiPost("/api/email-center/signatures", dto),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: emailCenterQK.signatures() }),
  });
}
