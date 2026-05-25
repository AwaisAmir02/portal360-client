import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchComplianceLodgements,
  fetchEntityComplianceLodgements,
  createManualLodgement,
  updateComplianceLodgement,
  deleteComplianceLodgement,
} from "@/lib/compliance/api";
import type {
  CreateManualLodgementPayload,
  ListComplianceLodgementsParams,
  UpdateComplianceLodgementPayload,
} from "@/lib/compliance/types";

export function useComplianceLodgements(params?: ListComplianceLodgementsParams) {
  return useQuery({
    queryKey: ["compliance", "list", params],
    queryFn: () => fetchComplianceLodgements(params),
  });
}

export function useEntityComplianceLodgements(entityId?: string) {
  return useQuery({
    queryKey: ["compliance", "entity", entityId],
    queryFn: async () => {
      if (!entityId) return { rows: [] };
      const rows = await fetchEntityComplianceLodgements(entityId);
      return { rows };
    },
    enabled: Boolean(entityId),
  });
}

export function useComplianceMutations() {
  const queryClient = useQueryClient();

  const createManual = useMutation({
    mutationFn: (payload: CreateManualLodgementPayload) => createManualLodgement(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["compliance"] });
    },
  });

  const updateLodgement = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateComplianceLodgementPayload }) =>
      updateComplianceLodgement(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["compliance"] });
    },
  });

  const deleteLodgement = useMutation({
    mutationFn: (id: string) => deleteComplianceLodgement(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["compliance"] });
    },
  });

  return {
    createManualLodgement: createManual,
    updateComplianceLodgement: updateLodgement,
    deleteComplianceLodgement: deleteLodgement,
  };
}
