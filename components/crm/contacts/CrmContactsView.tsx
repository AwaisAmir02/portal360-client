"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { crmOrganizations } from "@/components/crm/crm-mock-data";
import { Search } from "lucide-react";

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
  const filteredOrgs = crmOrganizations.filter((org) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    if (org.name.toLowerCase().includes(q)) return true;
    return org.contacts.some((c) => `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  });

  return (
    <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search contacts by name or email..." className="h-9 rounded-lg border-border/60 bg-background pl-9" />
        </div>
        <Button variant="outline" size="sm" className="h-9 rounded-lg text-xs">
          All Clients
        </Button>
        <Button variant="outline" size="sm" className="h-9 rounded-lg text-xs">
          All Types
        </Button>
        <Button size="sm" className="h-9 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onAddContact}>
          Add Contact
        </Button>
      </div>

      <div className="space-y-4">
        {filteredOrgs.map((org) => (
          <div key={org.id} className="rounded-2xl border border-border/60 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 p-4 dark:border-white/10">
              <div>
                <p className="text-2xl font-semibold tracking-tight">{org.name}</p>
                <p className="text-xs text-muted-foreground">{org.subtitle}</p>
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
              {org.contacts.map((c) => (
                <div key={c.id} className="rounded-xl border border-border/60 bg-muted/15 p-3 dark:border-white/10">
                  <p className="text-sm font-semibold">{c.firstName} {c.lastName}</p>
                  <p className="text-[11px] uppercase text-muted-foreground">{c.position}</p>
                  <p className="mt-2 text-xs text-[#6366F1]">{c.email}</p>
                  <p className="text-xs text-muted-foreground">{c.phone}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

