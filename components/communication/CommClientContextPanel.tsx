"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import { resolveEntityPrimaryEmail } from "@/lib/crm-v2/entity-email";
import type { TeamMemberRow } from "@/hooks/use-team-members";
import { Loader2, Search, Store, Users } from "lucide-react";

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
  teamMembers,
  selectedTeamMemberId,
  onSelectTeamMember,
  onModeChange,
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
  teamMembers: TeamMemberRow[];
  selectedTeamMemberId?: string | null;
  onSelectTeamMember?: (id: string) => void;
  onModeChange?: (mode: "client" | "team") => void;
}) {
  const [mode, setMode] = React.useState<"client" | "team">("client");
  const setModeWithNotify = React.useCallback(
    (next: "client" | "team") => {
      setMode(next);
      onModeChange?.(next);
    },
    [onModeChange],
  );
  const q = search.trim().toLowerCase();
  const filteredTeam = React.useMemo(
    () =>
      teamMembers.filter((m) => {
        const name = (m.fullName ?? `${m.firstName ?? ""} ${m.lastName ?? ""}`).trim().toLowerCase();
        const email = (m.email ?? "").toLowerCase();
        return !q || name.includes(q) || email.includes(q);
      }),
    [q, teamMembers],
  );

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
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
              {mode === "client" ? "CRM clients" : "Team members"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {mode === "client"
                ? "Pick the client that drives inbox, notes, files, and scheduling."
                : "Use team view to check staff presence quickly."}
            </p>
          </div>
          <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground dark:bg-white/[0.06]">
            {mode === "client" ? entities.length : filteredTeam.length}
          </span>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80" />
          <Input
            className="h-11 rounded-2xl border-border/70 bg-white pl-10 text-sm shadow-sm dark:border-white/10 dark:bg-neutral-900"
            placeholder={mode === "client" ? "Search client or email" : "Search team or email"}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label={mode === "client" ? "Search CRM clients" : "Search team members"}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-border/60 bg-background p-1">
          <button
            type="button"
            className={cn(
              "rounded-lg px-2 py-1.5 text-xs font-medium transition",
              mode === "client" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
            onClick={() => setModeWithNotify("client")}
          >
            Client
          </button>
          <button
            type="button"
            className={cn(
              "rounded-lg px-2 py-1.5 text-xs font-medium transition",
              mode === "team" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
            onClick={() => setModeWithNotify("team")}
          >
            Team
          </button>
        </div>

        <div className="mt-4 min-h-0 space-y-2 overflow-y-auto pr-1">
          {crmLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : mode === "client" && entities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/70 bg-white/70 px-4 py-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-sm font-semibold text-foreground">No clients available</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Add CRM entities first, then the context list will populate here.
              </p>
            </div>
          ) : mode === "team" && filteredTeam.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/70 bg-white/70 px-4 py-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-sm font-semibold text-foreground">No team members found</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Try a different search or add members in Team settings.
              </p>
            </div>
          ) : mode === "client" ? (
            entities.map((entity) => {
              const active = entity.id === selectedEntityId;
              const primaryEmail = resolveEntityPrimaryEmail(entity) ?? entity.email ?? "No email";
              const contactsCount = entity.contacts?.length ?? 0;
              const online = (entity.status ?? "").toUpperCase() === "ACTIVE";
              const initials = entity.entityName.trim().charAt(0).toUpperCase() || "C";
              return (
                <button
                  key={entity.id}
                  type="button"
                  onClick={() => onSelectEntity(entity.id)}
                  className={cn(
                    "w-full rounded-2xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
                    active
                      ? "border-[#6366F1]/30 bg-[#6366F1]/10 shadow-sm shadow-[#6366F1]/10"
                      : "border-transparent bg-white/80 hover:border-border/70 hover:bg-white dark:bg-white/[0.03] dark:hover:border-white/10 dark:hover:bg-white/[0.05]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground dark:bg-white/[0.08]">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-foreground">{entity.entityName}</p>
                        <p className="truncate text-[10px] text-muted-foreground">{primaryEmail}</p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                        online
                          ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", online ? "bg-emerald-500" : "bg-muted-foreground/60")} />
                      {online ? "online" : "offline"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3" />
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
          ) : (
            filteredTeam.map((member) => {
              const fullName =
                member.fullName?.trim() ||
                `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim() ||
                member.email;
              const presence = member.presenceStatus ?? "offline";
              const online = presence === "online" || presence === "on_call";
              const active = selectedTeamMemberId === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onSelectTeamMember?.(member.id)}
                  className={cn(
                    "w-full rounded-2xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
                    active
                      ? "border-[#6366F1]/30 bg-[#6366F1]/10 shadow-sm shadow-[#6366F1]/10"
                      : "border-transparent bg-white/80 hover:border-border/70 hover:bg-white dark:bg-white/[0.03] dark:hover:border-white/10 dark:hover:bg-white/[0.05]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="relative inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[10px] font-semibold text-muted-foreground dark:bg-white/[0.08]">
                        {member.profileImage ? (
                          <Image
                            src={member.profileImage}
                            alt={fullName}
                            width={28}
                            height={28}
                            className="h-full w-full object-cover"
                            unoptimized
                          />
                        ) : (
                          fullName.trim().charAt(0).toUpperCase()
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-foreground">{fullName}</p>
                        <p className="truncate text-[10px] text-muted-foreground">{member.email}</p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
                        presence === "on_call"
                          ? "border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          : online
                            ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "bg-muted text-muted-foreground",
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", online ? "bg-emerald-500" : "bg-muted-foreground/60")} />
                      {presence === "on_call" ? "on call" : online ? "online" : "offline"}
                    </span>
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
