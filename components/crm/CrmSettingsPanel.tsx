"use client";

import { useEffect, useState } from "react";
import { useCrmHubPreferences, useCrmMutations, useCrmSettings } from "@/hooks/crm/use-crm";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { CRM_LEAD_STATUSES, type CrmLeadStatus } from "@/hooks/use-crm-leads";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Bookmark, Eye, Filter, GitBranch, KeyRound, Lock, ShieldCheck, SlidersHorizontal } from "lucide-react";

export function CrmSettingsPanel() {
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER";
  const [settingsTab, setSettingsTab] = useState<"fields" | "filters" | "masked" | "pipeline">("fields");
  const { customFields, savedFilters } = useCrmSettings();
  const { data: hubPrefs } = useCrmHubPreferences();
  const {
    createCustomField,
    createSavedFilter,
    upsertProtectedFieldPolicy,
    revealProtectedField,
    patchHubPreferences,
  } = useCrmMutations();
  const [label, setLabel] = useState("");
  const [filterName, setFilterName] = useState("");
  const [attachTo, setAttachTo] = useState<"ENTITY" | "CONTACT">("ENTITY");
  const [fieldType, setFieldType] = useState<"TEXT" | "NUMBER" | "DROPDOWN" | "BOOLEAN">("TEXT");
  const [protectedFieldKey, setProtectedFieldKey] = useState("tfn");
  const [revealPassword, setRevealPassword] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [leadOrderDraft, setLeadOrderDraft] = useState(() => CRM_LEAD_STATUSES.join(","));
  const customFieldsRows = (customFields.data ?? []) as Array<{ id: string; label: string; attachTo: string }>;
  const savedFilterRows = (savedFilters.data ?? []) as Array<{ id: string; name: string }>;

  useEffect(() => {
    const prefs = hubPrefs as Record<string, unknown> | undefined;
    const raw = prefs?.leadStageOrder;
    if (Array.isArray(raw) && raw.length) {
      setLeadOrderDraft(raw.join(","));
    } else if (typeof raw === "string" && raw.trim()) {
      setLeadOrderDraft(raw.trim());
    } else {
      setLeadOrderDraft(CRM_LEAD_STATUSES.join(","));
    }
  }, [hubPrefs]);

  const tabs = [
    { id: "fields" as const, label: "Custom fields", desc: "Definitions for extra data on entities & contacts", icon: SlidersHorizontal },
    { id: "filters" as const, label: "Saved filters", desc: "Reusable list filters for your team", icon: Filter },
    ...(isStaff
      ? [
          {
            id: "pipeline" as const,
            label: "Lead pipeline",
            desc: "Column order for the Kanban board (shared for your firm)",
            icon: GitBranch,
          },
        ]
      : []),
    { id: "masked" as const, label: "Protected fields", desc: "TFN, bank details — mask until password entry", icon: Lock },
  ];

  return (
    <section className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="crm-surface flex flex-col gap-1 p-2">
        <p className="crm-section-title px-2 pt-1 text-[10px]">Configure</p>
        {tabs.map((item) => {
          const active = settingsTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSettingsTab(item.id)}
              className={`rounded-xl px-3 py-3 text-left transition-colors ${
                active
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25 dark:bg-indigo-600"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <span className="flex items-center gap-2">
                <item.icon className={`size-4 shrink-0 ${active ? "text-white" : ""}`} />
                <span className="text-sm font-semibold">{item.label}</span>
              </span>
              <span className={`mt-1 block pl-6 text-[11px] leading-snug ${active ? "text-indigo-100" : ""}`}>
                {item.desc}
              </span>
            </button>
          );
        })}
      </aside>

      <div className="space-y-4">
        <header className="crm-surface border-indigo-500/10 bg-gradient-to-br from-indigo-500/[0.06] to-card p-5 dark:border-indigo-400/10 dark:from-indigo-950/30">
          <h3 className="text-lg font-semibold tracking-tight text-foreground">CRM settings</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Tenant-level rules for fields, filters, and masked sensitive values. Changes apply for your firm&apos;s CRM workspace.
          </p>
        </header>

        {settingsTab === "fields" ? (
          <div className="crm-surface space-y-4 p-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Define a custom field</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Appears on forms once saved — pick entity vs contact and a storage type.
              </p>
            </div>
            <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end">
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="min-w-[200px] flex-1"
                placeholder="Field label (e.g. ASIC agent)"
              />
              <SelectField className="lg:w-36" value={attachTo} onChange={(e) => setAttachTo(e.target.value as "ENTITY" | "CONTACT")}>
                <option value="ENTITY">Entity</option>
                <option value="CONTACT">Contact</option>
              </SelectField>
              <SelectField className="lg:w-40" value={fieldType} onChange={(e) => setFieldType(e.target.value as typeof fieldType)}>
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
                {createCustomField.isPending ? "Adding…" : "Add field"}
              </Button>
            </div>
            <div className="overflow-hidden rounded-xl border border-border/60 dark:border-white/10">
              <table className="portal-data-table">
                <thead>
                  <tr>
                    <th>Label</th>
                    <th>Attached to</th>
                  </tr>
                </thead>
                <tbody>
                  {customFieldsRows.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="py-10 text-center text-sm text-muted-foreground">
                        No custom fields yet.
                      </td>
                    </tr>
                  ) : (
                    customFieldsRows.map((f) => (
                      <tr key={f.id}>
                        <td className="font-medium">{f.label}</td>
                        <td>
                          <span className="crm-pill">{f.attachTo}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {settingsTab === "filters" ? (
          <div className="crm-surface space-y-4 p-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Saved filters</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quick presets for the entity list (starting template: Active status).
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Input
                value={filterName}
                onChange={(e) => setFilterName(e.target.value)}
                className="max-w-md flex-1"
                placeholder="Filter name"
              />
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
                {createSavedFilter.isPending ? "Saving…" : "Save filter"}
              </Button>
            </div>
            <ul className="divide-y divide-border/50 rounded-xl border border-border/60 dark:border-white/10 dark:divide-white/10">
              {savedFilterRows.length === 0 ? (
                <li className="px-4 py-8 text-center text-sm text-muted-foreground">No saved filters yet.</li>
              ) : (
                savedFilterRows.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                    <Bookmark className="size-4 text-indigo-600 opacity-80 dark:text-indigo-400" />
                    <span className="font-medium">{f.name}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}

        {settingsTab === "pipeline" && isStaff ? (
          <div className="crm-surface space-y-4 p-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Kanban column order</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Comma-separated stage keys. All seven stages are always shown; any omitted keys are appended in the
                default order. Valid: {CRM_LEAD_STATUSES.join(", ")}.
              </p>
            </div>
            <textarea
              className="w-full min-h-[100px] rounded-lg border border-border/60 bg-background px-3 py-2.5 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 dark:border-white/10 dark:bg-slate-950"
              value={leadOrderDraft}
              onChange={(e) => setLeadOrderDraft(e.target.value)}
              spellCheck={false}
              aria-label="Lead pipeline stage order"
            />
            <Button
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700"
              disabled={patchHubPreferences.isPending}
              onClick={() => {
                const parts = leadOrderDraft
                  .split(/[,\s]+/)
                  .map((s) => s.trim().toUpperCase())
                  .filter(Boolean);
                const valid = parts.filter((s): s is CrmLeadStatus =>
                  CRM_LEAD_STATUSES.includes(s as CrmLeadStatus),
                );
                const deduped: CrmLeadStatus[] = [];
                const seen = new Set<string>();
                for (const s of valid) {
                  if (!seen.has(s)) {
                    seen.add(s);
                    deduped.push(s);
                  }
                }
                for (const s of CRM_LEAD_STATUSES) {
                  if (!seen.has(s)) deduped.push(s);
                }
                patchHubPreferences.mutate(
                  { leadStageOrder: deduped },
                  {
                    onSuccess: () => {
                      setToast("Pipeline order saved.");
                      setTimeout(() => setToast(null), 1800);
                    },
                    onError: () => {
                      setToast("Could not save pipeline order.");
                      setTimeout(() => setToast(null), 2200);
                    },
                  },
                );
              }}
            >
              {patchHubPreferences.isPending ? "Saving…" : "Save pipeline order"}
            </Button>
          </div>
        ) : null}

        {settingsTab === "masked" ? (
          <div className="crm-surface space-y-6 p-5">
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 dark:border-amber-500/25 dark:bg-amber-950/30">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" />
              <div className="text-sm">
                <p className="font-semibold text-foreground">Sensitive fields stay masked</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Register keys such as <code className="rounded bg-muted px-1 py-0.5 text-[11px]">tfn</code> or{" "}
                  <code className="rounded bg-muted px-1 py-0.5 text-[11px]">accountNumber</code>. Viewing raw values requires your{" "}
                  <span className="font-medium text-foreground">account password</span> for this session — same pattern as banking apps.
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Lock className="size-4 text-indigo-600 dark:text-indigo-400" />
                  Step 1 — Protect a field key
                </p>
                <Input
                  value={protectedFieldKey}
                  onChange={(e) => setProtectedFieldKey(e.target.value)}
                  placeholder="e.g. tfn, accountNumber"
                  className="font-mono text-sm"
                />
                <Button
                  size="sm"
                  className="w-full bg-indigo-600 hover:bg-indigo-700"
                  disabled={upsertProtectedFieldPolicy.isPending}
                  onClick={() =>
                    upsertProtectedFieldPolicy.mutate({
                      attachTo: "ENTITY",
                      fieldKey: protectedFieldKey,
                      isProtected: true,
                      requirePassword: true,
                    })
                  }
                >
                  {upsertProtectedFieldPolicy.isPending ? "Saving…" : "Require password to view"}
                </Button>
              </div>

              <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <KeyRound className="size-4 text-indigo-600 dark:text-indigo-400" />
                  Step 2 — Reveal (masked as ****)
                </p>
                <Input
                  value={revealPassword}
                  onChange={(e) => setRevealPassword(e.target.value)}
                  type="password"
                  autoComplete="current-password"
                  placeholder="Your login password"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={revealPassword.trim().length === 0 || revealProtectedField.isPending}
                  onClick={() =>
                    revealProtectedField.mutate({
                      attachTo: "ENTITY",
                      fieldKey: protectedFieldKey,
                      password: revealPassword,
                    })
                  }
                >
                  <Eye className="mr-2 size-4 opacity-70" />
                  {revealProtectedField.isPending ? "Checking…" : "Reveal value"}
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {toast ? (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
            {toast}
          </p>
        ) : null}
      </div>
    </section>
  );
}
