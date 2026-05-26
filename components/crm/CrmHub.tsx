"use client";

// Entity creation is handled inside <EntityManager /> (single source of truth).
import { ClientRecordWizard } from "./ClientRecordWizard";
import { ClientRecordManager } from "./ClientRecordManager";
import { AddEntityWizard } from "./AddEntityWizard";
import { CrmOverviewDashboard } from "./CrmOverviewDashboard";
import { CrmSettingsPanel } from "./CrmSettingsPanel";
import { EntityManager } from "./EntityManager";
import { CrmLeadSection } from "./CrmLeadSection";
import { EntityDetailWorkspace } from "./EntityDetailWorkspace";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmFieldHistoryView } from "@/components/crm/CrmFieldHistoryView";
import { EditedByClientBadge } from "@/components/crm/EditedByClientBadge";
import { ContactEditModal } from "@/components/crm/modals/ContactEditModal";
import { AddContactModal } from "@/components/crm/modals/AddContactModal";
import { ServiceCatalogueSection } from "./ServiceCatalogueSection";
import { ProposalList } from "./proposals/ProposalList";
import { ProposalBuilder } from "./proposals/ProposalBuilder";
import type { Proposal } from "@/hooks/use-proposals";
import Link from "next/link";
import { useCrmContactProfile, useCrmDirectoryContacts, useCrmEntities } from "@/hooks/crm/use-crm";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { usePlanUpgradeModal } from "@/hooks/use-plan-upgrade-modal";
import { apiErrorMessage } from "@/lib/api-client";
import { useCrmStore } from "@/lib/crm/store";
import {
  CRM_HUB_DEFAULT_PREFS,
  loadHubPrefs,
  persistHubPrefs,
  type CrmHubPrefs,
} from "@/lib/crm/hub-preferences";
import { getClientRecord, listClientRecords } from "@/lib/crm/api";
import { CrmSearchBar } from "@/components/crm/CrmSearchBar";
import type { CrmEntityV2 } from "@/lib/crm/types";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { CrmSearchableSelect, type CrmSearchableOption } from "@/components/crm/CrmSearchableSelect";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { TagPill } from "@/components/tags/TagPill";
import { useTags } from "@/hooks/use-tags";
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
  KeyRound,
  Mail,
  Pencil,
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
  LinkIcon,
  UserRoundPlus,
  Users,
  Zap,
  Table2,
  LayoutGrid,
  KanbanSquare,
} from "lucide-react";
import { CsvImportModal } from "@/components/import/CsvImportModal";
import { CrmSectionHero } from "@/components/crm/CrmSectionHero";
import { CrmStatGrid } from "@/components/crm/CrmStatGrid";

type HubStat = { label: string; value: string; icon: LucideIcon; iconClass: string };

const CONTACT_KANBAN_ROLES = ["Director", "Shareholder", "Employee", "Accountant", "Other"] as const;
type ContactKanbanCol = (typeof CONTACT_KANBAN_ROLES)[number] | "__OTHER__";

function contactRoleKanbanColumn(c: { role?: string | null }): ContactKanbanCol {
  const r = (c.role ?? "").trim();
  if ((CONTACT_KANBAN_ROLES as readonly string[]).includes(r)) return r as ContactKanbanCol;
  return "__OTHER__";
}

const INSIGHTS_LEGACY_VISIBLE_KEY = "crm_v2_insights_visible";

export type CrmHubSection =
  | "overview"
  | "clients"
  | "entities"
  | "contacts"
  | "leads"
  | "services"
  | "proposals"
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
  const { handlePlanLimitError, PlanUpgradeModal: planUpgradeModal } = usePlanUpgradeModal();
  /** Firm CRM tools (Services tab, imports, etc.): workspace USER or ADMIN — not CLIENT portal. */
  const isStaff = role === "USER" || role === "ADMIN";
  const [openAddClientRecordModal, setOpenAddClientRecordModal] = useState(false);
  const [showImport, setShowImport] = useState<'crm_entities' | 'crm_contacts' | 'crm_leads' | null>(null);
  const [contactSearch, setContactSearch] = useState("");
  const { data: contactTags = [] } = useTags("CRM_CONTACT");
  const [selectedFilterTagIds, setSelectedFilterTagIds] = useState<string[]>([]);
  /** All | linked to entities | directory-only (staff) */
  const [contactScope, setContactScope] = useState<"ALL" | "ON_ENTITIES" | "DIRECTORY">("ALL");
  /** When scope is ON_ENTITIES, optional filter by entity name (empty = all linked). */
  const [contactEntityPick, setContactEntityPick] = useState("");
  const [contactSort, setContactSort] = useState<"NAME_ASC" | "NAME_DESC" | "ENTITY_ASC">("NAME_ASC");
  const [bulkRole, setBulkRole] = useState("Director");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [tablePage, setTablePage] = useState(1);
  const [pendingBulkAction, setPendingBulkAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    run: () => Promise<void>;
  } | null>(null);
  const [editContactId, setEditContactId] = useState<string | null>(null);
  /** Entity to invalidate after save when editing from the global contacts table (not entity workspace). */
  const [editContactEntityContextId, setEditContactEntityContextId] = useState<string | null>(null);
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
  /** Avoid persisting default prefs to localStorage before the first load runs (different-origin prod vs local). */
  const [hubPrefsHydrated, setHubPrefsHydrated] = useState(false);
  const contactViewMode: "table" | "cards" | "kanban" =
    hubPrefs.contactViewMode === "cards" || hubPrefs.contactViewMode === "kanban"
      ? hubPrefs.contactViewMode
      : "table";
  const setContactViewMode = (mode: "table" | "cards" | "kanban") => {
    setHubPrefs((p) => ({ ...p, contactViewMode: mode }));
  };
  const [activeProposal, setActiveProposal] = useState<Proposal | null>(null);
  const selectedEntityId = useCrmStore((s) => s.selectedEntityId);
  const setSelectedEntityId = useCrmStore((s) => s.setSelectedEntityId);
  const router = useRouter();
  const pathname = usePathname();
  // viewingEntityId is used for the full-screen detail view
  const [viewingEntityId, setViewingEntityId] = useState<string | null>(null);
  const [viewingClientRecordId, setViewingClientRecordId] = useState<string | null>(null);
  const [editingClientRecordId, setEditingClientRecordId] = useState<string | null>(null);
  const [addEntityForClientRecordId, setAddEntityForClientRecordId] = useState<string | null>(null);
  const [lastCreatedEntityJustCreated, setLastCreatedEntityJustCreated] = useState(false);
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const entityIdFromUrl = searchParams.get("entity");
  const clientFilterForEntitiesTab = searchParams.get("client")?.trim() ?? null;
  const { createEntityContact, createStandaloneContact, updateEntityContact } = useCrmMutations();
  const { data: entitiesData, refetch: refetchEntities, isFetching: isFetchingEntities } = useCrmEntities();
  const { data: directoryContactRows = [], refetch: refetchContacts, isFetching: isFetchingContacts } = useCrmDirectoryContacts(isStaff);
  const { data: leadsData, refetch: refetchLeads, isFetching: isFetchingLeads } = useCrmLeadsQuery();
  const leads = leadsData ?? [];
  const { data: clientRecordsData, refetch: refetchClientRecords, isFetching: isFetchingClientRecords } = useQuery({
    queryKey: ["crm", "client-records"],
    queryFn: listClientRecords,
  });
  /** Same shape as API + EntityManager / ClientRecordManager — never cache `.rows` alone or peer components see empty lists */
  const clientRecords = clientRecordsData?.rows ?? [];
  const contactProfileQuery = useCrmContactProfile(viewContactId ?? undefined);
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData?.rows]);

  /** Which entity this contact belongs to — used as ContactEditModal cache scope when not inside entity workspace. */
  function resolveEntityIdForContact(contactId: string): string | null {
    for (const e of entities) {
      const cs = (e as { contacts?: Array<{ id: string }> }).contacts;
      if (cs?.some((c) => c.id === contactId)) return e.id;
    }
    return null;
  }

  const activeClientRecordId = viewingClientRecordId ?? editingClientRecordId;
  const { data: activeClientRecordPayload } = useQuery({
    queryKey: ["crm", "client-record", activeClientRecordId],
    queryFn: () => getClientRecord(activeClientRecordId!),
    enabled: Boolean(activeClientRecordId),
  });

  const entityNameOptions = useMemo(() => {
    const names = new Set<string>();
    for (const e of entities) {
      if (e.entityName?.trim()) names.add(e.entityName.trim());
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [entities]);

  const contactEntityNameFilterOptions = useMemo((): CrmSearchableOption[] => {
    return [
      { value: "", label: "All linked entities" },
      ...entityNameOptions.map((n) => ({ value: n, label: n, searchText: n })),
    ];
  }, [entityNameOptions]);

  useEffect(() => {
    if (!viewingClientRecordId) return;
    const rec = activeClientRecordPayload?.record;
    if (!rec) return;

    const linked = new Set<string>();
    const pid = rec.primaryEntityId?.trim();
    if (pid) linked.add(pid);
    for (const l of rec.entityLinks ?? []) {
      if (l.entity?.id) linked.add(l.entity.id);
    }

    if (linked.size === 0) {
      setSelectedEntityId(null);
      return;
    }

    if (selectedEntityId && linked.has(selectedEntityId)) {
      return;
    }

    if (pid) setSelectedEntityId(pid);
    else setSelectedEntityId([...linked][0] ?? null);
  }, [viewingClientRecordId, activeClientRecordPayload?.record, selectedEntityId, setSelectedEntityId]);

  const openEntityDetail = (id: string) => {
    setViewingClientRecordId(null);
    setSelectedEntityId(id);
    setViewingEntityId(id);
  };

  const openClientWorkspace = (recordId: string) => {
    setViewingEntityId(null);
    setViewingClientRecordId(recordId);
    const next = new URLSearchParams(searchParams.toString());
    next.delete("entity");
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  const closeClientWorkspace = () => {
    setViewingClientRecordId(null);
    setSelectedEntityId(null);
    setLastCreatedEntityJustCreated(false);
  };

  const closeEntityDetail = () => {
    setViewingClientRecordId(null);
    setViewingEntityId(null);
    setSelectedEntityId(null);
    setLastCreatedEntityJustCreated(false);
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
    type EntityWithContacts = (typeof entities)[number] & {
      contacts?: Array<{ id?: string; firstName?: string | null; lastName?: string | null; isPrimaryContact?: boolean }>;
    };
    const map = new Map<string, { key: string; name: string; entities: typeof entities }>();
    for (const e of entities) {
      const contacts = (e as EntityWithContacts).contacts ?? [];
      const primary = contacts.find((c) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = (primary?.id as string) ?? "__none__";
      const name = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim()
        : "No primary contact";
      if (!map.has(key)) map.set(key, { key, name, entities: [] });
      map.get(key)!.entities.push(e);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [entities]);

  const entityGroupedSearchOptions = useMemo((): CrmSearchableOption[] => {
    const rows: CrmSearchableOption[] = [{ value: "", label: "Select entity…" }];
    for (const group of entityClientGroups) {
      for (const e of group.entities) {
        const icon =
          e.entityType === "INDIVIDUAL" ? "👤" : e.entityType === "TRUST" ? "🛡️" : "🏢";
        rows.push({
          value: e.id,
          label: `${icon} ${e.entityName}`,
          group: group.name,
          searchText: [e.entityName, group.name].filter(Boolean).join(" "),
        });
      }
    }
    return rows;
  }, [entityClientGroups]);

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
    } finally {
      setHubPrefsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hubPrefsHydrated) return;
    persistHubPrefs(hubPrefs);
  }, [hubPrefs, hubPrefsHydrated]);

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
        // Clients + Leads are tenant-staff concepts (CRM client records,
        // sales pipeline). CLIENT_PORTAL users never see these — they only
        // get to inspect the entity(s) they're linked to.
        ...(isStaff ? [{ section: "clients" as const, href: "/crm/clients", label: "Clients", icon: Briefcase }] : []),
        { section: "entities" as const, href: "/crm/entities", label: "Entities", icon: Building2 },
        { section: "contacts" as const, href: "/crm/contacts", label: "Contacts", icon: Users },
        ...(isStaff ? [{ section: "leads" as const, href: "/crm/leads", label: "Leads", icon: Funnel }] : []),
        ...(isStaff ? [{ section: "services" as const, href: "/crm/services", label: "Services", icon: Puzzle }] : []),
        ...(isStaff ? [{ section: "proposals" as const, href: "/crm/proposals", label: "Proposals", icon: FileText }] : []),
        ...(isStaff ? [{ section: "settings" as const, href: "/crm/settings", label: "CRM Settings", icon: Settings2 }] : []),
      ] as const,
    [isStaff],
  );

  /** Short hints — V2-style clarity without merging “client” and “entity” in one label. */
  const navTooltip = useMemo(
    (): Partial<Record<CrmHubSection, string>> => ({
      overview: "CRM home and shortcuts",
      clients: "Client records: relationship hub — link legal entities and contacts under each client",
      entities: "Legal entities: companies, trusts — ABN, registration, worksheets live here",
      contacts: "People: directors, owners, portal users — tied to clients and entities",
      leads: "Pipeline before conversion; won leads become client records",
      services: "Integrations and service catalogue",
      proposals: "Create and manage client proposals with AI generation",
      settings: "Fields, filters, and CRM preferences",
    }),
    [],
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
    if (contactScope === "DIRECTORY") {
      rows = rows.filter((c) => (c as { contactSource?: string }).contactSource === "directory");
    } else if (contactScope === "ON_ENTITIES") {
      rows = rows.filter(
        (c) =>
          (c as { contactSource?: string }).contactSource !== "directory" &&
          Boolean(c.entityName?.trim()),
      );
      if (contactEntityPick.trim()) {
        rows = rows.filter((c) => c.entityName === contactEntityPick);
      }
    }
    rows = rows.filter((c) => {
      const dirTag = (c as { contactSource?: string }).contactSource === "directory" ? "directory" : "";
      const hay = `${c.firstName ?? ""} ${c.lastName ?? ""} ${c.email ?? ""} ${c.entityName ?? ""} ${dirTag}`.toLowerCase();
      return hay.includes(q || "");
    });
    if (selectedFilterTagIds.length > 0) {
      rows = rows.filter((c) => {
        const recordTagIds = ((c as any).tags ?? []).map((t: any) => t.tagId || t.tag?.id).filter(Boolean);
        return selectedFilterTagIds.every((id) => recordTagIds.includes(id));
      });
    }
    const sorted = [...rows].sort((a, b) => {
      const nameA = `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim();
      const nameB = `${b.firstName ?? ""} ${b.lastName ?? ""}`.trim();
      if (contactSort === "NAME_DESC") return nameB.localeCompare(nameA);
      if (contactSort === "ENTITY_ASC") return (a.entityName ?? "").localeCompare(b.entityName ?? "");
      return nameA.localeCompare(nameB);
    });
    return sorted;
  }, [contacts, contactSearch, contactScope, contactEntityPick, contactSort, selectedFilterTagIds]);

  const contactKanbanColumns = useMemo(() => {
    const full = [
      ...CONTACT_KANBAN_ROLES.map((key) => ({ key, label: key })),
      { key: "__OTHER__" as const, label: "Other role" },
    ];
    const used = new Set(visibleContacts.map((c) => contactRoleKanbanColumn(c)));
    const visible = full.filter((c) => used.has(c.key));
    return visible.length > 0 ? visible : full;
  }, [visibleContacts]);

  const PAGE_SIZE = 12;
  const pagedVisibleContacts = useMemo(() => {
    const start = (tablePage - 1) * PAGE_SIZE;
    return visibleContacts.slice(start, start + PAGE_SIZE);
  }, [visibleContacts, tablePage]);
  const totalTablePages = Math.max(1, Math.ceil(visibleContacts.length / PAGE_SIZE));
  useEffect(() => {
    if (tablePage > totalTablePages) setTablePage(totalTablePages);
  }, [tablePage, totalTablePages]);
  useEffect(() => {
    setTablePage(1);
  }, [contactViewMode]);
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

  const contactStatItems = useMemo(() => {
    const vis = visibleContacts;
    const portalOn = vis.filter((c) =>
      Boolean((c as { hasPortalAccess?: boolean }).hasPortalAccess),
    ).length;
    const directors = vis.filter((c) =>
      String(c.role ?? "")
        .toLowerCase()
        .includes("director"),
    ).length;
    return [
      { label: "In this view", value: vis.length, icon: Users, tint: "indigo" as const },
      { label: "Portal access", value: portalOn, icon: KeyRound, tint: "emerald" as const },
      { label: "Directors (view)", value: directors, icon: Briefcase, tint: "violet" as const },

    ];
  }, [visibleContacts, selectedContactIds.length]);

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
              title={navTooltip[navSection]}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${navLinkActive(href, navSection)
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
              {/* <Button size="sm" variant="outline" className="h-7 gap-1 text-xs border-indigo-200 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20" onClick={() => setOpenAddClientRecordModal(true)}>
                <UserRoundPlus className="size-3" />
                <span className="hidden sm:inline">Add Client</span>
              </Button> */}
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
              {/* <Button size="sm" className="h-7 gap-1 bg-indigo-600 text-xs hover:bg-indigo-700" onClick={() => { setOpenAddContact(true); setContactEntityId(entities[0]?.id ?? ""); }}>
                <Plus className="size-3" />
                <span className="hidden sm:inline">Add Contact</span>
              </Button> */}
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
                    <Sparkles className="size-3.5 shrink-0 opacity-70" />
                    Overview &amp; metrics
                  </p>
                  <label className="mb-2 flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/50 bg-muted/15 px-2.5 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.03] hover:bg-muted/30 dark:hover:bg-white/[0.05]">
                    <input
                      type="checkbox"
                      className="mt-0.5 rounded border-border"
                      checked={hubPrefs.showCrmCharts}
                      onChange={(e) =>
                        setHubPrefs((p) => ({ ...p, showCrmCharts: e.target.checked }))
                      }
                    />
                    <span className="leading-snug">
                      <span className="font-medium text-foreground">Overview dashboard</span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        Charts and widgets on CRM Home (<span className="font-medium">/crm</span>). Stored in this browser only — production and localhost keep separate settings.
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/50 bg-muted/15 px-2.5 py-2.5 dark:border-white/[0.06] dark:bg-white/[0.03] hover:bg-muted/30 dark:hover:bg-white/[0.05]">
                    <input
                      type="checkbox"
                      className="mt-0.5 rounded border-border"
                      checked={hubPrefs.showMetricsStrip}
                      onChange={(e) =>
                        setHubPrefs((p) => ({ ...p, showMetricsStrip: e.target.checked }))
                      }
                    />
                    <span className="leading-snug">
                      <span className="font-medium text-foreground">Quick metrics strip</span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        Count cards on Clients, Entities, Contacts, Leads (not on Overview).
                      </span>
                    </span>
                  </label>
                </div>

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
                    const DEFAULT_STATUSES = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"];
                    const DEFAULT_LABELS: Record<string, string> = {
                      NEW: "New",
                      CONTACTED: "Contacted",
                      QUALIFIED: "Qualified",
                      PROPOSAL: "Proposal",
                      NEGOTIATION: "Negotiation",
                      CLOSED_WON: "Closed — Won",
                      CLOSED_LOST: "Closed — Lost",
                    };
                    const currentOrder: string[] = hubPrefs.kanbanColumnOrder ?? DEFAULT_STATUSES;
                    const currentLabels: Record<string, string> = hubPrefs.kanbanColumnLabels ?? {};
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
                                <svg className="size-3" viewBox="0 0 12 12" fill="currentColor"><path d="M6 2l4 5H2z" /></svg>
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
                                <svg className="size-3" viewBox="0 0 12 12" fill="currentColor"><path d="M6 10L2 5h8z" /></svg>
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
          {(section === "clients" ||
            section === "entities" ||
            section === "contacts" ||
            section === "leads") && (
              <CrmSectionHero
                activeSection={section}
                isFetching={
                  (section === "clients" && isFetchingClientRecords) ||
                  (section === "entities" && isFetchingEntities) ||
                  (section === "contacts" && isFetchingContacts) ||
                  (section === "leads" && isFetchingLeads)
                }
                refetch={() => {
                  if (section === "clients") void refetchClientRecords();
                  if (section === "entities") void refetchEntities();
                  if (section === "contacts") void refetchContacts();
                  if (section === "leads") void refetchLeads();
                }}
              />
            )}
          {hubPrefs.showMetricsStrip &&
            stats.length > 0 &&
            section !== "overview" &&
            section !== "settings" &&
            section !== "clients" &&
            section !== "entities" &&
            section !== "contacts" &&
            section !== "services" ? (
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
                  {hubPrefs.showCrmCharts ? (
                    <CrmOverviewDashboard
                      entities={entities as CrmEntityV2[]}
                      leads={leads}
                      clientRecords={clientRecords}
                      contacts={contacts}
                    />
                  ) : null}
                  {/* <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
          </div> */}
                </div>
              ) : null}

              {viewingClientRecordId && (
                <div className="absolute inset-0 z-[50] flex flex-col bg-background/95 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-200">
                  <div className="sticky top-0 z-10 flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/40 bg-background/90 px-4 py-2 backdrop-blur-md sm:h-16 sm:px-6">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-10 gap-2 rounded-xl border border-border/60 bg-card shadow-sm hover:bg-muted"
                      onClick={closeClientWorkspace}
                    >
                      <ChevronRight className="size-4 rotate-180" />
                      <span className="font-bold">Back</span>
                    </Button>
                    <div className="min-w-0 flex-1 px-2 text-center sm:text-left">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {activeClientRecordPayload?.record?.clientName ?? "Client"}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        Client workspace · primary entity detail, timeline & contacts
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="shrink-0 gap-1.5"
                      type="button"
                      onClick={() => setEditingClientRecordId(viewingClientRecordId)}
                    >
                      <Pencil className="size-3.5" />
                      Edit client
                    </Button>
                    {isStaff ? (
                      <Button
                        size="sm"
                        className="shrink-0 gap-1.5 bg-indigo-600 hover:bg-indigo-700"
                        type="button"
                        onClick={() => setAddEntityForClientRecordId(viewingClientRecordId)}
                      >
                        <Plus className="size-3.5" />
                        Add entity
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex-1 overflow-hidden bg-background">
                    {activeClientRecordPayload?.record?.primaryEntityId?.trim() ? (
                      <EntityDetailWorkspace
                        scopedClientRecordId={viewingClientRecordId ?? null}
                        justCreated={lastCreatedEntityJustCreated}
                        onEditContact={(id) => {
                          setEditContactEntityContextId(selectedEntityId);
                          setEditContactId(id);
                        }}
                        onRequestAddContact={() => {
                          if (selectedEntityId) {
                            setContactEntityId(selectedEntityId);
                            setOpenAddContact(true);
                          }
                        }}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
                        <p className="max-w-md text-sm text-muted-foreground">
                          No primary entity is linked yet. Edit this client and assign a primary entity to load the full workspace (tasks, notes, meetings, portal access).
                        </p>
                        <Button type="button" onClick={() => setEditingClientRecordId(viewingClientRecordId)}>
                          Edit client record
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {!viewingClientRecordId && viewingEntityId && (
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
                    <EntityDetailWorkspace
                      justCreated={lastCreatedEntityJustCreated}
                      onEditContact={(id) => {
                        setEditContactEntityContextId(selectedEntityId);
                        setEditContactId(id);
                      }}
                      onRequestAddContact={() => {
                        if (selectedEntityId) {
                          setContactEntityId(selectedEntityId);
                          setOpenAddContact(true);
                        }
                      }}
                    />
                  </div>
                </div>
              )}

              {!viewingEntityId && !viewingClientRecordId && section === "clients" ? (
                <div className="space-y-4">
                  <ClientRecordManager
                    onOpenEntityDetail={openEntityDetail}
                    onOpenClientWorkspace={openClientWorkspace}
                    onEditClientRecord={(id) => setEditingClientRecordId(id)}
                    onAddClientRecord={() => setOpenAddClientRecordModal(true)}
                  />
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

              {!viewingEntityId && !viewingClientRecordId && section === "entities" ? (
                <EntityManager
                  allowAddEntity={isStaff}
                  onViewEntity={(id) => openEntityDetail(id)}
                  linkedClientRecordId={clientFilterForEntitiesTab}
                  onClearLinkedClientFilter={() => {
                    const next = new URLSearchParams(searchParams.toString());
                    next.delete("client");
                    const q = next.toString();
                    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
                  }}
                />
              ) : null}


              {section === "services" && isStaff ? (
                <div className="mx-auto max-w-[1600px] animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <ServiceCatalogueSection />
                </div>
              ) : null}

              {showContactsPanel ? (
                <section className="space-y-4">
                  <CrmStatGrid items={contactStatItems} />
                  <div className="space-y-4">

                    {/* <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Contacts
            </p>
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
          </div> */}
                    <div className="crm-contacts-toolbar">
                      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                        <div className="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
                          <CrmSearchBar
                            value={contactSearch}
                            onChange={setContactSearch}
                            placeholder="Search name, email, or entity…"
                            className="max-w-xl"
                            aria-label="Search contacts"
                          />
                          <div className="w-40 shrink-0">
                            <SelectField
                              value={contactScope}
                              onChange={(e) => {
                                const val = e.target.value as any;
                                setContactScope(val);
                                if (val !== "ON_ENTITIES") setContactEntityPick("");
                              }}
                              className="h-11 rounded-xl border-border/60 bg-muted/20 font-medium dark:bg-slate-900/60"
                            >
                              <option value="ALL">All Contacts</option>
                              <option value="ON_ENTITIES">By Entity</option>
                              {isStaff && <option value="DIRECTORY">Directory Only</option>}
                            </SelectField>
                          </div>
                          {contactScope === "ON_ENTITIES" ? (
                            <CrmSearchableSelect
                              options={contactEntityNameFilterOptions}
                              value={contactEntityPick}
                              onValueChange={setContactEntityPick}
                              placeholder="All linked entities"
                              searchPlaceholder="Search by entity name…"
                              triggerClassName="min-h-11 h-11 rounded-xl min-w-[200px] sm:w-64 bg-muted/20 border-border/60 dark:border-white/10 dark:bg-slate-900/60 font-medium"
                            />
                          ) : null}
                          <div className="w-36 shrink-0">
                            <SelectField
                              value={contactSort}
                              onChange={(e) => setContactSort(e.target.value as any)}
                              className="h-11 rounded-xl border-border/60 bg-muted/20 font-medium dark:bg-slate-900/60"
                            >
                              <option value="NAME_ASC">Sort A-Z</option>
                              <option value="NAME_DESC">Sort Z-A</option>
                              <option value="ENTITY_ASC">Sort by Entity</option>
                            </SelectField>
                          </div>
                          <Button variant="outline" className="h-11 rounded-xl border-border/60 bg-muted/20 font-medium hover:bg-muted/40" onClick={exportVisibleContactsCsv}>
                            <Download className="mr-2 size-4" />
                            Export CSV
                          </Button>
                          <div className="flex items-center gap-0.5 rounded-xl border border-border/60 bg-muted/20 p-1.5 dark:border-white/10">
                            <Button
                              type="button"
                              size="sm"
                              variant={contactViewMode === "table" ? "secondary" : "ghost"}
                              className="h-8 w-8 p-0"
                              title="Table"
                              onClick={() => setContactViewMode("table")}
                              aria-label="Table view"
                            >
                              <Table2 className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={contactViewMode === "cards" ? "secondary" : "ghost"}
                              className="h-8 w-8 p-0"
                              title="Cards"
                              onClick={() => setContactViewMode("cards")}
                              aria-label="Card view"
                            >
                              <LayoutGrid className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={contactViewMode === "kanban" ? "secondary" : "ghost"}
                              className="h-8 w-8 p-0"
                              title="Kanban by role"
                              onClick={() => setContactViewMode("kanban")}
                              aria-label="Kanban by role"
                            >
                              <KanbanSquare className="size-4" />
                            </Button>
                          </div>



                          <Button
                            type="button"
                            className="h-11 gap-2 rounded-xl bg-indigo-600 px-6 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700"
                            onClick={() => { setOpenAddContact(true); setContactEntityId(entities[0]?.id ?? ""); }}>
                            <Plus className="size-4" /> Add Contact
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="portal-table-wrap border-t border-border/40 pt-4 dark:border-white/10">
                      {contactTags.length > 0 && (
                        <div className="mb-4 w-full flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card p-3 dark:border-white/5">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Filter by Tags:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {contactTags.map((tag: any) => {
                              const isSelected = selectedFilterTagIds.includes(tag.id);
                              return (
                                <button
                                  key={tag.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedFilterTagIds((prev) =>
                                      isSelected ? prev.filter((id) => id !== tag.id) : [...prev, tag.id]
                                    );
                                    setTablePage(1);
                                  }}
                                  className={cn(
                                    "transition-all duration-200",
                                    isSelected
                                      ? "scale-105 opacity-100 ring-2 ring-indigo-500/20"
                                      : "opacity-50 grayscale hover:opacity-100 hover:grayscale-0 hover:scale-102"
                                  )}
                                >
                                  <TagPill name={tag.name} color={tag.color} className="font-bold text-[10px]" />
                                </button>
                              );
                            })}
                            {selectedFilterTagIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedFilterTagIds([]);
                                  setTablePage(1);
                                }}
                                className="rounded-full bg-muted/65 hover:bg-muted text-muted-foreground px-2.5 py-0.5 text-[10px] font-bold transition hover:text-foreground"
                              >
                                Clear Filters
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {selectedContactIds.length > 0 && (
                        <div className="flex flex-col gap-2 pb-3 ml-3">
                          <p className="text-xs font-medium text-muted-foreground">
                            {selectedContactIds.length} contact(s) selected
                          </p>
                        </div>
                      )}
                      <div key={contactViewMode} className="min-w-0">
                        {contactViewMode === "table" ? (
                          <>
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
                                    <td
                                      className="py-10 text-center text-sm font-medium text-muted-foreground"
                                      colSpan={10}
                                    >
                                      <div className="flex flex-col items-center justify-center gap-1">
                                        <span>No contacts found.</span>
                                      </div>
                                    </td>
                                  </tr>
                                ) : (
                                  pagedVisibleContacts.map((c) => (
                                    <tr
                                      key={c.id}
                                      className="cursor-pointer transition-colors hover:bg-muted/50"
                                      onClick={() => {
                                        setEditContactEntityContextId(resolveEntityIdForContact(c.id));
                                        setEditContactId(c.id);
                                      }}
                                    >
                                      <td>
                                        <input
                                          type="checkbox"
                                          checked={selectedContactIds.includes(c.id)}
                                          onClick={(e) => e.stopPropagation()}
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
                                        <div className="flex flex-col items-start gap-1">
                                          <span>
                                            {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                                          </span>
                                          <EditedByClientBadge
                                            resourceType="contact"
                                            resourceId={c.id}
                                            onlyClientPortal
                                          />
                                        </div>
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
                                        <div className="flex flex-wrap justify-end items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                          {isStaff &&
                                            (c as { contactSource?: string }).contactSource === "directory" ? (
                                            <Button
                                              size="sm"
                                              variant="default"
                                              className="h-8 gap-1 px-3 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700"
                                              onClick={() => {
                                                setLinkContactId(c.id);
                                                setLinkToEntityId("");
                                              }}
                                            >
                                              <LinkIcon className="size-3" />
                                              Link
                                            </Button>
                                          ) : null}
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-8 gap-1 px-3 text-[11px] font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                                            onClick={() => setViewContactId(c.id)}
                                          >
                                            <Eye className="size-3" />
                                            Detail
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="secondary"
                                            className="h-8 gap-1 px-3 text-[11px] font-bold"
                                            onClick={() => {
                                              setEditContactEntityContextId(resolveEntityIdForContact(c.id));
                                              setEditContactId(c.id);
                                            }}
                                          >
                                            <Pencil className="size-3" />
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
                          </>
                        ) : contactViewMode === "cards" ? (
                          visibleContacts.length === 0 ? (
                            <p className="py-12 text-center text-sm text-muted-foreground">No contacts found.</p>
                          ) : (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                              {visibleContacts.map((c) => (
                                <div
                                  key={c.id}
                                  className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition-colors hover:border-indigo-400/35 dark:bg-slate-950/40"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <input
                                      type="checkbox"
                                      checked={selectedContactIds.includes(c.id)}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={(e) => {
                                        setSelectedContactIds((prev) =>
                                          e.target.checked
                                            ? Array.from(new Set([...prev, c.id]))
                                            : prev.filter((id) => id !== c.id),
                                        );
                                      }}
                                      aria-label="Select contact"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    className="mt-2 w-full text-left"
                                    onClick={() => {
                                      setEditContactEntityContextId(resolveEntityIdForContact(c.id));
                                      setEditContactId(c.id);
                                    }}
                                  >
                                    <div className="flex flex-col gap-1.5">
                                      <p className="line-clamp-2 font-semibold text-foreground">
                                        {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                                      </p>
                                      {(c as any).tags && (c as any).tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                          {(c as any).tags.map((t: any) => (
                                            <TagPill key={t.tag.id} name={t.tag.name} color={t.tag.color} className="text-[9px] py-0 px-1.5 font-bold" />
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                    <p className="mt-1 truncate text-sm text-muted-foreground">{c.email ?? "—"}</p>
                                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                      <Badge variant="outline" className="text-[10px] font-semibold">
                                        {c.role ?? "—"}
                                      </Badge>
                                      {(c as { hasPortalAccess?: boolean }).hasPortalAccess ? (
                                        <Badge className="border-violet-300/50 bg-violet-500/15 text-[10px] text-violet-800 dark:text-violet-200">
                                          Portal on
                                        </Badge>
                                      ) : (
                                        <span className="text-[10px] text-muted-foreground">Portal off</span>
                                      )}
                                    </div>
                                    {tc.entity ? (
                                      <div className="mt-2">
                                        {(c as { contactSource?: string }).contactSource === "directory" ? (
                                          <span className="crm-pill border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-900 dark:text-amber-200">
                                            Directory
                                          </span>
                                        ) : (
                                          <span className="line-clamp-2 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                                            {c.entityName ?? "—"}
                                          </span>
                                        )}
                                      </div>
                                    ) : null}
                                    {tc.phone ? (
                                      <p className="mt-1.5 truncate text-xs text-muted-foreground">{c.phone ?? "—"}</p>
                                    ) : null}
                                    <div className="mt-2">
                                      <EditedByClientBadge
                                        resourceType="contact"
                                        resourceId={c.id}
                                        onlyClientPortal
                                      />
                                    </div>
                                  </button>
                                  <div
                                    className="mt-3 flex flex-wrap gap-1.5 border-t border-border/40 pt-3"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setViewContactId(c.id)}>
                                      View
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      className="h-8 text-xs"
                                      onClick={() => {
                                        setEditContactEntityContextId(resolveEntityIdForContact(c.id));
                                        setEditContactId(c.id);
                                      }}
                                    >
                                      Edit
                                    </Button>
                                    {isStaff && (c as { contactSource?: string }).contactSource === "directory" ? (
                                      <Button
                                        size="sm"
                                        className="h-8 text-xs"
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
                              ))}
                            </div>
                          )
                        ) : (
                          <div className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]">
                            {contactKanbanColumns.map((col) => {
                              const items = visibleContacts.filter((c) => contactRoleKanbanColumn(c) === col.key);
                              return (
                                <div
                                  key={col.key}
                                  className="flex w-[min(100vw-2rem,280px)] shrink-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-muted/20 shadow-sm dark:bg-slate-900/50"
                                >
                                  <div className="border-b border-border/50 bg-muted/40 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground dark:bg-slate-900/80">
                                    {col.label}{" "}
                                    <span className="tabular-nums text-foreground">({items.length})</span>
                                  </div>
                                  <div className="flex max-h-[min(60vh,560px)] flex-col gap-2 overflow-y-auto p-2.5">
                                    {items.length === 0 ? (
                                      <p className="py-6 text-center text-xs text-muted-foreground">No contacts</p>
                                    ) : (
                                      items.map((c) => (
                                        <div
                                          key={c.id}
                                          className="rounded-xl border border-border/60 bg-card p-3 shadow-sm dark:bg-slate-950/60"
                                        >
                                          <div className="flex gap-2">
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
                                              className="mt-1 shrink-0"
                                            />
                                            <button
                                              type="button"
                                              className="min-w-0 flex-1 text-left"
                                              onClick={() => {
                                                setEditContactEntityContextId(resolveEntityIdForContact(c.id));
                                                setEditContactId(c.id);
                                              }}
                                            >
                                              <p className="line-clamp-2 text-sm font-semibold text-foreground">
                                                {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                                              </p>
                                              <p className="truncate text-[11px] text-muted-foreground">{c.email ?? "—"}</p>
                                              <div className="mt-1.5 flex flex-wrap gap-1">
                                                {(c as { hasPortalAccess?: boolean }).hasPortalAccess ? (
                                                  <Badge variant="outline" className="px-1 py-0 text-[9px]">
                                                    Portal
                                                  </Badge>
                                                ) : null}
                                                {tc.entity && (c as { contactSource?: string }).contactSource === "directory" ? (
                                                  <span className="text-[9px] font-medium text-amber-700 dark:text-amber-300">Dir</span>
                                                ) : tc.entity && c.entityName ? (
                                                  <span className="line-clamp-1 text-[10px] text-indigo-600 dark:text-indigo-400">
                                                    {c.entityName}
                                                  </span>
                                                ) : null}
                                              </div>
                                            </button>
                                          </div>
                                          <div className="mt-2 flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="h-7 px-2 text-[10px]"
                                              onClick={() => setViewContactId(c.id)}
                                            >
                                              View
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="secondary"
                                              className="h-7 px-2 text-[10px]"
                                              onClick={() => {
                                                setEditContactEntityContextId(resolveEntityIdForContact(c.id));
                                                setEditContactId(c.id);
                                              }}
                                            >
                                              Edit
                                            </Button>
                                            {isStaff && (c as { contactSource?: string }).contactSource === "directory" ? (
                                              <Button
                                                size="sm"
                                                className="h-7 px-2 text-[10px]"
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
                                      ))
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              ) : null}

              {section === "proposals" && isStaff ? (
                <div className="flex h-[calc(100vh-7rem)] flex-col overflow-hidden rounded-xl border border-border/60 bg-background dark:border-white/[0.08]">
                  {activeProposal ? (
                    <ProposalBuilder
                      proposal={activeProposal}
                      onBack={() => setActiveProposal(null)}
                    />
                  ) : (
                    <ProposalList onOpen={(p) => setActiveProposal(p)} />
                  )}
                </div>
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
                        className={`rounded-lg border px-3 py-2 dark:border-white/10 ${m.isAnchor ? "border-indigo-400/50 bg-indigo-500/[0.06]" : "border-border/60 bg-background/80"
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
                {viewContactId ? (
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Edit history
                    </p>
                    <CrmFieldHistoryView
                      resourceType="contact"
                      resourceId={viewContactId}
                    />
                  </div>
                ) : null}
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
                <CrmSearchableSelect
                  options={entityGroupedSearchOptions}
                  value={linkToEntityId}
                  onValueChange={setLinkToEntityId}
                  placeholder="Select entity…"
                  searchPlaceholder="Search entities…"
                  triggerClassName="dark:border-white/10 dark:bg-slate-950"
                />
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
          <CrmModalShell
            open={Boolean(editingClientRecordId)}
            onClose={() => setEditingClientRecordId(null)}
            title="Edit client"
            subtitle="Update identity, relationships, communications, and compliance — same steps as when adding a client."
            maxWidth="max-w-4xl"
            bodyClassName="max-h-[85vh] space-y-3"
          >
            {editingClientRecordId ? (
              <ClientRecordWizard
                key={editingClientRecordId}
                editRecordId={editingClientRecordId}
                onUpdated={() => setEditingClientRecordId(null)}
              />
            ) : null}
          </CrmModalShell>
          <CrmModalShell
            open={Boolean(addEntityForClientRecordId)}
            onClose={() => setAddEntityForClientRecordId(null)}
            title="Add entity to client"
            subtitle="Creates a new legal entity and links it to this client record."
            maxWidth="max-w-5xl"
            bodyClassName="max-h-[85vh] overflow-y-auto"
          >
            {addEntityForClientRecordId ? (
              <AddEntityWizard
                key={addEntityForClientRecordId}
                linkToClientRecordId={addEntityForClientRecordId}
                onCreated={() => {
                  setAddEntityForClientRecordId(null);
                  void queryClient.invalidateQueries({ queryKey: ["crm", "client-records"] });
                  void queryClient.invalidateQueries({ queryKey: ["crm", "client-record", addEntityForClientRecordId] });
                  void refetchEntities();
                }}
              />
            ) : null}
          </CrmModalShell>
          <ContactEditModal
            open={Boolean(editContactId)}
            onClose={() => {
              setEditContactId(null);
              setEditContactEntityContextId(null);
            }}
            contactId={editContactId}
            entityContextId={editContactEntityContextId ?? selectedEntityId}
          />
          {showImport && (
            <CsvImportModal
              open={!!showImport}
              resourceType={showImport}
              onClose={() => setShowImport(null)}
              onSuccess={() => { setShowImport(null); void refetchEntities(); }}
            />
          )}
          <AddContactModal
            open={openAddContact}
            onClose={closeAddContact}
            entityGroupedSearchOptions={entityGroupedSearchOptions}
            defaultEntityId={contactEntityId}
            onSuccess={() => void refetchEntities()}
          />
          {false && <CrmModalShell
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
            <div className="grid gap-4 md:grid-cols-2 p-2 [&_input]:h-11 [&_input]:rounded-xl [&_select]:h-11 [&_select]:rounded-xl">
              {addContactScope === "entity" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">Entity *</label>
                  <CrmSearchableSelect
                    options={entityGroupedSearchOptions}
                    value={contactEntityId}
                    onValueChange={setContactEntityId}
                    placeholder="Select entity…"
                    searchPlaceholder="Search entities…"
                    triggerClassName="dark:border-white/10 dark:bg-slate-900"
                  />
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
              <div className="md:col-span-2 flex justify-end gap-3 border-t border-border/60 pt-6 mt-2">
                <Button variant="ghost" className="rounded-xl text-muted-foreground hover:text-foreground" onClick={closeAddContact}>Cancel</Button>
                <Button className="h-11 gap-2 rounded-xl bg-indigo-600 px-8 font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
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
                    } catch (err) {
                      if (handlePlanLimitError(err)) return;
                      setToast({ type: "error", text: apiErrorMessage(err) || "Add contact failed." });
                      setTimeout(() => setToast(null), 1800);
                    }
                  }}
                >
                  Save Contact
                </Button>
              </div>
            </div>
          </CrmModalShell>}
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
            title={pendingBulkAction?.title ?? "Continue?"}
            description={pendingBulkAction?.description ?? ""}
            confirmLabel={pendingBulkAction?.confirmLabel ?? "OK"}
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
      {planUpgradeModal}
    </div >
  );
}
