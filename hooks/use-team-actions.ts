"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiPost } from "@/lib/api-client";
import { qk } from "@/lib/query-keys";

export function useTeamInviteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { email: string; memberKind?: "STAFF" | "CLIENT_PORTAL" }) =>
      apiPost("/api/team/invite", body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["team", "members"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}

export function useCreateTeamMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      email: string;
      password: string;
      memberKind?: "STAFF" | "CLIENT_PORTAL";
      fullName?: string;
    }) => apiPost("/api/team/members", body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["team", "members"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}

export function useRemoveTeamMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (memberUserId: string) =>
      apiDelete(`/api/team/${memberUserId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["team", "members"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}
