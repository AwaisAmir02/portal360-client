"use client";

import { useMemo } from "react";
import { Building2, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";

type EntityNode = {
  id: string;
  entityName: string;
  entityType?: string | null;
  children?: EntityNode[];
};

type OwnershipRow = {
  id?: string;
  entityId: string;
  ownerEntityId?: string | null;
  ownerContactId?: string | null;
  percentage?: string | number | Record<string, unknown> | null;
  ownerContact?: { id: string; firstName: string; lastName: string } | null;
  ownerEntity?: { id: string; entityName: string } | null;
};

function entityIcon(type?: string | null) {
  if (type === "INDIVIDUAL") return "👤";
  if (type === "TRUST" || type === "SUPERANNUATION_FUND") return "🛡️";
  return "🏢";
}

function extractNumericPercentage(raw: unknown): number | null {
  if (raw == null) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const t = raw.trim().replace(/%/g, "");
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    if ("value" in o && o.value != null) return extractNumericPercentage(o.value);
    const withNum = (raw as { toNumber?: () => unknown }).toNumber;
    if (typeof withNum === "function") {
      try {
        const v = withNum.call(raw);
        if (typeof v === "number" && Number.isFinite(v)) return v;
        return extractNumericPercentage(v);
      } catch {
        return null;
      }
    }
    const withStr = (raw as { toString?: () => string }).toString;
    if (typeof withStr === "function") {
      const s = withStr.call(raw);
      if (s && s !== "[object Object]") return extractNumericPercentage(s);
    }
  }
  return null;
}

function pctLabel(raw: unknown): string | null {
  const n = extractNumericPercentage(raw);
  if (n == null) return null;
  const formatted =
    Number.isInteger(n) || Math.abs(n - Math.round(n)) < 1e-9
      ? String(Math.round(n))
      : (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, "");
  return `${formatted}%`;
}

function contactDisplayName(c: {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  id: string;
}) {
  const name = `${(c.firstName ?? "").trim()} ${(c.lastName ?? "").trim()}`.trim();
  return name || c.email || c.id;
}

export function ClientOwnershipHierarchy(props: {
  clientLabel: string;
  root: EntityNode;
  ownerships: OwnershipRow[];
  /** Entity list rows (includes `contacts` when API embeds them) — used to show contacts under each entity column. */
  entityRows?: CrmEntityV2ListRow[];
}) {
  const topEntities = useMemo(() => {
    const kids = props.root.children ?? [];
    return kids.length ? kids : [props.root];
  }, [props.root]);

  const ownershipByEntityId = useMemo(() => {
    const map = new Map<string, OwnershipRow[]>();
    for (const o of props.ownerships ?? []) {
      if (!o?.entityId) continue;
      const arr = map.get(o.entityId) ?? [];
      arr.push(o);
      map.set(o.entityId, arr);
    }
    return map;
  }, [props.ownerships]);

  const entityById = useMemo(() => {
    const m = new Map<string, CrmEntityV2ListRow>();
    for (const row of props.entityRows ?? []) {
      if (row?.id) m.set(row.id, row);
    }
    return m;
  }, [props.entityRows]);

  const cols = Math.max(1, Math.min(6, topEntities.length));
  const gridTemplateColumns = `repeat(${cols}, minmax(240px, 1fr))`;

  return (
    <section className="rounded-2xl border border-border/60 bg-gradient-to-b from-muted/15 to-background p-4 shadow-sm dark:border-white/10">
      <div className="w-full overflow-x-auto">
        <div
          className="mx-auto min-w-[840px] max-w-[1400px]"
          style={{ display: "grid", gridTemplateColumns, columnGap: 20 }}
        >
          {/* Client header (spans all columns) */}
          <div
            className="col-span-full flex flex-col items-center"
            style={{ gridColumn: `1 / span ${cols}` }}
          >
            <div className="rounded-2xl border border-indigo-200/60 bg-indigo-500/[0.06] px-6 py-3 text-center shadow-sm dark:border-indigo-500/25 dark:bg-indigo-950/30">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-700 dark:text-indigo-300">
                Client
              </p>
              <p className="mt-1 max-w-[640px] truncate text-sm font-semibold text-foreground">
                {props.clientLabel}
              </p>
              <p className="mt-1.5 max-w-[560px] text-[11px] leading-snug text-muted-foreground">
                Top-level entities linked to this client tree; each column shows that entity’s contacts and ownership.
              </p>
            </div>
            <div className="h-4 w-px bg-border/70 dark:bg-white/10" />
          </div>

          {/* Horizontal connector + vertical drops */}
          <div className="col-span-full relative h-10" style={{ gridColumn: `1 / span ${cols}` }}>
            {/* Horizontal line */}
            <div className="absolute left-3 right-3 top-4 h-px bg-border/70 dark:bg-white/10" />
            {/* Drops per column */}
            {Array.from({ length: cols }).map((_, i) => (
              <div
                key={i}
                className="absolute top-4 h-6 w-px bg-border/70 dark:bg-white/10"
                style={{
                  left: `calc(${((i + 0.5) / cols) * 100}% - 0.5px)`,
                }}
              />
            ))}
          </div>

          {/* Entities + owners columns */}
          {topEntities.slice(0, cols).map((e) => {
            const owners = ownershipByEntityId.get(e.id) ?? [];
            const fullEntity = entityById.get(e.id);
            const entityContacts = fullEntity?.contacts ?? [];
            return (
              <div key={e.id} className="flex flex-col items-stretch">
                {/* Entity card */}
                <div className="relative rounded-2xl border border-border/60 bg-white px-4 py-3 shadow-sm dark:border-white/10 dark:bg-neutral-950">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 shrink-0 text-[12px]">{entityIcon(e.entityType)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{e.entityName}</p>
                      <p className="text-[11px] text-muted-foreground">{e.entityType ?? "ENTITY"}</p>
                    </div>
                    <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  </div>
                  <div className="mt-3 border-t border-border/40 pt-2 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Contacts on this entity
                      {entityContacts.length > 0 ? (
                        <span className="ml-1 font-semibold text-foreground/80">({entityContacts.length})</span>
                      ) : null}
                    </p>
                    {entityContacts.length === 0 ? (
                      <p className="mt-1 text-[11px] text-muted-foreground">None listed on this entity.</p>
                    ) : (
                      <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto text-[11px]">
                        {entityContacts.map((c) => (
                          <li key={c.id} className="flex min-w-0 items-center justify-between gap-2">
                            <span className="min-w-0 truncate">{contactDisplayName(c)}</span>
                            {c.role ? (
                              <span className="shrink-0 rounded-md bg-muted/60 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                                {c.role}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* vertical trunk to owners */}
                <div className="relative flex justify-center">
                  <div className="h-5 w-px bg-border/70 dark:bg-white/10" />
                </div>

                {/* Owners block with trunk + branches */}
                <div className="relative rounded-2xl border border-border/60 bg-muted/10 p-3 dark:border-white/10">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Ownership
                  </p>

                  {owners.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No ownership rows yet.</p>
                  ) : (
                    <div className="relative space-y-2 pl-4">
                      {/* trunk */}
                      <div className="absolute bottom-3 left-2 top-7 w-px bg-border/70 dark:bg-white/10" />

                      {owners.map((o, oi) => {
                        const ownerName =
                          o.ownerEntity?.entityName ||
                          (o.ownerContact
                            ? `${o.ownerContact.firstName} ${o.ownerContact.lastName}`.trim()
                            : "Owner");
                        const pct = pctLabel(o.percentage);
                        const isEntityOwner = Boolean(o.ownerEntityId);
                        return (
                          <div
                            key={o.id ?? `${o.entityId}_${o.ownerEntityId ?? ""}_${o.ownerContactId ?? ""}_${oi}`}
                            className="relative"
                          >
                            {/* branch */}
                            <div className="absolute left-2 top-1/2 h-px w-4 -translate-y-1/2 bg-border/70 dark:bg-white/10" />
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-background/70 px-3 py-2 text-[12px] dark:border-white/10">
                              <div className="flex min-w-0 items-center gap-2">
                                {isEntityOwner ? (
                                  <Users className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                                ) : (
                                  <User className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                                )}
                                <span className="min-w-0 truncate">{ownerName}</span>
                              </div>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                                  pct ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground",
                                )}
                              >
                                {pct ?? "—"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* If more entities than cols, show hint */}
          {topEntities.length > cols ? (
            <div className="col-span-full mt-3 text-center text-xs text-muted-foreground" style={{ gridColumn: `1 / span ${cols}` }}>
              Showing first {cols} entities. Link fewer entities to this client record or set a single primary entity to focus the hierarchy.
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

