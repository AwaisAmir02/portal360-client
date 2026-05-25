"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type WorksheetAssignmentRow = {
  id: string;
  worksheetId: string;
  granteeUserId: string;
  clientId: string;
  assignedById: string;
  assignedAt: string;
  revokedAt: string | null;
  grantee?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    memberKind?: string | null;
  } | null;
};

export const worksheetAssignmentsQueryKey = (worksheetId: string) =>
  ["worksheet", worksheetId, "assignments"] as const;

export function useWorksheetAssignmentsQuery(
  worksheetId: string | null | undefined,
) {
  return useQuery<WorksheetAssignmentRow[]>({
    queryKey: worksheetAssignmentsQueryKey(worksheetId ?? ""),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<WorksheetAssignmentRow[]>>(
        `/api/worksheets/${encodeURIComponent(worksheetId!)}/assignments`,
      );
      return unwrapApiData(raw);
    },
    enabled: Boolean(worksheetId),
    staleTime: 30_000,
  });
}

export function useShareWorksheetMutation(worksheetId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (granteeUserId: string) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<WorksheetAssignmentRow>,
        Record<string, never>
      >(
        `/api/worksheets/${encodeURIComponent(worksheetId)}/share/${encodeURIComponent(granteeUserId)}`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: worksheetAssignmentsQueryKey(worksheetId),
      });
      void qc.invalidateQueries({ queryKey: qk.worksheetsList });
    },
  });
}

export function useUnshareWorksheetMutation(worksheetId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (granteeUserId: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ revoked: boolean }>>(
        `/api/worksheets/${encodeURIComponent(worksheetId)}/share/${encodeURIComponent(granteeUserId)}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: worksheetAssignmentsQueryKey(worksheetId),
      });
      void qc.invalidateQueries({ queryKey: qk.worksheetsList });
    },
  });
}
