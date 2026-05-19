"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";

export type ProposalStatus = "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED" | "EXPIRED";
export type ProposalBlockType = "COVER" | "HEADING" | "TEXT" | "IMAGE" | "LOGO" | "DIVIDER" | "TABLE" | "SPACER";

export interface ProposalBlock {
  id: string;
  type: ProposalBlockType;
  position: number;
  content: Record<string, unknown>;
}

export interface Proposal {
  id: string;
  title: string;
  subtitle?: string;
  status: ProposalStatus;
  shareToken: string;
  theme?: Record<string, unknown>;
  coverLogoUrl?: string;
  entityId?: string;
  entity?: { id: string; entityName: string };
  createdBy?: { id: string; firstName: string; lastName: string };
  blocks?: ProposalBlock[];
  _count?: { blocks: number };
  createdAt: string;
  updatedAt: string;
}

export function useProposalsQuery() {
  return useQuery<Proposal[]>({
    queryKey: ["proposals"],
    queryFn: () => apiGet<unknown>("/api/proposals").then((r) => unwrapApiData<Proposal[]>(r)),
  });
}

export function useProposalQuery(id: string | null) {
  return useQuery<Proposal>({
    queryKey: ["proposals", id],
    queryFn: () => apiGet<unknown>(`/api/proposals/${id}`).then((r) => unwrapApiData<Proposal>(r)),
    enabled: !!id,
  });
}

export function useCreateProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { title: string; subtitle?: string; entityId?: string }) =>
      apiPost<unknown, typeof data>("/api/proposals", data).then((r) => unwrapApiData<Proposal>(r)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["proposals"] }),
  });
}

export function useUpdateProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Record<string, unknown>) =>
      apiPut<unknown, Record<string, unknown>>(`/api/proposals/${id}`, data).then((r) => unwrapApiData<Proposal>(r)),
    onSuccess: (_r, { id }) => {
      qc.invalidateQueries({ queryKey: ["proposals"] });
      qc.invalidateQueries({ queryKey: ["proposals", id] });
    },
  });
}

export function useSaveProposalBlocks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, blocks }: { id: string; blocks: ProposalBlock[] }) =>
      apiPut<unknown, { blocks: ProposalBlock[] }>(`/api/proposals/${id}/blocks`, { blocks }).then((r) => unwrapApiData<{ ok: boolean }>(r)),
    onSuccess: (_r, { id }) => qc.invalidateQueries({ queryKey: ["proposals", id] }),
  });
}

export function useDeleteProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete<unknown>(`/api/proposals/${id}`).then((r) => unwrapApiData<{ ok: boolean }>(r)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["proposals"] }),
  });
}

export function useAiGenerateProposal() {
  return useMutation({
    mutationFn: (data: { prompt: string; entityName?: string; blockType?: string; existingContent?: string }) =>
      apiPost<unknown, typeof data>("/api/proposals/ai/generate", data).then((r) => unwrapApiData<Record<string, unknown>>(r)),
  });
}
