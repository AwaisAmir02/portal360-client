"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPost, apiPostForm } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type CommunicationFolderRow = {
  id: string;
  crmEntityId?: string | null;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    members?: number;
    files?: number;
  };
  tagsRelation?: {
    id: string;
    folderId: string;
    tagId: string;
    tag: {
      id: string;
      clientId: string;
      name: string;
      color: string;
      module: string;
      description?: string | null;
    };
  }[];
};

export type CommunicationFolderMemberRow = {
  folderId: string;
  userId: string;
  role: "viewer" | "editor";
  user: {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
    fullName?: string | null;
  };
};

export type CommunicationFolderDetailRow = CommunicationFolderRow & {
  createdById: string;
  members: CommunicationFolderMemberRow[];
  _count?: {
    members?: number;
    files?: number;
  };
};

export type CommunicationFileRow = {
  id: string;
  crmEntityId?: string | null;
  folderId: string;
  fileName: string;
  fileUrl: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt: string;
  updatedAt: string;
  tagsRelation?: {
    id: string;
    fileId: string;
    tagId: string;
    tag: {
      id: string;
      clientId: string;
      name: string;
      color: string;
      module: string;
      description?: string | null;
    };
  }[];
};

async function fetchFolders(entityId?: string | null) {
  const sp = new URLSearchParams();
  if (entityId?.trim()) sp.set("entityId", entityId.trim());
  const raw = await apiGet<ApiSuccessEnvelope<CommunicationFolderRow[]>>(
    `/api/communication/folders${sp.size ? `?${sp.toString()}` : ""}`,
  );
  return unwrapApiData(raw);
}

async function fetchFolderFiles(folderId: string) {
  const raw = await apiGet<ApiSuccessEnvelope<CommunicationFileRow[]>>(
    `/api/communication/folders/${encodeURIComponent(folderId)}/files`,
  );
  return unwrapApiData(raw);
}

async function fetchFolderDetail(folderId: string) {
  const raw = await apiGet<ApiSuccessEnvelope<CommunicationFolderDetailRow>>(
    `/api/communication/folders/${encodeURIComponent(folderId)}`,
  );
  return unwrapApiData(raw);
}

export function useCommunicationFoldersQuery(entityId?: string | null) {
  return useQuery({
    queryKey: qk.communicationFolders(entityId),
    queryFn: () => fetchFolders(entityId),
  });
}

export function useCreateFolderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; description?: string; entityId?: string | null }) => {
      const raw = await apiPost<ApiSuccessEnvelope<CommunicationFolderRow>, typeof body>(
        "/api/communication/folders",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_row, vars) => {
      void qc.invalidateQueries({ queryKey: qk.communicationFolders(vars.entityId) });
      void qc.invalidateQueries({ queryKey: ["communication", "folders"] });
    },
  });
}

export function useCommunicationFolderFilesQuery(folderId?: string | null) {
  return useQuery({
    queryKey: ["communication", "folder-files", folderId ?? ""],
    queryFn: () => fetchFolderFiles(folderId!),
    enabled: Boolean(folderId),
  });
}

export function useCommunicationFolderDetailQuery(folderId?: string | null) {
  return useQuery({
    queryKey: ["communication", "folder-detail", folderId ?? ""],
    queryFn: () => fetchFolderDetail(folderId!),
    enabled: Boolean(folderId),
  });
}

export function useUploadCommunicationFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      folderId,
      file,
    }: {
      folderId: string;
      file: File;
    }) => {
      const form = new FormData();
      form.append("file", file);
      const raw = await apiPostForm<ApiSuccessEnvelope<CommunicationFileRow>>(
        `/api/communication/folders/${encodeURIComponent(folderId)}/files/upload`,
        form,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (row) => {
      void qc.invalidateQueries({
        queryKey: ["communication", "folder-files", row.folderId],
      });
      void qc.invalidateQueries({ queryKey: ["communication", "folders"] });
    },
  });
}

export function useCreateCommunicationFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      folderId,
      fileName,
      fileUrl,
      mimeType,
      sizeBytes,
    }: {
      folderId: string;
      fileName: string;
      fileUrl: string;
      mimeType?: string | null;
      sizeBytes?: number | null;
    }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<CommunicationFileRow>,
        {
          fileName: string;
          fileUrl: string;
          mimeType?: string | null;
          sizeBytes?: number | null;
        }
      >(`/api/communication/folders/${encodeURIComponent(folderId)}/files`, {
        fileName,
        fileUrl,
        mimeType,
        sizeBytes,
      });
      return unwrapApiData(raw);
    },
    onSuccess: (row) => {
      void qc.invalidateQueries({
        queryKey: ["communication", "folder-files", row.folderId],
      });
      void qc.invalidateQueries({ queryKey: ["communication", "folders"] });
    },
  });
}

export function useDeleteCommunicationFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      folderId,
      fileId,
    }: {
      folderId: string;
      fileId: string;
    }) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ deleted: boolean; id: string }>>(
        `/api/communication/folders/${encodeURIComponent(folderId)}/files/${encodeURIComponent(fileId)}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_row, vars) => {
      void qc.invalidateQueries({
        queryKey: ["communication", "folder-files", vars.folderId],
      });
      void qc.invalidateQueries({ queryKey: ["communication", "folders"] });
    },
  });
}

export function useAddCommunicationFolderMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      folderId,
      userId,
      role,
    }: {
      folderId: string;
      userId: string;
      role?: "viewer" | "editor";
    }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<CommunicationFolderMemberRow>,
        { userId: string; role?: "viewer" | "editor" }
      >(`/api/communication/folders/${encodeURIComponent(folderId)}/members`, {
        userId,
        role,
      });
      return unwrapApiData(raw);
    },
    onSuccess: (_row, vars) => {
      void qc.invalidateQueries({
        queryKey: ["communication", "folder-detail", vars.folderId],
      });
      void qc.invalidateQueries({
        queryKey: qk.communicationFolders(undefined),
      });
      void qc.invalidateQueries({
        queryKey: ["communication", "folders"],
      });
    },
  });
}

export function useRemoveCommunicationFolderMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      folderId,
      userId,
    }: {
      folderId: string;
      userId: string;
    }) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ removed: boolean }>>(
        `/api/communication/folders/${encodeURIComponent(folderId)}/members/${encodeURIComponent(userId)}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_row, vars) => {
      void qc.invalidateQueries({
        queryKey: ["communication", "folder-detail", vars.folderId],
      });
      void qc.invalidateQueries({
        queryKey: qk.communicationFolders(undefined),
      });
      void qc.invalidateQueries({
        queryKey: ["communication", "folders"],
      });
    },
  });
}
