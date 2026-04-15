"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Blocks, ClipboardList, HardDrive, Loader2, Shield, Trash2, Upload, User, Users } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { Palette, Sun, Moon, Eye } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/format-bytes";
import { apiDelete, apiErrorMessage, apiGet, apiPatch, apiPostForm, clearPortalTokens } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { IntegrationsMarketplace } from "@/components/marketplace/IntegrationsMarketplace";
import { useTenantUsageQuery } from "@/hooks/use-tenant-usage";
import {
  useChecklistTemplatesQuery,
  templateItemsAsStrings,
} from "@/hooks/use-checklist-templates";
import {
  useCreateChecklistTemplateMutation,
  useDeleteChecklistTemplateMutation,
  useUpdateChecklistTemplateMutation,
} from "@/hooks/use-checklist-template-mutations";
import { useTaskTemplatesQuery } from "@/hooks/use-task-templates";
import {
  useCreateTaskTemplateMutation,
  useDeleteTaskTemplateMutation,
  useUpdateTaskTemplateMutation,
} from "@/hooks/use-task-template-mutations";
import { derivePortalLabels, portalSessionQueryKey, usePortalSession } from "@/hooks/use-portal-session";
import {
  FONT_OPTIONS,
  getStoredFontPreference,
  setFontPreference,
  type AppFontKey,
} from "@/lib/font-preference";

const TABS = [
  { id: "usage", label: "Usage & plan", icon: HardDrive },
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "integrations", label: "Integrations", icon: Blocks },
  { id: "crm", label: "CRM", icon: Users },
  { id: "tasks", label: "Tasks & checklists", icon: ClipboardList },
] as const;

export type SettingsTabId = (typeof TABS)[number]["id"];

export function SettingsHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as SettingsTabId | null;

  const { data: session } = usePortalSession();
  const { isClientPortalUser } = React.useMemo(() => derivePortalLabels(session), [session]);

  const visibleTabs = React.useMemo(
    () =>
      isClientPortalUser
        ? TABS.filter(
            (t) =>
              t.id === "usage" ||
              t.id === "profile" ||
              t.id === "notifications" ||
              t.id === "appearance",
          )
        : TABS,
    [isClientPortalUser],
  );

  const activeTab = React.useMemo((): SettingsTabId => {
    if (tabParam && visibleTabs.some((t) => t.id === tabParam)) return tabParam;
    return visibleTabs[0]?.id ?? "usage";
  }, [tabParam, visibleTabs]);
  const activeTabConfig = visibleTabs.find((tab) => tab.id === activeTab) ?? visibleTabs[0]!;
  const tabDescriptions: Record<SettingsTabId, string> = {
    usage: "Plan health, capacity watchlists, and upgrade decisions.",
    profile: "Identity, personal details, and account preferences.",
    security: "Password and session controls.",
    notifications: "Alerts, live communication, and workspace prompts.",
    appearance: "Theme mode, eye comfort, and font preferences.",
    integrations: "Connected products and marketplace access.",
    crm: "CRM defaults, rules, and operational settings.",
    tasks: "Task templates, checklist templates, and delivery standards.",
  };

  const setTab = (id: SettingsTabId) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", id);
    router.push(`/settings?${next.toString()}`);
  };

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 rounded-[28px] border border-border/70 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.15),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,255,255,0.88))] p-6 shadow-sm dark:border-white/10 dark:bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.22),transparent_28%),linear-gradient(180deg,rgba(10,10,12,0.96),rgba(10,10,12,0.9))]">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#6366F1]">Workspace</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground dark:text-white">Settings</h1>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/20 bg-[#6366F1]/8 px-3 py-1 text-xs font-semibold text-[#6366F1]">
                <activeTabConfig.icon className="size-3.5" />
                {activeTabConfig.label}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {tabDescriptions[activeTab]}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:min-w-[340px]">
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Current view</p>
              <p className="mt-2 text-lg font-semibold text-foreground">{activeTabConfig.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Keep workspace controls grouped in one place.
              </p>
            </div>
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Access</p>
              <p className="mt-2 text-lg font-semibold text-foreground">
                {isClientPortalUser ? "Client portal" : "Workspace admin"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tabs adapt automatically to the signed-in role.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit rounded-[24px] border border-border/70 bg-white/85 p-3 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div className="px-2 pb-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Navigation</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Usage, profile, security, integrations, CRM, and task operations.
            </p>
          </div>
          {visibleTabs.map((item) => {
            const active = activeTab === item.id;
            return (
              <Button
                key={item.id}
                type="button"
                variant={active ? "default" : "ghost"}
                className={cn(
                  "mb-1 h-11 w-full justify-start gap-3 rounded-2xl px-3 text-left",
                  active
                    ? "bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/15 hover:bg-[#5558E3]"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground dark:hover:bg-white/[0.05]",
                )}
                onClick={() => setTab(item.id)}
              >
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-xl",
                    active ? "bg-white/15" : "bg-muted dark:bg-white/[0.06]",
                  )}
                >
                  <item.icon className="size-4 shrink-0" />
                </span>
                <span className="truncate">{item.label}</span>
              </Button>
            );
          })}
        </aside>

        <div className="min-w-0 space-y-4">
          {activeTab === "usage" ? <UsagePanel /> : null}
          {activeTab === "profile" ? <ProfilePlaceholderPanel /> : null}
          {activeTab === "security" ? <SecurityPlaceholderPanel /> : null}
          {activeTab === "notifications" ? <NotificationsPanel isClientPortalUser={isClientPortalUser} /> : null}
          {activeTab === "appearance" ? <AppearancePanel /> : null}
          {activeTab === "integrations" && !isClientPortalUser ? <IntegrationsPanel /> : null}
          {activeTab === "crm" && !isClientPortalUser ? <CrmPanel /> : null}
          {activeTab === "tasks" && !isClientPortalUser ? <TasksTemplatesPanel /> : null}
        </div>
      </div>
    </div>
  );
}

function usageStatus(percentUsed: number | null) {
  if (percentUsed == null) return { label: "Flexible", tone: "text-emerald-600 bg-emerald-500/10" };
  if (percentUsed >= 90) return { label: "Critical", tone: "text-red-600 bg-red-500/10" };
  if (percentUsed >= 75) return { label: "Watch", tone: "text-amber-600 bg-amber-500/10" };
  return { label: "Healthy", tone: "text-emerald-600 bg-emerald-500/10" };
}

function usageDisplay(label: string, used: number, limit: number | null) {
  if (label === "Storage") {
    return {
      used: formatBytes(used),
      limit: limit != null ? formatBytes(limit) : "unlimited",
    };
  }
  return {
    used: String(used),
    limit: limit != null ? String(limit) : "unlimited",
  };
}

function UsagePanel() {
  const { data: session } = usePortalSession();
  const { isClientPortalUser } = React.useMemo(() => derivePortalLabels(session), [session]);
  const { data: u, isPending, isError } = useTenantUsageQuery();

  if (isPending || !u) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card/70 p-6 dark:border-white/10">
        <p className="text-sm text-muted-foreground">Loading usage…</p>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-sm text-destructive">
        Could not load usage. Open Plans to review your subscription.
      </div>
    );
  }

  const rows = [
    { label: "Storage", used: u.storage.usedBytes, limit: u.storage.limitBytes, pct: u.storage.percentUsed },
    { label: "Team seats", used: u.users.used, limit: u.users.limit, pct: u.users.percentUsed },
    { label: "Worksheets", used: u.worksheets.used, limit: u.worksheets.limit, pct: u.worksheets.percentUsed },
    { label: "CRM contacts", used: u.contacts.used, limit: u.contacts.limit, pct: u.contacts.percentUsed },
    { label: "CRM entities", used: u.crmEntities.used, limit: u.crmEntities.limit, pct: u.crmEntities.percentUsed },
    { label: "Tasks", used: u.tasks.used, limit: u.tasks.limit, pct: u.tasks.percentUsed },
  ];

  const chartData = rows.map((r) => ({
    name: r.label,
    used: r.pct ?? 0,
    remaining: 100 - (r.pct ?? 0),
    usedRaw: r.used,
    limitRaw: r.limit,
  }));

  const COLORS = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#3B82F6'];
  const priorityRows = [...rows]
    .filter((row) => row.pct != null)
    .sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
    .slice(0, 3);
  const highestPressure = priorityRows[0] ?? null;
  const needsUpgrade =
    rows.some((row) => row.pct != null && row.pct >= 100) ||
    (u.storage.percentUsed != null && u.storage.percentUsed >= 100);
  const storageRemaining =
    u.storage.limitBytes != null ? Math.max(0, u.storage.limitBytes - u.storage.usedBytes) : null;
  const primaryAction =
    highestPressure == null
      ? "You have room across the workspace."
      : highestPressure.pct != null && highestPressure.pct >= 90
        ? `Immediate action needed on ${highestPressure.label.toLowerCase()}.`
        : highestPressure.pct != null && highestPressure.pct >= 75
          ? `${highestPressure.label} should be reviewed before it blocks the team.`
          : "Capacity is healthy, but review the watchlist before the next billing cycle.";

  return (
    <section className="space-y-6">
      <div className="rounded-[28px] border border-border/70 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.16),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,255,255,0.88))] p-6 shadow-sm dark:border-white/10 dark:bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.22),transparent_28%),linear-gradient(180deg,rgba(10,10,12,0.96),rgba(10,10,12,0.9))]">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Usage & plan</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">
                {u.planName ?? "Plan"}{u.planCode ? ` · ${u.planCode}` : null}
              </h2>
              {u.subscriptionStatus ? (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
                  {u.subscriptionStatus}
                </span>
              ) : null}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{primaryAction}</p>
            <p className="mt-2 max-w-2xl text-xs text-muted-foreground">
              Keep an eye on storage, seats, worksheets, contacts, and tasks from one place. The chart is a summary;
              the watchlist below is the operational source of truth.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[520px]">
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Plan status</p>
              <p className="mt-2 text-lg font-semibold text-foreground">{u.subscriptionStatus ?? "Active"}</p>
              <p className="mt-1 text-xs text-muted-foreground">Billing and limits stay visible here first.</p>
            </div>
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Highest pressure</p>
              <p className="mt-2 text-lg font-semibold text-foreground">
                {highestPressure ? highestPressure.label : "No pressure"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {highestPressure?.pct != null ? `${highestPressure.pct}% used` : "Unlimited or not tracked"}
              </p>
            </div>
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Storage remaining</p>
              <p className="mt-2 text-lg font-semibold text-foreground">
                {storageRemaining != null ? formatBytes(storageRemaining) : "Unlimited"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Useful before large uploads or file-share launches.</p>
            </div>
          </div>
        </div>
      </div>

        <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[24px] border border-border/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Capacity watchlist</p>
            <p className="mt-1 text-sm text-muted-foreground">These are the first limits likely to affect delivery.</p>
          </div>
          <div className="mt-4 space-y-3">
            {priorityRows.map((row) => {
              const status = usageStatus(row.pct ?? null);
              const display = usageDisplay(row.label, row.used, row.limit);
              return (
                <div key={row.label} className="rounded-2xl border border-border/60 bg-background/80 p-4 dark:border-white/10 dark:bg-neutral-950/70">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">{row.label}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {display.used} / {display.limit}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${status.tone}`}>
                      {status.label}
                    </span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-[#6366F1]"
                      style={{ width: `${Math.max(8, row.pct ?? 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-[24px] border border-border/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Action queue</p>
          {needsUpgrade && !isClientPortalUser ? (
            <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/8 p-4 dark:border-red-400/20 dark:bg-red-500/10">
              <p className="text-sm font-semibold text-red-700 dark:text-red-300">Limit reached</p>
              <p className="mt-1 text-sm text-muted-foreground">
                One or more usage meters are full. Upgrade the plan before uploads, seats, or task growth start
                blocking the team.
              </p>
              <div className="mt-3">
                <Link
                  href="/packages"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[#6366F1] px-4 text-sm font-semibold text-white hover:bg-[#5558E3]"
                >
                  Upgrade plan
                </Link>
              </div>
            </div>
          ) : null}
          <div className="mt-4 grid gap-3">
            <div className="rounded-2xl border border-border/60 bg-background/80 p-4 dark:border-white/10 dark:bg-neutral-950/70">
              <p className="font-semibold text-foreground">Storage hygiene</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Review large uploads, archive stale files, and keep client-share assets in reusable folders.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/80 p-4 dark:border-white/10 dark:bg-neutral-950/70">
              <p className="font-semibold text-foreground">Capacity planning</p>
              <p className="mt-1 text-sm text-muted-foreground">
                If seats, tasks, or contacts are near the cap, upgrade before the team hits a hard stop.
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/80 p-4 dark:border-white/10 dark:bg-neutral-950/70">
              <p className="font-semibold text-foreground">Operational note</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {isClientPortalUser
                  ? "Clients can review usage, but billing actions still sit with the workspace owner."
                  : "Owners should review this panel weekly before onboarding, imports, or large file campaigns."}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-[24px] border border-border/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-foreground">Usage limits overview</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              The chart is supporting context; decisions should come from the watchlist above.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 30, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="currentColor" className="opacity-10" />
                <XAxis type="number" domain={[0, 100]} hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} className="text-xs font-medium fill-muted-foreground" width={100} />
                <Tooltip
                  cursor={{ fill: "transparent" }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="rounded-lg border border-border bg-popover px-3 py-2 text-sm shadow-xl">
                          <p className="font-semibold">{data.name}</p>
                          <p className="text-muted-foreground">{data.used}% used</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="used" radius={[0, 4, 4, 0]} barSize={20}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
          {rows.map((r, i) => {
            const pieData = [
              { name: "Used", value: r.pct ?? 0 },
              { name: "Remaining", value: 100 - (r.pct ?? 0) }
            ];
            const status = usageStatus(r.pct ?? null);
            const display = usageDisplay(r.label, r.used, r.limit);

            return (
              <div key={r.label} className="relative overflow-hidden rounded-[24px] border border-border/70 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">{r.label}</p>
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${status.tone}`}>
                    {status.label}
                  </span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-2xl font-bold tracking-tight text-foreground">
                      {display.used}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      / {display.limit}
                    </p>
                  </div>
                  {r.limit != null ? (
                    <div className="size-14">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} innerRadius={16} outerRadius={26} dataKey="value" stroke="none" startAngle={90} endAngle={-270}>
                            <Cell fill={COLORS[i % COLORS.length]} />
                            <Cell fill="var(--muted)" className="opacity-30" />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        {!isClientPortalUser ? (
          <Link
            href="/packages"
            className="flex h-10 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Upgrade plan
          </Link>
        ) : null}
        <Link
          href="/file-center"
          className="flex h-10 items-center justify-center rounded-2xl border border-border bg-background px-5 text-sm font-semibold hover:bg-muted"
        >
          Manage storage
        </Link>
      </div>
    </section>
  );
}

type ProfileRow = {
  id: string;
  email: string;
  role: string;
  fullName?: string | null;
  profileImage?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  companySize?: string | null;
  designation?: string | null;
  country?: string | null;
  timezone?: string | null;
  profileCompleted?: boolean;
};

function profileToFormState(profile: ProfileRow) {
  return {
    fullName: profile.fullName ?? "",
    profileImage: profile.profileImage ?? "",
    phone: profile.phone ?? "",
    dateOfBirth: profile.dateOfBirth
      ? String(new Date(profile.dateOfBirth).toISOString().slice(0, 10))
      : "",
    companySize: profile.companySize ?? "",
    designation: profile.designation ?? "",
    country: profile.country ?? "",
    timezone: profile.timezone ?? "",
  };
}

function ProfilePlaceholderPanel() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: session } = usePortalSession();
  const { role } = React.useMemo(() => derivePortalLabels(session), [session]);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const profileQuery = useQuery({
    queryKey: ["users", "me", "profile"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ProfileRow>>("/api/users/me");
      return unwrapApiData(raw);
    },
  });

  const [saveMsg, setSaveMsg] = React.useState<string | null>(null);
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    fullName: "",
    profileImage: "",
    phone: "",
    dateOfBirth: "",
    companySize: "",
    designation: "",
    country: "",
    timezone: "",
  });
  const showProfileMessage = React.useCallback((message: string) => {
    setSaveMsg(message);
    window.setTimeout(() => setSaveMsg(null), 2500);
  }, []);
  const syncProfileState = React.useCallback(
    (profile: ProfileRow) => {
      qc.setQueryData(["users", "me", "profile"], profile);
      void qc.invalidateQueries({ queryKey: portalSessionQueryKey });
      void qc.invalidateQueries({ queryKey: ["team", "members"] });
      setForm(profileToFormState(profile));
    },
    [qc],
  );

  const updateMut = useMutation({
    mutationFn: async (payload: Partial<Omit<ProfileRow, "id" | "email" | "role">>) => {
      const raw = await apiPatch<ApiSuccessEnvelope<ProfileRow>, typeof payload>("/api/users/profile", payload);
      return unwrapApiData(raw);
    },
    onSuccess: (profile) => {
      syncProfileState(profile);
      showProfileMessage("Profile updated.");
    },
    onError: (error) => {
      showProfileMessage(apiErrorMessage(error) || "Could not update profile.");
    },
  });

  const uploadPhotoMut = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const raw = await apiPostForm<ApiSuccessEnvelope<ProfileRow>>(
        "/api/users/profile-image/upload",
        formData,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (profile) => {
      syncProfileState(profile);
      showProfileMessage("Profile photo updated.");
    },
    onError: (error) => {
      showProfileMessage(apiErrorMessage(error) || "Could not upload profile photo.");
    },
  });

  const deleteMut = useMutation({
    mutationFn: async () => {
      if (!profileQuery.data?.id) throw new Error("Missing profile id");
      const raw = await apiDelete<ApiSuccessEnvelope<unknown>>(`/api/users/${profileQuery.data.id}`);
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      if (typeof window !== "undefined") {
        clearPortalTokens();
      }
      router.push("/sign-in");
    },
  });

  React.useEffect(() => {
    if (!profileQuery.data) return;
    setForm(profileToFormState(profileQuery.data));
  }, [profileQuery.data]);

  const onSave = () => {
    if (!profileQuery.data) return;
    setSaveMsg(null);
    updateMut.mutate({
      fullName: form.fullName.trim() || undefined,
      phone: form.phone.trim() || undefined,
      dateOfBirth: form.dateOfBirth ? `${form.dateOfBirth}T00:00:00.000Z` : undefined,
      companySize: form.companySize.trim() || undefined,
      designation: form.designation.trim() || undefined,
      country: form.country.trim() || undefined,
      timezone: form.timezone.trim() || undefined,
    });
  };
  const initials =
    (form.fullName.trim() || profileQuery.data?.fullName?.trim() || profileQuery.data?.email || "P")
      .slice(0, 1)
      .toUpperCase();
  const profileImageUrl = form.profileImage.trim();

  if (profileQuery.isLoading || !session) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm dark:border-white/10">
        <p className="text-sm text-muted-foreground">Loading profile…</p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <ConfirmDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        title="Deactivate this account?"
        description="You will be signed out and this workspace user will be deactivated."
        confirmLabel="Deactivate"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteMut.isPending}
        onConfirm={async () => {
          await deleteMut.mutateAsync();
        }}
      />
      <div>
        <h2 className="text-xl font-bold text-foreground dark:text-white">Profile & Preferences</h2>
        <p className="mt-1 text-sm text-muted-foreground">Update your personal details and timezone here.</p>
      </div>
      <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-base">Your account</CardTitle>
          <p className="text-xs text-muted-foreground">{profileQuery.data?.email}</p>
          {saveMsg ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{saveMsg}</p> : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-3xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex size-20 items-center justify-center overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-[#6366F1] to-indigo-600 text-2xl font-bold text-white shadow-sm dark:border-white/10">
                {profileImageUrl ? (
                  <Image
                    src={profileImageUrl}
                    alt={`${form.fullName || profileQuery.data?.email || "Profile"} profile`}
                    width={80}
                    height={80}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground dark:text-white">Profile photo</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Upload an image so your account is recognizable across chat, team views, and workspace settings.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    const input = event.currentTarget;
                    const file = input.files?.[0];
                    if (!file) return;
                    void uploadPhotoMut.mutateAsync(file).finally(() => {
                      input.value = "";
                    });
                  }}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    disabled={uploadPhotoMut.isPending || updateMut.isPending}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploadPhotoMut.isPending ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Uploading…
                      </>
                    ) : (
                      <>
                        <Upload className="size-4" />
                        Upload photo
                      </>
                    )}
                  </Button>
                  {profileImageUrl ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-xl border-red-500/30 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                      disabled={uploadPhotoMut.isPending || updateMut.isPending}
                      onClick={() => updateMut.mutate({ profileImage: "" })}
                    >
                      <Trash2 className="size-4" />
                      Remove photo
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Full name</span>
              <Input value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} placeholder="Jane Doe" />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Phone</span>
              <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+1 415 ..." />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Company size</span>
              <Input value={form.companySize} onChange={(e) => setForm((f) => ({ ...f, companySize: e.target.value }))} placeholder="1-50" />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Designation</span>
              <Input value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))} placeholder="Accountant / CFO ..." />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Country</span>
              <Input value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} placeholder="United States" />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Timezone</span>
              <Input value={form.timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} placeholder="America/New_York" />
            </label>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
            <Button
              type="button"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={updateMut.isPending}
              onClick={onSave}
            >
              {updateMut.isPending ? "Saving…" : "Save profile"}
            </Button>
            {role === "ADMIN" ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-xl border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                disabled={deleteMut.isPending}
                onClick={() => setDeactivateOpen(true)}
              >
                Deactivate account
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">Account deletion is admin-only.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function SecurityPlaceholderPanel() {
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground dark:text-white">Security & Access</h2>
        <p className="mt-1 text-sm text-muted-foreground">Manage your passwords and two-factor authentication.</p>
      </div>
      <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-base">Change Password</CardTitle>
          <p className="text-xs text-muted-foreground">Ensure your account is using a long, random password to stay secure.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:max-w-md">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Current password</span>
              <Input type="password" placeholder="••••••••" />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">New password</span>
              <Input type="password" placeholder="••••••••" />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Confirm new password</span>
              <Input type="password" placeholder="••••••••" />
            </label>
          </div>
          <div className="pt-2">
            <Button
              type="button"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
            >
              Update password
            </Button>
          </div>
        </CardContent>
      </Card>
      
      <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
          <p className="text-xs text-muted-foreground">Terminate all active sessions to secure your account.</p>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="rounded-xl border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400">
            Sign out of all sessions
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}

function AppearancePanel() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const currentTheme =
    theme === "system" ? resolvedTheme ?? "light" : theme ?? resolvedTheme ?? "light";
  const [font, setFont] = React.useState<AppFontKey>("original");

  React.useEffect(() => {
    setFont(getStoredFontPreference());
  }, []);

  const themeCards: Array<{
    key: "light" | "dark" | "eye";
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: "light",
      label: "Light",
      description: "Clean, bright workspace for daytime work.",
      icon: Sun,
    },
    {
      key: "eye",
      label: "Eye comfort",
      description: "Warm tones and softer contrast for long sessions.",
      icon: Eye,
    },
    {
      key: "dark",
      label: "Dark",
      description: "Low-light mode for evening or focused work.",
      icon: Moon,
    },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground dark:text-white">Appearance</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a color mode and font stack that feels comfortable for the way you work.
        </p>
      </div>

      <Card className="rounded-2xl border-border/60 shadow-sm dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-base">Color mode</CardTitle>
          <p className="text-xs text-muted-foreground">
            Eye mode keeps the UI softer without forcing a full dark theme.
          </p>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {themeCards.map((card) => {
            const active = currentTheme === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setTheme(card.key)}
                className={cn(
                  "rounded-2xl border p-4 text-left transition-all duration-200",
                  active
                    ? "border-[#6366F1]/40 bg-[#6366F1]/10 shadow-sm"
                    : "border-border/60 bg-background/70 hover:border-[#6366F1]/25 hover:bg-muted/40 dark:border-white/10",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl",
                      active ? "bg-[#6366F1] text-white" : "bg-muted text-muted-foreground dark:bg-white/5",
                    )}
                  >
                    <card.icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground dark:text-white">{card.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{card.description}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border/60 shadow-sm dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-base">Font style</CardTitle>
          <p className="text-xs text-muted-foreground">
            Pick a font stack. The original option keeps the previous Portal 360 feel closest.
          </p>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {FONT_OPTIONS.map((option) => {
            const active = font === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => {
                  setFont(option.key);
                  setFontPreference(option.key);
                }}
                className={cn(
                  "rounded-2xl border p-4 text-left transition-all duration-200",
                  active
                    ? "border-[#6366F1]/40 bg-[#6366F1]/10 shadow-sm"
                    : "border-border/60 bg-background/70 hover:border-[#6366F1]/25 hover:bg-muted/40 dark:border-white/10",
                )}
                style={{ fontFamily: option.key === "serif" ? "Georgia, serif" : undefined }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground dark:text-white">{option.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{option.description}</p>
                  </div>
                  {active ? (
                    <span className="rounded-full bg-[#6366F1] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                      Active
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 rounded-xl border border-border/50 bg-card/70 p-3 text-sm text-foreground dark:border-white/10 dark:bg-white/[0.03] dark:text-white">
                  <p className="font-medium">{option.preview}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    ABC xyz 123 · quick brown fox
                  </p>
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>
    </section>
  );
}

function IntegrationsPanel() {
  return (
    <section className="space-y-4 rounded-2xl border border-border/60 bg-card p-6 shadow-sm dark:border-white/10">
      <h2 className="text-lg font-semibold">Integrations</h2>
      <p className="text-sm text-muted-foreground">
        Use Marketplace for full integration management, health checks, and sync operations.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/marketplace"
          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#6366F1] px-4 text-sm font-semibold text-white hover:bg-[#5558E3]"
        >
          Open Marketplace
        </Link>
      </div>
      <div className="mt-4 -mx-4 sm:mx-0 rounded-2xl border border-border/60">
        <IntegrationsMarketplace />
      </div>
    </section>
  );
}

function NotificationsPanel({ isClientPortalUser }: { isClientPortalUser: boolean }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
      <h2 className="text-lg font-semibold text-foreground dark:text-white">Notifications</h2>
      <p className="text-sm text-muted-foreground">
        Notifications are handled in their own inbox. Communication Center stays focused on messages, calls, and
        shared work; browser alerts keep task and system updates visible even when you are elsewhere.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/notifications"
          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#6366F1] px-4 text-sm font-semibold text-white hover:bg-[#5558E3]"
        >
          Open notifications
        </Link>
        <Link
          href="/communicationcenter"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold hover:bg-muted"
        >
          {isClientPortalUser ? "Open communication" : "Open Communication center"}
        </Link>
      </div>
    </section>
  );
}

function CrmPanel() {
  return (
    <section className="space-y-4 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
      <h2 className="text-lg font-semibold text-foreground dark:text-white">CRM settings</h2>
      <p className="text-sm text-muted-foreground">
        Manage client visibility, portal access behavior, and workspace defaults from the CRM hub.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border/60 bg-background/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Portal access policy
          </p>
          <p className="mt-2 text-sm text-foreground">
            Clients get access to their own worksheets, can create tasks, and can update personal profile details.
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-background/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            File center sharing
          </p>
          <p className="mt-2 text-sm text-foreground">
            Folder-level access can be granted to client portal users from the client File workspace.
          </p>
        </div>
      </div>
      <Link
        href="/crm-v2"
        className="inline-flex h-10 items-center justify-center rounded-xl bg-[#6366F1] px-4 text-sm font-semibold text-white hover:bg-[#5558E3]"
      >
        Open CRM & portal settings
      </Link>
    </section>
  );
}

function TasksTemplatesPanel() {
  const { data: rows = [], isLoading } = useChecklistTemplatesQuery(true);
  const createMut = useCreateChecklistTemplateMutation();
  const updateMut = useUpdateChecklistTemplateMutation();
  const deleteMut = useDeleteChecklistTemplateMutation();

  const [name, setName] = React.useState("");
  const [lines, setLines] = React.useState("");

  return (
    <section className="space-y-6">
      <div id="checklist-templates" className="scroll-mt-24 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
        <h2 className="text-lg font-semibold text-foreground dark:text-white">Checklist templates</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Step 1: checklist lines. Step 2 below: task presets (title + description + optional checklist template).
        </p>

        <div className="mt-4 space-y-3">
          <label className="space-y-1.5">
            <span className="text-xs font-medium">Template name</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Month-end close" />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium">Lines (one per line)</span>
            <textarea
              className="min-h-[120px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm dark:border-white/10"
              value={lines}
              onChange={(e) => setLines(e.target.value)}
              placeholder={"Reconcile bank\nPost journals\nReview GST"}
            />
          </label>
          <Button
            type="button"
            className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
            disabled={name.trim().length < 1 || createMut.isPending}
            onClick={() => {
              const items = lines
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean);
              if (name.trim().length < 1) return;
              void createMut
                .mutateAsync({ name: name.trim(), items: items.length ? items : ["Item 1"] })
                .then(() => {
                  setName("");
                  setLines("");
                });
            }}
          >
            {createMut.isPending ? "Saving…" : "Save template"}
          </Button>
          {createMut.isError ? (
            <p className="text-sm text-destructive">{(createMut.error as Error)?.message ?? "Could not save."}</p>
          ) : null}
        </div>
      </div>

      <div id="task-templates" className="scroll-mt-24 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
        <h3 className="text-sm font-semibold text-foreground dark:text-white">Your templates</h3>
        {isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No templates yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {rows.map((r) => (
              <TemplateRow
                key={r.id}
                row={r}
                onRename={(id, nextName) => void updateMut.mutateAsync({ id, patch: { name: nextName } })}
                onSaveLines={(id, text) => {
                  const items = text
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  void updateMut.mutateAsync({ id, patch: { items: items.length ? items : ["Item"] } });
                }}
                onDelete={(id) => void deleteMut.mutateAsync(id)}
                busy={updateMut.isPending || deleteMut.isPending}
              />
            ))}
          </ul>
        )}
      </div>

      <TaskTemplatesSettingsSection />
    </section>
  );
}

function TaskTemplatesSettingsSection() {
  const { data: checklistRows = [] } = useChecklistTemplatesQuery(true);
  const { data: taskRows = [], isLoading } = useTaskTemplatesQuery(true);
  const createMut = useCreateTaskTemplateMutation();
  const updateMut = useUpdateTaskTemplateMutation();
  const deleteMut = useDeleteTaskTemplateMutation();

  const [name, setName] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [checklistId, setChecklistId] = React.useState("");

  return (
    <>
      <div className="rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
        <h2 className="text-lg font-semibold text-foreground dark:text-white">Task templates</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Preset title and description for common tasks. Optionally link a checklist template — new tasks inherit it when
          you pick this preset.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-medium">Preset name</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Client onboarding" />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium">Default task title</span>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title when applied" />
          </label>
        </div>
        <label className="mt-3 block space-y-1.5">
          <span className="text-xs font-medium">Default description (optional)</span>
          <textarea
            className="min-h-[72px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm dark:border-white/10"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="mt-3 block space-y-1.5">
          <span className="text-xs font-medium">Checklist template (optional)</span>
          <select
            className="h-10 w-full max-w-md rounded-md border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
            value={checklistId}
            onChange={(e) => setChecklistId(e.target.value)}
          >
            <option value="">None</option>
            {checklistRows.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          className="mt-3 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
          disabled={name.trim().length < 1 || title.trim().length < 2 || createMut.isPending}
          onClick={() => {
            void createMut
              .mutateAsync({
                name: name.trim(),
                title: title.trim(),
                ...(description.trim() ? { description: description.trim() } : {}),
                ...(checklistId.trim() ? { checklistTemplateId: checklistId.trim() } : {}),
              })
              .then(() => {
                setName("");
                setTitle("");
                setDescription("");
                setChecklistId("");
              });
          }}
        >
          {createMut.isPending ? "Saving…" : "Save task template"}
        </Button>
        {createMut.isError ? (
          <p className="mt-2 text-sm text-destructive">{(createMut.error as Error)?.message ?? "Could not save."}</p>
        ) : null}
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
        <h3 className="text-sm font-semibold text-foreground dark:text-white">Your task templates</h3>
        {isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        ) : taskRows.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No task templates yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {taskRows.map((r) => (
              <TaskTemplateEditRow
                key={r.id}
                row={r}
                checklistOptions={checklistRows}
                onUpdate={(id, patch) => void updateMut.mutateAsync({ id, patch })}
                onDelete={(id) => void deleteMut.mutateAsync(id)}
                busy={updateMut.isPending || deleteMut.isPending}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function TaskTemplateEditRow({
  row,
  checklistOptions,
  onUpdate,
  onDelete,
  busy,
}: {
  row: {
    id: string;
    name: string;
    title: string;
    description: string | null;
    checklistTemplateId: string | null;
  };
  checklistOptions: Array<{ id: string; name: string }>;
  onUpdate: (id: string, patch: Record<string, string | undefined>) => void;
  onDelete: (id: string) => void;
  busy: boolean;
}) {
  const [editName, setEditName] = React.useState(row.name);
  const [editTitle, setEditTitle] = React.useState(row.title);
  const [editDesc, setEditDesc] = React.useState(row.description ?? "");
  const [editCl, setEditCl] = React.useState(row.checklistTemplateId ?? "");

  React.useEffect(() => {
    setEditName(row.name);
    setEditTitle(row.title);
    setEditDesc(row.description ?? "");
    setEditCl(row.checklistTemplateId ?? "");
  }, [row]);

  return (
    <li className="rounded-xl border border-border/50 bg-muted/15 p-3 dark:border-white/10">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={editName} onChange={(e) => setEditName(e.target.value)} disabled={busy} placeholder="Name" />
        <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} disabled={busy} placeholder="Title" />
      </div>
      <textarea
        className="mt-2 min-h-[64px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm dark:border-white/10"
        value={editDesc}
        onChange={(e) => setEditDesc(e.target.value)}
        disabled={busy}
        placeholder="Description"
      />
      <select
        className="mt-2 h-9 w-full max-w-md rounded-md border border-input bg-background px-2 text-sm dark:border-white/10"
        value={editCl}
        onChange={(e) => setEditCl(e.target.value)}
        disabled={busy}
      >
        <option value="">No checklist template</option>
        {checklistOptions.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          className="rounded-lg bg-[#6366F1] text-white"
          disabled={busy || editName.trim().length < 1 || editTitle.trim().length < 2}
          onClick={() =>
            onUpdate(row.id, {
              name: editName.trim(),
              title: editTitle.trim(),
              description: editDesc.trim(),
              checklistTemplateId: editCl.trim() || "",
            })
          }
        >
          Save
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-lg text-destructive"
          disabled={busy}
          onClick={() => onDelete(row.id)}
        >
          Delete
        </Button>
      </div>
    </li>
  );
}

function TemplateRow({
  row,
  onRename,
  onSaveLines,
  onDelete,
  busy,
}: {
  row: { id: string; name: string; items: unknown };
  onRename: (id: string, name: string) => void;
  onSaveLines: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  busy: boolean;
}) {
  const [editName, setEditName] = React.useState(row.name);
  const [editLines, setEditLines] = React.useState(() => templateItemsAsStrings(row.items).join("\n"));

  React.useEffect(() => {
    setEditName(row.name);
    setEditLines(templateItemsAsStrings(row.items).join("\n"));
  }, [row]);

  return (
    <li className="rounded-xl border border-border/50 bg-muted/15 p-3 dark:border-white/10">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Input
          className="max-w-md"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          disabled={busy}
        />
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-lg"
            disabled={busy || editName.trim() === row.name.trim()}
            onClick={() => onRename(row.id, editName.trim())}
          >
            Rename
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-lg text-destructive hover:bg-destructive/10"
            disabled={busy}
            onClick={() => onDelete(row.id)}
          >
            Delete
          </Button>
        </div>
      </div>
      <textarea
        className="mt-2 min-h-[88px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm dark:border-white/10"
        value={editLines}
        onChange={(e) => setEditLines(e.target.value)}
        disabled={busy}
      />
      <Button
        type="button"
        size="sm"
        className="mt-2 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]"
        disabled={busy}
        onClick={() => onSaveLines(row.id, editLines)}
      >
        Update lines
      </Button>
    </li>
  );
}
