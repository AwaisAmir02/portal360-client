"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Info } from "lucide-react";

interface TaskTimelineViewProps {
  tasks: any[];
  onOpenTask: (task: any) => void;
}

export function TaskGanttChart({ tasks, onOpenTask }: TaskTimelineViewProps) {
  // 1. ANCHOR TIMELINE FIXED RANGE (May 11, 2026 as per your design header)
  const baseDate = new Date(2026, 4, 11); 
  const totalDays = 25; 

  // Aaj ki strict configuration date (May 21, 2026)
  const todayDate = new Date(2026, 4, 21);
  todayDate.setHours(0, 0, 0, 0);

  // Generate reference array containing all calendar grid days
  const calendarDays = React.useMemo(() => {
    const days = [];
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      days.push({
        dateStr: d.toISOString().split("T")[0],
        dayNum: d.getDate(),
        dayLabel: d.toLocaleDateString("en-US", { weekday: "narrow" }), 
        monthLabel: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        timestamp: d.getTime()
      });
    }
    return days;
  }, []);

  // Find unique months for top dynamic tracking header line
  const uniqueMonths = React.useMemo(() => {
    const groups: { label: string; count: number }[] = [];
    calendarDays.forEach((day) => {
      const last = groups[groups.length - 1];
      if (last && last.label === day.monthLabel) {
        last.count++;
      } else {
        groups.push({ label: day.monthLabel, count: 1 });
      }
    });
    return groups;
  }, [calendarDays]);

  // 💡 MATHEMATICAL BACKEND DATA OFFSET MAPPER
  const getGridColumnRange = (createdDaysAgo: number, daysOffset: number) => {
    // 1. Calculate actual task start date based on today and createdDaysAgo
    const taskStartDate = new Date(todayDate);
    taskStartDate.setDate(todayDate.getDate() - (createdDaysAgo || 0));

    // 2. Calculate actual task end/due date based on today and daysOffset
    const taskDueDate = new Date(todayDate);
    taskDueDate.setDate(todayDate.getDate() + (daysOffset || 0));

    const msPerDay = 1000 * 60 * 60 * 24;
    
    // 3. Find day indices relative to timeline start (May 11)
    let startIdx = Math.floor((taskStartDate.getTime() - baseDate.getTime()) / msPerDay);
    let endIdx = Math.ceil((taskDueDate.getTime() - baseDate.getTime()) / msPerDay);

    // If due date is lesser than start date, safe fallback to start + 1 day
    if (endIdx <= startIdx) {
      endIdx = startIdx + 1;
    }

    // 4. Secure Boundaries Clamping (Prevent bars breaking outside our 25-day grid container)
    if (startIdx < 0) startIdx = 0; 
    if (endIdx > totalDays) endIdx = totalDays;
    if (startIdx >= totalDays) { 
      // Agar task Future ka hy or humari window range se bahar hy
      startIdx = totalDays - 1;
      endIdx = totalDays;
    }

    return {
      gridColumnStart: startIdx + 1, // CSS grids indexes start at 1
      gridColumnEnd: endIdx + 1,
    };
  };

  // Color Priorities Resolver
  const getPriorityColor = (priority?: string) => {
    const p = priority?.toLowerCase();
    if (p === "critical") return "bg-red-600 hover:bg-red-700 dark:bg-red-700";
    if (p === "high") return "bg-rose-500 hover:bg-rose-600 dark:bg-rose-600";
    if (p === "medium") return "bg-indigo-500 hover:bg-indigo-600 dark:bg-indigo-600";
    return "bg-emerald-500 hover:bg-emerald-600 dark:bg-emerald-600"; // Low or pending states
  };

  return (
    <div className="w-full rounded-2xl border border-slate-100 bg-white p-1 shadow-sm dark:border-neutral-800/70 dark:bg-neutral-900">
      
      {/* HEADER LEGEND CONTROLS */}
      <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-neutral-800/60">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Info className="size-3.5 text-indigo-500" />
          <span>Timeline maps live database tasks using real-time offset logs.</span>
        </div>
        
        {/* Indicators labels */}
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-red-600" /> Critical</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-rose-500" /> High</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-indigo-500" /> Medium</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-500" /> Low</span>
        </div>
      </div>

      {/* HORIZONTAL WORKSPACE OVERFLOW CONTAINER */}
      <div className="overflow-x-auto select-none">
        <div className="min-w-[1200px]">
          
          {/* TRACK CORES LAYOUT HEADER */}
          <div className="grid grid-cols-[260px_1fr] border-b border-slate-100 dark:border-neutral-800/60 bg-slate-50/50 dark:bg-neutral-900/40">
            <div className="flex items-end p-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Task Details
            </div>

            {/* Calendar tracks rendering engine */}
            <div className="grid" style={{ gridTemplateColumns: `repeat(${totalDays}, minmax(40px, 1fr))` }}>
              
              {/* Row 1: Month Groups */}
              <div className="col-span-full grid grid-cols-subgrid border-b border-slate-100 dark:border-neutral-800/40 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {uniqueMonths.map((m, idx) => (
                  <div key={idx} className="p-2 border-r border-slate-100 dark:border-neutral-800/40" style={{ gridColumnEnd: `span ${m.count}` }}>
                    {m.label}
                  </div>
                ))}
              </div>

              {/* Row 2: Days Tracker labels */}
              <div className="col-span-full grid grid-cols-subgrid text-center">
                {calendarDays.map((day, idx) => {
                  const isToday = day.dateStr === "2026-05-21";
                  return (
                    <div 
                      key={idx} 
                      className={cn(
                        "flex flex-col items-center py-2 text-[10px] font-semibold border-r border-slate-100 dark:border-neutral-800/20 text-slate-400",
                        isToday && "bg-indigo-50/60 text-indigo-600 font-bold dark:bg-indigo-950/30 dark:text-indigo-400"
                      )}
                    >
                      <span className="uppercase text-[9px] text-slate-300 dark:text-slate-500">{day.dayLabel}</span>
                      <span className={cn("mt-0.5 flex size-5 items-center justify-center rounded-full text-xs", isToday && "bg-indigo-600 text-white shadow-sm")}>
                        {day.dayNum}
                      </span>
                    </div>
                  );
                })}
              </div>

            </div>
          </div>

          {/* DYNAMIC TASKS ROW RECORDS LOOP */}
          <div className="divide-y divide-slate-100 dark:divide-neutral-800/50 relative">
            
            {tasks.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-400 font-medium">
                No active worksheet tasks mapped on timeline.
              </div>
            ) : (
              tasks.map((task) => {
                // Pass accurate backend numerical offset values
                const columnRange = getGridColumnRange(task.createdDaysAgo, task.daysOffset);
                
                return (
                  <div 
                    key={task.id} 
                    className="grid grid-cols-[260px_1fr] items-center hover:bg-slate-50/40 dark:hover:bg-neutral-800/20 group transition-colors duration-150"
                  >
                    {/* LEFT TASK METADATA CONTAINER */}
                    <div 
                      className="flex flex-col p-3 border-r border-slate-100 dark:border-neutral-800/60 min-w-0 cursor-pointer"
                      onClick={() => onOpenTask(task)}
                    >
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {task.title}
                      </span>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 font-medium">
                        <span className="text-indigo-500 font-bold tracking-tight dark:text-indigo-400">
                          {task.code || "TSK-CODE"}
                        </span>
                        <span>•</span>
                        <span className="truncate max-w-[120px] text-slate-500 dark:text-slate-400">
                          {typeof task.worksheet === "string" ? task.worksheet : "General Sheet"}
                        </span>
                        {task.seriesId && (
                          <>
                            <span>•</span>
                            <span className="rounded bg-indigo-500/10 px-1 py-0.5 text-[9px] font-bold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 border border-indigo-500/10">
                              Recurring
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* RIGHT PROGRESS BAR HORIZONTAL CONTAINER */}
                    <div 
                      className="grid h-full items-center relative py-2.5" 
                      style={{ gridTemplateColumns: `repeat(${totalDays}, minmax(40px, 1fr))` }}
                    >
                      {/* Background visual splitting lines */}
                      <div className="absolute inset-0 pointer-events-none grid grid-cols-subgrid">
                        {calendarDays.map((day, dIdx) => (
                          <div 
                            key={dIdx} 
                            className={cn(
                              "h-full border-r border-slate-100 dark:border-neutral-800/10",
                              day.dateStr === "2026-05-21" && "bg-indigo-50/5 border-r border-indigo-200/30"
                            )} 
                          />
                        ))}
                      </div>

                      {/* Render absolute progress horizontal bar */}
                      <div
                        onClick={() => onOpenTask(task)}
                        style={{
                          gridColumnStart: columnRange.gridColumnStart,
                          gridColumnEnd: columnRange.gridColumnEnd,
                        }}
                        className={cn(
                          "relative z-10 h-7 rounded-lg px-3 flex items-center shadow-sm text-[11px] font-bold text-white cursor-pointer select-none truncate transition-all duration-200 hover:scale-[1.005] hover:shadow-md",
                          getPriorityColor(task.priority)
                        )}
                        title={`${task.title} | ${task.dueLabel || 'No limit'}`}
                      >
                        <span className="truncate">{task.title}</span>
                      </div>
                    </div>

                  </div>
                );
              })
            )}

            {/* VERTICAL RED CURRENT TIMELINE INDICATOR BAR */}
            <div 
              className="absolute top-0 bottom-0 pointer-events-none z-20 border-l-2 border-dashed border-red-500/80"
              style={{
                gridColumnStart: calendarDays.findIndex(d => d.dateStr === "2026-05-21") + 1,
                left: `${260 + (calendarDays.findIndex(d => d.dateStr === "2026-05-21") * (100 / totalDays))}%` 
              }}
            />

          </div>
        </div>
      </div>
    </div>
  );
}