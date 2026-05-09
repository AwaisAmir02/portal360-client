"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronDown, ChevronRight, Building2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getClientRecord,
  linkClientRecordContact,
  linkClientRecordEntity,
  listClientRecords,
  unlinkClientRecordContact,
  unlinkClientRecordEntity,
} from "@/lib/crm/api";
import { useCrmDirectoryContacts, useCrmEntities, useCrmHierarchy } from "@/hooks/crm/use-crm";
import type { CrmClientRecordV2Row, CrmEntityV2ListRow } from "@/lib/crm/types";
import { ClientOwnershipHierarchy } from "./ClientOwnershipHierarchy";
import { AddEntityWizard } from "./AddEntityWizard";
import { CrmModalShell } from "./modals/CrmModalShell";
import { Plus, Lock, ShieldCheck, CheckCircle2, UserCog, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SelectField } from "@/components/ui/select-field";

type TreeNode = { id: string; entityName: string; children?: TreeNode[] };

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

export function ClientRecordManager({ filterByRecordId }: { filterByRecordId?: string }) {
  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 100 });
  const entities = (entitiesData?.rows ?? []) as CrmEntityV2ListRow[];
  const entityTypeById = useMemo(() => new Map(entities.map((e) => [e.id, e.entityType ?? null])), [entities]);
  const getType = (id: string) => entityTypeById.get(id) ?? null;
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const { data: directoryContacts } = useCrmDirectoryContacts(true);
  const contactOptions = useMemo(() => {
    const rows = (directoryContacts ?? []) as Array<{ id: string; firstName?: string; lastName?: string; email?: string }>;
    return rows.map((c) => ({
      id: c.id,
      label: `${(c.firstName ?? "").trim()} ${(c.lastName ?? "").trim()}`.trim() || c.email || c.id,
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
  const [portalAccessContact, setPortalAccessContact] = useState<{ clientId: string; contactId: string } | null>(null);
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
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
    <section className="crm-surface rounded-2xl border border-border/60 bg-card p-4 shadow-sm dark:border-white/10">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Clients</p>
          <p className="text-sm text-muted-foreground">
            Each row is a <span className="font-medium text-foreground/90">client</span> (your relationship / billing anchor). Legal entities live on the{" "}
            <span className="font-medium text-foreground/90">Entities</span> page — expand a row here to see linked entities.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Building2 className="size-4" />
          {clientRecords.length} client{clientRecords.length === 1 ? "" : "s"}
        </div>
      </div>

      {clientRecords.length === 0 && standaloneEntities.length > 0 ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4 text-sm dark:bg-amber-500/[0.08]">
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
        <div className="mt-4 space-y-3">
          <AnimatePresence mode="popLayout">
            {clientRecords.map((r, idx) => {
              const isOpen = expanded.has(r.id);
            const rootId = (r.primaryEntityId ?? "").trim();
            const rootNode = rootId ? findNodeById(tree, rootId) : null;
            const count = countNodes(rootNode);
            const recordDetail = detail[r.id];
            const linkedEntities = (recordDetail?.entityLinks ?? []).map((x) => x.entity);
            const linkedSet = new Set(linkedEntities.map((x) => x.id));
            const linkedContacts = (recordDetail?.contactLinks ?? []).map((x) => x.contact);
            const linkedContactSet = new Set(linkedContacts.map((x) => x.id));
            const hierarchyEntityIds = (() => {
              const s = collectTreeIds(rootNode);
              for (const le of linkedEntities) s.add(le.id);
              return s;
            })();
            const ownershipForClient = ownerships.filter(
              (o: { entityId?: string }) => o?.entityId && hierarchyEntityIds.has(o.entityId),
            );
            return (
              <motion.div 
                key={r.id} 
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ delay: idx * 0.05 }}
                className="rounded-xl border border-border/60 bg-muted/10 p-3 dark:border-white/10"
              >
                <button
                  type="button"
                  onClick={() => {
                    toggle(r.id);
                    if (!detail[r.id]) {
                      void getClientRecord(r.id)
                        .then((res) => setDetail((m) => ({ ...m, [r.id]: res.record as any })))
                        .catch(() => {
                          /* ignore */
                        });
                    }
                  }}
                  className="flex w-full items-center gap-2 text-left"
                >
                  <span className="inline-flex size-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    <Users className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{r.clientName}</p>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {r.clientType} · {r.clientStatus}
                      {r.clientNumber ? ` · ${r.clientNumber}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <p className="text-[11px] font-semibold text-muted-foreground">{count ? `${count} entities` : "No primary entity"}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7 rounded-lg hover:bg-indigo-500/10 hover:text-indigo-600"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAddEntityToClientId(r.id);
                      }}
                    >
                      <Plus className="size-3.5" />
                    </Button>
                    {isOpen ? (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    )}
                  </div>
                </button>

                {isOpen ? (
                  <div className="mt-3 rounded-lg border border-border/50 bg-background/60 p-2 dark:border-white/10">
                    {rootNode ? (
                      <ClientOwnershipHierarchy
                        clientLabel={r.clientName}
                        root={rootNode as any}
                        ownerships={ownershipForClient as any}
                        entityRows={entities}
                      />
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-2">
                      <p className="text-sm text-muted-foreground">
                        Link a <span className="font-medium text-foreground">Primary Entity</span> to see hierarchy here.
                      </p>
                      <SelectField
                        className="h-9 max-w-xs text-[12px]"
                        value={selectPrimary[r.id] ?? ""}
                        onChange={async (ev) => {
                          const eid = ev.target.value;
                          setSelectPrimary((m) => ({ ...m, [r.id]: eid }));
                          if (!eid) return;
                          setBusyKey(`${r.id}:primary`);
                          try {
                            // PATCH client-record when API is wired (primaryEntityId)
                          } finally {
                            setBusyKey(null);
                            setSelectPrimary((m) => ({ ...m, [r.id]: "" }));
                          }
                        }}
                      >
                        <option value="">Set primary…</option>
                        {entities.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.entityName}
                          </option>
                        ))}
                      </SelectField>
                    </div>
                  )}

                    <div className="mt-3 border-t border-border/40 pt-3 dark:border-white/10">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        All linked entities
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 px-2">
                        {linkedEntities.length === 0 ? (
                          <span className="text-sm text-muted-foreground">None yet.</span>
                        ) : (
                          linkedEntities.map((e) => (
                            <span
                              key={e.id}
                              className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-[12px] dark:border-white/10"
                            >
                              <span className="text-[11px]">{iconForEntityType(e.entityType ?? null)}</span>
                              <span className="max-w-[240px] truncate">{e.entityName}</span>
                              <button
                                type="button"
                                className="ml-1 text-muted-foreground hover:text-foreground"
                                onClick={async () => {
                                  setBusyKey(`${r.id}:${e.id}:del`);
                                  try {
                                    await unlinkClientRecordEntity(r.id, e.id);
                                    setDetail((m) => {
                                      const cur = m[r.id];
                                      if (!cur) return m;
                                      const next: CrmClientRecordV2Row = {
                                        ...cur,
                                        entityLinks: (cur.entityLinks ?? []).filter((x) => x.entity.id !== e.id),
                                      };
                                      return { ...m, [r.id]: next };
                                    });
                                  } finally {
                                    setBusyKey(null);
                                  }
                                }}
                                disabled={busyKey === `${r.id}:${e.id}:del`}
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 px-2">
                        <SelectField
                          className="h-9 min-w-[220px] flex-1 text-[13px]"
                          value={selectLinkEntity[r.id] ?? ""}
                          onChange={async (ev) => {
                            const eid = ev.target.value;
                            setSelectLinkEntity((m) => ({ ...m, [r.id]: eid }));
                            if (!eid) return;
                            if (linkedSet.has(eid)) {
                              setSelectLinkEntity((m) => ({ ...m, [r.id]: "" }));
                              return;
                            }
                            setBusyKey(`${r.id}:${eid}:add`);
                            try {
                              await linkClientRecordEntity(r.id, eid);
                              const ent = entities.find((x) => x.id === eid);
                              if (ent) {
                                setDetail((m) => {
                                  const cur = m[r.id];
                                  if (!cur) return m;
                                  const next: CrmClientRecordV2Row = {
                                    ...cur,
                                    entityLinks: [
                                      ...(cur.entityLinks ?? []),
                                      { entity: { id: ent.id, entityName: ent.entityName, entityType: ent.entityType, parentEntityId: ent.parentEntityId } },
                                    ],
                                  };
                                  return { ...m, [r.id]: next };
                                });
                              }
                            } finally {
                              setBusyKey(null);
                              setSelectLinkEntity((m) => ({ ...m, [r.id]: "" }));
                            }
                          }}
                          disabled={busyKey?.startsWith(`${r.id}:`) === true}
                        >
                          <option value="">+ Link an entity…</option>
                          {entities.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.entityName}
                            </option>
                          ))}
                        </SelectField>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-border/40 pt-3 dark:border-white/10">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        All linked contacts
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 px-2">
                        {linkedContacts.length === 0 ? (
                          <span className="text-sm text-muted-foreground">None yet.</span>
                        ) : (
                          linkedContacts.map((c) => (
                            <div key={c.id} className="flex items-center">
                              <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-[12px] dark:border-white/10">
                                <span className="max-w-[240px] truncate">
                                  {`${(c.firstName ?? "").trim()} ${(c.lastName ?? "").trim()}`.trim() || c.email || c.id}
                                </span>
                                <button
                                  type="button"
                                  className="ml-1 text-muted-foreground hover:text-foreground"
                                  onClick={async () => {
                                    try {
                                      await unlinkClientRecordContact(r.id, c.id);
                                      setDetail((m) => {
                                        const cur = m[r.id];
                                        if (!cur) return m;
                                        const next: CrmClientRecordV2Row = {
                                          ...cur,
                                          contactLinks: (cur.contactLinks ?? []).filter((x) => x.contact.id !== c.id),
                                        };
                                        return { ...m, [r.id]: next };
                                      });
                                    } catch (e) { /* error */ }
                                  }}
                                >
                                  ×
                                </button>
                              </span>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-6 rounded-md hover:bg-indigo-500/10 text-muted-foreground hover:text-indigo-600 ml-1"
                                onClick={() => setPortalAccessContact({ clientId: r.id, contactId: c.id })}
                                title="Manage Portal Access"
                              >
                                <Lock className="size-3" />
                              </Button>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 px-2">
                        <SelectField
                          className="h-9 min-w-[220px] flex-1 text-[13px]"
                          value={selectLinkContact[r.id] ?? ""}
                          onChange={async (ev) => {
                            const cid = ev.target.value;
                            setSelectLinkContact((m) => ({ ...m, [r.id]: cid }));
                            if (!cid) return;
                            if (linkedContactSet.has(cid)) {
                              setSelectLinkContact((m) => ({ ...m, [r.id]: "" }));
                              return;
                            }
                            setBusyKey(`${r.id}:${cid}:c_add`);
                            try {
                              await linkClientRecordContact(r.id, cid);
                              const opt = contactOptions.find((x) => x.id === cid);
                              if (opt) {
                                const src = (directoryContacts ?? []) as Array<any>;
                                const raw = src.find((x) => x.id === cid);
                                setDetail((m) => {
                                  const cur = m[r.id];
                                  if (!cur) return m;
                                  const next: CrmClientRecordV2Row = {
                                    ...cur,
                                    contactLinks: [
                                      ...(cur.contactLinks ?? []),
                                      { 
                                        contact: { id: cid, firstName: raw?.firstName, lastName: raw?.lastName, email: raw?.email, phone: raw?.phone },
                                        allowedEntityIds: [] 
                                      },
                                    ],
                                  };
                                  return { ...m, [r.id]: next };
                                });
                              }
                            } finally {
                              setBusyKey(null);
                              setSelectLinkContact((m) => ({ ...m, [r.id]: "" }));
                            }
                          }}
                          disabled={busyKey?.startsWith(`${r.id}:`) === true}
                        >
                          <option value="">+ Link a contact…</option>
                          {contactOptions.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </SelectField>
                      </div>
                    </div>
                  </div>
                ) : null}
              </motion.div>
            );
          })}
          </AnimatePresence>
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
              // Optionally refetch or update local state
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
    </>
  );
}

