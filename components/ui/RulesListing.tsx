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


const mapToUpdateDto = (data: any) => {
    return {
        name: data.name,
        description: data.description,
        stopIfMatch: data.stopIfMatch,
        priority: Number(data.priority),
        conditions: data.conditions || [],
        actions: data.actions || [],
        isActive: data.isActive
    };
};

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
        const cleanPayload = mapToUpdateDto(formData);

        if (selectedRuleId) {
            update.mutate({
                id: selectedRuleId,
                dto: cleanPayload
            });
        } else {
            create.mutate(cleanPayload as any);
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
            <section className="flex-1 flex flex-col bg-[#F8FAFC] rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden">
                {/* Header with better Glassmorphism effect */}
                <header className="p-8 border-b border-slate-200/60 flex justify-between items-center bg-white/70 backdrop-blur-xl sticky top-0 z-10">
                    <div>
                        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Email Rules</h2>
                        <p className="text-sm text-slate-500 mt-1">
                            Manage your automation flow. <span className="font-medium text-indigo-600">Rules execute top to bottom.</span>
                        </p>
                    </div>
                    <Button
                        onClick={() => { resetForm(); setIsSidebarOpen(true); }}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 py-6 shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 active:scale-95 flex gap-2"
                    >
                        <Plus className="size-5" />
                        <span className="font-semibold">Create New Rule</span>
                    </Button>
                </header>

                <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar bg-slate-50/50">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {isLoading ? (
                            <div className="flex flex-col items-center justify-center h-80 text-slate-400 bg-white rounded-3xl border border-dashed border-slate-300">
                                <Loader2 className="animate-spin mb-4 text-indigo-500 size-8" />
                                <span className="text-base font-medium">Fetching your automation rules...</span>
                            </div>
                        ) : rules.length === 0 ? (
                            <div className="text-center p-20 bg-white rounded-3xl border border-dashed border-slate-300">
                                <div className="bg-indigo-50 size-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                    <Mail className="text-indigo-500 size-8" />
                                </div>
                                <h3 className="text-lg font-bold text-slate-900">No rules found</h3>
                                <p className="text-slate-500">Get started by creating your first email rule.</p>
                            </div>
                        ) : (
                            rules.map((rule, index) => (
                                <div
                                    key={rule.id}
                                    className={cn(
                                        "group relative bg-white border border-slate-200 p-5 rounded-2xl transition-all duration-300 cursor-pointer flex items-center gap-5 hover:shadow-md hover:border-indigo-200",
                                        selectedRuleId === rule.id ? "ring-2 ring-indigo-500 border-transparent shadow-indigo-100" : "hover:bg-slate-50/50"
                                    )}
                                    onClick={() => {
                                        setFormData(rule as any);
                                        setSelectedRuleId(rule.id);
                                        setIsSidebarOpen(true);
                                    }}
                                >
                                    {/* Order Indicator */}
                                    <div className="absolute -left-3 flex items-center justify-center size-6 bg-white border border-slate-200 rounded-full text-[10px] font-bold text-slate-400 shadow-sm group-hover:text-indigo-500 group-hover:border-indigo-200 transition-colors">
                                        {index + 1}
                                    </div>

                                    {/* Icon Box */}
                                    <div className={cn(
                                        "flex items-center justify-center size-12 rounded-xl transition-colors shadow-sm",
                                        rule.isActive ? "bg-indigo-50 text-indigo-600" : "bg-slate-100 text-slate-400"
                                    )}>
                                        <Mail size={22} strokeWidth={2.5} />
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 mb-1">
                                            <h3 className="text-base font-bold text-slate-800 truncate leading-tight">
                                                {rule.name}
                                            </h3>
                                            <span className={cn(
                                                "text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest border",
                                                rule.isActive
                                                    ? "text-emerald-700 bg-emerald-50 border-emerald-100"
                                                    : "text-slate-400 bg-slate-50 border-slate-200"
                                            )}>
                                                {rule.isActive ? "Active" : "Paused"}
                                            </span>
                                        </div>
                                        <p className="text-sm text-slate-500 truncate font-medium">
                                            {rule.description || "No description provided"}
                                        </p>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setViewingHistory(rule.id); }}
                                            className="p-2.5 hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 rounded-xl text-slate-500 hover:text-indigo-600 transition-all"
                                            title="View History"
                                        >
                                            <History size={18} />
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); remove.mutate(rule.id); }}
                                            className="p-2.5 hover:bg-red-50 hover:shadow-sm border border-transparent hover:border-red-100 rounded-xl text-slate-400 hover:text-red-600 transition-all"
                                            title="Delete Rule"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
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