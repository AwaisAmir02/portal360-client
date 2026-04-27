"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Bell,
  Building2,
  Calendar,
  Check,
  ClipboardList,
  Clock,
  FileText,
  Inbox,
  LayoutGrid,
  LineChart,
  ListTodo,
  TrendingUp,
  UserCircle,
  Users,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import {
  DeadlinesLineChart,
  OperationalAreaChart,
  TaskPipelineBarChart,
} from "@/components/dashboard/DashboardCharts";
import { useChecklistTemplatesQuery } from "@/hooks/use-checklist-templates";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import { usePortalSession, derivePortalLabels } from "@/hooks/use-portal-session";
import { useDashboardOverviewQuery } from "@/hooks/use-dashboard-overview";
import { useTasksListQuery } from "@/hooks/use-tasks-list";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { useTenantUsageQuery } from "@/hooks/use-tenant-usage";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import { activityPctFromOverview } from "@/lib/dashboard-from-overview";
import { cn } from "@/lib/utils";

const cardSurface =
  "rounded-2xl border border-border/60 bg-white/95 shadow-sm backdrop-blur-sm transition-all duration-300 hover:border-border/90 hover:shadow-md dark:border-white/10 dark:bg-neutral-900/95 dark:hover:border-white/15 dark:hover:shadow-lg dark:hover:shadow-black/20";
const cardLift = "hover:-translate-y-0.5";

function chartTooltipStyle() {
  return {
    borderRadius: 12,
    fontSize: 12,
    border: "1px solid rgba(148,163,184,0.25)",
    background: "rgba(15,23,42,0.94)",
    color: "#E2E8F0",
  };
}

function Segmented({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ label: string; value: DashboardPeriod; hint?: string }>;
  value: DashboardPeriod;
  onChange: (v: DashboardPeriod) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl border border-border/80 bg-muted/40 p-1 dark:border-white/10 dark:bg-white/5",
        className,
      )}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
            value === opt.value
              ? "bg-background text-foreground shadow-sm ring-1 ring-black/[0.04] dark:bg-neutral-800 dark:text-white dark:ring-white/10"
              : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
          )}
          title={opt.hint}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function humanizeProvider(provider: string) {
  switch (provider) {
    case "XERO":
      return "Xero";
    case "MYOB":
      return "MYOB";
    case "QUICKBOOKS":
      return "QuickBooks";
    case "GMAIL":
      return "Gmail";
    case "OUTLOOK":
      return "Outlook";
    default:
      return provider;
  }
}

function formatDate(value: string, formatter: Intl.DateTimeFormat) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatter.format(date);
}

function integrationProvidersLabel(providers: string[]) {
  if (providers.length === 0) return "No integrations";
  if (providers.length <= 2) return providers.map(humanizeProvider).join(", ");
  return `${humanizeProvider(providers[0])} + ${providers.length - 1} more`;
}

export type PortalDashboardProps = {
  displayName: string;
  companyName?: string;
  planLabel?: string;
};

type OverviewTaskRow = {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: string | null;
  worksheet?: { name?: string };
};

export function PortalDashboard({
  displayName,
  companyName,
  planLabel,
}: PortalDashboardProps) {
  const [range, setRange] = React.useState<DashboardPeriod>("Weekly");
  const [showCompletedSetupSteps, setShowCompletedSetupSteps] = React.useState(false);
  const [showSetupPanel, setShowSetupPanel] = React.useState(true);

  const { data: portalSession } = usePortalSession();
  const sessionLabels = React.useMemo(
    () => derivePortalLabels(portalSession),
    [portalSession],
  );

  const { data: integrations = [] } = useIntegrationsQuery({ enabled: Boolean(portalSession) });
  const { data: checklistTemplates = [] } = useChecklistTemplatesQuery(Boolean(portalSession));
  const { data: tenantUsage } = useTenantUsageQuery({ enabled: Boolean(portalSession) });
  const { data: teamMembers = [] } = useTeamMembersQuery();
  const { data: dashboardTasks = [] } = useTasksListQuery();

  const overviewRange =
    range === "Daily"
      ? "daily"
      : range === "Weekly"
        ? "weekly"
        : range === "Monthly"
          ? "monthly"
          : "all";
  const { data: overview } = useDashboardOverviewQuery(overviewRange, "full");

  const today = React.useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    [],
  );
  const dueDateFormatter = React.useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }),
    [],
  );

  const activityPct = activityPctFromOverview(overview);
  const comm = overview?.communication as
    | { folders?: number; files?: number; storageBytes?: number }
    | undefined;
  const tasksBlock = overview?.tasks as
    | {
      total?: number;
      active?: number;
      completed?: number;
      overdue?: number;
      dueInNext7Days?: number;
      byStatus?: Record<string, number>;
    }
    | undefined;
  const notif = overview?.notifications as { unread?: number } | undefined;
  const recentTasks = React.useMemo(
    () => ((overview?.recentTasks as OverviewTaskRow[] | undefined) ?? []),
    [overview?.recentTasks],
  );
  const worksheetsTotal = Number((overview?.worksheets as { total?: number } | undefined)?.total ?? 0);

  const providerNames = React.useMemo(
    () =>
      integrations
        .map((row) => row.provider)
        .filter((provider, index, all) => all.indexOf(provider) === index),
    [integrations],
  );
  const hasAccountingConnection = integrations.some((row) =>
    ["XERO", "MYOB", "QUICKBOOKS"].includes(row.provider),
  );
  const hasMailboxConnection = integrations.some((row) =>
    ["GMAIL", "OUTLOOK"].includes(row.provider),
  );
  const profileCompleted = Boolean(
    (portalSession?.userRes?.data as { profileCompleted?: boolean } | undefined)?.profileCompleted,
  );
  const hasWorksheet = worksheetsTotal > 0;
  const hasChecklistTemplates = checklistTemplates.length > 0;
  const hasTeam = teamMembers.length > 1;

  const checklistRows = React.useMemo(
    () =>
      [
        {
          key: "accounting",
          label: "Connect accounting files",
          description: hasAccountingConnection
            ? `Connected ${providerNames.map(humanizeProvider).join(", ")}`
            : "Sync Xero, MYOB, or QuickBooks to bring accounting data into the dashboard.",
          done: hasAccountingConnection,
          icon: Building2,
          href: "/marketplace" as const,
          cta: hasAccountingConnection ? "Connected" : "Connect",
        },
        {
          key: "mailbox",
          label: "Connect mailbox",
          description: hasMailboxConnection
            ? "Mail is connected and can feed the communication workspace."
            : "Add Gmail or Outlook to centralize client communication and keep alerts distinct.",
          done: hasMailboxConnection,
          icon: Inbox,
          href: "/marketplace" as const,
          cta: hasMailboxConnection ? "Connected" : "Connect",
        },
        {
          key: "profile",
          label: "Complete your profile",
          description: profileCompleted
            ? "Your profile is complete."
            : "Add your name, phone, company size, country, and timezone.",
          done: profileCompleted,
          icon: UserCircle,
          href: "/profile" as const,
          cta: profileCompleted ? "Done" : "Update",
        },
        {
          key: "worksheet",
          label: "Create a worksheet",
          description: hasWorksheet
            ? `${worksheetsTotal} worksheet${worksheetsTotal === 1 ? "" : "s"} ready.`
            : "Create your first worksheet to start structuring work.",
          done: hasWorksheet,
          icon: LayoutGrid,
          href: "/tasks" as const,
          cta: hasWorksheet ? "Done" : "Create",
        },
        {
          key: "checklist",
          label: "Set up checklist templates",
          description: hasChecklistTemplates
            ? `${checklistTemplates.length} checklist template${checklistTemplates.length === 1 ? "" : "s"} available.`
            : "Build reusable onboarding or delivery checklists.",
          done: hasChecklistTemplates,
          icon: ClipboardList,
          href: "/settings#checklist-templates" as const,
          cta: hasChecklistTemplates ? "Done" : "Configure",
        },
        {
          key: "team",
          label: "Invite your team",
          description: hasTeam
            ? `${Math.max(teamMembers.length - 1, 0)} teammate${Math.max(teamMembers.length - 1, 0) === 1 ? "" : "s"} active in the workspace.`
            : "Invite staff or client portal users to collaborate.",
          done: hasTeam,
          icon: Users,
          href: "/team" as const,
          cta: hasTeam ? "Done" : "Invite",
        },
      ] as const,
    [
      hasAccountingConnection,
      hasChecklistTemplates,
      hasMailboxConnection,
      hasTeam,
      hasWorksheet,
      profileCompleted,
      providerNames,
      teamMembers.length,
      worksheetsTotal,
      checklistTemplates.length,
    ],
  );

  const setupDoneCount = checklistRows.filter((row) => row.done).length;
  const setupPct = Math.round((setupDoneCount / checklistRows.length) * 100);
  const visibleChecklistRows = showCompletedSetupSteps
    ? checklistRows
    : checklistRows.filter((row) => !row.done);

  const taskStatusRows = React.useMemo(
    () =>
      Object.entries(tasksBlock?.byStatus ?? {}).map(([status, count]) => ({
        status,
        count: Number(count) || 0,
      })),
    [tasksBlock?.byStatus],
  );

  const taskProgressRows = React.useMemo(() => {
    const counts = new Map<string, number>([
      ["COMPLETED", 0],
      ["IN_PROGRESS", 0],
      ["REVIEW", 0],
      ["TODO", 0],
    ]);
    for (const task of dashboardTasks) {
      counts.set(task.status, (counts.get(task.status) ?? 0) + 1);
    }
    const total = dashboardTasks.length;
    return [
      { key: "COMPLETED", label: "Completed", count: counts.get("COMPLETED") ?? 0, tone: "bg-emerald-500" },
      { key: "IN_PROGRESS", label: "In progress", count: counts.get("IN_PROGRESS") ?? 0, tone: "bg-[#6366F1]" },
      { key: "REVIEW", label: "Review", count: counts.get("REVIEW") ?? 0, tone: "bg-violet-500" },
      { key: "TODO", label: "To do", count: counts.get("TODO") ?? 0, tone: "bg-amber-500" },
    ].map((row) => ({
      ...row,
      pct: total > 0 ? Math.round((row.count / total) * 100) : 0,
    }));
  }, [dashboardTasks]);

  const teamProgressRows = React.useMemo(() => {
    const rows = new Map<string, { id: string; label: string; total: number; completed: number }>();
    for (const member of teamMembers) {
      const label =
        member.fullName?.trim() ||
        [member.firstName, member.lastName].filter(Boolean).join(" ").trim() ||
        member.email;
      rows.set(member.id, { id: member.id, label, total: 0, completed: 0 });
    }
    const unassigned = { id: "unassigned", label: "Unassigned", total: 0, completed: 0 };
    for (const task of dashboardTasks) {
      const assigneeIds = Array.from(
        new Set(
          [
            task.assignedTo?.trim() ?? "",
            ...(task.assignees?.map((entry) => entry.user.id).filter(Boolean) ?? []),
          ].filter(Boolean),
        ),
      );
      const completed = task.status === "COMPLETED";
      if (assigneeIds.length === 0) {
        unassigned.total += 1;
        if (completed) unassigned.completed += 1;
        continue;
      }
      for (const id of assigneeIds) {
        const entry = rows.get(id);
        if (!entry) continue;
        entry.total += 1;
        if (completed) entry.completed += 1;
      }
    }

    const values = [...rows.values(), ...(unassigned.total > 0 ? [unassigned] : [])].map((row) => {
      const pct = row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0;
      return {
        ...row,
        pct,
      };
    });

    return values
      .sort((a, b) => b.total - a.total || b.pct - a.pct)
      .slice(0, 6);
  }, [dashboardTasks, teamMembers]);

  const taskProgressChartData = React.useMemo(
    () =>
      taskProgressRows.map((row) => ({
        label: row.label,
        value: row.count,
        fill:
          row.key === "COMPLETED"
            ? "#22c55e"
            : row.key === "IN_PROGRESS"
              ? "#6366F1"
              : row.key === "REVIEW"
                ? "#8b5cf6"
                : "#f59e0b",
      })),
    [taskProgressRows],
  );

  const teamProgressChartData = React.useMemo(
    () =>
      teamProgressRows.map((row) => ({
        label: row.label,
        value: row.pct,
        fill: row.pct >= 75 ? "#22c55e" : row.pct >= 40 ? "#6366F1" : "#f59e0b",
      })),
    [teamProgressRows],
  );

  const upcomingDeadlines = React.useMemo(
    () =>
      recentTasks
        .filter((task) => task.dueDate)
        .slice()
        .sort((a, b) => {
          const left = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
          const right = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
          return left - right;
        })
        .slice(0, 5),
    [recentTasks],
  );

  const periodTabs: Array<{ label: string; value: DashboardPeriod; hint: string }> = [
    { label: "Today", value: "Daily", hint: "24h" },
    { label: "Week", value: "Weekly", hint: "7d" },
    { label: "Month", value: "Monthly", hint: "30d" },
    { label: "All", value: "All", hint: "All time" },
  ];

  const taskStats = [
    {
      label: "Total tasks",
      value: String(tasksBlock?.total ?? 0),
      delta: `${tasksBlock?.dueInNext7Days ?? 0} due in 7 days`,
      href: "/tasks",
      icon: ListTodo,
      box: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200",
    },
    {
      label: "Active tasks",
      value: String(tasksBlock?.active ?? 0),
      delta: `${tasksBlock?.overdue ?? 0} overdue`,
      href: "/tasks?status=in_progress",
      icon: Zap,
      box: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
    },
    {
      label: "Completed tasks",
      value: String(tasksBlock?.completed ?? 0),
      delta: `${activityPct}% complete`,
      href: "/tasks?status=completed",
      icon: Check,
      box: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200",
    },
    {
      label: "Activity inbox",
      value: String(notif?.unread ?? 0),
      delta: tenantUsage?.planCode ? `Plan ${tenantUsage.planCode}` : "Open notifications page",
      href: "/notifications",
      icon: Bell,
      box: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200",
    },
  ] as const;

  const teamPresence = React.useMemo(
    () =>
      teamMembers.reduce(
        (acc, member) => {
          if (member.presenceStatus === "online") acc.online += 1;
          else if (member.presenceStatus === "on_call") acc.onCall += 1;
          else acc.offline += 1;
          return acc;
        },
        { online: 0, onCall: 0, offline: 0 },
      ),
    [teamMembers],
  );

  const storageMb =
    tenantUsage?.storage.usedBytes != null
      ? Math.round(tenantUsage.storage.usedBytes / (1024 * 1024))
      : 0;


  return (
    <PortalAppShell displayName={displayName} companyName={companyName}>
      <motion.div
        className="w-full space-y-5 p-4 md:p-6 lg:p-8"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <Card className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-white via-[#6366F1]/[0.05] to-[#6366F1]/[0.10] shadow-lg shadow-[#6366F1]/10 dark:border-white/10 dark:from-neutral-950 dark:via-[#6366F1]/10 dark:to-neutral-900">
          <CardContent className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#6366F1]">
                Workspace overview
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl dark:text-white">
                Welcome back,{" "}
                <span className="text-[#6366F1]">
                  {sessionLabels.displayName || displayName || "Portal 360"}
                </span>
              </h1>
              <p className="mt-2 text-sm text-muted-foreground md:text-base">
                {today}
                {planLabel ? (
                  <span className="font-semibold text-[#6366F1]"> · Plan: {planLabel}</span>
                ) : null}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="crm-pill">{comm?.folders ?? 0} folders</span>
                <span className="crm-pill">{comm?.files ?? 0} files</span>
                <span className="crm-pill">{teamMembers.length} team members</span>
                {/* <span className="crm-pill">
                  {teamMembers.length} {teamMembers.length === 1 ? 'team member' : 'team members'}
                </span> */}
                <span className="crm-pill">{integrationProvidersLabel(providerNames)}</span>
              </div>
            </div>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <Segmented
                options={periodTabs}
                value={range}
                onChange={(v) => setRange(v)}
              />
              <div className="grid grid-cols-2 gap-2 text-right text-xs text-muted-foreground sm:grid-cols-4">
                <div>
                  <p className="font-semibold text-foreground">{setupPct}%</p>
                  <p>Onboarding</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">{activityPct}%</p>
                  <p>Activity</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">{tenantUsage?.users.percentUsed ?? 0}%</p>
                  <p>Seats</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">{tenantUsage?.storage.percentUsed ?? 0}%</p>
                  <p>Storage</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {showSetupPanel ? (
          <Card className="relative overflow-hidden rounded-2xl border-2 border-[#6366F1]/30 bg-gradient-to-br from-white via-[#6366F1]/[0.04] to-[#6366F1]/10 shadow-lg shadow-[#6366F1]/10 dark:border-[#6366F1]/35 dark:from-neutral-900 dark:via-[#6366F1]/10 dark:to-neutral-900">
            <div
              className="pointer-events-none absolute right-0 top-0 h-2 rounded-bl bg-[#6366F1] transition-all duration-500"
              style={{ width: `${setupPct}%` }}
            />
            <CardHeader className="pb-3 pt-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#6366F1]">
                    Setup checklist
                  </p>
                  <CardTitle className="mt-1 text-xl font-semibold tracking-tight dark:text-white">
                    Finish the workspace setup
                  </CardTitle>
                  <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                    The list below is driven by live account, integration, worksheet, template, and team data.
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  <div className="text-left sm:text-right">
                    <p className="text-3xl font-bold tabular-nums text-[#6366F1]">
                      {setupDoneCount}/{checklistRows.length}
                    </p>
                    <p className="text-xs text-muted-foreground">{setupPct}% complete</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="rounded-xl px-4"
                      onClick={() => setShowCompletedSetupSteps((value) => !value)}
                    >
                      {showCompletedSetupSteps ? "Hide completed" : "Show completed"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl px-4"
                      onClick={() => setShowSetupPanel(false)}
                    >
                      Hide setup
                    </Button>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pb-6 pt-0">
              <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>
                  {visibleChecklistRows.length === 0
                    ? "All setup steps are complete."
                    : `${checklistRows.length - visibleChecklistRows.length} completed steps hidden`}
                </span>
                <span>
                  {visibleChecklistRows.length}/{checklistRows.length} shown
                </span>
              </div>
              {visibleChecklistRows.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {visibleChecklistRows.map((step) => (
                    <div
                      key={step.key}
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-3 transition-all duration-200",
                        step.done
                          ? "border-border/50 bg-muted/30 text-muted-foreground dark:border-white/10 dark:bg-white/[0.04]"
                          : "border-[#6366F1]/35 bg-white shadow-sm ring-1 ring-[#6366F1]/15 dark:bg-[#6366F1]/10",
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={cn(
                            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                            step.done ? "bg-emerald-500/15 text-emerald-600" : "bg-[#6366F1]/15 text-[#6366F1]",
                          )}
                        >
                          {step.done ? <Check className="size-4" /> : <step.icon className="size-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">{step.label}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{step.description}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {step.done ? (
                          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                            Done
                          </span>
                        ) : null}
                        <Link
                          href={step.href}
                          className={cn(
                            "inline-flex h-8 items-center justify-center rounded-lg px-3 text-[11px] font-semibold uppercase transition",
                            step.done
                              ? "border border-border/60 bg-background text-foreground hover:bg-muted"
                              : "bg-[#6366F1] text-white hover:brightness-110",
                          )}
                        >
                          {step.cta}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
                  All setup steps are complete.
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-[#6366F1]/30 bg-[#6366F1]/[0.04] px-4 py-3 text-sm text-muted-foreground dark:border-[#6366F1]/35 dark:bg-[#6366F1]/10">
            <div>
              <p className="font-medium text-foreground dark:text-white">Workspace setup hidden</p>
              <p className="text-xs text-muted-foreground">Bring it back any time from the button on the right.</p>
            </div>
            <Button
              size="sm"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
              onClick={() => setShowSetupPanel(true)}
            >
              Show setup
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {taskStats.map((item) => (
            <Link key={item.label} href={item.href} className="block">
              <Card className={cn(cardSurface, cardLift, "group cursor-pointer")}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className={cn("flex size-11 items-center justify-center rounded-xl", item.box)}>
                      <item.icon className="size-5" />
                    </div>
                    <span className="text-xs font-semibold text-muted-foreground">{item.delta}</span>
                  </div>
                  <p className="mt-4 text-3xl font-bold tabular-nums tracking-tight">{item.value}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.label}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <Card className={cn(cardSurface)}>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6366F1]">Live progress</p>
                <CardTitle className="text-base font-semibold">Task and team bars</CardTitle>
                <p className="text-xs text-muted-foreground">Horizontal bars from live task and member data.</p>
              </div>
              <Badge variant="secondary" className="text-[10px] font-semibold uppercase tracking-wide">
                Dynamic
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-border/50 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Task flow</p>
                  <p className="text-sm font-semibold text-foreground dark:text-white">Horizontal bar chart</p>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">{dashboardTasks.length} tasks</span>
              </div>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={taskProgressChartData} layout="vertical" margin={{ top: 8, right: 12, left: 10, bottom: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="label" width={92} tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip contentStyle={chartTooltipStyle()} cursor={{ fill: "rgba(99,102,241,0.08)" }} />
                    <Bar dataKey="value" radius={[0, 10, 10, 0]} isAnimationActive animationDuration={800}>
                      {taskProgressChartData.map((row) => (
                        <Cell key={row.label} fill={row.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="space-y-3 rounded-2xl border border-border/50 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Team progress</p>
                  <p className="text-sm font-semibold text-foreground dark:text-white">Horizontal bar chart</p>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">{teamMembers.length} members</span>
              </div>
              <div className="h-[260px]">
                {teamProgressChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={teamProgressChartData} layout="vertical" margin={{ top: 8, right: 12, left: 10, bottom: 0 }}>
                      <XAxis type="number" hide domain={[0, 100]} />
                      <YAxis type="category" dataKey="label" width={110} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip contentStyle={chartTooltipStyle()} cursor={{ fill: "rgba(99,102,241,0.08)" }} />
                      <Bar dataKey="value" radius={[0, 10, 10, 0]} isAnimationActive animationDuration={800}>
                        {teamProgressChartData.map((row) => (
                          <Cell key={row.label} fill={row.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="rounded-xl border border-border/50 bg-background/80 px-3 py-2 text-sm text-muted-foreground dark:border-white/10 dark:bg-neutral-900/80">
                    No team progress data available yet.
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={cn(cardSurface)}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Workspace health</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 pt-0">
            {[
              {
                icon: Clock,
                label: `${tasksBlock?.overdue ?? 0} overdue tasks`,
                href: "/tasks?status=overdue",
                tone: "text-amber-600 bg-amber-500/10",
              },
              {
                icon: Calendar,
                label: `${tasksBlock?.dueInNext7Days ?? 0} due in 7 days`,
                href: "/tasks?scope=due_7d",
                tone: "text-orange-600 bg-orange-500/10",
              },
              {
                icon: FileText,
                label: `${comm?.files ?? 0} files in File Center`,
                href: "/file-center",
                tone: "text-sky-600 bg-sky-500/10",
              },
              {
                icon: TrendingUp,
                label: `${activityPct}% completion (range)`,
                href: "/tasks",
                tone: "text-emerald-600 bg-emerald-500/10",
              },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="inline-flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-sm transition-all duration-200 hover:border-[#6366F1]/25 hover:shadow-sm dark:border-white/10"
              >
                <span className={cn("flex size-8 items-center justify-center rounded-lg", item.tone)}>
                  <item.icon className="size-4" />
                </span>
                {item.label}
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className={cn("overflow-hidden", cardSurface)}>
          <CardHeader className="flex flex-col gap-3 border-b border-border/50 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                <LineChart className="size-4" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Operational analytics</CardTitle>
                <p className="text-xs text-muted-foreground">Revenue vs workload · {range} view</p>
              </div>
              <Badge variant="secondary" className="text-[10px] font-semibold uppercase tracking-wide">
                Live preview
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 pb-4 pt-4 lg:grid-cols-[1fr_240px]">
            <div className="rounded-2xl border border-border/50 bg-[#FAFBFC] p-2 dark:border-white/10 dark:bg-white/[0.03]">
              <OperationalAreaChart period={range} overview={overview} />
            </div>
            <div className="space-y-3 rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/5">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Task status
              </p>
              <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-neutral-900">
                <p className="text-xs font-medium text-muted-foreground">Completion</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-[#6366F1]">{activityPct}%</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-[#6366F1] transition-all duration-500 ease-out"
                    style={{ width: `${activityPct}%` }}
                  />
                </div>
              </div>
              <div className="space-y-2">
                {taskStatusRows.length > 0 ? (
                  taskStatusRows.map((row) => (
                    <div
                      key={row.status}
                      className="flex items-center justify-between rounded-xl border border-border/50 bg-background/80 px-3 py-2 text-sm dark:border-white/10 dark:bg-neutral-900/80"
                    >
                      <span className="truncate text-muted-foreground">{row.status.replace(/_/g, " ")}</span>
                      <span className="tabular-nums font-semibold">{row.count}</span>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl border border-border/50 bg-background/80 px-3 py-2 text-sm text-muted-foreground dark:border-white/10 dark:bg-neutral-900/80">
                    No task distribution available.
                  </div>
                )}
              </div>
            </div>
          </CardContent>
          <CardContent className="border-t border-border/50 pt-3 pb-4 dark:border-white/10">
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {[
                { k: "Folders", v: String(comm?.folders ?? 0) },
                { k: "Files", v: String(comm?.files ?? 0) },
                { k: "Storage (MB)", v: String(storageMb) },
                { k: "Unread notifications", v: String(notif?.unread ?? 0) },
              ].map((row) => (
                <div
                  key={row.k}
                  className="rounded-xl border border-border/50 bg-muted/30 px-3 py-2.5 dark:border-white/10 dark:bg-white/5"
                >
                  <p className="text-[11px] text-muted-foreground">{row.k}</p>
                  <p className="mt-0.5 text-base font-semibold tabular-nums">{row.v}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className={cn(cardSurface)}>
          <CardHeader className="pb-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Team</p>
            <CardTitle className="text-base font-semibold">Presence and progress</CardTitle>
            <p className="text-xs text-muted-foreground">Live team list from /api/team/members</p>
          </CardHeader>
          <CardContent className="grid gap-4 lg:grid-cols-[200px_1fr]">
            <div className="space-y-2 rounded-2xl border border-border/50 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Presence summary
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-background px-2 py-3 shadow-sm">
                  <p className="text-lg font-bold text-emerald-600">{teamPresence.online}</p>
                  <p className="text-muted-foreground">Online</p>
                </div>
                <div className="rounded-xl bg-background px-2 py-3 shadow-sm">
                  <p className="text-lg font-bold text-amber-600">{teamPresence.onCall}</p>
                  <p className="text-muted-foreground">On call</p>
                </div>
                <div className="rounded-xl bg-background px-2 py-3 shadow-sm">
                  <p className="text-lg font-bold text-muted-foreground">{teamPresence.offline}</p>
                  <p className="text-muted-foreground">Offline</p>
                </div>
              </div>
              <div className="rounded-xl border border-border/50 bg-background px-3 py-2.5 text-sm dark:border-white/10">
                <p className="font-semibold">{teamMembers.length} members</p>
                <p className="text-xs text-muted-foreground">Owner and client users loaded in real time.</p>
              </div>
            </div>
            <div className="space-y-2">
              {teamMembers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No team members loaded yet.</p>
              ) : (
                teamMembers.map((member) => {
                  const name =
                    member.fullName ||
                    [member.firstName, member.lastName].filter(Boolean).join(" ") ||
                    member.email;
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5 text-sm dark:border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {member.role} · {member.memberKind ?? "member"}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide",
                          member.presenceStatus === "online"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : member.presenceStatus === "on_call"
                              ? "bg-amber-500/10 text-amber-600"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {member.presenceStatus ?? "offline"}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className={cn("overflow-hidden", cardSurface, cardLift)}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6366F1]">
                  Activity hub
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-[#6366F1]/10 text-[#6366F1]">
                    <ListTodo className="size-4" />
                  </div>
                  <CardTitle className="text-base font-semibold">Recent tasks</CardTitle>
                </div>
              </div>
              <Link
                href="/tasks"
                className="text-xs font-semibold text-[#6366F1] transition hover:underline hover:brightness-110"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <ul className="space-y-2.5">
                {recentTasks.length === 0 ? (
                  <li className="text-sm text-muted-foreground">No recent tasks in this range.</li>
                ) : (
                  recentTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5 text-sm dark:border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium leading-snug">{task.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {task.worksheet?.name ? task.worksheet.name : "No worksheet"}
                          {task.dueDate ? ` · due ${formatDate(task.dueDate, dueDateFormatter)}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#6366F1]/40 bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#6366F1]">
                        {task.status}
                      </span>
                    </li>
                  ))
                )}
              </ul>
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Pipeline volume · <span className="text-foreground">{range}</span>
                </p>
                <TaskPipelineBarChart period={range} overview={overview} />
              </div>
            </CardContent>
          </Card>

          <Card className={cn("overflow-hidden", cardSurface, cardLift)}>
            <CardHeader className="flex flex-col gap-1 pb-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-600 dark:text-orange-400">
                Timeline scan
              </p>
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600">
                  <Calendar className="size-4" />
                </div>
                <CardTitle className="text-base font-semibold">Upcoming deadlines</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <ul className="space-y-2.5">
                {upcomingDeadlines.length === 0 ? (
                  <li className="text-sm text-muted-foreground">No upcoming deadlines in this period.</li>
                ) : (
                  upcomingDeadlines.map((task) => (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5 dark:border-white/10"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{task.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {task.worksheet?.name ? task.worksheet.name : "No worksheet"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-600">
                          {task.dueDate ? formatDate(task.dueDate, dueDateFormatter) : "No date"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{task.priority}</p>
                      </div>
                    </li>
                  ))
                )}
              </ul>
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Pressure trend · <span className="text-foreground">{range}</span>
                </p>
                <DeadlinesLineChart period={range} overview={overview} />
              </div>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </PortalAppShell>
  );
}
