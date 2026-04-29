import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Briefcase,
  CalendarClock,
  ClipboardCheck,
  Coins,
  FileClock,
  FileUp,
  Layers,
  Mail,
  MessageCircle,
  ShieldCheck,
  Zap,
} from "lucide-react";

export type AutomationTemplate = {
  id: string;
  title: string;
  description: string;
  /** Short label for filters */
  category:
    | "Emails"
    | "Tasks"
    | "Clients"
    | "Worksheets"
    | "Reminders"
    | "Files"
    | "Approvals";
  icon: LucideIcon;
  prompt: string;
};

/** Business-focused starter ideas — user taps to copy into the assistant */
export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  {
    id: "email-to-task",
    title: "Invoice email → task",
    description: "Turn payment or invoice emails into tracked work",
    category: "Emails",
    icon: Mail,
    prompt:
      "Whenever an email arrives about payment or an invoice, create a high‑priority task for the assigned accountant and add a short note to the client record.",
  },
  {
    id: "overdue-reminder",
    title: "Overdue task reminder",
    description: "Ping owners before deadlines slip",
    category: "Tasks",
    icon: Zap,
    prompt:
      "When a task becomes overdue, notify the person it’s assigned to and remind their team lead.",
  },
  {
    id: "follow-up-weekly",
    title: "Weekly document follow‑up",
    description: "Stay on top of missing tax items",
    category: "Reminders",
    icon: CalendarClock,
    prompt:
      "Every Friday, remind me to follow up with clients whose tax documents are still pending.",
  },
  {
    id: "worksheet-approval",
    title: "Worksheet sign‑off",
    description: "Send completed packs for review",
    category: "Worksheets",
    icon: ClipboardCheck,
    prompt:
      "When a worksheet is marked completed, send it for manager approval and notify the client after approval.",
  },
  {
    id: "file-upload-review",
    title: "New file → review task",
    description: "Nothing gets lost in the file center",
    category: "Files",
    icon: FileUp,
    prompt:
      "When a client uploads a file in the file center, attach it to their timeline, notify the assigned accountant, and create a review task.",
  },
  {
    id: "meeting-confirm",
    title: "Meeting & CRM update",
    description: "One action for schedule + record",
    category: "Clients",
    icon: Briefcase,
    prompt:
      "Set a meeting with this client next Monday, add a note in CRM with the agenda, and draft a short confirmation message for me to send.",
  },
  {
    id: "project-breakdown",
    title: "Project task plan",
    description: "Break a big request into milestones",
    category: "Tasks",
    icon: Layers,
    prompt:
      "A client asked us to deliver a new engagement. List the main milestones, suggest due dates, create tasks in the right worksheet, and set priorities for the team.",
  },
  {
    id: "payment-priority",
    title: "Payment keywords",
    description: "Escalate money conversations",
    category: "Emails",
    icon: Coins,
    prompt:
      "When an email arrives from a client about quotes, fees, or payment, tag it as billing and create a follow‑up task for finance.",
  },
  {
    id: "crm-note-from-chat",
    title: "Save communication to CRM",
    description: "Capture context without copy‑paste",
    category: "Clients",
    icon: MessageCircle,
    prompt:
      "Summarize today’s client messages and add a concise note to their CRM timeline.",
  },
  {
    id: "approval-rejection",
    title: "Approval rejected → fix list",
    description: "Close the loop after a “no”",
    category: "Approvals",
    icon: ShieldCheck,
    prompt:
      "When an approval is rejected, create a correction task for the submitter and notify them with what to fix.",
  },
  {
    id: "high-priority-escalation",
    title: "Urgent queue",
    description: "Surface what can’t wait",
    category: "Tasks",
    icon: Bell,
    prompt:
      "When a message is marked urgent, move it to the high‑priority queue and notify the practice manager.",
  },
  {
    id: "period-close",
    title: "Month‑end checklist",
    description: "Recurring team rhythm",
    category: "Reminders",
    icon: FileClock,
    prompt:
      "On the last business day of each month, remind the team to complete the closing checklist and post a summary to the team channel.",
  },
];
