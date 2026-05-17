"use client";

import * as React from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  addToast,
} from "@heroui/react";
import { Button } from "@/components/ui/button";
import {
  useEmailRulesQuery,
  useCreateEmailRuleMutation,
  useUpdateEmailRuleMutation,
  useDeleteEmailRuleMutation,
  type EmailRuleCondition,
  type EmailRuleAction,
  type EmailRuleRow,
} from "@/hooks/email-center/use-email-center";
import { Plus, Trash2, Workflow } from "lucide-react";

interface EmailRulesModalProps {
  onClose: () => void;
}

const CONDITION_FIELDS = [
  "FROM",
  "TO",
  "CC",
  "BCC",
  "SUBJECT",
  "BODY",
  "FROM_DOMAIN",
  "HAS_ATTACHMENTS",
] as const;

const CONDITION_OPERATORS = [
  "EQUALS",
  "CONTAINS",
  "NOT_CONTAINS",
  "STARTS_WITH",
  "ENDS_WITH",
] as const;

const ACTION_TYPES = [
  "TAG",
  "MOVE_TO_FOLDER",
  "MARK_AS_READ",
  "MARK_AS_UNREAD",
  "STAR",
  "FLAG",
  "ASSIGN_TO_USER",
  "DELETE",
  "FORWARD_TO",
] as const;

type RuleEditorState = {
  id?: string;
  name: string;
  description: string;
  priority: number;
  stopIfMatch: boolean;
  isActive: boolean;
  conditions: EmailRuleCondition[];
  actions: EmailRuleAction[];
};

function emptyRuleState(): RuleEditorState {
  return {
    name: "",
    description: "",
    priority: 0,
    stopIfMatch: false,
    isActive: true,
    conditions: [{ field: "FROM", operator: "CONTAINS", value: "" }],
    actions: [{ type: "MARK_AS_READ", value: "" }],
  };
}

function toEditorState(rule: EmailRuleRow): RuleEditorState {
  return {
    id: rule.id,
    name: rule.name,
    description: rule.description ?? "",
    priority: rule.priority,
    stopIfMatch: rule.stopIfMatch,
    isActive: rule.isActive,
    conditions: rule.conditions.length
      ? rule.conditions
      : [{ field: "FROM", operator: "CONTAINS", value: "" }],
    actions: rule.actions.length
      ? rule.actions
      : [{ type: "MARK_AS_READ", value: "" }],
  };
}

export function EmailRulesModal({ onClose }: EmailRulesModalProps) {
  const { data: rules = [] } = useEmailRulesQuery();
  const createRule = useCreateEmailRuleMutation();
  const updateRule = useUpdateEmailRuleMutation();
  const deleteRule = useDeleteEmailRuleMutation();
  const [selectedRuleId, setSelectedRuleId] = React.useState<string | null>(null);
  const [editor, setEditor] = React.useState<RuleEditorState>(emptyRuleState);

  React.useEffect(() => {
    if (!selectedRuleId && rules[0]) {
      setSelectedRuleId(rules[0].id);
      setEditor(toEditorState(rules[0]));
    }
  }, [rules, selectedRuleId]);

  function selectRule(rule: EmailRuleRow) {
    setSelectedRuleId(rule.id);
    setEditor(toEditorState(rule));
  }

  function resetRule() {
    setSelectedRuleId(null);
    setEditor(emptyRuleState());
  }

  function saveRule() {
    if (!editor.name.trim()) {
      addToast({ title: "Rule name is required", color: "danger" });
      return;
    }
    if (editor.conditions.some((condition) => !condition.value.trim())) {
      addToast({ title: "Each condition needs a value", color: "danger" });
      return;
    }

    const payload = {
      name: editor.name.trim(),
      description: editor.description.trim() || undefined,
      priority: editor.priority,
      stopIfMatch: editor.stopIfMatch,
      conditions: editor.conditions,
      actions: editor.actions,
    };

    if (editor.id) {
      updateRule.mutate(
        { id: editor.id, isActive: editor.isActive, ...payload },
        {
          onSuccess: () => addToast({ title: "Rule updated", color: "success" }),
          onError: () => addToast({ title: "Failed to update rule", color: "danger" }),
        },
      );
      return;
    }

    createRule.mutate(payload, {
      onSuccess: (createdRule) => {
        addToast({ title: "Rule created", color: "success" });
        const rule = createdRule as EmailRuleRow;
        if (rule?.id) {
          setSelectedRuleId(rule.id);
        }
      },
      onError: () => addToast({ title: "Failed to create rule", color: "danger" }),
    });
  }

  return (
    <Modal isOpen size="5xl" onClose={onClose} scrollBehavior="inside">
      <ModalContent>
        {(close) => (
          <>
            <ModalHeader className="border-b border-border/70">
              Email rules
            </ModalHeader>
            <ModalBody className="p-0">
              <div className="grid min-h-[620px] grid-cols-[280px_minmax(0,1fr)]">
                <aside className="border-r border-border/70 p-3">
                  <Button
                    className="mb-3 w-full bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                    onClick={resetRule}
                  >
                    <Plus className="mr-2 size-4" />
                    New rule
                  </Button>
                  <div className="space-y-2">
                    {rules.map((rule) => {
                      const active = rule.id === selectedRuleId;
                      return (
                        <button
                          key={rule.id}
                          type="button"
                          onClick={() => selectRule(rule)}
                          className={`w-full rounded-2xl border px-3 py-3 text-left transition ${
                            active
                              ? "border-[#6366F1] bg-[#6366F1]/8"
                              : "border-border/60 hover:border-[#6366F1]/40 hover:bg-muted/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">{rule.name}</p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                rule.isActive
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {rule.isActive ? "Active" : "Paused"}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {rule.conditions.length} condition(s) · {rule.actions.length} action(s)
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </aside>

                <section className="space-y-5 p-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Rule name
                      </span>
                      <input
                        value={editor.name}
                        onChange={(event) =>
                          setEditor((current) => ({ ...current, name: event.target.value }))
                        }
                        className="h-11 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                        placeholder="VIP sender handling"
                      />
                    </label>
                    <label className="space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Priority
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={editor.priority}
                        onChange={(event) =>
                          setEditor((current) => ({
                            ...current,
                            priority: Number(event.target.value || 0),
                          }))
                        }
                        className="h-11 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                      />
                    </label>
                  </div>

                  <label className="space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Description
                    </span>
                    <textarea
                      value={editor.description}
                      onChange={(event) =>
                        setEditor((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                      rows={3}
                      className="w-full rounded-xl border border-border/60 bg-background px-3 py-3 text-sm outline-none"
                      placeholder="What this rule is for"
                    />
                  </label>

                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="flex items-center gap-3 rounded-2xl border border-border/60 px-4 py-3 text-sm">
                      <input
                        type="checkbox"
                        checked={editor.isActive}
                        onChange={(event) =>
                          setEditor((current) => ({
                            ...current,
                            isActive: event.target.checked,
                          }))
                        }
                      />
                      Rule is active
                    </label>
                    <label className="flex items-center gap-3 rounded-2xl border border-border/60 px-4 py-3 text-sm">
                      <input
                        type="checkbox"
                        checked={editor.stopIfMatch}
                        onChange={(event) =>
                          setEditor((current) => ({
                            ...current,
                            stopIfMatch: event.target.checked,
                          }))
                        }
                      />
                      Stop after this rule matches
                    </label>
                  </div>

                  <RuleBuilderSection
                    title="Conditions"
                    items={editor.conditions}
                    onAdd={() =>
                      setEditor((current) => ({
                        ...current,
                        conditions: [
                          ...current.conditions,
                          { field: "SUBJECT", operator: "CONTAINS", value: "" },
                        ],
                      }))
                    }
                    onRemove={(index) =>
                      setEditor((current) => ({
                        ...current,
                        conditions: current.conditions.filter((_, i) => i !== index),
                      }))
                    }
                    renderItem={(condition, index) => (
                      <div className="grid gap-3 md:grid-cols-[160px_160px_minmax(0,1fr)]">
                        <select
                          value={condition.field}
                          onChange={(event) =>
                            updateCondition(setEditor, index, {
                              field: event.target.value,
                            })
                          }
                          className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                        >
                          {CONDITION_FIELDS.map((field) => (
                            <option key={field} value={field}>
                              {field}
                            </option>
                          ))}
                        </select>
                        <select
                          value={condition.operator}
                          onChange={(event) =>
                            updateCondition(setEditor, index, {
                              operator: event.target.value,
                            })
                          }
                          className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                        >
                          {CONDITION_OPERATORS.map((operator) => (
                            <option key={operator} value={operator}>
                              {operator}
                            </option>
                          ))}
                        </select>
                        <input
                          value={condition.value}
                          onChange={(event) =>
                            updateCondition(setEditor, index, {
                              value: event.target.value,
                            })
                          }
                          className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                          placeholder="Enter match value"
                        />
                      </div>
                    )}
                  />

                  <RuleBuilderSection
                    title="Actions"
                    items={editor.actions}
                    onAdd={() =>
                      setEditor((current) => ({
                        ...current,
                        actions: [...current.actions, { type: "TAG", value: "" }],
                      }))
                    }
                    onRemove={(index) =>
                      setEditor((current) => ({
                        ...current,
                        actions: current.actions.filter((_, i) => i !== index),
                      }))
                    }
                    renderItem={(action, index) => (
                      <div className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
                        <select
                          value={action.type}
                          onChange={(event) =>
                            updateAction(setEditor, index, {
                              type: event.target.value,
                            })
                          }
                          className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                        >
                          {ACTION_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                        <input
                          value={action.value}
                          onChange={(event) =>
                            updateAction(setEditor, index, {
                              value: event.target.value,
                            })
                          }
                          className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                          placeholder="Tag ID, folder, email, or user ID"
                        />
                      </div>
                    )}
                  />

                  {editor.id ? (
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        className="gap-2 text-red-600 hover:text-red-700"
                        onClick={() =>
                          deleteRule.mutate(editor.id!, {
                            onSuccess: () => {
                              addToast({ title: "Rule deleted", color: "success" });
                              resetRule();
                            },
                            onError: () =>
                              addToast({
                                title: "Failed to delete rule",
                                color: "danger",
                              }),
                          })
                        }
                      >
                        <Trash2 className="size-4" />
                        Delete rule
                      </Button>
                    </div>
                  ) : null}
                </section>
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={close}>
                Close
              </Button>
              <Button
                className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                onClick={saveRule}
                disabled={createRule.isPending || updateRule.isPending}
              >
                <Workflow className="mr-2 size-4" />
                {editor.id ? "Update rule" : "Create rule"}
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

function RuleBuilderSection<T>({
  title,
  items,
  onAdd,
  onRemove,
  renderItem,
}: {
  title: string;
  items: T[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border/60 p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h4 className="font-semibold">{title}</h4>
        <Button variant="outline" size="sm" onClick={onAdd}>
          <Plus className="mr-2 size-4" />
          Add
        </Button>
      </div>
      <div className="space-y-3">
        {items.map((item, index) => (
          <div
            key={index}
            className="rounded-2xl border border-border/50 p-3"
          >
            <div className="mb-3 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700"
                onClick={() => onRemove(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            {renderItem(item, index)}
          </div>
        ))}
      </div>
    </div>
  );
}

function updateCondition(
  setEditor: React.Dispatch<React.SetStateAction<RuleEditorState>>,
  index: number,
  patch: Partial<EmailRuleCondition>,
) {
  setEditor((current) => ({
    ...current,
    conditions: current.conditions.map((condition, i) =>
      i === index ? { ...condition, ...patch } : condition,
    ),
  }));
}

function updateAction(
  setEditor: React.Dispatch<React.SetStateAction<RuleEditorState>>,
  index: number,
  patch: Partial<EmailRuleAction>,
) {
  setEditor((current) => ({
    ...current,
    actions: current.actions.map((action, i) =>
      i === index ? { ...action, ...patch } : action,
    ),
  }));
}
