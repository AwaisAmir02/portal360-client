"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  UserRoundPlus,
  Users,
  LayoutGrid,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TagPill } from "@/components/tags/TagPill";
import { useTags } from "@/hooks/use-tags";
import { ClientWorkspaceView } from "./ClientWorkspaceView";
import { Input } from "@/components/ui/input";
import {
  getClientRecord,
  linkClientRecordContact,
  linkClientRecordEntity,
  listClientRecords,
  unlinkClientRecordContact,
  unlinkClientRecordEntity,
} from "@/lib/crm/api";
import { useCrmDirectoryContacts, useCrmEntities, useCrmHierarchy, useCrmMutations } from "@/hooks/crm/use-crm";
import { useCustomFields } from "@/hooks/crm/use-custom-fields";
import type { CrmCustomFieldDef } from "@/hooks/crm/use-custom-fields";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useWorksheetsListQuery, type WorksheetRow } from "@/hooks/use-worksheets-list";
import type { CrmClientRecordV2Row, CrmEntityV2ListRow } from "@/lib/crm/types";
import { crmContactLabel } from "@/lib/crm/display-labels";
import { ClientOwnershipHierarchy } from "./ClientOwnershipHierarchy";
import { AddEntityWizard } from "./AddEntityWizard";
import { EntityManager } from "./EntityManager";
import { CrmModalShell } from "./modals/CrmModalShell";
import { Lock, ShieldCheck, CheckCircle2, UserCog, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SelectField } from "@/components/ui/select-field";
import { CrmSearchBar } from "@/components/crm/CrmSearchBar";
import { CrmStatGrid } from "@/components/crm/CrmStatGrid";
import { VerifimeClientKycCard } from "@/components/crm/verifime/VerifimeClientKycCard";

type TreeNode = { id: string; entityName: string; children?: TreeNode[] };

function ProtectedFieldValueDisplay({
  field,
  rawValue,
}: {
  field: CrmCustomFieldDef;
  rawValue: string | number | boolean | null | undefined;
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);
  const [password, setPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [revealedValue, setRevealedValue] = useState<string | null>(null);
  const { revealProtectedField } = useCrmMutations();

  const handleReveal = () => {
    if (isRevealed) {
      setIsRevealed(false);
      setRevealedValue(null);
      return;
    }
    setShowChallenge(true);
    setUnlockError("");
  };

  const handleUnlock = () => {
    if (!password.trim()) return;
    setUnlockError("");
    revealProtectedField.mutate(
      { attachTo: field.attachTo, fieldKey: field.name, password },
      {
        onSuccess: (res) => {
          const data = res as { allowed?: boolean; value?: string } | null;
          if (data?.allowed === true) {
            setRevealedValue(data.value ?? String(rawValue ?? ""));
            setIsRevealed(true);
            setShowChallenge(false);
            setPassword("");
            setTimeout(() => { setIsRevealed(false); setRevealedValue(null); }, 30000);
          } else {
            setUnlockError("Incorrect password.");
          }
        },
        onError: () => setUnlockError("Incorrect password."),
      },
    );
  };

  const displayValue = isRevealed
    ? (revealedValue ?? String(rawValue ?? ""))
    : "••••••••";

  return (
    <div>
      <div className="flex items-center gap-2">
        <span className={cn("text-sm font-medium", isRevealed ? "text-foreground" : "text-muted-foreground tracking-widest")}>
          {displayValue}
        </span>
        <button
          type="button"
          onClick={handleReveal}
          title={isRevealed ? "Hide value" : "Reveal value"}
          className="flex items-center gap-1 rounded-lg border border-border/60 bg-muted/30 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground transition hover:border-indigo-500/40 hover:text-indigo-600 dark:border-white/10"
        >
          {isRevealed ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
          {isRevealed ? "Hide" : "Reveal"}
        </button>
      </div>
      {showChallenge && (
        <div className="mt-2 rounded-xl border border-border/60 bg-muted/25 p-3 dark:border-white/10">
          <p className="mb-2 text-xs text-muted-foreground">Enter the field password to reveal this value</p>
          <div className="flex gap-2">
            <Input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setUnlockError(""); }}
              placeholder="Field password"
              className="h-8 flex-1 rounded-xl border-border/60 text-xs dark:border-white/10"
              autoComplete="current-password"
              onKeyDown={(e) => { if (e.key === "Enter") handleUnlock(); }}
            />
            <button
              type="button"
              onClick={handleUnlock}
              disabled={!password.trim() || revealProtectedField.isPending}
              className="h-8 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {revealProtectedField.isPending ? "…" : "Unlock"}
            </button>
            <button
              type="button"
              onClick={() => { setShowChallenge(false); setPassword(""); setUnlockError(""); }}
              className="h-8 rounded-xl border border-border/60 px-2 text-xs text-muted-foreground transition hover:text-foreground dark:border-white/10"
            >
              Cancel
            </button>
          </div>
          {unlockError && (
            <p className="mt-1.5 text-xs font-semibold text-red-600 dark:text-red-400">{unlockError}</p>
          )}
        </div>
      )}
    </div>
  );
}

function ClientRecordFieldsDisplay({
  fields,
  record,
}: {
  fields: CrmCustomFieldDef[];
  record: CrmClientRecordV2Row & Record<string, unknown>;
}) {
  const rawValues = (record.customFieldValues ?? []) as Array<{
    fieldId: string;
    valueString?: string;
    valueNumber?: number;
    valueBoolean?: boolean;
  }>;
  const valueByFieldId = new Map(rawValues.map((v) => [v.fieldId, v]));
  const fieldsWithValues = fields.filter((f) => valueByFieldId.has(f.id));
  if (fieldsWithValues.length === 0) return null;

  return (
    <div className="rounded-xl border border-border/60 bg-background/50 p-4 dark:border-white/10">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        Protected &amp; Custom Fields
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {fieldsWithValues.map((f) => {
          const v = valueByFieldId.get(f.id);
          const rawValue = v?.valueString ?? v?.valueNumber ?? v?.valueBoolean ?? null;
          return (
            <div key={f.id}>
              <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {f.isMasked && <Lock className="size-3 text-indigo-600 dark:text-indigo-400" />}
                {f.label}
              </p>
              {f.isMasked ? (
                <ProtectedFieldValueDisplay field={f} rawValue={rawValue} />
              ) : (
                <span className="text-sm font-medium text-foreground">
                  {String(rawValue ?? "")}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function iconForEntityType(t?: string | null) {
  if (!t) return "🏢";
  if (t === "INDIVIDUAL") return "👤";
  if (t === "TRUST") return "🛡️";
  return "🏢";
}

function findNodeById(nodes: TreeNode[] | undefined, id: string): TreeNode | null {
  if (!nodes) return null;
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findNodeById(n.children, id);
    if (hit) return hit;
  }
  return null;
}

function collectTreeIds(node: TreeNode | null): Set<string> {
  if (!node) return new Set();
  const s = new Set<string>([node.id]);
  for (const c of node.children ?? []) {
    for (const id of collectTreeIds(c)) s.add(id);
  }
  return s;
}

function countNodes(n: TreeNode | null): number {
  if (!n) return 0;
  return 1 + (n.children ?? []).reduce((s, c) => s + countNodes(c), 0);
}

function worksheetMatchesName(worksheet: WorksheetRow, ownerName: string) {
  const n = worksheet.name.trim().toLowerCase();
  const owner = ownerName.trim().toLowerCase();
  return n === owner || n.startsWith(`${owner} /`) || n.startsWith(`${owner}/`);
}

function EntityTree({
  node,
  getType,
  depth = 0,
}: {
  node: TreeNode;
  getType: (id: string) => string | null;
  depth?: number;
}) {
  const [open, setOpen] = useState(true);
  const hasKids = (node.children?.length ?? 0) > 0;
  const icon = iconForEntityType(getType(node.id));
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => hasKids && setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-muted/50"
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        <span className="shrink-0 text-[11px]">{icon}</span>
        <span className="min-w-0 flex-1 truncate">{node.entityName}</span>
        {hasKids ? (
          open ? (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          )
        ) : null}
      </button>
      {hasKids && open ? (
        <div className="space-y-1">
          {(node.children ?? []).map((c) => (
            <EntityTree key={c.id} node={c} getType={getType} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ClientRecordManager({
  filterByRecordId,
  onOpenEntityDetail,
  onOpenClientWorkspace,
  onEditClientRecord,
  onAddClientRecord,
}: {
  filterByRecordId?: string;
  onOpenEntityDetail?: (id: string) => void;
  onOpenClientWorkspace?: (recordId: string) => void;
  onEditClientRecord?: (recordId: string) => void;
  onAddClientRecord?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 100 });
  const entities = (entitiesData?.rows ?? []) as CrmEntityV2ListRow[];
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const createWorksheet = useCreateWorksheetMutation();
  const entityTypeById = useMemo(() => new Map(entities.map((e) => [e.id, e.entityType ?? null])), [entities]);
  const entityById = useMemo(() => new Map(entities.map((e) => [e.id, e])), [entities]);
  const getType = (id: string) => entityTypeById.get(id) ?? null;
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [openWorkspaceClientId, setOpenWorkspaceClientId] = useState<string | null>(null);
  const { fields: clientRecordFields } = useCustomFields("CLIENT_RECORD");

  const { data: directoryContacts } = useCrmDirectoryContacts(true);
  const contactOptions = useMemo(() => {
    const rows = (directoryContacts ?? []) as Array<{ id: string; firstName?: string; lastName?: string; email?: string }>;
    return rows.map((c) => ({
      id: c.id,
      label: crmContactLabel(c),
    }));
  }, [directoryContacts]);

  const { data: hierarchy } = useCrmHierarchy();
  const tree = (hierarchy as any)?.tree as TreeNode[] | undefined;
  const ownerships = ((hierarchy as any)?.ownerships ?? []) as any[];

  const {
    data: clientRecordsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["crm", "client-records"],
    queryFn: listClientRecords,
  });
  const allClientRecords = (
    Array.isArray(clientRecordsData)
      ? clientRecordsData
      : ((clientRecordsData as { rows?: CrmClientRecordV2Row[] } | undefined)?.rows ?? [])
  ) as CrmClientRecordV2Row[];
  const clientRecords = filterByRecordId
    ? allClientRecords.filter(r => r.id === filterByRecordId)
    : allClientRecords;

  const [clientSearch, setClientSearch] = useState("");
  const { data: clientTags = [] } = useTags("CRM_CLIENT");
  const [selectedFilterTagIds, setSelectedFilterTagIds] = useState<string[]>([]);

  const filteredClientRecords = useMemo(() => {
    let result = clientRecords;
    const s = clientSearch.trim().toLowerCase();
    if (s) {
      result = result.filter(
        (r) =>
          r.clientName.toLowerCase().includes(s) ||
          (r.clientNumber ?? "").toLowerCase().includes(s),
      );
    }
    if (selectedFilterTagIds.length > 0) {
      result = result.filter((r) => {
        const recordTagIds = ((r as any).tags ?? []).map((t: any) => t.tagId || t.tag?.id).filter(Boolean);
        return selectedFilterTagIds.every((id) => recordTagIds.includes(id));
      });
    }
    return result;
  }, [clientRecords, clientSearch, selectedFilterTagIds]);

  /** Legal entities not linked to any client record yet. */
  const standaloneEntities = useMemo(() => {
    const linked = new Set<string>();
    for (const cr of clientRecords) {
      for (const l of cr.entityLinks ?? []) {
        if (l?.entity?.id) linked.add(l.entity.id);
      }
      const pe = cr.primaryEntityId?.trim();
      if (pe) linked.add(pe);
    }
    return entities.filter((e) => !linked.has(e.id));
  }, [clientRecords, entities]);

  const linkedDistinctEntityCount = useMemo(() => {
    const s = new Set<string>();
    for (const cr of clientRecords) {
      const pe = cr.primaryEntityId?.trim();
      if (pe) s.add(pe);
      for (const l of cr.entityLinks ?? []) {
        if (l?.entity?.id) s.add(l.entity.id);
      }
    }
    return s.size;
  }, [clientRecords]);

  const peopleOnEntities = useMemo(() => {
    let n = 0;
    for (const e of entities) {
      n += ((e as { contacts?: unknown[] }).contacts ?? []).length;
    }
    return n;
  }, [entities]);

  const clientStatItems = useMemo(
    () => [
      {
        label: clientSearch.trim() ? "Clients matching search" : "Client records",
        value: filteredClientRecords.length,
        icon: Briefcase,
        tint: "indigo" as const,
      },
      {
        label: "Entities linked to clients",
        value: linkedDistinctEntityCount,
        icon: Building2,
        tint: "violet" as const,
      },
      {
        label: "Entities not on a client yet",
        value: standaloneEntities.length,
        icon: AlertCircle,
        tint: "amber" as const,
      },
      {
        label: "People on entities",
        value: peopleOnEntities,
        icon: Users,
        tint: "emerald" as const,
      },
    ],
    [
      clientSearch,
      filteredClientRecords.length,
      linkedDistinctEntityCount,
      standaloneEntities.length,
      peopleOnEntities,
    ],
  );

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    if (filterByRecordId) return new Set([filterByRecordId]);
    return new Set<string>();
  });
  const [detail, setDetail] = useState<Record<string, CrmClientRecordV2Row | undefined>>({});
  /** Controlled placeholder resets for SelectField link pickers (per client row). */
  const [selectPrimary, setSelectPrimary] = useState<Record<string, string>>({});
  const [selectLinkEntity, setSelectLinkEntity] = useState<Record<string, string>>({});
  const [selectLinkContact, setSelectLinkContact] = useState<Record<string, string>>({});
  const [addEntityToClientId, setAddEntityToClientId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [portalAccessContact, setPortalAccessContact] = useState<{ clientId: string; contactId: string } | null>(null);
  const linkedEntitiesForRecord = (record: CrmClientRecordV2Row) => {
    const byId = new Map<string, { id: string; entityName: string; entityType?: string | null; status?: string | null; parentEntityId?: string | null }>();
    const primary = record.primaryEntityId?.trim() ? entityById.get(record.primaryEntityId.trim()) : null;
    if (primary) byId.set(primary.id, primary);
    for (const link of record.entityLinks ?? []) {
      if (link.entity?.id) byId.set(link.entity.id, link.entity);
    }
    return [...byId.values()].filter((e) => e.entityName?.trim());
  };
  const workspaceForRecord = (record: CrmClientRecordV2Row) => {
    const linked = linkedEntitiesForRecord(record);
    const owners = linked.length ? linked.map((e) => e.entityName.trim()) : [];
    const matched = worksheets.filter((w) => owners.some((name) => worksheetMatchesName(w, name)));
    const missing = owners.filter((name) => !matched.some((w) => worksheetMatchesName(w, name)));
    return { linked, matched, missing };
  };
  const createWorkspaceForRecord = async (record: CrmClientRecordV2Row) => {
    const ws = workspaceForRecord(record);
    if (ws.linked.length === 0) {
      setAddEntityToClientId(record.id);
      return;
    }
    setBusyKey(`${record.id}:workspace`);
    try {
      for (const entityName of ws.missing) {
        await createWorksheet.mutateAsync({
          name: `${entityName} / General`,
          description: `Workspace for ${record.clientName} - ${entityName}`,
        });
      }
      router.push(`/tasks?q=${encodeURIComponent(ws.linked[0]?.entityName ?? record.clientName)}`);
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.message ||
        err?.data?.message ||
        err?.message ||
        "An error occurred while creating workspace.";
        
      setToast({
        type: "error",
        text: errorMessage
      });
      setTimeout(() => {
        setToast(null);
      }, 4000);

    } finally {
      setBusyKey(null);
    }
  };
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
        if (!detail[id]) {
          void getClientRecord(id).then((res) => setDetail((m) => ({ ...m, [id]: res.record as any })));
        }
      }
      return n;
    });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading clients...</p>;
  }

  if (isError) {
    return (
      <section className="crm-surface rounded-2xl border border-destructive/30 bg-destructive/5 p-4 shadow-sm">
        <div className="flex items-start gap-2 text-sm">
          <AlertCircle className="size-4 shrink-0 text-destructive mt-0.5" />
          <div>
            <p className="font-medium text-foreground">Could not load clients</p>
            <p className="text-muted-foreground mt-1">
              {error instanceof Error ? error.message : "Request failed"}
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <CrmStatGrid items={clientStatItems} className="mb-6" />
      <section className="crm-surface rounded-[28px] border border-border/60 bg-card p-5 shadow-xl shadow-indigo-500/[0.06] dark:border-white/10">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Clients</p>
            <p className="text-sm text-muted-foreground">
              Each row is a <span className="font-medium text-foreground/90">client</span> (your relationship / billing anchor). Legal entities live on the{" "}
              <span className="font-medium text-foreground/90">Entities</span> tab — expand a row to link entities and contacts.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          {!filterByRecordId ? (
            <div className="mb-4 max-w-xl">
              <CrmSearchBar
                value={clientSearch}
                onChange={setClientSearch}
                placeholder="Search clients by name or client #…"
                aria-label="Search clients"
              />
            </div>
          ) : null}
          {!filterByRecordId && clientTags.length > 0 && (
            <div className="mb-4 w-full flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card p-3 dark:border-white/5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Filter by Tags:</span>
              <div className="flex flex-wrap gap-1.5">
                {clientTags.map((tag) => {
                  const isSelected = selectedFilterTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        setSelectedFilterTagIds((prev) =>
                          isSelected ? prev.filter((id) => id !== tag.id) : [...prev, tag.id]
                        );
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
                    onClick={() => setSelectedFilterTagIds([])}
                    className="rounded-full bg-muted/65 hover:bg-muted text-muted-foreground px-2.5 py-0.5 text-[10px] font-bold transition hover:text-foreground"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>
          )}
          <Button
            type="button"
            className="h-11 gap-2 rounded-xl bg-indigo-600 px-6 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700"
            onClick={() => onAddClientRecord?.()}>
            <UserRoundPlus className="size-3" />
            Add Client
          </Button>
        </div>
        {clientRecords.length === 0 && standaloneEntities.length > 0 ? (
          <div className="mt-3 space-y-3">
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/6 p-4 text-sm dark:bg-amber-500/8">
              <p className="font-medium text-foreground">Legal entities exist, but no client record yet</p>
              <p className="mt-1.5 text-muted-foreground leading-relaxed">
                You already have <strong className="text-foreground">entities</strong> in CRM. Use{" "}
                <strong className="text-foreground">Add Client</strong> to create the client record, then link those entities from the client row or from the Entities page.
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2 dark:bg-white/[0.03]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                Unassigned entities ({standaloneEntities.length})
              </p>
              <ul className="flex flex-wrap gap-2">
                {standaloneEntities.map((e) => (
                  <li
                    key={e.id}
                    className="rounded-lg border border-border/50 bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    {e.entityName}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : clientRecords.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-border/60 p-4 text-sm text-muted-foreground">
            <p>No clients yet. Use <span className="font-medium text-foreground">Add Client</span> to create a client record, then link legal entities to it.</p>
            <p className="mt-2 text-xs text-muted-foreground/90">
              Entities you added under <span className="font-medium text-foreground">Entities</span> stay there until you link them to a client.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border/60 dark:border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 dark:bg-slate-900/50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Client Name</th>
                  <th className="px-4 py-3 text-left font-semibold">Type</th>
                  <th className="px-4 py-3 text-left font-semibold">Entities</th>
                  <th className="px-4 py-3 text-left font-semibold">Workspace</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredClientRecords.map((r, idx) => {
                  const isOpen = expanded.has(r.id);
                  const rootId = (r.primaryEntityId ?? "").trim();
                  const rootNode = rootId ? findNodeById(tree, rootId) : null;
                  const count = countNodes(rootNode);
                  const recordDetail = detail[r.id];
                  const linkedEntities = (recordDetail?.entityLinks ?? []).map((x) => x.entity);
                  const workspace = workspaceForRecord(recordDetail ?? r);
                  const workspaceBusy = busyKey === `${r.id}:workspace`;

                  const hierarchyEntityIds = (() => {
                    const s = collectTreeIds(rootNode);
                    for (const le of linkedEntities) s.add(le.id);
                    return s;
                  })();
                  const ownershipsForClient = ownerships.filter(
                    (o: { entityId?: string }) => o?.entityId && hierarchyEntityIds.has(o.entityId),
                  );

                  return (
                    <React.Fragment key={r.id}>
                      <tr
                        className={cn(
                          "group border-t border-border/60 transition-colors hover:bg-muted/20 dark:border-white/10",
                          isOpen && "bg-muted/10"
                        )}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                              <Users className="size-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate font-semibold text-foreground">{r.clientName}</p>
                                {(r as any).tags && (r as any).tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {(r as any).tags.map((t: any) => (
                                      <TagPill key={t.tag.id} name={t.tag.name} color={t.tag.color} className="text-[9px] py-0 px-1.5 font-bold" />
                                    ))}
                                  </div>
                                )}
                              </div>
                              <p className="truncate text-[11px] text-muted-foreground">{r.clientNumber || "No client #"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {r.clientType}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground">
                            {count ? `${count} entities` : "No primary"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {workspace.matched.length > 0 ? (
                            <button
                              type="button"
                              className="inline-flex max-w-[220px] items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-left text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                              title={workspace.matched.map((w) => w.name).join(", ")}
                              onClick={() => router.push(`/tasks?q=${encodeURIComponent(workspace.linked[0]?.entityName ?? r.clientName)}`)}
                            >
                              <ExternalLink className="size-3 shrink-0" />
                              <span className="truncate">
                                {workspace.matched.length === 1 ? workspace.matched[0]?.name : `${workspace.matched.length} worksheets`}
                              </span>
                            </button>
                          ) : workspace.linked.length > 0 ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1 px-2 text-[11px] font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                              disabled={workspaceBusy || createWorksheet.isPending}
                              onClick={() => void createWorkspaceForRecord(recordDetail ?? r)}
                            >
                              {workspaceBusy ? <Loader2 className="size-3 animate-spin" /> : <Plus className="size-3" />}
                              Create workspace
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-[11px] font-semibold text-muted-foreground"
                              onClick={() => setAddEntityToClientId(r.id)}
                            >
                              Add entity first
                            </Button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 gap-1 px-2 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700"
                              type="button"
                              onClick={() => setAddEntityToClientId(r.id)}
                            >
                              <Plus className="size-3" />
                              Add entity
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1 px-2 text-[11px] font-bold"
                              type="button"
                              disabled={!r.primaryEntityId && !linkedEntities[0]?.id}
                              onClick={() => {
                                const eid = r.primaryEntityId || linkedEntities[0]?.id;
                                if (eid) router.push(`/crm/entities/${eid}`);
                              }}
                            >
                              <Building2 className="size-3" />
                              Entities
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1 px-2 text-[11px] font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                              disabled={!r.primaryEntityId && !linkedEntities[0]?.id}
                              onClick={() => {
                                if (onOpenClientWorkspace) {
                                  onOpenClientWorkspace(r.id);
                                  return;
                                }
                                const eid = r.primaryEntityId || linkedEntities[0]?.id;
                                if (eid && onOpenEntityDetail) {
                                  onOpenEntityDetail(eid);
                                } else {
                                  toggle(r.id);
                                  if (!detail[r.id]) {
                                    void getClientRecord(r.id)
                                      .then((res) => setDetail((m) => ({ ...m, [r.id]: res.record as any })));
                                  }
                                }
                              }}
                            >
                              <Eye className="size-3" />
                              Detail
                            </Button>
                            {onEditClientRecord ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-8 gap-1 px-3 text-[11px] font-bold"
                                type="button"
                                onClick={() => onEditClientRecord(r.id)}
                              >
                                <Pencil className="size-3" />
                                Edit
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0"
                              onClick={() => toggle(r.id)}
                            >
                              {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={5} className="bg-muted/5 px-4 py-4">
                            <div className="space-y-4">
                              <div className="rounded-xl border border-border/60 bg-background/50 p-4 shadow-inner dark:border-white/10">
                                {rootNode ? (
                                  <ClientOwnershipHierarchy
                                    clientLabel={r.clientName}
                                    root={rootNode as any}
                                    ownerships={ownershipsForClient as any}
                                    entityRows={entities}
                                  />
                                ) : (
                                  <p className="text-xs text-muted-foreground">No primary entity set for this client.</p>
                                )}
                              </div>
                              {recordDetail && clientRecordFields.length > 0 && (
                                <ClientRecordFieldsDisplay
                                  fields={clientRecordFields}
                                  record={recordDetail as CrmClientRecordV2Row & Record<string, unknown>}
                                />
                              )}
                              <VerifimeClientKycCard
                                clientRecordId={r.id}
                                clientName={r.clientName}
                                primaryEntityId={r.primaryEntityId}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <CrmModalShell
          open={!!addEntityToClientId}
          onClose={() => setAddEntityToClientId(null)}
          title="Add entity to client"
          subtitle="Create a new legal entity and link it to this client record."
          maxWidth="max-w-5xl"
        >
          {addEntityToClientId && (
            <AddEntityWizard
              linkToClientRecordId={addEntityToClientId}
              onCreated={() => {
                setAddEntityToClientId(null);
                void queryClient.invalidateQueries({ queryKey: ["crm", "client-records"] });
                void queryClient.invalidateQueries({ queryKey: ["crm", "client-record"] });
                void getClientRecord(addEntityToClientId).then((res) => {
                  setDetail((m) => ({ ...m, [addEntityToClientId]: res.record as any }));
                });
              }}
            />
          )}
        </CrmModalShell>
      </section>

      <CrmModalShell
        open={!!portalAccessContact}
        onClose={() => setPortalAccessContact(null)}
        title="Portal Access Control"
        subtitle="Restrict which entities this contact can view and manage in the portal."
        maxWidth="max-w-4xl"
      >
        {portalAccessContact && (() => {
          const client = detail[portalAccessContact.clientId];
          const contactLink = client?.contactLinks?.find(l => l.contact.id === portalAccessContact.contactId);
          const entities = (client?.entityLinks ?? []).map(l => l.entity);
          const allowedIds = new Set(contactLink?.allowedEntityIds ?? []);
          const isFullAccess = allowedIds.size === entities.length && entities.length > 0;

          return (
            <div className="space-y-6 py-4">
              <div className="flex items-center gap-4 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/20">
                  <UserCog className="size-6" />
                </div>
                <div>
                  <h4 className="font-bold text-foreground">
                    {contactLink?.contact.firstName} {contactLink?.contact.lastName}
                  </h4>
                  <p className="text-xs text-muted-foreground">{contactLink?.contact.email}</p>
                </div>
                <div className="ml-auto">
                  <Badge variant={isFullAccess ? "default" : "outline"} className={cn("rounded-lg", isFullAccess ? "bg-emerald-600" : "text-muted-foreground")}>
                    {isFullAccess ? "Full Access" : "Restricted Access"}
                  </Badge>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Entity Access Permissions</h5>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[10px] font-bold text-indigo-600"
                    onClick={() => {
                      const allIds = entities.map(e => e.id);
                      // Update local state mock
                      setDetail(prev => {
                        const cl = prev[portalAccessContact.clientId];
                        if (!cl) return prev;
                        return {
                          ...prev,
                          [portalAccessContact.clientId]: {
                            ...cl,
                            contactLinks: cl.contactLinks?.map(l =>
                              l.contact.id === portalAccessContact.contactId
                                ? { ...l, allowedEntityIds: allowedIds.size === allIds.length ? [] : allIds }
                                : l
                            )
                          }
                        };
                      });
                    }}
                  >
                    {isFullAccess ? "Revoke All" : "Grant All"}
                  </Button>
                </div>

                <div className="grid gap-2">
                  {entities.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 rounded-xl border border-dashed border-border bg-muted/20">
                      <Globe className="size-8 text-muted-foreground/30 mb-2" />
                      <p className="text-sm text-muted-foreground">No entities linked to this client yet.</p>
                    </div>
                  ) : (
                    entities.map(ent => {
                      const hasAccess = allowedIds.has(ent.id);
                      return (
                        <div
                          key={ent.id}
                          onClick={() => {
                            setDetail(prev => {
                              const cl = prev[portalAccessContact.clientId];
                              if (!cl) return prev;
                              const currentIds = new Set(cl.contactLinks?.find(l => l.contact.id === portalAccessContact.contactId)?.allowedEntityIds ?? []);
                              if (currentIds.has(ent.id)) currentIds.delete(ent.id);
                              else currentIds.add(ent.id);

                              return {
                                ...prev,
                                [portalAccessContact.clientId]: {
                                  ...cl,
                                  contactLinks: cl.contactLinks?.map(l =>
                                    l.contact.id === portalAccessContact.contactId
                                      ? { ...l, allowedEntityIds: Array.from(currentIds) }
                                      : l
                                  )
                                }
                              };
                            });
                          }}
                          className={cn(
                            "group flex items-center gap-3 cursor-pointer rounded-xl border p-3 transition-all",
                            hasAccess
                              ? "border-emerald-500/30 bg-emerald-500/5 shadow-sm"
                              : "border-border/60 bg-card hover:border-indigo-500/30 hover:bg-muted/30"
                          )}
                        >
                          <div className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
                            hasAccess ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground group-hover:bg-indigo-500 group-hover:text-white"
                          )}>
                            <Building2 className="size-5" />
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-bold text-foreground">{ent.entityName}</p>
                            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">{ent.entityType}</p>
                          </div>
                          {hasAccess ? (
                            <ShieldCheck className="size-5 text-emerald-600" />
                          ) : (
                            <div className="size-5 rounded-full border-2 border-border/60" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/40">
                <Button variant="outline" onClick={() => setPortalAccessContact(null)} className="rounded-xl h-11 px-6 font-semibold">
                  Close
                </Button>
                <Button
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-11 px-8 font-bold shadow-lg shadow-indigo-500/20"
                  onClick={async () => {
                    setBusyKey(`${portalAccessContact.clientId}:${portalAccessContact.contactId}:p_save`);
                    try {
                      await linkClientRecordContact(
                        portalAccessContact.clientId,
                        portalAccessContact.contactId,
                        contactLink?.allowedEntityIds
                      );
                      setPortalAccessContact(null);
                    } finally {
                      setBusyKey(null);
                    }
                  }}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          );
        })()}
      </CrmModalShell>
      {openWorkspaceClientId && (
        <div className="fixed inset-0 z-[200] bg-background overflow-auto">
          <ClientWorkspaceView
            clientRecordId={openWorkspaceClientId}
            onClose={() => setOpenWorkspaceClientId(null)}
            onEditClient={onEditClientRecord ? () => onEditClientRecord(openWorkspaceClientId) : undefined}
          />
        </div>
      )}


      {toast && (
        <div className="fixed bottom-10 right-10 z-[100] animate-in slide-in-from-bottom-6">
          <div className={cn(
            "rounded-[24px] border bg-white px-8 py-4 text-sm font-medium text-black shadow-2xl transition-all dark:bg-neutral-900 dark:text-white",
            toast.type === "success"
              ? "border-emerald-500/30 shadow-emerald-500/10"
              : "border-red-500/30 shadow-red-500/10"
          )}>
            {toast.text}
          </div>
        </div>
      )}
    </>
  );
}

