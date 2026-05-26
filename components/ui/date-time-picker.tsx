"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { format, parse, isValid } from "date-fns";
import { CalendarDays, Clock, ChevronDown } from "lucide-react";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { cn } from "@/lib/utils";

// Value format mirrors datetime-local: "YYYY-MM-DDTHH:mm" or ""
type DateTimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

function parseValue(v: string) {
  if (!v) return { date: undefined as Date | undefined, hours: 9, minutes: 0 };
  const [datePart, timePart] = v.split("T");
  const parsed = datePart ? parse(datePart, "yyyy-MM-dd", new Date()) : null;
  const date = parsed && isValid(parsed) ? parsed : undefined;
  const [hStr, mStr] = (timePart ?? "09:00").split(":");
  const hours = Math.min(23, Math.max(0, parseInt(hStr ?? "9", 10) || 9));
  const minutes = Math.min(59, Math.max(0, parseInt(mStr ?? "0", 10) || 0));
  return { date, hours, minutes };
}

function toValue(date: Date | undefined, hours: number, minutes: number) {
  if (!date || !isValid(date)) return "";
  return `${format(date, "yyyy-MM-dd")}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = "Select date & time",
  disabled,
  className,
}: DateTimePickerProps) {
  const { date, hours, minutes } = parseValue(value);
  const [open, setOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement | null>(null);

  useOutsideClick(dropdownRef, () => setOpen(false));

  const h12 = hours % 12 || 12;
  const isPm = hours >= 12;

  const displayLabel = React.useMemo(() => {
    if (!date || !isValid(date)) return null;
    const mm = String(minutes).padStart(2, "0");
    return `${format(date, "EEE, MMM d, yyyy")} · ${h12}:${mm} ${isPm ? "PM" : "AM"}`;
  }, [date, hours, minutes, h12, isPm]);

  const emit = React.useCallback(
    (d: Date | undefined, h: number, m: number) => onChange(toValue(d, h, m)),
    [onChange],
  );

  const handleAmPm = (pm: boolean) => {
    const h = pm
      ? hours < 12 ? hours + 12 : hours
      : hours >= 12 ? hours - 12 : hours;
    emit(date, h, minutes);
  };

  const handleHour = (v: number) => {
    const h = isPm ? (v === 12 ? 12 : v + 12) : v === 12 ? 0 : v;
    emit(date, h, minutes);
  };

  return (
    <div ref={dropdownRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex h-10 w-full items-center gap-2 rounded-xl border border-border/60 bg-background px-3 text-sm transition",
          "hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
          open && "border-primary/50 ring-2 ring-primary/20",
          disabled && "cursor-not-allowed opacity-50",
          displayLabel ? "text-foreground" : "text-muted-foreground",
          className,
        )}
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate text-left">
          {displayLabel ?? placeholder}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-full overflow-hidden rounded-2xl border border-border/60 bg-popover shadow-lg">
          <div className="flex flex-col">
            <DayPicker
              mode="single"
              selected={date}
              onSelect={(d) => emit(d, hours, minutes)}
              className="p-3"
              classNames={{
                today: "font-bold text-primary",
                selected: "!bg-primary !text-primary-foreground rounded-full",
                day: "size-8 rounded-full text-sm",
              }}
            />

            <div className="border-t border-border/60 px-3 py-3">
              <div className="mb-2 flex items-center gap-1.5">
                <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Time
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={h12}
                  onChange={(e) => handleHour(parseInt(e.target.value, 10))}
                  className="h-9 rounded-lg border border-border/60 bg-background px-2 text-sm text-foreground outline-none focus:border-primary/50"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}
                    </option>
                  ))}
                </select>
                <span className="font-semibold text-muted-foreground">:</span>
                <select
                  value={minutes}
                  onChange={(e) =>
                    emit(date, hours, parseInt(e.target.value, 10))
                  }
                  className="h-9 rounded-lg border border-border/60 bg-background px-2 text-sm text-foreground outline-none focus:border-primary/50"
                >
                  {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, "0")}
                    </option>
                  ))}
                </select>
                <div className="flex overflow-hidden rounded-lg border border-border/60">
                  {(["AM", "PM"] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => handleAmPm(period === "PM")}
                      className={cn(
                        "px-2.5 py-1 text-xs font-semibold transition",
                        (period === "PM") === isPm
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted",
                      )}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-border/60 px-3 pb-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-8 w-full rounded-lg bg-primary/10 text-xs font-semibold text-primary transition hover:bg-primary/20"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
