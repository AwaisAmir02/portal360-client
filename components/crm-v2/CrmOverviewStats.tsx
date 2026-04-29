"use client";

import { useMemo } from "react";
import { useCrmV2Entities, useCrmV2Hierarchy } from "@/hooks/crm-v2/use-crm-v2";

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function CrmOverviewStats() {
  const { data: entitiesData } = useCrmV2Entities();
  const { data: hierarchy } = useCrmV2Hierarchy();
  const rows = entitiesData?.rows ?? [];

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((x) => x.status === "ACTIVE").length;
    const inactive = rows.filter((x) => x.status === "INACTIVE").length;
    const entityTypes = new Set(rows.map((x) => x.entityType)).size;
    const ownershipLinks = (hierarchy?.ownerships ?? []).length;
    const roots = (hierarchy?.tree ?? []).length;
    return { total, active, inactive, entityTypes, ownershipLinks, roots };
  }, [rows, hierarchy?.ownerships, hierarchy?.tree]);

  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard label="Total Entities" value={String(stats.total)} hint="All registered clients/entities" />
      <StatCard label="Active Entities" value={String(stats.active)} hint="Operational entities" />
      <StatCard label="Inactive Entities" value={String(stats.inactive)} hint="Dormant/closed entities" />
      <StatCard label="Entity Types" value={String(stats.entityTypes)} hint="Company/Individual/Trust mix" />
      <StatCard label="Ownership Links" value={String(stats.ownershipLinks)} hint="Mapped ownership relations" />
      <StatCard label="Hierarchy Roots" value={String(stats.roots)} hint="Top-level groups/entities" />
    </section>
  );
}
