"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ClipboardList,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCreateWorkflowMutation,
  type CreateWorkflowPayload,
  type WorkflowAutomation,
  type WorkflowTriggerType,
} from "@/hooks/use-workflow-automation";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AutomationCommandPalette, type PaletteItem } from "./automation-command-palette";
import {
  ACTION_DEFS,
  CONDITION_DEFS,
  TRIGGER_DEFS,
  type ActionDef,
} from "./automation-constants";
import {
  WorkflowCanvasNode,
  WorkflowEdge,
  WorkflowEmptyIllustration,
  WorkflowPhaseLabel,
  CANVAS_MAX_W,
} from "./workflow-visual";

type ConditionRow = {
  id: string;
  conditionKey: string;
  operator: string;
  value: string;
};

type ActionRow = {
  id: string;
  actionKey: string;
  label: string;
  config: Record<string, string>;
};

type ManualAutomationBuilderProps = {
  onBack: () => void;
  onCreated: (workflow: WorkflowAutomation) => void;
  /** Default worksheet for new “Create task” actions (e.g. when opened from Task Management). */
  defaultWorksheetName?: string;
};

export type CanvasSelection =
  | { kind: "details" }
  | { kind: "trigger" }
  | { kind: "condition"; id: string }
  | { kind: "action"; id: string };

/** Maps manual builder rows to engine condition format (backend ConditionEvaluator). */
export function mapManualConditionsToEngine(
  rows: ConditionRow[],
): Array<{ type: string; label: string; config: Record<string, unknown> }> {
  const out: Array<{ type: string; label: string; config: Record<string, unknown> }> = [];
  for (const c of rows) {
    const def = CONDITION_DEFS.find((d) => d.key === c.conditionKey);
    const v = c.value.trim();
    const label = def?.label ?? c.conditionKey;
    switch (c.conditionKey) {
      case "email_keywords": {
        const keywords = v.split(/[,]/).map((s) => s.trim()).filter(Boolean);
        if (keywords.length) {
          out.push({ type: "email_contains_keywords", label, config: { keywords } });
        }
        break;
      }
      case "email_sender":
        if (!v) break;
        if (c.operator === "equals") {
          out.push({ type: "email_from_equals", label, config: { q: v } });
        } else {
          out.push({ type: "email_from_contains", label, config: { q: v } });
        }
        break;
      case "email_from_client":
        out.push({
          type: "email_linked_to_crm",
          label,
          config: { wantLinked: v === "yes" ? "yes" : "no" },
        });
        break;
      case "client_crm_status":
        if (v && c.operator === "is") {
          out.push({ type: "client_status_is", label, config: { status: v } });
        }
        break;
      case "client_entity_name":
        if (v) {
          out.push({ type: "client_entity_name_contains", label, config: { contains: v } });
        }
        break;
      case "task_priority":
        if (v && c.operator === "is") {
          out.push({ type: "task_priority_is", label, config: { priority: v } });
        }
        break;
      case "task_status":
        if (v && c.operator === "is") {
          out.push({ type: "task_status_is", label, config: { status: v } });
        }
        break;
      case "worksheet_name":
        if (v) {
          out.push({ type: "worksheet_name_contains", label, config: { contains: v } });
        }
        break;
      case "message_contains": {
        const keywords = v.split(/[,]/).map((s) => s.trim()).filter(Boolean);
        if (keywords.length) {
          out.push({ type: "message_contains_keywords", label, config: { keywords } });
        }
        break;
      }
      default:
        break;
    }
  }
  return out;
}

const POPULAR_TRIGGER_IDS: WorkflowTriggerType[] = [
  "EMAIL_RECEIVED",
  "TASK_STATUS_CHANGED",
  "CLIENT_ADDED",
  "TASK_CREATED",
  "MANUAL",
];

const POPULAR_ACTION_IDS = ["create_task", "create_contact", "create_client_record", "send_email"];

export function ManualAutomationBuilder({
  onBack,
  onCreated,
  defaultWorksheetName,
}: ManualAutomationBuilderProps) {
  const [selectedTrigger, setSelectedTrigger] = React.useState<WorkflowTriggerType | null>(null);
  const [conditions, setConditions] = React.useState<ConditionRow[]>([]);
  const [actions, setActions] = React.useState<ActionRow[]>([]);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [selection, setSelection] = React.useState<CanvasSelection>({ kind: "details" });
  const [palette, setPalette] = React.useState<null | "trigger" | "condition" | "action">(null);

  const condSeq = React.useRef(0);
  const actionSeq = React.useRef(0);

  const createMutation = useCreateWorkflowMutation();
  const triggerDef = TRIGGER_DEFS.find((t) => t.type === selectedTrigger) ?? null;

  const canSave =
    Boolean(selectedTrigger) && name.trim().length > 0 && actions.length > 0;

  const triggerPaletteItems: PaletteItem[] = TRIGGER_DEFS.map((t) => ({
    id: t.type,
    label: t.label,
    description: t.description,
    category: t.category,
    icon: t.icon,
  }));

  const conditionPaletteItems: PaletteItem[] = CONDITION_DEFS.map((d) => {
    let cat = "General";
    if (d.key.startsWith("email")) cat = "Email";
    else if (d.key.startsWith("task") || d.key.startsWith("worksheet")) cat = "Tasks";
    else if (d.key.startsWith("client")) cat = "Clients";
    else if (d.key.startsWith("message")) cat = "Chat";
    return {
      id: d.key,
      label: d.label,
      description: `Only continue when: ${d.label.toLowerCase()}`,
      category: cat,
      icon: ClipboardList,
    };
  });

  const actionPaletteItems: PaletteItem[] = ACTION_DEFS.map((a) => ({
    id: a.key,
    label: a.label,
    description: a.description,
    category: a.category,
    icon: a.icon,
  }));

  function addConditionWithKey(key: string) {
    const def = CONDITION_DEFS.find((d) => d.key === key) ?? CONDITION_DEFS[0];
    condSeq.current += 1;
    const row: ConditionRow = {
      id: `c-${condSeq.current}`,
      conditionKey: def.key,
      operator: def.operators[0] ?? "is",
      value: "",
    };
    setConditions((prev) => [...prev, row]);
    setSelection({ kind: "condition", id: row.id });
  }

  function addActionDef(def: ActionDef) {
    actionSeq.current += 1;
    const initialConfig: Record<string, string> =
      def.key === "create_task" && defaultWorksheetName?.trim()
        ? { worksheetName: defaultWorksheetName.trim() }
        : {};
    const row: ActionRow = {
      id: `a-${actionSeq.current}`,
      actionKey: def.key,
      label: def.label,
      config: initialConfig,
    };
    setActions((prev) => [...prev, row]);
    setSelection({ kind: "action", id: row.id });
  }

  async function handleSave(targetStatus: "DRAFT" | "ACTIVE") {
    if (!selectedTrigger || !name.trim() || actions.length === 0) return;
    setError(null);

    const nodes: CreateWorkflowPayload["nodes"] = [
      {
        id: "trigger-0",
        type: "trigger",
        label: triggerDef?.label ?? selectedTrigger,
        order: 0,
      },
      ...actions.map((a, i) => ({
        id: a.id,
        type: "action" as const,
        label: a.label,
        actionKey: a.actionKey,
        config: a.config,
        order: i + 1,
      })),
    ];

    const mapped = mapManualConditionsToEngine(conditions);
    const triggerConfig: Record<string, unknown> =
      mapped.length > 0 ? { conditions: mapped } : {};

    const edges = actions.map((a, i) => ({
      id: `edge-${i + 1}`,
      source: i === 0 ? "trigger-0" : actions[i - 1]!.id,
      target: a.id,
    }));

    try {
      const workflow = await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        status: targetStatus,
        triggerType: selectedTrigger,
        ...(Object.keys(triggerConfig).length ? { triggerConfig } : {}),
        nodes,
        edges,
      });
      onCreated(workflow);
    } catch (err) {
      setError(apiErrorMessage(err) ?? "Failed to save automation");
    }
  }

  function updateCondition(id: string, patch: Partial<ConditionRow>) {
    setConditions((rows) =>
      rows.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        if (patch.conditionKey) {
          const def = CONDITION_DEFS.find((d) => d.key === patch.conditionKey);
          return {
            ...next,
            operator: def?.operators[0] ?? next.operator,
            value: "",
          };
        }
        return next;
      }),
    );
  }

  function updateActionConfig(id: string, key: string, value: string) {
    setActions((rows) =>
      rows.map((a) =>
        a.id === id ? { ...a, config: { ...a.config, [key]: value } } : a,
      ),
    );
  }

  const pending = React.useMemo(() => {
    const items: string[] = [];
    if (!selectedTrigger) items.push("Choose when this automation starts.");
    if (!name.trim()) items.push("Name your automation in the header.");
    if (actions.length === 0) items.push("Add at least one action (Then).");
    return items;
  }, [selectedTrigger, name, actions.length]);

  function renderActionFields(action: ActionRow) {
    const update = (key: string, value: string) => updateActionConfig(action.id, key, value);
    switch (action.actionKey) {
      case "send_email":
        return (
          <div className="space-y-2">
            <Input placeholder="To" value={action.config.to ?? ""} onChange={(e) => update("to", e.target.value)} />
            <Input placeholder="Subject" value={action.config.subject ?? ""} onChange={(e) => update("subject", e.target.value)} />
            <textarea
              placeholder="Body"
              rows={4}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={action.config.bodyText ?? ""}
              onChange={(e) => update("bodyText", e.target.value)}
            />
          </div>
        );
      case "create_task":
        return (
          <div className="space-y-2">
            <Input placeholder="Task title" value={action.config.title ?? ""} onChange={(e) => update("title", e.target.value)} />
            <Input
              placeholder="Worksheet name (optional)"
              value={action.config.worksheetName ?? ""}
              onChange={(e) => update("worksheetName", e.target.value)}
            />
            <select
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={action.config.priority ?? ""}
              onChange={(e) => update("priority", e.target.value)}
            >
              <option value="">Priority</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
        );
      case "send_chat_message":
        return (
          <div className="space-y-2">
            <Input placeholder="Room (e.g. general)" value={action.config.roomKey ?? ""} onChange={(e) => update("roomKey", e.target.value)} />
            <textarea
              placeholder="Message"
              rows={3}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={action.config.body ?? ""}
              onChange={(e) => update("body", e.target.value)}
            />
          </div>
        );
      case "create_contact":
        return (
          <div className="space-y-2">
            <Input placeholder="Full name" value={action.config.fullName ?? ""} onChange={(e) => update("fullName", e.target.value)} />
            <Input placeholder="Email (optional)" value={action.config.email ?? ""} onChange={(e) => update("email", e.target.value)} />
            <Input placeholder="Phone (optional)" value={action.config.phone ?? ""} onChange={(e) => update("phone", e.target.value)} />
            <Input placeholder="Role / title (optional)" value={action.config.role ?? ""} onChange={(e) => update("role", e.target.value)} />
            <Input placeholder="Entity / client name to link (optional)" value={action.config.entityName ?? ""} onChange={(e) => update("entityName", e.target.value)} />
          </div>
        );
      case "create_client_record":
        return (
          <div className="space-y-2">
            <Input placeholder="Client record name" value={action.config.clientName ?? ""} onChange={(e) => update("clientName", e.target.value)} />
            <Input placeholder="Client type (optional)" value={action.config.clientType ?? ""} onChange={(e) => update("clientType", e.target.value)} />
            <Input placeholder="Industry (optional)" value={action.config.industry ?? ""} onChange={(e) => update("industry", e.target.value)} />
            <Input placeholder="Tier (optional)" value={action.config.clientTier ?? ""} onChange={(e) => update("clientTier", e.target.value)} />
            <Input placeholder="Primary entity name (optional)" value={action.config.primaryEntityName ?? ""} onChange={(e) => update("primaryEntityName", e.target.value)} />
          </div>
        );
      case "create_entity":
        return (
          <div className="space-y-2">
            <Input placeholder="Entity name" value={action.config.entityName ?? ""} onChange={(e) => update("entityName", e.target.value)} />
            <select
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={action.config.entityType ?? ""}
              onChange={(e) => update("entityType", e.target.value)}
            >
              <option value="">Company</option>
              <option value="COMPANY">Company</option>
              <option value="INDIVIDUAL">Individual</option>
              <option value="TRUST">Trust</option>
              <option value="PARTNERSHIP">Partnership</option>
            </select>
            <Input placeholder="Email (optional)" value={action.config.email ?? ""} onChange={(e) => update("email", e.target.value)} />
            <Input placeholder="Phone (optional)" value={action.config.phone ?? ""} onChange={(e) => update("phone", e.target.value)} />
          </div>
        );
      default:
        return (
          <p className="text-xs text-muted-foreground">
            Optional fields depend on action type. Advanced options can be refined after save.
          </p>
        );
    }
  }

  const selectedCondition =
    selection.kind === "condition"
      ? conditions.find((c) => c.id === selection.id)
      : undefined;
  const selectedAction =
    selection.kind === "action" ? actions.find((a) => a.id === selection.id) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col bg-background dark:bg-[#0b0f14]">
      {/* Top bar */}
      <header className="sticky top-0 z-20 flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#0f141c]/95">
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground" onClick={onBack}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Automation name…"
            className={cn(
              CANVAS_MAX_W,
              "h-10 border-border bg-background text-sm text-foreground placeholder:text-muted-foreground dark:border-white/10 dark:bg-black/30",
            )}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="border-border dark:border-white/10 dark:bg-white/[0.03]"
              disabled={!canSave || createMutation.isPending}
              onClick={() => handleSave("DRAFT")}
            >
              {createMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Save draft
            </Button>
            <Button
              size="sm"
              className="gap-1.5 bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-500/20 hover:opacity-[0.97]"
              disabled={!canSave || createMutation.isPending}
              onClick={() => handleSave("ACTIVE")}
            >
              {createMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
              Turn on
            </Button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Canvas */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto border-b border-border lg:border-b-0 lg:border-r dark:border-white/[0.06]">
          <div className="flex flex-1 justify-center px-4 py-6 lg:py-8">
            <div className={cn("flex w-full flex-col items-center gap-0")}>
              <div className={cn(CANVAS_MAX_W, "mb-2 flex items-center justify-between gap-2")}>
                <WorkflowPhaseLabel phase="when" />
                <button
                  type="button"
                  onClick={() => setPalette("trigger")}
                  className="text-[11px] font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  {selectedTrigger ? "Change" : "Choose"}
                </button>
              </div>

              {selectedTrigger && triggerDef ? (
                <WorkflowCanvasNode
                  phase="when"
                  icon={triggerDef.icon}
                  title={triggerDef.label}
                  description={triggerDef.description}
                  badge="Trigger"
                  selected={selection.kind === "trigger"}
                  onClick={() => setSelection({ kind: "trigger" })}
                  onEdit={() => setPalette("trigger")}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPalette("trigger")}
                  className={cn(CANVAS_MAX_W, "w-full")}
                >
                  <WorkflowEmptyIllustration phase="when" />
                </button>
              )}

              <WorkflowEdge animated={Boolean(selectedTrigger)} />

              <div className={cn(CANVAS_MAX_W, "mb-2 mt-3 flex items-center justify-between gap-2")}>
                <WorkflowPhaseLabel phase="if" />
                <button
                  type="button"
                  onClick={() => setPalette("condition")}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-600 hover:text-violet-700 dark:text-violet-400 dark:hover:text-violet-300"
                >
                  <Plus className="size-3.5" /> Add filter
                </button>
              </div>

              {conditions.length === 0 ? (
                <p className={cn(CANVAS_MAX_W, "mb-3 text-center text-[11px] text-muted-foreground")}>
                  Optional — leave empty to always continue after the trigger fires.
                </p>
              ) : null}

              {conditions.map((c) => {
                const def = CONDITION_DEFS.find((d) => d.key === c.conditionKey);
                return (
                  <React.Fragment key={c.id}>
                    <WorkflowCanvasNode
                      phase="if"
                      icon={ClipboardList}
                      title={def?.label ?? "Condition"}
                      description={[c.operator, c.value || "…"].filter(Boolean).join(" · ")}
                      badge="Filter"
                      selected={selection.kind === "condition" && selection.id === c.id}
                      onClick={() => setSelection({ kind: "condition", id: c.id })}
                      onEdit={() => setSelection({ kind: "condition", id: c.id })}
                      onDelete={() => {
                        setConditions((prev) => prev.filter((x) => x.id !== c.id));
                        setSelection({ kind: "details" });
                      }}
                    />
                    <WorkflowEdge />
                  </React.Fragment>
                );
              })}

              <div className={cn(CANVAS_MAX_W, "mb-2 mt-2 flex items-center justify-between gap-2")}>
                <WorkflowPhaseLabel phase="then" />
                <button
                  type="button"
                  onClick={() => setPalette("action")}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                  <Plus className="size-3.5" /> Add step
                </button>
              </div>

              {actions.map((a, i) => {
                const def = ACTION_DEFS.find((d) => d.key === a.actionKey);
                const Icon = def?.icon ?? Sparkles;
                return (
                  <React.Fragment key={a.id}>
                    <WorkflowCanvasNode
                      phase="then"
                      icon={Icon}
                      title={a.label}
                      description={def?.description}
                      badge={`Step ${i + 1}`}
                      selected={selection.kind === "action" && selection.id === a.id}
                      onClick={() => setSelection({ kind: "action", id: a.id })}
                      onEdit={() => setSelection({ kind: "action", id: a.id })}
                      onDelete={() => {
                        setActions((prev) => prev.filter((x) => x.id !== a.id));
                        setSelection({ kind: "details" });
                      }}
                    />
                    {i < actions.length - 1 ? <WorkflowEdge /> : null}
                  </React.Fragment>
                );
              })}

              {actions.length === 0 ? (
                <button type="button" onClick={() => setPalette("action")} className={cn(CANVAS_MAX_W, "w-full")}>
                  <WorkflowEmptyIllustration phase="then" />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Config panel */}
        <aside className="flex w-full shrink-0 flex-col border-t border-border bg-muted/30 lg:w-[360px] lg:border-l lg:border-t-0 dark:border-white/[0.06] dark:bg-[#10161f]/90">
          <div className="border-b border-border px-4 py-3 dark:border-white/[0.06]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Configure</p>
            <p className="text-sm font-medium text-foreground">
              {selection.kind === "details" && "Automation details"}
              {selection.kind === "trigger" && "When this happens"}
              {selection.kind === "condition" && "If this is true"}
              {selection.kind === "action" && "Then do this"}
            </p>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {selection.kind === "details" && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Notes (optional)</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    placeholder="Explain this for your team…"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground dark:border-white/10 dark:bg-black/30"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => selectedTrigger && setSelection({ kind: "trigger" })}
                  className="flex w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-left text-sm hover:bg-muted/60 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                >
                  <Pencil className="size-4 text-blue-600 dark:text-blue-400" />
                  <span>Edit trigger in canvas</span>
                </button>
              </>
            )}

            {selection.kind === "trigger" && triggerDef && (
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">{triggerDef.description}</p>
                <Button variant="outline" size="sm" className="w-full dark:border-white/10" onClick={() => setPalette("trigger")}>
                  Choose different trigger
                </Button>
              </div>
            )}

            {selection.kind === "condition" && selectedCondition && (
              <ConditionEditor
                row={selectedCondition}
                onChange={(patch) => updateCondition(selectedCondition.id, patch)}
              />
            )}

            {selection.kind === "action" && selectedAction && (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {ACTION_DEFS.find((d) => d.key === selectedAction.actionKey)?.description}
                </p>
                {renderActionFields(selectedAction)}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full dark:border-white/10"
                  onClick={() => setPalette("action")}
                >
                  Replace action type
                </Button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Sticky checklist / hints */}
      <footer className="shrink-0 border-t border-border bg-card/95 px-4 py-2.5 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#0f141c]/95">
        <div className="flex flex-wrap items-start justify-between gap-3 text-[11px]">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            {pending.length > 0 ? (
              pending.map((p) => (
                <span key={p} className="flex items-center gap-1">
                  <span className="text-amber-600 dark:text-amber-400">○</span> {p}
                </span>
              ))
            ) : (
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400/90">
                <span>✓</span> Ready to save
              </span>
            )}
          </div>
          <span className="max-w-md text-muted-foreground/80">
            After save, open the automation to view run history and test from there.
          </span>
        </div>
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
      </footer>

      <AutomationCommandPalette
        open={palette === "trigger"}
        onClose={() => setPalette(null)}
        title="Choose trigger"
        subtitle="What event starts this automation?"
        items={triggerPaletteItems}
        popularIds={POPULAR_TRIGGER_IDS}
        onSelect={(id) => {
          setSelectedTrigger(id as WorkflowTriggerType);
          setSelection({ kind: "trigger" });
        }}
      />
      <AutomationCommandPalette
        open={palette === "condition"}
        onClose={() => setPalette(null)}
        title="Add condition"
        subtitle="Only continue when this matches (optional)."
        items={conditionPaletteItems}
        onSelect={(id) => addConditionWithKey(id)}
      />
      <AutomationCommandPalette
        open={palette === "action"}
        onClose={() => setPalette(null)}
        title="Add action"
        subtitle="Runs after the trigger (and filters)."
        items={actionPaletteItems}
        popularIds={POPULAR_ACTION_IDS}
        onSelect={(id) => {
          const def = ACTION_DEFS.find((a) => a.key === id);
          if (def) addActionDef(def);
        }}
      />
    </div>
  );
}

function ConditionEditor({
  row,
  onChange,
}: {
  row: ConditionRow;
  onChange: (patch: Partial<ConditionRow>) => void;
}) {
  const def = CONDITION_DEFS.find((d) => d.key === row.conditionKey) ?? CONDITION_DEFS[0];
  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Field</label>
        <select
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm dark:border-white/10 dark:bg-black/30"
          value={row.conditionKey}
          onChange={(e) => onChange({ conditionKey: e.target.value })}
        >
          {CONDITION_DEFS.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
      </div>
      {def.operators.length > 1 ? (
        <div>
          <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Operator</label>
          <select
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm dark:border-white/10 dark:bg-black/30"
            value={row.operator}
            onChange={(e) => onChange({ operator: e.target.value })}
          >
            {def.operators.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div>
        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">Value</label>
        {def.valueType === "select" ? (
          <select
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm dark:border-white/10 dark:bg-black/30"
            value={row.value}
            onChange={(e) => onChange({ value: e.target.value })}
          >
            <option value="">Select…</option>
            {def.options?.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <Input
            value={row.value}
            onChange={(e) => onChange({ value: e.target.value })}
            placeholder={def.placeholder ?? "Value"}
            className="border-border bg-background dark:border-white/10 dark:bg-black/30"
          />
        )}
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Conditions run after your trigger fires. Leave filters empty to skip this block.
      </p>
    </div>
  );
}
