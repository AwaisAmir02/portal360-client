"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  PortalTask,
  TaskPriority,
  TaskStatus,
} from "@/components/tasks/task-types";
import type { TaskModalTabId } from "@/components/tasks/task-modal-types";
import {
  CheckSquare,
  Cloud,
  Copy,
  Download,
  Eye,
  FileText,
  Grid3x3,
  Layers,
  Loader2,
  MessageSquare,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Send,
  Paperclip,
  Square,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  apiDelete,
  apiErrorMessage,
  apiPatch,
  apiPostForm,
  type ApiError,
} from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import { canReceiveTaskAssignment } from "@/lib/task-assignees";
import { formatBytes } from "@/lib/format-bytes";
import {
  useAddTaskCommentMutation,
  useStartTaskTimerMutation,
  useStopTaskTimerMutation,
  useTaskDetailQuery,
  type TaskDetailAttachment,
  type TaskDetailApi,
  type TaskDetailAssignee,
  type TaskDetailComment,
  type TaskDetailTimeEntry,
  type TaskDetailChecklistItem,
} from "@/hooks/use-task-detail";
import {
  useChangeBillingModeMutation,
  useTaskBillingItems,
  type TaskBillingItem,
} from "@/hooks/use-billing-items";
import {
  useAddChecklistItemMutation,
  useUpdateChecklistItemMutation,
  useDeleteChecklistItemMutation,
} from "@/hooks/use-checklist";
import { useDuplicateTaskMutation } from "@/hooks/use-duplicate-task";
import { useUpdateTaskRecurrenceMutation } from "@/hooks/use-update-task-recurrence";
import { useFinalizeBillingMutation } from "@/hooks/use-finalize-billing";
import type { TeamMemberRow } from "@/hooks/use-team-members";
import { useLodgementsQuery } from "@/hooks/use-lodgements";
import { AlertDialog, ConfirmDialog } from "@/components/common/AppDialog";
import { PORTAL_ACTIVE_TASK_TIMER_KEY } from "@/lib/active-task-timer";
import { SubtasksSection } from "./SubtasksSection";
import { BillingItemSelector } from "./BillingItemSelector";
import { LodgementSelector } from "./LodgementSelector";

const TABS: { id: TaskModalTabId; label: string; icon: React.ElementType }[] = [
  { id: "details", label: "Overview", icon: Grid3x3 },
  { id: "comments", label: "Comments", icon: MessageSquare },
  { id: "attachments", label: "Attachments", icon: Layers },
  { id: "time", label: "Time entries", icon: FileText },
  { id: "sync", label: "Recurrence & sync", icon: RefreshCw },
];

function headerStatusLabel(s: PortalTask["status"]) {
  switch (s) {
    case "pending":
      return "Pending";
    case "in_progress":
      return "In progress";
    case "review":
      return "Review";
    case "completed":
      return "Completed";
    case "overdue":
      return "Overdue";
    default:
      return "Pending";
  }
}

function headerPriorityLabel(p: PortalTask["priority"]) {
  if (p === "critical" || p === "high") return "High";
  if (p === "medium" || p === "low") return "Normal";
  return "Normal";
}

type ChecklistRow = { id: string; text: string; done: boolean };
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

function assigneeDisplayName(a: TaskDetailAssignee): string {
  const u = a.user;
  
  // Try full name first
  const fullName = u?.fullName?.trim();
  if (fullName) return fullName;
  
  // Try first + last name
  const firstName = u?.firstName?.trim();
  const lastName = u?.lastName?.trim();
  if (firstName || lastName) {
    return [firstName, lastName].filter(Boolean).join(" ");
  }
  
  // Extract name from email (before @) as last resort
  if (u?.email) {
    const emailName = u.email.split("@")[0];
    return emailName.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  
  // Final fallback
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
    case "URGENT":
      return "critical";
    case "HIGH":
      return "high";
    case "LOW":
      return "low";
    default:
      return "medium";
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
    
    // Determine status based on when the entry was created vs when billing was finalized
    let status = "Paused";
    if (isBillingFinalized && billingFinalizedAt) {
      const finalizedDate = new Date(billingFinalizedAt);
      // If this time entry was created before the finalization date, it's finalized
      // If it was created after, it's still paused (waiting for next finalization)
      status = start < finalizedDate ? "Finalized" : "Paused";
    }
    
    return {
      id: r.id,
      user: r.userId.slice(0, 8),
      start: start.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      end: end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      durationSec: Math.max(0, r.durationSeconds),
      billable: "—",
      amount: "—",
      status,
    };
  });
}

function StatusHeaderDropdown({
  value,
  onChange,
  displayStatus,
}: {
  value: string;
  onChange: (v: string) => void;
  displayStatus: PortalTask["status"];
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

  const OPTIONS: { api: string; label: string; dot: string; bg: string; text: string; border: string }[] = [
    { api: "TODO",        label: "Pending",     dot: "bg-amber-500",   bg: "bg-amber-500/10",   text: "text-amber-800 dark:text-amber-200",   border: "border-amber-500/40"   },
    { api: "IN_PROGRESS", label: "In Progress", dot: "bg-blue-500",    bg: "bg-blue-500/10",    text: "text-blue-800 dark:text-blue-200",     border: "border-blue-500/40"    },
    { api: "REVIEW",      label: "Review",      dot: "bg-violet-500",  bg: "bg-violet-500/10",  text: "text-violet-800 dark:text-violet-200", border: "border-violet-500/40"  },
    { api: "COMPLETED",   label: "Completed",   dot: "bg-emerald-500", bg: "bg-emerald-500/10", text: "text-emerald-800 dark:text-emerald-200", border: "border-emerald-500/40" },
  ];

  const current = OPTIONS.find((o) => o.api === value) ?? OPTIONS[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-bold uppercase tracking-wide transition hover:opacity-80",
          current.bg, current.text, current.border,
        )}
      >
        <span className={cn("inline-block size-1.5 rounded-full", current.dot)} />
        {current.label}
        <svg className={cn("size-3 transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 min-w-[160px] overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          <p className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            System Status
          </p>
          {OPTIONS.map((opt) => (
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

function PriorityHeaderDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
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

  const OPTIONS: { api: string; label: string; dot: string; bg: string; text: string; border: string }[] = [
    { api: "URGENT",   label: "Urgent",    dot: "bg-red-600",    bg: "bg-red-500/10",    text: "text-red-800 dark:text-red-200",    border: "border-red-500/40"    },
    { api: "HIGH",     label: "High",      dot: "bg-orange-500", bg: "bg-orange-500/10", text: "text-orange-800 dark:text-orange-200", border: "border-orange-500/40" },
    { api: "MEDIUM",   label: "Medium",    dot: "bg-sky-500",    bg: "bg-sky-500/10",    text: "text-sky-800 dark:text-sky-200",    border: "border-sky-500/40"    },
    { api: "LOW",      label: "Low",       dot: "bg-slate-400",  bg: "bg-slate-500/10",  text: "text-slate-700 dark:text-slate-300", border: "border-slate-400/40"  },
    { api: "NO_PRIORITY", label: "None",   dot: "bg-zinc-400",   bg: "bg-zinc-500/10",   text: "text-zinc-600 dark:text-zinc-400",  border: "border-zinc-400/40"   },
  ];

  const current = OPTIONS.find((o) => o.api === value) ?? OPTIONS[2];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-bold uppercase tracking-wide transition hover:opacity-80",
          current.bg, current.text, current.border,
        )}
      >
        <span className={cn("inline-block size-1.5 rounded-full", current.dot)} />
        {current.label}
        <svg className={cn("size-3 transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 min-w-[160px] overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          <p className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            Task Priority
          </p>
          {OPTIONS.map((opt) => (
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

export function TaskDetailModal({  task,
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
  const [draftStatus, setDraftStatus] = React.useState<string>("");
  const [draftPriority, setDraftPriority] = React.useState<string>("");
  const [billingType, setBillingType] = React.useState<"TIME_BASED" | "VALUE_ITEM" | "NO_BILLING">("TIME_BASED");
  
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
  
  // Map API billing mode to frontend enum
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
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [subtaskEndDate, setSubtaskEndDate] = React.useState("");
  const [trackingActive, setTrackingActive] = React.useState(false);
  const [trackingPaused, setTrackingPaused] = React.useState(false);
  const [pausedElapsedSeconds, setPausedElapsedSeconds] = React.useState(0);
  const [finalizeDialogOpen, setFinalizeDialogOpen] = React.useState(false);
  const [isPausingTimer, setIsPausingTimer] = React.useState(false);
  const [isStartingTimer, setIsStartingTimer] = React.useState(false);
  const [isResumingTimer, setIsResumingTimer] = React.useState(false);
  /** Drives re-renders so elapsed time stays accurate when the tab is backgrounded (Date.now() delta). */
  const [timerTick, setTimerTick] = React.useState(0);
  const [timeEntries, setTimeEntries] = React.useState<TimeEntryRow[]>([]);
  const trackingStartedAt = React.useRef<number | null>(null);
  const localTimerOnly = React.useRef(false);
  const [closeDialog, setCloseDialog] = React.useState<
    null | "background" | "stop-local"
  >(null);
  const [timerAlert, setTimerAlert] = React.useState<string | null>(null);
  const [duplicateSuccess, setDuplicateSuccess] = React.useState(false);

  /** Prefer API detail so title stays correct after create / refetch. */
  const mergedTaskTitle = task ? (detail?.title ?? task.title) : "";
  const startTimerMut = useStartTaskTimerMutation();
  const stopTimerMut = useStopTaskTimerMutation();
  const addCommentMut = useAddTaskCommentMutation();
  const duplicateTaskMut = useDuplicateTaskMutation();
  const finalizeBillingMut = useFinalizeBillingMutation();
  const [liveElapsedSeconds, setLiveElapsedSeconds] = React.useState(0);

  React.useEffect(() => {
    if (!trackingActive || trackingStartedAt.current == null || trackingPaused) {
      // When paused, keep showing the paused time (don't recalculate)
      setLiveElapsedSeconds(pausedElapsedSeconds);
      return;
    }
    // When active, calculate live elapsed time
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
      // Timer is running on server
      const start = new Date(detail.timerStartedAt).getTime();
      trackingStartedAt.current = start;
      setTrackingActive(true);
      setTrackingPaused(false);
      setTimerTick((n) => n + 1);
      try {
        window.localStorage.setItem(
          PORTAL_ACTIVE_TASK_TIMER_KEY,
          JSON.stringify({
            taskId: task.id,
            taskTitle: mergedTaskTitle,
            startedAtMs: start,
          }),
        );
      } catch {
        // ignore storage issues
      }
    } else {
      // No active timer on server
      // Check if we have paused state (accumulated time from previous sessions)
      const hasAccumulatedTime = pausedElapsedSeconds > 0;
      if (hasAccumulatedTime) {
        // Keep paused state
        setTrackingActive(false);
        setTrackingPaused(true);
      } else {
        // Reset to initial state
        setTrackingActive(false);
        setTrackingPaused(false);
        setPausedElapsedSeconds(0);
      }
      trackingStartedAt.current = null;
      try {
        window.localStorage.removeItem(PORTAL_ACTIVE_TASK_TIMER_KEY);
      } catch {
        // ignore storage issues
      }
    }
  }, [detail, task, mergedTaskTitle, pausedElapsedSeconds]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const stopAndLogLocal = React.useCallback(() => {
    if (!trackingStartedAt.current) return;
    const startMs = trackingStartedAt.current;
    const endMs = Date.now();
    const dur = Math.max(1, Math.round((endMs - startMs) / 1000));
    const startStr = new Date(startMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const endStr = new Date(endMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setTimeEntries((rows) => [
      {
        id: uid(),
        user: "You",
        start: startStr,
        end: endStr,
        durationSec: dur,
        billable: "Yes",
        amount: "—",
        status: "Logged",
      },
      ...rows,
    ]);
    setTrackingActive(false);
    trackingStartedAt.current = null;
    localTimerOnly.current = false;
    try {
      window.localStorage.removeItem(PORTAL_ACTIVE_TASK_TIMER_KEY);
    } catch {
      // ignore storage issues
    }
  }, []);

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
    const onVis = () => {
      if (document.visibilityState === "visible") bump();
    };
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
      // Start tracking - API call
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
              JSON.stringify({
                taskId: task.id,
                taskTitle: mergedTaskTitle,
                startedAtMs: startMs,
              }),
            );
          } catch {
            // ignore storage issues
          }
        } else {
          void detailQuery.refetch();
        }
      } catch (e) {
        const status = (e as ApiError)?.status;
        const msg = apiErrorMessage(e);
        if (status === 403 || /portal|not available/i.test(msg)) {
          localTimerOnly.current = false;
          setTimerAlert(
            "You do not have permission to track time on this task.",
          );
          return;
        }
        setTimerAlert(msg);
      } finally {
        setIsStartingTimer(false);
      }
      return;
    }
  }, [
    task,
    mergedTaskTitle,
    trackingActive,
    startTimerMut,
    detailQuery,
    isStartingTimer,
  ]);

  const pauseTracking = React.useCallback(async () => {
    if (!trackingActive || trackingPaused || !task?.id || isPausingTimer) return;
    
    // Calculate elapsed time at the moment of pause
    const elapsed = trackingStartedAt.current 
      ? Math.max(0, Math.floor((Date.now() - trackingStartedAt.current) / 1000))
      : 0;
    
    const totalElapsed = pausedElapsedSeconds + elapsed;
    
    // IMMEDIATELY freeze the UI (stops timer from counting)
    setPausedElapsedSeconds(totalElapsed);
    setLiveElapsedSeconds(totalElapsed); // Freeze display at current time
    setTrackingPaused(true);
    setTrackingActive(false);
    trackingStartedAt.current = null;
    setIsPausingTimer(true); // Show loading state
    
    // Then make API call to stop timer (creates time entry)
    try {
      await stopTimerMut.mutateAsync(task.id);
      // Refetch to show new time entry in Time tab
      await detailQuery.refetch();
    } catch (e) {
      // If API fails, revert the UI state
      setTrackingPaused(false);
      setTrackingActive(true);
      trackingStartedAt.current = Date.now() - (elapsed * 1000);
      setTimerAlert(apiErrorMessage(e));
    } finally {
      setIsPausingTimer(false); // Hide loading state
    }
  }, [trackingActive, trackingPaused, task, stopTimerMut, detailQuery, pausedElapsedSeconds, isPausingTimer]);

  const resumeTracking = React.useCallback(async () => {
    if (!trackingPaused || !task?.id || isResumingTimer) return;
    // Resume = Start NEW timer API call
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
      // Call the finalize billing API
      await finalizeBillingMut.mutateAsync(task.id);
      
      // Reset timer state
      setTrackingActive(false);
      setTrackingPaused(false);
      setPausedElapsedSeconds(0);
      trackingStartedAt.current = null;
      setFinalizeDialogOpen(false);
      
      // Success! The mutation will automatically refresh the task detail
    } catch (error) {
      // Error is handled by the mutation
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

  const displayStatus = detail ? portalStatusFromDetail(detail) : task.status;
  const displayPriority = detail
    ? portalPriorityFromDetail(detail.priority)
    : task.priority;
  const displayDescription =
    detail?.description?.trim() || task.description?.trim() || "";

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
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
              className="relative flex max-h-[min(92vh,900px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-white shadow-2xl shadow-black/20 dark:border-white/10 dark:bg-neutral-950/95 dark:shadow-black/30 md:flex-row"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left icon rail */}
              <nav className="flex shrink-0 flex-row items-center justify-center gap-1 border-b border-border/60 bg-muted/30 px-2 py-2 md:w-[56px] md:flex-col md:items-center md:justify-start md:border-b-0 md:border-r md:py-4 dark:border-white/10">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl transition-all duration-200",
                      tab === t.id
                        ? "bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/30"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <t.icon
                      className="size-[18px]"
                      strokeWidth={tab === t.id ? 2.25 : 1.75}
                    />
                  </button>
                ))}
              </nav>

              <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
                {/* Main column */}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col border-border/60 dark:border-white/10 md:border-r">
                  <header className="shrink-0 border-b border-border/60 px-4 py-3 dark:border-white/10 sm:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/15 text-[#6366F1]">
                          <Pencil className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <h2
                            id="task-modal-title"
                            className="text-lg font-semibold leading-tight tracking-tight dark:text-white"
                          >
                            {mergedTaskTitle}
                          </h2>
                          <p className="mt-0.5 font-mono text-xs text-[#6366F1]">
                            {task.code}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setDeleteOpen(true)}
                            disabled={deleteTaskMutTop.isPending}
                            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                            aria-label="Delete task"
                            title="Delete task"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={requestClose}
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-foreground"
                          aria-label="Close"
                        >
                          <X className="size-5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {/* Editable status dropdown in header */}
                      <div className="relative flex items-center">
                        <StatusHeaderDropdown
                          value={draftStatus}
                          onChange={setDraftStatus}
                          displayStatus={displayStatus}
                        />
                      </div>
                      <div className="relative flex items-center">
                        <PriorityHeaderDropdown
                          value={draftPriority}
                          onChange={setDraftPriority}
                        />
                      </div>
                      {trackingActive && !trackingPaused && !isPausingTimer ? (
                        // Active tracking state - show timer and Pause button
                        <motion.div
                          layout
                          className="flex flex-wrap items-center gap-2"
                          initial={false}
                          animate={{ opacity: 1 }}
                        >
                          <motion.span
                            className="inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-600 dark:text-orange-300"
                            animate={{
                              boxShadow: [
                                "0 0 0 0 rgba(249,115,22,0.45)",
                                "0 0 0 10px rgba(249,115,22,0)",
                                "0 0 0 0 rgba(249,115,22,0.45)",
                              ],
                            }}
                            transition={{
                              duration: 1.8,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          >
                            <span className="relative flex size-2">
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-500 opacity-60" />
                              <span className="relative inline-flex size-2 rounded-full bg-orange-500" />
                            </span>
                            Tracking
                          </motion.span>
                          <motion.span
                            key={timerTick}
                            className="min-w-[4.5rem] tabular-nums text-lg font-bold tracking-tight text-foreground dark:text-white"
                            initial={{ scale: 1.02, opacity: 0.85 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 28,
                            }}
                          >
                            {formatElapsed(liveElapsedSeconds)}
                          </motion.span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg border-orange-500/40 text-xs font-semibold text-orange-600 hover:bg-orange-500/10 dark:text-orange-400"
                            disabled={startTimerMut.isPending || stopTimerMut.isPending || isPausingTimer}
                            onClick={() => void pauseTracking()}
                          >
                            {isPausingTimer ? (
                              <>
                                <Loader2 className="size-3.5 animate-spin" />
                                Pausing...
                              </>
                            ) : (
                              <>
                                <Pause className="size-3.5" />
                                Pause Tracking
                              </>
                            )}
                          </Button>
                        </motion.div>
                      ) : isPausingTimer ? (
                        // Pausing state - show ONLY Pausing button (NO TIMER, NO BADGE)
                        <motion.div
                          layout
                          className="flex flex-wrap items-center gap-2"
                          initial={false}
                          animate={{ opacity: 1 }}
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg border-orange-500/40 text-xs font-semibold text-orange-600 hover:bg-orange-500/10 dark:text-orange-400"
                            disabled
                          >
                            <Loader2 className="size-3.5 animate-spin" />
                            Pausing...
                          </Button>
                        </motion.div>
                      ) : trackingPaused ? (
                        // Paused state - show ONLY Paused badge and buttons (NO TIMER)
                        <motion.div
                          layout
                          className="flex flex-wrap items-center gap-2"
                          initial={false}
                          animate={{ opacity: 1 }}
                        >
                          <motion.span
                            className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300"
                          >
                            <Pause className="size-3" />
                            Paused
                          </motion.span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg border-[#6366F1]/40 text-xs font-semibold text-[#6366F1] hover:bg-[#6366F1]/10"
                            disabled={startTimerMut.isPending || stopTimerMut.isPending || isResumingTimer}
                            onClick={() => void resumeTracking()}
                          >
                            {isResumingTimer ? (
                              <>
                                <Loader2 className="size-3.5 animate-spin" />
                                Resuming...
                              </>
                            ) : (
                              <>
                                <Play className="size-3.5" />
                                Resume Tracking
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg border-emerald-500/40 text-xs font-semibold text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                            onClick={() => setFinalizeDialogOpen(true)}
                            disabled={finalizeBillingMut.isPending}
                          >
                            {finalizeBillingMut.isPending ? (
                              <>
                                <Loader2 className="size-3.5 animate-spin" />
                                Finalizing...
                              </>
                            ) : (
                              <>
                                <CheckSquare className="size-3.5" />
                                Finalize Task
                              </>
                            )}
                          </Button>
                        </motion.div>
                      ) : (
                        // Initial state - show Start Tracking button
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 rounded-lg border-[#6366F1]/40 text-xs font-semibold text-[#6366F1] hover:bg-[#6366F1]/10"
                          disabled={startTimerMut.isPending || stopTimerMut.isPending || isStartingTimer}
                          onClick={() => void toggleTracking()}
                        >
                          {isStartingTimer ? (
                            <>
                              <Loader2 className="size-3.5 animate-spin" />
                              Starting...
                            </>
                          ) : (
                            <>
                              <Play className="size-3.5" />
                              Start Tracking
                            </>
                          )}
                        </Button>
                      )}
                      {/* Duplicate Task button */}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg text-xs font-semibold"
                        disabled={duplicateTaskMut.isPending}
                        onClick={async () => {
                          if (!task?.id) return;
                          try {
                            await duplicateTaskMut.mutateAsync(task.id);
                            setDuplicateSuccess(true);
                            setTimeout(() => setDuplicateSuccess(false), 3000);
                          } catch (error) {
                            // Error will be shown via mutation state
                          }
                        }}
                        title="Duplicate Task"
                      >
                        {duplicateTaskMut.isPending ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            Duplicating...
                          </>
                        ) : (
                          <>
                            <Copy className="size-3.5" />
                            Duplicate Task
                          </>
                        )}
                      </Button>
                    </div>
                  </header>

                  <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={tab}
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -6 }}
                        transition={{ duration: 0.2 }}
                      >
                        {tab === "details" && (
                          <div className="space-y-6">
                            <DetailsTab
                              descriptionText={detail?.description?.trim() ?? ""}
                              checklistItems={detail?.checklistItems ?? []}
                              checklistDraft={checklistDraft}
                              onChecklistDraft={setChecklistDraft}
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
                              editingChecklistId={editingChecklistId}
                              editingChecklistText={editingChecklistText}
                              onEditingChecklistText={setEditingChecklistText}
                              deletingChecklistId={deletingChecklistId}
                              togglingChecklistId={togglingChecklistId}
                              isAddingChecklist={addChecklistMut.isPending}
                              isUpdatingChecklist={updateChecklistMut.isPending}
                              isDeletingChecklist={deleteChecklistMut.isPending}
                            />
                            {task && (
                              <SubtasksSection
                                taskId={task.id}
                                subtasks={detail?.subtasks ?? []}
                                teamMembers={teamMembers ?? []}
                                onRefetch={() => detailQuery.refetch()}
                              />
                            )}
                          </div>
                        )}
                        {tab === "comments" && task ? (
                          <CommentsTab
                            comments={detail?.comments ?? []}
                            isLoading={detailQuery.isLoading}
                            postError={
                              addCommentMut.isError
                                ? apiErrorMessage(addCommentMut.error)
                                : null
                            }
                            isPosting={addCommentMut.isPending}
                            onPost={async (body) => {
                              await addCommentMut.mutateAsync({
                                taskId: task.id,
                                content: body,
                              });
                            }}
                          />
                        ) : null}
                        {tab === "attachments" && (
                          <AttachmentsTab
                            taskId={task.id}
                            taskTitle={task.title}
                            attachments={detail?.attachments ?? []}
                          />
                        )}
                        {tab === "time" && (
                          <TimeEntriesTab entries={timeEntries} billingType={billingType} taskId={task.id} />
                        )}
                        {tab === "sync" && <SyncTab task={task} detail={detail} />}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>

                <TaskMetaSidebar
                  task={task}
                  hoursTotal={displayHours}
                  onClose={requestClose}
                  detail={detail}
                  detailLoading={detailQuery.isLoading}
                  detailError={
                    detailQuery.isError
                      ? apiErrorMessage(detailQuery.error)
                      : null
                  }
                  role={role}
                  teamMembers={teamMembers ?? []}
                  externalDraftStatus={draftStatus}
                  onExternalStatusChange={setDraftStatus}
                  externalDraftPriority={draftPriority}
                  onExternalPriorityChange={setDraftPriority}
                  billingType={billingType}
                  onBillingTypeChange={setBillingType}
                />
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <AlertDialog
        open={timerAlert !== null}
        onOpenChange={(v) => !v && setTimerAlert(null)}
        title="Timer"
        description={timerAlert ?? undefined}
      />
      <ConfirmDialog
        open={closeDialog !== null}
        onOpenChange={(v) => !v && setCloseDialog(null)}
        title={
          closeDialog === "background" ? "Close this task?" : "Stop timer?"
        }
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

/** When GET /tasks/:id fails or is slow, still allow edits from list/card fields. */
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

  // Close on outside click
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
    
    // Extract name from email (before @) as last resort
    if (m.email) {
      const emailName = m.email.split("@")[0];
      return emailName.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
    
    return "User";
  };
  const getInitials = (m: TeamMemberRow) => {
    const label = getLabel(m);
    const words = label.split(" ").filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return label.slice(0, 2).toUpperCase();
  };

  return (
    <div ref={ref} className="relative mt-1.5">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
          open
            ? "border-[#6366F1]/50 bg-background ring-2 ring-[#6366F1]/20"
            : "border-border/60 bg-background hover:border-[#6366F1]/30 dark:border-white/10",
        )}
      >
        {selectedIds.length === 0 ? (
          <>
            <UserPlus className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1 text-sm text-muted-foreground">Select Assignee</span>
          </>
        ) : (
          <>
            {/* Avatar stack */}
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
            <span className="flex-1 text-sm font-semibold text-foreground">
              {selectedIds.length} {selectedIds.length === 1 ? "Assignee" : "Assignees"}
            </span>
          </>
        )}
        <svg className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 overflow-hidden rounded-xl border border-border/60 bg-background shadow-xl dark:border-white/10">
          {/* Search */}
          <div className="flex items-center gap-2 border-b border-border/40 px-3 py-2.5 dark:border-white/10">
            <svg className="size-4 shrink-0 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              autoFocus
              type="text"
              placeholder="Search Assignees..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          {/* List — max 4 visible, scrollable */}
          <div className="max-h-[220px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted-foreground">No members found.</p>
            ) : (
              filtered.map((m) => {
                const checked = selectedIds.includes(m.id);
                const label = getLabel(m);
                const initials = getInitials(m);
                const role = m.role ?? "Personnel";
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
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{role}</p>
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

          {/* Clear selection */}
          {selectedIds.length > 0 && (
            <div className="border-t border-border/40 dark:border-white/10">
              <button
                type="button"
                onClick={() => { onChange([]); setOpen(false); }}
                className="flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:text-destructive"
              >
                <UserPlus className="size-3.5" />
                Clear Selection
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selected list below trigger (when closed) */}
      {!open && selectedIds.length > 0 && (
        <div className="mt-2 space-y-2">
          {/* Header with count */}
          
          
          {/* Assignee pills */}
          <div className="flex flex-wrap gap-2">
            {selectedIds.map((id) => {
              const m = eligible.find((x) => x.id === id);
              if (!m) return null;
              const label = getLabel(m);
              const initials = getInitials(m);
              return (
                <div 
                  key={id} 
                  className="flex items-center gap-2 rounded-full border border-border/60 bg-background pl-1 pr-2 py-1 dark:border-white/10"
                >
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#6366F1] text-[10px] font-bold text-white">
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
        </div>
      )}
    </div>
  );
}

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
    { value: "TIME_BASED" as const,  label: "Time Based",       icon: "⏱", apiValue: "time" },
    { value: "VALUE_ITEM" as const,  label: "Value / Item Based", icon: "$", apiValue: "value" },
    { value: "NO_BILLING" as const,  label: "No Billing",        icon: "✕", apiValue: "no_billing" },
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
    } catch (error) {
      // Error is handled by mutation state
    }
  };

  return (
    <div ref={ref} className="relative mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={changeBillingModeMut.isPending}
        className={cn(
          "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors",
          open ? "border-[#6366F1]/50 ring-2 ring-[#6366F1]/20" : "border-border/60 dark:border-white/10",
          changeBillingModeMut.isPending && "cursor-not-allowed opacity-60"
        )}
      >
        <span className="flex items-center gap-2 font-medium text-foreground">
          <span className="text-[#6366F1]">{current.icon}</span>
          {current.label}
        </span>
        <svg className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {changeBillingModeMut.isError && (
        <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {apiErrorMessage(changeBillingModeMut.error)}
        </p>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => void handleChange(opt)}
              disabled={changeBillingModeMut.isPending}
              className={cn(
                "flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors hover:bg-muted/60",
                value === opt.value && "bg-[#6366F1]/5",
                changeBillingModeMut.isPending && "cursor-not-allowed opacity-60"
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

function TaskMetaSidebar({
  task,
  hoursTotal,
  onClose,
  detail,
  detailLoading,
  detailError,
  role,
  teamMembers,
  externalDraftStatus,
  onExternalStatusChange,
  externalDraftPriority,
  onExternalPriorityChange,
  billingType,
  onBillingTypeChange,
}: {
  task: PortalTask;
  hoursTotal: number;
  onClose: () => void;
  detail?: import("@/hooks/use-task-detail").TaskDetailApi | undefined;
  detailLoading: boolean;
  detailError: string | null;
  role?: string;
  teamMembers: TeamMemberRow[];
  externalDraftStatus?: string;
  onExternalStatusChange?: (v: string) => void;
  externalDraftPriority?: string;
  onExternalPriorityChange?: (v: string) => void;
  billingType: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING";
  onBillingTypeChange: (v: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING") => void;
}) {
  const qc = useQueryClient();
  const canEdit = role === "USER";
  const isClient = role === "CLIENT";

  const fallbackDetail = React.useMemo(
    () => buildFallbackDetailFromPortalTask(task),
    [task],
  );
  const effectiveDetail = detail ?? fallbackDetail;

  const toDateInputValue = (iso?: string | null): string => {
    if (!iso) return "";
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const dateInputToIso = (v: string): string => {
    // Treat input date as UTC midnight.
    return new Date(`${v}T00:00:00.000Z`).toISOString();
  };

  const [draftStatus, setDraftStatusInternal] = React.useState<string>("");

  // Sync with external header dropdown bidirectionally
  const setDraftStatus = (v: string) => { setDraftStatusInternal(v); onExternalStatusChange?.(v); };

  React.useEffect(() => {
    if (externalDraftStatus && externalDraftStatus !== draftStatus) {
      setDraftStatusInternal(externalDraftStatus);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDraftStatus]);

  const [draftPriority, setDraftPriorityInternal] = React.useState<string>("");
  const setDraftPriority = (v: string) => { setDraftPriorityInternal(v); onExternalPriorityChange?.(v); };

  React.useEffect(() => {
    if (externalDraftPriority && externalDraftPriority !== draftPriority) {
      setDraftPriorityInternal(externalDraftPriority);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDraftPriority]);

  const [draftDueDate, setDraftDueDate] = React.useState<string>("");
  const [draftStartDate, setDraftStartDate] = React.useState<string>("");
  const [draftEndDate, setDraftEndDate] = React.useState<string>("");
  const [draftAssigneeIds, setDraftAssigneeIds] = React.useState<string[]>([]);
  const [draftDescription, setDraftDescription] = React.useState<string>("");

  const baseline = React.useMemo(() => {
    return {
      status: effectiveDetail?.status ?? "",
      priority: effectiveDetail?.priority ?? "",
      dueDate: toDateInputValue(effectiveDetail?.dueDate ?? null),
      startDate: toDateInputValue(effectiveDetail?.startDate ?? null),
      endDate: toDateInputValue(effectiveDetail?.endDate ?? null),
      assigneeIds: (effectiveDetail?.assignees ?? []).map((a) => a.userId),
      description: (effectiveDetail?.description ?? "").trim(),
    };
  }, [effectiveDetail]);

  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    const src = detail ?? fallbackDetail;
    if (!src) return;
    setDraftStatus(src.status);
    setDraftPriority(src.priority);
    setDraftDueDate(toDateInputValue(src.dueDate ?? null));
    setDraftStartDate(toDateInputValue(src.startDate ?? null));
    setDraftEndDate(toDateInputValue(src.endDate ?? null));
    setDraftAssigneeIds((src.assignees ?? []).map((a) => a.userId));
    setDraftDescription(src.description ?? "");
  }, [detail, fallbackDetail]);

  const isDirty = (() => {
    if (isClient) return draftStatus !== baseline.status;
    const descDirty = draftDescription.trim() !== baseline.description;
    return (
      draftStatus !== baseline.status ||
      draftPriority !== baseline.priority ||
      draftDueDate !== baseline.dueDate ||
      draftStartDate !== baseline.startDate ||
      draftEndDate !== baseline.endDate ||
      JSON.stringify(draftAssigneeIds) !==
        JSON.stringify(baseline.assigneeIds) ||
      descDirty
    );
  })();

  // ── Auto-save: debounce 800ms after any change ──
  const autoSaveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => {
    if (!isDirty) return;
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      updateTaskMut.mutate();
    }, 800);
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStatus, draftPriority, draftDueDate, draftStartDate, draftEndDate, draftAssigneeIds, draftDescription]);

  const updateTaskMut = useMutation({
    mutationFn: async () => {
      const patch: Record<string, unknown> = {};
      if (draftStatus) patch.status = draftStatus;
      if (canEdit) {
        if (draftPriority) patch.priority = draftPriority;
        if (draftDueDate) patch.dueDate = dateInputToIso(draftDueDate);
        if (draftStartDate) patch.startDate = dateInputToIso(draftStartDate);
        if (draftEndDate) patch.endDate = dateInputToIso(draftEndDate);
        // Empty array clears assignment.
        patch.assignedToIds = draftAssigneeIds;
        patch.description = draftDescription.trim();
      }

      const raw = await apiPatch<
        ApiSuccessEnvelope<unknown>,
        Record<string, unknown>
      >(`/api/tasks/${task.id}`, patch);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", task.id] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const deleteTaskMut = useMutation({
    mutationFn: async () => {
      const raw = await apiDelete<ApiSuccessEnvelope<unknown>>(
        `/api/tasks/${task.id}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", task.id] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });

  const taskTitleSummary = (detail?.title ?? task.title).trim();

  return (
    <>
      <aside className="relative flex max-h-[min(92vh,900px)] w-full shrink-0 flex-col overflow-y-auto border-t border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-neutral-900/80 md:w-[280px] md:border-l md:border-t-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Project details
        </p>
        {detailLoading && !detail ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Loading task details…
          </p>
        ) : null}
        {detailError ? (
          <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {detailError}
          </p>
        ) : null}
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Worksheet
            </dt>
            <dd className="mt-0.5 font-medium text-foreground">
              {detail?.worksheet?.name?.trim() || task.worksheet || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Task ID
            </dt>
            <dd className="mt-0.5 font-mono text-[#6366F1]">{task.code}</dd>
          </div>
        </dl>

        {/* Billing Types */}
        <div className="mt-5">
          <label className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Billing Types
          </label>
          <BillingTypeDropdown value={billingType} onChange={onBillingTypeChange} taskId={task.id} />
        </div>

        {/* Show billing item selector when VALUE_ITEM is selected */}
        {billingType === "VALUE_ITEM" && (
          <div className="mt-4">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-red-500">
              SELECT BILLING ITEM *
            </label>
            <BillingItemSelector taskId={task.id} />
          </div>
        )}

        {canEdit ? (
          <div className="mt-5">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Description
            </label>
            <textarea
              className="mt-1.5 min-h-[100px] w-full resize-y rounded-xl border border-border/60 bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground dark:border-white/10 break-words"
              placeholder="Add a description for this task…"
              value={draftDescription}
              onChange={(e) => setDraftDescription(e.target.value)}
              style={{ wordBreak: "break-word", overflowWrap: "break-word" }}
            />
          </div>
        ) : detail?.description?.trim() ? (
          <div className="mt-5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Description
            </p>
            <p className="mt-1.5 break-words whitespace-pre-wrap text-sm text-muted-foreground" style={{ overflowWrap: "break-word", wordBreak: "break-word" }}>
              {detail.description.trim()}
            </p>
          </div>
        ) : null}

        <div className="mt-5">
          <label className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Assignees
          </label>
          {canEdit ? (
            <AssigneeSearch
              teamMembers={teamMembers}
              selectedIds={draftAssigneeIds}
              onChange={setDraftAssigneeIds}
            />
          ) : (
            <div className="mt-1.5 space-y-1.5 rounded-xl border border-border/60 bg-background px-3 py-2 dark:border-white/10">
              <div className="flex items-center gap-2">
                <UserPlus className="size-4 shrink-0 text-muted-foreground" />
                <p className="text-xs font-medium text-muted-foreground">Assignees</p>
              </div>
              {detail?.assignees?.length ? (
                <ul className="space-y-1">
                  {detail.assignees.map((a) => (
                    <li key={a.userId} className="truncate text-sm text-foreground">
                      {assigneeDisplayName(a)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">None assigned</p>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 space-y-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Schedule
          </p>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">
              Start date
            </label>
            <input
              type="date"
              className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm text-foreground outline-none dark:border-white/10"
              value={draftStartDate}
              onChange={(e) => setDraftStartDate(e.target.value)}
              disabled={!canEdit}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">
              Due date
            </label>
            <input
              type="date"
              className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm text-foreground outline-none dark:border-white/10"
              value={draftDueDate}
              onChange={(e) => setDraftDueDate(e.target.value)}
              disabled={!canEdit}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold uppercase text-muted-foreground">
              End date
            </label>
            <div className="flex h-10 w-full items-center rounded-xl border border-border/60 bg-muted/40 px-3 text-sm text-muted-foreground dark:border-white/10">
              {draftEndDate
                ? new Date(draftEndDate).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
                : <span className="text-muted-foreground/50">Not set</span>}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-border/50 bg-background p-3 text-center dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Hours
            </p>
            <motion.p
              key={hoursTotal.toFixed(2)}
              className="mt-1 text-lg font-semibold tabular-nums"
              initial={{ opacity: 0.6, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {hoursTotal.toFixed(2)}
            </motion.p>
          </div>
          <div className="rounded-xl border border-border/50 bg-background p-3 text-center dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Value
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums">$0.00</p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {updateTaskMut.isError ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {apiErrorMessage(updateTaskMut.error)}
            </p>
          ) : null}
          {updateTaskMut.isPending ? (
            <p className="text-center text-xs text-muted-foreground">Saving…</p>
          ) : isDirty ? (
            <p className="text-center text-xs text-muted-foreground">Unsaved changes…</p>
          ) : updateTaskMut.isSuccess ? (
            <p className="text-center text-xs text-emerald-600 dark:text-emerald-400">✓ Saved</p>
          ) : null}
        </div>
      </aside>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this task?"
        description={
          <div className="space-y-2 text-sm text-muted-foreground">
            {taskTitleSummary ? (
              <p className="rounded-lg border border-border/50 bg-muted/40 px-3 py-2 text-foreground dark:border-white/10">
                {taskTitleSummary}
              </p>
            ) : null}
            <p>
              This task will be marked deleted and removed from your workspace.
              This action cannot be undone.
            </p>
          </div>
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteTaskMut.isPending}
        onConfirm={async () => {
          await deleteTaskMut.mutateAsync();
          onClose();
        }}
      />
    </>
  );
}

function DetailsTab({
  descriptionText,
  checklistItems,
  checklistDraft,
  onChecklistDraft,
  onAddChecklist,
  onToggleChecklist,
  onRemoveChecklist,
  onStartEditChecklist,
  onCancelEditChecklist,
  onSaveEditChecklist,
  editingChecklistId,
  editingChecklistText,
  onEditingChecklistText,
  deletingChecklistId,
  togglingChecklistId,
  isAddingChecklist,
  isUpdatingChecklist,
  isDeletingChecklist,
}: {
  descriptionText: string;
  checklistItems: TaskDetailChecklistItem[];
  checklistDraft: string;
  onChecklistDraft: (v: string) => void;
  onAddChecklist: () => void | Promise<void>;
  onToggleChecklist: (id: string, currentCompleted: boolean) => void | Promise<void>;
  onRemoveChecklist: (id: string) => void | Promise<void>;
  onStartEditChecklist: (id: string, currentText: string) => void;
  onCancelEditChecklist: () => void;
  onSaveEditChecklist: (id: string) => void | Promise<void>;
  editingChecklistId: string | null;
  editingChecklistText: string;
  onEditingChecklistText: (v: string) => void;
  deletingChecklistId: string | null;
  togglingChecklistId: string | null;
  isAddingChecklist: boolean;
  isUpdatingChecklist: boolean;
  isDeletingChecklist: boolean;
}) {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = React.useState(false);
  const descriptionRef = React.useRef<HTMLParagraphElement>(null);
  const [showReadMore, setShowReadMore] = React.useState(false);

  React.useEffect(() => {
    if (descriptionRef.current && descriptionText) {
      const lineHeight = parseFloat(getComputedStyle(descriptionRef.current).lineHeight);
      const height = descriptionRef.current.scrollHeight;
      const lines = height / lineHeight;
      setShowReadMore(lines > 3);
    }
  }, [descriptionText]);

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground">
          Description
        </p>
        {descriptionText ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-sm leading-relaxed text-foreground dark:border-white/10">
            <p 
              ref={descriptionRef}
              className={cn(
                "whitespace-pre-wrap break-words transition-all duration-300",
                !isDescriptionExpanded && showReadMore && "line-clamp-3"
              )} 
              style={{ overflowWrap: "break-word", wordBreak: "break-word" }}
            >
              {descriptionText}
            </p>
            {showReadMore && (
              <button
                type="button"
                onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                className="mt-2 text-xs font-medium text-[#6366F1] hover:text-[#5558E3] transition-colors"
              >
                {isDescriptionExpanded ? "Read Less" : "Read More..."}
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground dark:border-white/10">
            No description yet. Staff can add one from the sidebar.
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border/60 p-4 dark:border-white/10">
        <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          <CheckSquare className="size-4 text-[#6366F1]" />
          Checklist
        </div>
        <div className="mb-2 flex gap-2">
          <Input
            placeholder="Create checklist item…"
            className="h-10 flex-1 rounded-lg"
            value={checklistDraft}
            onChange={(e) => onChecklistDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onAddChecklist();
              }
            }}
            disabled={isAddingChecklist}
          />
          <Button
            type="button"
            size="sm"
            className="h-10 shrink-0 rounded-lg bg-[#6366F1] px-3 font-semibold uppercase tracking-wide text-white hover:bg-[#5558E3]"
            onClick={onAddChecklist}
            disabled={isAddingChecklist || !checklistDraft.trim()}
          >
            {isAddingChecklist ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "Add"
            )}
          </Button>
        </div>
        <ul className="space-y-1.5">
          <AnimatePresence initial={false}>
            {checklistItems.map((item) => {
              const isDeleting = deletingChecklistId === item.id;
              const isToggling = togglingChecklistId === item.id;
              const isEditing = editingChecklistId === item.id;
              const isItemBusy = isDeleting || (isToggling && isUpdatingChecklist) || (isEditing && isUpdatingChecklist);
              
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
                    "flex items-center gap-2 rounded-lg border border-border/50 bg-background/80 px-2 py-1.5 dark:border-white/10 transition-opacity",
                    isItemBusy && "opacity-60"
                  )}>
                    {isToggling ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-[#6366F1]" />
                    ) : (
                      <input
                        type="checkbox"
                        checked={item.isCompleted}
                        onChange={() => onToggleChecklist(item.id, item.isCompleted)}
                        className="size-4 shrink-0 accent-[#6366F1]"
                        disabled={isItemBusy || isAddingChecklist}
                      />
                    )}
                    {isEditing ? (
                      <>
                        <Input
                          value={editingChecklistText}
                          onChange={(e) => onEditingChecklistText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              onSaveEditChecklist(item.id);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              onCancelEditChecklist();
                            }
                          }}
                          className="h-7 min-w-0 flex-1 text-sm"
                          autoFocus
                          disabled={isUpdatingChecklist}
                        />
                        <button
                          type="button"
                          onClick={() => onSaveEditChecklist(item.id)}
                          className="shrink-0 rounded-md p-1 text-emerald-600 transition hover:bg-emerald-50 dark:hover:bg-emerald-950 disabled:opacity-50"
                          aria-label="Save"
                          disabled={isUpdatingChecklist || !editingChecklistText.trim()}
                        >
                          {isUpdatingChecklist ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={onCancelEditChecklist}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted disabled:opacity-50"
                          aria-label="Cancel"
                          disabled={isUpdatingChecklist}
                        >
                          <X className="size-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <span
                          className={cn(
                            "min-w-0 flex-1 text-sm",
                            item.isCompleted && "text-muted-foreground line-through",
                          )}
                        >
                          {item.text}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStartEditChecklist(item.id, item.text)}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-[#6366F1] disabled:opacity-50"
                          aria-label="Edit checklist item"
                          disabled={isItemBusy || isAddingChecklist}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveChecklist(item.id)}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-destructive disabled:opacity-50"
                          aria-label="Remove checklist item"
                          disabled={isItemBusy || isAddingChecklist}
                        >
                          {isDeleting ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {checklistItems.length === 0 ? (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            No checklist items yet.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function CommentBody({ text }: { text: string }) {
  const [expanded, setExpanded] = React.useState(false);
  const LIMIT = 160;
  const isLong = text.length > LIMIT;
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
      {isLong && !expanded ? `${text.slice(0, LIMIT).trimEnd()}…` : text}
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="ml-1.5 text-xs font-semibold text-[#6366F1] hover:underline"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </p>
  );
}

function CommentsTab({
  comments,
  isLoading,
  isPosting,
  postError,
  onPost,
}: {
  comments: TaskDetailComment[];
  isLoading: boolean;
  isPosting: boolean;
  postError: string | null;
  onPost: (body: string) => void | Promise<void>;
}) {
  const [draft, setDraft] = React.useState("");
  const [showSuccess, setShowSuccess] = React.useState(false);

  const submit = () => {
    void (async () => {
      const t = draft.trim();
      if (!t || isPosting) return;
      try {
        await Promise.resolve(onPost(t));
        setDraft("");
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      } catch {
        // Keep draft; error surfaces via postError from mutation
      }
    })();
  };

  const getInitials = (name: string) =>
    name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) +
      " · " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="flex min-h-[320px] flex-col gap-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <MessageSquare className="size-4 text-[#6366F1]" />
        <span className="text-sm font-semibold text-foreground">
          Comments
        </span>
        {comments.length > 0 && (
          <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-xs font-semibold text-[#6366F1]">
            {comments.length}
          </span>
        )}
      </div>

      {/* Feedback banners */}
      {showSuccess && (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          ✓ Comment added successfully.
        </p>
      )}
      {postError && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {postError}
        </p>
      )}

      {/* Comments list */}
      <div className="flex-1 space-y-3 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 py-12 text-center dark:border-white/10">
            <MessageSquare className="size-10 text-muted-foreground/30" />
            <p className="mt-3 text-sm font-medium text-muted-foreground">No comments yet</p>
            <p className="mt-1 text-xs text-muted-foreground/60">Be the first to leave a comment</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {comments.map((c, i) => {
              const author = commentAuthorLabel(c.user);
              const initials = getInitials(author);
              return (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, duration: 0.2 }}
                  className="flex items-start gap-3"
                >
                  {/* Avatar */}
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/15 text-[11px] font-bold text-[#6366F1]">
                    {initials}
                  </div>

                  {/* Bubble */}
                  <div className="min-w-0 flex-1">
                    <div className="rounded-xl rounded-tl-sm border border-border/60 bg-muted/30 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/5">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">{author}</span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">{formatTime(c.createdAt)}</span>
                      </div>
                      <CommentBody text={c.content} />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Input area */}
      <div className="rounded-xl border border-border/60 bg-background p-3 dark:border-white/10">
        <textarea
          className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          placeholder="Write a comment… (Enter to send, Shift+Enter for new line)"
          rows={3}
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
          <p className="text-[10px] text-muted-foreground">Enter to send · Shift+Enter for new line</p>
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 rounded-lg bg-[#6366F1] px-4 text-xs font-semibold text-white hover:bg-[#5558E3] disabled:opacity-50"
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
  const [dragOver, setDragOver] = React.useState(false);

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
    },
  });

  const onPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      await uploadMut.mutateAsync(file);
    } catch {
      // Surface below via mutation state
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    try {
      await uploadMut.mutateAsync(file);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(event) => void onPick(event)}
      />

      {/* ── Upload modal ── */}
      {showUploadModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowUploadModal(false)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border/60 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Upload File</h3>
              <button type="button" onClick={() => setShowUploadModal(false)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
                <X className="size-4" />
              </button>
            </div>

            {/* Drag & drop zone */}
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
                {uploadMut.isPending ? "Uploading…" : "Browse Files"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setShowUploadModal(false)}
                disabled={uploadMut.isPending}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span className="font-semibold dark:text-white">{taskTitle}</span>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            className="gap-1.5 rounded-lg bg-[#6366F1] text-white"
            onClick={() =>
              window.open("/file-center", "_blank", "noopener,noreferrer")
            }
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
          <p className="mt-3 text-sm font-medium text-muted-foreground">
            Empty: no attachments
          </p>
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
                  <p className="truncate text-sm font-semibold text-foreground">
                    {attachment.fileName}
                  </p>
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
                  title="Open / View"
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
    </div>
  );
}

function TimeEntriesTab({ 
  entries, 
  billingType,
  taskId,
}: { 
  entries: TimeEntryRow[]; 
  billingType?: "TIME_BASED" | "VALUE_ITEM" | "NO_BILLING";
  taskId: string;
}) {
  const billingLabel = billingType === "VALUE_ITEM" ? "Value Based" : billingType === "NO_BILLING" ? "No Billing" : "Time Based";
  const totalSec = entries.reduce((sum, e) => sum + e.durationSec, 0);
  const totalHours = totalSec / 3600;

  // Fetch task billing items
  const { data: taskBillingItems = [] } = useTaskBillingItems(taskId, billingType === "VALUE_ITEM");

  // Calculate value-based total
  const valueTotalAmount = taskBillingItems.reduce((sum, item) => sum + Number(item.total), 0);

  return (
    <div className="space-y-5">
      {/* Billing Summary header */}
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold dark:text-white">Billing Summary</h3>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-[#6366F1]">
            {billingType === "VALUE_ITEM" ? "$" : billingType === "NO_BILLING" ? "✕" : "⏱"}
          </span>
          Billing Mode: <span className="font-semibold text-foreground">{billingLabel}</span>
        </span>
      </div>

      {/* Time Entries */}
      {billingType !== "NO_BILLING" && (
        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <span className="text-[#6366F1]">⏱</span> Time Entries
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
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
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

      {/* Billing Amount */}
      <div>
        <h4 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <span className="text-emerald-600">$</span> Billing Amount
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
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/60 bg-background p-3 dark:border-white/10"
                  >
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          {item.billingItem?.name || "Billing Item"}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                        )}
                        <div className="mt-2 flex items-center gap-4 text-xs">
                          <span className="text-muted-foreground">
                            Qty: <span className="font-semibold text-foreground">{item.quantity}</span>
                          </span>
                          <span className="text-muted-foreground">
                            Rate: <span className="font-semibold text-foreground">${Number(item.unitPrice).toFixed(2)}</span>
                          </span>
                          {item.discount > 0 && (
                            <span className="text-muted-foreground">
                              Discount: <span className="font-semibold text-orange-600">-${Number(item.discount).toFixed(2)}</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold tabular-nums text-emerald-600">
                          ${Number(item.total).toFixed(2)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Tax: ${Number(item.tax).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Value Based Total</span>
                <span className="font-semibold tabular-nums">${valueTotalAmount.toFixed(2)}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Time Based Total</span>
              <span className="font-semibold tabular-nums">${(totalHours * 0).toFixed(2)}</span>
            </div>
          </div>
        )}

        <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 dark:border-emerald-500/20">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">Grand Total</span>
            <span className="text-xl font-bold tabular-nums text-emerald-600">
              ${billingType === "VALUE_ITEM" ? valueTotalAmount.toFixed(2) : "0.00"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SyncTab({ task, detail }: { task: PortalTask; detail: TaskDetailApi | undefined }) {
  const [recur, setRecur] = React.useState(false);
  const [lodge, setLodge] = React.useState(false);
  const [selectedLodgementId, setSelectedLodgementId] = React.useState("");
  
  const { data: lodgements = [], isLoading: lodgementsLoading } = useLodgementsQuery(true);
  
  // Recurring task state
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

  const updateRecurrenceMut = useUpdateTaskRecurrenceMutation();

  // Initialize from existing task data
  React.useEffect(() => {
    if (!detail) return;
    
    // Set lodgement
    setLodge(detail.isLodgement ?? false);
    if (detail.lodgementId) {
      setSelectedLodgementId(detail.lodgementId);
    }
    
    // Set recurring data if exists
    if (detail.isRecurring && detail.recurrenceRule) {
      const rule = detail.recurrenceRule as any;
      setRecur(true);
      
      if (rule.interval) setRecurringEvery(rule.interval);
      if (rule.frequency) {
        const freqMap: Record<string, "days" | "weeks" | "months" | "years"> = {
          daily: "days",
          weekly: "weeks",
          monthly: "months",
          yearly: "years",
        };
        setRecurringFrequency(freqMap[rule.frequency] || "days");
      }
      if (rule.startDate) setRecurringStartDate(rule.startDate);
      if (rule.createNewTask !== undefined) setCreateNewTaskOnRecur(rule.createNewTask);
      if (rule.updateStatusTo) {
        setUpdateStatusTo(true);
        setRecurringStatus(rule.updateStatusTo);
      }
      if (rule.endCondition) setEndCondition(rule.endCondition);
      if (rule.remaining) setOccurrences(rule.remaining);
      if (rule.endDate) setEndDate(rule.endDate);
    }
  }, [detail]);

  const handleUpdateRecurrence = async () => {
    if (!task?.id || isUpdatingRecurrence) return;
    
    // Use today's date if startDate is empty
    const effectiveStartDate = recurringStartDate || new Date().toISOString().split('T')[0];
    
    setIsUpdatingRecurrence(true);
    try {
      await updateRecurrenceMut.mutateAsync({
        taskId: task.id,
        isRecurring: recur,
        recurrenceRule: recur ? {
          frequency: recurringFrequency === "days" ? "daily" : 
                    recurringFrequency === "weeks" ? "weekly" :
                    recurringFrequency === "months" ? "monthly" : "yearly",
          interval: recurringEvery,
          startDate: effectiveStartDate,
          createNewTask: createNewTaskOnRecur,
          updateStatusTo: updateStatusTo ? recurringStatus : undefined,
          endCondition,
          ...(endCondition === "after_occurrences" ? { remaining: occurrences } : {}),
          ...(endDate ? { endDate } : {}),
        } : null,
      });
      
      setUpdateSuccess(true);
      setTimeout(() => setUpdateSuccess(false), 3000);
    } catch (error) {
      // Error handled by mutation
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
        isRecurring: recur, // Keep existing recurring state
        isLodgement: lodge,
        lodgementId: lodge && selectedLodgementId ? selectedLodgementId : undefined,
      });
      
      setLodgementUpdateSuccess(true);
      setTimeout(() => setLodgementUpdateSuccess(false), 3000);
    } catch (error) {
      // Error handled by mutation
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
        {/* Recurring Task Section */}
        <div className="flex flex-col rounded-xl border border-border/60 p-4 dark:border-white/10">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <RefreshCw className="size-4 text-[#6366F1]" />
                Recurring Task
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
            <div className="space-y-4 border-t border-border/50 pt-4 dark:border-white/10">
              {/* Frequency Section */}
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

              {/* Start Date */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Start Date</p>
                <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                  <svg className="size-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <input
                    type="date"
                    value={recurringStartDate}
                    onChange={(e) => setRecurringStartDate(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                </div>
              </div>

              {/* Options */}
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

              {/* End Condition */}
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">End Condition</p>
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
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">End Date (optional)</p>
                      <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                        <svg className="size-4 shrink-0 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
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
                      <svg className="size-4 shrink-0 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                    </div>
                  </div>
                )}
              </div>

              {/* Summary pill */}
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
                <span className="flex items-center gap-2"><RefreshCw className="size-3.5" />Update Recurrence</span>
              )}
            </Button>
          </div>
          {updateSuccess && <p className="mt-2 text-center text-xs text-emerald-600 dark:text-emerald-400">✓ Recurrence updated successfully</p>}
          {updateRecurrenceMut.isError && !isUpdatingRecurrence && <p className="mt-2 text-center text-xs text-destructive">Failed to update recurrence. Please try again.</p>}
        </div>

        {/* Lodgement Section */}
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
                  if (!e.target.checked) {
                    setSelectedLodgementId("");
                  }
                }}
              />
              <div className="peer h-6 w-11 rounded-full bg-gray-300 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-[#6366F1] peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#6366F1]/50 dark:bg-gray-700 dark:after:border-gray-600" />
            </label>
          </div>
          
          {lodge && (
            <div className="mt-4 space-y-3 border-t border-border/50 pt-4 dark:border-white/10">
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Select Lodgement</p>
                {lodgementsLoading ? (
                  <p className="text-xs text-muted-foreground">Loading lodgements…</p>
                ) : !lodgements || lodgements.length === 0 ? (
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
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  Updating...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Layers className="size-3.5" />
                  Update Lodgement
                </span>
              )}
            </Button>
          </div>
          {lodgementUpdateSuccess && (
            <p className="mt-2 text-center text-xs text-emerald-600 dark:text-emerald-400">
              ✓ Lodgement updated successfully
            </p>
          )}
          {updateRecurrenceMut.isError && !isUpdatingLodgement && (
            <p className="mt-2 text-center text-xs text-destructive">
              Failed to update lodgement. Please try again.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
