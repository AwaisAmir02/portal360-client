"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { cn } from "@/lib/utils";
import type { Matcher } from "react-day-picker";

type CommAgendaCalendarProps = {
  /** Currently selected day (single). */
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
  /** Month shown (controlled). */
  month?: Date;
  onMonthChange?: (month: Date) => void;
  /** Days with a dot (e.g. has meeting). */
  markedDays?: Date[];
  className?: string;
};

/**
 * Styled month calendar for Communication Center (meetings / reminders / schedule).
 * Uses react-day-picker v9 + project tokens.
 */
export function CommAgendaCalendar({
  selected,
  onSelect,
  month,
  onMonthChange,
  markedDays = [],
  className,
}: CommAgendaCalendarProps) {
  const modifiers: Record<string, Matcher | Matcher[]> | undefined =
    markedDays.length > 0 ? { marked: markedDays } : undefined;

  return (
    
    <div
      className={cn(
        "rounded-xl border border-border/60 bg-card p-3 shadow-sm ring-1 ring-foreground/5 dark:border-white/10 max-w-75",
        className,
      )}
    >
      <DayPicker
        mode="single"
        month={month}
        onMonthChange={onMonthChange}
        selected={selected}
        onSelect={onSelect}
        showOutsideDays
        fixedWeeks
        modifiers={modifiers}
        modifiersClassNames={
          markedDays.length
            ? {
              marked:
                "[&_button]:relative [&_button]:after:absolute [&_button]:after:bottom-1 [&_button]:after:left-1/2 [&_button]:after:h-1.5 [&_button]:after:w-1.5 [&_button]:after:-translate-x-1/2 [&_button]:after:rounded-full [&_button]:after:bg-primary [&_button]:after:content-['']",
            }
            : undefined
        }
        classNames={{
          root: "w-full",
          months: "flex flex-col gap-2",
          month: "space-y-2",
          month_caption: "flex h-8 items-center justify-center px-1 relative mb-2",
          caption_label: "text-xs font-semibold tracking-tight",
          nav: "flex items-center gap-1",
          button_previous: cn(
            "absolute left-69 mt-5 inline-flex size-7 items-center justify-center rounded-lg border border-border/60 bg-background text-foreground",
            "hover:bg-muted hover:text-foreground aria-disabled:opacity-40 dark:border-white/10",
          ),
          button_next: cn(
            "absolute inline-flex size-7 items-center justify-center rounded-lg border border-border/60 bg-background text-foreground left-137 mt-5",
            "hover:bg-muted hover:text-foreground aria-disabled:opacity-40 dark:border-white/10",
          ),
          month_grid: "w-full border-collapse",
          weekdays: "flex gap-0.5",
          weekday:
            "w-8 flex-1 text-center text-[10px] font-medium uppercase text-muted-foreground pb-1",
          week: "mt-1 flex w-full gap-0.5",
          day: "relative flex-1 p-0 text-center text-sm [&:has([aria-selected])]:rounded-lg",
          day_button: cn(
            "mx-auto flex size-9 items-center justify-center rounded-lg font-medium text-foreground",
            "hover:bg-muted/80 aria-selected:hover:bg-primary aria-selected:hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/55",
          ),
          selected:
            "rounded-lg bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary",
          today: "font-bold text-primary underline underline-offset-4",
          outside: "text-muted-foreground/30",
          disabled: "text-muted-foreground/20",
        }}
      />
    </div>
  );
}
