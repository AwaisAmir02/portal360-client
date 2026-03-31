"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type CommunicationFolderRow = {
  id: string;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
};

async function fetchFolders() {
  const raw = await apiGet<ApiSuccessEnvelope<CommunicationFolderRow[]>>(
    "/api/communication/folders",
  );
  return unwrapApiData(raw);
}

export function useCommunicationFoldersQuery() {
  return useQuery({
    queryKey: qk.communicationFolders,
    queryFn: fetchFolders,
  });
}

export function useCreateFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; description?: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<CommunicationFolderRow>, typeof body>(
        "/api/communication/folders",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.communicationFolders });
    },
  });
}
