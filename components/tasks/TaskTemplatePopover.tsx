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
        Task Template
      </Button>

      {/* ── Dialog ─────────────────────────────────────────────────────── */}
      {open && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center p-4"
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
          <div className="relative z-10 flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl dark:border-white/10 dark:bg-neutral-900">

            {/* ── Dialog header ── */}
            <div className="flex shrink-0 items-center justify-between border-b border-border/60 bg-gradient-to-b from-violet-500/5 to-transparent px-5 py-4">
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
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/40">
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          #
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Template Name
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Task Title
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Info
                        </th>
                        <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {templates.map((tpl, idx) => (
                        <tr
                          key={tpl.id}
                          className={cn(
                            "group transition-colors hover:bg-muted/30",
                            appliedId === tpl.id && "bg-emerald-500/5",
                          )}
                        >
                          {/* # */}
                          <td className="w-10 px-4 py-3 text-xs text-muted-foreground">
                            {appliedId === tpl.id ? (
                              <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              idx + 1
                            )}
                          </td>

                          {/* Name */}
                          <td className="px-4 py-3">
                            <p className="font-medium text-foreground">{tpl.name}</p>
                            {tpl.billingMode && (
                              <span className="mt-0.5 inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {tpl.billingMode}
                              </span>
                            )}
                          </td>

                          {/* Title */}
                          <td className="max-w-[200px] px-4 py-3">
                            <p className="truncate text-foreground/80">{tpl.title || "—"}</p>
                            {tpl.description && (
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {tpl.description}
                              </p>
                            )}
                          </td>

                          {/* Info badges */}
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {tpl.assignees.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                                  <Users className="size-3" />
                                  {tpl.assignees.length}
                                </span>
                              )}
                              {tpl.subtasks.length > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-300">
                                  <Layers className="size-3" />
                                  {tpl.subtasks.length}
                                </span>
                              )}
                              {tpl.assignees.length === 0 && tpl.subtasks.length === 0 && (
                                <span className="text-xs text-muted-foreground/60">—</span>
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {/* Apply */}
                              <button
                                type="button"
                                onClick={() => {
                                  setApplyError(null);
                                  setConfirmApply(tpl);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-violet-700 active:scale-95"
                                title="Apply template to this task"
                              >
                                <Zap className="size-3.5" />
                                Apply
                              </button>

                              {/* Edit */}
                              <button
                                type="button"
                                onClick={() => openEditTemplate(tpl)}
                                className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                title="Edit template"
                              >
                                <Pencil className="size-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => handleDelete(tpl.id)}
                                disabled={deleteMut.isPending && deleteMut.variables === tpl.id}
                                className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50 dark:hover:text-red-400"
                                title="Delete template"
                              >
                                {deleteMut.isPending && deleteMut.variables === tpl.id ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="size-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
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
