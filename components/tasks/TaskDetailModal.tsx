"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";
import type { TaskModalTabId } from "@/components/tasks/task-modal-types";
import {
  Calendar,
  CheckSquare,
  Cloud,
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
type SubtaskRow = { id: string; text: string; endDate: string };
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

function formatElapsed(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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

export function TaskDetailModal({
  task,
  open,
  onClose,
  initialTab = "details",
}: {
  task: PortalTask | null;
  open: boolean;
  onClose: () => void;
  initialTab?: TaskModalTabId;
}) {
  const [tab, setTab] = React.useState<TaskModalTabId>(initialTab);
  const [checklist, setChecklist] = React.useState<ChecklistRow[]>([]);
  const [subtasks, setSubtasks] = React.useState<SubtaskRow[]>([]);
  const [checklistDraft, setChecklistDraft] = React.useState("");
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [subtaskEndDate, setSubtaskEndDate] = React.useState("");
  const [trackingActive, setTrackingActive] = React.useState(false);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [timeEntries, setTimeEntries] = React.useState<TimeEntryRow[]>([]);
  const trackingStartedAt = React.useRef<number | null>(null);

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
    setElapsedSeconds(0);
    setTimeEntries([]);
    trackingStartedAt.current = null;
  }, [open, task]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const stopAndLog = React.useCallback(() => {
    if (!trackingStartedAt.current) return;
    const startMs = trackingStartedAt.current;
    const endMs = Date.now();
    const dur = Math.max(1, Math.round((endMs - startMs) / 1000));
    const startStr = new Date(startMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const endStr = new Date(endMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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
    setElapsedSeconds(0);
  }, []);

  const requestClose = React.useCallback(() => {
    if (trackingActive) {
      const ok = window.confirm("Timer is running. Stop tracking, save this session, and close?");
      if (!ok) return;
      stopAndLog();
    }
    onClose();
  }, [trackingActive, onClose, stopAndLog]);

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
    const t = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [trackingActive]);

  const toggleTracking = React.useCallback(() => {
    if (!trackingActive) {
      trackingStartedAt.current = Date.now();
      setElapsedSeconds(0);
      setTrackingActive(true);
      return;
    }
    stopAndLog();
  }, [trackingActive, stopAndLog]);

  const totalLoggedSeconds = React.useMemo(
    () => timeEntries.reduce((a, r) => a + r.durationSec, 0),
    [timeEntries]
  );
  const displayHours = (totalLoggedSeconds + (trackingActive ? elapsedSeconds : 0)) / 3600;

  if (!task) return null;

  return (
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
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <t.icon className="size-[18px]" strokeWidth={tab === t.id ? 2.25 : 1.75} />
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
                        <h2 id="task-modal-title" className="text-lg font-semibold leading-tight tracking-tight dark:text-white">
                          {task.title}
                        </h2>
                        <p className="mt-0.5 font-mono text-xs text-[#6366F1]">{task.code}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={requestClose}
                      className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      aria-label="Close"
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className="rounded-full border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-800 dark:text-sky-200"
                    >
                      <span className="mr-1.5 inline-block size-1.5 rounded-full bg-sky-500" />
                      {headerStatusLabel(task.status)}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="rounded-full border-violet-500/40 bg-violet-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-800 dark:text-violet-200"
                    >
                      <span className="mr-1.5 inline-block size-1.5 rounded-full bg-violet-600" />
                      {headerPriorityLabel(task.priority)}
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
                              ? { boxShadow: ["0 0 0 0 rgba(99,102,241,0.45)", "0 0 0 10px rgba(99,102,241,0)", "0 0 0 0 rgba(99,102,241,0.45)"] }
                              : {}
                          }
                          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <span className="relative flex size-2">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#6366F1] opacity-60" />
                            <span className="relative inline-flex size-2 rounded-full bg-[#6366F1]" />
                          </span>
                          Live
                        </motion.span>
                        <motion.span
                          key={elapsedSeconds}
                          className="min-w-[4.5rem] tabular-nums text-lg font-bold tracking-tight text-foreground dark:text-white"
                          initial={{ scale: 1.02, opacity: 0.85 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: "spring", stiffness: 500, damping: 28 }}
                        >
                          {formatElapsed(elapsedSeconds)}
                        </motion.span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 rounded-lg border-red-500/40 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
                          onClick={toggleTracking}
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
                        onClick={toggleTracking}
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
                          checklist={checklist}
                          checklistDraft={checklistDraft}
                          onChecklistDraft={setChecklistDraft}
                          onAddChecklist={() => {
                            const t = checklistDraft.trim();
                            if (!t) return;
                            setChecklist((c) => [...c, { id: uid(), text: t, done: false }]);
                            setChecklistDraft("");
                          }}
                          onToggleChecklist={(id) =>
                            setChecklist((c) => c.map((x) => (x.id === id ? { ...x, done: !x.done } : x)))
                          }
                          onRemoveChecklist={(id) => setChecklist((c) => c.filter((x) => x.id !== id))}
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
                              { id: uid(), text: t, endDate: subtaskEndDate || "—" },
                            ]);
                            setSubtaskDraft("");
                            setSubtaskEndDate("");
                          }}
                          onRemoveSubtask={(id) => setSubtasks((s) => s.filter((x) => x.id !== id))}
                        />
                      )}
                      {tab === "comments" && <CommentsTab />}
                      {tab === "attachments" && <AttachmentsTab task={task} />}
                      {tab === "time" && <TimeEntriesTab entries={timeEntries} />}
                      {tab === "sync" && <SyncTab />}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <TaskMetaSidebar task={task} hoursTotal={displayHours} onClose={requestClose} />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function TaskMetaSidebar({
  task,
  hoursTotal,
  onClose,
}: {
  task: PortalTask;
  hoursTotal: number;
  onClose: () => void;
}) {
  return (
    <aside className="relative w-full shrink-0 border-t border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-neutral-900/80 md:w-[280px] md:border-l md:border-t-0">
      <button
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition hover:border-border hover:bg-muted hover:text-foreground"
        aria-label="Close"
      >
        <X className="size-4" />
      </button>
      <p className="pr-10 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Project details</p>
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Workspace</dt>
          <dd className="mt-0.5 font-medium text-foreground dark:text-white">Jennifer Copeland</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Worksheet</dt>
          <dd className="mt-0.5 font-medium">{task.worksheet}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Task ID</dt>
          <dd className="mt-0.5 font-mono text-[#6366F1]">{task.code}</dd>
        </div>
      </dl>

      <div className="mt-5">
        <label className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Assignees</label>
        <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2 dark:border-white/10">
          <UserPlus className="size-4 text-muted-foreground" />
          <select className="w-full bg-transparent text-sm outline-none">
            <option>Select assignee</option>
            <option>You</option>
            <option>Team QA</option>
          </select>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Time</p>
        <div>
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">Start date</label>
          <button
            type="button"
            className="mt-1 flex w-full items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2 text-left text-sm text-muted-foreground dark:border-white/10"
          >
            <Calendar className="size-4 shrink-0" />
            Set deadline
          </button>
        </div>
        <div>
          <label className="text-[10px] font-semibold uppercase text-muted-foreground">End date</label>
          <button
            type="button"
            className="mt-1 flex w-full items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/5 px-3 py-2 text-left text-sm text-muted-foreground dark:border-red-500/40"
          >
            <Calendar className="size-4 shrink-0 text-red-500/80" />
            Set deadline
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-border/50 bg-background p-3 text-center dark:border-white/10">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Hours</p>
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
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Value</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">$0.00</p>
        </div>
      </div>
    </aside>
  );
}

function DetailsTab({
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
}: {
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
}) {
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground">Description</p>
        <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground dark:border-white/10">
          No description provided in manifest.
        </div>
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
                    <span className={cn("min-w-0 flex-1 text-sm", row.done && "text-muted-foreground line-through")}>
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
            <p className="mt-2 text-center text-xs text-muted-foreground">No checklist items yet.</p>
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
            <span className="shrink-0 font-semibold uppercase text-muted-foreground">End date</span>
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
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-lg border border-border/50 bg-background/80 px-3 py-2 text-sm dark:border-white/10"
                >
                  <span className="min-w-0 truncate font-medium">{t.text}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{t.endDate}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveSubtask(t.id)}
                    className="shrink-0 justify-self-end rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label="Remove subtask"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {subtasks.length === 0 ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">No subtasks yet.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CommentsTab() {
  return (
    <div className="flex min-h-[320px] flex-col">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="size-2 rounded-full bg-[#6366F1]" />
        Comments (0)
      </div>
      <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/60 py-12 text-center dark:border-white/10">
        <MessageSquare className="size-12 text-muted-foreground/40" />
        <p className="mt-3 text-sm font-medium text-muted-foreground">Feed empty: awaiting data</p>
      </div>
      <div className="mt-4 flex gap-2">
        <textarea
          className="min-h-[80px] flex-1 resize-none rounded-xl border border-border/60 bg-background px-3 py-2 text-sm outline-none ring-[#6366F1]/0 transition focus:border-[#6366F1]/50 focus:ring-2 focus:ring-[#6366F1]/20 dark:border-white/10"
          placeholder="Broadcast a message… (Shift+Enter for new line)"
        />
        <Button type="button" size="icon" className="size-11 shrink-0 rounded-full bg-[#6366F1] hover:bg-[#5558E3]">
          <Send className="size-4 text-white" />
        </Button>
      </div>
    </div>
  );
}

function AttachmentsTab({ task }: { task: PortalTask }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span className="font-semibold dark:text-white">{task.title}</span>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" className="gap-1.5 rounded-lg bg-[#6366F1] text-white">
            <Cloud className="size-4" />
            File center
          </Button>
          <Button type="button" variant="outline" size="sm" className="rounded-lg">
            Upload file
          </Button>
        </div>
      </div>
      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border/60 dark:border-white/10">
        <Paperclip className="size-12 text-muted-foreground/35" />
        <p className="mt-3 text-sm font-medium text-muted-foreground">Empty: no attachments</p>
      </div>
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
                <td colSpan={7} className="px-3 py-10 text-center text-sm text-muted-foreground">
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
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.start}</td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.end}</td>
                  <td className="px-3 py-2 tabular-nums">{formatDurationShort(row.durationSec)}</td>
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
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Recurrence & lodgement</span>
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
          <Button type="button" className="mt-4 w-full rounded-lg bg-[#6366F1] font-semibold uppercase tracking-wide text-white hover:bg-[#5558E3]">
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
          <Button type="button" className="mt-4 w-full rounded-lg bg-[#6366F1] font-semibold uppercase tracking-wide text-white hover:bg-[#5558E3]">
            Update lodgement
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Hours trend</p>
        <p className="mt-1 text-xs text-muted-foreground">Preview — connect time entries for live chart</p>
        <div className="mt-3 h-[120px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendDemo} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="syncArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "currentColor" }} className="text-muted-foreground" />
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
