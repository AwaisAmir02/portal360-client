"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  useCrmEntityBillingSummary,
  useCrmEntityDetail,
  useCrmEntities,
  useCrmMutations,
  useCrmTimeline,
} from "@/hooks/crm/use-crm";
import { apiErrorMessage } from "@/lib/api-client";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useTasksListQuery } from "@/hooks/use-tasks-list";
import { cn } from "@/lib/utils";
import { useCrmStore } from "@/lib/crm/store";
import { AddEntityWizard } from "@/components/crm/AddEntityWizard";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmProtectedFieldInline } from "@/components/crm/CrmProtectedFieldInline";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  BadgeDollarSign,
  Building2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  KeyRound,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  Shield,
  ShieldCheck,
  StickyNote,
  TrendingUp,
  User,
  UserCog,
  Users,
  Pencil,
  Eye,
  Calendar,
  Wallet,
  CheckCircle2,
  DollarSign,
} from "lucide-react";

interface EntityDetailWorkspaceProps {
  onEditContact?: (id: string) => void;
}

function DetailRow({ label, value, icon: Icon, isProtected, onReveal }: { label: string; value?: string | null; icon?: any; isProtected?: boolean; onReveal?: () => Promise<string|null> }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border/40 last:border-0 group">
      <div className="flex items-center gap-3 min-w-0">
        {Icon && <Icon className="size-4 text-muted-foreground/50" />}
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70 w-36 shrink-0">{label}</span>
        {isProtected ? (
          <div className="text-sm font-semibold truncate">
            <CrmProtectedFieldInline 
              fieldKey={label.toLowerCase().replace(/\s/g, '_')} 
              onReveal={onReveal!} 
              label={label}
            />
          </div>
        ) : (
          <span className="text-sm font-semibold text-foreground truncate">{value || "—"}</span>
        )}
      </div>
    </div>
  );
}

function activityTypeMeta(type: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG") {
  if (type === "TASK") return { label: "Task", dot: "bg-blue-500", icon: Clock };
  if (type === "MEETING") return { label: "Meeting", dot: "bg-violet-500", icon: Users };
  if (type === "EMAIL_LOG") return { label: "Email", dot: "bg-amber-500", icon: Mail };
  return { label: "Note", dot: "bg-slate-500", icon: StickyNote };
}

function formatBillingAmount(n: number | null | undefined, currency: string) {
  if (n == null || Number.isNaN(n)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: (currency || "AUD").length === 3 ? currency : "AUD",
    }).format(n);
  } catch {
    return String(n);
  }
}

export function EntityDetailWorkspace({ onEditContact }: EntityDetailWorkspaceProps) {
  const { selectedEntityId, setSelectedEntityId } = useCrmStore();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";
  const { data: entitiesData } = useCrmEntities();
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: allTasks = [] } = useTasksListQuery();
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);
  const { data: entityRaw, isLoading: detailLoading } = useCrmEntityDetail(selectedEntityId ?? undefined);
  const { data: billing } = useCrmEntityBillingSummary(selectedEntityId ?? undefined, isStaff);
  const { data: timeline } = useCrmTimeline(selectedEntityId ?? undefined);

  const entity = (entityRaw ?? {}) as any;

  const { createTimelineItem, revealProtectedField } = useCrmMutations();
  const [activityTitle, setActivityTitle] = useState("");
  const [activityType, setActivityType] = useState<"TASK" | "MEETING" | "NOTE" | "EMAIL_LOG">("NOTE");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [entitySwitcherOpen, setEntitySwitcherOpen] = useState(false);

  const addressLine = [entity.street, entity.suburb, entity.state, entity.postcode].filter(Boolean).join(", ");
  const entityPrefix = `${entity.entityName ?? ""} / `;
  const entityWorksheets = useMemo(() => worksheets.filter((w) => w.name.startsWith(entityPrefix)), [worksheets, entityPrefix]);
  const entityTasks = useMemo(() => {
    const ids = new Set(entityWorksheets.map((w) => w.id));
    return allTasks.filter((t) => ids.has(t.worksheetId));
  }, [allTasks, entityWorksheets]);

  const activeTasksOpen = entityTasks.filter((t) => t.status !== "COMPLETED").length;
  const overdueTaskCount = entityTasks.filter((t) => t.dueDate && t.status !== "COMPLETED" && new Date(t.dueDate) < new Date()).length;
  const pendingClientApprovals = entityTasks.filter((t) => t.status !== "COMPLETED" && t.clientApproval === false).length;

  const entityGroups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; entities: any[] }>();
    for (const e of entities) {
      const contacts = (e as any).contacts ?? [];
      const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = (primary?.id as string) ?? "__none__";
      const name = primary ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim() : "No primary contact";
      if (!map.has(key)) map.set(key, { key, name, entities: [] });
      map.get(key)!.entities.push(e);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [entities]);

  const onRevealField = async (fieldKey: string) => {
    if (!selectedEntityId) return null;
    try {
      const res = await revealProtectedField.mutateAsync({
        attachTo: "ENTITY",
        fieldKey,
        entityId: selectedEntityId,
        password: "", 
      }) as any;
      return res?.value ?? null;
    } catch (e) {
      return null;
    }
  };

  if (detailLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="size-10 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* 1. FIXED HEADER */}
      <div className="flex items-center justify-between border-b border-border/40 bg-white dark:bg-slate-900 px-8 py-6 shadow-sm">
        <div className="flex items-center gap-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-500/20">
            <Building2 className="size-7" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">{entity.entityName || "Unnamed Entity"}</h1>
            <div className="mt-1 flex items-center gap-3">
              <Badge variant="outline" className="rounded-full bg-indigo-500/10 text-indigo-700 border-indigo-500/20 text-xs font-bold uppercase">{entity.entityType}</Badge>
              <Badge variant="secondary" className="rounded-full text-xs font-bold uppercase">{entity.status}</Badge>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="h-11 rounded-xl font-bold text-sm px-6" onClick={() => setEntitySwitcherOpen(true)}>
            <Users className="mr-2 size-4 text-indigo-500" /> Switch Entity
          </Button>
          {isStaff && (
            <Button className="h-11 rounded-xl bg-indigo-600 font-bold text-sm px-6 shadow-lg shadow-indigo-500/20">
              <Plus className="mr-2 size-4" /> New Worksheet
            </Button>
          )}
        </div>
      </div>

      {/* 2. SCROLLABLE SURFACE */}
      <div className="flex-1 overflow-y-auto p-8 space-y-10">
        
        {/* STATS STRIP */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Active Tasks", value: activeTasksOpen, icon: Clock, color: "text-blue-500", bg: "bg-blue-500/10" },
            { label: "Overdue", value: overdueTaskCount, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500/10" },
            { label: "Approvals", value: pendingClientApprovals, icon: CheckCircle2, color: "text-amber-500", bg: "bg-amber-500/10" },
            { label: "Outstanding Balance", value: formatBillingAmount(billing?.totalOutstanding, entity.currency || "AUD"), icon: Wallet, color: "text-emerald-500", bg: "bg-emerald-500/10" },
          ].map((stat, i) => (
            <Card key={i} className="rounded-3xl border-border/40 shadow-sm bg-white dark:bg-slate-900/50">
              <CardContent className="p-6 flex items-center gap-5">
                <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", stat.bg)}>
                  <stat.icon className={cn("size-6", stat.color)} />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground/60">{stat.label}</p>
                  <p className="text-2xl font-black text-foreground">{stat.value}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-10 lg:grid-cols-12">
          
          {/* COLUMN A: REGISTRATION & COMPLIANCE */}
          <div className="lg:col-span-8 space-y-10">
            <div className="grid gap-10 md:grid-cols-2">
              <Card className="rounded-[40px] border-border/60 shadow-xl shadow-indigo-500/5 bg-white dark:bg-slate-900/40">
                <CardHeader className="pb-4 border-b border-border/40">
                  <CardTitle className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600">Entity Registration</CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  <DetailRow label="Legal Name" value={entity.entityName} icon={Building2} />
                  <DetailRow label="Trading As" value={entity.tradingName} />
                  <DetailRow label="ABN" value={entity.abn} icon={Globe} />
                  <DetailRow label="ACN" value={entity.acn} icon={Landmark} />
                  <DetailRow label="Incorp Date" value={entity.incorporationDate ? new Date(entity.incorporationDate).toLocaleDateString() : null} icon={Calendar} />
                  <DetailRow label="Address" value={addressLine} icon={MapPin} />
                </CardContent>
              </Card>

              <Card className="rounded-[40px] border-border/60 shadow-xl shadow-indigo-500/5 bg-white dark:bg-slate-900/40">
                <CardHeader className="pb-4 border-b border-border/40">
                  <CardTitle className="text-xs font-black uppercase tracking-[0.2em] text-amber-600">Tax & Banking</CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  <DetailRow label="TFN" isProtected onReveal={() => onRevealField("tfn")} icon={Shield} />
                  <DetailRow label="AusKey" isProtected onReveal={() => onRevealField("auskey")} icon={KeyRound} />
                  <DetailRow label="Bank" value={entity.bankName} icon={Landmark} />
                  <DetailRow label="BSB" value={entity.bsb} />
                  <DetailRow label="Account #" value={entity.accountNumber} />
                  <DetailRow label="BAS Frequency" value={entity.basFrequency} />
                </CardContent>
              </Card>
            </div>

            {/* CONTACTS */}
            <Card className="rounded-[40px] border-border/60 shadow-xl shadow-indigo-500/5 bg-white dark:bg-slate-900/40 overflow-hidden">
              <CardHeader className="border-b border-border/40 pb-6">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/60">Contacts & Portal Access</CardTitle>
                  <Button variant="ghost" className="h-9 rounded-xl text-xs font-bold uppercase text-indigo-600 hover:bg-indigo-50">
                    <Plus className="mr-2 size-4" /> Add Contact
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="px-8 py-4 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/50">Name</th>
                      <th className="px-8 py-4 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/50">Role</th>
                      <th className="px-8 py-4 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/50">Portal</th>
                      <th className="px-8 py-4 text-right text-xs font-black uppercase tracking-widest text-muted-foreground/50">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {(entity.contacts || []).map((c: any) => (
                      <tr key={c.id} className="hover:bg-muted/10 transition-colors group">
                        <td className="px-8 py-5">
                          <p className="font-bold text-foreground text-sm">{c.firstName} {c.lastName}</p>
                          <p className="text-xs text-muted-foreground font-medium">{c.email}</p>
                        </td>
                        <td className="px-8 py-5">
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">{c.role || "Contact"}</span>
                        </td>
                        <td className="px-8 py-5">
                          <Badge variant={c.hasPortalAccess ? "default" : "outline"} className={cn(
                            "rounded-full text-[10px] font-black uppercase px-3 py-1",
                            c.hasPortalAccess ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" : ""
                          )}>
                            {c.hasPortalAccess ? "Active Access" : "No Access"}
                          </Badge>
                        </td>
                        <td className="px-8 py-5 text-right">
                          <div className="flex justify-end gap-2">
                            <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl" onClick={() => onEditContact?.(c.id)}>
                              <Pencil className="size-4" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl">
                              <ShieldCheck className="size-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {/* COLUMN B: ACTIVITY & TOOLS */}
          <div className="lg:col-span-4 space-y-10">
            <div className="space-y-4">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/60 px-4">Tools & Actions</p>
              <div className="grid grid-cols-1 gap-3">
                <Button variant="outline" className="h-14 justify-start gap-4 rounded-3xl border-border/60 bg-white dark:bg-slate-900/40 hover:bg-indigo-50 shadow-sm">
                  <Mail className="size-5 text-indigo-500" /> <span className="text-sm font-bold">Email Communications</span>
                </Button>
                <Button variant="outline" className="h-14 justify-start gap-4 rounded-3xl border-border/60 bg-white dark:bg-slate-900/40 hover:bg-emerald-50 shadow-sm">
                  <BadgeDollarSign className="size-5 text-emerald-500" /> <span className="text-sm font-bold">Invoicing & Billing</span>
                </Button>
              </div>
            </div>

            <Card className="rounded-[40px] border-border/60 shadow-xl shadow-indigo-500/5 bg-white dark:bg-slate-900/40">
              <CardHeader className="pb-4 border-b border-border/40">
                <CardTitle className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/60">Timeline Activity</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-8">
                <div className="space-y-4">
                  <div className="flex gap-1.5 rounded-2xl border border-border/40 bg-muted/20 p-1.5">
                    {(["NOTE", "TASK", "MEETING"] as const).map((t) => (
                      <Button
                        key={t}
                        size="sm"
                        variant={activityType === t ? "secondary" : "ghost"}
                        className="h-9 flex-1 rounded-xl text-[10px] font-black uppercase tracking-widest"
                        onClick={() => setActivityType(t)}
                      >
                        {t}
                      </Button>
                    ))}
                  </div>
                  <Input
                    placeholder="Log a quick update..."
                    className="h-12 rounded-2xl bg-white dark:bg-slate-950 border-border/60 text-sm shadow-sm"
                    value={activityTitle}
                    onChange={(e) => setActivityTitle(e.target.value)}
                  />
                  <Button 
                    className="w-full h-12 rounded-2xl bg-indigo-600 font-black text-sm shadow-xl shadow-indigo-500/20"
                    disabled={!activityTitle.trim()}
                    onClick={async () => {
                      if (!selectedEntityId || !activityTitle.trim()) return;
                      await createTimelineItem.mutateAsync({
                        entityId: selectedEntityId,
                        type: activityType,
                        title: activityTitle.trim(),
                      });
                      setActivityTitle("");
                      setToast({ type: "success", text: "Activity logged" });
                      setTimeout(() => setToast(null), 2000);
                    }}
                  >
                    Post Activity
                  </Button>
                </div>

                <div className="relative space-y-8 pt-4">
                  <div className="absolute left-[17px] top-8 bottom-0 w-px bg-border/50" />
                  {(timeline ?? []).slice(0, 5).map((item) => {
                    const meta = activityTypeMeta(item.type as any);
                    return (
                      <div key={item.id} className="relative flex gap-5 pl-10">
                        <div className={cn("absolute left-0 top-1 size-9 rounded-2xl flex items-center justify-center bg-white border border-border shadow-md")}>
                          <meta.icon className={cn("size-4", meta.dot.replace("bg-", "text-"))} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold leading-tight text-foreground">{item.title}</p>
                          <p className="text-xs font-medium text-muted-foreground mt-1">{new Date(item.createdAt).toLocaleDateString()} at {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* MODALS */}
      <CrmModalShell 
        open={entitySwitcherOpen} 
        onClose={() => setEntitySwitcherOpen(false)} 
        title="Switch Entity"
        subtitle="Select another profile from this group"
        maxWidth="max-w-md"
      >
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2">
          {entityGroups.map((group) => (
            <div key={group.key} className="space-y-1">
              <p className="px-4 py-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 bg-muted/30 rounded-xl mb-2 mt-3">{group.name}</p>
              {group.entities.map((e) => (
                <button
                  key={e.id}
                  className={cn(
                    "w-full flex items-center justify-between rounded-2xl px-5 py-4 text-sm font-bold transition-all",
                    e.id === selectedEntityId ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/20 scale-[1.02]" : "hover:bg-indigo-50 text-foreground"
                  )}
                  onClick={() => {
                    setSelectedEntityId(e.id);
                    setEntitySwitcherOpen(false);
                  }}
                >
                  <span>{e.entityName}</span>
                  {e.id === selectedEntityId && <CheckCircle2 className="size-4" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      </CrmModalShell>

      {toast && (
        <div className="fixed bottom-10 right-10 z-[100] animate-in slide-in-from-bottom-6">
          <div className={cn(
            "rounded-[24px] border px-8 py-4 text-sm font-black shadow-2xl transition-all",
            toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20" : "bg-red-600 text-white border-red-500 shadow-red-500/20"
          )}>
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}
