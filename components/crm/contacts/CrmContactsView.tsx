"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Loader2, Trash2 } from "lucide-react";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import {
  useCrmContactsQuery,
  useDeleteCrmContactMutation,
} from "@/hooks/use-crm-contacts";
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
  const { data: members = [], isLoading: teamLoading, isError: teamError, error: teamErr } =
    useTeamMembersQuery();
  const {
    data: crmContacts = [],
    isLoading: crmLoading,
    isError: crmError,
    error: crmErr,
  } = useCrmContactsQuery(query);
  const deleteContact = useDeleteCrmContactMutation();

  const orgName = React.useMemo(() => {
    const d = session?.clientRes?.data as Record<string, unknown> | undefined;
    if (!d) return "Your organization";
    return (
      (typeof d.companyName === "string" && d.companyName) ||
      (typeof d.name === "string" && d.name) ||
      "Your organization"
    );
  }, [session]);

  const filteredMembers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (!q) return true;
      const name = (m.fullName || [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email || "").toLowerCase();
      return name.includes(q) || (m.email || "").toLowerCase().includes(q);
    });
  }, [members, query]);

  const loading = teamLoading || crmLoading;
  const err = teamError ? teamErr : crmError ? crmErr : null;

  if (loading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center gap-2 rounded-3xl border border-border/60 bg-white/90 dark:border-white/10">
        <Loader2 className="size-7 animate-spin text-[#6366F1]" />
        <span className="text-sm text-muted-foreground">Loading contacts…</span>
      </div>
    );
  }

  if (err) {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-6 text-sm">
        <p className="font-semibold">Could not load contacts</p>
        <p className="mt-1 text-muted-foreground">{apiErrorMessage(err)}</p>
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search CRM contacts and team…"
            className="h-11 rounded-lg border-border/60 bg-background pl-10"
          />
        </div>
        <Button size="sm" className="h-11 rounded-lg px-4 bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onAddContact}>
          Add CRM contact
        </Button>
        <Button variant="outline" size="sm" className="h-11 rounded-lg px-4" onClick={onShareInvite}>
          Invite
        </Button>
      </div>

      <div className="mb-4 rounded-2xl border border-border/60 p-4 dark:border-white/10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-foreground">CRM contacts</h2>
            <p className="text-xs text-muted-foreground">People stored for sales (GET /api/crm/contacts)</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {crmContacts.length === 0 ? (
            <p className="col-span-full text-center text-sm text-muted-foreground">
              No CRM contacts yet. Add one to track people against deals.
            </p>
          ) : (
            crmContacts.map((c) => {
              const name =
                [c.firstName, c.lastName].filter(Boolean).join(" ").trim() ||
                c.email ||
                "—";
              return (
                <div
                  key={c.id}
                  className="flex flex-col gap-1 rounded-xl border border-border/60 bg-muted/15 p-3 dark:border-white/10"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{name}</p>
                      <p className="text-xs text-muted-foreground">{c.jobTitle || "—"}</p>
                      <p className="mt-1 text-xs text-[#6366F1]">{c.email || "—"}</p>
                      <p className="text-xs text-muted-foreground">{c.phone || "—"}</p>
                      {c.companyName ? (
                        <p className="text-xs text-muted-foreground">{c.companyName}</p>
                      ) : null}
                      {c.crmLead ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Deal: <span className="font-medium text-foreground">{c.crmLead.title}</span>
                        </p>
                      ) : null}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label="Delete contact"
                      disabled={deleteContact.isPending}
                      onClick={() => {
                        if (window.confirm("Delete this CRM contact?")) deleteContact.mutate(c.id);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 p-4 dark:border-white/10">
          <div>
            <p className="text-xl font-semibold tracking-tight">{orgName}</p>
            <p className="text-xs text-muted-foreground">Workspace team (GET /api/team/members)</p>
          </div>
        </div>
        <div className="grid gap-3 p-4 md:grid-cols-2">
          {filteredMembers.length === 0 ? (
            <p className="col-span-full text-center text-sm text-muted-foreground">No team members match your search.</p>
          ) : (
            filteredMembers.map((c) => {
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
