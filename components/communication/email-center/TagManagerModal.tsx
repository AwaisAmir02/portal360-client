"use client";

import * as React from "react";
import { X, Plus, Trash2, Pencil, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/common/AppDialog";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  addToast,
} from "@heroui/react";
import {
  useCreateEmailTagMutation,
  useUpdateEmailTagMutation,
  useDeleteEmailTagMutation,
  type EmailTag,
} from "@/hooks/email-center/use-email-center";

const TAG_COLORS = [
  "#6366F1", "#8B5CF6", "#EC4899", "#EF4444", "#F97316",
  "#EAB308", "#22C55E", "#14B8A6", "#3B82F6", "#64748B",
];

interface TagManagerModalProps {
  tags: EmailTag[];
  onClose: () => void;
}

export function TagManagerModal({ tags, onClose }: TagManagerModalProps) {
  const createTag = useCreateEmailTagMutation();
  const updateTag = useUpdateEmailTagMutation();
  const deleteTag = useDeleteEmailTagMutation();

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [newName, setNewName] = React.useState("");
  const [newColor, setNewColor] = React.useState(TAG_COLORS[0]!);
  const [editName, setEditName] = React.useState("");
  const [editColor, setEditColor] = React.useState("");
  const [deleteTarget, setDeleteTarget] = React.useState<EmailTag | null>(null);

  function handleCreate() {
    if (!newName.trim()) return;
    createTag.mutate(
      { name: newName.trim(), color: newColor },
      {
        onSuccess: () => {
          addToast({ title: "Tag created", color: "success" });
          setNewName("");
          setNewColor(TAG_COLORS[0]!);
        },
        onError: () =>
          addToast({ title: "Failed to create tag", color: "danger" }),
      },
    );
  }

  function startEdit(tag: EmailTag) {
    setEditingId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color);
  }

  function handleUpdate() {
    if (!editingId) return;
    updateTag.mutate(
      { id: editingId, name: editName.trim(), color: editColor },
      {
        onSuccess: () => {
          addToast({ title: "Tag updated", color: "success" });
          setEditingId(null);
        },
      },
    );
  }

  function handleDelete(tagId: string) {
    deleteTag.mutate(tagId, {
      onSuccess: () => addToast({ title: "Tag deleted", color: "default" }),
      onError: () => addToast({ title: "Failed to delete", color: "danger" }),
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    handleDelete(deleteTarget.id);
    setDeleteTarget(null);
  }

  return (
    <Modal isOpen size="sm" onClose={onClose}>
      <ModalContent>
        {(close) => (
          <>
            <ModalHeader className="flex items-center gap-2">
              <Tag className="size-4" />
              Manage Email Tags
            </ModalHeader>
            <ModalBody>
              {/* Existing tags */}
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {tags.length === 0 && (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No tags yet
                  </p>
                )}
                {tags.map((tag) =>
                  editingId === tag.id ? (
                    <div
                      key={tag.id}
                      className="flex items-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/5 p-2"
                    >
                      <ColorPicker
                        colors={TAG_COLORS}
                        selected={editColor}
                        onChange={setEditColor}
                      />
                      <Input
                        className="h-8 flex-1 text-sm"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleUpdate()}
                      />
                      <Button
                        size="sm"
                        className="h-8 bg-[#6366F1] text-white"
                        onClick={handleUpdate}
                        disabled={updateTag.isPending}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ) : (
                    <div
                      key={tag.id}
                      className="flex items-center gap-2.5 rounded-xl border border-border/40 px-3 py-2"
                    >
                      <span
                        className="size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="flex-1 text-sm font-medium">{tag.name}</span>
                      {tag._count && tag._count.messages > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {tag._count.messages}
                        </span>
                      )}
                      <button
                        onClick={() => startEdit(tag)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(tag)}
                        className="text-muted-foreground hover:text-red-500"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ),
                )}
              </div>

              {/* Create new */}
              <div className="space-y-2 border-t border-border/40 pt-3">
                <p className="text-xs font-semibold text-muted-foreground">New tag</p>
                <div className="flex items-center gap-2">
                  <ColorPicker
                    colors={TAG_COLORS}
                    selected={newColor}
                    onChange={setNewColor}
                  />
                  <Input
                    className="h-9 flex-1 text-sm"
                    placeholder="Tag name…"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                  />
                  <Button
                    size="sm"
                    className="h-9 gap-1.5 bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                    onClick={handleCreate}
                    disabled={!newName.trim() || createTag.isPending}
                  >
                    <Plus className="size-4" />
                  
                  </Button>
                </div>
              </div>
            </ModalBody>
            <ConfirmDialog
              open={Boolean(deleteTarget)}
              onOpenChange={(open) => !open && setDeleteTarget(null)}
              title="Delete tag?"
              description={
                deleteTarget
                  ? `Are you sure you want to delete "${deleteTarget.name}"? This action cannot be undone.`
                  : undefined
              }
              confirmLabel="Delete"
              cancelLabel="Cancel"
              variant="danger"
              loading={deleteTag.isPending}
              onConfirm={handleDeleteConfirm}
            />
            <ModalFooter>
              <Button variant="outline" onClick={close}>
                Done
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

function ColorPicker({
  colors,
  selected,
  onChange,
}: {
  colors: string[];
  selected: string;
  onChange: (c: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex size-8 items-center justify-center rounded-lg border border-border/60 hover:border-border"
      >
        <span
          className="size-4 rounded-full"
          style={{ backgroundColor: selected }}
        />
      </button>
      {open && (
        <div className="absolute left-0 top-10 z-50 grid grid-cols-5 gap-1.5 rounded-xl border border-border/60 bg-popover p-2 shadow-lg">
          {colors.map((c) => (
            <button
              key={c}
              onClick={() => {
                onChange(c);
                setOpen(false);
              }}
              className="size-6 rounded-full transition hover:scale-110"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
