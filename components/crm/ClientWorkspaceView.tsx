"use client";

import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  Users,
  LayoutGrid,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Search,
  Calendar,
  X,
  ChevronDown,
  ChevronRight,
  Star,
  ExternalLink,
  ShieldAlert,
  Video,
  ListTodo,
  StickyNote,
  Mail,
  Link2,
  User,
  Phone,
  Shield,
  KeyRound,
  Inbox,
  FilterX,
  FileText,
  BadgeDollarSign,
  Globe,
  Landmark,
  MapPin,
  Loader2,
} from "lucide-react";

import { getClientRecord, fetchEntityDetail } from "@/lib/crm/api";
import { useComplianceLodgements } from "@/hooks/compliance/use-compliance";
import { isLodgementOverdue, formatLodgementDue, lodgementFrequencyLabel, lodgementStatusColor } from "@/lib/compliance/utils";
import EntityComplianceTab from "@/components/compliance/EntityComplianceTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { CrmModalShell } from "./modals/CrmModalShell";
import { AddEntityWizard } from "./AddEntityWizard";

interface ClientWorkspaceViewProps {
  clientRecordId: string;
  onClose: () => void;
  onEditClient?: () => void;
}

export function ClientWorkspaceView({
  clientRecordId,
  onClose,
  onEditClient,
}: ClientWorkspaceViewProps) {
  const queryClient = useQueryClient();
  const [topTab, setTopTab] = useState<"overview" | "entities" | "compliance">("overview");
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [entitySubTab, setEntitySubTab] = useState<"details" | "contacts" | "ownership" | "compliance">("details");
  const [addEntityOpen, setAddEntityOpen] = useState(false);

  // 1. Fetch Client Record
  const { data: clientData, isLoading: clientLoading } = useQuery({
    queryKey: ["crm", "client-record", clientRecordId],
    queryFn: () => getClientRecord(clientRecordId),
    enabled: Boolean(clientRecordId),
  });

  const clientRecord = clientData?.record as any;

  // 2. Derive Linked Entity IDs
  const entityIds = useMemo(() => {
    if (!clientRecord) return [];
    const ids = new Set<string>();
    if (clientRecord.primaryEntityId) {
      ids.add(clientRecord.primaryEntityId);
    }
    if (Array.isArray(clientRecord.entityLinks)) {
      clientRecord.entityLinks.forEach((link: any) => {
        if (link.entity?.id) {
          ids.add(link.entity.id);
        }
      });
    }
    return Array.from(ids);
  }, [clientRecord]);

  // 3. Fetch Full Details for all Linked Entities
  const { data: entitiesRaw = [], isLoading: entitiesLoading } = useQuery({
    queryKey: ["crm", "client-workspace-entities", clientRecordId],
    queryFn: () => Promise.all(entityIds.map((id) => fetchEntityDetail(id))),
    enabled: entityIds.length > 0,
  });

  const entities = useMemo(() => {
    return (entitiesRaw || []) as any[];
  }, [entitiesRaw]);

  // Selected entity's actual details object
  const selectedEntity = useMemo(() => {
    return entities.find((e: any) => e.id === selectedEntityId) || null;
  }, [entities, selectedEntityId]);

  // 4. Fetch All Lodgements at workspace level
  const { data: allLodgementsData, isLoading: lodgementsLoading } = useComplianceLodgements();
  const allLodgements = allLodgementsData?.rows || [];

  // Filter lodgements to only our client's linked entities
  const clientLodgements = useMemo(() => {
    const linkedSet = new Set(entityIds);
    return allLodgements.filter((l) => linkedSet.has(l.entityId));
  }, [allLodgements, entityIds]);

  // Compute stats across all entities
  const overviewStats = useMemo(() => {
    const totalEntities = entityIds.length;
    const totalContacts = entities.reduce((acc, curr) => acc + (curr?.contacts?.length || 0), 0);
    const activeLodgements = clientLodgements.filter((l) => l.status === "ACTIVE").length;
    const overdueLodgements = clientLodgements.filter((l) => isLodgementOverdue(l.dueDate, l.lodgedAt)).length;
    return { totalEntities, totalContacts, activeLodgements, overdueLodgements };
  }, [entityIds, entities, clientLodgements]);

  // Grouped compliance list by entityId client-side
  const groupedLodgements = useMemo(() => {
    const groups: Record<string, typeof clientLodgements> = {};
    clientLodgements.forEach((l) => {
      if (!groups[l.entityId]) {
        groups[l.entityId] = [];
      }
      groups[l.entityId].push(l);
    });
    return groups;
  }, [clientLodgements]);

  // Set first entity as selected once entities list loads
  React.useEffect(() => {
    if (entities.length > 0 && !selectedEntityId) {
      setSelectedEntityId(entities[0].id);
    }
  }, [entities, selectedEntityId]);

  // Helper mask
  const maskValue = (val: string | null | undefined) => {
    if (!val || !val.trim()) return "—";
    return "****";
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    const f = firstName?.charAt(0) || "";
    const l = lastName?.charAt(0) || "";
    return `${f}${l}`.toUpperCase() || "👤";
  };

  const isLoading = clientLoading || entitiesLoading || lodgementsLoading;

  if (isLoading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-background space-y-4">
        <Loader2 className="size-10 animate-spin text-indigo-600" />
        <p className="text-xs font-semibold text-muted-foreground">Loading workspace details...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col bg-background text-foreground overflow-hidden">
      {/* TOP BAR */}
      <header className="sticky top-0 z-50 w-full bg-background/95 backdrop-blur border-b border-border/60 px-4 md:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg border hover:bg-muted"
            onClick={onClose}
          >
            <X className="size-4 text-muted-foreground" />
          </Button>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-foreground truncate flex items-center gap-2">
              {clientRecord?.clientName || "Client Workspace"}
              <span className={cn(
                "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                clientRecord?.clientStatus === "Active"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "bg-zinc-100 text-zinc-600 border border-zinc-200/60 dark:bg-zinc-800"
              )}>
                {clientRecord?.clientStatus || "Active"}
              </span>
            </h2>
          </div>
          {onEditClient && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs font-bold text-muted-foreground hover:text-indigo-600 px-2 rounded-lg"
              onClick={onEditClient}
            >
              Edit Client
            </Button>
          )}
        </div>

        {/* Tab switcher: [Overview] [Entities] [Compliance Summary] */}
        <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-xl border border-border/50">
          {[
            { id: "overview", label: "Overview", icon: LayoutGrid },
            { id: "entities", label: "Entities", icon: Building2 },
            { id: "compliance", label: "Compliance Summary", icon: FileCheck2 },
          ].map((tab) => {
            const active = topTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTopTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  active
                    ? "bg-background text-foreground shadow-sm font-bold border border-border/30"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5 text-indigo-500" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* WORKSPACE CONTENT AREA */}
      <div className="flex flex-col md:flex-row flex-1 overflow-hidden min-h-0">
        
        {/* LEFT PANEL */}
        <aside className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-border/60 bg-muted/10 flex flex-col h-auto md:h-full">
          {/* Client Header Card - only show on desktop */}
          <div className="p-4 border-b border-border/40 hidden md:block">
            <Card className="rounded-2xl border-border/60 bg-card p-4 shadow-sm">
              <h3 className="font-bold text-foreground text-sm truncate">{clientRecord?.clientName}</h3>
              <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider mt-1">{clientRecord?.clientType || "Individual"}</p>
              <div className="mt-3 space-y-1.5 text-xs text-muted-foreground border-t border-border/40 pt-2">
                <div className="flex justify-between">
                  <span className="font-medium">Client No:</span>
                  <span>{clientRecord?.clientNumber || "No client #"}</span>
                </div>
                {clientRecord?.profile?.industry && (
                  <div className="flex justify-between">
                    <span className="font-medium">Industry:</span>
                    <span className="truncate max-w-[120px]">{String(clientRecord.profile.industry)}</span>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Navigation list of entities */}
          <div className="p-4 flex flex-col flex-1 min-h-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2 hidden md:block">
              Entities Under Client ({entities.length})
            </p>
            <div className="flex flex-row md:flex-col gap-2 md:gap-1.5 overflow-x-auto md:overflow-y-auto pb-2 md:pb-0 scrollbar-thin flex-1 pr-1">
              {entities.map((e) => {
                const isSelected = e.id === selectedEntityId;
                const isPrimary = e.id === clientRecord?.primaryEntityId;
                return (
                  <button
                    key={e.id}
                    onClick={() => {
                      setSelectedEntityId(e.id);
                      setTopTab("entities");
                    }}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all border shrink-0 md:shrink w-auto md:w-full",
                      isSelected
                        ? "border-indigo-500/50 bg-indigo-600 text-white shadow-sm shadow-indigo-500/10"
                        : "border-border/60 bg-card hover:border-indigo-500/20 dark:bg-slate-950/80"
                    )}
                  >
                    <div className={cn("size-8 rounded-lg flex items-center justify-center shrink-0", isSelected ? "bg-white/10" : "bg-indigo-50 dark:bg-indigo-500/15")}>
                      <Building2 className={cn("size-4", isSelected ? "text-white" : "text-indigo-500")} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate leading-tight flex items-center gap-1">
                        {isPrimary && <Star className="size-3 fill-amber-400 text-amber-500 shrink-0" />}
                        {e.entityName}
                      </p>
                      <p className={cn("text-[9px] font-bold uppercase mt-0.5 tracking-wider truncate", isSelected ? "text-white/80" : "text-muted-foreground")}>
                        {(e.entityType || "").replace(/_/g, " ")}
                      </p>
                    </div>
                  </button>
                );
              })}
              {entities.length === 0 && (
                <div className="text-xs text-muted-foreground p-3 border border-dashed rounded-xl bg-card/50 text-center">
                  No entities linked to this client yet.
                </div>
              )}
            </div>

            {/* Add Entity Button */}
            <div className="mt-4 pt-2 md:border-t md:border-border/40 shrink-0">
              <Button
                type="button"
                className="w-full gap-1.5 h-9 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
                onClick={() => setAddEntityOpen(true)}
              >
                <Plus className="size-3.5" />
                Add Entity
              </Button>
            </div>
          </div>
        </aside>

        {/* RIGHT PANEL */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-muted/5 min-h-0 flex flex-col">
          <AnimatePresence mode="wait">
            <motion.div
              key={topTab}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
              className="flex-1 flex flex-col"
            >
              
              {/* TOP TAB: OVERVIEW */}
              {topTab === "overview" && (
                <div className="space-y-6">
                  {/* Row 1: Stat Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: "Total Entities", value: overviewStats.totalEntities, icon: Building2, color: "text-blue-500", bg: "bg-blue-500/10" },
                      { label: "Total Contacts", value: overviewStats.totalContacts, icon: Users, color: "text-indigo-500", bg: "bg-indigo-500/10" },
                      { label: "Active Lodgements", value: overviewStats.activeLodgements, icon: FileCheck2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                      { label: "Overdue Lodgements", value: overviewStats.overdueLodgements, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500/10", border: overviewStats.overdueLodgements > 0 ? "border-red-500/25 ring-1 ring-red-500/10" : "" },
                    ].map((stat, idx) => (
                      <Card key={idx} className={cn("rounded-2xl border border-border/50 shadow-sm", stat.border)}>
                        <CardContent className="flex items-center gap-4 p-4">
                          <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", stat.bg)}>
                            <stat.icon className={cn("size-5", stat.color)} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
                            <p className="mt-0.5 text-2xl font-bold tabular-nums text-foreground">{stat.value}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Row 2: Entity Cards Grid */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-foreground">Entity Summary Directory</h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {entities.map((e: any) => {
                        const entityLodgements = allLodgements.filter((l) => l.entityId === e.id);
                        const overdueCount = entityLodgements.filter((l) => isLodgementOverdue(l.dueDate, l.lodgedAt)).length;
                        const directors = (e.contacts || []).filter((c: any) => c.role?.toLowerCase() === "director");
                        return (
                          <Card
                            key={e.id}
                            className="rounded-2xl border border-border/60 bg-card shadow-sm hover:border-indigo-500/30 hover:shadow-md transition-all flex flex-col"
                          >
                            <CardContent className="p-5 flex-1 flex flex-col">
                              {/* Header */}
                              <div className="flex justify-between items-start gap-2">
                                <div className="min-w-0">
                                  <h4 className="font-bold text-foreground truncate flex items-center gap-1.5">
                                    🏢 {e.entityName}
                                  </h4>
                                  <p className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-wider">
                                    {(e.entityType || "").replace(/_/g, " ")} {e.acn ? `· ACN: ${e.acn}` : ""}
                                  </p>
                                </div>
                                <span className={cn(
                                  "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                                  e.status === "ACTIVE"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300"
                                    : "bg-zinc-100 text-zinc-600 border border-zinc-200 dark:bg-zinc-800"
                                )}>
                                  {e.status}
                                </span>
                              </div>

                              <div className="border-t border-border/40 my-3" />

                              {/* Details */}
                              <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
                                <div className="flex items-center gap-2">
                                  <Mail className="size-3.5 text-indigo-500 shrink-0" />
                                  <span className="truncate">{e.email || "No email"}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Users className="size-3.5 text-indigo-500 shrink-0" />
                                  <span>Contacts: {e.contacts?.length || 0}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <FileCheck2 className="size-3.5 text-indigo-500 shrink-0" />
                                  <span>
                                    Lodgements: {entityLodgements.length}{" "}
                                    {overdueCount > 0 && (
                                      <span className="text-red-500 font-bold">({overdueCount} overdue)</span>
                                    )}
                                  </span>
                                </div>

                                {/* Directors */}
                                {directors.length > 0 && (
                                  <>
                                    <div className="border-t border-border/40 my-2 pt-2" />
                                    <div className="space-y-1">
                                      {directors.slice(0, 2).map((d: any) => (
                                        <p key={d.id} className="text-[11px] font-semibold text-muted-foreground truncate">
                                          👔 Director: {d.firstName} {d.lastName}
                                        </p>
                                      ))}
                                    </div>
                                  </>
                                )}
                              </div>

                              <div className="border-t border-border/40 my-3" />

                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full h-8 rounded-xl text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                onClick={() => {
                                  setSelectedEntityId(e.id);
                                  setTopTab("entities");
                                }}
                              >
                                View Details <span className="ml-1">→</span>
                              </Button>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TOP TAB: ENTITIES (Per-Entity Detail Workspace) */}
              {topTab === "entities" && (
                <div className="flex-1 flex flex-col">
                  {!selectedEntityId ? (
                    <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border-2 border-dashed border-border/60 bg-card/50 my-auto">
                      <Building2 className="size-12 text-indigo-500/50 mb-3 animate-pulse" />
                      <h3 className="text-sm font-bold text-foreground">Select an Entity</h3>
                      <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
                        Select a legal entity from the list to view its registered workspace.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 flex-1 flex flex-col">
                      {/* Entity Header Header */}
                      <div className="flex items-center justify-between border-b pb-3 border-border/60">
                        <div>
                          <h3 className="text-lg font-bold text-foreground">
                            🏢 {selectedEntity?.entityName}
                          </h3>
                          <p className="text-xs text-muted-foreground uppercase tracking-wider mt-0.5">
                            {(selectedEntity?.entityType || "").replace(/_/g, " ")}{" "}
                            {selectedEntity?.acn ? `· ACN ${selectedEntity.acn}` : ""}
                          </p>
                        </div>
                      </div>

                      {/* Sub Tabs Switcher */}
                      <Tabs
                        value={entitySubTab}
                        onValueChange={(v) => setEntitySubTab(v as any)}
                        className="flex-1 flex flex-col min-h-0"
                      >
                        <TabsList variant="line" className="justify-start gap-2 h-auto border-b border-border/40 pb-2 bg-transparent p-0">
                          <TabsTrigger value="details" className="rounded-xl px-4 py-2 font-bold text-xs">
                            Details
                          </TabsTrigger>
                          <TabsTrigger value="contacts" className="rounded-xl px-4 py-2 font-bold text-xs">
                            Contacts
                          </TabsTrigger>
                          <TabsTrigger value="ownership" className="rounded-xl px-4 py-2 font-bold text-xs">
                            Ownership
                          </TabsTrigger>
                          <TabsTrigger value="compliance" className="rounded-xl px-4 py-2 font-bold text-xs">
                            Compliance
                          </TabsTrigger>
                        </TabsList>

                        <div className="mt-4 flex-1 overflow-y-auto">
                          
                          {/* SUB-TAB: DETAILS */}
                          <TabsContent value="details" className="m-0 space-y-6">
                            <Card className="rounded-2xl border-border/60 bg-card p-6 shadow-sm">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                
                                {/* Section: Identity */}
                                <div className="space-y-2 md:col-span-2">
                                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border/40 pb-1">
                                    Identity Information
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                    <DetailField label="Entity Name" value={selectedEntity?.entityName} />
                                    <DetailField label="Trading Name" value={selectedEntity?.tradingName} />
                                    <DetailField label="Entity Type" value={selectedEntity?.entityType} />
                                    {selectedEntity?.entityType === "TRUST" && (
                                      <DetailField label="Trust Sub-type" value={selectedEntity?.trustSubType} />
                                    )}
                                    <DetailField label="Status" value={selectedEntity?.status} />
                                    <DetailField label="ABN" value={selectedEntity?.abn} />
                                    <DetailField label="ACN" value={selectedEntity?.acn} />
                                    <DetailField label="TFN" value={maskValue(selectedEntity?.tfn)} />
                                    <DetailField
                                      label="Incorporation Date"
                                      value={selectedEntity?.incorporationDate ? new Date(selectedEntity.incorporationDate).toLocaleDateString() : null}
                                    />
                                  </div>
                                </div>

                                {/* Section: Contact & Address */}
                                <div className="space-y-2 md:col-span-2">
                                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border/40 pb-1">
                                    Contact & Address
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                    <DetailField label="Email" value={selectedEntity?.email} />
                                    <DetailField label="Phone" value={selectedEntity?.phone} />
                                    <DetailField label="Street" value={selectedEntity?.street} />
                                    <DetailField label="Suburb" value={selectedEntity?.suburb} />
                                    <DetailField label="State" value={selectedEntity?.state} />
                                    <DetailField label="Postcode" value={selectedEntity?.postcode} />
                                    <DetailField label="Country" value={selectedEntity?.country} />
                                  </div>
                                </div>

                                {/* Section: Financial */}
                                <div className="space-y-2 md:col-span-2">
                                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border/40 pb-1">
                                    Financial Settings
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                    <DetailField label="Currency" value={selectedEntity?.currency} />
                                    <DetailField label="Financial Year Type" value={selectedEntity?.financialYearType} />
                                    <DetailField label="Bank Name" value={selectedEntity?.bankName} />
                                    <DetailField label="BSB" value={selectedEntity?.bsb} />
                                    <DetailField label="Account Number" value={maskValue(selectedEntity?.accountNumber)} />
                                  </div>
                                </div>

                                {/* Section: Registration */}
                                <div className="space-y-2 md:col-span-2">
                                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border/40 pb-1">
                                    Compliance & Registrations
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                    <DetailField label="BAS Enabled" value={selectedEntity?.basEnabled ? "Yes" : "No"} />
                                    <DetailField label="BAS Frequency" value={selectedEntity?.basFrequency} />
                                    <DetailField
                                      label="BAS Registration Date"
                                      value={selectedEntity?.basRegistrationDate ? new Date(selectedEntity.basRegistrationDate).toLocaleDateString() : null}
                                    />
                                    <DetailField
                                      label="ASIC Next Renewal Date"
                                      value={selectedEntity?.asicNextRenewalDate ? new Date(selectedEntity.asicNextRenewalDate).toLocaleDateString() : null}
                                    />
                                    <DetailField label="Payroll State" value={selectedEntity?.payrollState} />
                                    <DetailField label="WorkCover State" value={selectedEntity?.workcoverState} />
                                  </div>
                                </div>

                                {/* Section: Tax & Regulatory */}
                                <div className="space-y-2 md:col-span-2">
                                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground border-b border-border/40 pb-1">
                                    Tax & Regulatory Variables
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                                    {selectedEntity?.gstRegistered !== undefined && (
                                      <DetailField label="GST Registered" value={selectedEntity.gstRegistered ? "Yes" : "No"} />
                                    )}
                                    {selectedEntity?.paygInstalmentRegistered !== undefined && (
                                      <DetailField label="PAYG Instalment" value={selectedEntity.paygInstalmentRegistered ? "Yes" : "No"} />
                                    )}
                                    {selectedEntity?.fbtRegistered !== undefined && (
                                      <DetailField label="FBT Registered" value={selectedEntity.fbtRegistered ? "Yes" : "No"} />
                                    )}
                                    {selectedEntity?.tparIndustry !== undefined && (
                                      <DetailField label="TPAR Industry" value={selectedEntity.tparIndustry ? "Yes" : "No"} />
                                    )}
                                    {selectedEntity?.div7aExposure !== undefined && (
                                      <DetailField label="Div7A Exposure" value={selectedEntity.div7aExposure ? "Yes" : "No"} />
                                    )}
                                    {selectedEntity?.atoDebtFlag !== undefined && (
                                      <DetailField label="ATO Debt Flag" value={selectedEntity.atoDebtFlag ? "Yes" : "No"} />
                                    )}
                                  </div>
                                </div>

                              </div>
                            </Card>
                          </TabsContent>

                          {/* SUB-TAB: CONTACTS */}
                          <TabsContent value="contacts" className="m-0 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {(selectedEntity?.contacts || []).map((c: any) => (
                                <Card key={c.id} className="rounded-2xl border-border/60 bg-card p-4 shadow-sm flex flex-col relative overflow-hidden">
                                  <div className="flex gap-3">
                                    <div className="w-10 h-10 rounded-full bg-indigo-500/10 text-indigo-700 font-bold text-sm flex items-center justify-center shrink-0">
                                      {getInitials(c.firstName, c.lastName)}
                                    </div>
                                    <div className="min-w-0">
                                      <h4 className="text-sm font-bold text-foreground truncate flex items-center gap-1.5">
                                        {c.firstName} {c.lastName}
                                        {c.isPrimaryContact && (
                                          <span className="bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                                            Primary
                                          </span>
                                        )}
                                      </h4>
                                      <p className="text-xs text-muted-foreground">{c.role || "Associated Person"}</p>
                                    </div>
                                  </div>

                                  <div className="border-t border-border/40 my-3" />

                                  <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
                                    <div className="flex items-center gap-2">
                                      <Mail className="size-3.5 text-indigo-500" />
                                      <span>{c.email || "No email address"}</span>
                                    </div>
                                    {c.phone && (
                                      <div className="flex items-center gap-2">
                                        <Phone className="size-3.5 text-indigo-500" />
                                        <span>{c.phone}</span>
                                      </div>
                                    )}
                                    <div className="flex gap-3 text-[11px] font-semibold">
                                      <span>TFN: {maskValue(c.tfn)}</span>
                                      <span>DIN: {maskValue(c.din)}</span>
                                    </div>
                                  </div>

                                  <div className="border-t border-border/40 my-3" />

                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Portal access:</span>
                                    <span className={cn(
                                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border",
                                      c.hasPortalAccess
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/10 dark:text-emerald-300"
                                        : "bg-zinc-100 text-zinc-600 border-zinc-200/60 dark:bg-zinc-800"
                                    )}>
                                      {c.hasPortalAccess ? "✓ Active" : "✗ No access"}
                                    </span>
                                  </div>
                                </Card>
                              ))}

                              {(selectedEntity?.contacts || []).length === 0 && (
                                <div className="sm:col-span-2 text-center py-12 border border-dashed rounded-2xl bg-card/50">
                                  <Users className="size-8 text-muted-foreground/40 mx-auto mb-2" />
                                  <p className="text-xs font-bold text-foreground">No contacts linked to this entity</p>
                                </div>
                              )}
                            </div>
                          </TabsContent>

                          {/* SUB-TAB: OWNERSHIP */}
                          <TabsContent value="ownership" className="m-0">
                            <Card className="rounded-2xl border-border/60 bg-card overflow-hidden shadow-sm">
                              <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-left text-sm">
                                  <thead className="border-b bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    <tr>
                                      <th className="px-5 py-3">Owner</th>
                                      <th className="px-5 py-3">Type</th>
                                      <th className="px-5 py-3">Ownership %</th>
                                      <th className="px-5 py-3">Shares</th>
                                      <th className="px-5 py-3">Share Class</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-border/40">
                                    {(selectedEntity?.ownerships || []).map((o: any) => (
                                      <tr key={o.id} className="hover:bg-muted/10 transition-colors">
                                        <td className="px-5 py-4 font-bold text-foreground">
                                          {o.ownerContact ? (
                                            <div className="flex flex-col">
                                              <span>{o.ownerContact.firstName} {o.ownerContact.lastName}</span>
                                              <span className="text-[10px] font-semibold text-muted-foreground">{o.ownerContact.email}</span>
                                            </div>
                                          ) : (
                                            <span>🏢 {o.ownerEntity?.entityName}</span>
                                          )}
                                        </td>
                                        <td className="px-5 py-4 font-medium text-muted-foreground">
                                          {o.ownerContact ? "Individual Contact" : "Legal Entity"}
                                        </td>
                                        <td className="px-5 py-4 font-bold text-foreground tabular-nums">
                                          {o.percentage != null || o.ownershipPercentage != null
                                            ? `${o.percentage ?? o.ownershipPercentage}%`
                                            : "—"}
                                        </td>
                                        <td className="px-5 py-4 font-medium text-foreground tabular-nums">
                                          {o.sharesHeld ?? o.shares ?? "—"}
                                        </td>
                                        <td className="px-5 py-4 font-medium text-foreground">
                                          {o.shareClass || "—"}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              {(selectedEntity?.ownerships || []).length === 0 && (
                                <div className="text-center py-12">
                                  <Landmark className="size-8 text-muted-foreground/40 mx-auto mb-2" />
                                  <p className="text-xs font-bold text-foreground">No ownership records for this entity.</p>
                                </div>
                              )}
                            </Card>
                          </TabsContent>

                          {/* SUB-TAB: COMPLIANCE */}
                          <TabsContent value="compliance" className="m-0">
                            <EntityComplianceTab entityId={selectedEntityId} entityName={selectedEntity?.entityName} />
                          </TabsContent>

                        </div>
                      </Tabs>
                    </div>
                  )}
                </div>
              )}

              {/* TOP TAB: COMPLIANCE SUMMARY */}
              {topTab === "compliance" && (
                <div className="space-y-6">
                  {/* Summary Stats Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: "Total Lodgements", value: clientLodgements.length, icon: FileText, color: "text-blue-500", bg: "bg-blue-500/10" },
                      { label: "Active Mandates", value: clientLodgements.filter((l) => l.status === "ACTIVE").length, icon: FileCheck2, color: "text-indigo-500", bg: "bg-indigo-500/10" },
                      { label: "Overdue Items", value: clientLodgements.filter((l) => isLodgementOverdue(l.dueDate, l.lodgedAt)).length, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500/10" },
                      { label: "Lodged current FY", value: clientLodgements.filter((l) => l.lodgedAt && new Date(l.lodgedAt).getFullYear() === new Date().getFullYear()).length, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                    ].map((stat, idx) => (
                      <Card key={idx} className="rounded-2xl border border-border/50 bg-card shadow-sm">
                        <CardContent className="flex items-center gap-4 p-4">
                          <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", stat.bg)}>
                            <stat.icon className={cn("size-5", stat.color)} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
                            <p className="mt-0.5 text-2xl font-bold tabular-nums text-foreground">{stat.value}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Accordion List */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-foreground">Cross-Entity Compliance Overview</h3>
                    {entities.map((e: any, index) => {
                      const entityLodgements = groupedLodgements[e.id] || [];
                      const overdueCount = entityLodgements.filter((l) => isLodgementOverdue(l.dueDate, l.lodgedAt)).length;
                      return (
                        <details
                          key={e.id}
                          className="group border border-border/60 bg-card rounded-2xl overflow-hidden shadow-sm [&_summary::-webkit-details-marker]:hidden"
                          open={index === 0}
                        >
                          <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/15 transition-all">
                            <div className="flex items-center gap-3">
                              <ChevronRight className="size-4 text-muted-foreground group-open:rotate-90 transition-transform" />
                              <h4 className="text-sm font-bold text-foreground">🏢 {e.entityName}</h4>
                              <span className="rounded-full bg-indigo-50 border border-indigo-200 dark:bg-indigo-500/15 dark:border-indigo-500/30 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                                {entityLodgements.length} Lodgement{entityLodgements.length !== 1 ? "s" : ""}
                              </span>
                              {overdueCount > 0 && (
                                <span className="rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                  {overdueCount} Overdue
                                </span>
                              )}
                            </div>
                          </summary>
                          
                          <div className="p-4 border-t border-border/40 overflow-x-auto bg-muted/5">
                            {entityLodgements.length > 0 ? (
                              <table className="w-full border-collapse text-left text-xs bg-card rounded-xl overflow-hidden border">
                                <thead className="border-b bg-muted/50 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                                  <tr>
                                    <th className="px-4 py-2.5">Lodgement</th>
                                    <th className="px-4 py-2.5">Agency</th>
                                    <th className="px-4 py-2.5">Frequency</th>
                                    <th className="px-4 py-2.5">Due Date</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5">Lodged Date</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-border/40">
                                  {entityLodgements.map((l) => {
                                    const isOverdue = isLodgementOverdue(l.dueDate, l.lodgedAt);
                                    return (
                                      <tr key={l.id} className="hover:bg-muted/10">
                                        <td className="px-4 py-3 font-bold text-foreground">{l.lodgementName}</td>
                                        <td className="px-4 py-3 font-medium text-muted-foreground">{l.agency}</td>
                                        <td className="px-4 py-3 font-semibold text-foreground">
                                          {lodgementFrequencyLabel(l.frequency)}
                                        </td>
                                        <td className="px-4 py-3">
                                          {l.dueDate ? (
                                            <span className={isOverdue ? "text-red-500 font-bold animate-pulse" : "font-medium"}>
                                              {formatLodgementDue(l.dueDate)}
                                            </span>
                                          ) : (
                                            "——"
                                          )}
                                        </td>
                                        <td className="px-4 py-3">
                                          <span className={cn(
                                            "inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase",
                                            lodgementStatusColor(l.status)
                                          )}>
                                            {l.status}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-emerald-600">
                                          {l.lodgedAt ? formatLodgementDue(l.lodgedAt) : (
                                            <span className="text-amber-600 text-[10px] font-bold bg-amber-50 dark:bg-amber-950/20 px-1.5 py-0.5 rounded border border-amber-200">Pending</span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            ) : (
                              <p className="text-xs text-muted-foreground p-4 text-center">
                                No registered compliance items for this entity.
                              </p>
                            )}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* DETAIL FIELD ROW COMPONENT */}
      {(() => {
        function DetailField({ label, value }: { label: string; value: React.ReactNode }) {
          return (
            <div className="flex flex-col space-y-0.5 py-2 border-b border-border/20">
              <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
              <span className="text-xs font-bold text-foreground truncate">{value || "—"}</span>
            </div>
          );
        }
        return null;
      })()}

      {/* ADD ENTITY MODAL */}
      <CrmModalShell
        open={addEntityOpen}
        onClose={() => setAddEntityOpen(false)}
        title="Add entity to client"
        subtitle="Create a new legal entity and link it to this client record."
        maxWidth="max-w-5xl"
      >
        {addEntityOpen && (
          <AddEntityWizard
            linkToClientRecordId={clientRecordId}
            onCreated={() => {
              setAddEntityOpen(false);
              void queryClient.invalidateQueries({ queryKey: ["crm"] });
            }}
          />
        )}
      </CrmModalShell>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col space-y-0.5 py-2 border-b border-border/10">
      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-xs font-bold text-foreground truncate">{value || "—"}</span>
    </div>
  );
}
