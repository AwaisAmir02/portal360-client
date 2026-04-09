"use client";

import * as React from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import { resolveEntityPrimaryEmail } from "@/lib/crm-v2/entity-email";
import { Loader2, Mail, Search, Store, Users } from "lucide-react";

export function CommClientContextPanel({
  displayName,
  userEmail,
  isClientPortalUser,
  integrationCount,
  crmLoading,
  entities,
  selectedEntityId,
  onSelectEntity,
  search,
  onSearchChange,
}: {
  displayName: string;
  userEmail?: string | null;
  isClientPortalUser: boolean;
  integrationCount: number | null;
  crmLoading: boolean;
  entities: CrmEntityV2ListRow[];
  selectedEntityId: string | null;
  onSelectEntity: (id: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  return (
    <aside className="flex min-h-0 flex-col border-b border-border/60 bg-[#F7F8FC] dark:border-white/10 dark:bg-neutral-950/80 lg:border-b-0 lg:border-r">
      <div className="border-b border-border/60 px-4 py-4 dark:border-white/10">
        <div className="rounded-3xl border border-white/70 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">Client context</p>
              <p className="mt-1 truncate text-sm font-semibold text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{userEmail ?? "—"}</p>
            </div>
            {!isClientPortalUser ? (
              <div className="rounded-2xl border border-[#6366F1]/15 bg-[#6366F1]/8 px-3 py-2 text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6366F1]">Live</p>
                <p className="text-sm font-semibold text-foreground">
                  {integrationCount == null ? "…" : integrationCount}
                </p>
              </div>
            ) : null}
          </div>
          {!isClientPortalUser ? (
            <Link
              href="/marketplace"
              className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-2xl border border-border/70 bg-background px-3 text-xs font-semibold text-foreground transition hover:border-[#6366F1]/30 hover:bg-[#6366F1]/5 dark:border-white/10 dark:bg-neutral-950"
            >
              <Store className="size-3.5 text-[#6366F1]" />
              Open marketplace
            </Link>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">CRM clients</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick the client that drives inbox, notes, files, and scheduling.
            </p>
          </div>
          <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground dark:bg-white/[0.06]">
            {entities.length}
          </span>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80" />
          <Input
            className="h-11 rounded-2xl border-border/70 bg-white pl-10 text-sm shadow-sm dark:border-white/10 dark:bg-neutral-900"
            placeholder="Search client or email"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label="Search CRM clients"
          />
        </div>

        <div className="mt-4 min-h-0 space-y-2 overflow-y-auto pr-1">
          {crmLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : entities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/70 bg-white/70 px-4 py-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-sm font-semibold text-foreground">No clients available</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Add CRM entities first, then the context list will populate here.
              </p>
            </div>
          ) : (
            entities.map((entity) => {
              const active = entity.id === selectedEntityId;
              const primaryEmail = resolveEntityPrimaryEmail(entity) ?? entity.email ?? "No email";
              const contactsCount = entity.contacts?.length ?? 0;
              return (
                <button
                  key={entity.id}
                  type="button"
                  onClick={() => onSelectEntity(entity.id)}
                  className={cn(
                    "w-full rounded-3xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
                    active
                      ? "border-[#6366F1]/30 bg-[#6366F1]/10 shadow-sm shadow-[#6366F1]/10"
                      : "border-transparent bg-white/80 hover:border-border/70 hover:bg-white dark:bg-white/[0.03] dark:hover:border-white/10 dark:hover:bg-white/[0.05]",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{entity.entityName}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Mail className="size-3.5 shrink-0" />
                        <span className="truncate">{primaryEmail}</span>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex size-8 shrink-0 items-center justify-center rounded-2xl text-[10px] font-semibold",
                        active
                          ? "bg-[#6366F1] text-white"
                          : "bg-muted text-muted-foreground dark:bg-white/[0.06]",
                      )}
                    >
                      {entity.entityName.trim().charAt(0).toUpperCase() || "C"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5" />
                      {contactsCount} contact{contactsCount === 1 ? "" : "s"}
                    </span>
                    {entity.status ? (
                      <span className="rounded-full bg-muted px-2 py-0.5 font-medium uppercase tracking-wide dark:bg-white/[0.06]">
                        {entity.status.toLowerCase()}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
