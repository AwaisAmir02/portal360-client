"use client";

import React, { useState } from 'react';
import {
    Plus, Trash2, Settings2, X, Check, Loader2, PlayCircle, History,
    ChevronRight, Save, ToggleLeft, ToggleRight, Info, Mail, Search,
    MoreVertical, ChevronDown
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useEmailRulesQuery, useEmailRuleMutations, useRuleHistoryQuery } from "@/hooks/use-email-rules";
import { EmailRuleCondition, EmailRuleAction, EmailRuleField, EmailRuleActionType, EmailRuleOperator } from "@/lib/crm-v2/types";

export default function EmailRulesManager() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
    const [viewingHistory, setViewingHistory] = useState<string | null>(null);

    const { data: rules = [], isLoading } = useEmailRulesQuery();
    const { create, update, remove } = useEmailRuleMutations();
    const { data: history = [] } = useRuleHistoryQuery(viewingHistory);

    const [formData, setFormData] = useState({
        name: "",
        description: "",
        stopIfMatch: false,
        priority: 10,
        conditions: [{
            field: EmailRuleField.SUBJECT,
            operator: EmailRuleOperator.CONTAINS,
            value: ''
        }] as EmailRuleCondition[],
        actions: [{
            type: EmailRuleActionType.FORWARD_TO,
            value: ''
        }] as EmailRuleAction[]
    });

    const handleSave = () => {
        if (selectedRuleId) {
            update.mutate({ id: selectedRuleId, dto: formData });
        } else {
            create.mutate(formData as any);
        }
        setIsSidebarOpen(false);
        resetForm();
    };

    const resetForm = () => {
        setFormData({
            name: "", description: "", stopIfMatch: false, priority: 10,
            conditions: [{ field: EmailRuleField.SUBJECT, operator: EmailRuleOperator.CONTAINS, value: '' }] as EmailRuleCondition[],
            actions: [{ type: EmailRuleActionType.FORWARD_TO, value: '' }] as EmailRuleAction[]
        });
        setSelectedRuleId(null);
    };

    const fieldOptions = Object.values(EmailRuleField);
    const operatorOptions = Object.values(EmailRuleOperator);
    const actionOptions = Object.values(EmailRuleActionType);

    return (
        <div className="flex h-[calc(100vh-80px)] gap-0 p-6 bg-[#F3F2F1]"> {/* Outlook Grey Background */}

            {/* 1. Main Content Area */}
            <section className="flex-1 flex flex-col bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <header className="p-6 border-b border-slate-100 flex justify-between items-center bg-white/50 backdrop-blur-md sticky top-0 z-10">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900">Rules</h2>
                        <p className="text-sm text-slate-500">Rules run in the order shown below, starting with the top rule.</p>
                    </div>
                    <Button
                        onClick={() => { resetForm(); setIsSidebarOpen(true); }}
                        className="bg-[#6366F1] hover:bg-[#4F46E5] text-white rounded-2xl px-6 shadow-lg shadow-indigo-100 transition-all"
                    >
                        <Plus className="size-4" /> Add new rule
                    </Button>
                </header>

                <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                    <div className="p-8 space-y-3 max-w-5xl mx-auto">
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                                <Loader2 className="animate-spin mb-2 text-[#0078D4]" />
                                <span className="text-sm font-medium">Loading your rules...</span>
                            </div>
                        ) : rules.map((rule) => (
                            <div
                                key={rule.id}
                                className={cn(
                                    "group relative bg-white border p-4 rounded-lg hover:border-[#D2D0CE] hover:shadow-sm transition-all cursor-pointer flex items-center gap-4", selectedRuleId === rule.id && "border-[#0078D4] ring-1 ring-[#0078D4]"
                                )}
                                onClick={() => {
                                    setFormData(rule as any);
                                    setSelectedRuleId(rule.id);
                                    setIsSidebarOpen(true);
                                }}
                            >
                                <div className="flex items-center justify-center size-8 bg-slate-100 rounded-full text-slate-500">
                                    <Mail size={16} />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-semibold text-[#323130] truncate">{rule.name}</h3>
                                        {rule.isActive ? (
                                            <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">On</span>
                                        ) : (
                                            <span className="text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">Off</span>
                                        )}
                                    </div>
                                    <p className="text-[12px] text-[#605E5C] truncate italic">{rule.description || "No description provided"}</p>
                                </div>

                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setViewingHistory(rule.id); }}
                                        className="p-2 hover:bg-slate-50 rounded text-slate-500 transition-colors"
                                    >
                                        <History size={16} />
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); remove.mutate(rule.id); }}
                                        className="p-2 hover:bg-red-50 rounded text-slate-400 hover:text-red-600 transition-colors"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 2. Outlook Style Side Drawer */}
            {isSidebarOpen && (
                <aside className="w-122 bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                        <h3 className="font-bold text-slate-900">{selectedRuleId ? "Edit Rule" : "New Automation"}</h3>
                        <button onClick={() => setIsSidebarOpen(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                            <X size={20} className="text-slate-500" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
                        {/* Rule Name */}
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">1. Name your rule</label>
                                <Input
                                    placeholder="e.g. Forward Support to Slack"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    className="rounded-xl border-slate-200 h-11 focus:ring-indigo-500"
                                />
                            </div>


                        </div>

                        {/* Conditions */}
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">2. Add a condition</label>
                                <button
                                    onClick={() => setFormData({ ...formData, conditions: [...formData.conditions, { field: EmailRuleField.SUBJECT, operator: EmailRuleOperator.CONTAINS, value: '' }] })}
                                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                                >
                                    + Add another condition
                                </button>
                            </div>

                            <div className="space-y-3">
                                {formData.conditions.map((cond, idx) => (
                                    <div key={idx} className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3 relative group/item">
                                        <div className="flex-1 space-y-2">
                                            <div className="grid grid-cols-2 gap-2">
                                                <select
                                                    className="w-full text-sm font-semibold bg-slate-50 p-2 rounded-lg outline-none border border-transparent focus:border-indigo-300"
                                                    value={cond.field}
                                                    onChange={e => {
                                                        const newC = [...formData.conditions];
                                                        newC[idx].field = e.target.value as EmailRuleField;
                                                        setFormData({ ...formData, conditions: newC });
                                                    }}
                                                >
                                                    {fieldOptions.map(opt => (
                                                        <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                                    ))}
                                                </select>
                                                <select
                                                    className="w-full text-sm font-semibold bg-slate-50 p-2 rounded-lg outline-none border border-transparent focus:border-indigo-300"
                                                    value={cond.operator}
                                                    onChange={e => {
                                                        const newC = [...formData.conditions];
                                                        newC[idx].operator = e.target.value as EmailRuleOperator;
                                                        setFormData({ ...formData, conditions: newC });
                                                    }}
                                                >
                                                    {operatorOptions.map(opt => (
                                                        <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <Input
                                                placeholder="Value..."
                                                className="h-9 text-sm rounded-lg"
                                                value={cond.value}
                                                onChange={e => {
                                                    const newC = [...formData.conditions];
                                                    newC[idx].value = e.target.value;
                                                    setFormData({ ...formData, conditions: newC });
                                                }}
                                            />
                                        </div>
                                        <button
                                            onClick={() => setFormData({ ...formData, conditions: formData.conditions.filter((_, i) => i !== idx) })}
                                            className="absolute -top-2 -right-2 size-6 bg-white shadow-sm border rounded-full flex items-center justify-center text-red-500 hover:bg-red-50"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">3. Add an action</label>
                                <button
                                    onClick={() => setFormData({ ...formData, actions: [...formData.actions, { type: EmailRuleActionType.FORWARD_TO, value: '' }] })}
                                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                                >
                                    + Add another action
                                </button>
                            </div>

                            <div className="space-y-3">
                                {formData.actions.map((action, idx) => (
                                    <div key={idx} className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl space-y-3 relative group/item">
                                        <div className="flex-1 space-y-2">
                                            <select
                                                className="w-full text-xs font-bold text-indigo-600 bg-transparent outline-none focus:ring-2 focus:ring-indigo-500"
                                                value={action.type}
                                                onChange={e => {
                                                    const newA = [...formData.actions];
                                                    newA[idx].type = e.target.value as EmailRuleActionType;
                                                    setFormData({ ...formData, actions: newA });
                                                }}
                                            >
                                                {actionOptions.map(opt => (
                                                    <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>
                                                ))}
                                            </select>
                                            <Input
                                                placeholder={action.type === 'FORWARD_TO' ? "Enter email address" : "Value..."}
                                                className="h-9 text-xs rounded-sm bg-white border-slate-200"
                                                value={action.value}
                                                onChange={e => {
                                                    const newA = [...formData.actions];
                                                    newA[idx].value = e.target.value;
                                                    setFormData({ ...formData, actions: newA });
                                                }}
                                            />
                                        </div>
                                        <button
                                            onClick={() => setFormData({ ...formData, actions: formData.actions.filter((_, i) => i !== idx) })}
                                            className="p-1 text-slate-400 hover:text-red-500"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-6 border-t border-slate-200 flex gap-3 bg-[#FAF9F8]">
                        <Button
                            onClick={handleSave}
                            disabled={create.isPending || update.isPending || !formData.name}
                            className="flex-1 h-10 items-center gap-1.5 rounded-lg bg-primary font-medium text-primary-foreground shadow-sm shadow-primary/15 transition hover:bg-primary/90"
                        >
                            {(create.isPending || update.isPending) ? <Loader2 className="animate-spin" /> : "Save"}
                        </Button>
                        <Button
                            onClick={() => setIsSidebarOpen(false)}
                            variant="outline"
                            className="flex-1 border-slate-300 h-10 rounded-lg font-medium text-[#323130] "
                        >
                            Discard
                        </Button>
                    </div>
                </aside>
            )
            }
        </div >
    );
}