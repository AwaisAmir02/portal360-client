"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

// ─── Types ────────────────────────────────────────────────────────────────

export type XpmStatus = {
  connected: boolean;
  lastSync: string | null;
  provider: "XPM";
};

export type XpmPageResult<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type XpmClient = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  [key: string]: unknown;
};

export type XpmStaff = {
  id: string;
  name: string;
  email: string | null;
  role: string | null;
  [key: string]: unknown;
};

export type XpmJob = {
  id: string;
  name: string;
  clientName: string | null;
  status: string | null;
  startDate: string | null;
  [key: string]: unknown;
};

export type XpmTask = {
  id: string;
  name: string;
  jobName: string | null;
  estimatedHours: number | null;
  [key: string]: unknown;
};

export type XpmTimeEntry = {
  id: string;
  date: string | null;
  staffName: string | null;
  jobName: string | null;
  hours: number | null;
  notes: string | null;
  [key: string]: unknown;
};

export type XpmOnboardingStatus = {
  currentStep: number;
  isSkipped: boolean;
  completedSteps: number[];
  status: string;
  lastUpdated: string | null;
};

// ─── Status ───────────────────────────────────────────────────────────────

export function useXpmStatusQuery(enabled = true) {
  return useQuery({
    queryKey: qk.xpmStatus,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmStatus>>(
        "/api/integrations/xpm/status",
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

// ─── Sync ─────────────────────────────────────────────────────────────────

export function useXpmSyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ queued: boolean; ranInline?: boolean }>,
        Record<string, never>
      >("/api/integrations/xpm/sync", {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.xpmStatus });
      void qc.invalidateQueries({ queryKey: ["integrations", "xpm"] });
    },
  });
}

// ─── Disconnect ───────────────────────────────────────────────────────────

export function useXpmDisconnectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ disconnected: boolean }>>(
        "/api/integrations/xpm/disconnect",
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.xpmStatus });
      void qc.invalidateQueries({ queryKey: ["integrations", "xpm"] });
    },
  });
}

// ─── Paginated data queries ───────────────────────────────────────────────

function buildSp(page: number, pageSize: number, q?: string): string {
  const sp = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (q?.trim()) sp.set("q", q.trim());
  return sp.toString();
}

export function useXpmClientsQuery(params: {
  page: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: qk.xpmClients(params.page, params.q),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmPageResult<XpmClient>>>(
        `/api/integrations/xpm/clients?${buildSp(params.page, params.pageSize ?? 50, params.q)}`,
      );
      return unwrapApiData(raw);
    },
    enabled: params.enabled ?? true,
  });
}

export function useXpmStaffQuery(params: {
  page: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: qk.xpmStaff(params.page, params.q),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmPageResult<XpmStaff>>>(
        `/api/integrations/xpm/staff?${buildSp(params.page, params.pageSize ?? 50, params.q)}`,
      );
      return unwrapApiData(raw);
    },
    enabled: params.enabled ?? true,
  });
}

export function useXpmJobsQuery(params: {
  page: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: qk.xpmJobs(params.page, params.q),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmPageResult<XpmJob>>>(
        `/api/integrations/xpm/jobs?${buildSp(params.page, params.pageSize ?? 50, params.q)}`,
      );
      return unwrapApiData(raw);
    },
    enabled: params.enabled ?? true,
  });
}

export function useXpmTasksQuery(params: {
  page: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: qk.xpmTasks(params.page, params.q),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmPageResult<XpmTask>>>(
        `/api/integrations/xpm/tasks?${buildSp(params.page, params.pageSize ?? 50, params.q)}`,
      );
      return unwrapApiData(raw);
    },
    enabled: params.enabled ?? true,
  });
}

export function useXpmTimeQuery(params: {
  page: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: qk.xpmTime(params.page, params.q),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmPageResult<XpmTimeEntry>>>(
        `/api/integrations/xpm/time?${buildSp(params.page, params.pageSize ?? 50, params.q)}`,
      );
      return unwrapApiData(raw);
    },
    enabled: params.enabled ?? true,
  });
}

// ─── Onboarding ───────────────────────────────────────────────────────────

export function useXpmOnboardingStatusQuery(enabled = true) {
  return useQuery({
    queryKey: qk.xpmOnboarding,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XpmOnboardingStatus>>(
        "/api/integrations/xpm/onboarding/status",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useXpmOnboardingUpdateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<XpmOnboardingStatus>) => {
      const raw = await apiPost<ApiSuccessEnvelope<XpmOnboardingStatus>, typeof body>(
        "/api/integrations/xpm/onboarding/status",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.xpmOnboarding });
    },
  });
}
