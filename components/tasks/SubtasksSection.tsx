"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  Grid3x3,
  Loader2,
  Trash2,
  Calendar,
  ChevronDown,
  User,
} from "lucide-react";
import {
  useCreateSubtaskMutation,
  useUpdateSubtaskMutation,
  useDeleteSubtaskMutation,
  type Subtask,
  type SubtaskPriority,
} from "@/hooks/use-subtasks";
import { apiErrorMessage } from "@/lib/api-client";
import type { TeamMemberRow } from "@/hooks/use-team-members";
import { AssigneeDropdown } from "@/components/common/AssigneeDropdown";

const PRIORITY_OPTIONS: { value: SubtaskPriority; label: string; dot: string; bg: string; text: string; border: string }[] = [
  { value: "LOW", label: "Low", dot: "bg-slate-400", bg: "bg-slate-500/10", text: "text-slate-700 dark:text-slate-300", border: "border-slate-400/40" },
  { value: "MEDIUM", label: "Medium", dot: "bg-sky-500", bg: "bg-sky-500/10", text: "text-sky-800 dark:text-sky-200", border: "border-sky-500/40" },
  { value: "HIGH", label: "High", dot: "bg-orange-500", bg: "bg-orange-500/10", text: "text-orange-800 dark:text-orange-200", border: "border-orange-500/40" },
  { value: "URGENT", label: "Urgent", dot: "bg-red-600", bg: "bg-red-500/10", text: "text-red-800 dark:text-red-200", border: "border-red-500/40" },
];

function PriorityDropdown({
  value,
  onChange,
  disabled,
}: {
  value: SubtaskPriority;
  onChange: (v: SubtaskPriority) => void;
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

  const current = PRIORITY_OPTIONS.find((o) => o.value === value) ?? PRIORITY_OPTIONS[1];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50",
          current.bg, current.text, current.border,
        )}
      >
        <span className={cn("inline-block size-1.5 rounded-full", current.dot)} />
        {current.label}
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-50 min-w-30 overflow-hidden rounded-xl border border-border/60 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900">
          {PRIORITY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={cn(
                "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60",
                value === opt.value && "bg-[#6366F1]/5",
              )}
            >
              <span className={cn("inline-block size-2 shrink-0 rounded-full", opt.dot)} />
              <span className={cn("font-medium", value === opt.value && "font-semibold text-[#6366F1]")}>
                {opt.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SubtasksSection({
  taskId,
  subtasks,
  teamMembers,
  onRefetch,
}: {
  taskId: string;
  subtasks: Subtask[];
  teamMembers: TeamMemberRow[];
  onRefetch?: () => void;
}) {
  const [isCreating, setIsCreating] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [priority, setPriority] = React.useState<SubtaskPriority>("MEDIUM");
  const [assignedToIds, setAssignedToIds] = React.useState<string[]>([]);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState("");
  const [editingDueDate, setEditingDueDate] = React.useState("");
  const [editingPriority, setEditingPriority] = React.useState<SubtaskPriority>("MEDIUM");
  const [editingAssignedToIds, setEditingAssignedToIds] = React.useState<string[]>([]);

  const createMutation = useCreateSubtaskMutation();
  const updateMutation = useUpdateSubtaskMutation();
  const deleteMutation = useDeleteSubtaskMutation();

  // Set default due date to today
  React.useEffect(() => {
    if (!dueDate) {
      const today = new Date().toISOString().split('T')[0];
      setDueDate(today);
    }
  }, [dueDate]);

  const handleCreate = async () => {
    if (!title.trim()) return;

    try {
      await createMutation.mutateAsync({
        taskId,
        title: title.trim(),
        dueDate: dueDate || undefined,
        priority,
        assignedToIds: assignedToIds.length > 0 ? assignedToIds : undefined,
      });

      // Reset form
      setTitle("");
      setDueDate(new Date().toISOString().split('T')[0]);
      setPriority("MEDIUM");
      setAssignedToIds([]);
      setIsCreating(false);
      onRefetch?.();
    } catch (error) {
      console.error("Failed to create subtask:", error);
    }
  };

  const handleEdit = (subtask: Subtask) => {
    setEditingId(subtask.id);
    setEditingTitle(subtask.title);
    setEditingDueDate(subtask.dueDate ? subtask.dueDate.split('T')[0] : "");
    setEditingPriority(subtask.priority);
    setEditingAssignedToIds(subtask.assignees.map(a => a.user.id));
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editingTitle.trim()) return;

    try {
      await updateMutation.mutateAsync({
        taskId,
        subtaskId: editingId,
        title: editingTitle.trim(),
        dueDate: editingDueDate || undefined,
        priority: editingPriority,
        assignedToIds: editingAssignedToIds,
      });

      setEditingId(null);
      onRefetch?.();
    } catch (error) {
      console.error("Failed to update subtask:", error);
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingTitle("");
    setEditingDueDate("");
    setEditingPriority("MEDIUM");
    setEditingAssignedToIds([]);
  };

  const handleToggleComplete = async (subtask: Subtask) => {
    try {
      await updateMutation.mutateAsync({
        taskId,
        subtaskId: subtask.id,
        isComplete: !subtask.isComplete,
      });
      onRefetch?.();
    } catch (error) {
      console.error("Failed to toggle subtask:", error);
    }
  };

  const handleDelete = async (subtaskId: string) => {
    try {
      await deleteMutation.mutateAsync({ taskId, subtaskId });
      onRefetch?.();
    } catch (error) {
      console.error("Failed to delete subtask:", error);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    const date = new Date(dateStr);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const getAssigneeLabel = (assignees: Subtask['assignees']) => {
    if (assignees.length === 0) return "Unassigned";
    if (assignees.length === 1) {
      const user = assignees[0].user;
      return user.fullName || `${user.firstName} ${user.lastName}`.trim() || user.email;
    }
    return `${assignees.length} assignees`;
  };

  return (
    <div className="rounded-xl border border-border/60 p-4 dark:border-white/10">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          <Grid3x3 className="size-4 text-[#6366F1]" />
          Subtasks ({subtasks.length})
        </div>
        {!isCreating && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsCreating(true)}
            className="h-7 text-xs"
          >
            Add Subtask
          </Button>
        )}
      </div>

      {/* Create Form */}
      {isCreating && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="mb-4 space-y-3 rounded-lg border border-border/50 bg-muted/20 p-3 dark:border-white/10"
        >
          <Input
            placeholder="Subtask title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9"
            autoFocus
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Due Date</label>
              <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                <Calendar className="size-4 text-muted-foreground" />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Priority</label>
              <PriorityDropdown
                value={priority}
                onChange={setPriority}
                disabled={createMutation.isPending}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Assignees</label>
            <AssigneeDropdown
              teamMembers={teamMembers}
              selectedIds={assignedToIds}
              onChange={setAssignedToIds}
              disabled={createMutation.isPending}
            />
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleCreate}
              disabled={createMutation.isPending || !title.trim()}
              className="flex-1"
            >
              {createMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Subtask"
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setIsCreating(false)}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
          </div>

          {createMutation.isError && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {apiErrorMessage(createMutation.error)}
            </p>
          )}
        </motion.div>
      )}

      {/* Subtasks List */}
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {subtasks.map((subtask) => {
            const isEditing = editingId === subtask.id;
            const isDeleting = deleteMutation.isPending && deleteMutation.variables?.subtaskId === subtask.id;
            const isUpdating = updateMutation.isPending && updateMutation.variables?.subtaskId === subtask.id;

            return (
              <motion.div
                key={subtask.id}
                layout
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className={cn(
                  "rounded-lg border border-border/50 bg-background/80 p-3 dark:border-white/10",
                  (isDeleting || isUpdating) && "opacity-60"
                )}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <Input
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      className="h-9"
                      autoFocus
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted-foreground">Due Date</label>
                        <div className="flex items-center gap-2 rounded-lg border border-border/50 px-3 py-2 dark:border-white/10">
                          <Calendar className="size-4 text-muted-foreground" />
                          <input
                            type="date"
                            value={editingDueDate}
                            onChange={(e) => setEditingDueDate(e.target.value)}
                            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-muted-foreground">Priority</label>
                        <PriorityDropdown
                          value={editingPriority}
                          onChange={setEditingPriority}
                          disabled={updateMutation.isPending}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">Assignees</label>
                      <AssigneeDropdown
                        teamMembers={teamMembers}
                        selectedIds={editingAssignedToIds}
                        onChange={setEditingAssignedToIds}
                        disabled={updateMutation.isPending}
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSaveEdit}
                        disabled={updateMutation.isPending || !editingTitle.trim()}
                        className="flex-1"
                      >
                        {updateMutation.isPending ? (
                          <>
                            <Loader2 className="size-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          "Save Changes"
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleCancelEdit}
                        disabled={updateMutation.isPending}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={subtask.isComplete}
                        onChange={() => handleToggleComplete(subtask)}
                        disabled={isUpdating || isDeleting}
                        className="mt-0.5 size-4 shrink-0 accent-[#6366F1]"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className={cn(
                          "font-medium text-sm",
                          subtask.isComplete && "text-muted-foreground line-through"
                        )}>
                          {subtask.title}
                        </h4>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(subtask)}
                          disabled={isUpdating || isDeleting || isCreating}
                          className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-[#6366F1] disabled:opacity-50"
                          title="Edit subtask"
                        >
                          <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(subtask.id)}
                          disabled={isUpdating || isDeleting || isCreating}
                          className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-red-600 disabled:opacity-50"
                          title="Delete subtask"
                        >
                          {isDeleting ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="ml-7 flex flex-wrap items-center gap-2 text-xs">
                      {subtask.assignees && subtask.assignees.length > 0 ? (
                        <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/70 px-2 py-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition hover:bg-muted dark:border-white/10 dark:bg-neutral-900">
                          {/* Initials Circle Badge */}
                          <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[9px] font-bold text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-400">
                            {(() => {
                              const firstUser = subtask.assignees[0]?.user;
                              const firstName = firstUser?.firstName ?? "";
                              const lastName = firstUser?.lastName ?? "";

                              const f = firstName.length > 0 ? firstName[0] : "";
                              const l = lastName.length > 0 ? lastName[0] : "";

                              return (f + l).toUpperCase() || "?";
                            })()}
                          </div>

                          <span className="text-[11.5px] font-medium text-foreground/80 tracking-tight">
                            {getAssigneeLabel(subtask.assignees)}
                          </span>
                        </div>
                      ) : (
                        <div className="w-40">
                          <AssigneeDropdown
                            teamMembers={teamMembers}
                            selectedIds={[]}
                            placeholder="Assign to..."
                            disabled={isUpdating || isDeleting}
                            onChange={(newAssigneeIds) => {
                              updateMutation.mutate({
                                taskId,
                                subtaskId: subtask.id,
                                assignedToIds: newAssigneeIds,
                              });
                            }}
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        <Calendar className="size-3 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {formatDate(subtask.dueDate)}
                        </span>
                      </div>

                      <PriorityDropdown
                        value={subtask.priority}
                        onChange={(newPriority) => {
                          updateMutation.mutate({
                            taskId,
                            subtaskId: subtask.id,
                            priority: newPriority,
                          });
                        }}
                        disabled={isUpdating || isDeleting}
                      />
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {subtasks.length === 0 && !isCreating && (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          No subtasks yet. Click "Add Subtask" to create one.
        </p>
      )}
    </div>
  );
}