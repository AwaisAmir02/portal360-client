"use client";

import * as React from "react";
import {
  Check,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
  Zap,
  DollarSign,
  Briefcase
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/common/AppDialog";
import {
  useTaskTemplatesQuery,
  type TaskTemplateRow,
} from "@/hooks/use-task-templates";
import {
  useCreateTaskTemplateMutation,
  useDeleteTaskTemplateMutation,
  useUpdateTaskTemplateMutation,
} from "@/hooks/use-task-template-mutations";
import { apiDelete, apiErrorMessage, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

// ─────────────────────────────────────────────────────────────────────────────

type ApiPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type TaskTemplateSubtaskRef = {
  id: string;
  title: string;
  priority: ApiPriority;
  orderIndex: number;
};

type Props = {
  taskId: string;
  taskSubtasks: TaskTemplateSubtaskRef[];
};

type View = "list" | "edit";
type Banner = { type: "success" | "error"; text: string } | null;

// ─────────────────────────────────────────────────────────────────────────────

export function TaskTemplatePopover({ taskId, taskSubtasks }: Props) {
  const qc = useQueryClient();

  // Dialog open state
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<View>("list");

  // Edit form
  const [editing, setEditing] = React.useState<TaskTemplateRow | null>(null);
  const [form, setForm] = React.useState({ name: "", title: "", description: "" });

  // Apply
  const [confirmApply, setConfirmApply] = React.useState<TaskTemplateRow | null>(null);
  const [applying, setApplying] = React.useState(false);
  const [appliedId, setAppliedId] = React.useState<string | null>(null);
  const [applyError, setApplyError] = React.useState<string | null>(null);

  // Inline banner (inside the dialog)
  const [banner, setBanner] = React.useState<Banner>(null);
  const bannerTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: templates = [], isLoading } = useTaskTemplatesQuery(open);
  const createMut = useCreateTaskTemplateMutation();
  const updateMut = useUpdateTaskTemplateMutation();
  const deleteMut = useDeleteTaskTemplateMutation();

  // Reset on close
  React.useEffect(() => {
    if (!open) {
      setView("list");
      setEditing(null);
      setBanner(null);
      setApplyError(null);
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
    }
  }, [open]);

  function showBanner(type: "success" | "error", text: string, autoCloseMs = 0) {
    setBanner({ type, text });
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 3500);
    if (autoCloseMs > 0) setTimeout(() => setOpen(false), autoCloseMs);
  }

  // ── Edit form handlers ──────────────────────────────────────────────────

  function openCreate() {
    setForm({ name: "", title: "", description: "" });
    setEditing(null);
    setView("edit");
  }

  function openEditTemplate(tpl: TaskTemplateRow) {
    setForm({ name: tpl.name, title: tpl.title, description: tpl.description ?? "" });
    setEditing(tpl);
    setView("edit");
  }

  async function handleFormSubmit() {
    if (!form.name.trim()) return;
    try {
      if (editing) {
        await updateMut.mutateAsync({
          id: editing.id,
          patch: {
            name: form.name.trim(),
            title: form.title.trim(),
            description: form.description.trim() || undefined,
          },
        });
      } else {
        await createMut.mutateAsync({
          name: form.name.trim(),
          title: form.title.trim(),
          description: form.description.trim() || undefined,
        });
      }
      setView("list");
      setEditing(null);
      showBanner("success", editing ? "Template updated!" : "Template created!");
    } catch (err) {
      showBanner("error", apiErrorMessage(err) || "Something went wrong.");
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMut.mutateAsync(id);
      if (appliedId === id) setAppliedId(null);
    } catch (err) {
      showBanner("error", apiErrorMessage(err) || "Failed to delete.");
    }
  }

  // ── Apply template to task ──────────────────────────────────────────────

  async function executeApply() {
    if (!confirmApply) return;
    const tpl = confirmApply;
    setApplying(true);
    setApplyError(null);
    try {
      // 1. Overwrite core task fields
      await apiPatch<ApiSuccessEnvelope<unknown>, Record<string, unknown>>(
        `/api/tasks/${taskId}`,
        {
          title: tpl.title,
          description: tpl.description ?? "",
          priority: tpl.priority,
          assignedToIds: tpl.assignees.map((a) => a.userId),
        },
      );

      // 2. Billing mode (best-effort — non-blocking on failure)
      if (tpl.billingMode) {
        await apiPatch<ApiSuccessEnvelope<unknown>, { billingMode: string }>(
          `/api/tasks/${taskId}/billing-mode`,
          { billingMode: tpl.billingMode },
        ).catch(() => undefined);
      }

      // 3. Replace subtasks: delete all existing, then create template subtasks
      if (taskSubtasks.length > 0) {
        await Promise.all(
          taskSubtasks.map((s) =>
            apiDelete<ApiSuccessEnvelope<unknown>>(
              `/api/tasks/${taskId}/subtasks/${s.id}`,
            ).catch(() => undefined),
          ),
        );
      }
      if (tpl.subtasks.length > 0) {
        await Promise.all(
          tpl.subtasks.map((s) =>
            apiPost<ApiSuccessEnvelope<unknown>, Record<string, unknown>>(
              `/api/tasks/${taskId}/subtasks`,
              { title: s.title, priority: s.priority, orderIndex: s.orderIndex },
            ),
          ),
        );
      }

      // 4. Refresh task modal — no page reload needed
      void qc.invalidateQueries({ queryKey: qk.taskDetail(taskId) });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });

      setAppliedId(tpl.id);
      showBanner("success", `"${tpl.name}" applied successfully!`, 2000);
    } catch (err) {
      setApplyError(apiErrorMessage(err) || "Failed to apply template.");
    } finally {
      setApplying(false);
      setConfirmApply(null);
    }
  }

  const isSaving = createMut.isPending || updateMut.isPending;

  const getPriorityStyles = (priority: string) => {
    switch (priority?.toUpperCase()) {
      case "HIGH":
        return "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20";
      case "MEDIUM":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
      case "LOW":
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
      default:
        return "bg-neutral-500/10 text-neutral-700 dark:text-neutral-400 border-neutral-500/20";
    }
  };

  // Helper for initials
  const getUserInitials = (firstName?: string, lastName?: string) => {
    const f = firstName?.[0] ?? "";
    const l = lastName?.[0] ?? "";
    return (f + l).toUpperCase() || "?";
  };

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <>
      {/* ── Trigger button ─────────────────────────────────────────────── */}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5 border-violet-500/40 text-violet-600 hover:bg-violet-500/10 dark:text-violet-400"
        onClick={() => setOpen(true)}
      >
        <Layers className="size-3.5" />
        Available Templates
      </Button>

      {/* ── Dialog ─────────────────────────────────────────────────────── */}
      {open && (
        <div
          className="fixed inset-0 z-300 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-template-dialog-title"
        >
          {/* Backdrop */}
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />

          {/* Panel */}
          <div className="relative z-10 flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl dark:border-white/10 dark:bg-neutral-900">

            {/* ── Dialog header ── */}
            <div className="flex shrink-0 items-center justify-between border-b border-border/60 bg-linear-to-b from-violet-500/5 to-transparent px-5 py-4">
              <div>
                <h2
                  id="task-template-dialog-title"
                  className="text-base font-semibold text-foreground dark:text-white"
                >
                  {view === "list" ? "Task Templates" : editing ? "Edit Template" : "New Template"}
                </h2>
                {view === "list" && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Select a template to apply its values to the current task.
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {view === "list" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={openCreate}
                  >
                    <Plus className="size-3.5" />
                    New Template
                  </Button>
                )}
                <button
                  type="button"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  aria-label="Close"
                  onClick={() => setOpen(false)}
                >
                  <X className="size-4.5" />
                </button>
              </div>
            </div>

            {/* ── Banner ── */}
            {banner && (
              <div
                className={cn(
                  "flex shrink-0 items-center gap-2 px-5 py-2.5 text-sm font-medium",
                  banner.type === "success"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "bg-red-500/10 text-red-600 dark:text-red-400",
                )}
              >
                {banner.type === "success"
                  ? <Check className="size-4 shrink-0" />
                  : <X className="size-4 shrink-0" />}
                {banner.text}
              </div>
            )}

            {/* ── Apply error ── */}
            {applyError && (
              <div className="flex shrink-0 items-start gap-2 bg-red-500/10 px-5 py-2.5 text-sm text-red-600 dark:text-red-400">
                <X className="mt-0.5 size-4 shrink-0" />
                {applyError}
              </div>
            )}

            {/* ── List view: table ── */}
            {view === "list" && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                {isLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 className="size-6 animate-spin text-muted-foreground" />
                  </div>
                ) : templates.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 py-16 text-center">
                    <div className="flex size-12 items-center justify-center rounded-xl bg-muted">
                      <Layers className="size-6 text-muted-foreground/50" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">No templates found</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Use &ldquo;Save as Template&rdquo; to create one from the current task.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-1 gap-1.5"
                      onClick={openCreate}
                    >
                      <Plus className="size-3.5" />
                      Create blank template
                    </Button>
                  </div>
                ) : (
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30 dark:bg-neutral-900/40">
                        <th className="w-12 px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                          #
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                          Template Info
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                          Task Details
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                          Priority
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                          Assignees & Metrics
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 dark:divide-white/5">
                      {templates.map((tpl: any, idx: number) => {
                        const isApplied = appliedId === tpl.id;
                        const isDeleting = deleteMut?.isPending && deleteMut?.variables === tpl.id;

                        return (
                          <tr
                            key={tpl.id}
                            className={cn(
                              "group transition-colors hover:bg-muted/20 dark:hover:bg-neutral-900/30",
                              isApplied && "bg-emerald-500/[0.03] dark:bg-emerald-500/[0.02]",
                            )}
                          >
                            {/* # / Success Indicator */}
                            <td className="px-4 py-3.5 text-xs font-medium text-muted-foreground tabular-nums">
                              {isApplied ? (
                                <div className="flex size-5 items-center justify-center rounded-full bg-emerald-500/10">
                                  <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={2.5} />
                                </div>
                              ) : (
                                idx + 1
                              )}
                            </td>

                            {/* Template Name & Billing Info */}
                            <td className="px-4 py-3.5">
                              <div className="space-y-1">
                                <p className="font-semibold text-foreground leading-snug group-hover:text-[#6366F1] transition-colors">
                                  {tpl.name}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {tpl.billingMode && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize border border-border/40 dark:border-white/5">
                                      <Briefcase className="size-2.5" />
                                      {tpl.billingMode === "NO_BILLING" ? "No Billing" : tpl.billingMode.toLowerCase()}
                                    </span>
                                  )}
                                  {tpl.billingRate && (
                                    <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/5 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/10">
                                      <DollarSign className="size-2.5" />
                                      {tpl.billingRate}/hr
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Task Title & Description */}
                            <td className="max-w-[240px] px-4 py-3.5">
                              <div className="space-y-0.5">
                                <p className="truncate font-medium text-foreground/90">{tpl.title || "—"}</p>
                                {tpl.description ? (
                                  <p className="truncate text-xs text-muted-foreground/80" title={tpl.description}>
                                    {tpl.description}
                                  </p>
                                ) : (
                                  <p className="text-xs italic text-muted-foreground/40">No description</p>
                                )}
                              </div>
                            </td>

                            {/* Priority Pill */}
                            <td className="px-4 py-3.5">
                              <span className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
                                getPriorityStyles(tpl.priority)
                              )}>
                                <span className="size-1.5 rounded-full bg-current" />
                                {tpl.priority || "NORMAL"}
                              </span>
                            </td>

                            {/* Assignees Avatars & Subtasks Info */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-4">
                                {/* Assignees Stack */}
                                {tpl.assignees?.length > 0 ? (
                                  <div className="flex items-center">
                                    <div className="flex -space-x-2 overflow-hidden">
                                      {tpl.assignees.slice(0, 3).map((assignee: any) => (
                                        <div
                                          key={assignee.userId}
                                          className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-background bg-neutral-100 text-[10px] font-bold text-neutral-600 dark:border-neutral-900 dark:bg-neutral-800 dark:text-neutral-300"
                                          title={`${assignee.user?.firstName} ${assignee.user?.lastName}`}
                                        >
                                          {getUserInitials(assignee.user?.firstName, assignee.user?.lastName)}
                                        </div>
                                      ))}
                                    </div>
                                    {tpl.assignees.length > 3 && (
                                      <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                                        +{tpl.assignees.length - 3}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground/40 italic">Unassigned</span>
                                )}

                                {/* Subtasks Count Indicator */}
                                {tpl.subtasks?.length > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                                    <Layers className="size-3.5 text-violet-500/80" />
                                    <span className="tabular-nums">{tpl.subtasks.length}</span> subtasks
                                  </span>
                                ) : null}
                              </div>
                            </td>

                            {/* Table Actions */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Apply Button */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (setApplyError) setApplyError(null);
                                    if (setConfirmApply) setConfirmApply(tpl);
                                  }}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#6366F1] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5558E3] active:scale-95 disabled:opacity-50"
                                  title="Apply template to this task"
                                >
                                  <Zap className="size-3.5 fill-current" />
                                  Apply
                                </button>

                                {/* Edit Button */}
                                <button
                                  type="button"
                                  onClick={() => openEditTemplate?.(tpl)}
                                  className="flex size-8 items-center justify-center rounded-lg border border-border/40 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground dark:border-white/5 dark:bg-neutral-900/50"
                                  title="Edit template"
                                >
                                  <Pencil className="size-3.5" />
                                </button>

                                {/* Delete Button */}
                                <button
                                  type="button"
                                  onClick={() => handleDelete?.(tpl.id)}
                                  disabled={isDeleting}
                                  className="flex size-8 items-center justify-center rounded-lg border border-border/40 bg-background text-muted-foreground transition hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50 dark:border-white/5 dark:bg-neutral-900/50 dark:hover:text-red-400"
                                  title="Delete template"
                                >
                                  {isDeleting ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="size-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* ── Edit / Create form ── */}
            {view === "edit" && (
              <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-foreground">
                    Template name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    autoFocus
                    placeholder="e.g. Client Onboarding"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-foreground">Title</label>
                  <Input
                    placeholder="Task title"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-foreground">Description</label>
                  <textarea
                    placeholder="Optional description…"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    rows={3}
                    className="w-full resize-none rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500/30 dark:border-white/10 dark:bg-neutral-800"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border/40 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => { setView("list"); setEditing(null); }}
                    disabled={isSaving}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className="bg-violet-600 text-white hover:bg-violet-700"
                    onClick={() => void handleFormSubmit()}
                    disabled={isSaving || !form.name.trim()}
                  >
                    {isSaving ? (
                      <><Loader2 className="size-4 animate-spin" />Saving…</>
                    ) : (
                      <><Check className="size-4" />{editing ? "Update" : "Create"}</>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* ── Footer (list view only) ── */}
            {view === "list" && templates.length > 0 && (
              <div className="shrink-0 border-t border-border/60 px-5 py-3">
                <p className="text-xs text-muted-foreground">
                  {templates.length} template{templates.length > 1 ? "s" : ""} · Clicking{" "}
                  <strong>Apply</strong> will overwrite the current task&apos;s title, description,
                  priority, assignees, and subtasks.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Apply confirmation ── */}
      <ConfirmDialog
        open={Boolean(confirmApply)}
        onOpenChange={(v) => { if (!v) setConfirmApply(null); }}
        title="Apply this template?"
        description={
          <>
            This will overwrite this task&apos;s{" "}
            <strong>title, description, priority, assignees, and subtasks</strong> with values
            from <strong>&ldquo;{confirmApply?.name}&rdquo;</strong>. This cannot be undone.
          </>
        }
        confirmLabel="Apply Template"
        loading={applying}
        onConfirm={executeApply}
      />
    </>
  );
}
