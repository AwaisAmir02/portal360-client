"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Blocks, ClipboardList, HardDrive, Loader2, Shield, Trash2, Upload, User, Users, Sparkles, Check, RotateCcw, CheckCircle2, Image as ImageIcon } from "lucide-react";
import { Briefcase, CheckSquare, Layers, Plus, X, Zap } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { Palette, Sun, Moon, Eye, Tag as TagIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/format-bytes";
import { apiDelete, apiErrorMessage, apiGet, apiPatch, apiPost, apiPostForm, clearPortalTokens } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { IntegrationsMarketplace } from "@/components/marketplace/IntegrationsMarketplace";
import { useTenantUsageQuery } from "@/hooks/use-tenant-usage";
import { SubscriptionAddonsPanel } from "@/components/settings/SubscriptionAddonsPanel";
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
import { TaskStatusManager } from "@/components/tasks/TaskStatusManager";
import { CrmSettingsPanel } from "@/components/crm/CrmSettingsPanel";
import { TagsPanel } from "@/components/settings/TagsPanel";
import {
  FONT_OPTIONS,
  getStoredFontPreference,
  setFontPreference,
  type AppFontKey,
} from "@/lib/font-preference";
import { addToast } from "@heroui/react";

const TABS = [
  { id: "usage", label: "Usage & plan", icon: HardDrive },
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "branding", label: "Branding", icon: Sparkles },
  { id: "integrations", label: "Integrations", icon: Blocks },
  { id: "crm", label: "CRM", icon: Users },
  { id: "tasks", label: "Templates", icon: ClipboardList },
  { id: "tags", label: "Tags", icon: TagIcon },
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
    security: "Password, multi-factor authentication, and session controls.",
    notifications: "Alerts, live communication, and workspace prompts.",
    appearance: "Theme mode, eye comfort, and font preferences.",
    branding: "Customize your brand identity with logo and company name.",
    integrations: "Connected products and marketplace access.",
    crm: "Custom fields, saved filters, lead pipeline, and protected sensitive fields.",
    tasks: "Reusable standards for tasks, including checklists and subtask presets.",
    tags: "Centralized settings to create, search, and manage tags module-wise across CRM, Tasks, and Files.",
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
          {activeTab === "branding" && !isClientPortalUser ? <BrandingPanel /> : null}
          {activeTab === "integrations" && !isClientPortalUser ? <IntegrationsPanel /> : null}
          {activeTab === "crm" && !isClientPortalUser ? <CrmPanel /> : null}
          {activeTab === "tasks" && !isClientPortalUser ? <TasksTemplatesPanel /> : null}
          {activeTab === "tags" && !isClientPortalUser ? <TagsPanel /> : null}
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
    { label: "Client groups", used: u.clientRecords.used, limit: u.clientRecords.limit, pct: u.clientRecords.percentUsed },
    { label: "Worksheets", used: u.worksheets.used, limit: u.worksheets.limit, pct: u.worksheets.percentUsed },
    { label: "Portal access", used: u.portalSeats.used, limit: u.portalSeats.limit, pct: u.portalSeats.percentUsed },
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
              Keep an eye on storage, seats, workspaces, contacts, and tasks from one place. The chart is a summary;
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

      {!isClientPortalUser ? <SubscriptionAddonsPanel /> : null}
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

type MfaMethod = "email" | "sms" | null;

function SecurityPlaceholderPanel() {
  // ── password state ──────────────────────────────────────────────────────────
  const [pwForm, setPwForm] = React.useState({ current: "", next: "", confirm: "" });
  const [pwMsg, setPwMsg] = React.useState<{ text: string; ok: boolean } | null>(null);
  const [pwLoading, setPwLoading] = React.useState(false);

  // ── MFA state — each method is independent ──────────────────────────────────
  const [emailEnabled, setEmailEnabled] = React.useState(false);
  const [smsEnabled, setSmsEnabled] = React.useState(false);
  const [totpEnabled, setTotpEnabled] = React.useState(false);
  const [passkeysEnabled, setPasskeysEnabled] = React.useState(false);
  const [passkeyCount, setPasskeyCount] = React.useState(0);
  const [mfaStatusLoading, setMfaStatusLoading] = React.useState(true);

  // email setup
  const [emailExpanded, setEmailExpanded] = React.useState(false);
  const [emailCodeSent, setEmailCodeSent] = React.useState(false);
  const [emailSending, setEmailSending] = React.useState(false);
  const [emailCode, setEmailCode] = React.useState("");

  // sms setup
  const [smsExpanded, setSmsExpanded] = React.useState(false);
  const [smsPhone, setSmsPhone] = React.useState("");
  const [smsCodeSent, setSmsCodeSent] = React.useState(false);
  const [smsSending, setSmsSending] = React.useState(false);
  const [smsCode, setSmsCode] = React.useState("");

  // totp setup
  const [totpExpanded, setTotpExpanded] = React.useState(false);
  const [totpSecret, setTotpSecret] = React.useState("");
  const [totpQr, setTotpQr] = React.useState("");
  const [totpCode, setTotpCode] = React.useState("");
  const [totpInitLoading, setTotpInitLoading] = React.useState(false);

  // passkey setup
  const [passkeyExpanded, setPasskeyExpanded] = React.useState(false);
  const [passkeyName, setPasskeyName] = React.useState("My Passkey");
  const [passkeyRegistering, setPasskeyRegistering] = React.useState(false);
  const [passkeyList, setPasskeyList] = React.useState<{ id: string; name: string; createdAt: string }[]>([]);

  const [mfaMsg, setMfaMsg] = React.useState<{ text: string; ok: boolean } | null>(null);

  const { data: session } = usePortalSession();
  const userEmail = React.useMemo(() => {
    const user = (session?.userRes?.data ?? {}) as Record<string, unknown>;
    return typeof user.email === "string" ? user.email : "";
  }, [session]);

  // Fetch MFA status on mount
  React.useEffect(() => {
    let cancelled = false;
    apiPost<unknown>("/api/auth/mfa/status", {})
      .then((res) => {
        if (cancelled) return;
        const d = ((res as Record<string, unknown>).data ?? res) as {
          emailEnabled?: boolean; smsEnabled?: boolean; totpEnabled?: boolean;
          passkeysEnabled?: boolean; passkeyCount?: number; phone?: string | null;
        };
        setEmailEnabled(!!d.emailEnabled);
        setSmsEnabled(!!d.smsEnabled);
        setTotpEnabled(!!d.totpEnabled);
        setPasskeysEnabled(!!d.passkeysEnabled);
        setPasskeyCount(d.passkeyCount ?? 0);
        if (d.phone) setSmsPhone(d.phone);
        setMfaStatusLoading(false);
      })
      .catch(() => { if (!cancelled) setMfaStatusLoading(false); });
    // Also load passkey list
    apiGet<unknown>("/api/auth/passkey/list")
      .then((res) => {
        if (cancelled) return;
        const d = ((res as Record<string, unknown>).data ?? res) as { passkeys?: { id: string; name: string; createdAt: string }[] };
        setPasskeyList(d.passkeys ?? []);
      })
      .catch(() => { });
    return () => { cancelled = true; };
  }, []);

  function showMfaMsg(text: string, ok: boolean) {
    setMfaMsg({ text, ok });
    window.setTimeout(() => setMfaMsg(null), 3500);
  }

  // ── password submit ─────────────────────────────────────────────────────────
  async function handlePasswordSave() {
    if (!pwForm.current || !pwForm.next || !pwForm.confirm) {
      setPwMsg({ text: "All fields are required.", ok: false }); return;
    }
    if (pwForm.next !== pwForm.confirm) {
      setPwMsg({ text: "New passwords do not match.", ok: false }); return;
    }
    setPwLoading(true);
    try {
      await apiPost("/api/auth/change-password", { currentPassword: pwForm.current, newPassword: pwForm.next });
      setPwMsg({ text: "Password updated successfully.", ok: true });
      setPwForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      setPwMsg({ text: apiErrorMessage(err) || "Could not update password.", ok: false });
    } finally {
      setPwLoading(false);
      window.setTimeout(() => setPwMsg(null), 3500);
    }
  }

  // ── email MFA ───────────────────────────────────────────────────────────────
  async function handleSendEmailCode() {
    setEmailSending(true);
    try {
      await apiPost("/api/auth/mfa/email/send", {});
      setEmailCodeSent(true);
      showMfaMsg("Verification code sent to your email.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not send code.", false);
    } finally { setEmailSending(false); }
  }

  async function handleVerifyEmailCode() {
    if (emailCode.length !== 6) { showMfaMsg("Enter the 6-digit code from your email.", false); return; }
    try {
      await apiPost("/api/auth/mfa/email/verify", { code: emailCode });
      setEmailEnabled(true);
      setEmailExpanded(false);
      setEmailCodeSent(false);
      setEmailCode("");
      showMfaMsg("Email MFA enabled.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Invalid code.", false);
    }
  }

  async function handleDisableEmail() {
    try {
      await apiPost("/api/auth/mfa/email/disable", {});
      setEmailEnabled(false);
      showMfaMsg("Email MFA disabled.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not disable.", false);
    }
  }

  // ── SMS MFA ─────────────────────────────────────────────────────────────────
  async function handleSendSmsCode() {
    if (!smsPhone.trim()) { showMfaMsg("Enter a phone number first.", false); return; }
    // Always send as E.164 with Australian +61 prefix
    const digits = smsPhone.replace(/\D/g, "");
    const e164 = `+61${digits.startsWith("0") ? digits.slice(1) : digits}`;
    setSmsSending(true);
    try {
      await apiPost("/api/auth/mfa/sms/send", { phone: e164 });
      setSmsPhone(e164);
      setSmsCodeSent(true);
      showMfaMsg("Verification code sent via SMS.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not send SMS.", false);
    } finally { setSmsSending(false); }
  }

  async function handleVerifySmsCode() {
    if (smsCode.length !== 6) { showMfaMsg("Enter the 6-digit code from your SMS.", false); return; }
    try {
      await apiPost("/api/auth/mfa/sms/verify", { code: smsCode, phone: smsPhone.trim() });
      setSmsEnabled(true);
      setSmsExpanded(false);
      setSmsCodeSent(false);
      setSmsCode("");
      showMfaMsg("SMS MFA enabled.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Invalid code.", false);
    }
  }

  async function handleDisableSms() {
    try {
      await apiPost("/api/auth/mfa/sms/disable", {});
      setSmsEnabled(false);
      showMfaMsg("SMS MFA disabled.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not disable.", false);
    }
  }

  // ── TOTP (Google Authenticator) ─────────────────────────────────────────────
  async function handleInitTotp() {
    setTotpInitLoading(true);
    try {
      const raw = await apiPost<unknown>("/api/auth/2fa/enable", {});
      const d = ((raw as Record<string, unknown>).data ?? raw) as { secret?: string; otpAuthUrl?: string };
      setTotpSecret(d.secret ?? "");
      setTotpQr(d.otpAuthUrl ?? "");
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not initialize TOTP.", false);
    } finally {
      setTotpInitLoading(false);
    }
  }

  async function handleEnableTotp() {
    if (totpCode.length !== 6) { showMfaMsg("Enter the 6-digit code from your authenticator app.", false); return; }
    try {
      await apiPost("/api/auth/mfa/totp/enable", { code: totpCode });
      setTotpEnabled(true);
      setTotpExpanded(false);
      setTotpCode("");
      setTotpSecret("");
      setTotpQr("");
      showMfaMsg("Google Authenticator MFA enabled.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Invalid code.", false);
    }
  }

  async function handleDisableTotp() {
    try {
      await apiPost("/api/auth/mfa/totp/disable", {});
      setTotpEnabled(false);
      showMfaMsg("Google Authenticator MFA disabled.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not disable.", false);
    }
  }

  // ── Passkeys ────────────────────────────────────────────────────────────────
  async function handleRegisterPasskey() {
    if (typeof window === "undefined" || !window.PublicKeyCredential) {
      showMfaMsg("Your browser does not support passkeys.", false); return;
    }
    setPasskeyRegistering(true);
    try {
      // Step 1: get options
      const optRaw = await apiPost<unknown>("/api/auth/passkey/register/options", {});
      const options = ((optRaw as Record<string, unknown>).data ?? optRaw) as PublicKeyCredentialCreationOptions & { challenge: string };

      // Step 2: create credential
      const { startRegistration } = await import("@simplewebauthn/browser");
      const credential = await startRegistration({ optionsJSON: options as unknown as Parameters<typeof startRegistration>[0]["optionsJSON"] });

      // Step 3: verify
      const verifyRaw = await apiPost<unknown>("/api/auth/passkey/register/verify", { credential, name: passkeyName.trim() || "My Passkey" });
      const result = ((verifyRaw as Record<string, unknown>).data ?? verifyRaw) as { registered?: boolean };
      if (result.registered) {
        setPasskeysEnabled(true);
        setPasskeyCount((c) => c + 1);
        setPasskeyExpanded(false);
        // Refresh list
        const listRaw = await apiGet<unknown>("/api/auth/passkey/list");
        const ld = ((listRaw as Record<string, unknown>).data ?? listRaw) as { passkeys?: { id: string; name: string; createdAt: string }[] };
        setPasskeyList(ld.passkeys ?? []);
        showMfaMsg("Passkey registered successfully.", true);
      }
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Passkey registration failed.", false);
    } finally {
      setPasskeyRegistering(false);
    }
  }

  async function handleDeletePasskey(id: string) {
    try {
      await apiDelete(`/api/auth/passkey/${id}`);
      const updated = passkeyList.filter((p) => p.id !== id);
      setPasskeyList(updated);
      setPasskeyCount(updated.length);
      if (updated.length === 0) setPasskeysEnabled(false);
      showMfaMsg("Passkey removed.", true);
    } catch (err) {
      showMfaMsg(apiErrorMessage(err) || "Could not remove passkey.", false);
    }
  }

  const anyEnabled = emailEnabled || smsEnabled || totpEnabled || passkeysEnabled;

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground dark:text-white">Security & Access</h2>
        <p className="mt-1 text-sm text-muted-foreground">Manage your password and multi-factor authentication.</p>
      </div>

      {/* ── Change Password ── */}
      <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <CardTitle className="text-base">Change Password</CardTitle>
          <p className="text-xs text-muted-foreground">Use a long, random password to keep your account secure.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:max-w-md">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Current password</span>
              <Input type="password" placeholder="••••••••" value={pwForm.current}
                onChange={(e) => setPwForm((f) => ({ ...f, current: (e.target as HTMLInputElement).value }))} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">New password</span>
              <Input type="password" placeholder="••••••••" value={pwForm.next}
                onChange={(e) => setPwForm((f) => ({ ...f, next: (e.target as HTMLInputElement).value }))} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Confirm new password</span>
              <Input type="password" placeholder="••••••••" value={pwForm.confirm}
                onChange={(e) => setPwForm((f) => ({ ...f, confirm: (e.target as HTMLInputElement).value }))} />
            </label>
          </div>
          {pwMsg ? <p className={cn("text-xs font-medium", pwMsg.ok ? "text-emerald-600" : "text-destructive")}>{pwMsg.text}</p> : null}
          <div className="pt-2">
            <Button type="button" disabled={pwLoading} onClick={handlePasswordSave}
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
              {pwLoading ? <Loader2 className="size-4 animate-spin" /> : null}
              Update password
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── Multi-Factor Authentication ── */}
      <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10">
        <CardHeader className="space-y-1 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Multi-Factor Authentication</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Enable one or both methods. Each adds an independent verification step at sign-in.
              </p>
            </div>
            {anyEnabled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                <span className="size-1.5 rounded-full bg-muted-foreground/50" />
                Off
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {mfaStatusLoading ? (
            <div className="h-16 animate-pulse rounded-2xl bg-muted/50" />
          ) : (
            <div className="space-y-3">

              {/* ── Email method ── */}
              <div className={cn(
                "rounded-2xl border transition-all duration-200",
                emailEnabled ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/8" : "border-border/60 bg-background/70 dark:border-white/10",
              )}>
                <div className="flex items-start gap-3 p-4">
                  <span className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    emailEnabled ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground dark:bg-white/5",
                  )}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground dark:text-white">Email authentication</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {emailEnabled ? `Active · codes sent to ${userEmail || "your email"}` : "6-digit code sent to your email."}
                    </p>
                  </div>
                  {emailEnabled ? (
                    <Button type="button" variant="outline" size="sm" onClick={handleDisableEmail}
                      className="shrink-0 rounded-xl border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400">
                      Disable
                    </Button>
                  ) : (
                    <Button type="button" size="sm" onClick={() => { setEmailExpanded((v) => !v); setSmsExpanded(false); }}
                      className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                      {emailExpanded ? "Cancel" : "Enable"}
                    </Button>
                  )}
                </div>

                {/* email setup panel */}
                {emailExpanded && !emailEnabled ? (
                  <div className="border-t border-border/40 px-4 pb-4 pt-3 space-y-3 dark:border-white/8">
                    {!emailCodeSent ? (
                      <>
                        <p className="text-xs text-muted-foreground">
                          A 6-digit code will be sent to <span className="font-medium text-foreground">{userEmail || "your email"}</span>.
                        </p>
                        <Button type="button" disabled={emailSending} onClick={handleSendEmailCode}
                          className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                          {emailSending ? <Loader2 className="size-4 animate-spin" /> : null}
                          Send code to email
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-muted-foreground">Enter the 6-digit code sent to your email.</p>
                        <div className="flex gap-2 sm:max-w-xs">
                          <Input type="text" inputMode="numeric" maxLength={6} placeholder="000000"
                            value={emailCode}
                            onChange={(e) => setEmailCode((e.target as HTMLInputElement).value.replace(/\D/g, "").slice(0, 6))}
                            className="tracking-[0.35em] text-center font-mono text-base" />
                          <Button type="button" onClick={handleVerifyEmailCode}
                            className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">Verify</Button>
                        </div>
                        <button type="button" onClick={handleSendEmailCode} className="text-xs text-[#6366F1] hover:underline">
                          Resend code
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </div>

              {/* ── SMS method ── */}
              <div className={cn(
                "rounded-2xl border transition-all duration-200",
                smsEnabled ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/8" : "border-border/60 bg-background/70 dark:border-white/10",
              )}>
                <div className="flex items-start gap-3 p-4">
                  <span className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    smsEnabled ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground dark:bg-white/5",
                  )}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="14" height="20" x="5" y="2" rx="2" /><path d="M12 18h.01" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground dark:text-white">SMS authentication</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {smsEnabled ? `Active · codes sent to ${smsPhone || "your phone"}` : "6-digit code sent via text message."}
                    </p>
                  </div>
                  {smsEnabled ? (
                    <Button type="button" variant="outline" size="sm" onClick={handleDisableSms}
                      className="shrink-0 rounded-xl border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400">
                      Disable
                    </Button>
                  ) : (
                    <Button type="button" size="sm" onClick={() => { setSmsExpanded((v) => !v); setEmailExpanded(false); }}
                      className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                      {smsExpanded ? "Cancel" : "Enable"}
                    </Button>
                  )}
                </div>

                {/* sms setup panel */}
                {smsExpanded && !smsEnabled ? (
                  <div className="border-t border-border/40 px-4 pb-4 pt-3 space-y-3 dark:border-white/8">
                    {!smsCodeSent ? (
                      <>
                        <label className="block space-y-1 sm:max-w-xs">
                          <span className="text-xs font-medium text-muted-foreground">Australian mobile number</span>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-10 items-center rounded-xl border border-input/85 bg-muted/60 px-3 text-sm font-medium text-foreground dark:bg-input/30 select-none whitespace-nowrap">
                              🇦🇺 +61
                            </span>
                            <Input
                              type="tel"
                              placeholder="4XX XXX XXX"
                              value={smsPhone}
                              onChange={(e) => {
                                const raw = (e.target as HTMLInputElement).value.replace(/[^\d\s]/g, "");
                                setSmsPhone(raw);
                              }}
                            />
                          </div>
                          <p className="text-[11px] text-muted-foreground">Enter your number without the country code, e.g. 412 345 678</p>
                        </label>
                        <Button type="button" disabled={smsSending || !smsPhone.trim()} onClick={handleSendSmsCode}
                          className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                          {smsSending ? <Loader2 className="size-4 animate-spin" /> : null}
                          Send code via SMS
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-muted-foreground">
                          Enter the 6-digit code sent to <span className="font-medium text-foreground">{smsPhone}</span>.
                        </p>
                        <div className="flex gap-2 sm:max-w-xs">
                          <Input type="text" inputMode="numeric" maxLength={6} placeholder="000000"
                            value={smsCode}
                            onChange={(e) => setSmsCode((e.target as HTMLInputElement).value.replace(/\D/g, "").slice(0, 6))}
                            className="tracking-[0.35em] text-center font-mono text-base" />
                          <Button type="button" onClick={handleVerifySmsCode}
                            className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">Verify</Button>
                        </div>
                        <button type="button" onClick={handleSendSmsCode} className="text-xs text-[#6366F1] hover:underline">
                          Resend code
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </div>

              {/* TOTP Google Authenticator */}
              <div className={cn(
                "rounded-2xl border transition-all duration-200",
                totpEnabled ? "border-emerald-500/30 bg-emerald-500/5" : "border-border/60 bg-background/70 dark:border-white/10",
              )}>
                <div className="flex items-start gap-3 p-4">
                  <span className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    totpEnabled ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground dark:bg-white/5",
                  )}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"} />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground dark:text-white">Google Authenticator</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {totpEnabled ? "Active · scan QR in your authenticator app" : "Time-based one-time codes via Google Authenticator or similar."}
                    </p>
                  </div>
                  {totpEnabled ? (
                    <Button type="button" variant="outline" size="sm" onClick={handleDisableTotp}
                      className="shrink-0 rounded-xl border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400">
                      Disable
                    </Button>
                  ) : (
                    <Button type="button" size="sm" onClick={() => { setTotpExpanded((v) => !v); setEmailExpanded(false); setSmsExpanded(false); setPasskeyExpanded(false); if (!totpSecret) handleInitTotp(); }}
                      className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                      {totpExpanded ? "Cancel" : "Enable"}
                    </Button>
                  )}
                </div>

                {totpExpanded && !totpEnabled ? (
                  <div className="border-t border-border/40 px-4 pb-4 pt-3 space-y-3 dark:border-white/8">
                    {totpInitLoading ? (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin" /> Generating QR code…
                      </div>
                    ) : totpQr ? (
                      <>
                        <p className="text-xs text-muted-foreground">
                          Scan this QR code with <span className="font-medium text-foreground">Google Authenticator</span>, Authy, or any TOTP app.
                        </p>
                        {/* QR code rendered via Google Charts API */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(totpQr)}`}
                          alt="TOTP QR code"
                          className="rounded-xl border border-border/40"
                          width={160}
                          height={160}
                        />
                        <p className="text-[11px] text-muted-foreground break-all">
                          Manual key: <span className="font-mono font-medium text-foreground">{totpSecret}</span>
                        </p>
                        <div className="flex gap-2 sm:max-w-xs">
                          <Input type="text" inputMode="numeric" maxLength={6} placeholder="000000"
                            value={totpCode}
                            onChange={(e) => setTotpCode((e.target as HTMLInputElement).value.replace(/\D/g, "").slice(0, 6))}
                            className="tracking-[0.35em] text-center font-mono text-base" />
                          <Button type="button" onClick={handleEnableTotp} disabled={totpCode.length !== 6}
                            className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">Verify</Button>
                        </div>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* ── Passkeys ── */}
              <div className={cn(
                "rounded-2xl border transition-all duration-200",
                passkeysEnabled ? "border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/8" : "border-border/60 bg-background/70 dark:border-white/10",
              )}>
                <div className="flex items-start gap-3 p-4">
                  <span className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    passkeysEnabled ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground dark:bg-white/5",
                  )}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground dark:text-white">Passkeys</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {passkeysEnabled ? `Active · ${passkeyCount} passkey${passkeyCount !== 1 ? "s" : ""} registered` : "Sign in with Face ID, Touch ID, or a hardware security key."}
                    </p>
                  </div>
                  <Button type="button" size="sm" onClick={() => { setPasskeyExpanded((v) => !v); setEmailExpanded(false); setSmsExpanded(false); setTotpExpanded(false); }}
                    className="shrink-0 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                    {passkeyExpanded ? "Close" : passkeysEnabled ? "Manage" : "Add"}
                  </Button>
                </div>

                {passkeyExpanded ? (
                  <div className="border-t border-border/40 px-4 pb-4 pt-3 space-y-3 dark:border-white/8">
                    {passkeyList.length > 0 ? (
                      <div className="space-y-2">
                        {passkeyList.map((pk) => (
                          <div key={pk.id} className="flex items-center justify-between gap-2 rounded-xl border border-border/40 bg-background/60 px-3 py-2 dark:border-white/8">
                            <div>
                              <p className="text-xs font-medium text-foreground">{pk.name}</p>
                              <p className="text-[11px] text-muted-foreground">Added {new Date(pk.createdAt).toLocaleDateString()}</p>
                            </div>
                            <button type="button" onClick={() => handleDeletePasskey(pk.id)}
                              className="text-[11px] text-red-500 hover:underline">Remove</button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <label className="block space-y-1 sm:max-w-xs">
                      <span className="text-xs font-medium text-muted-foreground">Passkey name (optional)</span>
                      <Input
                        type="text"
                        placeholder="e.g. MacBook Touch ID"
                        value={passkeyName}
                        onChange={(e) => setPasskeyName((e.target as HTMLInputElement).value)}
                      />
                    </label>
                    <Button type="button" disabled={passkeyRegistering} onClick={handleRegisterPasskey}
                      className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]">
                      {passkeyRegistering ? <><Loader2 className="size-4 animate-spin" /> Registering…</> : "Register new passkey"}
                    </Button>
                    <p className="text-[11px] text-muted-foreground">Your browser will prompt you to use Face ID, Touch ID, or a security key.</p>
                  </div>
                ) : null}
              </div>

            </div>
          )}

          {mfaMsg ? (
            <p className={cn("text-xs font-medium", mfaMsg.ok ? "text-emerald-600" : "text-destructive")}>{mfaMsg.text}</p>
          ) : null}
        </CardContent>
      </Card>

      {/* ── Danger Zone ── */}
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
  const [mounted, setMounted] = React.useState(false);
  const [font, setFont] = React.useState<AppFontKey>("original");

  React.useEffect(() => {
    setMounted(true);
    setFont(getStoredFontPreference());
  }, []);

  const currentTheme =
    !mounted
      ? "light"
      : theme === "system"
        ? resolvedTheme ?? "light"
        : theme ?? resolvedTheme ?? "light";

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
            const active = mounted && currentTheme === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setTheme(card.key)}
                disabled={!mounted}
                className={cn(
                  "rounded-2xl border p-4 text-left transition-all duration-200",
                  active
                    ? "border-[#6366F1]/40 bg-[#6366F1]/10 shadow-sm"
                    : "border-border/60 bg-background/70 hover:border-[#6366F1]/25 hover:bg-muted/40 dark:border-white/10",
                  !mounted && "opacity-70",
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
                <div className="mt-3 rounded-xl border border-border/50 bg-card/70 p-3 text-sm text-foreground dark:border-white/10 dark:bg-white/3 dark:text-white">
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

function BrandingPanel() {
  const { data: session, refetch } = usePortalSession();
  const org = (session?.clientRes?.data ?? {}) as any;
  const [tradingName, setTradingName] = React.useState(org.tradingName || "");
  const [logoUrl, setLogoUrl] = React.useState(org.logo || "");
  const [pendingFile, setPendingFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ text: string; ok: boolean } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setTradingName(org.tradingName || "");
    setLogoUrl(org.logo || "");
    setPendingFile(null);
    setPreviewUrl(null);
  }, [org.tradingName, org.logo]);

  // Clean up preview URL on unmount
  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setPendingFile(file);
    setMsg(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      let finalLogoUrl = logoUrl;

      // 1. Upload file if pending
      if (pendingFile) {
        setUploading(true);
        const fd = new FormData();
        fd.append("file", pendingFile);
        const res = await apiPostForm<any>("/api/client/logo/upload", fd);
        if (res.success) {
          finalLogoUrl = res.data.url;
          setLogoUrl(finalLogoUrl);
          setPendingFile(null);
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          setPreviewUrl(null);
        } else {
          throw new Error(res.message || "Logo upload failed");
        }
        setUploading(false);
      }

      // 2. Save client settings
      const res = await apiPatch<any>("/api/client", {
        tradingName: tradingName.trim(),
        logo: finalLogoUrl,
      });
      if (res.success) {
        setMsg({ text: "Branding settings saved successfully.", ok: true });
        await refetch();
      } else {
        throw new Error(res.message || "Save failed");
      }
    } catch (err: any) {
      setMsg({ text: err.message || "Failed to save branding settings.", ok: false });
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  const handleReset = () => {
    setTradingName(org.tradingName || "");
    setLogoUrl(org.logo || "");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setMsg(null);
  };

  const currentLogo = previewUrl || logoUrl;
  const isDirty = tradingName !== (org.tradingName || "") || logoUrl !== (org.logo || "") || !!pendingFile;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground dark:text-white flex items-center gap-2">
            <Sparkles className="size-5 text-[#6366F1]" />
            Brand Settings
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Customize your brand identity with logo and company name
          </p>
        </div>
        {msg?.ok && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-3.5" />
            Up to date
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {/* Brand Logo Card */}
          <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10 overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="size-4 text-muted-foreground" />
                <CardTitle className="text-sm font-semibold">Brand Logo</CardTitle>
              </div>
              <p className="text-xs text-muted-foreground">Upload your company logo for consistent branding across all platforms</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-border/60 rounded-2xl bg-muted/20 dark:bg-white/5 relative group">
                {currentLogo ? (
                  <div className="relative size-32 flex items-center justify-center bg-white rounded-xl shadow-sm overflow-hidden p-2">
                    <img src={currentLogo} alt="Logo" className="max-w-full max-h-full object-contain" />
                    {(uploading || saving) && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Loader2 className="size-8 text-white animate-spin" />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="size-32 flex flex-col items-center justify-center bg-muted dark:bg-white/10 rounded-xl">
                    <ImageIcon className="size-10 text-muted-foreground/40" />
                    <p className="mt-2 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">No logo</p>
                  </div>
                )}
                
                <div className="mt-4 text-center">
                  {pendingFile ? (
                    <div className="flex items-center justify-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <Check className="size-3.5" />
                      Logo ready for upload
                    </div>
                  ) : logoUrl ? (
                    <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#6366F1]">
                      <Check className="size-3.5" />
                      Logo uploaded
                    </div>
                  ) : null}
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Supports: PNG, JPG, SVG, WebP • Max: 5MB<br />
                    Recommended: 512x512px with transparent background
                  </p>
                </div>
              </div>

              <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" className="hidden" />
              <Button 
                variant="outline" 
                className="w-full rounded-xl border-border/60 dark:border-white/10 flex items-center gap-2"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || saving}
              >
                <Upload className="size-4" />
                {currentLogo ? "Change Logo" : "Upload Logo"}
              </Button>
            </CardContent>
          </Card>

          {/* Company Name Card */}
          <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Company Name</CardTitle>
              <p className="text-xs text-muted-foreground">Enter your official brand or company name as it should appear everywhere</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">Company Name *</label>
                <Input 
                  value={tradingName} 
                  onChange={(e) => setTradingName(e.target.value)} 
                  placeholder="e.g. Tussle Digital"
                  className="rounded-xl border-border/60 dark:border-white/10"
                />
                <p className="text-[10px] text-muted-foreground italic">
                  * This name will be displayed in navigation, emails, and invoices
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Live Preview Card */}
          <Card className="border-border/60 shadow-sm rounded-2xl dark:border-white/10 h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Live Preview</CardTitle>
              <p className="text-xs text-muted-foreground">See how your brand will appear to users</p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Nav Preview */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border/40 bg-background/50 dark:bg-white/5">
                  <div className="size-6 rounded-md bg-white p-1 flex items-center justify-center border shadow-sm shrink-0">
                    {currentLogo ? <img src={currentLogo} alt="Logo" className="max-w-full max-h-full object-contain" /> : <ImageIcon className="size-3 text-muted-foreground" />}
                  </div>
                  <span className="text-sm font-semibold truncate">{tradingName || "Company Name"}</span>
                </div>
                <p className="text-[10px] text-muted-foreground px-1">Main navigation bar showing your brand identity</p>
              </div>

              {/* Welcome Preview */}
              <div className="space-y-2">
                <div className="p-4 rounded-xl border border-border/40 bg-background/50 dark:bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-white p-2 flex items-center justify-center border shadow-sm shrink-0">
                      {currentLogo ? <img src={currentLogo} alt="Logo" className="max-w-full max-h-full object-contain" /> : <ImageIcon className="size-5 text-muted-foreground" />}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold">Welcome to {tradingName || "Brand"} Dashboard</h4>
                      <p className="text-xs text-muted-foreground">Manage your account and explore features</p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-1.5 w-full rounded-full bg-muted/40" />
                    <div className="h-1.5 w-3/4 rounded-full bg-muted/40" />
                  </div>
                </div>
              </div>

              {/* Email Template Preview */}
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5">Email preview</p>
                {/* Simulated email card */}
                <div className="rounded-xl border border-border/40 overflow-hidden bg-[#e2e8f0] dark:bg-slate-700/40 p-2">
                  <div className="rounded-lg border border-border/30 bg-white overflow-hidden shadow-sm">
                    {/* Email header with logo */}
                    <div className="px-4 py-3 border-b border-slate-100 flex flex-col items-center gap-1 bg-white text-center">
                      {currentLogo ? (
                        <img
                          src={currentLogo}
                          alt="Logo"
                          className="max-h-6 max-w-[80px] object-contain"
                        />
                      ) : (
                        <span className="text-[9px] font-bold tracking-widest uppercase text-[#4f46e5]">
                          {tradingName || "Your Brand"}
                        </span>
                      )}
                      <p className="text-[10px] font-bold text-slate-800 leading-tight">
                        Welcome to Portal360
                      </p>
                    </div>
                    {/* Email body */}
                    <div className="px-4 py-2.5 space-y-1.5">
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-200" />
                      <div className="h-1.5 w-full rounded-full bg-slate-100" />
                      <div className="h-1.5 w-3/4 rounded-full bg-slate-100" />
                      {/* CTA button */}
                      <div className="pt-1.5">
                        <div
                          className="inline-block px-3 py-1 rounded-md text-[9px] font-bold text-white"
                          style={{ background: "#4f46e5" }}
                        >
                          Get started →
                        </div>
                      </div>
                    </div>
                    {/* Email footer */}
                    <div className="px-4 py-2 border-t border-slate-100 text-center">
                      <p className="text-[8px] text-slate-400 leading-tight truncate">
                        Sent by <span className="font-medium text-slate-500">{tradingName || "Your Brand"}</span> · Powered by Portal360
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground italic px-0.5">
                  Your logo and company name appear in all outgoing emails.
                  Portal360 branding is used as fallback when branding is not set.
                </p>
              </div>

              {/* Brand Status */}
              <div className="mt-auto pt-4 border-t border-border/40 dark:border-white/10">
                <div className="flex items-center gap-2 mb-3">
                  <CardTitle className="text-xs font-semibold">Brand Status</CardTitle>
                </div>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-medium uppercase tracking-wider">Brand Name</span>
                    <span className="font-bold">{tradingName || "Not set"}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-medium uppercase tracking-wider">Logo Status</span>
                    {currentLogo ? (
                      <span className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-tight">{pendingFile ? "Ready to upload" : "Uploaded"}</span>
                    ) : (
                      <span className="bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-bold uppercase tracking-tight">Missing</span>
                    )}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground font-medium uppercase tracking-wider">Last Updated</span>
                    <span className="font-semibold">{org.updatedAt ? new Date(org.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Never"}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border/60 dark:border-white/10">
        <div className="flex-1">
          {msg && !msg.ok && (
            <p className="text-xs font-medium text-destructive">{msg.text}</p>
          )}
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Button 
            variant="ghost" 
            className="rounded-xl text-muted-foreground hover:bg-muted"
            onClick={handleReset}
            disabled={!isDirty || saving}
          >
            <RotateCcw className="size-4 mr-2" />
            Reset Changes
          </Button>
          <Button 
            className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3] shadow-lg shadow-[#6366F1]/20 flex-1 sm:flex-none"
            onClick={handleSave}
            disabled={!isDirty || saving || tradingName.trim().length < 2}
          >
            {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : <Check className="size-4 mr-2" />}
            Save Brand Settings
          </Button>
        </div>
      </div>
    </div>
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
    <section className="space-y-5">
      <CrmSettingsPanel layout="compact" />
      <div className="flex flex-wrap gap-3 border-t border-border/60 pt-4 dark:border-white/10">
        <Link
          href="/crm/settings"
          className="inline-flex h-10 items-center justify-center rounded-xl bg-[#6366F1] px-4 text-sm font-semibold text-white hover:bg-[#5558E3]"
        >
          Open in CRM
        </Link>
        <Link
          href="/crm"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold hover:bg-muted"
        >
          CRM hub
        </Link>
      </div>
    </section>
  );
}

function TasksTemplatesPanel() {
  const [activeTab, setActiveTab] = React.useState<"checklist" | "subtask">("checklist");

  return (
    <section className="space-y-6">
      <div id="task-statuses" className="scroll-mt-24 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
        <TaskStatusManager />
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-border/60 bg-muted/40 p-1 dark:border-white/10">
        <button
          onClick={() => setActiveTab("checklist")}
          className={cn(
            "flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition-all",
            activeTab === "checklist"
              ? "bg-white text-[#6366F1] shadow-sm dark:bg-neutral-800"
              : "text-muted-foreground hover:bg-white/50 hover:text-foreground dark:hover:bg-neutral-800/50"
          )}
        >
          Checklist templates
        </button>
        <button
          onClick={() => setActiveTab("subtask")}
          className={cn(
            "flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition-all",
            activeTab === "subtask"
              ? "bg-white text-[#6366F1] shadow-sm dark:bg-neutral-800"
              : "text-muted-foreground hover:bg-white/50 hover:text-foreground dark:hover:bg-neutral-800/50"
          )}
        >
          Subtask templates
        </button>
      </div>

      {activeTab === "checklist" ? <ChecklistTemplatesSection /> : <TaskTemplatesSettingsSection />}
    </section>
  );
}

function ChecklistTemplatesSection() {
  const { data: rows = [], isLoading } = useChecklistTemplatesQuery(true);
  const createMut = useCreateChecklistTemplateMutation();
  const updateMut = useUpdateChecklistTemplateMutation();
  const deleteMut = useDeleteChecklistTemplateMutation();

  const [name, setName] = React.useState("");
  const [lines, setLines] = React.useState("");

  return (
    <div className="space-y-6">
      <div id="checklist-templates" className="scroll-mt-24 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
        <h2 className="text-lg font-semibold text-foreground dark:text-white">Create checklist template</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Define standard checklist lines that can be reused across tasks.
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

      {/* <div id="task-templates" className="scroll-mt-24 rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-neutral-900/70">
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
      </div> */}

      <TaskTemplatesSettingsSection />
    </div>
  );
}


function TaskTemplatesSettingsSection() {
  const { data: checklistRows = [] } = useChecklistTemplatesQuery(true);
  const { data: taskRows = [], isLoading } = useTaskTemplatesQuery(true);
  const createMut = useCreateTaskTemplateMutation();
  const updateMut = useUpdateTaskTemplateMutation();
  const deleteMut = useDeleteTaskTemplateMutation();

  // Existing states
  const [name, setName] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [checklistId, setChecklistId] = React.useState("");
  const [subtaskLines, setSubtaskLines] = React.useState("");

  // New Required Form Fields
  const [assigneeIds, setAssigneeIds] = React.useState<string[]>([]);
  const [billingMode, setBillingMode] = React.useState("");
  const [priority, setPriority] = React.useState<"LOW" | "MEDIUM" | "HIGH" | "">("");
  const [subtasks, setSubtasks] = React.useState<string[]>([]);
  const [newSubtaskText, setNewSubtaskText] = React.useState("");
  const [isExpanded, setIsExpanded] = React.useState(false);


  // Handler to safely push a local subtask item
  const handleAddSubtask = () => {
    if (newSubtaskText.trim()) {
      setSubtasks([...subtasks, newSubtaskText.trim()]);
      setNewSubtaskText("");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* SECTION 1: CREATE TASK TEMPLATE FORM CONTAINER */}
      <div className="rounded-2xl border border-border/60 bg-card/70 p-6 backdrop-blur-sm dark:border-white/10 dark:bg-neutral-900/70 shadow-sm">
        {/* Header Block */}
        <div className="border-b border-border/40 pb-4 dark:border-white/5">
          <h2 className="text-lg font-semibold tracking-tight text-foreground dark:text-white flex items-center gap-2">
            <Layers className="size-5 text-[#6366F1]" /> Task Templates
          </h2>
          <p className="mt-1 text-xs text-muted-foreground/90 leading-relaxed">
            Preset title and description for common tasks. Optionally link a checklist template — new tasks inherit it when you pick this preset.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          {/* Row 1: Preset Name & Default Title */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold  tracking-wider text-muted-foreground">Preset Name</span>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Client onboarding"
                className="h-10 rounded-xl border-border/80 bg-background/50 focus-visible:ring-indigo-500"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold  tracking-wider text-muted-foreground">Default Task Title</span>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Task title when applied"
                className="h-10 rounded-xl border-border/80 bg-background/50 focus-visible:ring-indigo-500"
              />
            </label>
          </div>

          {/* Row 2: Default Description */}
          <label className="block flex flex-col gap-1.5">
            <span className="text-[11px] font-bold  tracking-wider text-muted-foreground">Default Description (Optional)</span>
            <textarea
              className="min-h-[90px] w-full rounded-xl border border-border/80 bg-background/50 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-white/10 dark:bg-background/30"
              placeholder="Provide operational guidelines or assignment rules for this preset template..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          {/* Row 3: Priority & Billing Mode Dropdowns */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold  tracking-wider text-muted-foreground flex items-center gap-1">
                <Zap className="size-3 text-amber-500" /> Default Priority
              </span>
              <select
                className="h-10 w-full rounded-xl border border-border/80 bg-background/50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-neutral-900"
                value={priority}
                onChange={(e) => setPriority(e.target.value as "" | "LOW" | "MEDIUM" | "HIGH")}
              >
                <option value="">Select Priority</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold  tracking-wider text-muted-foreground flex items-center gap-1">
                <Briefcase className="size-3 text-indigo-500" /> Billing Mode
              </span>
              <select
                className="h-10 w-full rounded-xl border border-border/80 bg-background/50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-neutral-900"
                value={billingMode}
                onChange={(e) => setBillingMode(e.target.value)}
              >
                <option value="">Select billing type</option>
                <option value="fixed">Fixed Rate</option>
                <option value="hourly">Hourly Billing</option>
                <option value="non_billable">Non-Billable</option>
              </select>
            </label>
          </div>

          {/* Row 4: Checklist Option */}
          <label className="block flex flex-col gap-1.5">
            <span className="text-[11px] font-bold  tracking-wider text-muted-foreground">Checklist Template (Optional)</span>
            <select
              className="h-10 w-full max-w-md rounded-xl border border-border/80 bg-background/50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-neutral-900"
              value={checklistId}
              onChange={(e) => setChecklistId(e.target.value)}
            >
              <option value="">None Linked</option>
              {checklistRows.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {/* Row 5: Dynamic Blueprint Subtasks Field Addition Panel */}
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border/80 p-4 bg-muted/20 dark:border-white/5">
            <span className="text-[11px] font-bold  tracking-wider text-muted-foreground flex items-center gap-1">
              <CheckSquare className="size-3 text-emerald-500" /> Structural Subtasks Blueprint
            </span>

            <div className="flex gap-2">
              <Input
                value={newSubtaskText}
                onChange={(e) => setNewSubtaskText(e.target.value)}
                placeholder="Press add or hit enter to include subtask step..."
                className="h-9 rounded-lg bg-background"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-lg px-3 text-xs gap-1 border-slate-200 shadow-sm"
                onClick={handleAddSubtask}
              >
                <Plus className="size-3" /> Add
              </Button>
            </div>

            {/* Displaying Real-time Added Subtask Rows */}
            {subtasks.length > 0 && (
              <div className="mt-2 flex flex-col gap-1.5 max-h-[160px] overflow-y-auto pr-1">
                {subtasks.map((st, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-lg bg-background px-3 py-1.5 border border-border/50 text-xs animate-in fade-in-50 duration-150"
                  >
                    <span className="text-foreground/90 font-medium truncate max-w-[90%]">
                      {index + 1}. {st}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubtasks(subtasks.filter((_, i) => i !== index))}
                      className="text-muted-foreground hover:text-destructive transition-colors p-0.5"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Controls Footer */}
        <div className="mt-6 flex flex-col gap-2 border-t border-border/40 pt-4 dark:border-white/5">
          <Button
            type="button"
            className="w-full sm:w-auto self-start rounded-xl bg-[#6366F1] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5558E3] disabled:opacity-50"
            disabled={name.trim().length < 1 || title.trim().length < 2 || createMut.isPending}
            onClick={() => {
              void createMut
                .mutateAsync({
                  name: name.trim(),
                  title: title.trim(),
                  description: description.trim(),
                  billingMode: billingMode,
                  assigneeIds: assigneeIds,
                  priority: priority === "" ? undefined : priority,
                  subtasks: subtasks.map((st, index) => ({
                    title: st,
                    priority: undefined,
                    orderIndex: index,
                  })),
                  ...(checklistId.trim() ? { checklistTemplateId: checklistId.trim() } : {}),
                })
                .then(() => {
                  addToast({ title: "Task template created successfully!", color: "success" });
                  setName("");
                  setTitle("");
                  setDescription("");
                  setChecklistId("");
                  setPriority("");
                  setBillingMode("");
                  setAssigneeIds([]);
                  setSubtasks([]);
                });
            }}
          >
            {createMut.isPending ? "Saving Template…" : "Save Task Template"}
          </Button>

          {createMut.isError ? (
            <p className="mt-2 text-xs font-medium text-destructive">
              {(createMut.error as Error)?.message ?? "Could not save template configuration."}
            </p>
          ) : null}
        </div>
      </div>


      {/* SECTION 2: SAVED CONFIGURATIONS TRACK VIEW */}
      <div className="rounded-2xl border border-border/60 bg-card/70 p-6 dark:border-white/10 dark:bg-neutral-900/70 shadow-sm">
        {/* Header Block */}
        <div className="flex items-center justify-between border-b border-border/40 pb-3 dark:border-white/5">
          <div>
            <h3 className="text-sm font-bold  tracking-wider text-foreground dark:text-white">
              Your Saved Task Templates
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Click on any template row or edit button to expand details.
            </p>
          </div>

          <span className="rounded-full bg-[#6366F1]/10 px-2.5 py-1 text-xs font-semibold text-[#6366F1] dark:bg-[#6366F1]/20">
            {taskRows.length} Active
          </span>
        </div>

        {/* Dynamic Records Grid & List Stack */}
        {/* SECTION 2: SAVED CONFIGURATIONS TRACK VIEW */}
        <div className="rounded-2xl border border-border/60 bg-card/70 p-6 dark:border-white/10 dark:bg-neutral-900/70 shadow-sm">
          {/* Header Block */}
          <div className="flex items-center justify-between border-b border-border/40 pb-3 dark:border-white/5">
            <div>
              <h3 className="text-sm font-bold tracking-wider text-foreground dark:text-white">
                Your Saved Task Templates
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Click on any template row or edit button to expand details.
              </p>
            </div>
            <span className="rounded-full bg-[#6366F1]/10 px-2.5 py-1 text-xs font-semibold text-[#6366F1] dark:bg-[#6366F1]/20">
              {taskRows.length} Active
            </span>
          </div>

          {/* Dynamic Records Grid & List Stack */}
          {isLoading ? (
            <div className="mt-4 flex items-center justify-center py-10 text-sm text-muted-foreground font-medium animate-pulse">
              Syncing data records…
            </div>
          ) : taskRows.length === 0 ? (
            <div className="mt-4 border border-dashed border-border/60 rounded-xl p-8 text-center text-sm text-muted-foreground font-medium bg-slate-50/40 dark:bg-neutral-900/20">
              No active task templates configurations detected.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-border/40 dark:divide-white/5 overflow-hidden rounded-xl border border-border/50 bg-background/30 shadow-2xs">
              {taskRows.map((r: any) => (
                <TemplateIsolatedRow
                  key={r.id}
                  template={r}
                  checklistRows={checklistRows}
                  updateMut={updateMut}
                  deleteMut={deleteMut}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



export function TaskTemplateEditRow({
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
    priority: string;
    billingMode: string;
    billingRate: number | null;
    checklistTemplateId: string | null;
    assignees?: any[];
    assigneeIds?: string[];
    subtasks?: any[];
  };
  checklistOptions: Array<{ id: string; name: string }>;
  onUpdate: (id: string, patch: Record<string, any>) => void;
  onDelete: (id: string) => void;
  busy: boolean;
}) {
  // 1. All JSON Fields Hook States Configured
  const [editName, setEditName] = React.useState(row.name);
  const [editTitle, setEditTitle] = React.useState(row.title);
  const [editDesc, setEditDesc] = React.useState(row.description ?? "");
  const [editPriority, setEditPriority] = React.useState(row.priority ?? "");
  const [editBillingMode, setEditBillingMode] = React.useState(row.billingMode ?? "");
  const [editBillingRate, setEditBillingRate] = React.useState(row.billingRate?.toString() ?? "");
  const [editCl, setEditCl] = React.useState(row.checklistTemplateId ?? "");
  const [editSubtasks, setEditSubtasks] = React.useState(() =>
    (row.subtasks ?? []).map((s) => s.title).join("\n"),
  );

  // 2. Continuous State Syncing
  React.useEffect(() => {
    setEditName(row.name);
    setEditTitle(row.title);
    setEditDesc(row.description ?? "");
    setEditPriority(row.priority ?? "");
    setEditBillingMode(row.billingMode ?? "");
    setEditBillingRate(row.billingRate?.toString() ?? "");
    setEditCl(row.checklistTemplateId ?? "");
    setEditSubtasks((row.subtasks ?? []).map((s) => s.title).join("\n"));
  }, [row]);

  return (
    <div className="space-y-4 rounded-xl border border-border/50 bg-muted/5 p-4 dark:border-white/10">
      {/* Field Set 1: Core Identification */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Preset Name</span>
          <Input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            disabled={busy}
            placeholder="e.g., Standard Retail Flow"
            className="h-9 rounded-xl border-border/80 text-xs focus-visible:ring-indigo-500"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Default Task Title</span>
          <Input
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            disabled={busy}
            placeholder="e.g., Restock Store Inventory"
            className="h-9 rounded-xl border-border/80 text-xs focus-visible:ring-indigo-500"
          />
        </label>
      </div>

      {/* Field Set 2: Blueprint Parameters */}
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Priority Dropdown */}
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Priority System</span>
          <select
            className="h-9 w-full rounded-xl border border-border/80 bg-background px-2.5 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-neutral-900"
            value={editPriority}
            onChange={(e) => setEditPriority(e.target.value)}
            disabled={busy}
          >
            <option value="">No priority level</option>
            <option value="LOW">Low Level</option>
            <option value="MEDIUM">Medium Level</option>
            <option value="HIGH">High Level</option>
            <option value="URGENT">Urgent Level</option>
          </select>
        </label>

        {/* Billing Mode Dropdown */}
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Billing Strategy</span>
          <select
            className="h-9 w-full rounded-xl border border-border/80 bg-background px-2.5 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-neutral-900"
            value={editBillingMode}
            onChange={(e) => setEditBillingMode(e.target.value)}
            disabled={busy}
          >
            <option value="">No tracking mode</option>
            <option value="fixed">Fixed Flat Rate</option>
            <option value="hourly">Hourly Rate Basis</option>
          </select>
        </label>

        {/* Billing Rate Input */}
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Financial Rate ($)</span>
          <Input
            type="number"
            value={editBillingRate}
            onChange={(e) => setEditBillingRate(e.target.value)}
            disabled={busy}
            placeholder="0.00"
            className="h-9 rounded-xl border-border/80 text-xs focus-visible:ring-indigo-500"
          />
        </label>
      </div>

      {/* Field Set 3: Description Blueprints */}
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Default Narrative Description</span>
        <textarea
          className="min-h-[64px] w-full rounded-xl border border-border/80 bg-background px-3 py-2 text-xs outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-white/10 dark:bg-background/30"
          value={editDesc}
          onChange={(e) => setEditDesc(e.target.value)}
          disabled={busy}
          placeholder="Provide contextual blueprint description templates..."
        />
      </label>

      {/* Field Set 4: Checklist Linkages */}
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Linked Checklist Configuration</span>
        <select
          className="h-9 w-full rounded-xl border border-border/80 bg-background px-2.5 text-xs outline-none focus:border-indigo-500 dark:border-white/10 dark:bg-neutral-900"
          value={editCl}
          onChange={(e) => setEditCl(e.target.value)}
          disabled={busy}
        >
          <option value="">No checklist structure linked</option>
          {checklistOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      {/* Embedded Metadata Counters Info Pill (Read Only Array states for current version) */}
      {(row.subtasks?.length ? row.subtasks.length : 0) > 0 && (
        <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground bg-muted/40 p-2.5 rounded-xl border border-border/30">
          <span className="font-semibold text-foreground">Template Components:</span>
          <span>• {(row.subtasks?.length ? row.subtasks.length : 0)} Embedded Subtasks</span>
          <span>• {(row.assignees?.length ? row.assignees.length : 0)} Pre-assigned Agents</span>
        </div>
      )}

      {/* Form Interaction Controls */}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/40 pt-3 dark:border-white/5">
        <Button
          type="button"
          size="sm"
          className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3] text-xs font-semibold px-4 h-8"
          disabled={busy || editName.trim().length < 1 || editTitle.trim().length < 2}
          onClick={() => {
            const subtasks = editSubtasks
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean)
              .map((t) => ({ title: t }));

            onUpdate(row.id, {
              name: editName.trim(),
              title: editTitle.trim(),
              description: editDesc.trim() || null,
              priority: editPriority || null,
              billingMode: editBillingMode || null,
              billingRate: editBillingRate.trim() ? parseFloat(editBillingRate) : null,
              checklistTemplateId: editCl.trim() || null,
            });
          }}
        >
          {busy ? "Saving Records…" : "Save Template Changes"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-xl text-destructive border-destructive/20 hover:bg-destructive/5 text-xs font-semibold px-4 h-8"
          disabled={busy}
          onClick={() => onDelete(row.id)}
        >
          Delete
        </Button>
      </div>
    </div>
  );
}

// UPDATED ISOLATED ROW WITH ALL METADATA FIELDS VISIBLE
function TemplateIsolatedRow({ template, checklistRows, updateMut, deleteMut }: any) {
  const [isExpanded, setIsExpanded] = React.useState(false);

  // Formatting date string nicely
  const formattedDate = template?.createdAt
    ? new Date(template.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;

  return (
    <div className="transition-all duration-200 hover:bg-slate-50/50 dark:hover:bg-neutral-800/20 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex-1 cursor-pointer select-none space-y-1.5"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {/* Row 1: Name and Priority Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground tracking-tight hover:text-[#6366F1] transition-colors">
              {template?.name || "Untitled Template"}
            </span>

            {/* Priority Badge */}
            {template?.priority && (
              <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${template.priority === "HIGH" || template.priority === "URGENT"
                ? "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                : "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400"
                }`}>
                {template.priority}
              </span>
            )}

            {/* Billing Mode & Rate Badges */}
            {template?.billingMode && (
              <span className="rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase">
                {template.billingMode} {template.billingRate ? `($${template.billingRate})` : ""}
              </span>
            )}

            {/* Embedded Arrays Counters */}
            {template?.subtasks && template.subtasks.length > 0 && (
              <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                {template.subtasks.length} Subtasks
              </span>
            )}

            {template?.assignees && template.assignees.length > 0 && (
              <span className="rounded-md bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 text-[10px] font-bold text-purple-600 dark:text-purple-400">
                {template.assignees.length} Assignees
              </span>
            )}
          </div>

          {/* Row 2: Secondary Descriptions / Core Mapped Strings */}
          <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-4">
            {template?.title && (
              <p className="line-clamp-1">
                <span className="font-medium text-foreground/60">Task Title:</span> {template.title}
              </p>
            )}
            {template?.description && (
              <p className="line-clamp-1 hidden md:block">
                <span className="font-medium text-foreground/60">Desc:</span> {template.description}
              </p>
            )}
            {formattedDate && (
              <p className="text-[11px] whitespace-nowrap opacity-80 sm:ml-auto">
                Created: {formattedDate}
              </p>
            )}
          </div>
        </div>

        {/* Right Actions Block */}
        <div className="flex items-center gap-2 self-end sm:self-center">
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-2.5 text-xs text-[#6366F1] hover:text-[#5558E3] hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded-lg font-medium"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? "Close" : "Edit template"}
          </Button>

          <Button
            type="button"
            variant="ghost"
            disabled={updateMut?.isPending || deleteMut?.isPending}
            onClick={() => void deleteMut.mutateAsync(template.id)}
            className="size-8 rounded-lg text-muted-foreground/80 hover:text-destructive hover:bg-destructive/10 transition-colors p-0"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-4 border-t border-border/40 pt-4 animate-in slide-in-from-top-2 duration-200 dark:border-white/5">
          <TaskTemplateEditRow
            row={{
              id: template.id,
              name: template.name,
              title: template.title,
              description: template.description ?? null,
              priority: template.priority ?? "",
              billingMode: template.billingMode ?? "",
              billingRate: template.billingRate ?? null,
              checklistTemplateId: template.checklistTemplateId ?? null,
              assignees: template.assignees ?? [],
              assigneeIds: template.assigneeIds ?? [],
              subtasks: template.subtasks ?? []
            }}
            checklistOptions={checklistRows}
            onUpdate={async (id: string, patch: any) => {
              await updateMut.mutateAsync({ id, patch });
              setIsExpanded(false);
            }}
            onDelete={(id: string) => void deleteMut.mutateAsync(id)}
            busy={updateMut.isPending || deleteMut.isPending}
          />
        </div>
      )}
    </div>
  );
}

