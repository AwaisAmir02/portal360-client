"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiErrorMessage, apiPatch } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import {
  derivePortalLabels,
  portalSessionQueryKey,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Loader2, Pencil } from "lucide-react";

export function FileCenterCompanyCard({ canEdit }: { canEdit: boolean }) {
  const { data: session } = usePortalSession();
  const qc = useQueryClient();
  const { companyName } = React.useMemo(() => derivePortalLabels(session), [session]);
  const org = (session?.clientRes?.data ?? {}) as Record<string, unknown>;
  const clientId = typeof org.id === "string" ? org.id : undefined;

  const [editing, setEditing] = React.useState(false);
  const [name, setName] = React.useState(companyName ?? "");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    setName(companyName ?? "");
  }, [companyName]);

  if (!canEdit || !clientId) return null;

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    setErr(null);
    try {
      const raw = await apiPatch<ApiSuccessEnvelope<unknown>, { companyName: string }>("/api/client", {
        companyName: n,
      });
      unwrapApiData(raw);
      await qc.invalidateQueries({ queryKey: portalSessionQueryKey });
      setEditing(false);
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-background/80 p-4 shadow-sm ring-1 ring-black/5 dark:bg-white/[0.03] dark:ring-white/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
            <Building2 className="size-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Workspace</p>
            {editing ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Input
                  className="h-9 max-w-xs rounded-lg"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Company name"
                />
                <Button size="sm" className="h-9 rounded-lg bg-indigo-600 px-3 text-white" disabled={busy || !name.trim()} onClick={() => void save()}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : "Save"}
                </Button>
                <Button size="sm" variant="ghost" className="h-9 rounded-lg px-3" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <p className="mt-1 text-base font-semibold text-foreground dark:text-white">{companyName ?? "—"}</p>
            )}
            {err ? <p className="mt-2 text-xs text-red-600">{err}</p> : null}
          </div>
        </div>
        {!editing ? (
          <Button type="button" size="sm" variant="outline" className="h-8 rounded-lg gap-1.5 px-3" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" /> Edit
          </Button>
        ) : null}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Shown across the shell and Communication Center.
      </p>
    </div>
  );
}
