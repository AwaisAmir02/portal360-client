"use client";

import React, { useState, useMemo } from "react";
import { Tag as TagIcon, Plus, Search, Loader2, Sparkles, Pencil, Trash2, X, Check, Eye } from "lucide-react";
import { useTags, useCreateTag, useUpdateTag, useDeleteTag, Tag } from "@/hooks/use-tags";
import { TagPill } from "@/components/tags/TagPill";
import { cn } from "@/lib/utils";

const PRESET_COLORS = [
  "#ef4444", // Red
  "#f97316", // Orange
  "#f59e0b", // Amber
  "#10b981", // Emerald
  "#14b8a6", // Teal
  "#06b6d4", // Cyan
  "#0ea5e9", // Sky
  "#3b82f6", // Blue
  "#6366f1", // Indigo
  "#8b5cf6", // Purple
  "#d946ef", // Fuchsia
  "#ec4899", // Pink
];

const MODULE_LABELS: Record<string, string> = {
  CRM_CLIENT: "CRM Client",
  CRM_CONTACT: "CRM Contact",
  CRM_ENTITY: "CRM Entity",
  TASK: "Task",
  EMAIL: "Email Center",
  FILE: "File Center: File",
  FOLDER: "File Center: Folder",
};

export function TagsPanel() {
  const [activeModule, setActiveModule] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[8]); // Default indigo
  const [module, setModule] = useState<string>("CRM_CLIENT");
  const [desc, setDesc] = useState("");

  // Edit states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const { data: tags = [], isLoading } = useTags(activeModule === "all" ? undefined : activeModule);
  const createTagMutation = useCreateTag();
  const updateTagMutation = useUpdateTag();
  const deleteTagMutation = useDeleteTag();

  const filteredTags = useMemo(() => {
    return tags.filter((t) =>
      t.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [tags, search]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      await createTagMutation.mutateAsync({
        name: name.trim(),
        color,
        module,
        description: desc.trim() || undefined,
      });

      // Reset
      setName("");
      setDesc("");
      setIsCreating(false);
    } catch (err) {
      console.error(err);
    }
  };

  const startEdit = (tag: Tag) => {
    setEditingId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color);
    setEditDesc(tag.description || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleUpdateSubmit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editName.trim()) return;

    try {
      await updateTagMutation.mutateAsync({
        id,
        name: editName.trim(),
        color: editColor,
        description: editDesc.trim() || undefined,
      });
      setEditingId(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this tag? Records linked to this tag will be automatically unlinked.")) {
      try {
        await deleteTagMutation.mutateAsync(id);
      } catch (err) {
        console.error(err);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground dark:text-white">Tags Management</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Administer module-specific tags centrally. Changes reflect in lists and filters instantly.
          </p>
        </div>
        {!isCreating && (
          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-md shadow-indigo-600/10 hover:bg-indigo-700 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create Tag</span>
          </button>
        )}
      </div>

      {isCreating && (
        <div className="rounded-3xl border border-border/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-slate-950/40">
          <div className="flex items-center justify-between border-b pb-3 mb-4">
            <span className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              New Workspace Tag
            </span>
            <button
              onClick={() => setIsCreating(false)}
              className="text-muted-foreground hover:text-foreground rounded p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-bold text-muted-foreground uppercase block mb-1.5">Tag Name</label>
                <input
                  type="text"
                  placeholder="e.g., VIP Client, Q2 Review"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-sm rounded-lg border border-border/80 bg-background/50 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground uppercase block mb-1.5">Target Module</label>
                <select
                  value={module}
                  onChange={(e) => setModule(e.target.value)}
                  className="w-full text-sm rounded-lg border border-border/80 bg-background px-3 py-2 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10"
                >
                  {Object.entries(MODULE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase block mb-1.5">Color Theme</label>
              <div className="flex flex-wrap gap-2 items-center">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "h-8 w-8 rounded-full border-2 transition-all hover:scale-105 active:scale-95 shadow-sm",
                      color === c ? "border-foreground scale-105 ring-2 ring-foreground/10" : "border-transparent"
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <div className="flex items-center gap-1.5 border border-border/70 rounded-lg px-2 py-1 ml-2 bg-background/50 dark:border-white/10">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-6 w-6 rounded border-0 cursor-pointer p-0 bg-transparent"
                  />
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-16 bg-transparent text-[11px] font-mono font-semibold uppercase outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase block mb-1.5">Description (Optional)</label>
              <textarea
                placeholder="Describe the category, trigger, or operational standard for this tag..."
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full text-sm rounded-lg border border-border/80 bg-background/50 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10 resize-none h-16"
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="h-10 px-4 rounded-xl border bg-background hover:bg-muted/40 text-xs font-bold text-foreground/80 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createTagMutation.isPending}
                className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-xs font-bold text-white transition flex items-center gap-1.5 shadow-sm"
              >
                {createTagMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                Create tag
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter and Search Hub */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-muted-foreground/60" />
          <input
            type="text"
            placeholder="Search tags by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-sm rounded-2xl border border-border/70 bg-white/80 pl-9 pr-4 py-2 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10 dark:bg-slate-900/60"
          />
        </div>

        <div className="flex gap-2 min-w-[240px]">
          <select
            value={activeModule}
            onChange={(e) => setActiveModule(e.target.value)}
            className="w-full text-sm rounded-2xl border border-border/70 bg-white px-3 py-2 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10 dark:bg-slate-900"
          >
            <option value="all">All Modules</option>
            {Object.entries(MODULE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
          <span>Syncing workspace tags...</span>
        </div>
      ) : filteredTags.length === 0 ? (
        <div className="rounded-[24px] border border-border/60 bg-white/40 p-12 text-center shadow-xs dark:border-white/5 dark:bg-slate-950/20">
          <TagIcon className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="font-semibold text-foreground">No tags configured</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search.trim() ? "No tags matched your search query." : "Setup tags to keep your clients, files, and tasks categorized."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredTags.map((tag) => {
            const isEditing = editingId === tag.id;
            return (
              <div
                key={tag.id}
                className={cn(
                  "rounded-2xl border bg-white/80 p-4 shadow-sm dark:bg-white/[0.02] flex flex-col justify-between transition-all duration-200",
                  isEditing ? "border-indigo-500 ring-2 ring-indigo-500/5" : "border-border/60 hover:border-border"
                )}
                style={{ borderLeftColor: tag.color, borderLeftWidth: "4px" }}
              >
                {isEditing ? (
                  <form onSubmit={(e) => handleUpdateSubmit(e, tag.id)} className="space-y-3 h-full flex flex-col justify-between">
                    <div className="space-y-2">
                      <div>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full text-xs font-semibold rounded-md border border-border bg-transparent px-2 py-1 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10"
                          required
                        />
                      </div>
                      <div className="flex gap-1 flex-wrap">
                        {PRESET_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setEditColor(c)}
                            className={cn(
                              "h-5 w-5 rounded-full border transition hover:scale-105",
                              editColor === c ? "border-foreground ring-1 ring-foreground/20" : "border-transparent"
                            )}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                      <div>
                        <textarea
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="w-full text-[11px] rounded-md border border-border bg-transparent px-2 py-1 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10 h-10 resize-none"
                          placeholder="Description (Optional)"
                        />
                      </div>
                    </div>

                    <div className="flex gap-1.5 justify-end pt-2 border-t">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="rounded bg-background hover:bg-muted/40 border px-2 py-1 text-[10px] font-bold text-foreground/80 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={updateTagMutation.isPending}
                        className="rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 px-2 py-1 text-[10px] font-bold text-white transition flex items-center gap-1 shadow-sm"
                      >
                        {updateTagMutation.isPending && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                        Save
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="h-full flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <TagPill name={tag.name} color={tag.color} />
                        <span className="rounded-full bg-slate-100 dark:bg-white/[0.05] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                          {MODULE_LABELS[tag.module] || tag.module}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground/90 font-medium leading-relaxed">
                        {tag.description || <span className="italic opacity-60">No description configured</span>}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t pt-2 mt-auto text-[10px] text-muted-foreground/60">
                      <span>Created {new Date(tag.createdAt).toLocaleDateString()}</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => startEdit(tag)}
                          className="p-1 rounded hover:bg-muted dark:hover:bg-white/[0.05] hover:text-indigo-600 transition"
                          title="Edit Tag"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(tag.id)}
                          className="p-1 rounded hover:bg-muted dark:hover:bg-white/[0.05] hover:text-red-600 transition"
                          title="Delete Tag"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
