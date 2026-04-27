"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CalendarRange, Columns3, Filter, LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";

export type TaskViewMode = "grid" | "list" | "kanban";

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
  onClearFilters: () => void; // new filtter for clearing all filters at oncee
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
    onClearFilters,
    // startDate,
    // onStartDateChange,
    // dueDate,
    // onDueDateChange,
  } = props;
  const activeView = activeStandardView ?? view;


  const hasActiveFilters =
    workspace !== "all" ||
    status !== "all" ||
    priority !== "all" ||
    assigned !== "all" ||
    scope !== "all" ||
    query !== "";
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

          <div className="relative">
            <CalendarRange className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="date"
              value={startDate instanceof Date ? startDate.toISOString().split('T')[0] : ""}
              onChange={(e) => {
                const val = e.target.value;
                onStartDateChange(val ? new Date(val) : null);
              }}
              className="h-10 rounded-xl border border-input bg-background pl-9 pr-3 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-ring dark:border-white/10 dark:bg-white/5"
            />
          </div>

          <div className="relative">
            <CalendarRange className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              type="date"
              value={dueDate instanceof Date ? dueDate.toISOString().split('T')[0] : ""}
              onChange={(e) => {
                const val = e.target.value;
                onDueDateChange(val ? new Date(val) : null);
              }}
              className="h-10 rounded-xl border border-input bg-background pl-9 pr-3 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-ring dark:border-white/10 dark:bg-white/5"
            />
          </div>

          {/* <Button type="button" variant="outline" size="sm" className="h-10 gap-1 rounded-xl">
            <CalendarRange className="size-4" />
            Start date
          </Button>
          <Button type="button" variant="outline" size="sm" className="h-10 gap-1 rounded-xl">
            <CalendarRange className="size-4" />
            Due date
          </Button> */}
          {showViewToggle ? (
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
          ) : null}
        </div>
      </div>

      {
        filtersOpen ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 items-end">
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
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Status</span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={status}
                onChange={(e) => onStatus(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="completed">Completed</option>
                <option value="in_progress">In progress</option>
                <option value="pending">Pending</option>
                <option value="review">Review</option>
                <option value="overdue">Overdue</option>
              </SelectField>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Priority</span>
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
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Assigned to</span>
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
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">View</span>
              <SelectField
                className="h-9 px-2 text-xs font-medium shadow-sm dark:border-white/10 dark:bg-neutral-900"
                value={scope}
                onChange={(e) => onScope(e.target.value)}
              >
                <option value="all">All tasks</option>
                <option value="due_7d">Due in next 7 days</option>
              </SelectField>
            </label>

            <div className="lg:col-span-5 flex justify-end">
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
