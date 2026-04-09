"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type TeamMemberPresenceStatus = "online" | "offline" | "on_call";

export type TeamMemberRow = {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  profileImage?: string | null;
  role: string;
  memberKind?: string | null;
  isActive: boolean;
  createdAt: string;
  presenceStatus?: TeamMemberPresenceStatus;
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

export function useTeamMembersQuery(opts?: {
  enabled?: boolean;
  refetchIntervalMs?: number | false;
}) {
  return useQuery({
    queryKey: teamMembersQueryKey,
    queryFn: fetchMembers,
    retry: 1,
    enabled: opts?.enabled ?? true,
    refetchInterval: opts?.enabled === false ? false : opts?.refetchIntervalMs,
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
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}
