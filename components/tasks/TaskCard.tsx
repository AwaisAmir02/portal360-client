"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Calendar, Copy, Layers, Loader2, Trash2, User, Clock, Check, Plus, UserPlus, X, Search } from "lucide-react";

import { TagPill } from "@/components/tags/TagPill";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { useUpdateTaskMutation } from "@/hooks/use-tasks-list";

// 1. STATUS STYLES (Modern Subtle Badges)
const getStatusLabel = (status: string, customStatusName?: string) => {
  if (customStatusName) return customStatusName;
  const s = status?.toLowerCase();
  if (s === "todo") return "To Do";
  if (s === "in_progress") return "In Progress";
  if (s === "review") return "Review";
  if (s === "completed") return "Completed";
  return status;
};

const getStatusStyle = (status: string) => {
  const s = status?.toLowerCase();
  if (s === "completed") return "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-500/20";
  if (s === "in_progress") return "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 border border-blue-200/50 dark:border-blue-500/20";
  if (s === "review") return "bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400 border border-violet-200/50 dark:border-violet-500/20";
  return "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400 border border-amber-200/50 dark:border-amber-500/20"; // To Do / Pending
};

const getPriorityLabel = (priority: string) => {
  const p = priority?.toLowerCase();
  if (p === "critical") return "Critical";
  if (p === "high") return "High";
  if (p === "medium") return "Medium";
  if (p === "low") return "Low";
  return "None";
};

const getPriorityStyle = (priority: string) => {
  const p = priority?.toLowerCase();
  if (p === "critical") return "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400 border border-rose-200/50 dark:border-rose-500/20";
  if (p === "high") return "bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400 border border-orange-200/50 dark:border-orange-500/20";
  if (p === "medium") return "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400 border border-sky-200/50 dark:border-sky-500/20";
  return "bg-slate-50 text-slate-500 dark:bg-slate-850 dark:text-slate-400 border border-slate-200/50 dark:border-slate-800";
};

function getDaysDetails(dueDateStr?: string) {
  if (!dueDateStr) return {
    dateText: "No Due Date", badgeText: "",
    tone: "text-slate-400", bgTone: ""
  };

  const [year, month, day] = dueDateStr.split("T")[0].split("-").map(Number);
  const due = new Date(year, month - 1, day);

  // ✅ Sydney "today" nikalo — timezone-aware
  const now = new Date();
  const sydneyMidnight = new Date(
    now.toLocaleDateString("en-AU", { timeZone: "Australia/Sydney" })
      .split("/").reverse().join("-") // DD/MM/YYYY → YYYY-MM-DD
  );

  const diffTime = due.getTime() - sydneyMidnight.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const formattedDate = due.toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric"
  });

  if (diffDays < 0) return {
    dateText: formattedDate,
    badgeText: `${Math.abs(diffDays)}d overdue`,
    tone: "text-rose-600 dark:text-rose-400",
    bgTone: "bg-rose-50 border-rose-100 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
  };
  if (diffDays === 0) return {
    dateText: formattedDate,
    badgeText: "Due Today",
    tone: "text-amber-600 dark:text-amber-400",
    bgTone: "bg-amber-50 border-amber-100 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20"
  };
  return {
    dateText: formattedDate,
    badgeText: `${diffDays}d left`,
    tone: "text-emerald-600 dark:text-emerald-400",
    bgTone: "bg-emerald-50 border-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
  };
}

export function TaskCard({
  task,
  index = 0,
  onView,
  onDuplicate,
  onDelete,
  variant = "default",
  isDuplicating = false,
  isDeleting = false,
}: {
  task: any;
  index?: number;
  onView?: (task: any) => void;
  onDuplicate?: (task: any) => void;
  onDelete?: (task: any) => void;
  variant?: "default" | "compact";
  isDuplicating?: boolean;
  isDeleting?: boolean;
}) {
  const compact = variant === "compact";
  const daysInfo = getDaysDetails(task.dueDate);

  // Hooks for mutations and team queries
  const updateTask = useUpdateTaskMutation();
  const { data: teamMembers = [] } = useTeamMembersQuery();

  const [isEditingDate, setIsEditingDate] = React.useState(false);
  const [tempDate, setTempDate] = React.useState(task.dueDate ? task.dueDate.split("T")[0] : "");

  const [isAssigneeDropdownOpen, setIsAssigneeDropdownOpen] = React.useState(false);
  const [selectedAssignees, setSelectedAssignees] = React.useState<string[]>([]);
  const [assigneeSearch, setAssigneeSearch] = React.useState("");

  // Create a ref to handle outside clicks for the custom assignee popover
  const assigneeRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isAssigneeDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (assigneeRef.current && !assigneeRef.current.contains(e.target as Node)) {
        setIsAssigneeDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isAssigneeDropdownOpen]);

  // Keep local date state in sync with task updates
  React.useEffect(() => {
    setTempDate(task.dueDate ? task.dueDate.split("T")[0] : "");
  }, [task.dueDate]);

  // Sync selected assignees locally when opening popover
  const taskAssigneeIds = React.useMemo(() => {
    return task.assignees?.map((a: any) => (typeof a === 'object' ? a.userId || a.id : a)) || [];
  }, [task.assignees]);

  React.useEffect(() => {
    if (isAssigneeDropdownOpen) {
      setSelectedAssignees(taskAssigneeIds);
      setAssigneeSearch("");
    }
  }, [isAssigneeDropdownOpen, taskAssigneeIds]);

  const handleDateSave = async () => {
    const originalDate = task.dueDate ? task.dueDate.split("T")[0] : "";
    if (tempDate !== originalDate) {
      try {
        await updateTask.mutateAsync({ id: task.id, patch: { dueDate: tempDate } });
      } catch (err) {
        console.error("Failed to update date inline", err);
        // Rollback state visually
        setTempDate(originalDate);
      }
    }
    setIsEditingDate(false);
  };

  const handleAssigneesSave = async () => {
    try {
      await updateTask.mutateAsync({ id: task.id, patch: { assignedToIds: selectedAssignees } });
    } catch (err) {
      console.error("Failed to update assignees inline", err);
    }
    setIsAssigneeDropdownOpen(false);
  };

  const toggleAssigneeLocal = (id: string) => {
    setSelectedAssignees(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const customStatusStyle = task.customStatus?.color
    ? {
      backgroundColor: `${task.customStatus.color}15`,
      color: task.customStatus.color,
      borderColor: `${task.customStatus.color}30`,
    }
    : undefined;

  const mappedAssignees = React.useMemo(() => {
    return (task.assignees || []).map((a: any) => {
      if (typeof a === 'string') return a;
      return a.fullName || a.name || a.userId || 'Unknown';
    });
  }, [task.assignees]);

  const getMemberLabel = (m: any) => m.fullName?.trim() || `${m.firstName || ''} ${m.lastName || ''}`.trim() || m.email || m.id;

  const filteredMembers = React.useMemo(() => {
    return teamMembers.filter((m: any) => {
      const label = getMemberLabel(m).toLowerCase();
      const email = (m.email || "").toLowerCase();
      const q = assigneeSearch.toLowerCase();
      return label.includes(q) || email.includes(q);
    });
  }, [teamMembers, assigneeSearch]);

  console.log("task.dueDate:", task.dueDate, "task id:", task.id);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ delay: index * 0.02, duration: 0.25, ease: "easeOut" }}
      whileHover={{ y: -1.5, transition: { duration: 0.15 } }}
      className={cn(
        "group relative flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:border-indigo-300 hover:shadow-md dark:border-white/10 dark:bg-slate-900/90 dark:hover:border-indigo-500/50",
        compact ? "p-3.5" : "p-4",
        "h-full"
      )}
    >
      {/* 1. TOP BADGES */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2.5">
        <div className="flex flex-wrap items-center gap-1">
          <span
            className={cn(
              "rounded-md px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide uppercase border",
              !task.customStatus && getStatusStyle(task.status)
            )}
            style={customStatusStyle}
          >
            {getStatusLabel(task.status, task.customStatus?.name)}
          </span>
          {task.priority && task.priority !== "none" && (
            <span className={cn("rounded-md px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide uppercase border", getPriorityStyle(task.priority))}>
              {getPriorityLabel(task.priority)}
            </span>
          )}
          {task.seriesId && (
            <span className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide uppercase bg-indigo-50 text-indigo-600 border border-indigo-200/50 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/20">
              Recurring
            </span>
          )}
        </div>
      </div>

      {/* 2. CODE & TITLE */}
      <div className="mb-2.5">
        <h3 className="text-[13.5px] font-bold leading-tight text-slate-800 dark:text-slate-100 line-clamp-2">
          <span className="text-[#6366F1] dark:text-indigo-400 mr-1.5 font-black tracking-tight">
            {task.code || `TSK-${task.id?.slice(-4).toUpperCase()}`}
          </span>
          {task.title}
        </h3>
      </div>

      {/* 3. METADATA INFOBAR (Client & Worksheet Stacked beautifully) */}
      <div className="mb-2.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/70 p-2.5 dark:bg-slate-950/30 border border-slate-100 dark:border-white/5">
        <div className="flex flex-col min-w-0">
          <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
            <User className="size-2.5 text-emerald-500" /> Client
          </span>
          <span className="truncate text-[11.5px] font-bold text-slate-700 dark:text-slate-200 leading-normal">
            {task.clientName || task.worksheet?.split(" / ")[0] || "No Client"}
          </span>
        </div>

        <div className="flex flex-col min-w-0 border-l border-slate-200/60 pl-2.5 dark:border-white/10">
          <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
            <Layers className="size-2.5 text-blue-500" /> Worksheet
          </span>
          <span className="truncate text-[11.5px] font-bold text-slate-700 dark:text-slate-200 leading-normal">
            {task.worksheet?.includes(" / ") ? task.worksheet.split(" / ").slice(1).join(" / ") : (task.worksheet || "N/A")}
          </span>
        </div>
      </div>

      {/* 4. DATES AREA (Inline Editable) */}
      <div className="mb-3 flex flex-col gap-1.5 rounded-xl border border-slate-100 p-2.5 dark:border-neutral-800/80 bg-white dark:bg-neutral-900/20">
        <div className="flex flex-col relative">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">Due Date</span>

          {isEditingDate ? (
            <div className="flex items-center gap-1.5 mt-0.5">
              <input
                type="date"
                value={tempDate}
                onChange={(e) => setTempDate(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleDateSave();
                  if (e.key === "Escape") setIsEditingDate(false);
                }}
                autoFocus
                className="h-8 flex-1 rounded-lg border border-indigo-200 bg-white px-2.5 text-xs text-slate-750 outline-none focus:border-[#6366F1] focus:ring-1 focus:ring-[#6366F1] dark:border-slate-700 dark:bg-slate-955 dark:text-slate-150"
              />
              <button
                onClick={handleDateSave}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3] transition-colors shadow-sm"
                title="Save Date"
              >
                <Check className="size-3.5" />
              </button>
              <button
                onClick={() => setIsEditingDate(false)}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors dark:bg-neutral-800 dark:text-slate-400 dark:hover:bg-neutral-700"
                title="Cancel"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <div
              className="group/date flex items-center justify-between cursor-pointer rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              onClick={() => setIsEditingDate(true)}
            >
              <span className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                {daysInfo.dateText}
              </span>
              {daysInfo.badgeText && (
                <span className={cn("rounded-md px-1.5 py-0.5 text-[9px] font-bold border tracking-wide uppercase", daysInfo.bgTone)}>
                  {daysInfo.badgeText}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Clock / Created info */}
        <div className="flex items-center gap-1 text-[10px] text-slate-400/90 mt-0.5 border-t border-slate-100 pt-1.5 dark:border-white/5">
          <Clock className="size-3 text-slate-300 dark:text-slate-500" />
          <span>
            Created {task?.createdDaysAgo !== undefined ? `${task.createdDaysAgo} days ago` : 'recently'}
          </span>
        </div>
      </div>

      {/* 5. BOTTOM ACTIONS & AVATARS */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-neutral-800/60">

        {/* Assignees (Inline Editable Popover) */}
        <div className="relative flex items-center" ref={assigneeRef}>
          <div
            className="flex items-center cursor-pointer group/assignee"
            onClick={() => setIsAssigneeDropdownOpen(!isAssigneeDropdownOpen)}
          >
            {mappedAssignees.length > 0 ? (
              <div className="flex -space-x-1.5 mr-1">
                {mappedAssignees.slice(0, 3).map((a: string, idx: number) => (
                  <div
                    key={`${a}-${idx}`}
                    className="flex size-6.5 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-slate-100 to-slate-200 text-[9px] font-black text-slate-700 shadow-sm transition-transform group-hover/assignee:-translate-y-0.5 dark:border-slate-900 dark:from-slate-800 dark:to-slate-700 dark:text-slate-300"
                    title={a}
                  >
                    {a.slice(0, 2).toUpperCase()}
                  </div>
                ))}
                {mappedAssignees.length > 3 && (
                  <div className="flex size-6.5 items-center justify-center rounded-full border-2 border-white bg-slate-50 text-[9px] font-black text-slate-500 shadow-sm dark:border-slate-900 dark:bg-slate-800 dark:text-slate-400">
                    +{mappedAssignees.length - 3}
                  </div>
                )}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-200 bg-slate-50/50 px-2 py-0.5 text-[10px] font-bold text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-500 dark:hover:bg-slate-850">
                <UserPlus className="size-3" /> Unassigned
              </span>
            )}
          </div>

          {/* Custom Popover for Inline Assignee Selection with Search, Checkboxes, and Save Button */}
          <AnimatePresence>
            {isAssigneeDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute bottom-full left-0 z-50 mb-3 w-64 rounded-xl border border-slate-250 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900 flex flex-col"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Assign Members</span>
                  <button
                    onClick={() => setIsAssigneeDropdownOpen(false)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>

                {/* Search Bar */}
                <div className="relative mb-2">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search team members..."
                    value={assigneeSearch}
                    onChange={(e) => setAssigneeSearch(e.target.value)}
                    className="h-7.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-8 pr-2.5 text-xs text-slate-700 outline-none focus:border-[#6366F1] focus:ring-1 focus:ring-[#6366F1] dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                  />
                </div>

                {/* Checklist Selection of Team Members */}
                <div className="max-h-40 overflow-y-auto space-y-0.5 mb-2.5 pr-0.5 custom-scrollbar">
                  {filteredMembers.length === 0 ? (
                    <div className="px-2 py-4 text-center text-xs text-slate-400">
                      No members found
                    </div>
                  ) : (
                    filteredMembers.map((member: any) => {
                      const isSelected = selectedAssignees.includes(member.id);
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => toggleAssigneeLocal(member.id)}
                          className={cn(
                            "flex w-full items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60",
                            isSelected && "bg-[#6366F1]/5 dark:bg-[#6366F1]/10"
                          )}
                        >
                          {/* Circle Avatar */}
                          <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/10 text-[9px] font-black text-[#6366F1] dark:bg-[#6366F1]/20">
                            {getMemberLabel(member).slice(0, 2).toUpperCase()}
                          </div>

                          {/* Name & Email */}
                          <div className="min-w-0 flex-1">
                            <div className={cn("font-bold text-slate-700 dark:text-slate-200 truncate leading-tight", isSelected && "text-[#6366F1] dark:text-indigo-400")}>
                              {getMemberLabel(member)}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate mt-0.5">
                              {member.email}
                            </div>
                          </div>

                          {/* Custom Checkbox */}
                          <div className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded border transition-all",
                            isSelected
                              ? "bg-[#6366F1] border-[#6366F1] text-white"
                              : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-805"
                          )}>
                            {isSelected && <Check className="size-2.5 stroke-[3.5]" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800 mt-auto">
                  <button
                    type="button"
                    onClick={() => setIsAssigneeDropdownOpen(false)}
                    className="h-7 px-2.5 rounded-lg text-[10.5px] font-bold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAssigneesSave}
                    className="h-7 px-3 rounded-lg bg-[#6366F1] hover:bg-[#5558E3] text-[10.5px] font-black text-white shadow-sm shadow-[#6366F1]/10 transition-all flex items-center gap-1"
                  >
                    <Check className="size-3" /> Save
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Buttons Action Control */}
        <div className="flex items-center justify-end gap-1 shrink-0">
          {onDuplicate && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={isDuplicating || isDeleting}
              className="h-7.5 w-7.5 rounded-lg border-slate-200 p-0 text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:border-neutral-800 dark:hover:bg-slate-800 dark:hover:text-slate-300 flex items-center justify-center"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(task);
              }}
              title="Duplicate Task"
            >
              {isDuplicating ? <Loader2 className="size-3.5 animate-spin" /> : <Copy className="size-3.5" />}
            </Button>
          )}

          {onDelete && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={isDeleting || isDuplicating}
              className="h-7.5 w-7.5 rounded-lg border-rose-100 p-0 text-rose-400 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:border-rose-950/30 dark:text-rose-500 dark:hover:bg-rose-950/20 dark:hover:border-rose-900/50 flex items-center justify-center"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(task);
              }}
              title="Delete Task"
            >
              {isDeleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
            </Button>
          )}

          <Button
            type="button"
            className="h-7.5 rounded-lg bg-[#6366F1] px-3.5 text-[11px] font-bold text-white shadow-sm shadow-[#6366F1]/10 hover:bg-[#5558E3] transition-all ml-0.5"
            onClick={() => onView?.(task)}
          >
            View
          </Button>
        </div>
      </div>
    </motion.article>
  );
}