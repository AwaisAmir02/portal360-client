"use client";

import { AddClientWizard } from "./AddClientWizard";
import { CrmHubCharts } from "./CrmHubCharts";
import { CrmSettingsPanel } from "./CrmSettingsPanel";
import { EntityManager } from "./EntityManager";
import { CrmLeadSection } from "./CrmLeadSection";
import { EntityDetailWorkspace } from "./EntityDetailWorkspace";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { useCrmV2Mutations } from "@/hooks/crm-v2/use-crm-v2";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useCrmV2Store } from "@/lib/crm-v2/store";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { ConfirmDialog } from "@/components/common/AppDialog";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  Bookmark,
  Building2,
  Briefcase,
  Download,
  Eye,
  EyeOff,
  Funnel,
  Grid3X3,
  KeyRound,
  ListFilter,
  Mail,
  PanelsTopLeft,
  Phone,
  Puzzle,
  Settings2,
  Shield,
  Sparkles,
  Star,
  Trophy,
  UserRoundPlus,
  Users,
  Zap,
} from "lucide-react";

type HubStat = { label: string; value: string; icon: LucideIcon; iconClass: string };

const INSIGHTS_VISIBLE_KEY = "crm_v2_insights_visible";
const INSIGHTS_CLIENT_KEY = "crm_v2_insights_client_id";

export function CrmV2Hub() {
  const { data } = usePortalSession();
  const { role } = derivePortalLabels(data);
  const isStaff = role === "USER";
  const [tab, setTab] = useState<"clients" | "detail" | "leads" | "contacts" | "settings">("clients");
  const [openAddEntityModal, setOpenAddEntityModal] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [contactEntityFilter, setContactEntityFilter] = useState("ALL");
  const [contactRoleFilter, setContactRoleFilter] = useState("ALL");
  const [contactSort, setContactSort] = useState<"NAME_ASC" | "NAME_DESC" | "ENTITY_ASC">("NAME_ASC");
  const [contactViewMode, setContactViewMode] = useState<"GROUPED" | "TABLE">("GROUPED");
  const [bulkRole, setBulkRole] = useState("Director");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [tablePage, setTablePage] = useState(1);
  const [pendingBulkAction, setPendingBulkAction] = useState<{
    label: string;
    run: () => Promise<void>;
  } | null>(null);
  const [editContactId, setEditContactId] = useState<string | null>(null);
  const [viewContactId, setViewContactId] = useState<string | null>(null);
  const [editContactRole, setEditContactRole] = useState("");
  const [editContactFirstName, setEditContactFirstName] = useState("");
  const [editContactLastName, setEditContactLastName] = useState("");
  const [editContactEmail, setEditContactEmail] = useState("");
  const [editContactPhone, setEditContactPhone] = useState("");
  const [openAddContact, setOpenAddContact] = useState(false);
  const [contactEntityId, setContactEntityId] = useState("");
  const [contactFirstName, setContactFirstName] = useState("");
  const [contactLastName, setContactLastName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactRole, setContactRole] = useState("Director");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [insightsVisible, setInsightsVisible] = useState(true);
  const [insightsClientId, setInsightsClientId] = useState<string>("ALL");
  const setSelectedEntityId = useCrmV2Store((s) => s.setSelectedEntityId);
  const searchParams = useSearchParams();
  const entityIdFromUrl = searchParams.get("entity");
  const { createEntityContact, updateEntityContact } = useCrmV2Mutations();
  const { data: entitiesData, refetch: refetchEntities } = useCrmV2Entities();
  const { data: leads = [] } = useCrmLeadsQuery();
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData?.rows]);

  useEffect(() => {
    try {
      const v = localStorage.getItem(INSIGHTS_VISIBLE_KEY);
      if (v === "0") setInsightsVisible(false);
      const c = localStorage.getItem(INSIGHTS_CLIENT_KEY);
      if (c && c !== "") setInsightsClientId(c);
    } catch {
      /* ignore */
    }
  }, []);

  useLayoutEffect(() => {
    if (!entityIdFromUrl?.trim()) return;
    setSelectedEntityId(entityIdFromUrl.trim());
    setTab("detail");
  }, [entityIdFromUrl, setSelectedEntityId]);

  useEffect(() => {
    try {
      localStorage.setItem(INSIGHTS_VISIBLE_KEY, insightsVisible ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [insightsVisible]);

  useEffect(() => {
    try {
      localStorage.setItem(INSIGHTS_CLIENT_KEY, insightsClientId);
    } catch {
      /* ignore */
    }
  }, [insightsClientId]);

  useEffect(() => {
    if (insightsClientId === "ALL") return;
    if (!entities.some((e) => e.id === insightsClientId)) setInsightsClientId("ALL");
  }, [entities, insightsClientId]);

  const contacts = useMemo(
    () =>
      entities.flatMap((entity) =>
        ((entity as { contacts?: Array<{ id: string; firstName?: string; lastName?: string; email?: string; phone?: string; role?: string; isPrimaryContact?: boolean; hasPortalAccess?: boolean }> }).contacts ?? []).map((c) => ({
          ...c,
          entityName: entity.entityName,
        })),
      ),
    [entities],
  );

  const tabs = [
    { id: "clients" as const, label: "Clients", icon: Briefcase },
    { id: "detail" as const, label: "Entity Detail", icon: PanelsTopLeft },
    { id: "leads" as const, label: "Leads", icon: Funnel },
    { id: "contacts" as const, label: "Contacts", icon: Users },
    ...(isStaff
      ? [{ id: "settings" as const, label: "CRM Settings", icon: Settings2 }]
      : []),
  ];
  const activeTabConfig = tabs.find((item) => item.id === tab) ?? tabs[0]!;
  const tabDescriptions: Record<(typeof tabs)[number]["id"], string> = {
    clients: "Client operations, account health, and entity management.",
    detail: "Deep entity workspace without changing the underlying workflows.",
    leads: "Pipeline and lead conversion activity in the same visual system.",
    contacts: "People, roles, portal access, and bulk actions.",
    settings: "CRM rules, saved filters, masking, and custom configuration.",
  };

  const stats = useMemo((): HubStat[] => {
    if (tab === "clients") {
      return [
        {
          label: "Total Clients",
          value: String(entities.length),
          icon: Briefcase,
          iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
        },
        {
          label: "Active",
          value: String(entities.filter((x) => x.status === "ACTIVE").length),
          icon: Sparkles,
          iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        },
        {
          label: "Inactive",
          value: String(entities.filter((x) => x.status === "INACTIVE").length),
          icon: Building2,
          iconClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
        },
        {
          label: "Contacts",
          value: String(contacts.length),
          icon: Users,
          iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        },
      ];
    }
    if (tab === "leads") {
      return [
        {
          label: "Total Leads",
          value: String(leads.length),
          icon: Funnel,
          iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
        },
        {
          label: "New",
          value: String(leads.filter((x) => x.status === "NEW").length),
          icon: Zap,
          iconClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        },
        {
          label: "Qualified",
          value: String(leads.filter((x) => x.status === "QUALIFIED").length),
          icon: Award,
          iconClass: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
        },
        {
          label: "Won",
          value: String(leads.filter((x) => x.status === "CLOSED_WON").length),
          icon: Trophy,
          iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        },
      ];
    }
    if (tab === "contacts") {
      return [
        {
          label: "Total Contacts",
          value: String(contacts.length),
          icon: Users,
          iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
        },
        {
          label: "Directors",
          value: String(contacts.filter((x) => x.role === "Director").length),
          icon: Briefcase,
          iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        },
        {
          label: "Primary",
          value: String(contacts.filter((x) => (x as { isPrimaryContact?: boolean }).isPrimaryContact).length),
          icon: Star,
          iconClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        },
        {
          label: "Portal access",
          value: String(contacts.filter((x) => (x as { hasPortalAccess?: boolean }).hasPortalAccess).length),
          icon: KeyRound,
          iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        },
      ];
    }
    return [
      {
        label: "Custom Fields",
        value: "Manage",
        icon: Puzzle,
        iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
      },
      {
        label: "Saved Filters",
        value: "Manage",
        icon: Bookmark,
        iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
      },
      {
        label: "Masking Rules",
        value: "Manage",
        icon: Eye,
        iconClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
      },
      {
        label: "Security",
        value: "Enabled",
        icon: Shield,
        iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      },
    ];
  }, [tab, entities, contacts, leads]);
  const visibleContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    let rows =
      contactEntityFilter === "ALL"
        ? contacts
        : contacts.filter((c) => c.entityName === contactEntityFilter);
    if (contactRoleFilter !== "ALL") {
      rows = rows.filter((c) => (c.role ?? "Other") === contactRoleFilter);
    }
    rows = rows.filter((c) =>
      `${c.firstName ?? ""} ${c.lastName ?? ""} ${c.email ?? ""} ${c.entityName ?? ""}`
        .toLowerCase()
        .includes(q || ""),
    );
    const sorted = [...rows].sort((a, b) => {
      const nameA = `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim();
      const nameB = `${b.firstName ?? ""} ${b.lastName ?? ""}`.trim();
      if (contactSort === "NAME_DESC") return nameB.localeCompare(nameA);
      if (contactSort === "ENTITY_ASC") return (a.entityName ?? "").localeCompare(b.entityName ?? "");
      return nameA.localeCompare(nameB);
    });
    return sorted;
  }, [contacts, contactSearch, contactEntityFilter, contactRoleFilter, contactSort]);
  const PAGE_SIZE = 12;
  const pagedVisibleContacts = useMemo(() => {
    const start = (tablePage - 1) * PAGE_SIZE;
    return visibleContacts.slice(start, start + PAGE_SIZE);
  }, [visibleContacts, tablePage]);
  const totalTablePages = Math.max(1, Math.ceil(visibleContacts.length / PAGE_SIZE));
  useEffect(() => {
    if (tablePage > totalTablePages) setTablePage(totalTablePages);
  }, [tablePage, totalTablePages]);
  const contactsByEntity = useMemo(() => {
    const map = new Map<string, typeof visibleContacts>();
    for (const c of visibleContacts) {
      const key = c.entityName || "Unknown Entity";
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [visibleContacts]);
  const viewContact = contacts.find((c) => c.id === viewContactId) ?? null;
  const allVisibleSelected =
    visibleContacts.length > 0 &&
    visibleContacts.every((c) => selectedContactIds.includes(c.id));

  const exportVisibleContactsCsv = () => {
    const headers = ["Name", "Email", "Phone", "Role", "Primary", "Portal", "Entity"];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      headers.join(","),
      ...visibleContacts.map((c) =>
        [
          esc(`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "-"),
          esc(c.email ?? ""),
          esc(c.phone ?? ""),
          esc(c.role ?? ""),
          esc((c as { isPrimaryContact?: boolean }).isPrimaryContact ? "Yes" : "No"),
          esc((c as { hasPortalAccess?: boolean }).hasPortalAccess ? "Enabled" : "No"),
          esc(c.entityName ?? ""),
        ].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crm-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full space-y-6 p-4 md:p-6 lg:p-8">
      <div className="relative overflow-hidden rounded-[28px] border border-border/70 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.16),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.94),rgba(255,255,255,0.84))] p-6 shadow-sm dark:border-white/10 dark:bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.22),transparent_28%),linear-gradient(180deg,rgba(10,10,12,0.96),rgba(10,10,12,0.9))]">
        <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-[#6366F1]/12 blur-3xl dark:bg-[#6366F1]/18" />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">
              <Sparkles className="size-4" />
              Relationship Management
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground dark:text-white">
                Portal360 CRM
              </h2>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/20 bg-[#6366F1]/8 px-3 py-1 text-xs font-semibold text-[#6366F1]">
                {activeTabConfig.label}
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {tabDescriptions[activeTabConfig.id]}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:min-w-[360px]">
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Client scope</p>
              <p className="mt-2 text-lg font-semibold text-foreground">{insightsClientId === "ALL" ? "Firm-wide" : entities.find((entity) => entity.id === insightsClientId)?.entityName ?? "Firm-wide"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Charts and summary cards stay aligned with this scope.
              </p>
            </div>
            <div className="rounded-3xl border border-white/70 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Insights</p>
              <p className="mt-2 text-lg font-semibold text-foreground">
                {insightsVisible ? "Visible" : "Hidden"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use the controls below to focus on operations or open up more workspace.
              </p>
            </div>
          </div>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="group relative overflow-hidden rounded-[24px] border border-border/70 bg-white/85 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6366F1]/30 hover:shadow-lg dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20"
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#6366F1]/0 via-[#6366F1]/55 to-[#6366F1]/0 opacity-70" />
            <div
              className={`mb-3 inline-flex size-11 items-center justify-center rounded-xl ${item.iconClass}`}
            >
              <item.icon className="size-5" strokeWidth={2} />
            </div>
            <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums dark:text-white">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 rounded-[24px] border border-border/70 bg-white/80 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04] lg:grid-cols-[auto_1fr_auto] lg:items-center">
        {/* Text Block: Added leading-tight to reduce vertical gap */}
        <div className="flex flex-col justify-center min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground leading-none">
            Operations controls
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground leading-snug max-w-[300px]">
            Toggle insight panels and narrow charts to a single client.
          </p>
        </div>

        {/* Client Scope: Added justify-center for desktop alignment */}
        <div className="flex flex-wrap items-center gap-3 lg:justify-center">
          <span className="text-[13px] font-medium text-muted-foreground whitespace-nowrap">
            Client scope
          </span>
          <SelectField
            className="h-10 min-w-[240px] rounded-2xl text-xs shadow-sm dark:border-white/15 dark:bg-neutral-950"
            value={insightsClientId}
            onChange={(e) => setInsightsClientId(e.target.value || "ALL")}
          >
            <option value="ALL">All clients (firm-wide)</option>
            {entities.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.entityName}
              </option>
            ))}
          </SelectField>
        </div>

        {/* Button Section */}
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 gap-2 rounded-2xl border-border/80 bg-background/85 px-4 shadow-sm dark:border-white/15 dark:bg-neutral-950/80"
            onClick={() => setInsightsVisible((v) => !v)}
          >
            {insightsVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            <span className="text-xs font-semibold uppercase tracking-wide">
              {insightsVisible ? "Hide insights" : "Show insights"}
            </span>
          </Button>
        </div>
      </div>

      {insightsVisible ? (
        <CrmHubCharts
          entities={entities}
          leads={leads}
          filterEntityId={insightsClientId === "ALL" ? null : insightsClientId}
        />
      ) : null}

      <div className="sticky top-16 z-20 rounded-[24px] border border-border/70 bg-white/90 p-2 shadow-md shadow-black/5 backdrop-blur-md supports-[backdrop-filter]:bg-white/85 dark:border-white/10 dark:bg-neutral-950/92 dark:shadow-black/40">
        <div className="grid grid-cols-2 gap-1 md:grid-cols-5">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <Button
                key={item.id}
                variant="ghost"
                onClick={() => setTab(item.id)}
                className={`relative h-11 justify-start gap-2 rounded-2xl px-3 text-[13px] font-medium transition-all duration-200 ${active
                    ? "bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/20 ring-1 ring-white/10"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground dark:hover:bg-white/5"
                  }`}
              >
                <span
                  className={`inline-flex size-6 items-center justify-center rounded-lg transition ${active ? "bg-white/20" : "bg-muted/80 text-muted-foreground dark:bg-white/10"
                    }`}
                >
                  <item.icon className="size-4" />
                </span>
                {item.label}
                {active ? <Sparkles className="ml-auto size-3.5 opacity-90" /> : null}
                {active ? (
                  <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-white/90" />
                ) : null}
              </Button>
            );
          })}
        </div>
      </div>

      {tab === "clients" ? (
        <div className="crm-surface space-y-4 p-4">
          {isStaff ? (
            <div className="flex justify-end">
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={() => setOpenAddEntityModal(true)}>
                <Building2 className="mr-1 size-4" />
                Add Entity
              </Button>
            </div>
          ) : null}
          <EntityManager onViewEntity={() => setTab("detail")} />
          {isStaff ? (
            <CrmModalShell
              open={openAddEntityModal}
              onClose={() => setOpenAddEntityModal(false)}
              title="Add Entity"
              subtitle="Create client with proper validation"
              maxWidth="max-w-5xl"
              bodyClassName="max-h-[82vh]"
            >
              {openAddEntityModal ? (
                <AddClientWizard
                  key="add-entity-modal-open"
                  onCreated={(opts) => {
                    if (!opts?.keepOpen) setOpenAddEntityModal(false);
                    void refetchEntities();
                  }}
                />
              ) : null}
            </CrmModalShell>
          ) : null}
        </div>
      ) : null}

      {tab === "leads" ? <CrmLeadSection /> : null}
      {tab === "detail" ? <EntityDetailWorkspace /> : null}

      {tab === "contacts" ? (
        <section className="crm-surface space-y-4 p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-base font-semibold">Contacts</h3>
            <div className="flex items-center gap-2">
              <Input
                className="sm:w-80 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search contact by name/email/entity"
              />
              <SelectField
                className="sm:w-56 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={contactEntityFilter}
                onChange={(e) => setContactEntityFilter(e.target.value)}
              >
                <option value="ALL">All entities</option>
                {entities.map((e) => (
                  <option key={e.id} value={e.entityName}>
                    {e.entityName}
                  </option>
                ))}
              </SelectField>
              <SelectField
                className="sm:w-44 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={contactRoleFilter}
                onChange={(e) => setContactRoleFilter(e.target.value)}
              >
                <option value="ALL">All roles</option>
                <option value="Director">Director</option>
                <option value="Shareholder">Shareholder</option>
                <option value="Employee">Employee</option>
                <option value="Accountant">Accountant</option>
                <option value="Other">Other</option>
              </SelectField>
              <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-background p-1">
                <Button
                  size="sm"
                  variant={contactRoleFilter === "Director" ? "default" : "ghost"}
                  onClick={() => setContactRoleFilter("Director")}
                >
                  Directors
                </Button>
                <Button
                  size="sm"
                  variant={contactRoleFilter === "Accountant" ? "default" : "ghost"}
                  onClick={() => setContactRoleFilter("Accountant")}
                >
                  Accountants
                </Button>
                <Button
                  size="sm"
                  variant={contactRoleFilter === "ALL" ? "default" : "ghost"}
                  onClick={() => setContactRoleFilter("ALL")}
                >
                  Reset
                </Button>
              </div>
              <SelectField
                className="sm:w-44 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={contactSort}
                onChange={(e) => setContactSort(e.target.value as typeof contactSort)}
              >
                <option value="NAME_ASC">Name A-Z</option>
                <option value="NAME_DESC">Name Z-A</option>
                <option value="ENTITY_ASC">Entity A-Z</option>
              </SelectField>
              <div className="flex items-center rounded-lg border border-border/60">
                <Button
                  size="sm"
                  variant={contactViewMode === "GROUPED" ? "default" : "ghost"}
                  className="rounded-r-none"
                  onClick={() => setContactViewMode("GROUPED")}
                >
                  <Grid3X3 className="mr-1 size-3.5" />
                  Grouped
                </Button>
                <Button
                  size="sm"
                  variant={contactViewMode === "TABLE" ? "default" : "ghost"}
                  className="rounded-l-none"
                  onClick={() => setContactViewMode("TABLE")}
                >
                  <ListFilter className="mr-1 size-3.5" />
                  Table
                </Button>
              </div>
              <Button variant="outline" onClick={exportVisibleContactsCsv}>
                <Download className="mr-1 size-4" />
                Export CSV
              </Button>
              <Button
                className="bg-indigo-600 hover:bg-indigo-700"
                onClick={() => {
                  setOpenAddContact(true);
                  setContactEntityId(entities[0]?.id ?? "");
                }}
              >
                + Add Contact
              </Button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {visibleContacts.slice(0, 8).map((c) => (
              <div key={c.id} className="crm-soft-surface p-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {`${c.firstName?.[0] ?? ""}${c.lastName?.[0] ?? ""}` || "C"}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "-"}</p>
                    <span className="crm-pill">{c.role ?? "Contact"}</span>
                    {(c as { isPrimaryContact?: boolean }).isPrimaryContact ? (
                      <span className="ml-1 inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                        Primary
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="mt-2">
                  <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-300">
                    Entity: {c.entityName || "-"}
                  </span>
                </div>
                <p className="mt-2 text-xs">{c.email ?? "-"}</p>
                <p className="text-xs text-muted-foreground">{c.phone ?? "-"}</p>
              </div>
            ))}
          </div>
          {contactViewMode === "GROUPED" ? (
            <div className="crm-soft-surface space-y-2 p-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold">Entity-wise Contacts</h4>
                <span className="text-xs text-muted-foreground">
                  {contactsByEntity.length} entities
                </span>
              </div>
              {contactsByEntity.length === 0 ? (
                <p className="text-xs text-muted-foreground">No contacts in current filter.</p>
              ) : (
                contactsByEntity.map(([entityName, entityContacts]) => (
                  <details
                    key={entityName}
                    className="group overflow-hidden rounded-lg border border-border/60 bg-background"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-300">
                          {entityName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {entityContacts.length} contact{entityContacts.length === 1 ? "" : "s"}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground group-open:rotate-180 transition">⌄</span>
                    </summary>
                    <div className="border-t border-border/60 p-2">
                      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                        {entityContacts.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg border border-border/60 bg-muted/40 p-2 text-xs"
                          >
                            <p className="font-medium text-foreground">
                              {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "-"}
                            </p>
                            <p className="text-muted-foreground">{c.role ?? "-"}</p>
                            <p className="mt-1">{c.email ?? "-"}</p>
                            <p className="text-muted-foreground">{c.phone ?? "-"}</p>
                            <div className="mt-2 flex gap-2">
                              <Button size="sm" variant="outline" onClick={() => setViewContactId(c.id)}>
                                View
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditContactId(c.id);
                                  setEditContactFirstName(c.firstName ?? "");
                                  setEditContactLastName(c.lastName ?? "");
                                  setEditContactEmail(c.email ?? "");
                                  setEditContactPhone(c.phone ?? "");
                                  setEditContactRole(c.role ?? "");
                                }}
                              >
                                Edit
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </details>
                ))
              )}
            </div>
          ) : null}
          {contactViewMode === "TABLE" ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-white/10 dark:bg-slate-900">
                <p className="text-xs text-muted-foreground">
                  {selectedContactIds.length} selected
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <SelectField
                    className="h-8 w-36 text-xs dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
                    value={bulkRole}
                    onChange={(e) => setBulkRole(e.target.value)}
                  >
                    <option value="Director">Director</option>
                    <option value="Shareholder">Shareholder</option>
                    <option value="Employee">Employee</option>
                    <option value="Accountant">Accountant</option>
                    <option value="Other">Other</option>
                  </SelectField>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={selectedContactIds.length === 0 || updateEntityContact.isPending}
                    onClick={() => {
                      setPendingBulkAction({
                        label: `Apply role "${bulkRole}" to ${selectedContactIds.length} contacts`,
                        run: async () => {
                          await Promise.all(
                            selectedContactIds.map((id) =>
                              updateEntityContact.mutateAsync({
                                contactId: id,
                                payload: { role: bulkRole },
                              }),
                            ),
                          );
                          setToast({ type: "success", text: "Bulk role updated." });
                          setSelectedContactIds([]);
                          setTimeout(() => setToast(null), 1800);
                        },
                      });
                    }}
                  >
                    Apply Role
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={selectedContactIds.length === 0 || updateEntityContact.isPending}
                    onClick={() => {
                      setPendingBulkAction({
                        label: `Enable portal for ${selectedContactIds.length} contacts`,
                        run: async () => {
                          await Promise.all(
                            selectedContactIds.map((id) =>
                              updateEntityContact.mutateAsync({
                                contactId: id,
                                payload: { hasPortalAccess: true },
                              }),
                            ),
                          );
                          setToast({ type: "success", text: "Portal enabled for selected." });
                          setSelectedContactIds([]);
                          setTimeout(() => setToast(null), 1800);
                        },
                      });
                    }}
                  >
                    Enable Portal
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={selectedContactIds.length === 0 || updateEntityContact.isPending}
                    onClick={() => {
                      setPendingBulkAction({
                        label: `Disable portal for ${selectedContactIds.length} contacts`,
                        run: async () => {
                          await Promise.all(
                            selectedContactIds.map((id) =>
                              updateEntityContact.mutateAsync({
                                contactId: id,
                                payload: { hasPortalAccess: false },
                              }),
                            ),
                          );
                          setToast({ type: "success", text: "Portal disabled for selected." });
                          setSelectedContactIds([]);
                          setTimeout(() => setToast(null), 1800);
                        },
                      });
                    }}
                  >
                    Disable Portal
                  </Button>
                </div>
              </div>
              <table className="portal-data-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedContactIds((prev) => Array.from(new Set([...prev, ...visibleContacts.map((c) => c.id)])));
                          } else {
                            setSelectedContactIds((prev) =>
                              prev.filter((id) => !visibleContacts.some((c) => c.id === id)),
                            );
                          }
                        }}
                      />
                    </th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Primary</th>
                    <th>Portal</th>
                    <th>Entity (Owner)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleContacts.length === 0 ? (
                    <tr>
                      <td className="py-8 text-center text-muted-foreground" colSpan={8}>
                        No contacts found.
                      </td>
                    </tr>
                  ) : (
                    pagedVisibleContacts.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedContactIds.includes(c.id)}
                            onChange={(e) => {
                              setSelectedContactIds((prev) =>
                                e.target.checked
                                  ? Array.from(new Set([...prev, c.id]))
                                  : prev.filter((id) => id !== c.id),
                              );
                            }}
                          />
                        </td>
                        <td>{`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "-"}</td>
                        <td>{c.email ?? "-"}</td>
                        <td>{c.phone ?? "-"}</td>
                        <td>
                          <span className="rounded-full border bg-slate-50 px-2 py-0.5 text-[10px]">
                            {c.role ?? "-"}
                          </span>
                        </td>
                        <td className="text-xs">
                          {(c as { isPrimaryContact?: boolean }).isPrimaryContact ? "Yes" : "No"}
                        </td>
                        <td className="text-xs">
                          {(c as { hasPortalAccess?: boolean }).hasPortalAccess ? "Enabled" : "No"}
                        </td>
                        <td>
                          <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-300">
                            {c.entityName}
                          </span>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => setViewContactId(c.id)}>
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditContactId(c.id);
                                setEditContactFirstName(c.firstName ?? "");
                                setEditContactLastName(c.lastName ?? "");
                                setEditContactEmail(c.email ?? "");
                                setEditContactPhone(c.phone ?? "");
                                setEditContactRole(c.role ?? "");
                              }}
                            >
                              Edit
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <div className="flex items-center justify-between border-t border-slate-200 px-3 py-2 text-xs dark:border-white/10">
                <span className="text-muted-foreground">
                  Page {tablePage} of {totalTablePages} ({visibleContacts.length} contacts)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={tablePage <= 1}
                    onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={tablePage >= totalTablePages}
                    onClick={() => setTablePage((p) => Math.min(totalTablePages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "settings" && isStaff ? (
        <div className="crm-surface p-4">
          <CrmSettingsPanel />
        </div>
      ) : null}
      <CrmModalShell
        open={Boolean(viewContactId)}
        onClose={() => setViewContactId(null)}
        title="Contact Details"
        subtitle="View selected contact details"
        maxWidth="max-w-md"
      >
        {viewContact ? (
          <div className="crm-soft-surface space-y-2 p-3 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {`${viewContact.firstName ?? ""} ${viewContact.lastName ?? ""}`.trim() || "-"}</p>
            <p><span className="text-muted-foreground">Email:</span> {viewContact.email ?? "-"}</p>
            <p><span className="text-muted-foreground">Phone:</span> {viewContact.phone ?? "-"}</p>
            <p><span className="text-muted-foreground">Role:</span> {viewContact.role ?? "-"}</p>
            <p><span className="text-muted-foreground">Entity:</span> {viewContact.entityName ?? "-"}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Contact not found.</p>
        )}
      </CrmModalShell>
      <CrmModalShell
        open={Boolean(editContactId)}
        onClose={() => setEditContactId(null)}
        title="Edit Contact"
        subtitle="Update contact details"
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <Input value={editContactFirstName} onChange={(e) => setEditContactFirstName(e.target.value)} placeholder="" />
          <Input value={editContactLastName} onChange={(e) => setEditContactLastName(e.target.value)} placeholder="Last name" />
          <Input value={editContactEmail} onChange={(e) => setEditContactEmail(e.target.value)} placeholder="Email" />
          <Input value={editContactPhone} onChange={(e) => setEditContactPhone(e.target.value)} placeholder="Phone" />
          <Input value={editContactRole} onChange={(e) => setEditContactRole(e.target.value)} placeholder="Role" />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditContactId(null)}>Cancel</Button>
            <Button
              disabled={updateEntityContact.isPending}
              onClick={async () => {
                if (!editContactId || !editContactFirstName.trim()) {
                  setToast({ type: "error", text: "First name is required." });
                  setTimeout(() => setToast(null), 1800);
                  return;
                }
                try {
                  await updateEntityContact.mutateAsync({
                    contactId: editContactId,
                    payload: {
                      firstName: editContactFirstName.trim(),
                      lastName: editContactLastName.trim() || undefined,
                      email: editContactEmail.trim() || undefined,
                      phone: editContactPhone.trim() || undefined,
                      role: editContactRole.trim() || undefined,
                    },
                  });
                  setToast({ type: "success", text: "Contact updated." });
                  setTimeout(() => setToast(null), 1600);
                  setEditContactId(null);
                } catch {
                  setToast({ type: "error", text: "Contact update failed." });
                  setTimeout(() => setToast(null), 2000);
                }
              }}
            >
              {updateEntityContact.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </CrmModalShell>
      <CrmModalShell
        open={openAddContact}
        onClose={() => setOpenAddContact(false)}
        title="Add Contact"
        subtitle="Attach new contact under selected entity"
        maxWidth="max-w-2xl"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Entity *</label>
            <SelectField className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={contactEntityId} onChange={(e) => setContactEntityId(e.target.value)}>
              <option value="">Select Entity</option>
              {entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.entityName}
                </option>
              ))}
            </SelectField>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Role</label>
            <SelectField className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={contactRole} onChange={(e) => setContactRole(e.target.value)}>
              <option value="Director">Director</option>
              <option value="Shareholder">Shareholder</option>
              <option value="Employee">Employee</option>
              <option value="Accountant">Accountant</option>
              <option value="Other">Other</option>
            </SelectField>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">First Name *</label>
            <div className="relative">
              <UserRoundPlus className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="First name *" value={contactFirstName} onChange={(e) => setContactFirstName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Last Name</label>
            <Input className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Last name" value={contactLastName} onChange={(e) => setContactLastName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Phone</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpenAddContact(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                if (!contactEntityId || !contactFirstName.trim()) {
                  setToast({ type: "error", text: "Entity and first name are required." });
                  setTimeout(() => setToast(null), 1800);
                  return;
                }
                try {
                  await createEntityContact.mutateAsync({
                    entityId: contactEntityId,
                    payload: {
                      firstName: contactFirstName.trim(),
                      lastName: contactLastName.trim() || undefined,
                      email: contactEmail.trim() || undefined,
                      phone: contactPhone.trim() || undefined,
                      role: contactRole,
                    },
                  });
                  setToast({ type: "success", text: "Contact added." });
                  setTimeout(() => setToast(null), 1800);
                  setOpenAddContact(false);
                  setContactFirstName("");
                  setContactLastName("");
                  setContactEmail("");
                  setContactPhone("");
                } catch {
                  setToast({ type: "error", text: "Add contact failed." });
                  setTimeout(() => setToast(null), 1800);
                }
              }}
            >
              Save Contact
            </Button>
          </div>
        </div>
      </CrmModalShell>
      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${toast.type === "success"
              ? "crm-toast-success"
              : "crm-toast-error"
            }`}
        >
          {toast.text}
        </div>
      ) : null}
      <ConfirmDialog
        open={Boolean(pendingBulkAction)}
        onOpenChange={(open) => {
          if (!open) setPendingBulkAction(null);
        }}
        title="Confirm bulk action"
        description={pendingBulkAction?.label ?? "Apply selected action?"}
        confirmLabel="Apply"
        loading={updateEntityContact.isPending}
        onConfirm={async () => {
          if (!pendingBulkAction) return;
          try {
            await pendingBulkAction.run();
          } catch {
            setToast({ type: "error", text: "Bulk action failed." });
            setTimeout(() => setToast(null), 1800);
            throw new Error("bulk failed");
          } finally {
            setPendingBulkAction(null);
          }
        }}
      />
    </div>
  );
}
