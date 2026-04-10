"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type WorkflowTriggerType = "MANUAL" | "TASK_CREATED";
export type WorkflowAutomationStatus =
  | "DRAFT"
  | "ACTIVE"
  | "PAUSED"
  | "ARCHIVED";

export type WorkflowNode = {
  id: string;
  type: "trigger" | "action";
  label: string;
  actionKey?: string;
  config?: Record<string, unknown>;
  order?: number;
};

export type WorkflowEdge = {
  id: string;
  source: string;
  target: string;
  label?: string;
};

export type WorkflowRun = {
  id: string;
  workflowId?: string | null;
  status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";
  triggerType: WorkflowTriggerType;
  eventKey?: string | null;
  sourcePrompt?: string | null;
  input?: Record<string, unknown> | null;
  output?: Record<string, unknown> | null;
  errorMessage?: string | null;
  startedAt: string;
  finishedAt?: string | null;
};

export type WorkflowAutomation = {
  id: string;
  name: string;
  description?: string | null;
  status: WorkflowAutomationStatus;
  triggerType: WorkflowTriggerType;
  triggerConfig?: Record<string, unknown> | null;
  sourcePrompt?: string | null;
  nodes: WorkflowNode[];
  edges?: WorkflowEdge[] | null;
  lastRunAt?: string | null;
  createdAt: string;
  updatedAt: string;
  runs?: WorkflowRun[];
};

export type CreateWorkflowPayload = {
  name: string;
  description?: string;
  status?: WorkflowAutomationStatus;
  triggerType: WorkflowTriggerType;
  triggerConfig?: Record<string, unknown>;
  sourcePrompt?: string;
  nodes: WorkflowNode[];
  edges?: WorkflowEdge[];
};

export type UpdateWorkflowPayload = Partial<CreateWorkflowPayload>;

export type RunPromptPayload = {
  prompt: string;
  dryRun?: boolean;
  /** Binds "this sheet" / create_task to this worksheet */
  worksheetId?: string;
  worksheetName?: string;
};

export type GenerateDraftPayload = {
  prompt: string;
  triggerType?: WorkflowTriggerType;
  saveDraft?: boolean;
};

export type GeneratedWorkflowDraft = {
  saved: boolean;
  draft?: CreateWorkflowPayload;
  workflow?: WorkflowAutomation;
};

export function useWorkflowAutomationsQuery() {
  return useQuery({
    queryKey: qk.workflowAutomations,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<WorkflowAutomation[]>>(
        "/api/workflow-automation",
      );
      return unwrapApiData(raw);
    },
    retry: 1,
  });
}

export function useCreateWorkflowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateWorkflowPayload) => {
      const raw = await apiPost<ApiSuccessEnvelope<WorkflowAutomation>, CreateWorkflowPayload>(
        "/api/workflow-automation",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workflowAutomations });
    },
  });
}

export function useUpdateWorkflowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      workflowId,
      body,
    }: {
      workflowId: string;
      body: UpdateWorkflowPayload;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<WorkflowAutomation>, UpdateWorkflowPayload>(
        `/api/workflow-automation/${workflowId}`,
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workflowAutomations });
    },
  });
}

export function useArchiveWorkflowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (workflowId: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<WorkflowAutomation>>(
        `/api/workflow-automation/${workflowId}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workflowAutomations });
    },
  });
}

export function useRunWorkflowPromptMutation() {
  return useMutation({
    mutationFn: async (body: RunPromptPayload) => {
      const raw = await apiPost<ApiSuccessEnvelope<Record<string, unknown>>, RunPromptPayload>(
        "/api/workflow-automation/prompt-run",
        body,
      );
      return unwrapApiData(raw);
    },
  });
}

export function useGenerateWorkflowDraftMutation() {
  return useMutation({
    mutationFn: async (body: GenerateDraftPayload) => {
      const raw = await apiPost<ApiSuccessEnvelope<GeneratedWorkflowDraft>, GenerateDraftPayload>(
        "/api/workflow-automation/draft-from-prompt",
        body,
      );
      return unwrapApiData(raw);
    },
  });
}

export function useRunSavedWorkflowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      workflowId,
      input,
    }: {
      workflowId: string;
      input?: Record<string, unknown>;
    }) => {
      const raw = await apiPost<ApiSuccessEnvelope<Record<string, unknown>>, { input?: Record<string, unknown> }>(
        `/api/workflow-automation/${workflowId}/run`,
        { input },
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workflowAutomations });
    },
  });
}
