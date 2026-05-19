"use client";

import * as React from "react";
import {
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  Check,
  X,
  Loader2,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/common/AppDialog";
import {
  useTaskStatusesQuery,
  useSeedTaskStatuses,
  useCreateTaskStatus,
  useUpdateTaskStatus,
  useDeleteTaskStatus,
  useReorderTaskStatuses,
  type TaskStatus,
} from "@/hooks/use-task-statuses";

// ─── Color palette ────────────────────────────────────────────────────────────
const PRESET_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#94a3b8",
  "#cbd5e1",
];

// ─── Inline color picker ──────────────────────────────────────────────────────
function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PRESET_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className="size-5 rounded-full border-2 transition-transform hover:scale-110"
          style={{
            backgroundColor: c,
            borderColor: value === c ? "white" : "transparent",
            outline: value === c ? `2px solid ${c}` : "none",
          }}
          onClick={() => onChange(c)}
        />
      ))}
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
        title="Custom color"
      />
    </div>
  );
}

// ─── Checkbox toggle ──────────────────────────────────────────────────────────
function FlagToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <div
        onClick={() => onChange(!checked)}
        className={`flex size-4 items-center justify-center rounded border transition-colors ${
          checked
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-background"
        }`}
      >
        {checked && <Check className="size-3" />}
      </div>
      <span className="text-muted-foreground">{label}</span>
    </label>
  );
}

// ─── Row form (add / edit) ────────────────────────────────────────────────────
interface RowFormState {
  name: string;
  color: string;
  awaitingClientApproval: boolean;
  awaitingInternalApproval: boolean;
}

function defaultForm(status?: TaskStatus): RowFormState {
  return {
    name: status?.name ?? "",
    color: status?.color ?? "#6366f1",
    awaitingClientApproval: status?.awaitingClientApproval ?? false,
    awaitingInternalApproval: status?.awaitingInternalApproval ?? false,
  };
}

// ─── Main component ───────────────────────────────────────────────────────────
export function TaskStatusManager() {
  const { data: statuses, isLoading, isError, refetch } = useTaskStatusesQuery();
  const seed = useSeedTaskStatuses();
  const create = useCreateTaskStatus();
  const update = useUpdateTaskStatus();
  const remove = useDeleteTaskStatus();
  const reorder = useReorderTaskStatuses();

  const [adding, setAdding] = React.useState(false);
  const [addForm, setAddForm] = React.useState<RowFormState>(defaultForm());

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editForm, setEditForm] = React.useState<RowFormState>(defaultForm());

  const [deleteTarget, setDeleteTarget] = React.useState<TaskStatus | null>(null);

  // drag-and-drop state
  const dragIdx = React.useRef<number | null>(null);
  const [dragOver, setDragOver] = React.useState<number | null>(null);

  // ── seed on first load if empty ───────────────────────────────────────────
  React.useEffect(() => {
    if (statuses && statuses.length === 0 && !seed.isPending) {
      seed.mutate();
    }
  }, [statuses]);

  // ── drag handlers ─────────────────────────────────────────────────────────
  function handleDragStart(idx: number) {
    dragIdx.current = idx;
  }

  function handleDragEnter(idx: number) {
    setDragOver(idx);
  }

  function handleDrop() {
    if (
      dragIdx.current === null ||
      dragOver === null ||
      dragIdx.current === dragOver ||
      !statuses
    ) {
      dragIdx.current = null;
      setDragOver(null);
      return;
    }
    const reordered = [...statuses];
    const [moved] = reordered.splice(dragIdx.current, 1);
    reordered.splice(dragOver, 0, moved);
    reorder.mutate(reordered.map((s) => s.id));
    dragIdx.current = null;
    setDragOver(null);
  }

  // ── add ───────────────────────────────────────────────────────────────────
  async function handleAdd() {
    if (!addForm.name.trim()) return;
    await create.mutateAsync({
      name: addForm.name.trim(),
      color: addForm.color,
      awaitingClientApproval: addForm.awaitingClientApproval,
      awaitingInternalApproval: addForm.awaitingInternalApproval,
    });
    setAdding(false);
    setAddForm(defaultForm());
  }

  // ── save edit ─────────────────────────────────────────────────────────────
  async function handleSave() {
    if (!editingId || !editForm.name.trim()) return;
    await update.mutateAsync({
      id: editingId,
      name: editForm.name.trim(),
      color: editForm.color,
      awaitingClientApproval: editForm.awaitingClientApproval,
      awaitingInternalApproval: editForm.awaitingInternalApproval,
    });
    setEditingId(null);
  }

  // ── delete ────────────────────────────────────────────────────────────────
  async function handleDelete() {
    if (!deleteTarget) return;
    await remove.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  }

  if (isLoading || seed.isPending) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" />
        Loading statuses…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="py-8 text-center text-sm text-destructive">
        Failed to load statuses.{" "}
        <button
          className="underline"
          onClick={() => void refetch()}
        >
          Retry
        </button>
      </div>
    );
  }

  const list = statuses ?? [];

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Task Statuses</h2>
          <p className="text-xs text-muted-foreground">
            Customise the statuses used for your tasks. Drag to reorder.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setAdding(true);
            setEditingId(null);
          }}
          disabled={adding}
        >
          <Plus className="mr-1.5 size-3.5" />
          Add Status
        </Button>
      </div>

      {/* Status list */}
      <div className="flex flex-col divide-y divide-border rounded-lg border border-border/60 bg-card dark:border-white/[0.08]">
        {list.map((status, idx) => (
          <div
            key={status.id}
            draggable
            onDragStart={() => handleDragStart(idx)}
            onDragEnter={() => handleDragEnter(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className={`group flex flex-col gap-2 px-4 py-3 transition-colors ${
              dragOver === idx ? "bg-muted/60" : "hover:bg-muted/30"
            }`}
          >
            {editingId === status.id ? (
              // ── Edit form ──────────────────────────────────────────────────
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <div
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: editForm.color }}
                  />
                  <Input
                    autoFocus
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, name: e.target.value }))
                    }
                    className="h-7 text-sm"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleSave();
                      if (e.key === "Escape") setEditingId(null);
                    }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    disabled={update.isPending}
                    onClick={() => void handleSave()}
                  >
                    {update.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5 text-green-500" />
                    )}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => setEditingId(null)}
                  >
                    <X className="size-3.5 text-muted-foreground" />
                  </Button>
                </div>
                <ColorPicker
                  value={editForm.color}
                  onChange={(c) => setEditForm((f) => ({ ...f, color: c }))}
                />
                <div className="flex flex-wrap gap-4">
                  <FlagToggle
                    label="Awaiting Client Approval"
                    checked={editForm.awaitingClientApproval}
                    onChange={(v) =>
                      setEditForm((f) => ({ ...f, awaitingClientApproval: v }))
                    }
                  />
                  <FlagToggle
                    label="Awaiting Internal Approval"
                    checked={editForm.awaitingInternalApproval}
                    onChange={(v) =>
                      setEditForm((f) => ({
                        ...f,
                        awaitingInternalApproval: v,
                      }))
                    }
                  />
                </div>
              </div>
            ) : (
              // ── Display row ────────────────────────────────────────────────
              <div className="flex items-center gap-3">
                <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground/40 active:cursor-grabbing" />
                <div
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: status.color }}
                />
                <span className="flex-1 text-sm font-medium">{status.name}</span>
                <div className="flex flex-wrap gap-1">
                  {status.awaitingClientApproval && (
                    <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                      Client
                    </Badge>
                  )}
                  {status.awaitingInternalApproval && (
                    <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                      Internal
                    </Badge>
                  )}
                  {status.isSystem && (
                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                      System
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => {
                      setEditingId(status.id);
                      setEditForm(defaultForm(status));
                      setAdding(false);
                    }}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget(status)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Add form row */}
        {adding && (
          <div className="flex flex-col gap-3 px-4 py-3">
            <div className="flex items-center gap-2">
              <div
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: addForm.color }}
              />
              <Input
                autoFocus
                placeholder="Status name…"
                value={addForm.name}
                onChange={(e) =>
                  setAddForm((f) => ({ ...f, name: e.target.value }))
                }
                className="h-7 text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleAdd();
                  if (e.key === "Escape") {
                    setAdding(false);
                    setAddForm(defaultForm());
                  }
                }}
              />
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                disabled={create.isPending || !addForm.name.trim()}
                onClick={() => void handleAdd()}
              >
                {create.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Check className="size-3.5 text-green-500" />
                )}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={() => {
                  setAdding(false);
                  setAddForm(defaultForm());
                }}
              >
                <X className="size-3.5 text-muted-foreground" />
              </Button>
            </div>
            <ColorPicker
              value={addForm.color}
              onChange={(c) => setAddForm((f) => ({ ...f, color: c }))}
            />
            <div className="flex flex-wrap gap-4">
              <FlagToggle
                label="Awaiting Client Approval"
                checked={addForm.awaitingClientApproval}
                onChange={(v) =>
                  setAddForm((f) => ({ ...f, awaitingClientApproval: v }))
                }
              />
              <FlagToggle
                label="Awaiting Internal Approval"
                checked={addForm.awaitingInternalApproval}
                onChange={(v) =>
                  setAddForm((f) => ({ ...f, awaitingInternalApproval: v }))
                }
              />
            </div>
          </div>
        )}

        {list.length === 0 && !adding && (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No statuses yet.{" "}
            <button
              className="underline"
              onClick={() => {
                setAdding(true);
              }}
            >
              Add one
            </button>{" "}
            or{" "}
            <button
              className="underline"
              onClick={() => seed.mutate()}
            >
              load defaults
            </button>
            .
          </div>
        )}
      </div>

      {/* Reorder saving indicator */}
      {reorder.isPending && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" />
          Saving order…
        </div>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete status"
        description={
          <>
            Delete <strong>{deleteTarget?.name}</strong>? Tasks using this
            status will be unlinked but not deleted.
          </>
        }
        confirmLabel="Delete"
        variant="danger"
        loading={remove.isPending}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
