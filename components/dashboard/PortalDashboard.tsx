"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useDashboardOverviewQuery } from "@/hooks/use-dashboard-overview";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import {
  Bell,
  Calendar,
  Check,
  Clock,
  FileText,
  LayoutGrid,
  LineChart,
  ListTodo,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
  Mail,
  UserCircle,
  Link2,
} from "lucide-react";
import {
  DeadlinesLineChart,
  OperationalAreaChart,
  TaskPipelineBarChart,
} from "@/components/dashboard/DashboardCharts";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import { activityPctFromOverview } from "@/lib/dashboard-from-overview";
import { useTeamMembersQuery } from "@/hooks/use-team-members";

const accent = "bg-[#6366F1] text-white";

const cardSurface =
  "rounded-2xl border border-border/60 bg-white/95 shadow-sm backdrop-blur-sm transition-all duration-300 hover:border-border/90 hover:shadow-md dark:border-white/10 dark:bg-neutral-900/95 dark:hover:border-white/15 dark:hover:shadow-lg dark:hover:shadow-black/20";

const cardLift = "hover:-translate-y-0.5";

function Segmented({
  options,
  value,
  onChange,
  className,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl border border-border/80 bg-muted/40 p-1 dark:border-white/10 dark:bg-white/5",
        className
      )}
    >
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
            value === opt
              ? "bg-background text-foreground shadow-sm ring-1 ring-black/[0.04] dark:bg-neutral-800 dark:text-white dark:ring-white/10"
              : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export type PortalDashboardProps = {
  displayName: string;
  companyName?: string;
  planLabel?: string;
};

export function PortalDashboard({
  displayName,
  companyName,
  planLabel,
}: PortalDashboardProps) {
  const [range, setRange] = React.useState<DashboardPeriod>("Weekly");

  const overviewRange =
    range === "Daily"
      ? "daily"
      : range === "Weekly"
        ? "weekly"
        : range === "Monthly"
          ? "monthly"
          : "all";

  const { data: overview } = useDashboardOverviewQuery(overviewRange, "full");
  const { data: teamMembers = [] } = useTeamMembersQuery();

  const today = React.useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    []
  );

  const activityPct = activityPctFromOverview(overview);

  const comm = overview?.communication as
    | { folders?: number; files?: number; storageBytes?: number }
    | undefined;
  const tasksBlock = overview?.tasks as
    | {
        overdue?: number;
        dueInNext7Days?: number;
        byStatus?: Record<string, number>;
      }
    | undefined;
  const notif = overview?.notifications as { unread?: number } | undefined;
  const recentTasks = (overview?.recentTasks as Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    worksheet?: { name?: string };
  }>) ?? [];

  const setupSteps = [
    { label: "Connect mailbox", done: true, icon: Mail },
    { label: "Complete profile", done: true, icon: UserCircle },
    { label: "Invite your team", done: true, icon: Users },
    { label: "Sync transactions", done: true, icon: TrendingUp },
    { label: "Connect calendar", done: true, icon: Calendar },
    { label: "Connect CRM", done: true, icon: Link2 },
    {
      label: "Connect accounting files",
      done: false,
      icon: FileText,
      cta: "Marketplace",
      href: "/marketplace" as const,
    },
  ] as const;

  const doneCount = setupSteps.filter((s) => s.done).length;
  const setupPct = Math.round((doneCount / setupSteps.length) * 100);

  return (
    <PortalAppShell displayName={displayName} companyName={companyName}>
            <motion.div
              className="mx-auto max-w-[1400px] space-y-5 p-4 md:p-6 lg:p-8"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Set up workspace — 6/7 style checklist */}
              <Card className="relative overflow-hidden rounded-2xl border-2 border-[#6366F1]/35 bg-gradient-to-br from-white via-[#6366F1]/[0.05] to-[#6366F1]/10 shadow-lg shadow-[#6366F1]/12 transition-shadow duration-300 hover:shadow-xl hover:shadow-[#6366F1]/15 dark:border-[#6366F1]/40 dark:from-neutral-900 dark:via-[#6366F1]/10 dark:to-neutral-900">
                <div
                  className="pointer-events-none absolute right-0 top-0 h-2 rounded-bl bg-[#6366F1] transition-all duration-500"
                  style={{ width: `${setupPct}%` }}
                />
                <CardHeader className="pb-2 pt-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#6366F1]">
                        Set up your workspace
                      </p>
                      <CardTitle className="mt-1 text-xl font-semibold tracking-tight dark:text-white">
                        Finish onboarding to unlock Portal 360
                      </CardTitle>
                      <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                        Connect tools once — charts, tasks, and deadlines below follow the period you select (Daily /
                        Weekly / Monthly / All).
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                      <div className="text-left sm:text-right">
                        <p className="text-3xl font-bold tabular-nums text-[#6366F1]">
                          {doneCount}/{setupSteps.length}
                        </p>
                        <p className="text-xs text-muted-foreground">Steps complete · {setupPct}%</p>
                      </div>
                      <Button size="sm" className={cn("rounded-xl px-4 shadow-md shadow-[#6366F1]/25", accent)}>
                        Continue setup
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-2 pb-6 pt-0 sm:grid-cols-2">
                  {setupSteps.map((step) => (
                    <div
                      key={step.label}
                      className={cn(
                        "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-all duration-200",
                        step.done
                          ? "border-border/50 bg-muted/30 opacity-80 dark:bg-white/[0.04]"
                          : "border-[#6366F1]/45 bg-white/95 shadow-sm ring-1 ring-[#6366F1]/15 dark:bg-[#6366F1]/10"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            step.done ? "bg-emerald-500/15 text-emerald-600" : "bg-[#6366F1]/15 text-[#6366F1]"
                          )}
                        >
                          {step.done ? <Check className="size-4" /> : <step.icon className="size-4" />}
                        </div>
                        <span className="truncate text-sm font-medium">{step.label}</span>
                      </div>
                      {"cta" in step && step.cta ? (
                        "href" in step && step.href ? (
                          <Link
                            href={step.href}
                            className={cn(
                              "inline-flex h-8 shrink-0 items-center justify-center rounded-lg px-3 text-[11px] font-semibold uppercase text-white",
                              accent,
                            )}
                          >
                            {step.cta}
                          </Link>
                        ) : (
                          <Button size="sm" className={cn("shrink-0 rounded-lg text-[11px] font-semibold uppercase", accent)}>
                            {step.cta}
                          </Button>
                        )
                      ) : null}
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-foreground md:text-2xl dark:text-white">
                    <span className="bg-gradient-to-r from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-transparent dark:from-white dark:via-white dark:to-white/85">
                      Welcome back, {displayName || "Portal 360"}
                    </span>
                  </h1>
                  <span className="text-sm text-muted-foreground">{today}</span>
                  {planLabel ? (
                    <span className="text-xs font-semibold text-[#6366F1]">· Plan: {planLabel}</span>
                  ) : null}
                </div>
                <Segmented
                  options={["Daily", "Weekly", "Monthly", "All"]}
                  value={range}
                  onChange={(v) => setRange(v as DashboardPeriod)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {(() => {
                  const t = overview?.tasks as
                    | { total?: number; active?: number; completed?: number }
                    | undefined;
                  const w = overview?.worksheets as { total?: number } | undefined;
                  const leads = overview?.leads as { total?: number } | undefined | null;
                  const team = overview?.team as { activeMembers?: number } | undefined;
                  return [
                    {
                      label: "Team members",
                      value: team?.activeMembers != null ? String(team.activeMembers) : "—",
                      delta: "live",
                      icon: Sparkles,
                      box: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200",
                      deltaClass: "text-emerald-600 dark:text-emerald-400",
                    },
                    {
                      label: "Worksheets",
                      value: w?.total != null ? String(w.total) : "—",
                      delta: "live",
                      icon: LayoutGrid,
                      box: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200",
                      deltaClass: "text-emerald-600 dark:text-emerald-400",
                    },
                    {
                      label: "Active tasks",
                      value: t?.active != null ? String(t.active) : "—",
                      delta: "live",
                      icon: Zap,
                      box: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
                      deltaClass: "text-emerald-600 dark:text-emerald-400",
                    },
                    {
                      label: "Completed tasks",
                      value: t?.completed != null ? String(t.completed) : "—",
                      delta: leads?.total != null ? `${leads.total} leads` : "—",
                      icon: Check,
                      box: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200",
                      deltaClass: "text-muted-foreground",
                    },
                  ];
                })().map((m) => (
                  <Card
                    key={m.label}
                    className={cn(cardSurface, cardLift, "group")}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={cn(
                            "flex size-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105",
                            m.box
                          )}
                        >
                          <m.icon className="size-5" />
                        </div>
                        <span className={cn("text-xs font-semibold tabular-nums", m.deltaClass)}>{m.delta}</span>
                      </div>
                      <p className="mt-4 text-3xl font-bold tabular-nums tracking-tight">{m.value}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{m.label}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card className={cn(cardSurface)}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">Operational alerts</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-3 pt-0">
                  {(
                    [
                      {
                        icon: Clock,
                        label: `${tasksBlock?.overdue ?? 0} overdue tasks`,
                        tone: "text-amber-600 bg-amber-500/10",
                      },
                      {
                        icon: Calendar,
                        label: `${tasksBlock?.dueInNext7Days ?? 0} due in 7 days`,
                        tone: "text-orange-600 bg-orange-500/10",
                      },
                      {
                        icon: Bell,
                        label: `${notif?.unread ?? 0} unread notifications`,
                        tone: "text-violet-600 bg-violet-500/10",
                      },
                      {
                        icon: FileText,
                        label: `${comm?.files ?? 0} files in File Center`,
                        tone: "text-sky-600 bg-sky-500/10",
                      },
                      {
                        icon: TrendingUp,
                        label: `${activityPct}% completion (range)`,
                        tone: "text-emerald-600 bg-emerald-500/10",
                      },
                    ] as const
                  ).map((a) => (
                    <div
                      key={a.label}
                      className="inline-flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-sm transition-all duration-200 hover:border-[#6366F1]/25 hover:shadow-sm dark:border-white/10"
                    >
                      <span className={cn("flex size-8 items-center justify-center rounded-lg", a.tone)}>
                        <a.icon className="size-4" />
                      </span>
                      {a.label}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Charts — period drives all series */}
              <Card className={cn("overflow-hidden", cardSurface)}>
                <CardHeader className="flex flex-col gap-3 border-b border-border/50 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                      <LineChart className="size-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">Operational analytics</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        Revenue vs workload · same period as header (
                        <span className="font-semibold text-[#6366F1]">{range}</span>)
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-[10px] font-semibold uppercase tracking-wide">
                      Live preview
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 pb-4 pt-4 lg:grid-cols-[1fr_220px]">
                  <div className="rounded-2xl border border-border/50 bg-[#FAFBFC] p-2 dark:border-white/10 dark:bg-white/[0.03]">
                    <OperationalAreaChart period={range} overview={overview} />
                  </div>
                  <div className="space-y-2 rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      Snapshot
                    </p>
                    <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-neutral-900">
                      <p className="text-xs font-medium text-muted-foreground">Workspace activity</p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-[#6366F1]">{activityPct}%</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full bg-[#6366F1] transition-all duration-500 ease-out"
                          style={{ width: `${activityPct}%` }}
                        />
                      </div>
                      <p className="mt-2 text-[10px] text-muted-foreground">Scales with {range} view</p>
                    </div>
                  </div>
                </CardContent>
                <CardContent className="border-t border-border/50 pt-3 pb-4 dark:border-white/10">
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                    {[
                      {
                        k: "Folders",
                        v: String(comm?.folders ?? "—"),
                      },
                      {
                        k: "Files",
                        v: String(comm?.files ?? "—"),
                      },
                      {
                        k: "Storage (bytes)",
                        v: comm?.storageBytes != null ? comm.storageBytes.toLocaleString() : "—",
                      },
                      {
                        k: "Unread notifications",
                        v: String(notif?.unread ?? "—"),
                      },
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
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Staff</p>
                  <CardTitle className="text-base font-semibold">Team progress</CardTitle>
                  <p className="text-xs text-muted-foreground">From GET /api/team/members</p>
                </CardHeader>
                <CardContent className="space-y-2">
                  {teamMembers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No team members loaded (owner/staff only).</p>
                  ) : null}
                  {teamMembers.map((u) => {
                    const name =
                      u.fullName ||
                      [u.firstName, u.lastName].filter(Boolean).join(" ") ||
                      u.email;
                    const pct = 0;
                    return (
                      <div
                        key={u.id}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/40"
                      >
                        <div className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground ring-1 ring-border/50">
                          {name
                            .split(" ")
                            .map((w) => w[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between text-sm">
                            <span className="truncate font-medium">{name}</span>
                            <span className="tabular-nums text-muted-foreground">{pct}%</span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-[#6366F1]/80 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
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
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#6366F1] transition hover:underline hover:brightness-110"
                    >
                      View all
                    </button>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-0">
                    <ul className="space-y-2.5">
                      {recentTasks.length === 0 ? (
                        <li className="text-sm text-muted-foreground">No recent tasks in this range.</li>
                      ) : (
                        recentTasks.map((t) => (
                          <li
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5 text-sm dark:border-white/10"
                          >
                            <span className="min-w-0 flex-1 text-[13px] leading-snug">{t.title}</span>
                            <span
                              className={cn(
                                "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                                "border-[#6366F1]/40 bg-[#6366F1]/10 text-[#6366F1]",
                              )}
                            >
                              {t.status}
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
                      <CardTitle className="text-base font-semibold">Critical deadlines</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-0">
                    <ul className="space-y-2.5">
                      {[
                        { title: "task3", code: "PRJ-1042", when: "In 4 days", date: "Mar 30" },
                        { title: "user5454 review", code: "PRJ-0881", when: "In 9 days", date: "Apr 4" },
                        { title: "Quarterly filing", code: "OPS-12", when: "In 18 days", date: "Apr 13" },
                      ].map((d) => (
                        <li
                          key={d.title}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5 dark:border-white/10"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{d.title}</p>
                            <p className="text-[11px] text-muted-foreground">{d.code}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-600">
                              {d.when}
                            </p>
                            <p className="text-[11px] text-muted-foreground">{d.date}</p>
                          </div>
                        </li>
                      ))}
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
