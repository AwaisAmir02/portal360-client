"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiDeleteWithBody,
  apiGet,
  apiPatch,
  apiPost,
  apiPostForm,
} from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type { QueryClient } from "@tanstack/react-query";

function invalidateWorkspaceAndUsage(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: qk.userPersonalWorkspace });
  void qc.invalidateQueries({ queryKey: qk.tenantUsage });
}

export type UserPersonalFolderRow = {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  colorKey: string;
  tags: string[];
  isFavorite: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type UserPersonalFileRow = {
  id: string;
  userId: string;
  folderId: string;
  fileName: string;
  fileUrl: string;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceUsage = {
  usedBytes: number;
  limitBytes: number | null;
  planName: string | null;
  planCode: string | null;
  subscriptionStatus: string | null;
  limitLabel: string | null;
  percentUsed: number | null;
};

export type UserWorkspacePayload = {
  folders: UserPersonalFolderRow[];
  files: UserPersonalFileRow[];
  usage?: WorkspaceUsage;
};

async function fetchWorkspace() {
  const raw = await apiGet<ApiSuccessEnvelope<UserWorkspacePayload>>(
    "/api/user-personal/workspace",
  );
  return unwrapApiData(raw);
}

export function useUserPersonalWorkspaceQuery() {
  return useQuery({
    queryKey: qk.userPersonalWorkspace,
    queryFn: fetchWorkspace,
  });
}

export function useCreatePersonalFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      name: string;
      parentId?: string | null;
      colorKey?: string;
      tags?: string[];
    }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<UserPersonalFolderRow>,
        typeof body
      >("/api/user-personal/folders", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useUpdatePersonalFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: {
      folderId: string;
      patch: Partial<{
        name: string;
        colorKey: string;
        tags: string[];
        isFavorite: boolean;
      }>;
    }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<UserPersonalFolderRow>,
        typeof opts.patch
      >(`/api/user-personal/folders/${opts.folderId}`, opts.patch);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useMovePersonalFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: { folderId: string; parentId: string | null }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<UserPersonalFolderRow>,
        { parentId: string | null }
      >(`/api/user-personal/folders/${opts.folderId}/move`, {
        parentId: opts.parentId,
      });
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useDuplicatePersonalFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (folderId: string) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<UserPersonalFolderRow>,
        Record<string, never>
      >(`/api/user-personal/folders/${folderId}/duplicate`, {});
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useCreatePersonalFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: {
      folderId: string;
      fileName: string;
      fileUrl: string;
      mimeType?: string;
      sizeBytes?: number;
    }) => {
      const { folderId, ...body } = opts;
      const raw = await apiPost<
        ApiSuccessEnvelope<UserPersonalFileRow>,
        Omit<typeof opts, "folderId">
      >(`/api/user-personal/folders/${folderId}/files`, body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useUploadPersonalFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: { folderId: string; file: File }) => {
      const form = new FormData();
      form.append("file", opts.file);
      const raw = await apiPostForm<ApiSuccessEnvelope<UserPersonalFileRow>>(
        `/api/user-personal/folders/${opts.folderId}/files/upload`,
        form,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export type UserPersonalFileWithFolder = UserPersonalFileRow & {
  folder: { id: string; name: string };
};

export function usePersonalFilesQuery(q: string) {
  return useQuery({
    queryKey: qk.userPersonalFiles(q),
    queryFn: async () => {
      const path = q.trim()
        ? `/api/user-personal/files?q=${encodeURIComponent(q.trim())}`
        : "/api/user-personal/files";
      const raw = await apiGet<
        ApiSuccessEnvelope<UserPersonalFileWithFolder[]> | UserPersonalFileWithFolder[]
      >(path);
      if (Array.isArray(raw)) return raw;
      return unwrapApiData(raw as ApiSuccessEnvelope<UserPersonalFileWithFolder[]>);
    },
    staleTime: 10_000,
  });
}

export function useUpdatePersonalFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: {
      fileId: string;
      patch: Partial<{ fileName: string; folderId: string }>;
    }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<UserPersonalFileRow>,
        typeof opts.patch
      >(`/api/user-personal/files/${opts.fileId}`, opts.patch);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export type BatchFileItem = {
  fileName: string;
  fileUrl: string;
  mimeType?: string;
  sizeBytes?: number;
};

export function useBatchCreatePersonalFilesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: { folderId: string; files: BatchFileItem[] }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ count: number }>,
        { files: BatchFileItem[] }
      >(`/api/user-personal/folders/${opts.folderId}/files/batch`, {
        files: opts.files,
      });
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useBatchDeletePersonalFilesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: {
      fileIds: string[];
      password?: string;
      otp?: string;
    }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ ok: boolean; deleted: number }>,
        typeof opts
      >("/api/user-personal/files/batch-delete", opts);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useDeletePersonalFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: {
      folderId: string;
      password?: string;
      otp?: string;
    }) => {
      const { folderId, ...body } = opts;
      const raw = await apiDeleteWithBody<
        ApiSuccessEnvelope<{ ok: boolean }>,
        typeof body
      >(`/api/user-personal/folders/${folderId}`, body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useDeletePersonalFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (opts: {
      fileId: string;
      password?: string;
      otp?: string;
    }) => {
      const { fileId, ...body } = opts;
      const raw = await apiDeleteWithBody<
        ApiSuccessEnvelope<{ ok: boolean }>,
        typeof body
      >(`/api/user-personal/files/${fileId}`, body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      invalidateWorkspaceAndUsage(qc);
    },
  });
}

export function useSendPersonalDeleteOtpMutation() {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ sent: boolean }>,
        Record<string, never>
      >("/api/user-personal/send-delete-otp", {});
      return unwrapApiData(raw);
    },
  });
}

export function useCreateFileShareLinkMutation() {
  return useMutation({
    mutationFn: async (opts: {
      fileId: string;
      password?: string;
      ttlDays?: number;
    }) => {
      const { fileId, ...body } = opts;
      const raw = await apiPost<
        ApiSuccessEnvelope<{
          token: string;
          expiresInSeconds: number;
          requiresPassword: boolean;
        }>,
        { password?: string; ttlDays?: number }
      >(`/api/user-personal/files/${fileId}/share`, body);
      return unwrapApiData(raw);
    },
  });
}
