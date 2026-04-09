import { format, startOfDay } from "date-fns";

/** Parse `datetime-local` value or ISO-ish string to Date. */
export function parseLocalDateTimeInput(s: string): Date {
  if (!s?.trim()) return new Date(NaN);
  return new Date(s);
}

/** `datetime-local` / ISO → ISO string for API (`crm-activities-v2`). */
export function parseDatetimeLocalToIso(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString();
}

/** API ISO → `datetime-local` input value (local). */
export function isoToDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Display label for list rows (meetings, reminders, scheduled). */
export function formatCommListDateTime(s: string): string {
  const d = parseLocalDateTimeInput(s);
  if (Number.isNaN(d.getTime())) return s;
  return format(d, "EEE, MMM d · h:mm a");
}

/** Dedupe to start-of-day for DayPicker `marked` modifiers. */
export function uniqueDayMarkers(dates: Date[]): Date[] {
  const seen = new Set<string>();
  const out: Date[] = [];
  for (const d of dates) {
    if (Number.isNaN(d.getTime())) continue;
    const sd = startOfDay(d);
    const key = format(sd, "yyyy-MM-dd");
    if (!seen.has(key)) {
      seen.add(key);
      out.push(sd);
    }
  }
  return out;
}
