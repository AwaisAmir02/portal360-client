"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BarChart2, CalendarRange, ChevronDown, Columns3, Filter, LayoutGrid, List, Loader2, Plus, Search, SlidersHorizontal, Users, X } from "lucide-react";
import { useTaskStatusesQuery } from "@/hooks/use-task-statuses";
import { useTags } from "@/hooks/use-tags";
import { TagPill } from "@/components/tags/TagPill";

export type TaskViewMode = "grid" | "list" | "ganttchart" | "kanban" | "calendar" | "team";

function statusNameToValue(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "_");
}

type Props = {
  query: string;
  onQueryChange: (v: string) => void;
  view: TaskViewMode;
  onViewChange: (v: TaskViewMode) => void;
  activeStandardView?: TaskViewMode | null;
  extraViewOptions?: Array<{ id: string; label: string }>;
  activeExtraViewId?: string | null;
  onExtraViewSelect?: (id: string) => void;
  showViewToggle?: boolean;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  /** When set, replaces default demo workspace options (uses worksheet `value` from API). */
  workspaceOptions?: { value: string; label: string }[];
  workspace: string;
  onWorkspace: (v: string) => void;
  status: string;
  onStatus: (v: string) => void;
  priority: string;
  onPriority: (v: string) => void;
  assigned: string;
  onAssigned: (v: string) => void;
  scope: string;
  onScope: (v: string) => void;
  recurring: string;
  onRecurring: (v: string) => void;
  onClearFilters: () => void; // new filtter for clearing all filters at oncee
  statsOpen: boolean;
  onToggleStats: () => void;
  viewDropdownOptions?: Array<{ id: string; label: string; added: boolean }>;
  onAddView?: (id: string) => void;
  isViewSwitching?: boolean;
  selectedTagIds?: string[];
  onSelectedTagIdsChange?: (ids: string[]) => void;
  // startDate: Date | null;
  // onStartDateChange: (date: Date | null) => void;
  // dueDate: Date | null;
  // onDueDateChange: (date: Date | null) => void;
};

export function TaskFiltersToolbar(props: Props) {
  const {
    query,
    onQueryChange,
    view,
    onViewChange,
    activeStandardView,
    extraViewOptions = [],
    activeExtraViewId = null,
    onExtraViewSelect,
    showViewToggle = true,
    filtersOpen,
    onToggleFilters,
    workspaceOptions,
    workspace,
    onWorkspace,
    status,
    onStatus,
    priority,
    onPriority,
    assigned,
    onAssigned,
    scope,
    onScope,
    recurring,
    onRecurring,
    onClearFilters,
    statsOpen,
    onToggleStats,
    viewDropdownOptions,
    onAddView,
    isViewSwitching = false,
    selectedTagIds = [],
    onSelectedTagIdsChange,
    // startDate,
    // onStartDateChange,
    // dueDate,
    // onDueDateChange,
  } = props;
  
  const { data: statuses, isLoading: statusesLoading } = useTaskStatusesQuery();
  const { data: taskTags = [] } = useTags("TASK");
  const activeView = activeStandardView ?? view;

  const [viewMenuOpen, setViewMenuOpen] = React.useState(false);
  const viewMenuRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!viewMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!viewMenuRef.current?.contains(e.target as Node)) setViewMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [viewMenuOpen]);

  const hasActiveFilters =
    workspace !== "all" ||
    status !== "all" ||
    priority !== "all" ||
    assigned !== "all" ||
    scope !== "all" ||
    query !== "" ||
    recurring !== "all" ||
    selectedTagIds.length > 0;
  //  ||
  // !!startDate ||
  // !!dueDate;

  return (
    <div className="space-y-3 rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/90">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search tasks by title or ID…"
            className="h-10 rounded-xl border-border/70 bg-[#F3F4F6] pl-10 dark:border-white/10 dark:bg-white/5"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 gap-1.5 rounded-xl"
            onClick={onToggleFilters}
          >
            <SlidersHorizontal className="size-4" />
            {filtersOpen ? "Hide filters" : "Filters"}
          </Button>


          {showViewToggle ? (
            <div className="inline-flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-border/80 bg-muted/40 p-1 dark:border-white/10 dark:bg-white/5">
                <button
                  type="button"
                  onClick={() => onViewChange("grid")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                    activeView === "grid"
                      ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => onViewChange("list")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                    activeView === "list"
                      ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <List className="size-3.5" />
                  List
                </button>

                <button
                  type="button"
                  onClick={() => onViewChange("ganttchart")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                    activeView === "ganttchart"
                      ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-3.5"
                  >
                    <path d="M8 6h10" />
                    <path d="M18 6v12" />
                    <path d="M4 12h16" />
                    <path d="M6 12v6" />
                    <path d="M4 18h10" />
                  </svg>
                  Timeline
                </button>


                <button
                  type="button"
                  onClick={() => onViewChange("kanban")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                    activeView === "kanban"
                      ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Columns3 className="size-3.5" />
                  Kanban
                </button>
                <button
                  type="button"
                  onClick={() => onViewChange("calendar")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                    activeView === "calendar"
                      ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <CalendarRange className="size-3.5" />
                  Calendar
                </button>
                <button
                  type="button"
                  onClick={() => onViewChange("team")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                    activeView === "team"
                      ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Users className="size-3.5" />
                  Team
                </button>
                {extraViewOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onExtraViewSelect?.(opt.id)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                      activeExtraViewId === opt.id
                        ? "bg-background text-foreground shadow-sm dark:bg-neutral-800"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {isViewSwitching && (
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              )}
            </div>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 gap-1.5 rounded-xl"
            onClick={onToggleStats}
          >
            <BarChart2 className="size-4" />
            {statsOpen ? "Hide stats" : "Stats"}
          </Button>
          <div className="relative" ref={viewMenuRef}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 gap-1.5 rounded-xl"
              onClick={() => setViewMenuOpen((v) => !v)}
            >
              <Plus className="size-4" />
              View
              <ChevronDown className={cn("size-3.5 transition", viewMenuOpen && "rotate-180")} />
            </Button>
            {viewMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-40 rounded-lg border border-border/70 bg-card p-1 shadow-lg dark:border-white/10">
                {viewDropdownOptions && viewDropdownOptions.length > 0 ? (
                  viewDropdownOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs",
                        opt.added
                          ? "cursor-pointer text-[#6366F1] hover:bg-[#6366F1]/10"
                          : "text-foreground hover:bg-muted",
                      )}
                      onClick={() => { onAddView?.(opt.id); setViewMenuOpen(false); }}
                    >
                      <span>{opt.label}</span>
                      {opt.added && <span className="text-[10px]">Added</span>}
                    </button>
                  ))
                ) : (
                  <p className="px-2 py-2 text-xs text-muted-foreground flex items-center gap-1.5">
                    <span className="inline-flex size-4 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">1</span>
                    Please select a worksheet from the list above first.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {
        filtersOpen ? (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 items-end">
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3" /> Worksheet
              </span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={workspace}
                onChange={(e) => onWorkspace(e.target.value)}
              >
                {(workspaceOptions ?? [{ value: "all", label: "All worksheets" }]).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3" /> Status
              </span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={status}
                onChange={(e) => onStatus(e.target.value)}
                disabled={statusesLoading}
              >
                <option value="all">All statuses</option>
                {(statuses ?? []).map((s) => (
                  <option key={s.id} value={statusNameToValue(s.name)}>
                    {s.name}
                  </option>
                ))}
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3" /> Priority
              </span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={priority}
                onChange={(e) => onPriority(e.target.value)}
              >
                <option value="all">All priorities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="none">No priority</option>
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3" /> Assigned to
              </span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={assigned}
                onChange={(e) => onAssigned(e.target.value)}
              >
                <option value="all">Everyone</option>
                <option value="me">Me</option>
                <option value="unassigned">Unassigned</option>
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3" /> View
              </span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={scope}
                onChange={(e) => onScope(e.target.value)}
              >
                <option value="all">All tasks</option>
                <option value="due_7d">Due in next 7 days</option>
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Filter className="size-3" /> Recurring
              </span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={recurring}
                onChange={(e) => onRecurring(e.target.value)}
              >
                <option value="all">All Tasks</option>
                <option value="recurring">Recurring Only</option>
                <option value="non_recurring">Non-Recurring Only</option>
              </SelectField>
            </label>

            {taskTags.length > 0 && (
              <div className="md:col-span-3 lg:col-span-6 flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card p-2.5 dark:border-white/5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Filter className="size-3" /> Filter by Tags:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {taskTags.map((tag) => {
                    const isSelected = selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          if (onSelectedTagIdsChange) {
                            onSelectedTagIdsChange(
                              isSelected
                                ? selectedTagIds.filter((id) => id !== tag.id)
                                : [...selectedTagIds, tag.id]
                            );
                          }
                        }}
                        className={cn(
                          "transition-all duration-200",
                          isSelected
                            ? "scale-105 opacity-100 ring-2 ring-indigo-500/20"
                            : "opacity-50 grayscale hover:opacity-100 hover:grayscale-0 hover:scale-102"
                        )}
                      >
                        <TagPill name={tag.name} color={tag.color} className="font-bold text-[10px]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="md:col-span-3 lg:col-span-6 flex justify-end">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 w-fit px-1 text-[10px] font-medium dark:border-white/10 dark:bg-neutral-900 uppercase tracking-tight text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={onClearFilters}
                >
                  <X className="size-3" />
                  Clear Filters
                </Button>
              )}
            </div>
          </div>
        ) : null
      }
    </div >
  );
}
