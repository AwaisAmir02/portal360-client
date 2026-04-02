"use client";

import { useState } from "react";
import { useCrmV2Mutations, useCrmV2Settings } from "@/hooks/crm-v2/use-crm-v2";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Filter, Lock, ShieldCheck, SlidersHorizontal } from "lucide-react";

export function CrmSettingsPanel() {
  const [settingsTab, setSettingsTab] = useState<"fields" | "filters" | "masked">("fields");
  const { customFields, savedFilters } = useCrmV2Settings();
  const { createCustomField, createSavedFilter, upsertProtectedFieldPolicy, revealProtectedField } = useCrmV2Mutations();
  const [label, setLabel] = useState("");
  const [filterName, setFilterName] = useState("");
  const [attachTo, setAttachTo] = useState<"ENTITY" | "CONTACT">("ENTITY");
  const [fieldType, setFieldType] = useState<"TEXT" | "NUMBER" | "DROPDOWN" | "BOOLEAN">("TEXT");
  const [protectedFieldKey, setProtectedFieldKey] = useState("tfn");
  const [revealPassword, setRevealPassword] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const customFieldsRows = (customFields.data ?? []) as Array<{ id: string; label: string; attachTo: string }>;
  const savedFilterRows = (savedFilters.data ?? []) as Array<{ id: string; name: string }>;

  return (
    <section className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-2 dark:border-white/10 dark:bg-slate-900">
        {[
          { id: "fields", label: "Custom Fields", icon: SlidersHorizontal },
          { id: "filters", label: "Saved Filters", icon: Filter },
          { id: "masked", label: "Masked Fields", icon: Lock },
        ].map((item) => (
          <Button
            key={item.id}
            variant={settingsTab === item.id ? "default" : "ghost"}
            className="mb-1 w-full justify-start gap-2"
            onClick={() => setSettingsTab(item.id as typeof settingsTab)}
          >
            <item.icon className="size-4" />
            {item.label}
          </Button>
        ))}
      </aside>
      <div className="space-y-3">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-slate-950">
        <h3 className="text-lg font-semibold">CRM Settings</h3>
        <p className="text-xs text-muted-foreground">
          Configure field definitions, reusable filters, and protected-value access for accountant workflows.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {settingsTab === "fields" ? (
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2 md:col-span-2 dark:border-white/10 dark:bg-slate-900">
          <p className="text-sm font-medium">Custom Fields</p>
          <div className="flex gap-2">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} className="text-sm flex-1" placeholder="Field label" />
            <SelectField className="text-xs" value={attachTo} onChange={(e) => setAttachTo(e.target.value as "ENTITY" | "CONTACT")}>
              <option value="ENTITY">Entity</option>
              <option value="CONTACT">Contact</option>
            </SelectField>
            <SelectField className="text-xs" value={fieldType} onChange={(e) => setFieldType(e.target.value as "TEXT" | "NUMBER" | "DROPDOWN" | "BOOLEAN")}>
              <option value="TEXT">Text</option>
              <option value="NUMBER">Number</option>
              <option value="DROPDOWN">Dropdown</option>
              <option value="BOOLEAN">Boolean</option>
            </SelectField>
            <Button
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700"
              disabled={label.trim().length < 2 || createCustomField.isPending}
              onClick={() =>
                createCustomField.mutate(
                  { attachTo, name: label.toLowerCase().replace(/\s+/g, "_"), label, type: fieldType },
                  {
                    onSuccess: () => {
                      setToast("Custom field added.");
                      setLabel("");
                      setTimeout(() => setToast(null), 1800);
                    },
                  },
                )
              }
            >
              {createCustomField.isPending ? "Adding..." : "Add"}
            </Button>
          </div>
          <div className="max-h-52 space-y-1 overflow-auto rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-white/10 dark:bg-slate-950">
            {customFieldsRows.length === 0 ? <p className="text-muted-foreground">No custom fields yet.</p> : null}
            {customFieldsRows.map((f) => <p key={f.id}>{f.label} ({f.attachTo})</p>)}
          </div>
        </div>
        ) : null}
        {settingsTab === "filters" ? (
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2 md:col-span-2 dark:border-white/10 dark:bg-slate-900">
          <p className="text-sm font-medium">Saved Filters</p>
          <div className="flex gap-2">
            <Input value={filterName} onChange={(e) => setFilterName(e.target.value)} className="text-sm flex-1" placeholder="Filter name" />
            <Button
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700"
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
              {createSavedFilter.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
          <div className="max-h-52 space-y-1 overflow-auto rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-white/10 dark:bg-slate-950">
            {savedFilterRows.length === 0 ? <p className="text-muted-foreground">No saved filters yet.</p> : null}
            {savedFilterRows.map((f) => <p key={f.id}>{f.name}</p>)}
          </div>
        </div>
        ) : null}
        {settingsTab === "masked" ? (
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2 md:col-span-2 dark:border-white/10 dark:bg-slate-900">
          <p className="flex items-center gap-2 text-sm font-medium"><ShieldCheck className="size-4 text-indigo-600" /> Protected Fields</p>
          <div className="flex gap-2">
            <Input value={protectedFieldKey} onChange={(e) => setProtectedFieldKey(e.target.value)} className="text-sm flex-1" placeholder="field key (e.g. tfn, accountNumber)" />
            <Button
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700"
              disabled={upsertProtectedFieldPolicy.isPending}
              onClick={() => upsertProtectedFieldPolicy.mutate({ attachTo: "ENTITY", fieldKey: protectedFieldKey, isProtected: true, requirePassword: true })}
            >
              {upsertProtectedFieldPolicy.isPending ? "Protecting..." : "Protect"}
            </Button>
          </div>
          <div className="flex gap-2">
            <Input value={revealPassword} onChange={(e) => setRevealPassword(e.target.value)} type="password" className="text-sm flex-1" placeholder="Password to reveal protected field" />
            <Button
              size="sm"
              variant="outline"
              disabled={revealPassword.trim().length === 0 || revealProtectedField.isPending}
              onClick={() => revealProtectedField.mutate({ attachTo: "ENTITY", fieldKey: protectedFieldKey, password: revealPassword })}
            >
              {revealProtectedField.isPending ? "Revealing..." : "Reveal (****)"}
            </Button>
          </div>
        </div>
        ) : null}
      </div>
      {toast ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300">
          {toast}
        </p>
      ) : null}
      </div>
    </section>
  );
}
