"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Loader2 } from "lucide-react";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { usePortalSession } from "@/hooks/use-portal-session";
import { apiErrorMessage } from "@/lib/api-client";
import * as React from "react";

export function CrmContactsView({
  query,
  onQueryChange,
  onAddContact,
  onShareInvite,
}: {
  query: string;
  onQueryChange: (v: string) => void;
  onAddContact: () => void;
  onShareInvite: () => void;
}) {
  const { data: session } = usePortalSession();
  const { data: members = [], isLoading, isError, error } = useTeamMembersQuery();

  const orgName = React.useMemo(() => {
    const d = session?.clientRes?.data as Record<string, unknown> | undefined;
    if (!d) return "Your organization";
    return (
      (typeof d.companyName === "string" && d.companyName) ||
      (typeof d.name === "string" && d.name) ||
      "Your organization"
    );
  }, [session]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (!q) return true;
      const name = (m.fullName || [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email || "").toLowerCase();
      return name.includes(q) || (m.email || "").toLowerCase().includes(q);
    });
  }, [members, query]);

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center gap-2 rounded-3xl border border-border/60 bg-white/90 dark:border-white/10">
        <Loader2 className="size-7 animate-spin text-[#6366F1]" />
        <span className="text-sm text-muted-foreground">Loading team directory…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-6 text-sm">
        <p className="font-semibold">Contacts unavailable</p>
        <p className="mt-1 text-muted-foreground">
          {apiErrorMessage(error) || "Team listing requires owner/staff access (GET /api/team/members)."}
        </p>
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search people by name or email..." className="h-9 rounded-lg border-border/60 bg-background pl-9" />
        </div>
        <Button size="sm" className="h-9 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onAddContact}>
          Add Contact
        </Button>
      </div>

      <div className="rounded-2xl border border-border/60 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 p-4 dark:border-white/10">
          <div>
            <p className="text-2xl font-semibold tracking-tight">{orgName}</p>
            <p className="text-xs text-muted-foreground">Team members from GET /api/team/members</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="h-8 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onAddContact}>
              Add Contacts
            </Button>
            <Button variant="outline" size="sm" className="h-8 rounded-lg" onClick={onShareInvite}>
              Invite
            </Button>
          </div>
        </div>
        <div className="grid gap-3 p-4 md:grid-cols-2">
          {filtered.length === 0 ? (
            <p className="col-span-full text-center text-sm text-muted-foreground">No team members match your search.</p>
          ) : (
            filtered.map((c) => {
              const display =
                c.fullName ||
                [c.firstName, c.lastName].filter(Boolean).join(" ") ||
                c.email;
              return (
                <div key={c.id} className="rounded-xl border border-border/60 bg-muted/15 p-3 dark:border-white/10">
                  <p className="text-sm font-semibold">{display}</p>
                  <p className="text-[11px] uppercase text-muted-foreground">{c.role}</p>
                  <p className="mt-2 text-xs text-[#6366F1]">{c.email}</p>
                  <p className="text-xs text-muted-foreground">{c.isActive ? "Active" : "Inactive"}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
