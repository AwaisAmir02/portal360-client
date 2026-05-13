"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { Loader2, Save } from "lucide-react";
import {
  useVerifimeSettingsQuery,
  useVerifimeSettingsMutation,
  useVerifimePricingQuery,
  type VerifimeSettings,
} from "@/hooks/use-verifime";

export default function VerifimeSettingsPage() {
  const settingsQuery = useVerifimeSettingsQuery();
  const pricingQuery = useVerifimePricingQuery();
  const saveMut = useVerifimeSettingsMutation();

  const [freq, setFreq] = React.useState<VerifimeSettings["verificationFrequency"]>("yearly");
  const [autoRun, setAutoRun] = React.useState(false);
  const [defaultChecks, setDefaultChecks] = React.useState<string[]>([]);
  const [favoriteChecks, setFavoriteChecks] = React.useState<string[]>([]);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  React.useEffect(() => {
    if (settingsQuery.data) {
      setFreq(settingsQuery.data.verificationFrequency ?? "yearly");
      setAutoRun(settingsQuery.data.autoRunChecks ?? false);
      setDefaultChecks(settingsQuery.data.defaultChecks ?? []);
      setFavoriteChecks(settingsQuery.data.favoriteChecks ?? []);
    }
  }, [settingsQuery.data]);

  React.useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const nonPoaItems = React.useMemo(() => {
    if (!pricingQuery.data) return [];
    return Object.entries(pricingQuery.data)
      .filter(([, item]) => !item.isPOA)
      .map(([key, item]) => ({ key, label: item.label }));
  }, [pricingQuery.data]);

  const allItems = React.useMemo(() => {
    if (!pricingQuery.data) return [];
    return Object.entries(pricingQuery.data).map(([key, item]) => ({ key, label: item.label }));
  }, [pricingQuery.data]);

  const toggleCheck = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, key: string) => {
    setList((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);
  };

  const handleSave = async () => {
    try {
      await saveMut.mutateAsync({ verificationFrequency: freq, autoRunChecks: autoRun, defaultChecks, favoriteChecks });
      setToast({ type: "success", text: "Settings saved successfully" });
    } catch (e) {
      setToast({ type: "error", text: apiErrorMessage(e) });
    }
  };

  if (settingsQuery.isLoading) {
    return <div className="space-y-4">{[1, 2, 3].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}</div>;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Verification Frequency */}
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Verification Frequency</p>
          <p className="text-xs text-muted-foreground mt-0.5">How often clients are re-verified</p>
        </div>
        <SelectField
          value={freq}
          onChange={(e) => setFreq(e.target.value as VerifimeSettings["verificationFrequency"])}
          className="max-w-xs"
        >
          <option value="one_time">One Time Only</option>
          <option value="yearly">Yearly</option>
          <option value="every_2_years">Every 2 Years</option>
        </SelectField>
      </div>

      {/* Auto-Run Checks */}
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Auto-Run Checks</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {autoRun
              ? "Checks will run automatically and bill your account when due"
              : "You'll be notified when checks are due and must confirm manually"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAutoRun(!autoRun)}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 transition-colors",
            autoRun ? "border-emerald-600 bg-emerald-600" : "border-border bg-muted"
          )}
          role="switch"
          aria-checked={autoRun}
        >
          <span className={cn(
            "pointer-events-none inline-block size-4 rounded-full bg-white shadow transition-transform",
            autoRun ? "translate-x-5" : "translate-x-0"
          )} />
        </button>
      </div>

      {/* Default Checks */}
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Default Checks</p>
          <p className="text-xs text-muted-foreground mt-0.5">Pre-select these checks for new client schedules</p>
        </div>
        {pricingQuery.isLoading ? (
          <div className="h-8 w-32 animate-pulse rounded bg-muted" />
        ) : (
          <div className="flex flex-wrap gap-2">
            {nonPoaItems.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleCheck(defaultChecks, setDefaultChecks, key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  defaultChecks.includes(key)
                    ? "border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border/60 bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Favorite Checks */}
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Favorite Checks</p>
          <p className="text-xs text-muted-foreground mt-0.5">Show these checks prominently in the selection UI</p>
        </div>
        {pricingQuery.isLoading ? (
          <div className="h-8 w-32 animate-pulse rounded bg-muted" />
        ) : (
          <div className="flex flex-wrap gap-2">
            {allItems.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleCheck(favoriteChecks, setFavoriteChecks, key)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  favoriteChecks.includes(key)
                    ? "border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border/60 bg-background text-muted-foreground hover:bg-muted"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Save */}
      <Button
        className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
        disabled={saveMut.isPending}
        onClick={() => void handleSave()}
      >
        {saveMut.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        Save Settings
      </Button>

      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed bottom-6 right-6 z-50 rounded-xl px-4 py-3 text-sm font-medium shadow-xl",
          toast.type === "success" ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
        )}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
