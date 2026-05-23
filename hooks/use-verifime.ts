"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPostForm } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

// ─── Types ────────────────────────────────────────────────────────────────

export type VerifimePricingItem = {
  label: string;
  description: string;
  price: number | null;
  isPOA: boolean;
  category: "INDIVIDUAL" | "ORGANISATION" | "ADDITIONAL";
};

export type VerifimePricing = Record<string, VerifimePricingItem>;

export type VerifimeConnectionInfo = {
  isConnected: boolean;
  connection: {
    connectedAt: string;
    totalOrders: number;
    totalSpent: number;
  } | null;
};

export type VerifimeVerificationItem = {
  type: string;
  label: string;
  price: number;
  quantity: number;
};

export type VerifimeOrderStatus =
  | "PENDING_INVITE"
  | "INVITE_SENT"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "EXPIRED";

export type VerifimeOrder = {
  id: string;
  clientId: string;
  crmEntityId: string;
  createdByUserId: string;
  endClientEmail: string;
  endClientName: string | null;
  endClientPhone: string | null;
  verificationItems: VerifimeVerificationItem[];
  totalAmount: number;
  verifimeStatus: VerifimeOrderStatus;
  stripePaymentStatus: string;
  verifimeReferenceId: string | null;
  verifimeInviteId: string | null;
  assessmentStatus: string | null;
  verificationReportUrl: string | null;
  verifimeResultData: unknown;
  inviteSentAt: string | null;
  completedAt: string | null;
  expiredAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PriceLineItem = {
  type: string;
  label: string;
  pricePerUnit: number | null;
  quantity: number;
  total: number;
};

export type PricePoaItem = {
  type: string;
  label: string;
  price: string;
  quantity: number;
};

export type PriceCalculationResult = {
  lineItems: PriceLineItem[];
  poaItems: PricePoaItem[];
  totalAmount: number;
  currency: string;
  note: string | null;
};

export type CreateOrderPayload = {
  crmEntityId: string;
  endClientEmail: string;
  endClientName?: string;
  endClientPhone?: string;
  verificationTypes: Array<{ type: string; quantity?: number }>;
};

export type CreateOrderResult = {
  orderId: string;
  referenceId: string;
  totalCharged: number;
  currency: string;
  inviteSent: boolean;
  stripePaymentIntentId?: string;
};

export type AnalyzePdfResult = {
  allPricing: VerifimePricing;
  suggestedKeys: string[];
  aiReasoning: string;
  documentName: string;
};

// ─── Additional types ─────────────────────────────────────────────────────

export type VerifimeOnboardingStatus = {
  currentStep: number;
  programType: "existing" | "new" | null;
  programUploaded: boolean;
  consentGiven: boolean;
  paymentDone: boolean;
  isComplete: boolean;
  isPaymentEnabled?: boolean;
  connection?: any;
};

export type VerifimeProgramInfo = {
  programType: "existing_upload" | "guided_form" | null;
  status: "draft" | "complete" | "pending_submission";
  aiSummary: string | null;
  riskFactors: Array<{ name: string; level: "LOW" | "MEDIUM" | "HIGH"; description: string }>;
  mitigationFactors: Array<{ name: string; description: string }>;
};

export type VerifimeSettings = {
  verificationFrequency: "one_time" | "yearly" | "every_2_years";
  autoRunChecks: boolean;
  defaultChecks: string[];
  favoriteChecks: string[];
};

export type VerifimeConnectionDetail = {
  isConnected: boolean;
  connection: {
    connectedAt: string;
    totalOrders: number;
    totalSpent: number;
    verifimeOrgCode: string | null;
    onboardingStatus: string | null;
    riskMappings: {
      recommendedChecks: string[];
      otherChecks: string[];
    };
  } | null;
};

export type VerifimeOrgChecks = {
  favorites: Array<{ type: string; label: string; price: number | null; isPOA: boolean }>;
  recommended: Array<{ type: string; label: string; price: number | null; isPOA: boolean }>;
  others: Array<{ type: string; label: string; price: number | null; isPOA: boolean }>;
  currentSelection: string[];
};

export type VerifimeScheduleStatus = "ACTIVE" | "PENDING_CONFIRMATION" | "OVERDUE" | "ONE_TIME_DONE";

export type VerifimeSchedule = {
  id: string;
  crmEntityId: string;
  clientEmail: string;
  clientName: string | null;
  clientPhone: string | null;
  selectedChecks: string[];
  status: VerifimeScheduleStatus;
  nextDueDate: string | null;
  lastVerificationDate: string | null;
};

export type VerifimeResultStatus = "PASS" | "FAIL" | "PARTIAL" | "PROCESSING" | "EXPIRED";

export type VerifimeScheduleResult = {
  id: string;
  createdAt: string;
  status: VerifimeResultStatus;
  riskRating: "LOW" | "MEDIUM" | "HIGH" | null;
  totalAmount: number;
  triggeredBy: string | null;
};

export type VerifimeScheduleResultDetail = {
  id: string;
  overallStatus: VerifimeResultStatus;
  riskRating: "LOW" | "MEDIUM" | "HIGH" | null;
  assessmentStatus: string | null;
  reportUrl: string | null;
  completedAt: string | null;
  checks: Array<{ name: string; status: string; message: string | null }>;
  passedChecks: number;
  failedChecks: number;
};

// ─── Scoped run-check types ───────────────────────────────────────────────

export type RunCheckScope =
  | { scope: "entity" }
  | { scope: "all_contacts"; checkTypes?: string[] }
  | { scope: "single_contact"; contactId: string; checkTypes?: string[] };

export type RunCheckResult = {
  orderId?: string;
  inviteSent?: boolean;
  referenceId?: string;
  requiresAction?: boolean;
  clientSecret?: string;
  paymentIntentId?: string;
  message?: string;
  results?: Array<{ email: string; status: string; orderId?: string; reason?: string }>;
};

export type RunBulkPayload = {
  clientRecordId: string;
  checkTypes?: string[];
};

export type RunBulkResult = {
  total: number;
  processed: number;
  skipped: number;
  failed: number;
  results?: Array<{ entityId: string; email?: string; status: string; reason?: string; orderId?: string }>;
};

// ─── Query keys ───────────────────────────────────────────────────────────

export const verifimeQk = {
  connection: ["verifime", "connection"] as const,
  pricing: ["verifime", "pricing"] as const,
  orders: (crmEntityId: string) => ["verifime", "orders", crmEntityId] as const,
  recordOrders: (clientRecordId: string) => ["verifime", "record-orders", clientRecordId] as const,
  orderStatus: (orderId: string) => ["verifime", "order-status", orderId] as const,
  onboardingStatus: ["verifime", "onboarding-status"] as const,
  program: ["verifime", "program"] as const,
  settings: ["verifime", "settings"] as const,
  orgChecks: (crmEntityId: string) => ["verifime", "org-checks", crmEntityId] as const,
  schedule: (crmEntityId: string) => ["verifime", "schedule", crmEntityId] as const,
  scheduleResults: (crmEntityId: string, page: number) => ["verifime", "schedule-results", crmEntityId, page] as const,
  resultDetail: (crmEntityId: string, resultId: string) => ["verifime", "result-detail", crmEntityId, resultId] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────

export function useVerifimeConnectionQuery() {
  return useQuery({
    queryKey: verifimeQk.connection,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeConnectionDetail>>(
        "/api/verifime/connection"
      );
      return unwrapApiData(raw);
    },
  });
}

export function useVerifimePricingQuery() {
  return useQuery({
    queryKey: verifimeQk.pricing,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimePricing>>(
        "/api/verifime/pricing"
      );
      return unwrapApiData(raw);
    },
    staleTime: 5 * 60_000,
  });
}

export function useVerifimeOrdersQuery(crmEntityId: string | null) {
  return useQuery({
    queryKey: crmEntityId
      ? verifimeQk.orders(crmEntityId)
      : (["verifime", "orders", "_none"] as const),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeOrder[]>>(
        `/api/verifime/orders/${crmEntityId}`
      );
      return unwrapApiData(raw) ?? [];
    },
    enabled: !!crmEntityId,
  });
}

export function useVerifimeOrderStatusQuery(orderId: string | null) {
  return useQuery({
    queryKey: orderId
      ? verifimeQk.orderStatus(orderId)
      : (["verifime", "order-status", "_none"] as const),
    queryFn: async () => {
      const raw = await apiGet<
        ApiSuccessEnvelope<{
          orderId: string;
          referenceId: string | null;
          status: VerifimeOrderStatus;
          stripeStatus: string;
          totalAmount: number;
          verificationItems: VerifimeVerificationItem[];
          endClientEmail: string;
          reportUrl: string | null;
          resultData: unknown;
          createdAt: string;
          completedAt: string | null;
        }>
      >(`/api/verifime/order/${orderId}/status`);
      return unwrapApiData(raw);
    },
    enabled: !!orderId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && ["COMPLETED", "FAILED", "EXPIRED"].includes(status)) {
        return false;
      }
      return 30_000;
    },
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────

export function useConnectVerifimeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      verifimeWebhookSecret: string;
      verifimeOrgCode?: string;
    }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ message: string }>,
        typeof payload
      >("/api/verifime/connect", payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
    },
  });
}

export function useCalculatePriceMutation() {
  return useMutation({
    mutationFn: async (
      verificationTypes: Array<{ type: string; quantity?: number }>
    ) => {
      const raw = await apiPost<ApiSuccessEnvelope<PriceCalculationResult>, object>(
        "/api/verifime/calculate-price",
        { verificationTypes }
      );
      return unwrapApiData(raw);
    },
  });
}

export function useCreateOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateOrderPayload) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<CreateOrderResult>,
        CreateOrderPayload
      >("/api/verifime/order", payload);
      return unwrapApiData(raw);
    },
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({
        queryKey: verifimeQk.orders(variables.crmEntityId),
      });
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
    },
  });
}

export function useAnalyzePdfMutation() {
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("document", file);
      const raw = await apiPostForm<ApiSuccessEnvelope<AnalyzePdfResult>>(
        "/api/verifime/analyze-pdf",
        form
      );
      return unwrapApiData(raw);
    },
  });
}

export function useSaveSelectionMutation() {
  return useMutation({
    mutationFn: async (payload: {
      crmEntityId: string;
      documentName?: string;
      suggestedVerifications?: string[];
      selectedVerifications: string[];
    }) => {
      const raw = await apiPost<ApiSuccessEnvelope<unknown>, typeof payload>(
        "/api/verifime/save-selection",
        payload
      );
      return unwrapApiData(raw);
    },
  });
}

// ─── Onboarding queries & mutations ───────────────────────────────────────

export function useVerifimeOnboardingStatusQuery(enabled = true) {
  return useQuery({
    queryKey: verifimeQk.onboardingStatus,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeOnboardingStatus>>("/api/verifime/onboarding/status");
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useVerifimeOnboardingInitMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { programType: "existing" | "new" }) => {
      const raw = await apiPost<ApiSuccessEnvelope<VerifimeOnboardingStatus>, typeof payload>("/api/verifime/onboarding/init", payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: verifimeQk.onboardingStatus }); },
  });
}

export function useVerifimeUploadProgramMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { programFile: File; certFile: File; idFile: File }) => {
      const form = new FormData();
      form.append("programFile", payload.programFile);
      form.append("certFile", payload.certFile);
      form.append("idFile", payload.idFile);
      const raw = await apiPostForm<ApiSuccessEnvelope<{ aiSummary: string; riskFactorsCount: number }>>("/api/verifime/onboarding/upload-program", form);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.onboardingStatus });
      void qc.invalidateQueries({ queryKey: verifimeQk.program });
    },
  });
}

export function useVerifimeConsentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { consents: string[] }) => {
      const raw = await apiPost<ApiSuccessEnvelope<VerifimeOnboardingStatus>, typeof payload>("/api/verifime/onboarding/consent", payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: verifimeQk.onboardingStatus }); },
  });
}

export function useVerifimePaymentMutation() {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<{ success?: boolean; clientSecret?: string; paymentIntentId?: string }>, Record<string, never>>("/api/verifime/onboarding/payment", {});
      return unwrapApiData(raw);
    },
  });
}

export function useVerifimePaymentConfirmMutation() {
  return useMutation({
    mutationFn: async (payload: { paymentIntentId: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ confirmed: boolean }>, typeof payload>("/api/verifime/onboarding/payment/confirm", payload);
      return unwrapApiData(raw);
    },
  });
}

export function useVerifimeFinalizeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<{ activated?: boolean; recommendedChecksCount?: number; isActive?: boolean; status?: string; message?: string }>, Record<string, never>>("/api/verifime/onboarding/finalize", {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
      void qc.invalidateQueries({ queryKey: verifimeQk.onboardingStatus });
    },
  });
}

export function useVerifimeProgramQuery(enabled = true) {
  return useQuery({
    queryKey: verifimeQk.program,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeProgramInfo>>("/api/verifime/onboarding/program");
      return unwrapApiData(raw);
    },
    enabled,
  });
}

// ─── Settings ─────────────────────────────────────────────────────────────

export function useVerifimeSettingsQuery(enabled = true) {
  return useQuery({
    queryKey: verifimeQk.settings,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeSettings>>("/api/verifime/settings");
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useVerifimeSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<VerifimeSettings>) => {
      const raw = await apiPost<ApiSuccessEnvelope<VerifimeSettings>, typeof payload>("/api/verifime/settings", payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: verifimeQk.settings }); },
  });
}

export function useVerifimeDisconnectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<{ disconnected: boolean }>, Record<string, never>>("/api/verifime/disconnect", {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
      void qc.invalidateQueries({ queryKey: verifimeQk.onboardingStatus });
    },
  });
}

export function useVerifimeConnectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { verifimeOrgCode: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ activated: boolean }>, typeof payload>("/api/verifime/connect", payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
      void qc.invalidateQueries({ queryKey: verifimeQk.onboardingStatus });
    },
  });
}

// ─── CRM Schedule & checks ────────────────────────────────────────────────

export function useVerifimeOrgChecksQuery(crmEntityId: string | null) {
  return useQuery({
    queryKey: crmEntityId ? verifimeQk.orgChecks(crmEntityId) : ["verifime", "org-checks", "_none"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeOrgChecks>>(`/api/verifime/org-checks/${crmEntityId}`);
      return unwrapApiData(raw);
    },
    enabled: !!crmEntityId,
  });
}

export function useVerifimeScheduleQuery(crmEntityId: string | null) {
  return useQuery({
    queryKey: crmEntityId ? verifimeQk.schedule(crmEntityId) : ["verifime", "schedule", "_none"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeSchedule | null>>(`/api/verifime/schedule/${crmEntityId}`);
      return unwrapApiData(raw);
    },
    enabled: !!crmEntityId,
  });
}

export function useVerifimeCreateScheduleMutation(crmEntityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { clientEmail: string; clientName?: string; clientPhone?: string; selectedChecks: string[] }) => {
      const raw = await apiPost<ApiSuccessEnvelope<VerifimeSchedule>, typeof payload>(`/api/verifime/schedule/${crmEntityId}`, payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: verifimeQk.schedule(crmEntityId) }); },
  });
}

export function useVerifimeRunCheckMutation(crmEntityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<{ orderId?: string; inviteSent?: boolean; referenceId?: string; requiresAction?: boolean; clientSecret?: string; paymentIntentId?: string }>, Record<string, never>>(`/api/verifime/schedule/${crmEntityId}/run-check`, {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.schedule(crmEntityId) });
      void qc.invalidateQueries({ queryKey: verifimeQk.scheduleResults(crmEntityId, 1) });
    },
  });
}

export function useVerifimeConfirmCheckMutation(crmEntityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<{ orderId?: string; inviteSent?: boolean; referenceId?: string; requiresAction?: boolean; clientSecret?: string; paymentIntentId?: string }>, Record<string, never>>(`/api/verifime/schedule/${crmEntityId}/confirm-check`, {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.schedule(crmEntityId) });
      void qc.invalidateQueries({ queryKey: verifimeQk.scheduleResults(crmEntityId, 1) });
    },
  });
}

export function useVerifimeScheduleResultsQuery(crmEntityId: string | null, page = 1) {
  return useQuery({
    queryKey: crmEntityId ? verifimeQk.scheduleResults(crmEntityId, page) : ["verifime", "schedule-results", "_none", page],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<{ items: VerifimeScheduleResult[]; total: number; page: number }>>(`/api/verifime/schedule/${crmEntityId}/results?page=${page}&limit=10`);
      return unwrapApiData(raw);
    },
    enabled: !!crmEntityId,
  });
}

export function useVerifimeResultDetailQuery(crmEntityId: string | null, resultId: string | null) {
  return useQuery({
    queryKey: crmEntityId && resultId ? verifimeQk.resultDetail(crmEntityId, resultId) : ["verifime", "result-detail", "_none"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeScheduleResultDetail>>(`/api/verifime/schedule/${crmEntityId}/results/${resultId}`);
      return unwrapApiData(raw);
    },
    enabled: !!crmEntityId && !!resultId,
  });
}

// ─── CRM-level bulk & scoped verification ────────────────────────────────

/** Fetch all VeriFime orders associated with a CRM client record. */
export function useVerifimeOrdersByClientRecord(clientRecordId: string | null) {
  return useQuery({
    queryKey: clientRecordId ? verifimeQk.recordOrders(clientRecordId) : ["verifime", "record-orders", "_none"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeOrder[]>>(`/api/verifime/orders/record/${clientRecordId}`);
      return unwrapApiData(raw) ?? [];
    },
    enabled: !!clientRecordId,
  });
}

/** Run a scoped verification for a specific CRM entity (entity / all_contacts / single_contact). */
export function useVerifimeScopedRunCheckMutation(crmEntityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RunCheckScope) => {
      const raw = await apiPost<ApiSuccessEnvelope<RunCheckResult>, RunCheckScope>(
        `/api/verifime/schedule/${crmEntityId}/run-check`,
        payload,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: verifimeQk.schedule(crmEntityId) });
      void qc.invalidateQueries({ queryKey: verifimeQk.scheduleResults(crmEntityId, 1) });
      void qc.invalidateQueries({ queryKey: verifimeQk.orders(crmEntityId) });
    },
  });
}

/** Run bulk verification across all entities and contacts for a client record. */
export function useVerifimeRunBulkMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RunBulkPayload) => {
      const raw = await apiPost<ApiSuccessEnvelope<RunBulkResult>, RunBulkPayload>(
        "/api/verifime/run-bulk",
        payload,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({ queryKey: verifimeQk.recordOrders(variables.clientRecordId) });
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
    },
  });
}
