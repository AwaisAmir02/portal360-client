"use client";

// Entity creation is handled inside <EntityManager /> (single source of truth).
import { ClientRecordWizard } from "./ClientRecordWizard";
import { ClientRecordManager } from "./ClientRecordManager";
import { CrmHubCharts } from "./CrmHubCharts";
import { CrmSettingsPanel } from "./CrmSettingsPanel";
import { EntityManager } from "./EntityManager";
import { CrmLeadSection } from "./CrmLeadSection";
import { EntityDetailWorkspace } from "./EntityDetailWorkspace";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { ContactEditModal } from "@/components/crm/modals/ContactEditModal";
import { ServiceCatalogueSection } from "./ServiceCatalogueSection";
import Link from "next/link";
import { useCrmContactProfile, useCrmDirectoryContacts, useCrmEntities } from "@/hooks/crm/use-crm";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { apiErrorMessage } from "@/lib/api-client";
import { useCrmStore } from "@/lib/crm/store";
import {
  CRM_HUB_DEFAULT_PREFS,
  loadHubPrefs,
  persistHubPrefs,
  type CrmHubPrefs,
} from "@/lib/crm/hub-preferences";
import { listClientRecords } from "@/lib/crm/api";
import type { CrmEntityV2 } from "@/lib/crm/types";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/common/AppDialog";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  Bookmark,
  Building2,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Eye,
  EyeOff,
  FileText,
  Funnel,
  Grid3X3,
  KeyRound,
  LayoutGrid,
  ListFilter,
  Mail,
  Phone,
  Plus,
  Puzzle,
  Settings2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  Upload,
  UserRoundPlus,
  Users,
  Zap,
} from "lucide-react";
import { CsvImportModal } from "@/components/import/CsvImportModal";

type HubStat = { label: string; value: string; icon: LucideIcon; iconClass: string };

const INSIGHTS_LEGACY_VISIBLE_KEY = "crm_v2_insights_visible";

export type CrmHubSection =
  | "overview"
  | "clients"
  | "entities"
  | "contacts"
  | "leads"
  | "services"
  | "settings";

export type CrmHubLeadsPanel = "pipeline" | "contacts";

export type CrmHubProps = {
  section: CrmHubSection;
  /** When `section === "leads"`, pipeline kanban vs contacts directory */
  leadsPanel?: CrmHubLeadsPanel;
};

export function CrmHub({ section, leadsPanel = "pipeline" }: CrmHubProps) {
  const { data } = usePortalSession();
  const { role } = derivePortalLabels(data);
  /** Firm CRM tools (Services tab, imports, etc.): workspace USER or ADMIN — not CLIENT portal. */
  const isStaff = role === "USER" || role === "ADMIN";
  const [openAddClientRecordModal, setOpenAddClientRecordModal] = useState(false);
  const [showImport, setShowImport] = useState<'crm_entities' | 'crm_contacts' | 'crm_leads' | null>(null);
  const [contactSearch, setContactSearch] = useState("");
  const [contactEntityFilter, setContactEntityFilter] = useState("ALL");
  const [contactRoleFilter, setContactRoleFilter] = useState("ALL");
  const [contactSort, setContactSort] = useState<"NAME_ASC" | "NAME_DESC" | "ENTITY_ASC">("NAME_ASC");
  const [contactViewMode, setContactViewMode] = useState<"CARDS" | "GROUPED" | "TABLE">("TABLE");
  const [bulkRole, setBulkRole] = useState("Director");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [tablePage, setTablePage] = useState(1);
  const [pendingBulkAction, setPendingBulkAction] = useState<{
    label: string;
    run: () => Promise<void>;
  } | null>(null);
  const [editContactId, setEditContactId] = useState<string | null>(null);
  const [viewContactId, setViewContactId] = useState<string | null>(null);
  const [linkContactId, setLinkContactId] = useState<string | null>(null);
  const [linkToEntityId, setLinkToEntityId] = useState("");
  const [openAddContact, setOpenAddContact] = useState(false);
  const [addContactScope, setAddContactScope] = useState<"entity" | "directory">("entity");
  const [contactEntityId, setContactEntityId] = useState("");
  const [contactFirstName, setContactFirstName] = useState("");
  const [contactLastName, setContactLastName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactRole, setContactRole] = useState("Director");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [hubPrefs, setHubPrefs] = useState<CrmHubPrefs>(CRM_HUB_DEFAULT_PREFS);
  const setSelectedEntityId = useCrmStore((s) => s.setSelectedEntityId);
  const router = useRouter();
  const pathname = usePathname();
  // viewingEntityId is used for the full-screen detail view
  const [viewingEntityId, setViewingEntityId] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const entityIdFromUrl = searchParams.get("entity");
  const { createEntityContact, createStandaloneContact, updateEntityContact } = useCrmMutations();
  const { data: entitiesData, refetch: refetchEntities } = useCrmEntities();
  const { data: directoryContactRows = [] } = useCrmDirectoryContacts(isStaff);
  const { data: leads = [] } = useCrmLeadsQuery();
  const { data: clientRecordsData } = useQuery({
    queryKey: ["crm", "client-records"],
    queryFn: listClientRecords,
  });
  /** Same shape as API + EntityManager / ClientRecordManager — never cache `.rows` alone or peer components see empty lists */
  const clientRecords = clientRecordsData?.rows ?? [];
  const contactProfileQuery = useCrmContactProfile(viewContactId ?? undefined);
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData?.rows]);

  const openEntityDetail = (id: string) => {
    setSelectedEntityId(id);
    setViewingEntityId(id);
  };

  const closeEntityDetail = () => {
    setViewingEntityId(null);
    setSelectedEntityId(null);
    const next = new URLSearchParams(searchParams.toString());
    next.delete("entity");
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  const closeAddContact = () => {
    setOpenAddContact(false);
    setAddContactScope("entity");
    setContactEntityId(entities[0]?.id ?? "");
    setContactFirstName("");
    setContactLastName("");
    setContactEmail("");
    setContactPhone("");
    setContactRole("Director");
  };

  // Entities grouped by primary contact — used for <optgroup> selects throughout the hub
  const entityClientGroups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; entities: typeof entities }>();
    for (const e of entities) {
      const contacts = (e as any).contacts ?? [];
      const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = (primary?.id as string) ?? "__none__";
      const name = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim()
        : "No primary contact";
      if (!map.has(key)) map.set(key, { key, name, entities: [] });
      map.get(key)!.entities.push(e);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [entities]);

  useEffect(() => {
    try {
      let prefs = loadHubPrefs();
      const legacy = localStorage.getItem(INSIGHTS_LEGACY_VISIBLE_KEY);
      if (legacy === "0") {
        prefs = { ...prefs, showCrmCharts: false };
        persistHubPrefs(prefs);
        localStorage.removeItem(INSIGHTS_LEGACY_VISIBLE_KEY);
      }
      setHubPrefs(prefs);
    } catch {
      setHubPrefs(loadHubPrefs());
    }
  }, []);

  useEffect(() => {
    persistHubPrefs(hubPrefs);
  }, [hubPrefs]);

  useLayoutEffect(() => {
    const id = entityIdFromUrl?.trim();
    if (!id) return;
    setSelectedEntityId(id);
    setViewingEntityId(id);
  }, [entityIdFromUrl, setSelectedEntityId]);

  useEffect(() => {
    if (!entityIdFromUrl?.trim()) setViewingEntityId(null);
  }, [entityIdFromUrl]);

  const contacts = useMemo(() => {
    const fromEntities = entities.flatMap((entity) =>
      ((entity as { contacts?: Array<{ id: string; firstName?: string; lastName?: string; email?: string; phone?: string; role?: string; isPrimaryContact?: boolean; hasPortalAccess?: boolean }> }).contacts ?? []).map((c) => ({
        ...c,
        entityName: entity.entityName,
        contactSource: "entity" as const,
      })),
    );
    const fromDirectory = isStaff
      ? directoryContactRows.map((c) => ({
          ...c,
          entityName: null as string | null,
          contactSource: "directory" as const,
        }))
      : [];
    return [...fromDirectory, ...fromEntities];
  }, [entities, directoryContactRows, isStaff]);

  const primaryNav = useMemo(
    () =>
      [
        { section: "overview" as const, href: "/crm", label: "Overview", icon: Sparkles },
        { section: "clients" as const, href: "/crm/clients", label: "Clients", icon: Briefcase },
        { section: "entities" as const, href: "/crm/entities", label: "Entities", icon: Building2 },
        { section: "contacts" as const, href: "/crm/contacts", label: "Contacts", icon: Users },
        { section: "leads" as const, href: "/crm/leads", label: "Leads", icon: Funnel },
        ...(isStaff ? [{ section: "services" as const, href: "/crm/services", label: "Services", icon: Puzzle }] : []),
        ...(isStaff ? [{ section: "settings" as const, href: "/crm/settings", label: "CRM Settings", icon: Settings2 }] : []),
      ] as const,
    [isStaff],
  );

  const navLinkActive = (href: string, navSection: CrmHubSection) => {
    if (navSection === "overview") return pathname === "/crm";
    if (navSection === "contacts") return pathname === "/crm/contacts";
    return pathname.startsWith(href);
  };

  const showContactsPanel = section === "contacts" || (section === "leads" && leadsPanel === "contacts");

  const stats = useMemo((): HubStat[] => {
    if (section === "overview") {
      return [
        {
          label: "Clients",
          value: String(clientRecords.length),
          icon: Briefcase,
          iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
        },
        {
          label: "Entities",
          value: String(entities.length),
          icon: Building2,
          iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        },
        {
          label: "Contacts",
          value: String(contacts.length),
          icon: Users,
          iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        },
        {
          label: "Leads",
          value: String(leads.length),
          icon: Funnel,
          iconClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        },
      ];
    }
    if (section === "clients") {
      return [
        {
          label: "Client records",
          value: String(clientRecords.length),
          icon: Briefcase,
          iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
        },
        {
          label: "Entities",
          value: String(entities.length),
          icon: Building2,
          iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        },
        {
          label: "Active entities",
          value: String(entities.filter((x) => x.status === "ACTIVE").length),
          icon: Sparkles,
          iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        },
        {
          label: "Contacts",
          value: String(contacts.length),
          icon: Users,
          iconClass: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
        },
      ];
    }
    if (section === "entities") {
      return [
        {
          label: "Entities",
          value: String(entities.length),
          icon: Building2,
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
    if (section === "leads" && leadsPanel === "pipeline") {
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
    if (section === "contacts" || (section === "leads" && leadsPanel === "contacts")) {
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
    if (section === "services") {
      return [
        {
          label: "CRM entities",
          value: String(entities.length),
          icon: Building2,
          iconClass: "bg-[#6366F1]/15 text-[#6366F1]",
        },
        {
          label: "Ledger link",
          value: "Marketplace",
          icon: Puzzle,
          iconClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        },
        {
          label: "Sync status",
          value: "Configure",
          icon: Zap,
          iconClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        },
        {
          label: "Assignments",
          value: "Per entity",
          icon: Bookmark,
          iconClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        },
      ];
    }
    if (section === "settings") {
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
    }
    return [];
  }, [section, leadsPanel, entities, contacts, leads, clientRecords]);
  const visibleContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    let rows = contacts;
    if (contactEntityFilter === "DIRECTORY_ONLY") {
      rows = rows.filter((c) => (c as { contactSource?: string }).contactSource === "directory");
    } else if (contactEntityFilter !== "ALL") {
      rows = rows.filter((c) => c.entityName === contactEntityFilter);
    }
    if (contactRoleFilter !== "ALL") {
      rows = rows.filter((c) => (c.role ?? "Other") === contactRoleFilter);
    }
    rows = rows.filter((c) => {
      const dirTag = (c as { contactSource?: string }).contactSource === "directory" ? "directory" : "";
      const hay = `${c.firstName ?? ""} ${c.lastName ?? ""} ${c.email ?? ""} ${c.entityName ?? ""} ${dirTag}`.toLowerCase();
      return hay.includes(q || "");
    });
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
      const src = (c as { contactSource?: string }).contactSource;
      const key =
        c.entityName ??
        (src === "directory" ? "Directory contacts" : "Unknown entity");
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

  const bulkCommunicationHref = useMemo(() => {
    const emails = selectedContactIds
      .map((id) => contacts.find((c) => c.id === id)?.email)
      .filter((e): e is string => Boolean(e?.trim()));
    if (emails.length === 0) return "/communicationcenter?tab=email";
    return `/communicationcenter?tab=email&to=${encodeURIComponent(emails.join(","))}`;
  }, [contacts, selectedContactIds]);

  const tc = hubPrefs.contactsTableColumns;
  const contactsTableColSpan = useMemo(() => {
    let n = 5;
    if (tc.phone) n++;
    if (tc.primary) n++;
    if (tc.portal) n++;
    if (tc.entity) n++;
    return n;
  }, [tc.phone, tc.primary, tc.portal, tc.entity]);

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
    <div className="crm-page-ambient flex w-full flex-col">

      {/* ── Top navigation bar ───────────────────────────────────────── */}
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 bg-background px-3 dark:border-white/[0.08] dark:bg-neutral-950/80">
        {/* Logo mark */}
        <div className="mr-1 flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Building2 className="size-3.5" />
        </div>

        {/* Primary CRM routes */}
        <nav className="flex gap-0.5 overflow-x-auto">
          {primaryNav.map(({ section: navSection, href, icon: Icon, label }) => (
            <Link
              key={href}
              href={href}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                navLinkActive(href, navSection)
                  ? "bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground dark:hover:bg-white/[0.05]"
              }`}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">{label}</span>
            </Link>
          ))}
        </nav>

        <div className="flex-1" />

        {/* Context action buttons */}
        <div className="flex shrink-0 items-center gap-1.5">
          {isStaff && section === "clients" && (
            <>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowImport("crm_entities")}>
                <Upload className="size-3" />
                <span className="hidden sm:inline">Import</span>
              </Button>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-indigo-200 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20" onClick={() => setOpenAddClientRecordModal(true)}>
                <UserRoundPlus className="size-3" />
                <span className="hidden sm:inline">Add Client</span>
              </Button>
            </>
          )}
          {isStaff && section === "entities" && (
            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowImport("crm_entities")}>
              <Upload className="size-3" />
              <span className="hidden sm:inline">Import</span>
            </Button>
          )}
          {isStaff && section === "leads" && (
            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowImport("crm_leads")}>
              <Upload className="size-3" />
              <span className="hidden sm:inline">Import</span>
            </Button>
          )}
          {isStaff && showContactsPanel && (
            <>
              <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => setShowImport("crm_contacts")}>
                <Upload className="size-3" />
                <span className="hidden sm:inline">Import</span>
              </Button>
              <Button size="sm" className="h-7 gap-1 bg-indigo-600 text-xs hover:bg-indigo-700" onClick={() => { setOpenAddContact(true); setContactEntityId(entities[0]?.id ?? ""); }}>
                <Plus className="size-3" />
                <span className="hidden sm:inline">Add Contact</span>
              </Button>
            </>
          )}

          {/* Client panel toggle */}
          {/* Removed: global "Clients" toggle to avoid confusion with CRM client records */}

          {/* View / customize dropdown */}
          <details className="group relative shrink-0">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground hover:bg-muted/50 dark:border-white/[0.1] dark:hover:bg-white/[0.04] [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              <span className="hidden sm:inline">View</span>
            </summary>
            <div className="absolute right-0 z-40 mt-1 max-h-[min(70vh,560px)] w-[min(100vw-2rem,23rem)] overflow-y-auto rounded-xl border border-border/80 bg-popover p-0 text-sm shadow-xl ring-1 ring-black/5 dark:border-white/10 dark:bg-neutral-950 dark:ring-white/10">
              <div className="border-b border-border/60 px-3.5 py-3 dark:border-white/10">
                <p className="text-xs font-semibold text-foreground">Display</p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  Preferences stay on this browser only.
                </p>
              </div>
              <div className="space-y-4 px-3.5 py-3">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Users className="size-3.5 shrink-0 opacity-70" />
                    Contacts
                  </p>
                  <label className="mb-2 flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/50 bg-muted/15 px-2.5 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.03] hover:bg-muted/30 dark:hover:bg-white/[0.05]">
                    <input
                      type="checkbox"
                      className="mt-0.5 rounded border-border"
                      checked={hubPrefs.showContactSpotlight}
                      onChange={(e) =>
                        setHubPrefs((p) => ({ ...p, showContactSpotlight: e.target.checked }))
                      }
                    />
                    <span className="leading-snug">
                      <span className="font-medium text-foreground">Spotlight cards</span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        First rows as large cards before table / grouped views.
                      </span>
                    </span>
                  </label>
                  <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Table — optional columns</p>
                  <p className="mb-2 text-[11px] leading-snug text-muted-foreground">
                    Name, email, role, and row actions always stay on.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ["phone", "Phone"] as const,
                        ["primary", "Primary"] as const,
                        ["portal", "Portal"] as const,
                        ["entity", "Entity"] as const,
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-border/40 bg-background/80 px-2 py-1.5 text-xs dark:border-white/10 dark:bg-slate-950/50"
                      >
                        <input
                          type="checkbox"
                          className="rounded border-border"
                          checked={hubPrefs.contactsTableColumns[key]}
                          onChange={(e) =>
                            setHubPrefs((p) => ({
                              ...p,
                              contactsTableColumns: {
                                ...p.contactsTableColumns,
                                [key]: e.target.checked,
                              },
                            }))
                          }
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Columns3 className="size-3.5 shrink-0 opacity-70" />
                    Leads kanban — column order &amp; labels
                  </p>
                  <p className="mb-2 text-[11px] leading-snug text-muted-foreground">
                    Drag to reorder or rename columns. Changes apply immediately on the Leads tab.
                  </p>
                  {(() => {
                    const DEFAULT_STATUSES = ["NEW","CONTACTED","QUALIFIED","PROPOSAL","NEGOTIATION","CLOSED_WON","CLOSED_LOST"];
                    const DEFAULT_LABELS: Record<string,string> = {
                      NEW: "New",
                      CONTACTED: "Contacted",
                      QUALIFIED: "Qualified",
                      PROPOSAL: "Proposal",
                      NEGOTIATION: "Negotiation",
                      CLOSED_WON: "Closed — Won",
                      CLOSED_LOST: "Closed — Lost",
                    };
                    const currentOrder: string[] = hubPrefs.kanbanColumnOrder ?? DEFAULT_STATUSES;
                    const currentLabels: Record<string,string> = hubPrefs.kanbanColumnLabels ?? {};
                    return (
                      <div className="space-y-1.5">
                        {currentOrder.map((status, idx) => (
                          <div key={status} className="flex items-center gap-1.5 rounded-lg border border-border/40 bg-background/80 px-2 py-1.5 dark:border-white/10 dark:bg-slate-950/50">
                            <div className="flex shrink-0 flex-col gap-0.5">
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                                disabled={idx === 0}
                                onClick={() => {
                                  const next = [...currentOrder];
                                  [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                                  setHubPrefs((p) => ({ ...p, kanbanColumnOrder: next }));
                                }}
                                aria-label="Move up"
                              >
                                <svg className="size-3" viewBox="0 0 12 12" fill="currentColor"><path d="M6 2l4 5H2z"/></svg>
                              </button>
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                                disabled={idx === currentOrder.length - 1}
                                onClick={() => {
                                  const next = [...currentOrder];
                                  [next[idx], next[idx + 1]] = [next[idx + 1]!, next[idx]!];
                                  setHubPrefs((p) => ({ ...p, kanbanColumnOrder: next }));
                                }}
                                aria-label="Move down"
                              >
                                <svg className="size-3" viewBox="0 0 12 12" fill="currentColor"><path d="M6 10L2 5h8z"/></svg>
                              </button>
                            </div>
                            <span className="w-5 shrink-0 text-center text-[10px] font-bold text-muted-foreground">{idx + 1}</span>
                            <input
                              type="text"
                              className="min-w-0 flex-1 rounded border border-border/40 bg-transparent px-1.5 py-0.5 text-[12px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-indigo-500/40 dark:border-white/10"
                              value={currentLabels[status] ?? DEFAULT_LABELS[status] ?? status}
                              onChange={(e) =>
                                setHubPrefs((p) => ({
                                  ...p,
                                  kanbanColumnLabels: {
                                    ...(p.kanbanColumnLabels ?? {}),
                                    [status]: e.target.value,
                                  },
                                }))
                              }
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          className="mt-1 text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                          onClick={() => setHubPrefs((p) => ({ ...p, kanbanColumnOrder: undefined, kanbanColumnLabels: undefined }))}
                        >
                          Reset to default order &amp; labels
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>

      {/* ── Body row ─────────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Main content */}
        <div className="flex-1 overflow-y-auto px-4 py-5">
          {hubPrefs.showMetricsStrip && stats.length > 0 && section !== "overview" && section !== "settings" ? (
            <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="crm-soft-surface flex items-center gap-3 rounded-xl border border-border/60 bg-card/80 p-4 dark:border-white/10"
                >
                  <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", s.iconClass)}>
                    <s.icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{s.label}</p>
                    <p className="text-2xl font-semibold tabular-nums text-foreground">{s.value}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          <AnimatePresence mode="wait">
        <motion.div
          key={`${section}-${leadsPanel}`}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
      {section === "overview" ? (
        <div className="space-y-6">
          {hubPrefs.showMetricsStrip && stats.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="crm-soft-surface flex items-center gap-3 rounded-xl border border-border/60 bg-card/80 p-4 dark:border-white/10"
                >
                  <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", s.iconClass)}>
                    <s.icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{s.label}</p>
                    <p className="text-2xl font-semibold tabular-nums text-foreground">{s.value}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          {hubPrefs.showCrmCharts ? (
            <CrmHubCharts entities={entities as CrmEntityV2[]} leads={leads} />
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/crm/clients"
              className="crm-soft-surface rounded-xl border border-border/60 bg-card/80 p-4 transition-colors hover:border-indigo-500/40 dark:border-white/10"
            >
              <p className="font-semibold text-foreground">Clients</p>
              <p className="mt-1 text-xs text-muted-foreground">Create client records and link people and entities.</p>
            </Link>
            <Link
              href="/crm/contacts"
              className="crm-soft-surface rounded-xl border border-border/60 bg-card/80 p-4 transition-colors hover:border-indigo-500/40 dark:border-white/10"
            >
              <p className="font-semibold text-foreground">Contacts</p>
              <p className="mt-1 text-xs text-muted-foreground">People, roles, portal access, and firm directory.</p>
            </Link>
            <Link
              href="/crm/entities"
              className="crm-soft-surface rounded-xl border border-border/60 bg-card/80 p-4 transition-colors hover:border-indigo-500/40 dark:border-white/10"
            >
              <p className="font-semibold text-foreground">Entities</p>
              <p className="mt-1 text-xs text-muted-foreground">Legal entities, structure, and verification.</p>
            </Link>
            <Link
              href="/crm/leads"
              className="crm-soft-surface rounded-xl border border-border/60 bg-card/80 p-4 transition-colors hover:border-indigo-500/40 dark:border-white/10"
            >
              <p className="font-semibold text-foreground">Leads</p>
              <p className="mt-1 text-xs text-muted-foreground">Pipeline, qualification, and conversion.</p>
            </Link>
          </div>
        </div>
      ) : null}

      {viewingEntityId && (
        <div className="absolute inset-0 z-[50] flex flex-col bg-background/95 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
          <div className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border/40 bg-background/50 px-6 backdrop-blur-md">
            <Button
              variant="ghost"
              size="sm"
              className="h-10 gap-2 rounded-xl border border-border/60 bg-white shadow-sm hover:bg-muted dark:bg-slate-900"
              onClick={closeEntityDetail}
            >
              <ChevronRight className="size-4 rotate-180" />
              <span className="font-bold">Back to List</span>
            </Button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Entity Workspace</span>
              <Badge variant="outline" className="rounded-full bg-indigo-500/10 text-indigo-700">Live</Badge>
            </div>
          </div>
          <div className="flex-1 overflow-hidden bg-background">
            <EntityDetailWorkspace onEditContact={(id) => setEditContactId(id)} />
          </div>
        </div>
      )}

      {!viewingEntityId && section === "clients" ? (
        <div className="space-y-4">
          <ClientRecordManager onOpenEntityDetail={openEntityDetail} />
          {isStaff ? (
            <CrmModalShell
              open={openAddClientRecordModal}
              onClose={() => setOpenAddClientRecordModal(false)}
              title="Add Client"
              subtitle="Your relationship record for this client — link contacts and entities next."
              maxWidth="max-w-4xl"
              bodyClassName="max-h-[85vh] space-y-3"
            >
              {openAddClientRecordModal ? (
                <ClientRecordWizard
                  key="add-client-record-modal-open"
                  onCreated={() => {
                    setOpenAddClientRecordModal(false);
                  }}
                />
              ) : null}
            </CrmModalShell>
          ) : null}
        </div>
      ) : null}

      {!viewingEntityId && section === "entities" ? (
        <EntityManager allowAddEntity={isStaff} onViewEntity={(id) => openEntityDetail(id)} />
      ) : null}

      {section === "leads" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-border/60 pb-3 dark:border-white/10">
            <Link
              href="/crm/leads"
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors",
                leadsPanel === "pipeline"
                  ? "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Leads
            </Link>
            <Link
              href="/crm/leads/contacts"
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors",
                leadsPanel === "contacts"
                  ? "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Contacts
            </Link>
          </div>
          {leadsPanel === "pipeline" ? (
            <div className="space-y-3">
              <CrmLeadSection
                overrideColumnOrder={hubPrefs.kanbanColumnOrder}
                overrideColumnLabels={hubPrefs.kanbanColumnLabels}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {section === "services" && isStaff ? (
        <div className="mx-auto max-w-[1600px] animate-in fade-in slide-in-from-bottom-2 duration-300">
          <ServiceCatalogueSection />
        </div>
      ) : null}

      {showContactsPanel ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-muted/30 p-1 dark:border-white/[0.09] dark:bg-slate-900/60">
              {([["CARDS", LayoutGrid, "Cards"], ["TABLE", ListFilter, "Table"], ["GROUPED", Grid3X3, "By entity"]] as const).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setContactViewMode(mode)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    contactViewMode === mode
                      ? "bg-background text-foreground shadow-sm dark:bg-white/[0.08]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
            {isStaff && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setShowImport('crm_contacts')}>
                  <Upload className="mr-1 size-3.5" />Import
                </Button>
                <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={() => { setOpenAddContact(true); setContactEntityId(entities[0]?.id ?? ""); }}>
                  + Add Contact
                </Button>
              </div>
            )}
          </div>

          <div className="crm-contacts-toolbar">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Input
                className="min-w-0 sm:min-w-[220px] sm:flex-1 md:max-w-md dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search by name, email, or entity"
              />
              <SelectField
                className="sm:w-56 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={contactEntityFilter}
                onChange={(e) => setContactEntityFilter(e.target.value)}
              >
                <option value="ALL">All entities &amp; directory</option>
                {isStaff ? <option value="DIRECTORY_ONLY">Directory only</option> : null}
                {entityClientGroups.map((group) => (
                  <optgroup key={group.key} label={group.name}>
                    {group.entities.map((e) => (
                      <option key={e.id} value={e.entityName}>
                        {e.entityName}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectField>
              <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-background p-1">
                {["ALL", "Director", "Accountant", "Employee", "Other"].map((role) => (
                  <Button
                    key={role}
                    size="sm"
                    variant={contactRoleFilter === role ? "secondary" : "ghost"}
                    className="h-7 px-2 text-[11px] font-medium"
                    onClick={() => setContactRoleFilter(role)}
                  >
                    {role === "ALL" ? "All Roles" : role}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-background p-1">
                {[
                  { value: "NAME_ASC", label: "A-Z" },
                  { value: "NAME_DESC", label: "Z-A" },
                  { value: "ENTITY_ASC", label: "Entity" },
                ].map((s) => (
                  <Button
                    key={s.value}
                    size="sm"
                    variant={contactSort === s.value ? "secondary" : "ghost"}
                    className="h-7 px-2 text-[11px] font-medium"
                    onClick={() => setContactSort(s.value as any)}
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
              <Button variant="outline" onClick={exportVisibleContactsCsv}>
                <Download className="mr-1 size-4" />
                Export CSV
              </Button>
              </div>
            </div>
          </div>
          {contactViewMode === "CARDS" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleContacts.map((c) => {
                const isDir = (c as { contactSource?: string }).contactSource === "directory";
                const initials =
                  `${c.firstName?.[0] ?? ""}${c.lastName?.[0] ?? ""}`.toUpperCase() || "?";
                return (
                  <div
                    key={c.id}
                    className="group relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-card via-card to-indigo-500/[0.04] p-4 shadow-sm transition-all hover:border-indigo-500/25 hover:shadow-md dark:border-white/10 dark:from-slate-950 dark:to-indigo-950/30"
                  >
                    <div className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-indigo-500/15 blur-3xl" aria-hidden />
                    <div className="relative flex items-start gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white shadow-inner">
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold leading-snug text-foreground">
                          {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{c.role ?? "Contact"}</p>
                        <span
                          className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isDir
                              ? "bg-amber-500/15 text-amber-900 dark:text-amber-200"
                              : "border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-300"
                          }`}
                        >
                          {isDir ? "Directory" : c.entityName ?? "Entity"}
                        </span>
                      </div>
                    </div>
                    <div className="relative mt-4 space-y-2 border-t border-border/50 pt-3 text-xs dark:border-white/10">
                      {c.email ? (
                        <a
                          href={`mailto:${c.email}`}
                          className="flex items-center gap-2 truncate text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          <Mail className="size-3.5 shrink-0 opacity-70" />
                          {c.email}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">No email</span>
                      )}
                      {c.phone ? (
                        <p className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="size-3.5 shrink-0 opacity-70" />
                          {c.phone}
                        </p>
                      ) : null}
                    </div>
                    <div className="relative mt-4 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" className="min-w-[4rem] flex-1" type="button" onClick={() => setViewContactId(c.id)}>
                        View
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="min-w-[4rem] flex-1"
                        type="button"
                        onClick={() => setEditContactId(c.id)}
                      >
                        Edit
                      </Button>
                      {isStaff && isDir ? (
                        <Button
                          size="sm"
                          variant="default"
                          className="w-full"
                          type="button"
                          onClick={() => {
                            setLinkContactId(c.id);
                            setLinkToEntityId("");
                          }}
                        >
                          Link to entity
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
          {contactViewMode === "GROUPED" ? (
            <div className="crm-surface p-4 sm:p-5">
              <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="crm-section-title">Grouped</p>
                  <h4 className="text-sm font-semibold text-foreground">By entity</h4>
                </div>
                <span className="rounded-full border border-border/60 bg-muted/30 px-3 py-1 text-xs text-muted-foreground">
                  {contactsByEntity.length} entit{contactsByEntity.length === 1 ? "y" : "ies"}
                </span>
              </div>
              {contactsByEntity.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
                  No contacts match this filter.
                </p>
              ) : (
                contactsByEntity.map(([entityName, entityContacts]) => (
                  <details key={entityName} className="group overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm open:shadow-md dark:border-white/10">
                    <summary className="crm-entity-group-summary list-none">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                          <Building2 className="size-4" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{entityName}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {entityContacts.length} contact{entityContacts.length === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-border/50 bg-muted/10 p-3 dark:border-white/5">
                      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {entityContacts.map((c) => {
                          const isDirRow =
                            (c as { contactSource?: string }).contactSource === "directory";
                          return (
                          <div
                            key={c.id}
                            className="flex flex-col gap-2 rounded-xl border border-border/50 bg-background/90 p-3 text-xs shadow-sm sm:flex-row sm:items-center sm:justify-between dark:bg-slate-950/50"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-foreground">
                                {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                                  {entityName}
                                </span>
                                {isDirRow ? (
                                  <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    Directory contact
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                    Entity contact
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-muted-foreground">{c.role ?? "—"}</p>
                              <p className="mt-1 truncate text-[11px] text-foreground/90">{c.email ?? "—"}</p>
                              {c.phone ? (
                                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <Phone className="size-3 shrink-0" />
                                  {c.phone}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex shrink-0 flex-wrap gap-2">
                              <Button size="sm" variant="outline" onClick={() => setViewContactId(c.id)}>
                                View
                              </Button>
                              <Button size="sm" variant="secondary" onClick={() => setEditContactId(c.id)}>
                                Edit
                              </Button>
                              {isStaff && isDirRow ? (
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => {
                                    setLinkContactId(c.id);
                                    setLinkToEntityId("");
                                  }}
                                >
                                  Link
                                </Button>
                              ) : null}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  </details>
                ))
              )}
              </div>
            </div>
          ) : null}
          {contactViewMode === "TABLE" ? (
            <div className="portal-table-wrap">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/30 px-3 py-2.5 dark:border-white/10 dark:bg-slate-900/80">
                <p className="text-xs text-muted-foreground">
                  {selectedContactIds.length} selected
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex gap-1 rounded-lg border border-border/40 bg-muted/20 p-1 dark:border-white/10">
                    {(["Director", "Shareholder", "Employee", "Accountant", "Other"] as const).map((r) => (
                      <Button
                        key={r}
                        size="sm"
                        variant={bulkRole === r ? "secondary" : "ghost"}
                        className="h-7 px-2 text-[10px] font-bold"
                        onClick={() => setBulkRole(r)}
                      >
                        {r}
                      </Button>
                    ))}
                  </div>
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
                  <Link
                    href={selectedContactIds.length ? bulkCommunicationHref : "#"}
                    className={cn(
                      buttonVariants({ size: "sm", variant: "outline" }),
                      "gap-1",
                      selectedContactIds.length === 0 && "pointer-events-none opacity-50",
                    )}
                    aria-disabled={selectedContactIds.length === 0}
                    onClick={(e) => {
                      if (selectedContactIds.length === 0) e.preventDefault();
                    }}
                  >
                    <Mail className="size-3.5" />
                    Email selected
                  </Link>
                </div>
              </div>
              <table className="portal-data-table min-w-[720px]">
                <thead>
                  <tr>
                    <th className="w-10">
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
                        aria-label="Select all on this page"
                      />
                    </th>
                    <th>Name</th>
                    <th>Email</th>
                    {tc.phone ? <th>Phone</th> : null}
                    <th>Role</th>
                    {tc.primary ? <th>Primary</th> : null}
                    {tc.portal ? <th>Portal</th> : null}
                    {tc.entity ? <th>Entity</th> : null}
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleContacts.length === 0 ? (
                    <tr>
                      <td className="py-10 text-center text-muted-foreground" colSpan={contactsTableColSpan}>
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
                            aria-label="Select contact"
                          />
                        </td>
                        <td className="font-medium text-foreground">
                          {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                        </td>
                        <td className="max-w-[200px] truncate text-muted-foreground">{c.email ?? "—"}</td>
                        {tc.phone ? <td className="text-muted-foreground">{c.phone ?? "—"}</td> : null}
                        <td>
                          <span className="crm-pill">{c.role ?? "—"}</span>
                        </td>
                        {tc.primary ? (
                          <td className="text-xs">
                            {(c as { isPrimaryContact?: boolean }).isPrimaryContact ? (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-800 dark:text-emerald-300">
                                Yes
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        ) : null}
                        {tc.portal ? (
                          <td className="text-xs">
                            {(c as { hasPortalAccess?: boolean }).hasPortalAccess ? (
                              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-violet-800 dark:text-violet-300">
                                On
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Off</span>
                            )}
                          </td>
                        ) : null}
                        {tc.entity ? (
                          <td>
                            {(c as { contactSource?: string }).contactSource === "directory" ? (
                              <span className="crm-pill border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200">
                                Directory
                              </span>
                            ) : (
                              <span className="inline-flex max-w-[180px] truncate rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-300">
                                {c.entityName}
                              </span>
                            )}
                          </td>
                        ) : null}
                        <td className="text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => setViewContactId(c.id)}>
                              View
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => setEditContactId(c.id)}>
                              Edit
                            </Button>
                            {isStaff &&
                            (c as { contactSource?: string }).contactSource === "directory" ? (
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => {
                                  setLinkContactId(c.id);
                                  setLinkToEntityId("");
                                }}
                              >
                                Link
                              </Button>
                            ) : null}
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

      {section === "settings" && isStaff ? (
        <div className="crm-surface p-4 sm:p-6">
          <CrmSettingsPanel />
        </div>
      ) : null}
        </motion.div>
      </AnimatePresence>

      <CrmModalShell
        open={Boolean(viewContactId)}
        onClose={() => setViewContactId(null)}
        title="Contact profile"
        subtitle="Same email can appear on multiple entities — relationship viewer"
        maxWidth="max-w-2xl"
      >
        {contactProfileQuery.isLoading ? (
          <p className="p-3 text-sm text-muted-foreground">Loading profile…</p>
        ) : contactProfileQuery.isError ? (
          <p className="p-3 text-sm text-red-600">Could not load contact profile.</p>
        ) : contactProfileQuery.data?.memberships?.length ? (
          <div className="crm-soft-surface max-h-[min(70vh,520px)] space-y-4 overflow-y-auto p-3 text-sm">
            {(() => {
              const anchor = contactProfileQuery.data?.memberships?.find((m) => m.isAnchor) ?? null;
              const name =
                `${viewContact?.firstName ?? anchor?.firstName ?? ""} ${viewContact?.lastName ?? anchor?.lastName ?? ""}`.trim() ||
                anchor?.email ||
                "—";
              const email = viewContact?.email ?? anchor?.email ?? "—";
              const portal = (viewContact as { hasPortalAccess?: boolean } | null)?.hasPortalAccess ?? anchor?.hasPortalAccess;
              const role = viewContact?.role ?? anchor?.role ?? "—";
              return (
            <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
              <p className="font-medium text-foreground">
                {name}
              </p>
              <p className="text-muted-foreground">{email}</p>
              <p className="mt-1 text-xs text-muted-foreground">Role: {role}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Portal:{" "}
                {portal ? (
                  <span className="text-emerald-700 dark:text-emerald-400">On</span>
                ) : (
                  <span>Off</span>
                )}
              </p>
            </div>
              );
            })()}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Clients</p>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Entity &amp; directory links
              </p>
              <ul className="space-y-2">
                {contactProfileQuery.data.memberships.map((m) => (
                  <li
                    key={m.id}
                    className={`rounded-lg border px-3 py-2 dark:border-white/10 ${
                      m.isAnchor ? "border-indigo-400/50 bg-indigo-500/[0.06]" : "border-border/60 bg-background/80"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-foreground">
                          {!m.entityId ? (
                            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-900 dark:text-amber-200">
                              Firm directory
                            </span>
                          ) : (
                            m.entity?.entityName ?? "Entity"
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {m.role ?? "Role —"} · {m.isPrimaryContact ? "Primary" : "Contact"}
                          {m.isAnchor ? " · viewing" : ""}
                        </p>
                      </div>
                      {m.entity?.id ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="shrink-0 text-xs"
                          onClick={() => {
                            setViewContactId(null);
                            openEntityDetail(m.entity!.id);
                          }}
                        >
                          Open detail
                        </Button>
                      ) : isStaff ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          className="shrink-0 text-xs"
                          onClick={() => {
                            setLinkContactId(m.id);
                            setLinkToEntityId("");
                            setViewContactId(null);
                          }}
                        >
                          Link to entity
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border/50 pt-3">
              <Link
                href={`/communicationcenter${(viewContact?.email ?? contactProfileQuery.data?.memberships?.find((m) => m.isAnchor)?.email) ? `?compose=${encodeURIComponent(viewContact?.email ?? contactProfileQuery.data?.memberships?.find((m) => m.isAnchor)!.email)}` : ""}`}
                className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                Communication centre
              </Link>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8"
                onClick={() => {
                  if (!viewContactId) return;
                  setEditContactId(viewContactId);
                  setViewContactId(null);
                }}
              >
                Edit contact
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Contact not found.</p>
        )}
      </CrmModalShell>
      <CrmModalShell
        open={Boolean(linkContactId)}
        onClose={() => {
          setLinkContactId(null);
          setLinkToEntityId("");
        }}
        title="Link contact to entity"
        subtitle="Assign this CRM contact row to a client entity. Individual entities allow only one linked contact."
        maxWidth="max-w-md"
      >
        <div className="space-y-4 p-1">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Entity</label>
            <SelectField
              className="dark:border-white/10 dark:bg-slate-950 dark:text-slate-100"
              value={linkToEntityId}
              onChange={(e) => setLinkToEntityId(e.target.value)}
            >
              <option value="">Select entity…</option>
              {entityClientGroups.map((group) => (
                <optgroup key={group.key} label={group.name}>
                  {group.entities.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.entityType === "INDIVIDUAL" ? "👤" : e.entityType === "TRUST" ? "🛡️" : "🏢"}{" "}
                      {e.entityName}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border/50 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setLinkContactId(null);
                setLinkToEntityId("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!linkToEntityId.trim() || updateEntityContact.isPending}
              onClick={async () => {
                if (!linkContactId || !linkToEntityId.trim()) return;
                try {
                  await updateEntityContact.mutateAsync({
                    contactId: linkContactId,
                    payload: { entityId: linkToEntityId.trim() },
                  });
                  setToast({ type: "success", text: "Contact linked to entity." });
                  setTimeout(() => setToast(null), 2200);
                  setLinkContactId(null);
                  setLinkToEntityId("");
                  void refetchEntities();
                } catch (e) {
                  setToast({ type: "error", text: apiErrorMessage(e) || "Could not link contact." });
                  setTimeout(() => setToast(null), 4500);
                }
              }}
            >
              {updateEntityContact.isPending ? "Linking…" : "Link"}
            </Button>
          </div>
        </div>
      </CrmModalShell>
      <ContactEditModal
        open={Boolean(editContactId)}
        onClose={() => setEditContactId(null)}
        contactId={editContactId}
      />
      {showImport && (
        <CsvImportModal
          open={!!showImport}
          resourceType={showImport}
          onClose={() => setShowImport(null)}
          onSuccess={() => { setShowImport(null); void refetchEntities(); }}
        />
      )}
      <CrmModalShell
        open={openAddContact}
        onClose={closeAddContact}
        title="Add contact"
        subtitle="Link to a client entity, or save as a firm directory card with no entity."
        maxWidth="max-w-2xl"
      >
        <div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-border/60 bg-muted/25 p-2 dark:border-white/10">
          <Button
            type="button"
            size="sm"
            variant={addContactScope === "entity" ? "default" : "outline"}
            className="flex-1"
            onClick={() => setAddContactScope("entity")}
          >
            Under entity
          </Button>
          <Button
            type="button"
            size="sm"
            variant={addContactScope === "directory" ? "default" : "outline"}
            className="flex-1"
            onClick={() => setAddContactScope("directory")}
          >
            Directory only
          </Button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {addContactScope === "entity" ? (
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Entity *</label>
            <SelectField className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={contactEntityId} onChange={(e) => setContactEntityId(e.target.value)}>
              <option value="">Select entity…</option>
              {entityClientGroups.map((group) => (
                <optgroup key={group.key} label={group.name}>
                  {group.entities.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.entityType === "INDIVIDUAL" ? "👤" : e.entityType === "TRUST" ? "🛡️" : "🏢"} {e.entityName}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
          </div>
          ) : (
          <div className="md:col-span-2 rounded-lg border border-dashed border-amber-500/30 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            Saved to your firm directory — not tied to a CRM entity. Link to a client from the CRM Contacts tab
            (Link to entity) or Entity Manager → Edit.
          </div>
          )}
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
            <Button variant="outline" onClick={closeAddContact}>Cancel</Button>
            <Button
              onClick={async () => {
                if (!contactFirstName.trim()) {
                  setToast({ type: "error", text: "First name is required." });
                  setTimeout(() => setToast(null), 1800);
                  return;
                }
                if (addContactScope === "entity" && !contactEntityId) {
                  setToast({ type: "error", text: "Select an entity, or choose Directory only." });
                  setTimeout(() => setToast(null), 2200);
                  return;
                }
                try {
                  if (addContactScope === "directory") {
                    await createStandaloneContact.mutateAsync({
                      firstName: contactFirstName.trim(),
                      lastName: contactLastName.trim() || undefined,
                      email: contactEmail.trim() || undefined,
                      phone: contactPhone.trim() || undefined,
                      role: contactRole,
                    });
                  } else {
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
                  }
                  setToast({ type: "success", text: "Contact added." });
                  setTimeout(() => setToast(null), 1800);
                  closeAddContact();
                  void refetchEntities();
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
      </div>
    </div>
  );
}
