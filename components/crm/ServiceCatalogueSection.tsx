"use client";

import { useMemo, useState } from "react";
import {
  useServiceCatalogueItems,
  useServicePackages,
  useServiceEngagements,
  useServiceMutations,
} from "@/hooks/crm/use-service-catalogue";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { cn } from "@/lib/utils";
import {
  CheckSquare,
  DollarSign,
  FileCheck,
  Layers,
  LayoutGrid,
  Loader2,
  Package,
  Plus,
  Search,
  ShieldAlert,
  Square,
} from "lucide-react";

// ── Constants ─────────────────────────────────────────────────────────────────

const AU_SERVICE_CATEGORIES = [
  "Individual Tax Return",
  "Company Tax Return",
  "Trust Tax Return",
  "Partnership Tax Return",
  "SMSF Tax Return",
  "BAS / GST",
  "IAS",
  "Payroll / STP",
  "Bookkeeping",
  "ASIC Compliance",
  "Financial Statements",
  "Business Advisory",
  "SMSF Administration",
  "Financial Planning",
  "Audit",
  "Other",
];

const BILLING_FREQUENCIES = [
  { value: "ONCE", label: "One-off" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "ANNUALLY", label: "Annually" },
];

const ENGAGEMENT_STATUSES = [
  { value: "DRAFT", label: "Draft" },
  { value: "ACTIVE", label: "Active" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

type AddMode = "catalogue" | "packages" | "engagements" | null;

// ── Catalogue Item Form ───────────────────────────────────────────────────────

function CatalogueItemForm({
  onSave,
  onCancel,
  loading,
}: {
  onSave: (data: any) => Promise<void>;
  onCancel: () => void;
  loading: boolean;
}) {
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "Individual Tax Return",
    defaultFee: "",
    billingFrequency: "ONCE",
    amlDesignatedService: false,
    isActive: true,
  });
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <Label>
            Service name <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. Individual Tax Return 2025"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Description</Label>
          <Input
            placeholder="Brief description of this service..."
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <SelectField
            value={form.category}
            onChange={(e) => set("category", e.target.value)}
            className="h-9 w-full text-sm"
          >
            {AU_SERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="space-y-1.5">
          <Label>Billing frequency</Label>
          <SelectField
            value={form.billingFrequency}
            onChange={(e) => set("billingFrequency", e.target.value)}
            className="h-9 w-full text-sm"
          >
            {BILLING_FREQUENCIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="space-y-1.5">
          <Label>Default fee (AUD)</Label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              type="number"
              min="0"
              step="50"
              placeholder="0.00"
              value={form.defaultFee}
              onChange={(e) => set("defaultFee", e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-col justify-center gap-3">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.amlDesignatedService}
              onChange={(e) => set("amlDesignatedService", e.target.checked)}
              className="rounded"
            />
            <span className="text-sm">AML/CTF designated service</span>
            <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
              AML
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set("isActive", e.target.checked)}
              className="rounded"
            />
            <span className="text-sm">Active (visible in packages & engagements)</span>
          </label>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-border/40 pt-4 dark:border-white/[0.08]">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          className="bg-indigo-600 text-white hover:bg-indigo-700"
          disabled={loading || !form.name.trim()}
          onClick={() =>
            onSave({
              name: form.name.trim(),
              description: form.description.trim() || undefined,
              category: form.category,
              defaultFee: form.defaultFee ? parseFloat(form.defaultFee) : 0,
              billingFrequency: form.billingFrequency,
              amlDesignatedService: form.amlDesignatedService,
              isActive: form.isActive,
            })
          }
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Save service"}
        </Button>
      </div>
    </div>
  );
}

// ── Package Form ──────────────────────────────────────────────────────────────

function PackageForm({
  catalogueItems,
  onSave,
  onCancel,
  loading,
}: {
  catalogueItems: any[];
  onSave: (data: any) => Promise<void>;
  onCancel: () => void;
  loading: boolean;
}) {
  const [form, setForm] = useState({ name: "", description: "" });
  const [lines, setLines] = useState<
    Record<string, { isOptional: boolean; customFee: string }>
  >({});
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const toggleItem = (id: string) => {
    setLines((prev) => {
      if (prev[id]) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: { isOptional: false, customFee: "" } };
    });
  };

  const setLineField = (id: string, k: "isOptional" | "customFee", v: any) =>
    setLines((prev) => ({ ...prev, [id]: { ...prev[id], [k]: v } }));

  const selectedCount = Object.keys(lines).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <Label>
            Package name <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. Individual Bundle, SMSF Full Service"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Description</Label>
          <Input
            placeholder="What's included in this package..."
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>
            Included services
            <span className="ml-1.5 text-[11px] text-muted-foreground">
              ({selectedCount} selected)
            </span>
          </Label>
          {catalogueItems.length === 0 && (
            <span className="text-[11px] text-amber-600">
              Add catalogue services first
            </span>
          )}
        </div>
        <div className="max-h-[280px] overflow-y-auto rounded-xl border border-border/60 dark:border-white/[0.1]">
          {catalogueItems.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No services in catalogue yet.
            </p>
          ) : (
            catalogueItems.map((item: any) => {
              const isSelected = !!lines[item.id];
              return (
                <div
                  key={item.id}
                  className={`border-b border-border/40 last:border-0 dark:border-white/[0.06] ${isSelected ? "bg-indigo-50/60 dark:bg-indigo-500/[0.05]" : ""}`}
                >
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className="shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="size-4 text-indigo-600 dark:text-indigo-400" />
                      ) : (
                        <Square className="size-4 text-muted-foreground" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {item.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {item.category}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                      ${(item.defaultFee ?? 0).toLocaleString()}
                    </span>
                  </div>
                  {isSelected && (
                    <div className="flex items-center gap-4 px-10 pb-2.5">
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={lines[item.id].isOptional}
                          onChange={(e) =>
                            setLineField(item.id, "isOptional", e.target.checked)
                          }
                          className="rounded"
                        />
                        Optional add-on
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-muted-foreground">
                          Custom fee:
                        </span>
                        <div className="relative">
                          <DollarSign className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            className="h-6 w-24 pl-6 text-[11px]"
                            type="number"
                            min="0"
                            placeholder="default"
                            value={lines[item.id].customFee}
                            onChange={(e) =>
                              setLineField(item.id, "customFee", e.target.value)
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-border/40 pt-4 dark:border-white/[0.08]">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          className="bg-indigo-600 text-white hover:bg-indigo-700"
          disabled={loading || !form.name.trim()}
          onClick={() =>
            onSave({
              name: form.name.trim(),
              description: form.description.trim() || undefined,
              lines: Object.entries(lines).map(([itemId, line]) => ({
                catalogueItemId: itemId,
                isOptional: line.isOptional,
                customFee: line.customFee ? parseFloat(line.customFee) : undefined,
              })),
            })
          }
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Save package"}
        </Button>
      </div>
    </div>
  );
}

// ── Engagement Form ───────────────────────────────────────────────────────────

function EngagementForm({
  catalogueItems,
  packages,
  entityClientGroups,
  onSave,
  onCancel,
  loading,
}: {
  catalogueItems: any[];
  packages: any[];
  entityClientGroups: { key: string; name: string; entities: any[] }[];
  onSave: (data: any) => Promise<void>;
  onCancel: () => void;
  loading: boolean;
}) {
  const [form, setForm] = useState({
    entityId: "",
    packageId: "",
    status: "ACTIVE",
    engagementDate: new Date().toISOString().slice(0, 10),
    totalAgreedFee: "",
    notes: "",
  });
  const [usePackage, setUsePackage] = useState(true);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const toggleItem = (id: string) =>
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedPkg = packages.find((p: any) => p.id === form.packageId);

  const calculatedFee = useMemo(() => {
    if (usePackage && selectedPkg) {
      return (
        selectedPkg.lines?.reduce(
          (sum: number, l: any) =>
            sum + (l.customFee ?? l.catalogueItem?.defaultFee ?? 0),
          0,
        ) ?? 0
      );
    }
    return [...selectedItemIds].reduce((sum, id) => {
      const item = catalogueItems.find((i: any) => i.id === id);
      return sum + (item?.defaultFee ?? 0);
    }, 0);
  }, [usePackage, selectedPkg, selectedItemIds, catalogueItems]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <Label>
            Client entity <span className="text-red-500">*</span>
          </Label>
          <SelectField
            value={form.entityId}
            onChange={(e) => set("entityId", e.target.value)}
            className="h-9 w-full text-sm"
          >
            <option value="">Select entity…</option>
            {entityClientGroups.map((group) => (
              <optgroup key={group.key} label={group.name}>
                {group.entities.map((e: any) => (
                  <option key={e.id} value={e.id}>
                    {e.entityType === "INDIVIDUAL"
                      ? "👤"
                      : e.entityType === "TRUST"
                        ? "🛡️"
                        : "🏢"}{" "}
                    {e.entityName}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>
        </div>
        <div className="space-y-1.5">
          <Label>Status</Label>
          <SelectField
            value={form.status}
            onChange={(e) => set("status", e.target.value)}
            className="h-9 w-full text-sm"
          >
            {ENGAGEMENT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="space-y-1.5">
          <Label>Engagement date</Label>
          <Input
            type="date"
            value={form.engagementDate}
            onChange={(e) => set("engagementDate", e.target.value)}
            className="h-9 text-sm"
          />
        </div>
      </div>

      {/* Package vs individual items toggle */}
      <div className="overflow-hidden rounded-xl border border-border/60 dark:border-white/[0.1]">
        <div className="flex border-b border-border/60 dark:border-white/[0.1]">
          <button
            type="button"
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
              usePackage
                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                : "text-muted-foreground hover:bg-muted/40"
            }`}
            onClick={() => setUsePackage(true)}
          >
            <Layers className="mr-1.5 inline size-3.5" />
            Use a package
          </button>
          <button
            type="button"
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
              !usePackage
                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                : "text-muted-foreground hover:bg-muted/40"
            }`}
            onClick={() => setUsePackage(false)}
          >
            <LayoutGrid className="mr-1.5 inline size-3.5" />
            Pick services
          </button>
        </div>

        <div className="p-3">
          {usePackage ? (
            <div className="space-y-2">
              {packages.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No packages yet — create one in the Packages tab.
                </p>
              ) : (
                packages.map((pkg: any) => {
                  const pkgTotal =
                    pkg.lines?.reduce(
                      (s: number, l: any) =>
                        s + (l.customFee ?? l.catalogueItem?.defaultFee ?? 0),
                      0,
                    ) ?? 0;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                        form.packageId === pkg.id
                          ? "border-indigo-400 bg-indigo-50 dark:border-indigo-500/60 dark:bg-indigo-500/10"
                          : "border-border/60 hover:border-indigo-300 dark:border-white/10 dark:hover:border-indigo-500/40"
                      }`}
                      onClick={() => set("packageId", pkg.id)}
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-foreground">
                          {pkg.name}
                        </p>
                        <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                          ${pkgTotal.toLocaleString()}
                        </span>
                      </div>
                      {pkg.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {pkg.description}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {pkg.lines?.length ?? 0} service
                        {(pkg.lines?.length ?? 0) !== 1 ? "s" : ""} included
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="max-h-[200px] overflow-y-auto space-y-0.5">
              {catalogueItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No services in catalogue.
                </p>
              ) : (
                catalogueItems.map((item: any) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                      selectedItemIds.has(item.id)
                        ? "bg-indigo-50/60 dark:bg-indigo-500/[0.05]"
                        : "hover:bg-muted/40"
                    }`}
                    onClick={() => toggleItem(item.id)}
                  >
                    {selectedItemIds.has(item.id) ? (
                      <CheckSquare className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <Square className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="flex-1 text-sm text-foreground">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                      ${(item.defaultFee ?? 0).toLocaleString()}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Agreed fee */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Agreed fee (AUD)</Label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              type="number"
              min="0"
              placeholder={
                calculatedFee > 0
                  ? `Suggested: $${calculatedFee.toLocaleString()}`
                  : "0.00"
              }
              value={form.totalAgreedFee}
              onChange={(e) => set("totalAgreedFee", e.target.value)}
            />
          </div>
          {calculatedFee > 0 && !form.totalAgreedFee && (
            <button
              type="button"
              className="text-[11px] text-indigo-600 hover:underline dark:text-indigo-400"
              onClick={() => set("totalAgreedFee", String(calculatedFee))}
            >
              Use calculated: ${calculatedFee.toLocaleString()}
            </button>
          )}
        </div>
        <div className="space-y-1.5">
          <Label>Internal notes</Label>
          <Input
            placeholder="Any notes about this engagement..."
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-border/40 pt-4 dark:border-white/[0.08]">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          className="bg-indigo-600 text-white hover:bg-indigo-700"
          disabled={loading || !form.entityId}
          onClick={() =>
            onSave({
              entityId: form.entityId,
              packageId: usePackage ? form.packageId || undefined : undefined,
              status: form.status,
              engagementDate: form.engagementDate || undefined,
              totalAgreedFee: form.totalAgreedFee
                ? parseFloat(form.totalAgreedFee)
                : calculatedFee || undefined,
              notes: form.notes.trim() || undefined,
              ...(!usePackage && selectedItemIds.size > 0
                ? { itemIds: [...selectedItemIds] }
                : {}),
            })
          }
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            "Create engagement"
          )}
        </Button>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function ServiceCatalogueSection() {
  const [activeTab, setActiveTab] = useState("catalogue");
  const [addMode, setAddMode] = useState<AddMode>(null);
  const [q, setQ] = useState("");
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { data: rawItems = [] } = useServiceCatalogueItems() as {
    data: any[];
  };
  const { data: packages = [] } = useServicePackages() as { data: any[] };
  const { data: engagements = [] } = useServiceEngagements() as {
    data: any[];
  };
  const { data: entitiesData } = useCrmEntities();
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);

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
  const mutations = useServiceMutations();

  const items = useMemo(() => {
    if (!q.trim()) return rawItems;
    const lq = q.toLowerCase();
    return rawItems.filter(
      (i: any) =>
        i.name?.toLowerCase().includes(lq) ||
        i.category?.toLowerCase().includes(lq),
    );
  }, [rawItems, q]);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 2500);
  };

  const handleSaveCatalogue = async (data: any) => {
    try {
      await mutations.createItem.mutateAsync(data);
      setAddMode(null);
      showToast("success", "Service added to catalogue.");
    } catch {
      showToast("error", "Failed to save service.");
    }
  };

  const handleSavePackage = async (data: any) => {
    try {
      await mutations.createPackage.mutateAsync(data);
      setAddMode(null);
      showToast("success", "Package created.");
    } catch {
      showToast("error", "Failed to create package.");
    }
  };

  const handleSaveEngagement = async (data: any) => {
    try {
      await mutations.createEngagement.mutateAsync(data);
      setAddMode(null);
      showToast("success", "Engagement created.");
    } catch {
      showToast("error", "Failed to create engagement.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Services
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Catalogue → Packages → Client Engagements
          </p>
        </div>
        <Button
          onClick={() => setAddMode(activeTab as AddMode)}
          className="gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
        >
          <Plus className="size-4" />
          {activeTab === "catalogue"
            ? "Add service"
            : activeTab === "packages"
              ? "New package"
              : "New engagement"}
        </Button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full"
      >
        <TabsList className="h-11 bg-muted/40 p-1 dark:bg-slate-900/60">
          <TabsTrigger value="catalogue" className="gap-2 text-sm">
            <LayoutGrid className="size-4" />
            Catalogue
            <span className="ml-1 rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow-sm">
              {rawItems.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="packages" className="gap-2 text-sm">
            <Layers className="size-4" />
            Packages
            <span className="ml-1 rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow-sm">
              {packages.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="engagements" className="gap-2 text-sm">
            <FileCheck className="size-4" />
            Engagements
            <span className="ml-1 rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow-sm">
              {engagements.length}
            </span>
          </TabsTrigger>
        </TabsList>

        {/* ── Catalogue ── */}
        <TabsContent value="catalogue" className="mt-5 space-y-4">
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-9 text-sm"
              placeholder="Search services…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 py-16 text-center dark:border-white/[0.1]">
              <Package
                className="mb-3 size-10 text-muted-foreground/50"
                strokeWidth={1.25}
              />
              <p className="font-medium text-foreground">No services yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first service to start building packages.
              </p>
              <Button
                className="mt-4 gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
                onClick={() => setAddMode("catalogue")}
              >
                <Plus className="size-4" /> Add first service
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item: any) => (
                <div
                  key={item.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card p-5 shadow-sm transition-all hover:shadow-md dark:border-white/10 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="shrink-0 rounded-xl bg-indigo-50 p-2.5 dark:bg-indigo-500/10">
                        <Package className="size-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      {item.amlDesignatedService && (
                        <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                          <ShieldAlert className="size-3" /> AML
                        </span>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        item.isActive !== false
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {item.isActive !== false ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="mt-3 flex-1">
                    <h3 className="font-semibold leading-tight text-foreground">
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-border/50 pt-3.5 dark:border-white/[0.07]">
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        {item.category || "Uncategorized"}
                      </p>
                      <p className="text-xl font-bold leading-tight text-indigo-600 dark:text-indigo-400">
                        ${(item.defaultFee ?? 0).toLocaleString()}
                      </p>
                      {item.billingFrequency &&
                        item.billingFrequency !== "ONCE" && (
                          <p className="text-[10px] text-muted-foreground">
                            {BILLING_FREQUENCIES.find(
                              (f) => f.value === item.billingFrequency,
                            )?.label ?? item.billingFrequency}
                          </p>
                        )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Packages ── */}
        <TabsContent value="packages" className="mt-5 space-y-4">
          {packages.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 py-16 text-center dark:border-white/[0.1]">
              <Layers
                className="mb-3 size-10 text-muted-foreground/50"
                strokeWidth={1.25}
              />
              <p className="font-medium text-foreground">No packages yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Bundle services into packages for faster client engagement.
              </p>
              <Button
                className="mt-4 gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
                onClick={() => setAddMode("packages")}
              >
                <Plus className="size-4" /> Create first package
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {packages.map((pkg: any) => {
                const totalFee =
                  pkg.lines?.reduce(
                    (sum: number, l: any) =>
                      sum +
                      (l.customFee ?? l.catalogueItem?.defaultFee ?? 0),
                    0,
                  ) ?? 0;
                const mandatoryCount =
                  pkg.lines?.filter((l: any) => !l.isOptional).length ?? 0;
                const optionalCount =
                  pkg.lines?.filter((l: any) => l.isOptional).length ?? 0;
                return (
                  <div
                    key={pkg.id}
                    className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm dark:border-white/10 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="shrink-0 rounded-xl bg-violet-50 p-2.5 dark:bg-violet-500/10">
                          <Layers className="size-4 text-violet-600 dark:text-violet-400" />
                        </div>
                        <div>
                          <h3 className="font-bold leading-tight text-foreground">
                            {pkg.name}
                          </h3>
                          {pkg.description && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {pkg.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
                          ${totalFee.toLocaleString()}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          total
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        {mandatoryCount} service
                        {mandatoryCount !== 1 ? "s" : ""}
                        {optionalCount > 0 ? ` + ${optionalCount} optional` : ""}
                      </p>
                      {pkg.lines?.slice(0, 4).map((line: any) => (
                        <div
                          key={line.id}
                          className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 dark:bg-white/[0.04]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-foreground">
                              {line.catalogueItem?.name ?? "Service"}
                            </span>
                            {line.isOptional && (
                              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] italic text-muted-foreground">
                                optional
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                            $
                            {(
                              (line.customFee ??
                                line.catalogueItem?.defaultFee) ?? 0
                            ).toLocaleString()}
                          </span>
                        </div>
                      ))}
                      {(pkg.lines?.length ?? 0) > 4 && (
                        <p className="px-3 text-[11px] text-muted-foreground">
                          + {pkg.lines.length - 4} more
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── Engagements ── */}
        <TabsContent value="engagements" className="mt-5">
          {engagements.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 py-16 text-center dark:border-white/[0.1]">
              <FileCheck
                className="mb-3 size-10 text-muted-foreground/50"
                strokeWidth={1.25}
              />
              <p className="font-medium text-foreground">No engagements yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Link a service or package to a client entity.
              </p>
              <Button
                className="mt-4 gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
                onClick={() => setAddMode("engagements")}
              >
                <Plus className="size-4" /> Create engagement
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
              <table className="w-full text-sm">
                <thead className="border-b border-border/60 bg-muted/60 dark:border-white/[0.08] dark:bg-slate-900/60">
                  <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3.5">Client / Entity</th>
                    <th className="px-5 py-3.5">Package</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Agreed fee</th>
                    <th className="px-5 py-3.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 dark:divide-white/[0.05]">
                  {engagements.map((eng: any) => (
                    <tr
                      key={eng.id}
                      className="bg-card transition-colors hover:bg-muted/30 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                            {(
                              eng.entity?.entityName ??
                              eng.crmLead?.title ??
                              "?"
                            )
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium leading-tight text-foreground">
                              {eng.entity?.entityName ||
                                eng.crmLead?.title ||
                                "Unknown"}
                            </p>
                            <p className="text-[10px] uppercase text-muted-foreground">
                              {eng.entityId
                                ? (eng.entity?.entityType?.replace(
                                    /_/g,
                                    " ",
                                  ) ?? "Entity")
                                : "Lead"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted-foreground">
                        {eng.package?.name ?? "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                            eng.status === "ACTIVE"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : eng.status === "DRAFT"
                                ? "bg-sky-500/15 text-sky-700 dark:text-sky-400"
                                : eng.status === "COMPLETED"
                                  ? "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400"
                                  : "bg-red-500/10 text-red-600 dark:text-red-400",
                          )}
                        >
                          {eng.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-indigo-600 dark:text-indigo-400">
                        {eng.totalAgreedFee != null
                          ? `$${eng.totalAgreedFee.toLocaleString()}`
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-muted-foreground">
                        {eng.engagementDate
                          ? new Date(eng.engagementDate).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Modals ── */}
      <CrmModalShell
        open={addMode === "catalogue"}
        onClose={() => setAddMode(null)}
        title="Add service to catalogue"
        subtitle="Define a service your firm offers. Add it to packages and client engagements."
        maxWidth="max-w-2xl"
      >
        {addMode === "catalogue" && (
          <CatalogueItemForm
            onSave={handleSaveCatalogue}
            onCancel={() => setAddMode(null)}
            loading={mutations.createItem.isPending}
          />
        )}
      </CrmModalShell>

      <CrmModalShell
        open={addMode === "packages"}
        onClose={() => setAddMode(null)}
        title="Create service package"
        subtitle="Bundle catalogue services into a named package for faster client engagement."
        maxWidth="max-w-2xl"
      >
        {addMode === "packages" && (
          <PackageForm
            catalogueItems={rawItems}
            onSave={handleSavePackage}
            onCancel={() => setAddMode(null)}
            loading={mutations.createPackage.isPending}
          />
        )}
      </CrmModalShell>

      <CrmModalShell
        open={addMode === "engagements"}
        onClose={() => setAddMode(null)}
        title="Create client engagement"
        subtitle="Link a client entity to a service package or individual services."
        maxWidth="max-w-2xl"
      >
        {addMode === "engagements" && (
          <EngagementForm
            catalogueItems={rawItems}
            packages={packages}
            entityClientGroups={entityClientGroups}
            onSave={handleSaveEngagement}
            onCancel={() => setAddMode(null)}
            loading={mutations.createEngagement.isPending}
          />
        )}
      </CrmModalShell>

      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-900/30 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-900/30 dark:text-red-300"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
