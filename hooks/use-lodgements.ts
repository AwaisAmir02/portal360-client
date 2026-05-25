"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type LodgementStatus = "pending" | "overdue" | "lodged" | "in_progress";

export type Lodgement = {
  _id: string;
  organisationId: string;
  organisationName: string;
  entityType?: string;
  isChild: boolean;
  type: string;
  frequency: string;
  financialYear: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  extensionDate?: string;
  hasExtension: boolean;
  status: LodgementStatus;
  lrn?: string | null;
  paymentAmount?: number | null;
  paymentDate?: string | null;
  paymentMethod?: string | null;
  notes?: string | null;
  taskId?: string | null;
  quarter?: number;
  month?: number;
};

export type LodgementsKpi = {
  pending: number;
  overdue: number;
  lodged: number;
  compliancePct: number;
};

export type LodgementsResult = {
  success: boolean;
  count: number;
  total: number;
  page: number;
  pageSize: number;
  data: Lodgement[];
  kpi: LodgementsKpi;
};

// ─────────────────────────────────────────────────────────────────────────────
// Normalise legacy / new API shape
// ─────────────────────────────────────────────────────────────────────────────

function normalise(raw: unknown): Lodgement {
  const l = raw as Record<string, unknown>;
  const status = String(l.status ?? "pending").toLowerCase() as LodgementStatus;
  return {
    _id: String(l._id ?? ""),
    organisationId: String(l.organisationId ?? (l.entity as any)?.id ?? ""),
    organisationName: String(
      l.organisationName ?? (l.entity as any)?.entityName ?? l.entityName ?? "Unknown",
    ),
    entityType: l.entityType as string | undefined,
    isChild: Boolean(l.isChild),
    type: String(l.type ?? ""),
    frequency: String(l.frequency ?? ""),
    financialYear: String(l.financialYear ?? ""),
    periodLabel: String(l.periodLabel ?? ""),
    periodStart: String(l.periodStart ?? ""),
    periodEnd: String(l.periodEnd ?? ""),
    dueDate: String(l.dueDate ?? ""),
    hasExtension: Boolean(l.hasExtension),
    status: ["pending", "overdue", "lodged", "in_progress"].includes(status)
      ? status
      : "pending",
    lrn: (l.lrn as string | null) ?? null,
    paymentAmount: (l.paymentAmount as number | null) ?? null,
    paymentDate: (l.paymentDate as string | null) ?? null,
    paymentMethod: (l.paymentMethod as string | null) ?? null,
    notes: (l.notes as string | null) ?? null,
    taskId: (l.taskId as string | null) ?? null,
    quarter: l.quarter as number | undefined,
    month: l.month as number | undefined,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// API
// ─────────────────────────────────────────────────────────────────────────────

async function fetchLodgements(params: {
  entityId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<LodgementsResult> {
  const sp = new URLSearchParams();
  if (params.entityId) sp.set("entityId", params.entityId);
  if (params.status && params.status !== "all") sp.set("status", params.status);
  if (params.page) sp.set("page", String(params.page));
  if (params.pageSize) sp.set("pageSize", String(params.pageSize));
  const qs = sp.size ? `?${sp.toString()}` : "";

  // The endpoint wraps its response in the standard {success,data} envelope
  const raw = await apiGet(`/api/V2/organisations/lodgements/all${qs}`);
  const body = raw as Record<string, unknown>;

  // New API returns: { success, count, total, page, pageSize, data: [...], kpi }
  // Legacy API returns: { success, data: { success, count, data: [...] } }
  let lodgements: unknown[] = [];
  let kpi: LodgementsKpi = { pending: 0, overdue: 0, lodged: 0, compliancePct: 0 };
  let total = 0;
  let page = params.page ?? 1;
  let pageSize = params.pageSize ?? 50;

  if (Array.isArray(body.data)) {
    lodgements = body.data;
    total = (body.total as number) ?? lodgements.length;
    kpi = (body.kpi as LodgementsKpi) ?? kpi;
    page = (body.page as number) ?? page;
    pageSize = (body.pageSize as number) ?? pageSize;
  } else if (body.data && typeof body.data === "object" && Array.isArray((body.data as any).data)) {
    lodgements = (body.data as any).data;
    total = lodgements.length;
  }

  const data = lodgements.map(normalise);

  // Compute KPI client-side if not provided by API
  if (!body.kpi) {
    kpi = {
      pending: data.filter((l) => l.status === "pending").length,
      overdue: data.filter((l) => l.status === "overdue").length,
      lodged: data.filter((l) => l.status === "lodged").length,
      compliancePct: data.length > 0
        ? Math.round((data.filter((l) => l.status === "lodged").length / data.length) * 100)
        : 0,
    };
  }

  return { success: true, count: data.length, total, page, pageSize, data, kpi };
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useLodgementsQuery(opts?: {
  entityId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  enabled?: boolean;
}) {
  const { entityId, status, page = 1, pageSize = 50, enabled = true } = opts ?? {};

  return useQuery({
    queryKey: ["lodgements", entityId ?? "all", status ?? "all", page, pageSize],
    queryFn: () => fetchLodgements({ entityId, status, page, pageSize }),
    enabled: enabled && typeof window !== "undefined",
    staleTime: 3 * 60 * 1000, // 3 min
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

export function useLodgementMutations() {
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: ["lodgements"] });

  const updateStatus = useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: LodgementStatus; notes?: string }) =>
      apiPatch(`/api/V2/organisations/lodgements/${encodeURIComponent(id)}/status`, {
        status,
        notes,
      }),
    onSuccess: invalidate,
  });

  const updateMetadata = useMutation({
    mutationFn: ({
      id,
      lrn,
      paymentAmount,
      paymentDate,
      paymentMethod,
      notes,
    }: {
      id: string;
      lrn?: string;
      paymentAmount?: number;
      paymentDate?: string;
      paymentMethod?: string;
      notes?: string;
    }) =>
      apiPatch(`/api/V2/organisations/lodgements/${encodeURIComponent(id)}/metadata`, {
        lrn,
        paymentAmount,
        paymentDate,
        paymentMethod,
        notes,
      }),
    onSuccess: invalidate,
  });

  return { updateStatus, updateMetadata };
}
