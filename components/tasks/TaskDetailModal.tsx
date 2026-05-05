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
  Download,
  Eye,
  FileText,
  Grid3x3,
  Layers,
  MessageSquare,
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
} from "@/hooks/use-task-detail";
import type { TeamMemberRow } from "@/hooks/use-team-members";
import { AlertDialog, ConfirmDialog } from "@/components/common/AppDialog";
import { PORTAL_ACTIVE_TASK_TIMER_KEY } from "@/lib/active-task-timer";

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
type SubtaskRow = { id: string; text: string; endDate: string; done?: boolean };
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
  return (
    u?.fullName?.trim() ||
    [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim() ||
    u?.email ||
    a.userId.slice(0, 8)
  );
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
): TimeEntryRow[] {
  if (!rows?.length) return [];
  return rows.map((r) => {
    const start = new Date(r.startTime);
    const end = r.endTime ? new Date(r.endTime) : start;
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
      status: "Logged",
    };
  });
}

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
  const [checklist, setChecklist] = React.useState<ChecklistRow[]>([]);
  const [subtasks, setSubtasks] = React.useState<SubtaskRow[]>([]);
  const [checklistDraft, setChecklistDraft] = React.useState("");
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [subtaskEndDate, setSubtaskEndDate] = React.useState("");
  const [trackingActive, setTrackingActive] = React.useState(false);
  /** Drives re-renders so elapsed time stays accurate when the tab is backgrounded (Date.now() delta). */
  const [timerTick, setTimerTick] = React.useState(0);
  const [timeEntries, setTimeEntries] = React.useState<TimeEntryRow[]>([]);
  const trackingStartedAt = React.useRef<number | null>(null);
  const localTimerOnly = React.useRef(false);
  const [closeDialog, setCloseDialog] = React.useState<
    null | "background" | "stop-local"
  >(null);
  const [timerAlert, setTimerAlert] = React.useState<string | null>(null);

  const detailQuery = useTaskDetailQuery(
    task?.id ?? null,
    Boolean(open && task?.id),
  );
  const detail = detailQuery.data;
  /** Prefer API detail so title stays correct after create / refetch. */
  const mergedTaskTitle = task ? (detail?.title ?? task.title) : "";
  const startTimerMut = useStartTaskTimerMutation();
  const stopTimerMut = useStopTaskTimerMutation();
  const addCommentMut = useAddTaskCommentMutation();
  const [liveElapsedSeconds, setLiveElapsedSeconds] = React.useState(0);

  React.useEffect(() => {
    if (!trackingActive || trackingStartedAt.current == null) {
      setLiveElapsedSeconds(0);
      return;
    }
    setLiveElapsedSeconds(
      Math.max(0, Math.floor((Date.now() - trackingStartedAt.current) / 1000)),
    );
  }, [trackingActive, timerTick]);

  React.useEffect(() => {
    if (open && task) setTab(initialTab);
  }, [open, task, initialTab]);

  React.useEffect(() => {
    if (!open || !task) return;
    setChecklist([]);
    setSubtasks([]);
    setChecklistDraft("");
    setSubtaskDraft("");
    setSubtaskEndDate("");
    setTrackingActive(false);
    setTimerTick(0);
    setTimeEntries([]);
    trackingStartedAt.current = null;
    localTimerOnly.current = false;
  }, [open, task]);

  React.useEffect(() => {
    if (!detail || !task || detail.id !== task.id) return;
    setTimeEntries(mapServerTimeEntries(detail.timeEntries));
    if (localTimerOnly.current) return;
    if (detail.timerStartedAt) {
      const start = new Date(detail.timerStartedAt).getTime();
      trackingStartedAt.current = start;
      setTrackingActive(true);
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
      setTrackingActive(false);
      trackingStartedAt.current = null;
      try {
        window.localStorage.removeItem(PORTAL_ACTIVE_TASK_TIMER_KEY);
      } catch {
        // ignore storage issues
      }
    }
  }, [detail, task, mergedTaskTitle]);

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
    if (!trackingActive) return;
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
  }, [trackingActive]);

  const toggleTracking = React.useCallback(async () => {
    if (!task?.id) return;
    if (!trackingActive) {
      try {
        const data = await startTimerMut.mutateAsync(task.id);
        localTimerOnly.current = false;
        const startMs = timerStartedAtMsFromApi(data);
        if (startMs != null) {
          trackingStartedAt.current = startMs;
          setTrackingActive(true);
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
      }
      return;
    }
    try {
      await stopTimerMut.mutateAsync(task.id);
    } catch (e) {
      setTimerAlert(apiErrorMessage(e));
    }
  }, [
    task,
    mergedTaskTitle,
    trackingActive,
    startTimerMut,
    stopTimerMut,
    stopAndLogLocal,
    detailQuery,
  ]);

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
              <nav className="flex shrink-0 flex-row items-center justify-center gap-1 border-b border-border/60 bg-muted/30 px-2 py-2 md:w-[56px] md:flex-col md:border-b-0 md:border-r md:py-4 dark:border-white/10">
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
                      <Badge
                        variant="outline"
                        className="rounded-full border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-800 dark:text-sky-200"
                      >
                        <span className="mr-1.5 inline-block size-1.5 rounded-full bg-sky-500" />
                        {headerStatusLabel(displayStatus)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="rounded-full border-violet-500/40 bg-violet-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800 dark:text-violet-200"
                      >
                        <span className="mr-1.5 inline-block size-1.5 rounded-full bg-violet-600" />
                        {headerPriorityLabel(displayPriority)}
                      </Badge>
                      {trackingActive ? (
                        <motion.div
                          layout
                          className="flex flex-wrap items-center gap-2"
                          initial={false}
                          animate={{ opacity: 1 }}
                        >
                          <motion.span
                            className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/40 bg-[#6366F1]/10 px-3 py-1 text-xs font-semibold text-[#6366F1] dark:text-indigo-200"
                            animate={
                              trackingActive
                                ? {
                                    boxShadow: [
                                      "0 0 0 0 rgba(99,102,241,0.45)",
                                      "0 0 0 10px rgba(99,102,241,0)",
                                      "0 0 0 0 rgba(99,102,241,0.45)",
                                    ],
                                  }
                                : {}
                            }
                            transition={{
                              duration: 1.8,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          >
                            <span className="relative flex size-2">
                              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#6366F1] opacity-60" />
                              <span className="relative inline-flex size-2 rounded-full bg-[#6366F1]" />
                            </span>
                            Live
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
                            className="h-8 gap-1.5 rounded-lg border-red-500/40 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                            disabled={
                              startTimerMut.isPending || stopTimerMut.isPending
                            }
                            onClick={() => void toggleTracking()}
                          >
                            <Square className="size-3 fill-current" />
                            Stop & log
                          </Button>
                        </motion.div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 rounded-lg text-xs font-semibold"
                          disabled={
                            startTimerMut.isPending || stopTimerMut.isPending
                          }
                          onClick={() => void toggleTracking()}
                        >
                          <Play className="size-3.5" />
                          Start tracking
                        </Button>
                      )}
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
                          <DetailsTab
                            descriptionText={detail?.description?.trim() ?? ""}
                            checklist={checklist}
                            checklistDraft={checklistDraft}
                            onChecklistDraft={setChecklistDraft}
                            onAddChecklist={() => {
                              const t = checklistDraft.trim();
                              if (!t) return;
                              setChecklist((c) => [
                                ...c,
                                { id: uid(), text: t, done: false },
                              ]);
                              setChecklistDraft("");
                            }}
                            onToggleChecklist={(id) =>
                              setChecklist((c) =>
                                c.map((x) =>
                                  x.id === id ? { ...x, done: !x.done } : x,
                                ),
                              )
                            }
                            onRemoveChecklist={(id) =>
                              setChecklist((c) => c.filter((x) => x.id !== id))
                            }
                            subtasks={subtasks}
                            subtaskDraft={subtaskDraft}
                            onSubtaskDraft={setSubtaskDraft}
                            subtaskEndDate={subtaskEndDate}
                            onSubtaskEndDate={setSubtaskEndDate}
                            onAddSubtask={() => {
                              const t = subtaskDraft.trim();
                              if (!t) return;
                              setSubtasks((s) => [
                                ...s,
                                {
                                  id: uid(),
                                  text: t,
                                  endDate: subtaskEndDate || "—",
                                },
                              ]);
                              setSubtaskDraft("");
                              setSubtaskEndDate("");
                            }}
                            onRemoveSubtask={(id) =>
                              setSubtasks((s) => s.filter((x) => x.id !== id))
                            }
                            onToggleSubtask={(id) =>
                              setSubtasks((s) =>
                                s.map((x) =>
                                  x.id === id ? { ...x, done: !x.done } : x,
                                ),
                              )
                            }
                          />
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
                          <TimeEntriesTab entries={timeEntries} />
                        )}
                        {tab === "sync" && <SyncTab />}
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

  const getLabel = (m: TeamMemberRow) => m.fullName?.trim() || m.email || m.id;
  const getInitials = (m: TeamMemberRow) => getLabel(m).slice(0, 2).toUpperCase();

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
        <div className="mt-2 space-y-1.5">
          {selectedIds.map((id) => {
            const m = eligible.find((x) => x.id === id);
            if (!m) return null;
            const label = getLabel(m);
            const initials = getInitials(m);
            return (
              <div key={id} className="flex items-center gap-2.5 rounded-xl border border-border/50 bg-background px-3 py-2 dark:border-white/10">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#6366F1] text-xs font-bold text-white">
                  {initials}
                </div>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{label}</span>
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:text-destructive"
                  aria-label={`Remove ${label}`}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            );
          })}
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
}: {
  task: PortalTask;
  hoursTotal: number;
  onClose: () => void;
  detail?: import("@/hooks/use-task-detail").TaskDetailApi | undefined;
  detailLoading: boolean;
  detailError: string | null;
  role?: string;
  teamMembers: TeamMemberRow[];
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

  const [draftStatus, setDraftStatus] = React.useState<string>("");
  const [draftPriority, setDraftPriority] = React.useState<string>("");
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
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition hover:border-border hover:bg-muted hover:text-foreground"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>
        <p className="pr-10 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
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
        {canEdit ? (
          <div className="mt-5">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Description
            </label>
            <textarea
              className="mt-1.5 min-h-[100px] w-full resize-y rounded-xl border border-border/60 bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground dark:border-white/10"
              placeholder="Add a description for this task…"
              value={draftDescription}
              onChange={(e) => setDraftDescription(e.target.value)}
            />
          </div>
        ) : detail?.description?.trim() ? (
          <div className="mt-5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Description
            </p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">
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
              End date
            </label>
            <input
              type="date"
              className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm text-foreground outline-none dark:border-white/10"
              value={draftEndDate}
              onChange={(e) => setDraftEndDate(e.target.value)}
              disabled={!canEdit}
            />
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
          <div className="space-y-1">
            <label className="flex items-center justify-between text-[10px] font-semibold uppercase text-muted-foreground">
              Status
            </label>
            <select
              className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none dark:border-white/10"
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value)}
            >
              <option value="TODO">Pending</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="REVIEW">Review</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          {canEdit ? (
            <div className="space-y-1">
              <label className="flex items-center justify-between text-[10px] font-semibold uppercase text-muted-foreground">
                Priority
              </label>
              <select
                className="h-10 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none dark:border-white/10"
                value={draftPriority}
                onChange={(e) => setDraftPriority(e.target.value)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          ) : null}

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
  checklist,
  checklistDraft,
  onChecklistDraft,
  onAddChecklist,
  onToggleChecklist,
  onRemoveChecklist,
  subtasks,
  subtaskDraft,
  onSubtaskDraft,
  subtaskEndDate,
  onSubtaskEndDate,
  onAddSubtask,
  onRemoveSubtask,
  onToggleSubtask,
}: {
  descriptionText: string;
  checklist: ChecklistRow[];
  checklistDraft: string;
  onChecklistDraft: (v: string) => void;
  onAddChecklist: () => void;
  onToggleChecklist: (id: string) => void;
  onRemoveChecklist: (id: string) => void;
  subtasks: SubtaskRow[];
  subtaskDraft: string;
  onSubtaskDraft: (v: string) => void;
  subtaskEndDate: string;
  onSubtaskEndDate: (v: string) => void;
  onAddSubtask: () => void;
  onRemoveSubtask: (id: string) => void;
  onToggleSubtask: (id: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground">
          Description
        </p>
        {descriptionText ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-sm leading-relaxed text-foreground dark:border-white/10">
            <p className="whitespace-pre-wrap">{descriptionText}</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground dark:border-white/10">
            No description yet. Staff can add one from the sidebar.
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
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
            />
            <Button
              type="button"
              size="sm"
              className="h-10 shrink-0 rounded-lg bg-[#6366F1] px-3 font-semibold uppercase tracking-wide text-white hover:bg-[#5558E3]"
              onClick={onAddChecklist}
            >
              Add
            </Button>
          </div>
          <ul className="space-y-1.5">
            <AnimatePresence initial={false}>
              {checklist.map((row) => (
                <motion.li
                  key={row.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/80 px-2 py-1.5 dark:border-white/10">
                    <input
                      type="checkbox"
                      checked={row.done}
                      onChange={() => onToggleChecklist(row.id)}
                      className="size-4 shrink-0 accent-[#6366F1]"
                    />
                    <span
                      className={cn(
                        "min-w-0 flex-1 text-sm",
                        row.done && "text-muted-foreground line-through",
                      )}
                    >
                      {row.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveChecklist(row.id)}
                      className="shrink-0 rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-destructive"
                      aria-label="Remove checklist item"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {checklist.length === 0 ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              No checklist items yet.
            </p>
          ) : null}
        </div>
        <div className="rounded-xl border border-border/60 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            <Grid3x3 className="size-4 text-[#6366F1]" />
            Subtask
          </div>
          <Input
            placeholder="Create sub task…"
            className="mb-2 h-10 rounded-lg"
            value={subtaskDraft}
            onChange={(e) => onSubtaskDraft(e.target.value)}
          />
          <label className="mb-2 flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 text-xs dark:border-white/10">
            <span className="shrink-0 font-semibold uppercase text-muted-foreground">
              End date
            </span>
            <input
              type="date"
              className="min-w-0 flex-1 bg-transparent text-foreground outline-none dark:text-white"
              value={subtaskEndDate}
              onChange={(e) => onSubtaskEndDate(e.target.value)}
            />
          </label>
          <Button
            type="button"
            size="sm"
            className="w-full rounded-lg bg-[#6366F1] font-semibold text-white hover:bg-[#5558E3]"
            onClick={onAddSubtask}
            disabled={!subtaskDraft.trim() || !subtaskEndDate}
          >
            Create sub task
          </Button>
          <ul className="mt-3 space-y-1.5">
            <AnimatePresence initial={false}>
              {subtasks.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-2 rounded-lg border border-border/50 bg-background/80 px-2 py-1.5 text-sm dark:border-white/10"
                >
                  <input
                    type="checkbox"
                    checked={t.done ?? false}
                    onChange={() => onToggleSubtask(t.id)}
                    className="size-4 shrink-0 accent-[#6366F1]"
                  />
                  <span className={cn("min-w-0 flex-1 truncate font-medium", t.done && "text-muted-foreground line-through")}>{t.text}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {t.endDate}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveSubtask(t.id)}
                    className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label="Remove subtask"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {subtasks.length === 0 ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              No subtasks yet.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CommentBody({ text }: { text: string }) {
  const [expanded, setExpanded] = React.useState(false);
  const LIMIT = 160;
  const isLong = text.length > LIMIT;
  return (
    <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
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
  return (
    <div className="flex min-h-[320px] flex-col">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="size-2 rounded-full bg-[#6366F1]" />
        Comments ({comments.length})
      </div>
      {showSuccess ? (
        <p className="mb-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          ✓ Comment added successfully.
        </p>
      ) : null}
      {postError ? (
        <p className="mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {postError}
        </p>
      ) : null}
      <div className="min-h-[200px] flex-1 space-y-3 overflow-y-auto rounded-xl border border-border/60 p-3 dark:border-white/10">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading comments…</p>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <MessageSquare className="size-12 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium text-muted-foreground">
              No comments yet
            </p>
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className="rounded-lg border border-border/50 bg-muted/10 px-3 py-2 text-sm dark:border-white/10"
            >
              <p className="text-xs font-semibold text-foreground">
                {commentAuthorLabel(c.user)}
              </p>
              <CommentBody text={c.content} />
              <p className="mt-1 text-[10px] text-muted-foreground">
                {new Date(c.createdAt).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
      <div className="mt-4 flex gap-2">
        <textarea
          className="min-h-[80px] flex-1 resize-none rounded-xl border border-border/60 bg-background px-3 py-2 text-sm outline-none ring-[#6366F1]/0 transition focus:border-[#6366F1]/50 focus:ring-2 focus:ring-[#6366F1]/20 dark:border-white/10"
          placeholder="Write a comment…"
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
        <Button
          type="button"
          size="icon"
          className="size-11 shrink-0 rounded-full bg-[#6366F1] hover:bg-[#5558E3]"
          disabled={isPosting || !draft.trim()}
          onClick={submit}
        >
          <Send className="size-4 text-white" />
        </Button>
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

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(event) => void onPick(event)}
      />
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
            onClick={() => fileInputRef.current?.click()}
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
                  rel="noreferrer"
                  title="Open / View"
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

function TimeEntriesTab({ entries }: { entries: TimeEntryRow[] }) {
  return (
    <div>
      <h3 className="text-base font-semibold dark:text-white">Time entries</h3>
      <div className="mt-3 overflow-hidden rounded-xl border border-border/60 dark:border-white/10">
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
                <td
                  colSpan={7}
                  className="px-3 py-10 text-center text-sm text-muted-foreground"
                >
                  No time entries found — start tracking to log time.
                </td>
              </tr>
            ) : (
              entries.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-border/40 transition-colors hover:bg-muted/30 dark:border-white/5"
                >
                  <td className="px-3 py-2 font-medium">{row.user}</td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    {row.start}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    {row.end}
                  </td>
                  <td className="px-3 py-2">
                    <span className="tabular-nums">
                      {formatDurationShort(row.durationSec)}
                    </span>
                  </td>
                  <td className="px-3 py-2">{row.billable}</td>
                  <td className="px-3 py-2">{row.amount}</td>
                  <td className="px-3 py-2">
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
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
  );
}

const trendDemo = [
  { d: "M", v: 2 },
  { d: "T", v: 5 },
  { d: "W", v: 3 },
  { d: "T", v: 8 },
  { d: "F", v: 6 },
];

function SyncTab() {
  const [recur, setRecur] = React.useState(false);
  const [lodge, setLodge] = React.useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border/60 dark:bg-white/10" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Recurrence & lodgement
        </span>
        <div className="h-px flex-1 bg-border/60 dark:bg-white/10" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border/60 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <RefreshCw className="size-4 text-[#6366F1]" />
            Recurring task
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Enable recurrence</span>
            <input
              type="checkbox"
              checked={recur}
              onChange={(e) => setRecur(e.target.checked)}
              className="size-4 accent-[#6366F1]"
            />
          </label>
          <Button
            type="button"
            className="mt-4 w-full rounded-lg bg-[#6366F1] font-semibold uppercase tracking-wide text-white hover:bg-[#5558E3]"
          >
            Update recurrence
          </Button>
        </div>
        <div className="rounded-xl border border-border/60 p-4 dark:border-white/10">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Layers className="size-4 text-[#6366F1]" />
            Lodgement context
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Is lodgement?</span>
            <input
              type="checkbox"
              checked={lodge}
              onChange={(e) => setLodge(e.target.checked)}
              className="size-4 accent-[#6366F1]"
            />
          </label>
          <Button
            type="button"
            className="mt-4 w-full rounded-lg bg-[#6366F1] font-semibold uppercase tracking-wide text-white hover:bg-[#5558E3]"
          >
            Update lodgement
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Hours trend
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Preview — connect time entries for live chart
        </p>
        <div className="mt-3 h-[120px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={trendDemo}
              margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="syncArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="d"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "currentColor" }}
                className="text-muted-foreground"
              />
              <YAxis hide domain={[0, "dataMax + 2"]} />
              <Area
                type="monotone"
                dataKey="v"
                stroke="#6366F1"
                strokeWidth={2}
                fill="url(#syncArea)"
                isAnimationActive
                animationDuration={800}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
