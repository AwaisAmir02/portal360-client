"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useCrmHubPreferences, useCrmMutations, useCrmSettings } from "@/hooks/crm/use-crm";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { CRM_LEAD_STATUSES, type CrmLeadStatus } from "@/hooks/use-crm-leads";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  DEFAULT_CLIENT_TIERS,
  DEFAULT_CLIENT_TYPES,
  clientTierOptionsFromHubPrefs,
  clientTypeOptionsFromHubPrefs,
} from "@/lib/crm/options";
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Filter,
  GitBranch,
  GripVertical,
  Lock,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tags,
  Trash2,
  X,
} from "lucide-react";

export type CrmSettingsPanelLayout = "sidebar" | "compact";

type TagListEditorProps = {
  title: string;
  hint: string;
  tags: string[];
  setTags: Dispatch<SetStateAction<string[]>>;
  draft: string;
  setDraft: Dispatch<SetStateAction<string>>;
  draftPlaceholder: string;
  onSave: () => void;
  onReset: () => void;
  savePending: boolean;
  saveLabel: string;
};

function SettingsBlock({
  title,
  description,
  children,
  icon: Icon,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  icon?: typeof SlidersHorizontal;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-background/80 p-5 shadow-sm dark:border-white/10 dark:bg-slate-950/45 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        {Icon ? (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
            <Icon className="size-4" />
          </div>
        ) : null}
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">{title}</h3>
          {description ? (
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      {children}
    </div>
  );
}

function TagListEditor({
  title,
  hint,
  tags,
  setTags,
  draft,
  setDraft,
  draftPlaceholder,
  onSave,
  onReset,
  savePending,
  saveLabel,
}: TagListEditorProps) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/70 p-5 dark:border-white/10 dark:bg-slate-950/40">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-300">
          <Tags className="size-4" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-foreground">{title}</h4>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
        </div>
      </div>

      <div className="mb-4 flex min-h-10 flex-wrap gap-2">
        {tags.length === 0 ? (
          <span className="rounded-xl border border-dashed border-border/70 px-3 py-2 text-xs italic text-muted-foreground dark:border-white/10">
            None — add below
          </span>
        ) : (
          tags.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200"
            >
              {t}
              <button
                type="button"
                className="rounded-full p-0.5 text-indigo-700/70 transition hover:bg-indigo-500/15 hover:text-indigo-900 dark:text-indigo-200/70 dark:hover:text-white"
                onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                aria-label={`Remove ${t}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={draftPlaceholder}
          className="h-10 rounded-xl sm:max-w-[260px]"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-10 shrink-0 rounded-xl"
          onClick={() => {
            const v = draft.trim();
            if (!v) return;
            setTags((prev) => (prev.includes(v) ? prev : [...prev, v]));
            setDraft("");
          }}
        >
          <Plus className="mr-2 size-4" />
          Add
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border/50 pt-4 dark:border-white/10">
        <Button
          type="button"
          size="sm"
          className="h-10 rounded-xl bg-indigo-600 px-4 hover:bg-indigo-700"
          onClick={onSave}
          disabled={savePending}
        >
          <Save className="mr-2 size-4" />
          {savePending ? "Saving…" : saveLabel}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-10 rounded-xl"
          onClick={onReset}
          disabled={savePending}
        >
          <RotateCcw className="mr-2 size-4" />
          Reset
        </Button>
      </div>
    </div>
  );
}

export function CrmSettingsPanel({
  layout: _layout = "sidebar",
}: {
  layout?: CrmSettingsPanelLayout;
}) {
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";

  const [settingsTab, setSettingsTab] = useState<"fields" | "protected" | "filters" | "pipeline">("fields");
  const { customFields, savedFilters } = useCrmSettings();
  const { data: hubPrefs } = useCrmHubPreferences();

  const {
    createCustomField,
    createSavedFilter,
    deleteCustomField,
    patchHubPreferences,
    upsertProtectedFieldPolicy,
  } = useCrmMutations();

  const customFieldsRows = (customFields.data ?? []) as Array<{
    id: string;
    name: string;
    label: string;
    attachTo: string;
    isMasked?: boolean;
  }>;

  const savedFilterRows = (savedFilters.data ?? []) as Array<{
    id: string;
    name: string;
  }>;

  const DEFAULT_LABELS: Record<CrmLeadStatus, string> = {
    NEW: "New",
    CONTACTED: "Contacted",
    QUALIFIED: "Qualified",
    PROPOSAL: "Proposal",
    NEGOTIATION: "Negotiation",
    CLOSED_WON: "Closed Won",
    CLOSED_LOST: "Closed Lost",
  };

  const [label, setLabel] = useState("");
  const [filterName, setFilterName] = useState("");
  const [attachTo, setAttachTo] = useState<"ENTITY" | "CONTACT" | "LEAD" | "CLIENT_RECORD">("ENTITY");
  const [fieldType, setFieldType] = useState<"TEXT" | "NUMBER" | "DROPDOWN" | "BOOLEAN">("TEXT");
  const [fieldMarkSensitive, setFieldMarkSensitive] = useState(false);
  const [dropdownOptions, setDropdownOptions] = useState<string[]>([]);
  const [dropdownOptionDraft, setDropdownOptionDraft] = useState("");

  const [protLabel, setProtLabel] = useState("");
  const [protAttachTo, setProtAttachTo] = useState<"ENTITY" | "CONTACT" | "LEAD" | "CLIENT_RECORD">("CLIENT_RECORD");
  const [protType, setProtType] = useState<"TEXT" | "NUMBER" | "DROPDOWN">("TEXT");
  const [protPassword, setProtPassword] = useState("");
  const [showProtPassword, setShowProtPassword] = useState(false);
  const [protBusy, setProtBusy] = useState(false);
  const [fieldToDelete, setFieldToDelete] = useState<{ id: string; label: string } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const [leadOrderDraft, setLeadOrderDraft] = useState<CrmLeadStatus[]>(() => [...CRM_LEAD_STATUSES]);
  const [leadLabelsDraft, setLeadLabelsDraft] = useState<Partial<Record<CrmLeadStatus, string>>>({});

  const [tierDraft, setTierDraft] = useState<string[]>(() => [...DEFAULT_CLIENT_TIERS]);
  const [tierNew, setTierNew] = useState("");
  const [typeDraft, setTypeDraft] = useState<string[]>(() => [...DEFAULT_CLIENT_TYPES]);
  const [typeNew, setTypeNew] = useState("");

  useEffect(() => {
    const prefs = hubPrefs as Record<string, unknown> | undefined;
    const rawOrder = prefs?.leadStageOrder;

    let ordered: CrmLeadStatus[] = [];

    if (Array.isArray(rawOrder) && rawOrder.length) {
      ordered = rawOrder.filter((x): x is CrmLeadStatus => CRM_LEAD_STATUSES.includes(x as CrmLeadStatus));
    } else if (typeof rawOrder === "string" && rawOrder.trim()) {
      ordered = rawOrder
        .split(",")
        .map((s) => s.trim().toUpperCase() as CrmLeadStatus)
        .filter((x) => CRM_LEAD_STATUSES.includes(x));
    }

    const seen = new Set(ordered);
    const nextLeadOrderDraft = [...ordered, ...CRM_LEAD_STATUSES.filter((s) => !seen.has(s))];

    const rawLabels = prefs?.leadStageLabels;
    let nextLeadLabelsDraft: Partial<Record<CrmLeadStatus, string>> | null = null;

    if (rawLabels && typeof rawLabels === "object" && !Array.isArray(rawLabels)) {
      const labels: Partial<Record<CrmLeadStatus, string>> = {};
      for (const k of CRM_LEAD_STATUSES) {
        const v = (rawLabels as Record<string, unknown>)[k];
        if (typeof v === "string") labels[k] = v;
      }
      nextLeadLabelsDraft = labels;
    }

    const nextTiers = clientTierOptionsFromHubPrefs(hubPrefs);
    const nextTypes = clientTypeOptionsFromHubPrefs(hubPrefs);

    queueMicrotask(() => {
      setLeadOrderDraft(nextLeadOrderDraft);
      if (nextLeadLabelsDraft) setLeadLabelsDraft(nextLeadLabelsDraft);
      setTierDraft(nextTiers);
      setTypeDraft(nextTypes);
    });
  }, [hubPrefs]);

  const moveStage = (idx: number, dir: -1 | 1) => {
    setLeadOrderDraft((prev) => {
      const next = [...prev];
      const target = idx + dir;

      if (target < 0 || target >= next.length) return prev;

      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  function attachToLabel(a: string) {
    switch (a) {
      case "ENTITY":
        return "Entity";
      case "CONTACT":
        return "Contact";
      case "LEAD":
        return "Lead";
      case "CLIENT_RECORD":
        return "Client record";
      default:
        return a;
    }
  }

  const tabs = useMemo(
    () => [
      {
        id: "fields" as const,
        label: "Custom fields",
        desc: "Extra fields on entities, contacts, leads, and client records. Client tiers and types power Add Client forms.",
        icon: SlidersHorizontal,
      },
      {
        id: "protected" as const,
        label: "Protected fields",
        desc: "Client record fields locked behind a password — values stay hidden until staff enter the correct key.",
        icon: ShieldCheck,
      },
      {
        id: "filters" as const,
        label: "Saved filters",
        desc: "Create reusable presets for CRM entity lists.",
        icon: Filter,
      },
      ...(isStaff
        ? [
          {
            id: "pipeline" as const,
            label: "Lead pipeline",
            desc: "Control Kanban board stage order and labels across your firm.",
            icon: GitBranch,
          },
        ]
        : []),
    ],
    [isStaff],
  );

  const activeTabMeta = tabs.find((t) => t.id === settingsTab);

  if (!isStaff) {
    return (
      <Card className="rounded-2xl border-border/60 shadow-sm dark:border-white/10">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          CRM settings are available to firm staff only.
        </CardContent>
      </Card>
    );
  }

  const renderPanelBody = () => (
    <>
      {settingsTab === "fields" ? (
        <div className="space-y-6">
          <SettingsBlock
            title="Add custom field"
            description="Create CRM fields for entities, contacts, leads, or client records."
            icon={SlidersHorizontal}
          >
            <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
              <div className="space-y-2 lg:col-span-5">
                <Label htmlFor="crm-cf-label" className="text-xs font-semibold text-muted-foreground">
                  Field label
                </Label>
                <Input
                  id="crm-cf-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="h-11 rounded-xl"
                  placeholder="e.g. ASIC agent"
                />
              </div>

              <div className="space-y-2 lg:col-span-3">
                <Label htmlFor="crm-cf-attach" className="text-xs font-semibold text-muted-foreground">
                  Applies to
                </Label>
                <SelectField
                  id="crm-cf-attach"
                  className="h-11 rounded-xl"
                  value={attachTo}
                  onChange={(e) => setAttachTo(e.target.value as typeof attachTo)}
                >
                  <option value="ENTITY">Entity</option>
                  <option value="CONTACT">Contact</option>
                  <option value="LEAD">Lead</option>
                  <option value="CLIENT_RECORD">Client record</option>
                </SelectField>
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label htmlFor="crm-cf-type" className="text-xs font-semibold text-muted-foreground">
                  Type
                </Label>
                <SelectField
                  id="crm-cf-type"
                  className="h-11 rounded-xl"
                  value={fieldType}
                  onChange={(e) => {
                    setFieldType(e.target.value as typeof fieldType);
                    if (e.target.value !== "DROPDOWN") {
                      setDropdownOptions([]);
                      setDropdownOptionDraft("");
                    }
                  }}
                >
                  <option value="TEXT">Text</option>
                  <option value="NUMBER">Number</option>
                  <option value="DROPDOWN">Dropdown</option>
                </SelectField>
              </div>

              <div className="lg:col-span-2">
                <Button
                  className="h-11 w-full rounded-xl bg-indigo-600 hover:bg-indigo-700"
                  disabled={label.trim().length < 2 || createCustomField.isPending || (fieldType === "DROPDOWN" && dropdownOptions.length === 0)}
                  onClick={() =>
                    createCustomField.mutate(
                      {
                        attachTo,
                        name: label.toLowerCase().replace(/\s+/g, "_"),
                        label,
                        type: fieldType,
                        isMasked: fieldMarkSensitive,
                        ...(fieldType === "DROPDOWN" && { options: dropdownOptions }),
                      },
                      {
                        onSuccess: () => {
                          setToast("Custom field added.");
                          setLabel("");
                          setFieldMarkSensitive(false);
                          setDropdownOptions([]);
                          setDropdownOptionDraft("");
                          setTimeout(() => setToast(null), 1800);
                        },
                      },
                    )
                  }
                >
                  <Plus className="mr-2 size-4" />
                  {createCustomField.isPending ? "Adding…" : "Add field"}
                </Button>
              </div>
            </div>

            {fieldType === "DROPDOWN" && (
              <div className="mt-6 rounded-2xl border border-border/60 bg-card/40 p-5 dark:border-white/10">
                <div className="mb-4 flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-300">
                    <Tags className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground">Dropdown options</h4>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">Add the options that will appear in this dropdown field.</p>
                  </div>
                </div>

                <div className="mb-4 flex min-h-10 flex-wrap gap-2">
                  {dropdownOptions.length === 0 ? (
                    <span className="rounded-xl border border-dashed border-border/70 px-3 py-2 text-xs italic text-muted-foreground dark:border-white/10">
                      No options — add below
                    </span>
                  ) : (
                    dropdownOptions.map((opt) => (
                      <span
                        key={opt}
                        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200"
                      >
                        {opt}
                        <button
                          type="button"
                          className="rounded-full p-0.5 text-indigo-700/70 transition hover:bg-indigo-500/15 hover:text-indigo-900 dark:text-indigo-200/70 dark:hover:text-white"
                          onClick={() => setDropdownOptions((prev) => prev.filter((x) => x !== opt))}
                          aria-label={`Remove ${opt}`}
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    value={dropdownOptionDraft}
                    onChange={(e) => setDropdownOptionDraft(e.target.value)}
                    placeholder="e.g. Premium"
                    className="h-10 rounded-xl sm:max-w-[260px]"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const v = dropdownOptionDraft.trim();
                        if (v && !dropdownOptions.includes(v)) {
                          setDropdownOptions((prev) => [...prev, v]);
                          setDropdownOptionDraft("");
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-10 shrink-0 rounded-xl"
                    onClick={() => {
                      const v = dropdownOptionDraft.trim();
                      if (v && !dropdownOptions.includes(v)) {
                        setDropdownOptions((prev) => [...prev, v]);
                        setDropdownOptionDraft("");
                      }
                    }}
                  >
                    <Plus className="mr-2 size-4" />
                    Add option
                  </Button>
                </div>
              </div>
            )}

            {/* <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-muted/25 px-3 py-3 text-xs font-medium text-muted-foreground dark:border-white/10">
              <input
                type="checkbox"
                className="size-4 rounded border-border"
                checked={fieldMarkSensitive}
                onChange={(e) => setFieldMarkSensitive(e.target.checked)}
              />
              Sensitive field — mask in UI where supported
            </label> */}
          </SettingsBlock>

          <SettingsBlock
            title="Your custom fields"
            description="Review fields already configured for this CRM workspace."
            icon={Sparkles}
          >
            {customFieldsRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-4 py-10 text-center dark:border-white/10">
                <p className="text-sm font-semibold text-foreground">No custom fields yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Add your first CRM field above.</p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
                <ul className="divide-y divide-border/50 dark:divide-white/10">
                  {customFieldsRows.map((f) => (
                    <li
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-3 bg-card/40 px-4 py-3"
                    >
                      <div className="flex flex-1 flex-col gap-1 min-w-0">
                        <span className="text-sm font-bold text-foreground truncate">{f.label}</span>
                        <span className="text-[11px] text-muted-foreground truncate">
                          Field name: <code className="font-mono text-[10px]">{f.name}</code>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                          {attachToLabel(f.attachTo)}
                        </span>
                        {/* <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete field "${f.label}"? This action cannot be undone.`)) {
                              deleteCustomField.mutate(f.id, {
                                onSuccess: () => {
                                  setToast("Field deleted successfully.");
                                  setTimeout(() => setToast(null), 1800);
                                },
                                onError: () => {
                                  setToast("Failed to delete field.");
                                  setTimeout(() => setToast(null), 2200);
                                },
                              });
                            }
                          }}
                          disabled={deleteCustomField.isPending}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600/70 transition hover:bg-red-500/10 hover:text-red-700 disabled:opacity-50 dark:text-red-400/70 dark:hover:text-red-300"
                          aria-label={`Delete field ${f.label}`}
                          title="Delete this field"
                        >
                          <Trash2 className="size-4" />
                        </button> */}

                        <button
                          type="button"
                          onClick={() => setFieldToDelete({ id: f.id, label: f.label })}
                          disabled={deleteCustomField.isPending}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600/70 transition hover:bg-red-500/10 hover:text-red-700 disabled:opacity-50 dark:text-red-400/70 dark:hover:text-red-300"
                          aria-label={`Delete field ${f.label}`}
                          title="Delete this field"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {fieldToDelete && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4 backdrop-blur-xs animate-in fade-in duration-200">
                {/* Modal Box */}
                <div className="w-full max-w-sm scale-in-95 rounded-2xl border border-border/80 bg-background p-5 shadow-xl transition-all dark:border-white/10 animate-in duration-200">
                  <h3 className="text-sm font-bold text-foreground dark:text-white">
                    Delete Custom Field?
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Are you sure you want to delete <span className="font-semibold text-foreground dark:text-white">"{fieldToDelete.label}"</span>? This action is permanent and cannot be undone.
                  </p>

                  {/* Action CTA Buttons */}
                  <div className="mt-5 flex items-center justify-end gap-2 border-t border-border/40 pt-3 dark:border-white/5">
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-8 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:bg-muted/50"
                      onClick={() => setFieldToDelete(null)}
                      disabled={deleteCustomField.isPending}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      className="h-8 rounded-lg bg-destructive px-3 text-xs font-semibold text-destructive-foreground shadow-sm hover:bg-destructive/90 disabled:opacity-50"
                      disabled={deleteCustomField.isPending}
                      onClick={() => {
                        deleteCustomField.mutate(fieldToDelete.id, {
                          onSuccess: () => {
                            setToast("Field deleted successfully.");
                            setTimeout(() => setToast(null), 1800);
                            setFieldToDelete(null); // Close modal on success
                          },
                          onError: () => {
                            setToast("Failed to delete field.");
                            setTimeout(() => setToast(null), 2200);
                            setFieldToDelete(null);
                          },
                        });
                      }}
                    >
                      {deleteCustomField.isPending ? "Deleting..." : "Delete Field"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </SettingsBlock>

          <div className="grid gap-5 lg:grid-cols-2">
            <TagListEditor
              title="Client tiers"
              hint="Dropdown options when adding or editing a client."
              tags={tierDraft}
              setTags={setTierDraft}
              draft={tierNew}
              setDraft={setTierNew}
              draftPlaceholder="e.g. Gold"
              savePending={patchHubPreferences.isPending}
              saveLabel="Save tiers"
              onSave={() =>
                patchHubPreferences.mutate(
                  { clientTierOptions: Array.from(new Set(tierDraft.map((x) => x.trim()).filter(Boolean))) },
                  {
                    onSuccess: () => {
                      setToast("Client tiers updated.");
                      setTimeout(() => setToast(null), 1800);
                    },
                  },
                )
              }
              onReset={() => setTierDraft([...DEFAULT_CLIENT_TIERS])}
            />

            <TagListEditor
              title="Client types"
              hint="Client type dropdown in client forms."
              tags={typeDraft}
              setTags={setTypeDraft}
              draft={typeNew}
              setDraft={setTypeNew}
              draftPlaceholder="e.g. Trust group"
              savePending={patchHubPreferences.isPending}
              saveLabel="Save types"
              onSave={() =>
                patchHubPreferences.mutate(
                  { clientTypeOptions: Array.from(new Set(typeDraft.map((x) => x.trim()).filter(Boolean))) },
                  {
                    onSuccess: () => {
                      setToast("Client types updated.");
                      setTimeout(() => setToast(null), 1800);
                    },
                  },
                )
              }
              onReset={() => setTypeDraft([...DEFAULT_CLIENT_TYPES])}
            />
          </div>
        </div>
      ) : null}

      {settingsTab === "protected" ? (
        <div className="space-y-6">
          <SettingsBlock
            title="Create protected field"
            description="Add a field to any CRM module that is locked behind a password. Staff must enter the correct key to view the stored value."
            icon={ShieldCheck}
          >
            <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
              <div className="space-y-2 lg:col-span-4">
                <Label htmlFor="prot-cf-label" className="text-xs font-semibold text-muted-foreground">
                  Field label
                </Label>
                <Input
                  id="prot-cf-label"
                  value={protLabel}
                  onChange={(e) => setProtLabel(e.target.value)}
                  className="h-11 rounded-xl"
                  placeholder="e.g. Tax File Number"
                />
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label htmlFor="prot-cf-attach" className="text-xs font-semibold text-muted-foreground">
                  Module
                </Label>
                <SelectField
                  id="prot-cf-attach"
                  className="h-11 rounded-xl"
                  value={protAttachTo}
                  onChange={(e) => setProtAttachTo(e.target.value as typeof protAttachTo)}
                >
                  <option value="ENTITY">Entity</option>
                  <option value="CONTACT">Contact</option>
                  <option value="LEAD">Lead</option>
                  <option value="CLIENT_RECORD">Client record</option>
                </SelectField>
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label htmlFor="prot-cf-type" className="text-xs font-semibold text-muted-foreground">
                  Type
                </Label>
                <SelectField
                  id="prot-cf-type"
                  className="h-11 rounded-xl"
                  value={protType}
                  onChange={(e) => setProtType(e.target.value as typeof protType)}
                >
                  <option value="TEXT">Text</option>
                  <option value="NUMBER">Number</option>
                  <option value="DROPDOWN">Dropdown</option>
                </SelectField>
              </div>

              <div className="space-y-2 lg:col-span-2">
                <Label htmlFor="prot-cf-password" className="text-xs font-semibold text-muted-foreground">
                  Field password
                </Label>
                <div className="relative flex items-center">
                  <Input
                    id="prot-cf-password"
                    type={showProtPassword ? "text" : "password"}
                    value={protPassword}
                    onChange={(e) => setProtPassword(e.target.value)}
                    className="h-11 rounded-xl pr-10"
                    placeholder="Set password"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowProtPassword((v) => !v)}
                    className="absolute right-3 text-muted-foreground/50 hover:text-indigo-600 transition"
                  >
                    {showProtPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-2">
                <Button
                  className="h-11 w-full rounded-xl bg-indigo-600 hover:bg-indigo-700"
                  disabled={protLabel.trim().length < 2 || protPassword.trim().length < 4 || protBusy}
                  onClick={() => {
                    const name = protLabel.toLowerCase().replace(/\s+/g, "_");
                    setProtBusy(true);
                    createCustomField.mutate(
                      {
                        attachTo: protAttachTo,
                        name,
                        label: protLabel,
                        type: protType,
                        isMasked: true,
                      },
                      {
                        onSuccess: (result) => {
                          const fieldKey = (result as { name?: string } | null)?.name ?? name;
                          upsertProtectedFieldPolicy.mutate(
                            { fieldKey, attachTo: protAttachTo, password: protPassword },
                            {
                              onSuccess: () => {
                                setToast("Protected field created.");
                                setProtLabel("");
                                setProtPassword("");
                                setShowProtPassword(false);
                                setProtAttachTo("CLIENT_RECORD");
                                setTimeout(() => setToast(null), 1800);
                                setProtBusy(false);
                              },
                              onError: () => {
                                setToast("Field created but password could not be saved.");
                                setTimeout(() => setToast(null), 2500);
                                setProtBusy(false);
                              },
                            },
                          );
                        },
                        onError: () => {
                          setToast("Could not create protected field.");
                          setTimeout(() => setToast(null), 2200);
                          setProtBusy(false);
                        },
                      },
                    );
                  }}
                >
                  <Lock className="mr-2 size-4" />
                  {protBusy ? "Creating…" : "Add field"}
                </Button>
              </div>
            </div>

            <p className="mt-4 text-xs text-muted-foreground leading-relaxed rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 dark:border-amber-500/15">
              The password you set here is required whenever staff want to view this field&apos;s value on a client record. Store it securely — it cannot be recovered if lost.
            </p>
          </SettingsBlock>

          <SettingsBlock
            title="Your protected fields"
            description="Client record fields that are hidden behind a password."
            icon={Lock}
          >
            {customFieldsRows.filter((f) => f.isMasked).length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-4 py-10 text-center dark:border-white/10">
                <p className="text-sm font-semibold text-foreground">No protected fields yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Create your first protected field above.</p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
                <ul className="divide-y divide-border/50 dark:divide-white/10">
                  {customFieldsRows.filter((f) => f.isMasked).map((f) => (
                    <li
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-3 bg-card/40 px-4 py-3"
                    >
                      <div className="flex items-center gap-2">
                        <Lock className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span className="text-sm font-bold text-foreground">{f.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          {attachToLabel(f.attachTo)}
                        </span>
                        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          Password protected
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SettingsBlock>
        </div>
      ) : null}

      {settingsTab === "filters" ? (
        <SettingsBlock
          title="Saved filters"
          description="Create quick presets for CRM entity list views."
          icon={Filter}
        >
          <div className="mb-5 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label className="text-xs font-semibold text-muted-foreground">Filter name</Label>
              <Input
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
                className="h-11 rounded-xl"
                placeholder="e.g. Active entities"
              />
            </div>

            <Button
              className="h-11 rounded-xl bg-indigo-600 px-5 hover:bg-indigo-700"
              disabled={filterName.trim().length < 2 || createSavedFilter.isPending}
              onClick={() =>
                createSavedFilter.mutate(
                  { name: filterName, attachTo: "ENTITY", filterJson: { status: "ACTIVE" } },
                  {
                    onSuccess: () => {
                      setToast("Saved filter created.");
                      setFilterName("");
                      setTimeout(() => setToast(null), 1800);
                    },
                  },
                )
              }
            >
              <Save className="mr-2 size-4" />
              {createSavedFilter.isPending ? "Saving…" : "Save filter"}
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
            <ul className="divide-y divide-border/50 dark:divide-white/10">
              {savedFilterRows.length === 0 ? (
                <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No saved filters yet.
                </li>
              ) : (
                savedFilterRows.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 bg-card/40 px-4 py-3">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                      <Bookmark className="size-4" />
                    </div>
                    <span className="font-semibold text-foreground">{f.name}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </SettingsBlock>
      ) : null}

      {settingsTab === "pipeline" && isStaff ? (
        <SettingsBlock
          title="Kanban column order & labels"
          description="Reorder lead stages and rename how they appear on the CRM Kanban board."
          icon={GitBranch}
        >
          <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
            <div className="divide-y divide-border/50 dark:divide-white/10">
              {leadOrderDraft.map((stage, idx) => (
                <div
                  key={stage}
                  className="grid gap-3 bg-card/40 px-4 py-3 md:grid-cols-[auto_170px_minmax(0,1fr)_auto] md:items-center"
                >
                  <GripVertical className="hidden size-4 text-muted-foreground/50 md:block" />

                  <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                    {stage}
                  </span>

                  <Input
                    className="h-10 rounded-xl text-sm"
                    placeholder={DEFAULT_LABELS[stage] ?? stage}
                    value={leadLabelsDraft[stage] ?? ""}
                    onChange={(e) => setLeadLabelsDraft((prev) => ({ ...prev, [stage]: e.target.value }))}
                  />

                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveStage(idx, -1)}
                      className="flex size-9 items-center justify-center rounded-xl border border-border/60 text-muted-foreground transition hover:bg-muted disabled:opacity-30 dark:border-white/10"
                    >
                      <ChevronUp className="size-4" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === leadOrderDraft.length - 1}
                      onClick={() => moveStage(idx, 1)}
                      className="flex size-9 items-center justify-center rounded-xl border border-border/60 text-muted-foreground transition hover:bg-muted disabled:opacity-30 dark:border-white/10"
                    >
                      <ChevronDown className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Button
            className="mt-5 h-11 rounded-xl bg-indigo-600 px-5 hover:bg-indigo-700"
            disabled={patchHubPreferences.isPending}
            onClick={() => {
              const cleanLabels: Partial<Record<CrmLeadStatus, string>> = {};

              for (const k of CRM_LEAD_STATUSES) {
                const v = leadLabelsDraft[k];
                if (v?.trim()) cleanLabels[k] = v.trim();
              }

              patchHubPreferences.mutate(
                { leadStageOrder: leadOrderDraft, leadStageLabels: cleanLabels },
                {
                  onSuccess: () => {
                    setToast("Pipeline settings saved.");
                    setTimeout(() => setToast(null), 1800);
                  },
                  onError: () => {
                    setToast("Could not save pipeline settings.");
                    setTimeout(() => setToast(null), 2200);
                  },
                },
              );
            }}
          >
            <Save className="mr-2 size-4" />
            {patchHubPreferences.isPending ? "Saving…" : "Save pipeline settings"}
          </Button>
        </SettingsBlock>
      ) : null}

    </>
  );

  return (
    <section className="w-full">
      <div className="mb-5 overflow-hidden rounded-2xl border border-border/50 bg-card px-5 py-5 shadow-sm dark:border-white/10 dark:bg-slate-950/80 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <Sparkles className="size-3.5 shrink-0 opacity-80" aria-hidden />
            <span>Firm-wide CRM</span>
          </div>
        </div>
        <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Settings</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Custom fields, list filters, lead pipeline, and how sensitive values are shown.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
        <nav
          className="h-fit rounded-2xl border border-border/50 bg-card/90 p-2 shadow-sm dark:border-white/10 dark:bg-slate-950/70"
          aria-label="CRM settings sections"
        >
          <div className="space-y-1">
            {tabs.map((item) => {
              const active = settingsTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.desc}
                  onClick={() => setSettingsTab(item.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors",
                    active
                      ? "border-indigo-500/25 bg-indigo-500/10 text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground dark:hover:bg-white/[0.04]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg",
                      active
                        ? "bg-indigo-600 text-white"
                        : "bg-muted/80 text-muted-foreground dark:bg-slate-900",
                    )}
                  >
                    <item.icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="min-w-0 overflow-hidden rounded-2xl border border-border/50 bg-card/90 shadow-sm dark:border-white/10 dark:bg-slate-950/70">
          <div className="border-b border-border/50 bg-muted/15 px-4 py-4 dark:border-white/10 sm:px-6">
            <div className="flex items-start gap-3">
              {activeTabMeta ? (
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                  <activeTabMeta.icon className="size-4" />
                </div>
              ) : null}

              <div className="min-w-0">
                <h3 className="text-base font-bold text-foreground sm:text-lg">{activeTabMeta?.label}</h3>
                {activeTabMeta?.desc ? (
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{activeTabMeta.desc}</p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6">{renderPanelBody()}</div>
        </div>
      </div>

      {toast ? (
        <div className="fixed bottom-5 right-5 z-[250] rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-lg backdrop-blur dark:text-emerald-200">
          {toast}
        </div>
      ) : null}
    </section>
  );
}