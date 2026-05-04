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

// ─── Query keys ───────────────────────────────────────────────────────────

export const verifimeQk = {
  connection: ["verifime", "connection"] as const,
  pricing: ["verifime", "pricing"] as const,
  orders: (crmEntityId: string) => ["verifime", "orders", crmEntityId] as const,
  orderStatus: (orderId: string) => ["verifime", "order-status", orderId] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────

export function useVerifimeConnectionQuery() {
  return useQuery({
    queryKey: verifimeQk.connection,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<VerifimeConnectionInfo>>(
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
