"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  PortalTask,
  TaskPriority,
  TaskStatus,
} from "@/components/tasks/task-types";
import type { TaskModalTabId } from "@/components/tasks/task-modal-types";
import {
  BookmarkPlus,
  Bookmark,
  CheckSquare,
  Cloud,
  Copy,
  Download,
  Eye,
  FileText,
  Layers,
  Loader2,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Send,
  Paperclip,
  Trash2,
  UserPlus,
  X,
  Calendar,
  Flag,
  CircleDot,
  Clock,
  Filter,
  Sparkles,
  Search,
  FolderOpen,
  CheckCircle2,
  Circle,
  Check,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  apiDelete,
  apiErrorMessage,
  apiPatch,
  apiPost,
  apiPostForm,
  type ApiError,
} from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import { RRule } from "rrule";
import { canReceiveTaskAssignment } from "@/lib/task-assignees";
import { formatBytes } from "@/lib/format-bytes";
import {
  useAddTaskCommentMutation,
  useDeleteTaskCommentMutation,
  useStartTaskTimerMutation,
  useStopTaskTimerMutation,
  useTaskDetailQuery,
  useUpdateTaskCommentMutation,
  type TaskDetailAttachment,
  type TaskDetailApi,
  type TaskDetailAssignee,
  type TaskDetailComment,
  type TaskDetailTimeEntry,
  type TaskDetailChecklistItem,
} from "@/hooks/use-task-detail";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import {
  useChangeBillingModeMutation,
  useTaskBillingItems,
} from "@/hooks/use-billing-items";
import {
  useAddChecklistItemMutation,
  useUpdateChecklistItemMutation,
  useDeleteChecklistItemMutation,
} from "@/hooks/use-checklist";
import { useDuplicateTaskMutation } from "@/hooks/use-duplicate-task";
import {
  usePersonalFilesQuery,
  type UserPersonalFileWithFolder,
} from "@/hooks/use-user-personal-workspace";
import { useUpdateTaskRecurrenceMutation } from "@/hooks/use-update-task-recurrence";
import { useFinalizeBillingMutation } from "@/hooks/use-finalize-billing";
import { useTaskStatusesQuery } from "@/hooks/use-task-statuses";
import { useTransitionTaskStatusMutation } from "@/hooks/use-approvals";
import type { TeamMemberRow } from "@/hooks/use-team-members";
import { useLodgementsQuery } from "@/hooks/use-lodgements";
import { AlertDialog, ConfirmDialog } from "@/components/common/AppDialog";
import { PORTAL_ACTIVE_TASK_TIMER_KEY } from "@/lib/active-task-timer";
import { SubtasksSection } from "./SubtasksSection";
import { BillingItemSelector } from "./BillingItemSelector";
import { LodgementSelector } from "./LodgementSelector";
import { TaskTemplatePopover } from "./TaskTemplatePopover";
import { TagDropdownSelector } from "@/components/tags/TagDropdownSelector";
import { addToast } from "@heroui/react";

// ─────────────────────────────────────────────────────────────────────────────
// Tabs (icon rail removed — top tabs only)
// ─────────────────────────────────────────────────────────────────────────────

const TABS: { id: TaskModalTabId; label: string; icon: React.ElementType }[] = [
  { id: "details", label: "Details", icon: FileText },
  { id: "attachments", label: "Files", icon: Paperclip },
  { id: "time", label: "Billing", icon: FileText },
  { id: "sync", label: "Recurrence", icon: RefreshCw },
];

// ─────────────────────────────────────────────────────────────────────────────
// Status / priority option sets — shared between header pills and property rows
// ─────────────────────────────────────────────────────────────────────────────

type StatusOption = {
  api: string;
  label: string;
  dot: string;
  bg: string;
  text: string;
  border: string;
};

const STATUS_OPTIONS: StatusOption[] = [
  { api: "TODO", label: "Pending", dot: "bg-amber-500", bg: "bg-amber-500/10", text: "text-amber-800 dark:text-amber-200", border: "border-amber-500/40" },
  { api: "IN_PROGRESS", label: "In Progress", dot: "bg-blue-500", bg: "bg-blue-500/10", text: "text-blue-800 dark:text-blue-200", border: "border-blue-500/40" },
  { api: "REVIEW", label: "Review", dot: "bg-violet-500", bg: "bg-violet-500/10", text: "text-violet-800 dark:text-violet-200", border: "border-violet-500/40" },
  { api: "COMPLETED", label: "Completed", dot: "bg-emerald-500", bg: "bg-emerald-500/10", text: "text-emerald-800 dark:text-emerald-200", border: "border-emerald-500/40" },
];

const PRIORITY_OPTIONS: StatusOption[] = [
  { api: "URGENT", label: "Urgent", dot: "bg-red-600", bg: "bg-red-500/10", text: "text-red-800 dark:text-red-200", border: "border-red-500/40" },
  { api: "HIGH", label: "High", dot: "bg-orange-500", bg: "bg-orange-500/10", text: "text-orange-800 dark:text-orange-200", border: "border-orange-500/40" },
  { api: "MEDIUM", label: "Medium", dot: "bg-sky-500", bg: "bg-sky-500/10", text: "text-sky-800 dark:text-sky-200", border: "border-sky-500/40" },
  { api: "LOW", label: "Low", dot: "bg-slate-400", bg: "bg-slate-500/10", text: "text-slate-700 dark:text-slate-300", border: "border-slate-400/40" },
  { api: "NO_PRIORITY", label: "None", dot: "bg-zinc-400", bg: "bg-zinc-500/10", text: "text-zinc-600 dark:text-zinc-400", border: "border-zinc-400/40" },
];

// ─────────────────────────────────────────────────────────────────────────────
// Utilities (unchanged from original)
// ─────────────────────────────────────────────────────────────────────────────

type TimeEntryRow = {
  id: string;
  user: string;
  start: string;
  end: string;
  durationSec: number;
  billable: string;
  amount: string;
  status: string;
};

function timerStartedAtMsFromApi(data: unknown): number | null {
  if (!data || typeof data !== "object") return null;
  const raw = (data as { timerStartedAt?: string | null }).timerStartedAt;
  if (!raw) return null;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function formatElapsed(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatDurationShort(sec: number) {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return s ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}

function uid() {
  return crypto.randomUUID();
}

function commentAuthorLabel(u: TaskDetailComment["user"]) {
  return (
    u.fullName?.trim() ||
    [u.firstName, u.lastName].filter(Boolean).join(" ").trim() ||
    u.email ||
    "Member"
  );
}

function getInitialsFromName(name: string) {
  const words = name.split(" ").filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function assigneeDisplayName(a: TaskDetailAssignee): string {
  const u = a.user;
  const fullName = u?.fullName?.trim();
  if (fullName) return fullName;
  const firstName = u?.firstName?.trim();
  const lastName = u?.lastName?.trim();
  if (firstName || lastName) {
    return [firstName, lastName].filter(Boolean).join(" ");
  }
  if (u?.email) {
    const emailName = u.email.split("@")[0];
    return emailName.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return "User";
}

function portalStatusFromDetail(detail: TaskDetailApi): PortalTask["status"] {
  const due = detail.dueDate ? new Date(detail.dueDate) : null;
  const now = new Date();
  if (due && detail.status !== "COMPLETED" && due < now) return "overdue";
  if (detail.status === "COMPLETED") return "completed";
  if (detail.status === "TODO") return "pending";
  if (detail.status === "REVIEW") return "review";
  return "in_progress";
}

function portalPriorityFromDetail(
  priority: TaskDetailApi["priority"],
): PortalTask["priority"] {
  switch (priority) {
    case "URGENT": return "critical";
    case "HIGH": return "high";
    case "LOW": return "low";
    default: return "medium";
  }
}

function mapServerTimeEntries(
  rows: TaskDetailTimeEntry[] | undefined,
  isBillingFinalized?: boolean,
  billingFinalizedAt?: string | null,
): TimeEntryRow[] {
  if (!rows?.length) return [];
  return rows.map((r) => {
    const start = new Date(r.startTime);
    const end = r.endTime ? new Date(r.endTime) : start;
    let status = "Paused";
    if (isBillingFinalized && billingFinalizedAt) {
      const finalizedDate = new Date(billingFinalizedAt);
      status = start < finalizedDate ? "Finalized" : "Paused";
    }
    return {
      id: r.id,
      user: r.userId.slice(0, 8),
      start: start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      end: end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      durationSec: Math.max(0, r.durationSeconds),
      billable: "—",
      amount: "—",
      status,
    };
  });
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dateInputToIso(v: string): string {
  return new Date(`${v}T00:00:00.000Z`).toISOString();
}

function formatDisplayDate(value: string | null | undefined) {
  if (!value) return null;
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Reusable inline pill dropdown (status, priority, billing) — used inside the
// property list rows in the Details tab
// ─────────────────────────────────────────────────────────────────────────────

function InlineStatusPill({
  value,
  onChange,
  options,
  size = "sm",
}: {
  value: string;
  onChange: (v: string) => void;
  options: StatusOption[];
  size?: "sm" | "md";
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const current = options.find((o) => o.api === value) ?? options[0];
  const padding = size === "md" ? "px-3 py-1" : "px-2.5 py-0.5";
  const text = size === "md" ? "text-xs" : "text-[11px]";

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border font-semibold transition hover:opacity-80",
          padding,
          text,
          current.bg,
          current.text,
          current.border,
        )}
      >
        <span className={cn("inline-block size-1.5 rounded-full", current.dot)} />
        {current.label}
        <svg className={cn("size-3 transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 min-w-[180px] overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {options.map((opt) => (
            <button
              key={opt.api}
              type="button"
              onClick={() => { onChange(opt.api); setOpen(false); }}
              className={cn(
                "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                value === opt.api && "bg-[#6366F1]/5",
              )}
            >
              <span className={cn("inline-block size-2 shrink-0 rounded-full", opt.dot)} />
              <span className={cn("font-medium", value === opt.api && "font-semibold text-[#6366F1]")}>
                {opt.label}
              </span>
              {value === opt.api && (
                <svg className="ml-auto size-3.5 text-[#6366F1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Combined status picker — built-in enum statuses + custom firm statuses
// ─────────────────────────────────────────────────────────────────────────────

type CustomStatusOption = {
  id: string;
  name: string;
  color: string;
  awaitingClientApproval: boolean;
  awaitingInternalApproval: boolean;
};

function CombinedStatusPicker({
  builtinOptions,
  customStatuses,
  activeCustomStatus,
  builtinValue,
  onBuiltinChange,
  onCustomChange,
  disabled,
}: {
  builtinOptions: StatusOption[];
  customStatuses: CustomStatusOption[];
  activeCustomStatus: CustomStatusOption | null;
  builtinValue: string;
  onBuiltinChange: (v: string) => void;
  onCustomChange: (id: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Determine display: prefer active custom status, fallback to built-in
  const displayLabel = activeCustomStatus
    ? activeCustomStatus.name
    : (builtinOptions.find((o) => o.api === builtinValue)?.label ?? builtinValue);
  const displayColor = activeCustomStatus?.color ?? null;
  const builtinCurrent = activeCustomStatus
    ? null
    : (builtinOptions.find((o) => o.api === builtinValue) ?? builtinOptions[0]);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-80",
          disabled && "pointer-events-none opacity-60",
          builtinCurrent
            ? cn(builtinCurrent.bg, builtinCurrent.text, builtinCurrent.border)
            : "border-border/50 bg-muted/50 text-foreground dark:border-white/10",
        )}
      >
        {displayColor ? (
          <span
            className="inline-block size-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: displayColor }}
          />
        ) : builtinCurrent ? (
          <span className={cn("inline-block size-1.5 shrink-0 rounded-full", builtinCurrent.dot)} />
        ) : null}
        {displayLabel}
        <svg
          className={cn("size-3 transition-transform", open && "rotate-180")}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 min-w-[200px] max-h-[320px] overflow-y-auto rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {/* Built-in statuses */}
          {builtinOptions.length > 0 && (
            <>
              <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Standard
              </p>
              {builtinOptions.map((opt) => {
                const isActive = !activeCustomStatus && builtinValue === opt.api;
                return (
                  <button
                    key={opt.api}
                    type="button"
                    onClick={() => { onBuiltinChange(opt.api); setOpen(false); }}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                      isActive && "bg-[#6366F1]/5",
                    )}
                  >
                    <span className={cn("inline-block size-2 shrink-0 rounded-full", opt.dot)} />
                    <span className={cn("font-medium", isActive && "font-semibold text-[#6366F1]")}>
                      {opt.label}
                    </span>
                    {isActive && (
                      <svg className="ml-auto size-3.5 text-[#6366F1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </>
          )}

          {/* Custom statuses */}
          {customStatuses.length > 0 && (
            <>
              <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground border-t border-border/40 mt-1">
                Custom
              </p>
              {customStatuses.map((s) => {
                const isActive = activeCustomStatus?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { onCustomChange(s.id); setOpen(false); }}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                      isActive && "bg-[#6366F1]/5",
                    )}
                  >
                    <span
                      className="inline-block size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className={cn("font-medium", isActive && "font-semibold text-[#6366F1]")}>
                      {s.name}
                    </span>
                    {(s.awaitingClientApproval || s.awaitingInternalApproval) && (
                      <span className="ml-1 text-[10px] text-muted-foreground">
                        {s.awaitingClientApproval ? "• Client approval" : "• Internal approval"}
                      </span>
                    )}
                    {isActive && (
                      <svg className="ml-auto size-3.5 text-[#6366F1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN MODAL
// ─────────────────────────────────────────────────────────────────────────────

export function TaskDetailModal({
  task,
  open,
  onClose,
  initialTab = "details",
  role,
  teamMembers,
}: {
  task: PortalTask | null;
  open: boolean;
  onClose: () => void;
  initialTab?: TaskModalTabId;
  role?: string;
  teamMembers?: TeamMemberRow[];
}) {
  const [tab, setTab] = React.useState<TaskModalTabId>(initialTab);
  const canEdit = role === "USER";
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [billingType, setBillingType] = React.useState<"TIME_BASED" | "VALUE_ITEM" | "NO_BILLING">("TIME_BASED");
  const portalSessionQuery = usePortalSession();
  const portalLabels = React.useMemo(
    () => derivePortalLabels(portalSessionQuery.data),
    [portalSessionQuery.data],
  );
  const currentUserId = portalLabels.userId;
  const currentRole = (portalLabels.role ?? role)?.toUpperCase();

  const qcTop = useQueryClient();
  const deleteTaskMutTop = useMutation({
    mutationFn: async () => {
      if (!task) return;
      const raw = await apiDelete<ApiSuccessEnvelope<unknown>>(`/api/tasks/${task.id}`);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qcTop.invalidateQueries({ queryKey: ["tasks"] });
      void qcTop.invalidateQueries({ queryKey: qk.tasks() });
      void qcTop.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
  });

  const detailQuery = useTaskDetailQuery(
    task?.id ?? null,
    Boolean(open && task?.id),
  );
  const detail = detailQuery.data;


  // Checklist mutations
  const addChecklistMut = useAddChecklistItemMutation();
  const updateChecklistMut = useUpdateChecklistItemMutation();
  const deleteChecklistMut = useDeleteChecklistItemMutation();

  // Map API billing mode → frontend enum
  React.useEffect(() => {
    if (detail?.billingMode) {
      const modeMap: Record<string, "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING"> = {
        time: "TIME_BASED",
        value: "VALUE_ITEM",
        no_billing: "NO_BILLING",
      };
      setBillingType(modeMap[detail.billingMode] || "TIME_BASED");
    }
  }, [detail?.billingMode]);

  const [checklistDraft, setChecklistDraft] = React.useState("");
  const [editingChecklistId, setEditingChecklistId] = React.useState<string | null>(null);
  const [editingChecklistText, setEditingChecklistText] = React.useState("");
  const [deletingChecklistId, setDeletingChecklistId] = React.useState<string | null>(null);
  const [togglingChecklistId, setTogglingChecklistId] = React.useState<string | null>(null);

  const [trackingActive, setTrackingActive] = React.useState(false);
  const [trackingPaused, setTrackingPaused] = React.useState(false);
  const [pausedElapsedSeconds, setPausedElapsedSeconds] = React.useState(0);
  const [finalizeDialogOpen, setFinalizeDialogOpen] = React.useState(false);
  const [isPausingTimer, setIsPausingTimer] = React.useState(false);
  const [isStartingTimer, setIsStartingTimer] = React.useState(false);
  const [isResumingTimer, setIsResumingTimer] = React.useState(false);
  const [timerTick, setTimerTick] = React.useState(0);
  const [timeEntries, setTimeEntries] = React.useState<TimeEntryRow[]>([]);
  const trackingStartedAt = React.useRef<number | null>(null);
  const localTimerOnly = React.useRef(false);
  const [closeDialog, setCloseDialog] = React.useState<null | "background" | "stop-local">(null);
  const [timerAlert, setTimerAlert] = React.useState<string | null>(null);
  const [duplicateSuccess, setDuplicateSuccess] = React.useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = React.useState(false);
  const [saveTemplateName, setSaveTemplateName] = React.useState("");
  const [saveTemplateLoading, setSaveTemplateLoading] = React.useState(false);
  const [saveTemplateError, setSaveTemplateError] = React.useState<string | null>(null);
  const [saveTemplateSuccess, setSaveTemplateSuccess] = React.useState(false);

  const mergedTaskTitle = task ? (detail?.title ?? task.title) : "";



  const startTimerMut = useStartTaskTimerMutation();
  const stopTimerMut = useStopTaskTimerMutation();
  const addCommentMut = useAddTaskCommentMutation();
  const updateCommentMut = useUpdateTaskCommentMutation();
  const deleteCommentMut = useDeleteTaskCommentMutation();
  const duplicateTaskMut = useDuplicateTaskMutation();
  const finalizeBillingMut = useFinalizeBillingMutation();
  const [liveElapsedSeconds, setLiveElapsedSeconds] = React.useState(0);

  React.useEffect(() => {
    if (!trackingActive || trackingStartedAt.current == null || trackingPaused) {
      setLiveElapsedSeconds(pausedElapsedSeconds);
      return;
    }
    setLiveElapsedSeconds(
      pausedElapsedSeconds + Math.max(0, Math.floor((Date.now() - trackingStartedAt.current) / 1000)),
    );
  }, [trackingActive, timerTick, trackingPaused, pausedElapsedSeconds]);

  React.useEffect(() => {
    if (open && task) setTab(initialTab);
  }, [open, task, initialTab]);

  React.useEffect(() => {
    if (!open || !task) return;
    setChecklistDraft("");
    setEditingChecklistId(null);
    setEditingChecklistText("");
    setDeletingChecklistId(null);
    setTogglingChecklistId(null);
    setTrackingActive(false);
    setTrackingPaused(false);
    setPausedElapsedSeconds(0);
    setTimerTick(0);
    setTimeEntries([]);
    trackingStartedAt.current = null;
    localTimerOnly.current = false;
  }, [open, task]);

  React.useEffect(() => {
    if (!detail || !task || detail.id !== task.id) return;
    setTimeEntries(mapServerTimeEntries(detail.timeEntries, detail.isBillingFinalized, detail.billingFinalizedAt));
    if (localTimerOnly.current) return;

    if (detail.timerStartedAt) {
      const start = new Date(detail.timerStartedAt).getTime();
      trackingStartedAt.current = start;
      setTrackingActive(true);
      setTrackingPaused(false);
      setTimerTick((n) => n + 1);
      try {
        window.localStorage.setItem(
          PORTAL_ACTIVE_TASK_TIMER_KEY,
          JSON.stringify({ taskId: task.id, taskTitle: mergedTaskTitle, startedAtMs: start }),
        );
      } catch { /* ignore */ }
    } else {
      const hasAccumulatedTime = pausedElapsedSeconds > 0;
      if (hasAccumulatedTime) {
        setTrackingActive(false);
        setTrackingPaused(true);
      } else {
        setTrackingActive(false);
        setTrackingPaused(false);
        setPausedElapsedSeconds(0);
      }
      trackingStartedAt.current = null;
      try {
        const _raw = window.localStorage.getItem(PORTAL_ACTIVE_TASK_TIMER_KEY);
        if (_raw) {
          const _parsed = JSON.parse(_raw) as { taskId?: string };
          if (_parsed.taskId === task.id) {
            window.localStorage.removeItem(PORTAL_ACTIVE_TASK_TIMER_KEY);
          }
        }
      } catch { /* ignore */ }
    }
  }, [detail, task, mergedTaskTitle, pausedElapsedSeconds]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const stopAndLogLocal = React.useCallback(() => {
    if (!trackingStartedAt.current) return;
    const startMs = trackingStartedAt.current;
    const endMs = Date.now();
    const dur = Math.max(1, Math.round((endMs - startMs) / 1000));
    const startStr = new Date(startMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const endStr = new Date(endMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setTimeEntries((rows) => [
      { id: uid(), user: "You", start: startStr, end: endStr, durationSec: dur, billable: "Yes", amount: "—", status: "Logged" },
      ...rows,
    ]);
    setTrackingActive(false);
    trackingStartedAt.current = null;
    localTimerOnly.current = false;
    try { window.localStorage.removeItem(PORTAL_ACTIVE_TASK_TIMER_KEY); } catch { /* ignore */ }
  }, []);

  async function handleSaveAsTemplate() {
    if (!saveTemplateName.trim() || !task) return;

    const payload = {
      name: saveTemplateName.trim(),
      title: (detail?.title ?? task.title).trim(),
      description: (detail?.description ?? task.description ?? "").trim() || undefined,
      priority: detail?.priority ?? undefined,
      billingMode: detail?.billingMode ?? undefined,
      assigneeIds: (detail?.assignees ?? [])
        .map((a) => a.userId)
        .filter((id): id is string => Boolean(id)),
      subtasks: (detail?.subtasks ?? []).map((s, i) => ({
        title: s.title.trim(),
        priority: s.priority,
        orderIndex: s.orderIndex ?? i,
      })),
    };

    setSaveTemplateLoading(true);
    setSaveTemplateError(null);
    try {
      const raw = await apiPost<ApiSuccessEnvelope<unknown>, typeof payload>(
        "/api/task-templates",
        payload,
      );
      unwrapApiData(raw);
      // Refresh the Task Template list so the new entry appears immediately
      void qcTop.invalidateQueries({ queryKey: qk.taskTemplates });
      setSaveTemplateSuccess(true);
      setTimeout(() => setSaveTemplateOpen(false), 1500);
    } catch (err) {
      setSaveTemplateError(apiErrorMessage(err) || "Failed to save template.");
    } finally {
      setSaveTemplateLoading(false);
    }
  }

  const requestClose = React.useCallback(() => {
    if (!trackingActive) {
      queueMicrotask(() => onClose());
      return;
    }
    if (!localTimerOnly.current) {
      setCloseDialog("background");
      return;
    }
    setCloseDialog("stop-local");
  }, [trackingActive, onClose]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, requestClose]);

  React.useEffect(() => {
    if (!trackingActive || trackingPaused) return;
    const id = window.setInterval(() => setTimerTick((n) => n + 1), 1000);
    const bump = () => setTimerTick((n) => n + 1);
    const onVis = () => { if (document.visibilityState === "visible") bump(); };
    const onPageShow = () => bump();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [trackingActive, trackingPaused]);

  const toggleTracking = React.useCallback(async () => {
    if (!task?.id || isStartingTimer) return;
    if (!trackingActive) {
      setIsStartingTimer(true);
      try {
        const data = await startTimerMut.mutateAsync(task.id);
        localTimerOnly.current = false;
        const startMs = timerStartedAtMsFromApi(data);
        if (startMs != null) {
          trackingStartedAt.current = startMs;
          setTrackingActive(true);
          setTrackingPaused(false);
          setTimerTick((n) => n + 1);
          try {
            window.localStorage.setItem(
              PORTAL_ACTIVE_TASK_TIMER_KEY,
              JSON.stringify({ taskId: task.id, taskTitle: mergedTaskTitle, startedAtMs: startMs }),
            );
          } catch { /* ignore */ }
        } else {
          void detailQuery.refetch();
        }
      } catch (e) {
        const status = (e as ApiError)?.status;
        const msg = apiErrorMessage(e);
        if (status === 403 || /portal|not available/i.test(msg)) {
          localTimerOnly.current = false;
          setTimerAlert("You do not have permission to track time on this task.");
          return;
        }
        setTimerAlert(msg);
      } finally {
        setIsStartingTimer(false);
      }
      return;
    }
  }, [task, mergedTaskTitle, trackingActive, startTimerMut, detailQuery, isStartingTimer]);

  const pauseTracking = React.useCallback(async () => {
    if (!trackingActive || trackingPaused || !task?.id || isPausingTimer) return;
    const elapsed = trackingStartedAt.current
      ? Math.max(0, Math.floor((Date.now() - trackingStartedAt.current) / 1000))
      : 0;
    const totalElapsed = pausedElapsedSeconds + elapsed;
    setPausedElapsedSeconds(totalElapsed);
    setLiveElapsedSeconds(totalElapsed);
    setTrackingPaused(true);
    setTrackingActive(false);
    trackingStartedAt.current = null;
    setIsPausingTimer(true);
    try {
      await stopTimerMut.mutateAsync(task.id);
      await detailQuery.refetch();
    } catch (e) {
      setTrackingPaused(false);
      setTrackingActive(true);
      trackingStartedAt.current = Date.now() - (elapsed * 1000);
      setTimerAlert(apiErrorMessage(e));
    } finally {
      setIsPausingTimer(false);
    }
  }, [trackingActive, trackingPaused, task, stopTimerMut, detailQuery, pausedElapsedSeconds, isPausingTimer]);

  const resumeTracking = React.useCallback(async () => {
    if (!trackingPaused || !task?.id || isResumingTimer) return;
    setIsResumingTimer(true);
    try {
      const data = await startTimerMut.mutateAsync(task.id);
      const startMs = timerStartedAtMsFromApi(data);
      if (startMs != null) {
        trackingStartedAt.current = startMs;
        setTrackingActive(true);
        setTrackingPaused(false);
        setTimerTick((n) => n + 1);
      } else {
        void detailQuery.refetch();
      }
    } catch (e) {
      setTimerAlert(apiErrorMessage(e));
    } finally {
      setIsResumingTimer(false);
    }
  }, [trackingPaused, task, startTimerMut, detailQuery, isResumingTimer]);

  const finalizeTask = React.useCallback(async () => {
    if (!task?.id) return;
    try {
      await finalizeBillingMut.mutateAsync(task.id);
      setTrackingActive(false);
      setTrackingPaused(false);
      setPausedElapsedSeconds(0);
      trackingStartedAt.current = null;
      setFinalizeDialogOpen(false);
    } catch (error) {
      setTimerAlert(apiErrorMessage(error));
    }
  }, [task, finalizeBillingMut]);

  const totalLoggedSeconds = React.useMemo(
    () => timeEntries.reduce((a, r) => a + r.durationSec, 0),
    [timeEntries],
  );
  const displayHours =
    (totalLoggedSeconds + (trackingActive ? liveElapsedSeconds : 0)) / 3600;

  if (!task) return null;

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.button
              type="button"
              className="absolute inset-0 bg-black/60 backdrop-blur-sm dark:bg-black/70"
              aria-label="Close dialog"
              onClick={requestClose}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              className="relative flex max-h-[min(92vh,860px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-white shadow-2xl shadow-black/20 dark:border-white/10 dark:bg-neutral-950 dark:shadow-black/40"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >

              <header className="shrink-0 border-b border-border/60 bg-linear-to-b from-[#F7F6FE] to-white px-6 py-5 dark:border-white/10 dark:from-[#1C1A2E] dark:to-neutral-950/95">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground border border-border/40 dark:border-white/5">
                        {task.code}
                      </span>
                      <span className="text-muted-foreground/40 text-xs">•</span>

                      {/* Worksheet Identifier Pill */}
                      <div className="inline-flex items-center gap-1 rounded-md bg-indigo-500/5 px-2 py-0.5 text-[11px] font-medium text-[#6366F1] border border-[#6366F1]/10 dark:bg-[#6366F1]/10 dark:text-indigo-400">
                        <svg className="size-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                        </svg>
                        <span className="truncate">
                          {detail?.worksheet?.name?.trim() || task.worksheet || "—"}
                        </span>
                      </div>

                      {/* Recurring Status Flag */}
                      {(detail?.seriesId || task.seriesId) && (
                        <>
                          <span className="text-muted-foreground/40 text-xs">•</span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 border border-indigo-500/20">
                            <RefreshCw className="size-2.5 animate-[spin_4s_linear_infinite]" />
                            Recurring
                          </span>
                        </>
                      )}
                    </div>

                    {/* Main Task Title */}
                    <h2
                      id="task-modal-title"
                      className="text-lg font-bold leading-snug tracking-tight text-foreground dark:text-white sm:text-xl"
                    >
                      {mergedTaskTitle}
                    </h2>

                  </div>

                  {/* Close Action Control */}
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={requestClose}
                      className="flex size-8 shrink-0 items-center justify-center rounded-xl text-muted-foreground/80 transition hover:bg-muted hover:text-foreground dark:hover:bg-neutral-800"
                      aria-label="Close"
                    >
                      <X className="size-4.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              </header>

              {/* ─── Tabs ─── */}
              <nav className="shrink-0 border-b border-border/60 bg-white px-6 dark:border-white/10 dark:bg-neutral-950/95">
                <div className="flex gap-1 overflow-x-auto">
                  {TABS.map((t) => {
                    const Icon = t.icon;
                    const active = tab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={cn(
                          "flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm transition-colors",
                          active
                            ? "border-[#6366F1] font-medium text-foreground dark:text-white"
                            : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Icon className="size-4" strokeWidth={active ? 2.25 : 1.75} />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </nav>

              {/* ─── Body: main + activity ─── */}
              <div className="flex min-h-0 flex-1 overflow-hidden">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col border-r border-border/60 dark:border-white/10">
                  <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={tab}
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -6 }}
                        transition={{ duration: 0.2 }}
                      >
                        {tab === "details" && task && (
                          <DetailsTab
                            task={task}
                            detail={detail}
                            detailLoading={detailQuery.isLoading}
                            detailError={
                              detailQuery.isError
                                ? apiErrorMessage(detailQuery.error)
                                : null
                            }
                            canEdit={canEdit}
                            role={role}
                            teamMembers={teamMembers ?? []}
                            billingType={billingType}
                            onBillingTypeChange={setBillingType}
                            // checklist
                            checklistDraft={checklistDraft}
                            onChecklistDraft={setChecklistDraft}
                            editingChecklistId={editingChecklistId}
                            editingChecklistText={editingChecklistText}
                            onEditingChecklistText={setEditingChecklistText}
                            deletingChecklistId={deletingChecklistId}
                            togglingChecklistId={togglingChecklistId}
                            isAddingChecklist={addChecklistMut.isPending}
                            isUpdatingChecklist={updateChecklistMut.isPending}
                            isDeletingChecklist={deleteChecklistMut.isPending}
                            onAddChecklist={async () => {
                              const t = checklistDraft.trim();
                              if (!t || !task?.id) return;
                              setChecklistDraft("");
                              await addChecklistMut.mutateAsync({
                                taskId: task.id,
                                text: t,
                              });
                            }}
                            onToggleChecklist={async (itemId, currentCompleted) => {
                              if (!task?.id) return;
                              setTogglingChecklistId(itemId);
                              try {
                                await updateChecklistMut.mutateAsync({
                                  taskId: task.id,
                                  itemId,
                                  isCompleted: !currentCompleted,
                                });
                              } finally {
                                setTogglingChecklistId(null);
                              }
                            }}
                            onRemoveChecklist={async (itemId) => {
                              if (!task?.id) return;
                              setDeletingChecklistId(itemId);
                              try {
                                await deleteChecklistMut.mutateAsync({
                                  taskId: task.id,
                                  itemId,
                                });
                              } finally {
                                setDeletingChecklistId(null);
                              }
                            }}
                            onStartEditChecklist={(itemId, currentText) => {
                              setEditingChecklistId(itemId);
                              setEditingChecklistText(currentText);
                            }}
                            onCancelEditChecklist={() => {
                              setEditingChecklistId(null);
                              setEditingChecklistText("");
                            }}
                            onSaveEditChecklist={async (itemId) => {
                              const t = editingChecklistText.trim();
                              if (!t || !task?.id) return;
                              await updateChecklistMut.mutateAsync({
                                taskId: task.id,
                                itemId,
                                text: t,
                              });
                              setEditingChecklistId(null);
                              setEditingChecklistText("");
                            }}
                            // tracking
                            displayHours={displayHours}
                            trackingActive={trackingActive}
                            trackingPaused={trackingPaused}
                            isStartingTimer={isStartingTimer}
                            isPausingTimer={isPausingTimer}
                            isResumingTimer={isResumingTimer}
                            liveElapsedSeconds={liveElapsedSeconds}
                            timerTick={timerTick}
                            startTracking={() => void toggleTracking()}
                            pauseTracking={() => void pauseTracking()}
                            resumeTracking={() => void resumeTracking()}
                            openFinalize={() => setFinalizeDialogOpen(true)}
                            finalizeBillingPending={finalizeBillingMut.isPending}
                            duplicateTask={async () => {
                              if (!task?.id) return;
                              try {
                                await duplicateTaskMut.mutateAsync(task.id);
                                setDuplicateSuccess(true);
                                setTimeout(() => setDuplicateSuccess(false), 3000);
                              } catch { /* surfaced via dialog */ }
                            }}
                            duplicateTaskPending={duplicateTaskMut.isPending}
                          />
                        )}

                        {tab === "attachments" && (
                          <AttachmentsTab
                            taskId={task.id}
                            taskTitle={task.title}
                            attachments={detail?.attachments ?? []}
                          />
                        )}

                        {tab === "time" && (
                          <TimeEntriesTab
                            entries={timeEntries}
                            billingType={billingType}
                            taskId={task.id}
                          />
                        )}

                        {tab === "sync" && <SyncTab task={task} detail={detail} />}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>

                {/* ─── Activity panel (right) ─── */}
                <ActivityPanel
                  task={task}
                  detail={detail}
                  isLoading={detailQuery.isLoading}
                  currentUserId={currentUserId}
                  currentRole={currentRole}
                  isPosting={addCommentMut.isPending}
                  postError={
                    addCommentMut.isError ? apiErrorMessage(addCommentMut.error) : null
                  }
                  isUpdating={updateCommentMut.isPending}
                  updateError={
                    updateCommentMut.isError ? apiErrorMessage(updateCommentMut.error) : null
                  }
                  isDeleting={deleteCommentMut.isPending}
                  deleteError={
                    deleteCommentMut.isError ? apiErrorMessage(deleteCommentMut.error) : null
                  }
                  onPost={async (body) => {
                    await addCommentMut.mutateAsync({
                      taskId: task.id,
                      content: body,
                    });
                  }}
                  onUpdate={async (commentId, body) => {
                    await updateCommentMut.mutateAsync({
                      taskId: task.id,
                      commentId,
                      content: body,
                    });
                  }}
                  onDelete={async (commentId) => {
                    await deleteCommentMut.mutateAsync({
                      taskId: task.id,
                      commentId,
                    });
                  }}
                />
              </div>

              {/* ─── Footer ─── */}
              <footer className="shrink-0 border-t border-border/60 bg-white px-6 py-3.5 dark:border-white/10 dark:bg-neutral-950/95">
                <div className="flex items-center justify-between gap-3">

                  {/* Left Side: Standard Action Utilities (Cohesive & Balanced Layout) */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* ── Duplicate Task ── */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 border-border/80 bg-background text-foreground/80 hover:bg-muted hover:text-foreground dark:border-white/10 dark:hover:bg-neutral-900"
                      disabled={duplicateTaskMut.isPending}
                      onClick={async () => {
                        if (!task?.id) return;
                        try {
                          await duplicateTaskMut.mutateAsync(task.id);
                          setDuplicateSuccess(true);
                          setTimeout(() => setDuplicateSuccess(false), 3000);
                        } catch { }
                      }}
                    >
                      {duplicateTaskMut.isPending ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Duplicating...</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5 text-muted-foreground" />
                          <span>Duplicate Task</span>
                        </>
                      )}
                    </Button>

                    {/* ── Save as Template ── */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 border-border/80 bg-background text-foreground/80 hover:bg-muted hover:text-foreground dark:border-white/10 dark:hover:bg-neutral-900"
                      onClick={() => {
                        setSaveTemplateName(mergedTaskTitle);
                        setSaveTemplateSuccess(false);
                        setSaveTemplateError(null);
                        setSaveTemplateOpen(true);
                      }}
                    >
                      <BookmarkPlus className="size-3.5 text-muted-foreground" />
                      <span>Save as Template</span>
                    </Button>

                    {/* ── Apply Template Popover ── */}
                    {task && (
                      <div className="h-8 flex items-center dark:[&_button]:bg-neutral-900/40 dark:[&_button]:border-white/10 [&_button]:border-border/80 [&_button]:h-8 [&_button]:text-foreground/80 [&_button]:hover:text-foreground">
                        <TaskTemplatePopover
                          taskId={task.id}
                          taskSubtasks={(detail?.subtasks ?? []).map((s) => ({
                            id: s.id,
                            title: s.title,
                            priority: s.priority,
                            orderIndex: s.orderIndex,
                          }))}
                        />
                      </div>
                    )}
                  </div>

                  {/* Right Side: Controlled Destructive Action */}
                  <div className="flex items-center">
                    {canEdit && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setDeleteOpen(true)}
                        disabled={deleteTaskMutTop.isPending}
                        className="h-8 gap-1.5 border-red-200/60 bg-red-50/30 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-500/10 dark:bg-red-500/5 dark:text-red-400 dark:hover:bg-red-500/10"
                        aria-label="Delete task"
                        title="Delete task"
                      >
                        <Trash2 className="size-4 transition-transform duration-200 group-hover:scale-110" />
                        <span>
                          {deleteTaskMutTop.isPending ? "Deleting..." : "Delete Task"}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>
              </footer>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* ── Save as Template dialog ── */}
      {saveTemplateOpen && (
        <div
          className="fixed inset-0 z-300 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-template-title"
        >
          {/* backdrop */}
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close"
            disabled={saveTemplateLoading}
            onClick={() => { if (!saveTemplateLoading) setSaveTemplateOpen(false); }}
          />
          {/* panel */}
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
            <div className="flex items-start justify-between gap-3">
              <h2 id="save-template-title" className="text-lg font-semibold text-foreground dark:text-white">
                Save as Template
              </h2>
              <button
                type="button"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Close"
                disabled={saveTemplateLoading}
                onClick={() => setSaveTemplateOpen(false)}
              >
                <X className="size-5" />
              </button>
            </div>

            <p className="mt-1 text-sm text-muted-foreground">
              Captures current title, assignees, subtasks &amp; billing.
            </p>

            {saveTemplateSuccess ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="size-4 shrink-0" />
                Template created successfully!
              </div>
            ) : (
              <>
                {saveTemplateError && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2.5 text-sm text-red-600 dark:text-red-400">
                    <X className="mt-0.5 size-4 shrink-0" />
                    {saveTemplateError}
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Template name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    autoFocus
                    placeholder="e.g. Client Onboarding"
                    value={saveTemplateName}
                    onChange={(e) => setSaveTemplateName(e.target.value)}
                    disabled={saveTemplateLoading}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && saveTemplateName.trim()) {
                        void handleSaveAsTemplate();
                      }
                    }}
                  />
                </div>

                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    disabled={saveTemplateLoading}
                    onClick={() => setSaveTemplateOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className="rounded-xl bg-violet-600 text-white hover:bg-violet-700"
                    disabled={saveTemplateLoading || !saveTemplateName.trim()}
                    onClick={() => void handleSaveAsTemplate()}
                  >
                    {saveTemplateLoading ? (
                      <><Loader2 className="size-4 animate-spin" />Saving…</>
                    ) : (
                      <><Check className="size-4" />Save Template</>
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <AlertDialog
        open={timerAlert !== null}
        onOpenChange={(v) => !v && setTimerAlert(null)}
        title="Timer"
        description={timerAlert ?? undefined}
      />
      <ConfirmDialog
        open={closeDialog !== null}
        onOpenChange={(v) => !v && setCloseDialog(null)}
        title={closeDialog === "background" ? "Close this task?" : "Stop timer?"}
        description={
          closeDialog === "background"
            ? "A timer is running. You can close this window—tracking will continue in the header. Stop it from the timer chip anytime."
            : closeDialog === "stop-local"
              ? "This will stop the timer and log the session before closing."
              : undefined
        }
        confirmLabel={closeDialog === "background" ? "Close" : "Stop & close"}
        cancelLabel="Stay"
        variant={closeDialog === "stop-local" ? "danger" : "default"}
        onConfirm={() => {
          if (closeDialog === "background") {
            queueMicrotask(() => onClose());
          } else if (closeDialog === "stop-local") {
            stopAndLogLocal();
            queueMicrotask(() => onClose());
          }
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this task?"
        description={
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>This task will be permanently deleted from your workspace.</p>
          </div>
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteTaskMutTop.isPending}
        onConfirm={async () => {
          await deleteTaskMutTop.mutateAsync();
          setDeleteOpen(false);
        }}
      />
      <AlertDialog
        open={duplicateSuccess}
        onOpenChange={(v) => !v && setDuplicateSuccess(false)}
        title="Task Duplicated"
        description="The task has been successfully duplicated. You can find it in your task list."
      />
      <AlertDialog
        open={duplicateTaskMut.isError}
        onOpenChange={() => duplicateTaskMut.reset()}
        title="Duplicate Failed"
        description={duplicateTaskMut.isError ? apiErrorMessage(duplicateTaskMut.error) : undefined}
      />
      <ConfirmDialog
        open={finalizeDialogOpen}
        onOpenChange={setFinalizeDialogOpen}
        title="Finalize Billing?"
        description={
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>This will stop all time tracking and lock the billing for this task.</p>
            <p>You can still edit individual time entries after finalizing, but no new tracking sessions can be started.</p>
            <p className="font-medium text-foreground">Are you sure you want to finalize?</p>
          </div>
        }
        confirmLabel="Yes, Finalize"
        cancelLabel="Cancel"
        variant="default"
        onConfirm={() => void finalizeTask()}
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Fallback used when GET /tasks/:id fails or is slow
// ─────────────────────────────────────────────────────────────────────────────

function buildFallbackDetailFromPortalTask(task: PortalTask): TaskDetailApi {
  const statusMap: Record<TaskStatus, TaskDetailApi["status"]> = {
    completed: "COMPLETED",
    in_progress: "IN_PROGRESS",
    review: "REVIEW",
    pending: "TODO",
    overdue: "IN_PROGRESS",
  };
  const priorityMap: Record<TaskPriority, TaskDetailApi["priority"]> = {
    critical: "URGENT",
    high: "HIGH",
    medium: "MEDIUM",
    low: "LOW",
    none: "MEDIUM",
  };
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? null,
    status: statusMap[task.status] ?? "TODO",
    priority: priorityMap[task.priority] ?? "MEDIUM",
    assignees: [],
    comments: [],
    attachments: [],
    timeEntries: [],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// DETAILS TAB — property list, description, checklist, subtasks
// ─────────────────────────────────────────────────────────────────────────────

function DetailsTab(props: {
  task: PortalTask;
  detail: TaskDetailApi | undefined;
  detailLoading: boolean;
  detailError: string | null;
  canEdit: boolean;
  role?: string;
  teamMembers: TeamMemberRow[];
  billingType: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING";
  onBillingTypeChange: (v: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING") => void;

  // checklist
  checklistDraft: string;
  onChecklistDraft: (v: string) => void;
  editingChecklistId: string | null;
  editingChecklistText: string;
  onEditingChecklistText: (v: string) => void;
  deletingChecklistId: string | null;
  togglingChecklistId: string | null;
  isAddingChecklist: boolean;
  isUpdatingChecklist: boolean;
  isDeletingChecklist: boolean;
  onAddChecklist: () => void | Promise<void>;
  onToggleChecklist: (id: string, currentCompleted: boolean) => void | Promise<void>;
  onRemoveChecklist: (id: string) => void | Promise<void>;
  onStartEditChecklist: (id: string, currentText: string) => void;
  onCancelEditChecklist: () => void;
  onSaveEditChecklist: (id: string) => void | Promise<void>;

  // tracking
  displayHours: number;
  trackingActive: boolean;
  trackingPaused: boolean;
  isStartingTimer: boolean;
  isPausingTimer: boolean;
  isResumingTimer: boolean;
  liveElapsedSeconds: number;
  timerTick: number;
  startTracking: () => void;
  pauseTracking: () => void;
  resumeTracking: () => void;
  openFinalize: () => void;
  finalizeBillingPending: boolean;
  duplicateTask: () => void;
  duplicateTaskPending: boolean;
}) {
  const {
    task,
    detail,
    detailLoading,
    detailError,
    canEdit,
    role,
    teamMembers,
    billingType,
    onBillingTypeChange,
  } = props;

  const isClient = role === "CLIENT";
  const qc = useQueryClient();
  const { data: customStatuses } = useTaskStatusesQuery();
  const transitionMut = useTransitionTaskStatusMutation();

  const fallbackDetail = React.useMemo(
    () => buildFallbackDetailFromPortalTask(task),
    [task],
  );


  // console.log(fallbackDetail, "fallbackDetailfallbackDetailfallbackDetailfallbackDetail", task)


  const effectiveDetail = detail ?? fallbackDetail;


  // ── Draft state — auto-saving (preserved from original) ──
  const [draftStatus, setDraftStatus] = React.useState(effectiveDetail.status);
  const [draftPriority, setDraftPriority] = React.useState(effectiveDetail.priority);
  const [draftDueDate, setDraftDueDate] = React.useState(toDateInputValue(effectiveDetail.dueDate ?? null));
  const [draftStartDate, setDraftStartDate] = React.useState(toDateInputValue(effectiveDetail.startDate ?? null));
  const [draftEndDate, setDraftEndDate] = React.useState(toDateInputValue(effectiveDetail.endDate ?? null));
  const [draftAssigneeIds, setDraftAssigneeIds] = React.useState<string[]>(
    (effectiveDetail.assignees ?? []).map((a) => a.userId),
  );
  const [draftDescription, setDraftDescription] = React.useState(() =>
    effectiveDetail?.description ?? task?.description ?? ""
  );



  const baseline = React.useMemo(() => ({
    status: effectiveDetail.status,
    priority: effectiveDetail.priority,
    dueDate: toDateInputValue(effectiveDetail.dueDate ?? null),
    startDate: toDateInputValue(effectiveDetail.startDate ?? null),
    endDate: toDateInputValue(effectiveDetail.endDate ?? null),
    assigneeIds: (effectiveDetail.assignees ?? []).map((a) => a.userId),
    description: (effectiveDetail.description ?? "").trim(),
  }), [effectiveDetail]);

  React.useEffect(() => {
    setDraftStatus(effectiveDetail.status);
    setDraftPriority(effectiveDetail.priority);
    setDraftDueDate(toDateInputValue(effectiveDetail.dueDate ?? null));
    setDraftStartDate(toDateInputValue(effectiveDetail.startDate ?? null));
    setDraftEndDate(toDateInputValue(effectiveDetail.endDate ?? null));
    setDraftAssigneeIds((effectiveDetail.assignees ?? []).map((a) => a.userId));
    setDraftDescription(effectiveDetail.description ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveDetail?.id, effectiveDetail?.description, task?.description]);

  const isDirty = (() => {
    if (isClient) return draftStatus !== baseline.status;
    const descDirty = draftDescription.trim() !== baseline.description;
    return (
      draftStatus !== baseline.status ||
      draftPriority !== baseline.priority ||
      draftDueDate !== baseline.dueDate ||
      draftStartDate !== baseline.startDate ||
      draftEndDate !== baseline.endDate ||
      JSON.stringify(draftAssigneeIds) !== JSON.stringify(baseline.assigneeIds) ||
      descDirty
    );
  })();

  const updateTaskMut = useMutation({
    mutationFn: async () => {
      const patch: Record<string, unknown> = {};
      if (draftStatus) patch.status = draftStatus;
      if (canEdit) {
        if (draftPriority) patch.priority = draftPriority;
        if (draftDueDate) patch.dueDate = dateInputToIso(draftDueDate);
        if (draftStartDate) patch.startDate = dateInputToIso(draftStartDate);
        if (draftEndDate) patch.endDate = dateInputToIso(draftEndDate);
        patch.assignedToIds = draftAssigneeIds;
        patch.description = draftDescription.trim();
      }
      const raw = await apiPatch<ApiSuccessEnvelope<unknown>, Record<string, unknown>>(
        `/api/tasks/${task.id}`,
        patch,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", task.id] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  // Debounced auto-save (preserved)
  const autoSaveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => {
    if (!isDirty) return;
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      updateTaskMut.mutate();
    }, 800);
    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStatus, draftPriority, draftDueDate, draftStartDate, draftEndDate, draftAssigneeIds, draftDescription]);

  return (
    <div className="space-y-6">
      {/* Loading / error banners */}
      {detailLoading && !detail ? (
        <p className="text-xs text-muted-foreground">Loading task details…</p>
      ) : null}
      {detailError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {detailError}
        </p>
      ) : null}

      {/* Save state pill */}
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Properties
        </p>
        <div className="text-xs">
          {updateTaskMut.isError ? (
            <span className="text-destructive">{apiErrorMessage(updateTaskMut.error)}</span>
          ) : updateTaskMut.isPending ? (
            <span className="text-muted-foreground">Saving…</span>
          ) : isDirty ? (
            <span className="text-muted-foreground">Unsaved changes…</span>
          ) : updateTaskMut.isSuccess ? (
            <span className="text-emerald-600 dark:text-emerald-400">✓ Saved</span>
          ) : null}
        </div>
      </div>

      {/* ─── Property list ─── */}
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
        {/* Templates Info (if any) */}
        {(effectiveDetail.checklistTemplate || effectiveDetail.subtaskTemplate) && (
          <div className="md:col-span-2 mb-2 flex flex-wrap gap-2">
            {effectiveDetail.checklistTemplate && (
              <div className="flex items-center gap-1.5 rounded-full bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-600 dark:text-violet-400">
                <Bookmark className="size-3" />
                Checklist: {effectiveDetail.checklistTemplate.name}
              </div>
            )}
            {effectiveDetail.subtaskTemplate && (
              <div className="flex items-center gap-1.5 rounded-full bg-[#6366F1]/10 px-3 py-1 text-[11px] font-medium text-[#6366F1]">
                <Layers className="size-3" />
                Subtasks: {effectiveDetail.subtaskTemplate.name}
              </div>
            )}
          </div>
        )}

        {/* Status */}
        <PropertyRow icon={CircleDot} label="Status">
          <div className="flex flex-col gap-1">
            <CombinedStatusPicker
              builtinOptions={STATUS_OPTIONS}
              customStatuses={customStatuses ?? []}
              activeCustomStatus={effectiveDetail.customStatus ?? null}
              builtinValue={draftStatus}
              onBuiltinChange={(v) => setDraftStatus(v as typeof draftStatus)}
              onCustomChange={(id) => transitionMut.mutate({ taskId: task.id, customStatusId: id })}
              disabled={transitionMut.isPending}
            />
            {transitionMut.isError && (
              <p className="text-[11px] text-destructive leading-tight">
                {apiErrorMessage(transitionMut.error)}
              </p>
            )}
          </div>
        </PropertyRow>

        {/* Start date */}
        <PropertyRow icon={Calendar} label="Start date">
          {canEdit ? (
            <input
              type="date"
              className="h-9 w-full max-w-[200px] rounded-lg border border-border/50 bg-background px-2.5 text-sm text-foreground outline-none transition hover:border-border focus:border-[#6366F1] dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:hover:border-white/20 dark:[color-scheme:dark]"
              value={draftStartDate}
              onChange={(e) => setDraftStartDate(e.target.value)}
            />
          ) : (
            <span className="text-sm text-foreground">
              {formatDisplayDate(draftStartDate) ?? <span className="text-muted-foreground">Not set</span>}
            </span>
          )}
        </PropertyRow>

        {/* Priority */}
        <PropertyRow icon={Flag} label="Priority">
          <InlineStatusPill
            value={draftPriority}
            onChange={(v) => setDraftPriority(v as typeof draftPriority)}
            options={PRIORITY_OPTIONS}
            size="md"
          />
        </PropertyRow>

        {/* Due date */}
        <PropertyRow icon={Calendar} label="Due date">
          {canEdit ? (
            <input
              type="date"
              className="h-9 w-full max-w-[200px] rounded-lg border border-border/50 bg-background px-2.5 text-sm text-foreground outline-none transition hover:border-border focus:border-[#6366F1] dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:hover:border-white/20 dark:[color-scheme:dark]"
              value={draftDueDate}
              onChange={(e) => setDraftDueDate(e.target.value)}
            />
          ) : (
            <span className="text-sm text-foreground">
              {formatDisplayDate(draftDueDate) ?? <span className="text-muted-foreground">Not set</span>}
            </span>
          )}
        </PropertyRow>

        {/* Billing type */}
        <PropertyRow icon={Clock} label="Billing">
          <BillingTypeDropdown
            value={billingType}
            onChange={onBillingTypeChange}
            taskId={task.id}
          />
        </PropertyRow>

        {/* Assignees */}
        <PropertyRow icon={UserPlus} label="Assignees" alignTop>
          {canEdit ? (
            <AssigneeSearch
              teamMembers={teamMembers}
              selectedIds={draftAssigneeIds}
              onChange={setDraftAssigneeIds}
            />
          ) : effectiveDetail.assignees?.length ? (
            <ul className="space-y-1">
              {effectiveDetail.assignees.map((a) => (
                <li key={a.userId} className="text-sm text-foreground">
                  {assigneeDisplayName(a)}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-sm text-muted-foreground">None assigned</span>
          )}
        </PropertyRow>

        {/* Tags */}
        <PropertyRow icon={BookmarkPlus} label="Tags" alignTop>
          <div className="flex flex-col gap-1.5">
            <TagDropdownSelector
              module="TASK"
              assignedTagIds={(effectiveDetail as any).tags?.map((t: any) => t.tagId) ?? []}
              onAssign={(tagId) => {
                apiPost("/api/tags/assign", {
                  module: "TASK",
                  recordId: task.id,
                  tagId,
                }).then(() => {
                  void qc.invalidateQueries({ queryKey: ["tasks"] });
                  void qc.invalidateQueries({ queryKey: ["tasks", "detail", task.id] });
                  void qc.invalidateQueries({ queryKey: qk.tasks() });
                  void qc.invalidateQueries({ queryKey: ["dashboard"] });
                });
              }}
              onUnassign={(tagId) => {
                apiPost("/api/tags/unassign", {
                  module: "TASK",
                  recordId: task.id,
                  tagId,
                }).then(() => {
                  void qc.invalidateQueries({ queryKey: ["tasks"] });
                  void qc.invalidateQueries({ queryKey: ["tasks", "detail", task.id] });
                  void qc.invalidateQueries({ queryKey: qk.tasks() });
                  void qc.invalidateQueries({ queryKey: ["dashboard"] });
                });
              }}
            />
          </div>
        </PropertyRow>

        {/* Track time */}
        <PropertyRow icon={Play} label="Track time" wide>
          <TimerControls
            trackingActive={props.trackingActive}
            trackingPaused={props.trackingPaused}
            isStartingTimer={props.isStartingTimer}
            isPausingTimer={props.isPausingTimer}
            isResumingTimer={props.isResumingTimer}
            liveElapsedSeconds={props.liveElapsedSeconds}
            timerTick={props.timerTick}
            startTracking={props.startTracking}
            pauseTracking={props.pauseTracking}
            resumeTracking={props.resumeTracking}
            openFinalize={props.openFinalize}
            finalizeBillingPending={props.finalizeBillingPending}
          />
        </PropertyRow>
      </div>

      {/* Show billing item selector inline when VALUE_ITEM is selected */}
      {billingType === "VALUE_ITEM" && (
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-red-500">
            Select billing item *
          </p>
          <BillingItemSelector taskId={task.id} />
        </div>
      )}

      {/* ─── Description ─── */}
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Description
        </p>
        {canEdit ? (
          <textarea
            className="w-full min-h-[100px] resize-y rounded-xl border border-border/50 bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground transition focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/10 dark:border-white/10 dark:bg-neutral-900/50 dark:placeholder:text-neutral-500"
            placeholder="Add a description for this task…"
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
            style={{ wordBreak: "break-word", overflowWrap: "break-word" }}
          />
        ) : draftDescription?.trim() ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 dark:border-white/10">
            <p className="whitespace-pre-wrap wrap-break-words text-sm text-foreground">
              {/* {effectiveDetail.description.trim()}*/}
              {draftDescription.trim()}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-sm text-muted-foreground dark:border-white/10">
            No description yet.
          </div>
        )}
      </div>

      {/* ─── Checklist ─── */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          <CheckSquare className="size-3.5 text-[#6366F1]" />
          Checklist
          {detail?.checklistItems?.length ? (
            <span className="font-normal text-muted-foreground">
              · {detail.checklistItems.filter((i) => i.isCompleted).length}/{detail.checklistItems.length}
            </span>
          ) : null}
        </div>

        <div className="mb-2 flex gap-2">
          <Input
            placeholder="Create checklist item…"
            className="h-9 flex-1 rounded-lg border-border/50 bg-background text-sm dark:border-white/10 dark:bg-neutral-900/50"
            value={props.checklistDraft}
            onChange={(e) => props.onChecklistDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                props.onAddChecklist();
              }
            }}
            disabled={props.isAddingChecklist}
          />
          <Button
            type="button"
            size="sm"
            className="h-9 shrink-0 rounded-lg bg-[#6366F1] px-3 font-semibold text-white hover:bg-[#5558E3]"
            onClick={props.onAddChecklist}
            disabled={props.isAddingChecklist || !props.checklistDraft.trim()}
          >
            {props.isAddingChecklist ? <Loader2 className="size-4 animate-spin" /> : "Add"}
          </Button>
        </div>

        <ul className="space-y-1.5">
          <AnimatePresence initial={false}>
            {(detail?.checklistItems ?? []).map((item) => {
              const isDeleting = props.deletingChecklistId === item.id;
              const isToggling = props.togglingChecklistId === item.id;
              const isEditing = props.editingChecklistId === item.id;
              const isItemBusy = isDeleting || (isToggling && props.isUpdatingChecklist) || (isEditing && props.isUpdatingChecklist);

              return (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className={cn(
                    "flex items-center gap-2 rounded-lg border border-border/50 bg-background/80 px-2.5 py-1.5 dark:border-white/10",
                    isItemBusy && "opacity-60",
                  )}>
                    {isToggling ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-[#6366F1]" />
                    ) : (
                      <input
                        type="checkbox"
                        checked={item.isCompleted}
                        onChange={() => props.onToggleChecklist(item.id, item.isCompleted)}
                        className="size-4 shrink-0 accent-[#6366F1]"
                        disabled={isItemBusy || props.isAddingChecklist}
                      />
                    )}
                    {isEditing ? (
                      <>
                        <Input
                          value={props.editingChecklistText}
                          onChange={(e) => props.onEditingChecklistText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") { e.preventDefault(); props.onSaveEditChecklist(item.id); }
                            else if (e.key === "Escape") { e.preventDefault(); props.onCancelEditChecklist(); }
                          }}
                          className="h-7 min-w-0 flex-1 text-sm"
                          autoFocus
                          disabled={props.isUpdatingChecklist}
                        />
                        <button
                          type="button"
                          onClick={() => props.onSaveEditChecklist(item.id)}
                          className="shrink-0 rounded-md p-1 text-emerald-600 transition hover:bg-emerald-50 dark:hover:bg-emerald-950 disabled:opacity-50"
                          aria-label="Save"
                          disabled={props.isUpdatingChecklist || !props.editingChecklistText.trim()}
                        >
                          {props.isUpdatingChecklist ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={props.onCancelEditChecklist}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted disabled:opacity-50"
                          aria-label="Cancel"
                          disabled={props.isUpdatingChecklist}
                        >
                          <X className="size-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className={cn(
                          "min-w-0 flex-1 text-sm",
                          item.isCompleted && "text-muted-foreground line-through",
                        )}>
                          {item.text}
                        </span>
                        <button
                          type="button"
                          onClick={() => props.onStartEditChecklist(item.id, item.text)}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-[#6366F1] disabled:opacity-50"
                          aria-label="Edit checklist item"
                          disabled={isItemBusy || props.isAddingChecklist}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onRemoveChecklist(item.id)}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-destructive disabled:opacity-50"
                          aria-label="Remove checklist item"
                          disabled={isItemBusy || props.isAddingChecklist}
                        >
                          {isDeleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                        </button>
                      </>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </div>

      {/* ─── Subtasks (unchanged section component) ─── */}
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Subtasks
        </p>
        <SubtasksSection
          taskId={task.id}
          subtasks={detail?.subtasks ?? []}
          teamMembers={teamMembers}
          onRefetch={() => { /* parent owns refetch */ }}
        />
      </div>

      {/* ─── Totals (Hours / Value metric cards) ─── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border/50 bg-muted/30 p-3 dark:border-white/10 dark:bg-white/5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Hours</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{props.displayHours.toFixed(2)}</p>
        </div>
        <div className="rounded-xl border border-border/50 bg-muted/30 p-3 dark:border-white/10 dark:bg-white/5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Value</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">$0.00</p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Single property row in the Details tab property list
// ─────────────────────────────────────────────────────────────────────────────

function PropertyRow({
  icon: Icon,
  label,
  children,
  alignTop,
  wide,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
  alignTop?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={cn(
      "grid grid-cols-[140px_1fr] gap-3",
      alignTop ? "items-start" : "items-center",
      wide && "md:col-span-2",
    )}>
      <div className={cn("flex items-center gap-2 text-sm text-muted-foreground", alignTop && "pt-1.5")}>
        <Icon className="size-3.5" />
        {label}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Timer controls — start / pause / resume / finalize
// ─────────────────────────────────────────────────────────────────────────────

function TimerControls(props: {
  trackingActive: boolean;
  trackingPaused: boolean;
  isStartingTimer: boolean;
  isPausingTimer: boolean;
  isResumingTimer: boolean;
  liveElapsedSeconds: number;
  timerTick: number;
  startTracking: () => void;
  pauseTracking: () => void;
  resumeTracking: () => void;
  openFinalize: () => void;
  finalizeBillingPending: boolean;
}) {
  if (props.trackingActive && !props.trackingPaused && !props.isPausingTimer) {
    return (
      <motion.div layout className="flex flex-wrap items-center gap-2" initial={false} animate={{ opacity: 1 }}>
        <motion.span
          className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-600 dark:text-orange-300"
          animate={{
            boxShadow: ["0 0 0 0 rgba(249,115,22,0.45)", "0 0 0 10px rgba(249,115,22,0)", "0 0 0 0 rgba(249,115,22,0.45)"],
          }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        >
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-500 opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-orange-500" />
          </span>
          Tracking
        </motion.span>
        <motion.span
          key={props.timerTick}
          className="min-w-[4.5rem] tabular-nums text-base font-semibold tracking-tight text-foreground dark:text-white"
          initial={{ scale: 1.02, opacity: 0.85 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 28 }}
        >
          {formatElapsed(props.liveElapsedSeconds)}
        </motion.span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-lg border-orange-500/40 text-xs font-semibold text-orange-600 hover:bg-orange-500/10 dark:text-orange-400"
          disabled={props.isPausingTimer}
          onClick={props.pauseTracking}
        >
          {props.isPausingTimer ? (
            <><Loader2 className="size-3.5 animate-spin" />Pausing...</>
          ) : (
            <><Pause className="size-3.5" />Pause</>
          )}
        </Button>
      </motion.div>
    );
  }

  if (props.isPausingTimer) {
    return (
      <Button type="button" variant="outline" size="sm" disabled className="h-8 gap-1.5 rounded-lg border-orange-500/40 text-xs font-semibold text-orange-600">
        <Loader2 className="size-3.5 animate-spin" />
        Pausing...
      </Button>
    );
  }

  if (props.trackingPaused) {
    return (
      <motion.div layout className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <Pause className="size-3" />
          Paused
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-lg border-[#6366F1]/40 text-xs font-semibold text-[#6366F1] hover:bg-[#6366F1]/10"
          disabled={props.isResumingTimer}
          onClick={props.resumeTracking}
        >
          {props.isResumingTimer ? (
            <><Loader2 className="size-3.5 animate-spin" />Resuming...</>
          ) : (
            <><Play className="size-3.5" />Resume</>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-lg border-emerald-500/40 text-xs font-semibold text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
          onClick={props.openFinalize}
          disabled={props.finalizeBillingPending}
        >
          {props.finalizeBillingPending ? (
            <><Loader2 className="size-3.5 animate-spin" />Finalizing...</>
          ) : (
            <><CheckSquare className="size-3.5" />Finalize</>
          )}
        </Button>
      </motion.div>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8 gap-1.5 rounded-lg border-[#6366F1]/40 text-xs font-semibold text-[#6366F1] hover:bg-[#6366F1]/10"
      disabled={props.isStartingTimer}
      onClick={props.startTracking}
    >
      {props.isStartingTimer ? (
        <><Loader2 className="size-3.5 animate-spin" />Starting...</>
      ) : (
        <><Play className="size-3.5" />Start tracking</>
      )}
    </Button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVITY PANEL — comments + audit events, always-visible right rail
// ─────────────────────────────────────────────────────────────────────────────

type ActivityItem =
  | { kind: "comment"; id: string; createdAt: string; author: string; authorId: string; body: string }
  | { kind: "event"; id: string; createdAt: string; text: string };

function ActivityPanel({
  task,
  detail,
  isLoading,
  currentUserId,
  currentRole,
  isPosting,
  postError,
  isUpdating,
  updateError,
  isDeleting,
  deleteError,
  onPost,
  onUpdate,
  onDelete,
}: {
  task: PortalTask;
  detail: TaskDetailApi | undefined;
  isLoading: boolean;
  currentUserId?: string;
  currentRole?: string;
  isPosting: boolean;
  postError: string | null;
  isUpdating: boolean;
  updateError: string | null;
  isDeleting: boolean;
  deleteError: string | null;
  onPost: (body: string) => void | Promise<void>;
  onUpdate: (commentId: string, body: string) => void | Promise<void>;
  onDelete: (commentId: string) => void | Promise<void>;
}) {
  const [draft, setDraft] = React.useState("");
  const [showSuccess, setShowSuccess] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingDraft, setEditingDraft] = React.useState("");
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const submit = () => {
    void (async () => {
      const t = draft.trim();
      if (!t || isPosting) return;
      try {
        await Promise.resolve(onPost(t));
        setDraft("");
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 2500);
      } catch { /* surfaced via postError */ }
    })();
  };

  // Build a merged, time-sorted activity feed.
  // TODO: replace synthesised events with a real audit log endpoint.
  const items: ActivityItem[] = React.useMemo(() => {
    const list: ActivityItem[] = [];

    for (const c of detail?.comments ?? []) {
      list.push({
        kind: "comment",
        id: c.id,
        createdAt: c.createdAt,
        author: commentAuthorLabel(c.user),
        authorId: c.user?.id ?? "",
        body: c.content,
      });
    }

    if (detail?.createdAt) {
      list.push({
        kind: "event",
        id: `created-${task.id}`,
        createdAt: detail.createdAt,
        text: "Task created",
      });
    }

    list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    return list;
  }, [detail, task.id]);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [items.length]);

  React.useEffect(() => {
    if (!editingId) return;
    const stillExists = items.some((i) => i.kind === "comment" && i.id === editingId);
    if (!stillExists) {
      setEditingId(null);
      setEditingDraft("");
    }
  }, [items, editingId]);

  const canManage = React.useCallback(
    (item: Extract<ActivityItem, { kind: "comment" }>) => {
      if (!currentUserId) return false;
      if (currentRole === "USER" || currentRole === "ADMIN") return true;
      return item.authorId === currentUserId;
    },
    [currentRole, currentUserId],
  );

  const actionError = updateError || deleteError;

  return (
    <aside className="hidden w-[290px] shrink-0 flex-col bg-muted/30 dark:bg-neutral-900/60 md:flex">
      <div className="flex items-center justify-between px-5 pb-3 pt-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <MessageSquare className="size-4 text-[#6366F1]" />
          Activity
          {items.filter((i) => i.kind === "comment").length > 0 && (
            <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[11px] font-semibold text-[#6366F1]">
              {items.filter((i) => i.kind === "comment").length}
            </span>
          )}
        </p>
        <button
          type="button"
          aria-label="Filter activity"
          className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <Filter className="size-4" />
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pb-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 py-12 text-center dark:border-white/10">
            <MessageSquare className="size-10 text-muted-foreground/30" />
            <p className="mt-3 text-sm font-medium text-muted-foreground">No activity yet</p>
            <p className="mt-1 text-xs text-muted-foreground/60">Comments and changes appear here</p>
          </div>
        ) : (
          <ul className="space-y-4">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {item.kind === "comment" ? (
                    <CommentItem
                      item={item}
                      canManage={canManage(item)}
                      isEditing={editingId === item.id}
                      editingDraft={editingId === item.id ? editingDraft : item.body}
                      editingDisabled={isUpdating || isDeleting}
                      onStartEdit={() => {
                        setEditingId(item.id);
                        setEditingDraft(item.body);
                      }}
                      onCancelEdit={() => {
                        setEditingId(null);
                        setEditingDraft("");
                      }}
                      onChangeEdit={setEditingDraft}
                      onSaveEdit={async () => {
                        const next = editingDraft.trim();
                        if (!next || isUpdating) return;
                        await Promise.resolve(onUpdate(item.id, next));
                        setEditingId(null);
                        setEditingDraft("");
                      }}
                      onRequestDelete={() => setDeleteId(item.id)}
                    />
                  ) : (
                    <EventItem item={item} />
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <div className="border-t border-border/60 bg-background p-3 dark:border-white/10 dark:bg-neutral-950">
        {actionError && (
          <p className="mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
            {actionError}
          </p>
        )}
        {postError && (
          <p className="mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
            {postError}
          </p>
        )}
        {showSuccess && (
          <p className="mb-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            ✓ Comment added
          </p>
        )}
        <textarea
          className="w-full resize-none rounded-lg border border-border/50 bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground transition focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/10 dark:border-white/10 dark:bg-neutral-900/60 dark:placeholder:text-neutral-500"
          placeholder="Write a comment…"
          rows={2}
          value={draft}
          disabled={isPosting}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="mt-2 flex items-center justify-between">
          <p className="text-[10px] text-muted-foreground">Enter to send · Shift+Enter new line</p>
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 rounded-lg bg-[#6366F1] px-3 text-xs font-semibold text-white hover:bg-[#5558E3] disabled:opacity-50"
            disabled={isPosting || !draft.trim()}
            onClick={submit}
          >
            {isPosting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <>
                <Send className="size-3.5" />
                Send
              </>
            )}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete comment?"
        description="This will permanently remove the comment."
        confirmLabel="Delete"
        variant="danger"
        loading={isDeleting}
        onConfirm={async () => {
          if (!deleteId) return;
          await Promise.resolve(onDelete(deleteId));
          if (editingId === deleteId) {
            setEditingId(null);
            setEditingDraft("");
          }
          setDeleteId(null);
        }}
      />
    </aside>
  );
}

function CommentItem({
  item,
  canManage,
  isEditing,
  editingDraft,
  editingDisabled,
  onStartEdit,
  onCancelEdit,
  onChangeEdit,
  onSaveEdit,
  onRequestDelete,
}: {
  item: Extract<ActivityItem, { kind: "comment" }>;
  canManage: boolean;
  isEditing: boolean;
  editingDraft: string;
  editingDisabled: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onChangeEdit: (v: string) => void;
  onSaveEdit: () => void | Promise<void>;
  onRequestDelete: () => void;
}) {
  const initials = getInitialsFromName(item.author);
  const time = new Date(item.createdAt);
  return (
    <div className="group flex items-start gap-2.5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/15 text-[10px] font-bold text-[#6366F1]">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs">
            <span className="font-semibold text-foreground">{item.author}</span>
            <span className="text-muted-foreground"> · {time.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          </p>
          {canManage && !isEditing && (
            <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                aria-label="Edit comment"
                disabled={editingDisabled}
                onClick={onStartEdit}
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                type="button"
                className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                aria-label="Delete comment"
                disabled={editingDisabled}
                onClick={onRequestDelete}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          )}
        </div>

        {isEditing ? (
          <div className="mt-2">
            <textarea
              className="w-full resize-none rounded-lg border border-border/50 bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground transition focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/10 dark:border-white/10 dark:bg-neutral-900/60 dark:placeholder:text-neutral-500"
              rows={3}
              value={editingDraft}
              disabled={editingDisabled}
              onChange={(e) => onChangeEdit(e.target.value)}
            />
            <div className="mt-2 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg" disabled={editingDisabled} onClick={onCancelEdit}>
                Cancel
              </Button>
              <Button type="button" size="sm" className="h-8 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3] disabled:opacity-50" disabled={editingDisabled || !editingDraft.trim()} onClick={() => void onSaveEdit()}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
            {item.body}
          </p>
        )}
      </div>
    </div>
  );
}

function EventItem({ item }: { item: Extract<ActivityItem, { kind: "event" }> }) {
  const time = new Date(item.createdAt);
  return (
    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
      <Sparkles className="size-3" />
      <span>{item.text}</span>
      <span>·</span>
      <span>{time.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ASSIGNEE SEARCH (preserved from original, slightly trimmed)
// ─────────────────────────────────────────────────────────────────────────────

function AssigneeSearch({
  teamMembers,
  selectedIds,
  onChange,
}: {
  teamMembers: TeamMemberRow[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  const eligible = teamMembers.filter(canReceiveTaskAssignment);
  const filtered = query.trim()
    ? eligible.filter((m) =>
      (m.fullName?.trim() || m.email || "").toLowerCase().includes(query.toLowerCase()),
    )
    : eligible;

  const toggle = (id: string) =>
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const getLabel = (m: TeamMemberRow) => {
    const fullName = m.fullName?.trim();
    if (fullName) return fullName;
    const firstName = m.firstName?.trim();
    const lastName = m.lastName?.trim();
    if (firstName || lastName) {
      return [firstName, lastName].filter(Boolean).join(" ");
    }
    if (m.email) {
      const emailName = m.email.split("@")[0];
      return emailName.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return "User";
  };
  const getInitials = (m: TeamMemberRow) => getInitialsFromName(getLabel(m));

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm transition-colors",
          open
            ? "border-[#6366F1]/50 bg-background ring-2 ring-[#6366F1]/20"
            : "border-border/60 bg-background hover:border-[#6366F1]/30 dark:border-white/10",
        )}
      >
        {selectedIds.length === 0 ? (
          <>
            <UserPlus className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 text-muted-foreground">Add assignee</span>
          </>
        ) : (
          <>
            <div className="flex -space-x-1.5">
              {selectedIds.slice(0, 3).map((id) => {
                const m = eligible.find((x) => x.id === id);
                if (!m) return null;
                return (
                  <div key={id} className="flex size-6 items-center justify-center rounded-full bg-[#6366F1] text-[9px] font-bold text-white ring-2 ring-background">
                    {getInitials(m)}
                  </div>
                );
              })}
            </div>
            <span className="flex-1 font-medium text-foreground">
              {selectedIds.length} {selectedIds.length === 1 ? "assignee" : "assignees"}
            </span>
          </>
        )}
        <svg className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 overflow-hidden rounded-xl border border-border/60 bg-background shadow-xl dark:border-white/10">
          <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2.5 dark:border-white/10">
            <svg className="size-4 shrink-0 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              autoFocus
              type="text"
              placeholder="Search assignees…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div className="max-h-[220px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted-foreground">No members found.</p>
            ) : (
              filtered.map((m) => {
                const checked = selectedIds.includes(m.id);
                const label = getLabel(m);
                const initials = getInitials(m);
                const memberRole = m.role ?? "Personnel";
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggle(m.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60",
                      checked && "bg-[#6366F1]/5",
                    )}
                  >
                    <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white", checked ? "bg-[#6366F1]" : "bg-zinc-300 dark:bg-zinc-600")}>
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate text-sm font-semibold", checked && "text-[#6366F1]")}>{label}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{memberRole}</p>
                    </div>
                    {checked && (
                      <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/15">
                        <svg className="size-3.5 text-[#6366F1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="border-t border-border/40 dark:border-white/10">
              <button
                type="button"
                onClick={() => { onChange([]); setOpen(false); }}
                className="flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-destructive"
              >
                <UserPlus className="size-3.5" />
                Clear selection
              </button>
            </div>
          )}
        </div>
      )} */}

      {open && (
        /* 1. min-w-max ko hata kar fixed width (w-72 ya w-80) use karein */
        /* 2. shadow-2xl add karein taake dropdown depth nazar aaye */
        <div className="absolute left-[-80] top-[calc(100%+6px)] z-50 w-64 overflow-hidden rounded-xl border border-border/50 bg-background shadow-2xl ring-1 ring-black/5 dark:border-white/10">

          {/* Search Input Section */}
          <div className="flex items-center gap-2 border-b border-border/40 bg-muted/20 px-3 py-2 dark:border-white/10">
            <svg className="size-3.5 shrink-0 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              autoFocus
              type="text"
              placeholder="Search assignees…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
            />
          </div>

          {/* List Section */}
          <div className="max-h-[240px] overflow-y-auto p-1"> {/* Added small padding for better button spacing */}
            {filtered.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-muted-foreground">No members found.</p>
            ) : (
              filtered.map((m) => {
                const checked = selectedIds.includes(m.id);
                const label = getLabel(m);
                const initials = getInitials(m);
                const memberRole = m.role ?? "Personnel";
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggle(m.id)}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-all hover:bg-muted",
                      checked && "bg-primary/5"
                    )}
                  >
                    <div className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white transition-transform group-active:scale-95",
                      checked ? "bg-primary shadow-sm" : "bg-zinc-400 dark:bg-zinc-600"
                    )}>
                      {initials}
                    </div>

                    <div className="min-w-0 flex-1">
                      {/* line-clamp-1 use karein taake agar naam bohat lamba ho to layout na tootay */}
                      <p className={cn("line-clamp-1 text-sm font-medium leading-none", checked ? "text-primary" : "text-foreground")}>
                        {label}
                      </p>
                      <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">
                        {memberRole}
                      </p>
                    </div>

                    {checked && (
                      <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10">
                        <svg className="size-3 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Section */}
          {selectedIds.length > 0 && (
            <div className="bg-muted/10 border-t border-border/40 p-1 dark:border-white/10">
              <button
                type="button"
                onClick={() => { onChange([]); setOpen(false); }}
                className="flex w-full items-center justify-center gap-2 rounded-md py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:bg-destructive/5 hover:text-destructive transition-colors"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}

      {!open && selectedIds.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {selectedIds.map((id) => {
            const m = eligible.find((x) => x.id === id);
            if (!m) return null;
            const label = getLabel(m);
            const initials = getInitials(m);
            return (
              <div
                key={id}
                className="flex items-center gap-2 rounded-full border border-border/60 bg-background py-1 pl-1 pr-2 dark:border-white/10"
              >
                <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#6366F1] text-[9px] font-bold text-white">
                  {initials}
                </div>
                <span className="text-xs font-medium text-foreground">{label}</span>
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  className="shrink-0 rounded-full p-0.5 text-muted-foreground transition hover:bg-muted hover:text-destructive"
                  aria-label={`Remove ${label}`}
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BILLING TYPE DROPDOWN — compact inline variant
// ─────────────────────────────────────────────────────────────────────────────

function BillingTypeDropdown({
  value,
  onChange,
  taskId,
}: {
  value: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING";
  onChange: (v: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING") => void;
  taskId: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const changeBillingModeMut = useChangeBillingModeMutation();

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const OPTIONS = [
    { value: "TIME_BASED" as const, label: "Time based", icon: "⏱", apiValue: "time" },
    { value: "VALUE_ITEM" as const, label: "Value / item", icon: "$", apiValue: "value" },
    { value: "NO_BILLING" as const, label: "No billing", icon: "✕", apiValue: "no_billing" },
  ];

  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];

  const handleChange = async (opt: typeof OPTIONS[number]) => {
    try {
      await changeBillingModeMut.mutateAsync({
        taskId,
        billingMode: opt.apiValue as "time" | "value" | "no_billing",
      });
      onChange(opt.value);
      setOpen(false);
    } catch { /* surfaced via mutation state */ }
  };

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={changeBillingModeMut.isPending}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-sm transition",
          open
            ? "border-[#6366F1]/50 bg-background"
            : "border-transparent bg-transparent hover:border-border/60 dark:hover:border-white/10",
          changeBillingModeMut.isPending && "cursor-not-allowed opacity-60",
        )}
      >
        <span className="text-[#6366F1]">{current.icon}</span>
        <span className="font-medium text-foreground">{current.label}</span>
        <svg className={cn("size-3.5 text-muted-foreground transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 min-w-[160px] overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => void handleChange(opt)}
              disabled={changeBillingModeMut.isPending}
              className={cn(
                "flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                value === opt.value && "bg-[#6366F1]/5",
                changeBillingModeMut.isPending && "cursor-not-allowed opacity-60",
              )}
            >
              <span className={cn("text-base", value === opt.value ? "text-[#6366F1]" : "text-muted-foreground")}>
                {opt.icon}
              </span>
              <span className={cn("font-medium", value === opt.value && "font-semibold text-[#6366F1]")}>
                {opt.label}
              </span>
              {value === opt.value && (
                <svg className="ml-auto size-4 text-[#6366F1]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ATTACHMENTS TAB (preserved, lightly restyled)
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// File Center Picker Modal
// ─────────────────────────────────────────────────────────────────────────────

function FileCenterPickerModal({
  taskId,
  onClose,
  onAdded,
  showToast,
}: {
  taskId: string;
  onClose: () => void;
  onAdded: () => void;
  showToast: (text: string, type: "success" | "error") => void;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [adding, setAdding] = React.useState(false);
  const [addError, setAddError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const filesQuery = usePersonalFilesQuery(debouncedSearch);
  const files: UserPersonalFileWithFolder[] = filesQuery.data ?? [];

  const toggleFile = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAdd = async () => {
    if (selected.size === 0) return;
    setAdding(true);
    setAddError(null);
    try {
      const picks = files.filter((f) => selected.has(f.id));
      await Promise.all(
        picks.map((f) =>
          apiPost<ApiSuccessEnvelope<TaskDetailAttachment>, {
            fileUrl: string;
            fileName: string;
            mimeType?: string;
            sizeBytes?: number;
          }>(`/api/tasks/${taskId}/attachments`, {
            fileUrl: f.fileUrl,
            fileName: f.fileName,
            mimeType: f.mimeType ?? undefined,
            sizeBytes: f.sizeBytes ?? undefined,
          }),
        ),
      );
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      onAdded();
      showToast('File attached successfully!', "success");
      onClose();
    } catch (err) {
      setAddError(apiErrorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
      <motion.div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        className="relative z-10 flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border/60 bg-white shadow-2xl shadow-black/20 dark:border-white/10 dark:bg-neutral-950"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ type: "spring", damping: 26, stiffness: 320 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/60 bg-gradient-to-b from-[#F7F6FE] to-white px-5 py-4 dark:border-white/10 dark:from-[#1C1A2E] dark:to-neutral-950/95">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#6366F1]/10">
              <Cloud className="size-4 text-[#6366F1]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground dark:text-white">File Center</h3>
              <p className="text-[11px] text-muted-foreground">Select files to attach to this task</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-border/60 px-5 py-3 dark:border-white/10">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search files…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-full rounded-lg border border-border/60 bg-background pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30 dark:border-white/10 dark:bg-neutral-900"
            />
          </div>
        </div>

        {/* File list */}
        <div className="min-h-[240px] max-h-[380px] overflow-y-auto px-3 py-2">
          {filesQuery.isLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : filesQuery.isError ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <p>Failed to load files.</p>
            </div>
          ) : files.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2">
              <FolderOpen className="size-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {debouncedSearch ? "No files match your search" : "Your File Center is empty"}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {files.map((file) => {
                const isSelected = selected.has(file.id);
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => toggleFile(file.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      isSelected
                        ? "bg-[#6366F1]/10 dark:bg-[#6366F1]/15"
                        : "hover:bg-muted/60 dark:hover:bg-white/5",
                    )}
                  >
                    <div className="shrink-0">
                      {isSelected ? (
                        <CheckCircle2 className="size-4 text-[#6366F1]" />
                      ) : (
                        <Circle className="size-4 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground dark:text-white">
                        {file.fileName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {file.folder.name}
                        {file.sizeBytes ? ` · ${formatBytes(file.sizeBytes)}` : ""}
                        {file.mimeType ? ` · ${file.mimeType}` : ""}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Error */}
        {addError && (
          <div className="mx-5 mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {addError}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border/60 px-5 py-3 dark:border-white/10">
          <p className="text-xs text-muted-foreground">
            {selected.size > 0 ? `${selected.size} file${selected.size > 1 ? "s" : ""} selected` : "No files selected"}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={onClose} disabled={adding}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="gap-1.5 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={selected.size === 0 || adding}
              onClick={() => void handleAdd()}
            >
              {adding ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Adding…
                </>
              ) : (
                <>
                  <Paperclip className="size-3.5" />
                  Add Selected Files
                </>
              )}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function AttachmentsTab({
  taskId,
  taskTitle,
  attachments,
}: {
  taskId: string;
  taskTitle: string;
  attachments: TaskDetailAttachment[];
}) {
  const qc = useQueryClient();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [showUploadModal, setShowUploadModal] = React.useState(false);
  const [showFileCenterModal, setShowFileCenterModal] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [toast, setToast] = React.useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast(null);
    }, 4000); // 4 seconds baad toast khud hi gayab ho jayega
  };

  const uploadMut = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      const raw = await apiPostForm<ApiSuccessEnvelope<TaskDetailAttachment>>(
        `/api/tasks/${taskId}/attachments/upload`,
        form,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      setShowUploadModal(false);
      showToast("File uploaded successfully!", "success");
    },
    onError: (error) => {
      showToast(apiErrorMessage(error) || "Failed to upload file", "error");
    }
  });



  const onPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try { await uploadMut.mutateAsync(file); } catch { /* surfaced */ }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try { await uploadMut.mutateAsync(file); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <input ref={fileInputRef} type="file" className="hidden" onChange={(event) => void onPick(event)} />

      <AnimatePresence>
        {showFileCenterModal && (
          <FileCenterPickerModal
            taskId={taskId}
            onClose={() => setShowFileCenterModal(false)}
            onAdded={() => setShowFileCenterModal(false)}
            showToast={showToast}

          />
        )}
      </AnimatePresence>

      {showUploadModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowUploadModal(false)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border/60 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Upload file</h3>
              <button type="button" onClick={() => setShowUploadModal(false)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
                <X className="size-4" />
              </button>
            </div>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => void handleDrop(e)}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
                dragOver ? "border-[#6366F1] bg-[#6366F1]/5" : "border-border/60 dark:border-white/10",
              )}
            >
              <Paperclip className="mb-3 size-10 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">Drag & drop a file here</p>
              <p className="mt-1 text-xs text-muted-foreground">or click the button below to browse</p>
            </div>
            {uploadMut.isError && (
              <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {apiErrorMessage(uploadMut.error)}
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                className="flex-1 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={uploadMut.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadMut.isPending ? "Uploading…" : "Browse files"}
              </Button>
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => setShowUploadModal(false)} disabled={uploadMut.isPending}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground dark:text-white">
          <span className="size-2 rounded-full bg-emerald-500" />
          {/* {taskTitle} */}
          File Secure Folder
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            className="gap-1.5 rounded-lg bg-[#6366F1] text-white"
            onClick={() => setShowFileCenterModal(true)}
          >
            <Cloud className="size-4" />
            File center
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-lg"
            disabled={uploadMut.isPending}
            onClick={() => setShowUploadModal(true)}
          >
            {uploadMut.isPending ? "Uploading…" : "Upload file"}
          </Button>
        </div>
      </div>

      {uploadMut.isError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {apiErrorMessage(uploadMut.error)}
        </p>
      ) : null}

      {attachments.length === 0 ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border/60 dark:border-white/10">
          <Paperclip className="size-12 text-muted-foreground/35" />
          <p className="mt-3 text-sm font-medium text-muted-foreground">No attachments</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="rounded-xl border border-border/60 bg-background/70 p-4 dark:border-white/10"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{attachment.fileName}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {formatBytes(attachment.sizeBytes ?? 0)}
                    {attachment.mimeType ? ` · ${attachment.mimeType}` : ""}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(attachment.createdAt).toLocaleString()}
                  </p>
                </div>
                <Paperclip className="size-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-3 flex items-center gap-1.5">
                <a
                  href={attachment.fileUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  title="Open"
                  onClick={(e) => {
                    e.preventDefault();
                    window.open(attachment.fileUrl, "_blank", "noopener,noreferrer");
                  }}
                  className="flex size-8 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition hover:border-[#6366F1]/40 hover:bg-[#6366F1]/10 hover:text-[#6366F1] dark:border-white/10"
                >
                  <Eye className="size-4" />
                </a>
                <a
                  href={`${attachment.fileUrl}${attachment.fileUrl.includes("?") ? "&" : "?"}download=1`}
                  title="Download"
                  className="flex size-8 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-600 dark:border-white/10"
                >
                  <Download className="size-4" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}


      {toast && (
        <div className="fixed bottom-8 right-8 z-[300] animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div
            className={cn(
              "flex items-center gap-3 rounded-2xl border px-6 py-3.5 text-sm font-semibold shadow-2xl backdrop-blur-md transition-all",
              toast.type === "success"
                ? "bg-emerald-600/95 text-white border-emerald-500 shadow-emerald-500/20"
                : "bg-destructive/95 text-white border-destructive/50 shadow-destructive/20"
            )}
          >
            {toast.type === "success" ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">✓</span>
            ) : (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">✕</span>
            )}

            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TIME ENTRIES TAB (Billing) — preserved
// ─────────────────────────────────────────────────────────────────────────────

function TimeEntriesTab({
  entries,
  billingType,
  taskId,
}: {
  entries: TimeEntryRow[];
  billingType?: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING";
  taskId: string;
}) {
  const billingLabel =
    billingType === "VALUE_ITEM" ? "Value Based" :
      billingType === "NO_BILLING" ? "No Billing" : "Time Based";
  const totalSec = entries.reduce((sum, e) => sum + e.durationSec, 0);
  const totalHours = totalSec / 3600;

  const { data: taskBillingItems = [] } = useTaskBillingItems(taskId, billingType === "VALUE_ITEM");
  const valueTotalAmount = taskBillingItems.reduce((sum, item) => sum + Number(item.total), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-foreground dark:text-white">Billing summary</h3>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-[#6366F1]">
            {billingType === "VALUE_ITEM" ? "$" : billingType === "NO_BILLING" ? "✕" : "⏱"}
          </span>
          Billing mode: <span className="font-semibold text-foreground">{billingLabel}</span>
        </span>
      </div>

      {billingType !== "NO_BILLING" && (
        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <span className="text-[#6366F1]">⏱</span> Time entries
          </h4>
          <div className="overflow-hidden rounded-xl border border-border/60 dark:border-white/10">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40 text-[10px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Start</th>
                  <th className="px-3 py-2">End</th>
                  <th className="px-3 py-2">Duration</th>
                  <th className="px-3 py-2">Billable</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-sm text-muted-foreground">
                      No time entries yet — start tracking to log time.
                    </td>
                  </tr>
                ) : (
                  entries.map((row) => (
                    <tr key={row.id} className="border-b border-border/40 transition-colors hover:bg-muted/30 dark:border-white/5">
                      <td className="px-3 py-2 font-medium">{row.user}</td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.start}</td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.end}</td>
                      <td className="px-3 py-2"><span className="tabular-nums">{formatDurationShort(row.durationSec)}</span></td>
                      <td className="px-3 py-2">{row.billable}</td>
                      <td className="px-3 py-2">{row.amount}</td>
                      <td className="px-3 py-2">
                        <span className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                          row.status === "Paused"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                        )}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div>
        <h4 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <span className="text-emerald-600">$</span> Billing amount
        </h4>

        {billingType === "NO_BILLING" ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-6 text-center dark:border-white/10">
            <p className="text-sm text-muted-foreground">No billing configured for this task.</p>
          </div>
        ) : billingType === "VALUE_ITEM" ? (
          <>
            {taskBillingItems.length > 0 && (
              <div className="mb-3 space-y-2">
                {taskBillingItems.map((item) => (
                  <div key={item.id} className="rounded-xl border border-border/60 bg-background p-3 dark:border-white/10">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          {item.billingItem?.name || "Billing item"}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                        )}
                        <div className="mt-2 flex items-center gap-4 text-xs">
                          <span className="text-muted-foreground">Qty: <span className="font-semibold text-foreground">{item.quantity}</span></span>
                          <span className="text-muted-foreground">Rate: <span className="font-semibold text-foreground">${Number(item.unitPrice).toFixed(2)}</span></span>
                          {item.discount > 0 && (
                            <span className="text-muted-foreground">Discount: <span className="font-semibold text-orange-600">-${Number(item.discount).toFixed(2)}</span></span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold tabular-nums text-emerald-600">${Number(item.total).toFixed(2)}</p>
                        <p className="text-[10px] text-muted-foreground">Tax: ${Number(item.tax).toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Value-based total</span>
                <span className="font-semibold tabular-nums">${valueTotalAmount.toFixed(2)}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Time-based total</span>
              <span className="font-semibold tabular-nums">${(totalHours * 0).toFixed(2)}</span>
            </div>
          </div>
        )}

        <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 dark:border-emerald-500/20">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">Grand total</span>
            <span className="text-xl font-bold tabular-nums text-emerald-600">
              ${billingType === "VALUE_ITEM" ? valueTotalAmount.toFixed(2) : "0.00"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SYNC TAB (Recurrence & Lodgement) — preserved from original
// ─────────────────────────────────────────────────────────────────────────────

function SyncTab({ task, detail }: { task: PortalTask; detail: TaskDetailApi | undefined }) {
  const [recur, setRecur] = React.useState(false);
  const [lodge, setLodge] = React.useState(false);
  const [selectedLodgementId, setSelectedLodgementId] = React.useState("");

  const { data: lodgementsResult, isLoading: lodgementsLoading } = useLodgementsQuery({ enabled: true });
  const lodgements = lodgementsResult?.data ?? [];

  const [recurringEvery, setRecurringEvery] = React.useState(1);
  const [recurringFrequency, setRecurringFrequency] = React.useState<"days" | "weeks" | "months" | "years">("days");
  const [recurringStartDate, setRecurringStartDate] = React.useState("");
  const [createNewTaskOnRecur, setCreateNewTaskOnRecur] = React.useState(true);
  const [updateStatusTo, setUpdateStatusTo] = React.useState(false);
  const [recurringStatus, setRecurringStatus] = React.useState<"TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED">("TODO");
  const [endCondition, setEndCondition] = React.useState<"no_end" | "after_occurrences" | "by_date">("after_occurrences");
  const [occurrences, setOccurrences] = React.useState(1);
  const [endDate, setEndDate] = React.useState("");
  const [updateSuccess, setUpdateSuccess] = React.useState(false);
  const [lodgementUpdateSuccess, setLodgementUpdateSuccess] = React.useState(false);
  const [isUpdatingRecurrence, setIsUpdatingRecurrence] = React.useState(false);
  const [isUpdatingLodgement, setIsUpdatingLodgement] = React.useState(false);
  const [recurrenceUpdateMode, setRecurrenceUpdateMode] = React.useState<"single" | "future">("single");

  const updateRecurrenceMut = useUpdateTaskRecurrenceMutation();

  React.useEffect(() => {
    if (!detail) return;
    setLodge(detail.isLodgement ?? false);
    if (detail.lodgementId) setSelectedLodgementId(detail.lodgementId);

    if (detail.isRecurring && detail.recurrenceRule) {
      const rule = detail.recurrenceRule as unknown;
      setRecur(true);
      if (rule && typeof rule === "object") {
        const r = rule as Record<string, unknown>;
        if (typeof r.interval === "number") setRecurringEvery(r.interval);
        if (typeof r.frequency === "string") {
          const freqMap: Record<string, "days" | "weeks" | "months" | "years"> = {
            daily: "days", weekly: "weeks", monthly: "months", yearly: "years",
          };
          setRecurringFrequency(freqMap[r.frequency] || "days");
        }
        if (typeof r.startDate === "string") setRecurringStartDate(r.startDate);
        if (typeof r.createNewTask === "boolean") setCreateNewTaskOnRecur(r.createNewTask);
        if (typeof r.updateStatusTo === "string") {
          const s = r.updateStatusTo;
          if (s === "TODO" || s === "IN_PROGRESS" || s === "REVIEW" || s === "COMPLETED") {
            setUpdateStatusTo(true);
            setRecurringStatus(s);
          }
        }
        if (typeof r.endCondition === "string") {
          const ec = r.endCondition;
          if (ec === "no_end" || ec === "after_occurrences" || ec === "by_date") {
            setEndCondition(ec);
          }
        }
        if (typeof r.remaining === "number") setOccurrences(r.remaining);
        if (typeof r.endDate === "string") setEndDate(r.endDate);
      }
    }
  }, [detail]);

  const handleUpdateRecurrence = async () => {
    if (!task?.id || isUpdatingRecurrence) return;
    const effectiveStartDate = recurringStartDate || new Date().toISOString().split('T')[0];
    
    let rruleString = "";
    if (recur) {
      const freqMap: Record<string, any> = {
        days: RRule.DAILY,
        weeks: RRule.WEEKLY,
        months: RRule.MONTHLY,
        years: RRule.YEARLY,
      };

      const rule = new RRule({
        freq: freqMap[recurringFrequency],
        interval: recurringEvery,
        dtstart: new Date(effectiveStartDate),
        count: endCondition === "after_occurrences" ? occurrences : undefined,
        until: endCondition === "by_date" && endDate ? new Date(endDate) : undefined,
      });
      rruleString = rule.toString();
    }

    setIsUpdatingRecurrence(true);
    try {
      await updateRecurrenceMut.mutateAsync({
        taskId: task.id,
        isRecurring: recur,
        recurrenceRule: recur ? {
          rrule: rruleString,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          // Keep legacy fields for backward compatibility if needed by other systems
          frequency:
            recurringFrequency === "days" ? "daily" :
              recurringFrequency === "weeks" ? "weekly" :
                recurringFrequency === "months" ? "monthly" : "yearly",
          interval: recurringEvery,
          startDate: effectiveStartDate,
          endCondition,
          ...(endCondition === "after_occurrences" ? { remaining: occurrences } : {}),
          ...(endDate ? { endDate } : {}),
        } : null,
        // Pass the update mode if this task is already in a series
        ...(detail?.seriesId ? { recurrenceUpdateMode } : {}),
      });
      setUpdateSuccess(true);
      setTimeout(() => setUpdateSuccess(false), 3000);
    } catch (error) {
      console.error("Failed to update recurrence:", error);
    } finally {
      setIsUpdatingRecurrence(false);
    }
  };

  const handleUpdateLodgement = async () => {
    if (!task?.id || isUpdatingLodgement) return;
    setIsUpdatingLodgement(true);
    try {
      await updateRecurrenceMut.mutateAsync({
        taskId: task.id,
        isRecurring: recur,
        isLodgement: lodge,
        lodgementId: lodge && selectedLodgementId ? selectedLodgementId : undefined,
      });
      setLodgementUpdateSuccess(true);
      setTimeout(() => setLodgementUpdateSuccess(false), 3000);
    } catch (error) {
      console.error("Failed to update lodgement:", error);
    } finally {
      setIsUpdatingLodgement(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border/60 dark:bg-white/10" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Recurrence & lodgement
        </span>
        <div className="h-px flex-1 bg-border/60 dark:bg-white/10" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border border-border/60 p-4 dark:border-white/10">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <RefreshCw className="size-4 text-[#6366F1]" />
                Recurring task
              </div>
              <p className="text-xs text-muted-foreground">Create this task on a recurring schedule</p>
            </div>
            <label className="relative inline-flex shrink-0 cursor-pointer items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={recur}
                onChange={(e) => {
                  setRecur(e.target.checked);
                  if (e.target.checked && !recurringStartDate) {
                    setRecurringStartDate(new Date().toISOString().split('T')[0]);
                  }
                }}
              />
              <div className="peer h-6 w-11 rounded-full bg-gray-300 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-[#6366F1] peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#6366F1]/50 dark:bg-gray-700 dark:after:border-gray-600" />
            </label>
          </div>

          {recur && (
            <div className="mt-4 space-y-4 border-t border-border/50 pt-4 dark:border-white/10">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Every</p>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={recurringEvery}
                    onChange={(e) => setRecurringEvery(Math.max(1, parseInt(e.target.value) || 1))}
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Frequency</p>
                  <select
                    value={recurringFrequency}
                    onChange={(e) => setRecurringFrequency(e.target.value as "days" | "weeks" | "months" | "years")}
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
                  >
                    <option value="days">Day(s)</option>
                    <option value="weeks">Week(s)</option>
                    <option value="months">Month(s)</option>
                    <option value="years">Year(s)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Start date</p>
                <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                  <Calendar className="size-4 text-muted-foreground" />
                  <input
                    type="date"
                    value={recurringStartDate}
                    onChange={(e) => setRecurringStartDate(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Options</p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={createNewTaskOnRecur} onChange={(e) => setCreateNewTaskOnRecur(e.target.checked)} className="size-4 accent-[#6366F1]" />
                  <span className="text-sm">Create new task on recur</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={updateStatusTo} onChange={(e) => setUpdateStatusTo(e.target.checked)} className="size-4 accent-[#6366F1]" />
                  <span className="text-sm">Update status to</span>
                </label>
                {updateStatusTo && (
                  <div className="ml-6">
                    <select
                      value={recurringStatus}
                      onChange={(e) => setRecurringStatus(e.target.value as "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED")}
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
                    >
                      <option value="TODO">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="REVIEW">Review</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">End condition</p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="endCondition" value="no_end" checked={endCondition === "no_end"} onChange={() => setEndCondition("no_end")} className="size-4 accent-[#6366F1]" />
                  <span className="text-sm">No end date</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="endCondition" value="after_occurrences" checked={endCondition === "after_occurrences"} onChange={() => setEndCondition("after_occurrences")} className="size-4 accent-[#6366F1]" />
                  <span className="text-sm">End after N occurrences</span>
                </label>
                {endCondition === "after_occurrences" && (
                  <div className="ml-6 space-y-3">
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Occurrences</p>
                      <input type="number" min="1" max="1000" value={occurrences} onChange={(e) => setOccurrences(Math.max(1, parseInt(e.target.value) || 1))} className="h-9 w-28 rounded-lg border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">End date (optional)</p>
                      <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                        <Calendar className="size-4 shrink-0 text-muted-foreground" />
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none dark:[color-scheme:dark]" />
                      </div>
                    </div>
                  </div>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="endCondition" value="by_date" checked={endCondition === "by_date"} onChange={() => setEndCondition("by_date")} className="size-4 accent-[#6366F1]" />
                  <span className="text-sm">End by date</span>
                </label>
                {endCondition === "by_date" && (
                  <div className="ml-6">
                    <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                      <Calendar className="size-4 shrink-0 text-muted-foreground" />
                      <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none dark:[color-scheme:dark]" />
                    </div>
                  </div>
                )}
              </div>

              {detail?.seriesId && (
                <div className="space-y-2 border-t border-border/50 pt-4 dark:border-white/10">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Update Mode</p>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="updateMode" 
                        value="single" 
                        checked={recurrenceUpdateMode === "single"} 
                        onChange={() => setRecurrenceUpdateMode("single")} 
                        className="size-4 accent-[#6366F1]" 
                      />
                      <span className="text-sm">This occurrence only</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="updateMode" 
                        value="future" 
                        checked={recurrenceUpdateMode === "future"} 
                        onChange={() => setRecurrenceUpdateMode("future")} 
                        className="size-4 accent-[#6366F1]" 
                      />
                      <span className="text-sm">This and all future</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-[#6366F1]/20 bg-[#6366F1]/5 px-3 py-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#6366F1]">
                  <RefreshCw className="size-3.5 shrink-0" />
                  Every {recurringEvery} {recurringFrequency === "days" ? "day" : recurringFrequency === "weeks" ? "week" : recurringFrequency === "months" ? "month" : "year"}{recurringEvery > 1 ? "s" : ""},{" "}
                  {endCondition === "no_end" ? "indefinitely" : endCondition === "after_occurrences" ? `${occurrences} time${occurrences > 1 ? "s" : ""}` : `until ${endDate}`}
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              size="sm"
              disabled={isUpdatingRecurrence}
              onClick={handleUpdateRecurrence}
              className="h-9 min-w-[160px] rounded-lg bg-[#6366F1] text-xs font-semibold text-white hover:bg-[#5558E3] disabled:opacity-50"
            >
              {isUpdatingRecurrence ? (
                <span className="flex items-center gap-2"><Loader2 className="size-3.5 animate-spin" />Updating...</span>
              ) : (
                <span className="flex items-center gap-2"><RefreshCw className="size-3.5" />Update recurrence</span>
              )}
            </Button>
          </div>
          {updateSuccess && <p className="mt-2 text-center text-xs text-emerald-600 dark:text-emerald-400">✓ Recurrence updated</p>}
          {updateRecurrenceMut.isError && !isUpdatingRecurrence && (
            <p className="mt-2 text-center text-xs text-destructive">Failed to update. Please try again.</p>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-border/60 p-4 dark:border-white/10">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Layers className="size-4 text-[#6366F1]" />
                Lodgement
              </div>
              <p className="text-xs text-muted-foreground">Link this task to a lodgement</p>
            </div>
            <label className="relative inline-flex shrink-0 cursor-pointer items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={lodge}
                onChange={(e) => {
                  setLodge(e.target.checked);
                  if (!e.target.checked) setSelectedLodgementId("");
                }}
              />
              <div className="peer h-6 w-11 rounded-full bg-gray-300 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-[#6366F1] peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#6366F1]/50 dark:bg-gray-700 dark:after:border-gray-600" />
            </label>
          </div>

          {lodge && (
            <div className="mt-4 space-y-3 border-t border-border/50 pt-4 dark:border-white/10">
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Select lodgement</p>
                {lodgementsLoading ? (
                  <p className="text-xs text-muted-foreground">Loading lodgements…</p>
                ) : lodgements.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No lodgements available</p>
                ) : (
                  <LodgementSelector
                    lodgements={lodgements}
                    selectedId={selectedLodgementId}
                    onSelect={setSelectedLodgementId}
                    disabled={isUpdatingLodgement}
                  />
                )}
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              size="sm"
              className="h-9 min-w-[160px] rounded-lg bg-[#6366F1] text-xs font-semibold text-white hover:bg-[#5558E3] disabled:opacity-50"
              disabled={isUpdatingLodgement}
              onClick={handleUpdateLodgement}
            >
              {isUpdatingLodgement ? (
                <span className="flex items-center gap-2"><Loader2 className="size-3.5 animate-spin" />Updating...</span>
              ) : (
                <span className="flex items-center gap-2"><Layers className="size-3.5" />Update lodgement</span>
              )}
            </Button>
          </div>
          {lodgementUpdateSuccess && (
            <p className="mt-2 text-center text-xs text-emerald-600 dark:text-emerald-400">✓ Lodgement updated</p>
          )}
          {updateRecurrenceMut.isError && !isUpdatingLodgement && (
            <p className="mt-2 text-center text-xs text-destructive">Failed to update. Please try again.</p>
          )}
        </div>
      </div>
    </div>
  );
}
