"use client";

import React, { useState, useMemo } from "react";
import { Check, Plus, Tag as TagIcon, X, Loader2, Sparkles, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTags, useCreateTag, useAssignTags, Tag } from "@/hooks/use-tags";
import { cn } from "@/lib/utils";
import { TagPill } from "./TagPill";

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

interface TagDropdownSelectorProps {
  selectedTagIds?: string[];
  assignedTagIds?: string[];
  onChange?: (tagIds: string[]) => void;
  onAssign?: (tagId: string) => void;
  onUnassign?: (tagId: string) => void;
  module: "CRM_CLIENT" | "CRM_CONTACT" | "CRM_ENTITY" | "TASK" | "EMAIL" | "FILE" | "FOLDER";
  recordId?: string;
  className?: string;
  trigger?: React.ReactNode;
}

export function TagDropdownSelector({
  selectedTagIds: propSelectedTagIds,
  assignedTagIds,
  onChange,
  onAssign,
  onUnassign,
  module,
  recordId,
  className,
  trigger,
}: TagDropdownSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  
  // Creation form state
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(PRESET_COLORS[9]); // default purple
  const [newDesc, setNewDesc] = useState("");

  const { data: tags = [], isLoading } = useTags(module);
  const createTagMutation = useCreateTag();
  const assignTagsMutation = useAssignTags();

  // Safeguard selection IDs and support legacy/new interfaces interchangeably
  const selectedTagIds = propSelectedTagIds || assignedTagIds || [];

  // Filter tags by search query
  const filteredTags = useMemo(() => {
    return tags.filter((t) =>
      t.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [tags, search]);

  const handleToggleTag = async (tagId: string) => {
    const isSelected = selectedTagIds.includes(tagId);
    const nextIds = isSelected
      ? selectedTagIds.filter((id) => id !== tagId)
      : [...selectedTagIds, tagId];

    if (recordId) {
      try {
        await assignTagsMutation.mutateAsync({
          recordId,
          tagIds: nextIds,
          module,
        });
      } catch (err) {
        console.error("Failed to assign tag", err);
      }
    }

    if (isSelected && onUnassign) {
      onUnassign(tagId);
    } else if (!isSelected && onAssign) {
      onAssign(tagId);
    }

    if (onChange) {
      onChange(nextIds);
    }
  };

  const handleCreateTagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      const created = await createTagMutation.mutateAsync({
        name: newName.trim(),
        color: newColor,
        module,
        description: newDesc.trim() || undefined,
      });

      // Reset form
      setNewName("");
      setNewDesc("");
      setIsCreating(false);
      setSearch("");

      // Automatically select the newly created tag
      await handleToggleTag(created.id);
    } catch (err) {
      console.error("Failed to create tag", err);
    }
  };

  const isSaving = assignTagsMutation.isPending;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground/80 hover:bg-muted/40 transition hover:text-foreground dark:border-white/10 dark:bg-slate-900",
          className
        )}
      >
        {trigger || (
          <>
            <TagIcon className="h-3.5 w-3.5" />
            <span>Manage Tags</span>
            {selectedTagIds.length > 0 && (
              <span className="rounded-full bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                {selectedTagIds.length}
              </span>
            )}
            <ChevronDown className="h-3.5 w-3.5 opacity-55" />
          </>
        )}
      </PopoverTrigger>
      
      <PopoverContent className="w-80 p-3" align="start" sideOffset={6}>
        {isLoading ? (
          <div className="flex h-32 items-center justify-center gap-2 text-muted-foreground text-xs">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
            <span>Loading tags...</span>
          </div>
        ) : isCreating ? (
          <form onSubmit={handleCreateTagSubmit} className="space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="text-xs font-bold flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                Create New Tag
              </span>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="text-muted-foreground hover:text-foreground rounded p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Tag Name</label>
              <input
                type="text"
                autoFocus
                placeholder="e.g., High Priority"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full text-xs rounded-md border border-border bg-transparent px-2.5 py-1.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10"
                required
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Color Palette</label>
              <div className="grid grid-cols-6 gap-1.5">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewColor(color)}
                    className={cn(
                      "h-6 w-full rounded-full border transition hover:scale-105 active:scale-95",
                      newColor === color ? "border-foreground ring-1 ring-foreground/20" : "border-transparent"
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase block mb-1">Description (Optional)</label>
              <textarea
                placeholder="Brief purpose of this tag"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full text-xs rounded-md border border-border bg-transparent px-2.5 py-1 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10 resize-none h-12"
              />
            </div>

            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="rounded-md border bg-background hover:bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground/80 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createTagMutation.isPending}
                className="rounded-md bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white transition flex items-center gap-1.5 shadow-sm"
              >
                {createTagMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                Create Tag
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search tags..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full text-xs rounded-md border border-border bg-transparent px-2.5 py-1.5 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 dark:border-white/10"
              />
              <button
                type="button"
                onClick={() => {
                  setNewName(search);
                  setIsCreating(true);
                }}
                className="flex shrink-0 items-center justify-center h-8 w-8 rounded-md bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 transition"
                title="Create tag inline"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
              {filteredTags.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <span className="text-xs text-muted-foreground">No tags found.</span>
                  {search.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewName(search);
                        setIsCreating(true);
                      }}
                      className="mt-2 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Create tag "{search}" inline?
                    </button>
                  )}
                </div>
              ) : (
                filteredTags.map((tag) => {
                  const isChecked = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => handleToggleTag(tag.id)}
                      className={cn(
                        "w-full flex items-center justify-between rounded-md p-1.5 hover:bg-muted/40 transition text-left text-xs",
                        isChecked ? "bg-indigo-500/5 font-semibold text-indigo-900 dark:text-indigo-300" : "text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span className="truncate">{tag.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isChecked && (
                          <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {(selectedTagIds.length > 0 || isSaving) && (
              <div className="border-t pt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                <div className="flex items-center gap-1">
                  {isSaving && <Loader2 className="h-3 w-3 animate-spin text-indigo-500" />}
                  <span>{isSaving ? "Saving..." : "All changes saved"}</span>
                </div>
                <div className="flex flex-wrap gap-1 max-w-[65%] justify-end">
                  {tags
                    .filter((t) => selectedTagIds.includes(t.id))
                    .map((t) => (
                      <span
                        key={t.id}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                        title={t.name}
                      />
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
