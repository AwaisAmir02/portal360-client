import type { LodgementFrequency, LodgementStatus } from "./types";

export function lodgementStatusColor(status: LodgementStatus): string {
  switch (status) {
    case "ACTIVE":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200";
    case "INACTIVE":
      return "border-zinc-500/30 bg-zinc-500/10 text-zinc-800 dark:text-zinc-200";
    case "NOT_APPLICABLE":
      return "border-indigo-500/30 bg-indigo-500/10 text-indigo-800 dark:text-indigo-200";
    default:
      return "border-zinc-500/30 bg-zinc-500/10 text-zinc-800 dark:text-zinc-200";
  }
}

export function lodgementFrequencyLabel(freq: LodgementFrequency): string {
  switch (freq) {
    case "MONTHLY":
      return "Monthly";
    case "QUARTERLY":
      return "Quarterly";
    case "ANNUAL":
      return "Annual";
    case "EVENT_BASED":
      return "Event-based";
    default:
      return String(freq);
  }
}

export function isLodgementOverdue(dueDateStr: string | null, lodgedAtStr: string | null): boolean {
  if (!dueDateStr || lodgedAtStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr);
  // Ensure we compare at midnight boundary
  const dueMidnight = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  return dueMidnight < today;
}

export function formatLodgementDue(dateStr: string | null): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function isDateInCurrentFinancialYear(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return false;
  
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed: 0 = Jan, 6 = Jul
  
  let fyStart: Date;
  let fyEnd: Date;
  
  if (currentMonth >= 6) { // July or later
    fyStart = new Date(currentYear, 6, 1); // 1 Jul of current year
    fyEnd = new Date(currentYear + 1, 5, 30, 23, 59, 59); // 30 Jun of next year
  } else { // June or earlier
    fyStart = new Date(currentYear - 1, 6, 1); // 1 Jul of previous year
    fyEnd = new Date(currentYear, 5, 30, 23, 59, 59); // 30 Jun of current year
  }
  
  return date >= fyStart && date <= fyEnd;
}
