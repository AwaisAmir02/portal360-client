"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

/** Primary REST alias: `GET /api/automation`, etc. */
const AUTOMATION = "/api/automation";

export type WorkflowTriggerType =
  | "MANUAL"
  | "TASK_CREATED"
  | "TASK_OVERDUE"
  | "TASK_STATUS_CHANGED"
  | "CLIENT_ADDED"
  | "CLIENT_STATUS_CHANGED"
  | "EMAIL_RECEIVED"
  | "NOTE_ADDED"
  | "CRM_ACTIVITY"
  | "SCHEDULED"
  | "MESSAGE_RECEIVED"
  | "FOLLOWUP_CREATED"
  | "REMINDER_TRIGGERED";

export type WorkflowAutomationStatus =
  | "DRAFT"
  | "ACTIVE"
  | "PAUSED"
  | "ARCHIVED"
  | "FAILED";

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
  startedBy?: { id: string; fullName: string | null; email: string } | null;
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
  createdBy?: { id: string; fullName: string | null; email: string } | null;
  runs?: WorkflowRun[];
};

export type AutomationStats = {
  total: number;
  active: number;
  paused: number;
  draft: number;
  failed: number;
  runsLast7Days: number;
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
  worksheetId?: string;
  worksheetName?: string;
};

export type GenerateDraftPayload = {
  prompt: string;
  triggerType?: WorkflowTriggerType;
  saveDraft?: boolean;
};

export type AutomationDraftSource = "ai" | "heuristic";

export type AutomationCondition = {
  type: string;
  label: string;
  config: Record<string, unknown>;
};

export type AutomationActionItem = {
  type: string;
  label: string;
  config: Record<string, unknown>;
};

export type MultiActionPlan = {
  intentType: "one_time_action" | "saved_automation";
  title: string;
  description: string;
  trigger?: { type: string; label: string };
  conditions?: AutomationCondition[];
  actions: AutomationActionItem[];
  requiresConfirmation: boolean;
};

export type ActionStepResult = {
  action: string;
  label: string;
  result?: unknown;
  error?: string;
  skipped?: boolean;
  skipReason?: string;
};

export type RunPromptResult = {
  executed: boolean;
  requiresSaving?: boolean;
  planSource?: string;
  automationType?: "one_time_action" | "saved_automation";
  plan?: MultiActionPlan;
  draft?: CreateWorkflowPayload;
  steps?: ActionStepResult[];
  partialSuccess?: boolean;
  allFailed?: boolean;
  /** Every step was skipped (no throws) — not a successful run */
  allSkipped?: boolean;
  /** At least one step ran without skip/error */
  anyCompleted?: boolean;
  /** True when trigger-based plan ran a one-off test execute on Run now */
  testRunSimulated?: boolean;
  message?: string;
  runId?: string;
  /** Legacy single-action result */
  result?: Record<string, unknown>;
};

export type GeneratedWorkflowDraft = {
  saved: boolean;
  draftSource?: AutomationDraftSource;
  conditions?: AutomationCondition[];
  draft?: CreateWorkflowPayload;
  workflow?: WorkflowAutomation;
};

/** AI connectivity check — only user-safe fields come from sanitized API responses */
export type TestConnectionResult = {
  success: boolean;
  message: string;
  modelResponse?: string;
  latencyMs?: number;
  error?: string;
};

export function useWorkflowStatsQuery() {
  return useQuery({
    queryKey: [...qk.workflowAutomations, "stats"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<AutomationStats>>(`${AUTOMATION}/stats`);
      return unwrapApiData(raw);
    },
    retry: 1,
  });
}

export function useWorkflowAutomationsQuery() {
  return useQuery({
    queryKey: qk.workflowAutomations,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<WorkflowAutomation[]>>(AUTOMATION);
      return unwrapApiData(raw);
    },
    retry: 1,
  });
}

export function useWorkflowQuery(workflowId: string | null) {
  return useQuery({
    queryKey: [...qk.workflowAutomations, "detail", workflowId],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<WorkflowAutomation>>(
        `${AUTOMATION}/${workflowId}`,
      );
      return unwrapApiData(raw);
    },
    enabled: !!workflowId,
    retry: 1,
  });
}

export function useWorkflowRunsQuery(workflowId: string | null, limit = 50) {
  return useQuery({
    queryKey: [...qk.workflowAutomations, "runs", workflowId],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<WorkflowRun[]>>(
        `${AUTOMATION}/${workflowId}/logs?limit=${limit}`,
      );
      return unwrapApiData(raw);
    },
    enabled: !!workflowId,
    retry: 1,
  });
}

export function useCreateWorkflowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateWorkflowPayload) => {
      const raw = await apiPost<ApiSuccessEnvelope<WorkflowAutomation>, CreateWorkflowPayload>(
        AUTOMATION,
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
        `${AUTOMATION}/${workflowId}`,
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workflowAutomations });
    },
  });
}

export function useToggleWorkflowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (workflowId: string) => {
      const raw = await apiPatch<ApiSuccessEnvelope<WorkflowAutomation>, Record<string, never>>(
        `${AUTOMATION}/${workflowId}/toggle`,
        {},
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
        `${AUTOMATION}/${workflowId}`,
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
    mutationFn: async (body: RunPromptPayload): Promise<RunPromptResult> => {
      const raw = await apiPost<ApiSuccessEnvelope<RunPromptResult>, RunPromptPayload>(
        `${AUTOMATION}/manual-run`,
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
        `${AUTOMATION}/parse-prompt`,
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
        `${AUTOMATION}/${workflowId}/run`,
        { input },
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workflowAutomations });
    },
  });
}

export function useTestAiConnectionMutation() {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<TestConnectionResult>, Record<string, never>>(
        "/api/ai/test-connection",
        {},
      );
      return unwrapApiData(raw);
    },
  });
}
