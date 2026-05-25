"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

// ─── Types ────────────────────────────────────────────────────────────────

export type XpmStatus = {
  connected: boolean;
  lastSync: string | null;
  lastSyncAt?: string | null;
  provider: "XPM";
  /** Practice name returned by the backend (coordinate with backend to add this field). */
  practiceName?: string;
  /** True when the OAuth token is expired or revoked and a reconnect is required. */
  reconnectRequired?: boolean;
  /** Overall connection health; mirrors the Xero pattern. */
  connectionHealth?: "healthy" | "degraded" | "not_connected";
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
  externalId: string;
  payload: {
    Name?: string;
    Email?: string;
    Phone?: string;
    [key: string]: unknown;
  };
  syncedAt?: string;
  [key: string]: unknown;
};

export type XpmStaff = {
  id: string;
  externalId: string;
  payload: {
    Name?: string;
    Email?: string;
    Role?: string;
    [key: string]: unknown;
  };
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
  externalId: string;
  payload: {
    Name?: string;
    Description?: string | null;
    EstimatedHours?: number | null;
    [key: string]: unknown;
  }
  [key: string]: unknown;
};

export type XpmTimeEntry = {
  id: string;
  externalId: string;
  payload: {
    Date?: string;
    Note?: string;
    Minutes?: number;
    Billable?: boolean;
    Staff?: Array<{ Name: string; UUID: string }>;
    Job?: Array<{ ID: string; Name: string }>;
    Task?: Array<{ Name: string; UUID: string }>;
    [key: string]: unknown;
  };
  syncedAt?: string;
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
    queryKey: qk.xpmClients(params.page, params.q, params.pageSize),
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
    queryKey: qk.xpmStaff(params.page, params.q, params.pageSize),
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
    queryKey: qk.xpmJobs(params.page, params.q, params.pageSize),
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
    queryKey: qk.xpmTasks(params.page, params.q, params.pageSize),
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
    queryKey: qk.xpmTime(params.page, params.q, params.pageSize),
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

// ─── Push mutations ───────────────────────────────────────────────────────────

export type IntegrationPushResult = {
  synced: number;
  message?: string;
  queued?: boolean;
};

export type XpmPushEntity = "client" | "staff" | "job" | "task" | "timesheet";

export function useXpmPushEntityMutation(entity: XpmPushEntity) {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<IntegrationPushResult>, Record<string, never>>(
        `/api/integrations/xpm/push/${entity}`,
        {},
      );
      return unwrapApiData(raw);
    },
  });
}

// ─── Groups ───────────────────────────────────────────────────────────────────

export type XpmGroupType = "client" | "staff" | "task";

export type XpmGroup = {
  id: string;
  name: string;
  type: XpmGroupType;
  xpmGroupId?: string | null;
  memberCount?: number;
};

export function useXpmGroupsQuery(type?: XpmGroupType) {
  return useQuery({
    queryKey: qk.xpmGroups(type),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (type) sp.set("type", type);
      const url = `/api/integrations/xpm/groups${type ? `?${sp.toString()}` : ""}`;
      const raw = await apiGet<ApiSuccessEnvelope<{ data: XpmGroup[]; total: number } | XpmGroup[]>>(url);
      const result = unwrapApiData(raw);
      if (Array.isArray(result)) return result;
      if (result && 'data' in result && Array.isArray(result.data)) return result.data;
      return [] as XpmGroup[];
    },
  });
}

export function useXpmCreateGroupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; type: XpmGroupType; xpmGroupId?: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<XpmGroup>, typeof body>(
        "/api/integrations/xpm/groups",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xpm", "groups"] });
    },
  });
}

export function useXpmUpdateGroupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string;
      name?: string;
      xpmGroupId?: string;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<XpmGroup>, typeof body>(
        `/api/integrations/xpm/groups/${id}`,
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xpm", "groups"] });
    },
  });
}

export function useXpmDeleteGroupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ deleted: boolean }>>(
        `/api/integrations/xpm/groups/${id}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xpm", "groups"] });
    },
  });
}

export function useXpmSyncGroupsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ synced: number }>,
        Record<string, never>
      >("/api/integrations/xpm/groups/sync", {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xpm", "groups"] });
    },
  });
}
