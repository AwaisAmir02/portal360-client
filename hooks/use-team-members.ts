"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type TeamMemberRow = {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  role: string;
  memberKind?: string | null;
  isActive: boolean;
  createdAt: string;
};

async function fetchMembers() {
  const raw = await apiGet<ApiSuccessEnvelope<TeamMemberRow[]>>(
    "/api/team/members",
  );
  return unwrapApiData(raw);
}

export const teamMembersQueryKey = ["team", "members"] as const;

export type CreateTeamMemberPayload = {
  email: string;
  password: string;
  fullName?: string;
  phone?: string;
};

export function useTeamMembersQuery(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: teamMembersQueryKey,
    queryFn: fetchMembers,
    retry: 1,
    enabled: opts?.enabled ?? true,
  });
}

export function useCreateTeamMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateTeamMemberPayload) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<TeamMemberRow>,
        CreateTeamMemberPayload
      >("/api/team/members", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teamMembersQueryKey });
    },
  });
}
