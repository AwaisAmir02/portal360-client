"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Loader2, Trash2, Pencil, LayoutGrid, List } from "lucide-react";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import {
  useCrmContactsQuery,
  useDeleteCrmContactMutation,
  useUpdateCrmContactMutation,
  type CrmContactRecord,
} from "@/hooks/use-crm-contacts";
import { usePortalSession } from "@/hooks/use-portal-session";
import { apiErrorMessage } from "@/lib/api-client";
import * as React from "react";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";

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
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [editContact, setEditContact] = React.useState<CrmContactRecord | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [editForm, setEditForm] = React.useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    jobTitle: "",
    companyName: "",
    notes: "",
  });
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
  const updateContact = useUpdateCrmContactMutation();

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
  const crmCount = crmContacts.length;
  const teamCount = filteredMembers.length;

  if (loading) {
    return (
      <div className="space-y-3 rounded-3xl border border-border/60 bg-white/90 p-4 dark:border-white/10 dark:bg-neutral-900/85">
        <div className="h-11 animate-pulse rounded-xl bg-muted/40" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="h-20 animate-pulse rounded-xl bg-muted/35" />
          <div className="h-20 animate-pulse rounded-xl bg-muted/35" />
          <div className="h-20 animate-pulse rounded-xl bg-muted/35" />
        </div>
        <div className="h-[240px] animate-pulse rounded-2xl bg-muted/30" />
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
    <section className="space-y-4 rounded-3xl border border-border/60 bg-white/95 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/88">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-neutral-950/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">CRM contacts</p>
          <p className="mt-1 text-3xl font-black tracking-tight">{crmCount}</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-neutral-950/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Team members</p>
          <p className="mt-1 text-3xl font-black tracking-tight">{teamCount}</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-neutral-950/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
          <p className="mt-1 truncate text-xl font-bold tracking-tight">{orgName}</p>
        </div>
      </div>

      <div className="mb-2 flex flex-wrap gap-2 rounded-2xl border border-border/60 bg-muted/10 p-2.5 dark:border-white/10 dark:bg-white/[0.02]">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search CRM contacts and team…"
            className="h-11 rounded-xl border-border/60 bg-background pl-10 shadow-sm"
          />
        </div>
        <Button size="sm" className="h-11 rounded-xl px-4 bg-[#6366F1] text-white shadow-sm hover:bg-[#5558E3]" onClick={onAddContact}>
          Add CRM contact
        </Button>
        <Button variant="outline" size="sm" className="h-11 rounded-xl px-4" onClick={onShareInvite}>
          Invite
        </Button>
        <div className="inline-flex rounded-xl border border-border/60 bg-background p-1">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={viewMode === "grid" ? "rounded-lg bg-[#6366F1]/15 px-2.5 py-1.5 text-xs font-semibold text-[#6366F1]" : "rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground"}
          >
            <LayoutGrid className="mr-1 inline size-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={viewMode === "list" ? "rounded-lg bg-[#6366F1]/15 px-2.5 py-1.5 text-xs font-semibold text-[#6366F1]" : "rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground"}
          >
            <List className="mr-1 inline size-3.5" />
            List
          </button>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-border/60 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-neutral-950/30">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">CRM contacts</h2>
            <p className="text-xs text-muted-foreground">People linked to your leads and deals.</p>
          </div>
        </div>
        {viewMode === "grid" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {crmContacts.length === 0 ? (
            <p className="col-span-full text-center text-sm text-muted-foreground">
              No CRM contacts yet. Add one to start tracking people against deals.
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
                  className="flex flex-col gap-1 rounded-xl border border-border/60 bg-muted/10 p-3.5 transition hover:border-[#6366F1]/35 hover:bg-[#6366F1]/[0.03] dark:border-white/10"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/15 text-xs font-bold text-[#6366F1]">
                        {(
                          ([c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.email || "C")
                            .charAt(0)
                            .toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                      <p className="text-sm font-semibold">{name}</p>
                      <p className="text-xs text-muted-foreground">{c.jobTitle || "No role"}</p>
                      <p className="mt-1 text-xs text-[#6366F1]">{c.email || "No email"}</p>
                      <p className="text-xs text-muted-foreground">{c.phone || "No phone"}</p>
                      {c.companyName ? (
                        <p className="text-xs text-muted-foreground">{c.companyName}</p>
                      ) : null}
                      {c.crmLead ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Deal: <span className="font-medium text-foreground">{c.crmLead.title}</span>
                        </p>
                      ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-[#6366F1]"
                        aria-label="Edit contact"
                        onClick={() => {
                          setEditContact(c);
                          setEditForm({
                            firstName: c.firstName ?? "",
                            lastName: c.lastName ?? "",
                            email: c.email ?? "",
                            phone: c.phone ?? "",
                            jobTitle: c.jobTitle ?? "",
                            companyName: c.companyName ?? "",
                            notes: c.notes ?? "",
                          });
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        aria-label="Delete contact"
                        disabled={deleteContact.isPending}
                        onClick={() => setDeleteId(c.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/30 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2 py-2">Name</th>
                  <th className="px-2 py-2">Email</th>
                  <th className="px-2 py-2">Phone</th>
                  <th className="px-2 py-2">Company</th>
                  <th className="px-2 py-2">Deal</th>
                  <th className="px-2 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {crmContacts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-2 py-8 text-center text-sm text-muted-foreground">
                      <div className="space-y-2">
                        <p className="font-semibold text-foreground">No contacts found</p>
                        <p className="text-xs text-muted-foreground">Create a contact or clear your search filters.</p>
                        <Button
                          size="sm"
                          className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                          onClick={onAddContact}
                        >
                          Add CRM contact
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  crmContacts.map((c) => {
                    const name = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || "—";
                    return (
                      <tr key={c.id} className="border-b border-border/40 hover:bg-[#6366F1]/[0.03]">
                        <td className="px-2 py-2">{name}</td>
                        <td className="px-2 py-2">{c.email || "—"}</td>
                        <td className="px-2 py-2">{c.phone || "—"}</td>
                        <td className="px-2 py-2">{c.companyName || "—"}</td>
                        <td className="px-2 py-2">{c.crmLead?.title || "—"}</td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            className="mr-3 text-xs font-semibold text-[#6366F1] hover:underline"
                            onClick={() => {
                              setEditContact(c);
                              setEditForm({
                                firstName: c.firstName ?? "",
                                lastName: c.lastName ?? "",
                                email: c.email ?? "",
                                phone: c.phone ?? "",
                                jobTitle: c.jobTitle ?? "",
                                companyName: c.companyName ?? "",
                                notes: c.notes ?? "",
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-rose-600 hover:underline"
                            onClick={() => setDeleteId(c.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border/60 bg-white shadow-sm dark:border-white/10 dark:bg-neutral-950/30">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 p-4 dark:border-white/10">
          <div>
            <p className="text-xl font-bold tracking-tight">{orgName}</p>
            <p className="text-xs text-muted-foreground">Workspace team members</p>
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
                <div key={c.id} className="rounded-xl border border-border/60 bg-muted/10 p-3.5 transition hover:border-[#6366F1]/35 hover:bg-[#6366F1]/[0.03] dark:border-white/10">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold">{display}</p>
                    <span className="rounded-full bg-[#6366F1]/10 px-2 py-1 text-[10px] font-semibold text-[#6366F1]">
                      {c.role}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#6366F1]">{c.email}</p>
                  <p className="text-xs text-muted-foreground">{c.isActive ? "Active" : "Inactive"}</p>
                </div>
              );
            })
          )}
        </div>
      </div>

      <CrmModalShell
        open={Boolean(editContact)}
        onClose={() => setEditContact(null)}
        title="Edit CRM contact"
        subtitle="Update this contact's details."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditContact(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-[#6366F1] text-white"
              disabled={!editContact || updateContact.isPending}
              onClick={async () => {
                if (!editContact) return;
                await updateContact.mutateAsync({
                  id: editContact.id,
                  patch: {
                    firstName: editForm.firstName.trim() || undefined,
                    lastName: editForm.lastName.trim() || undefined,
                    email: editForm.email.trim() || undefined,
                    phone: editForm.phone.trim() || undefined,
                    jobTitle: editForm.jobTitle.trim() || undefined,
                    companyName: editForm.companyName.trim() || undefined,
                    notes: editForm.notes.trim() || undefined,
                  },
                });
                setEditContact(null);
              }}
            >
              {updateContact.isPending ? "Saving..." : "Save changes"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="First name" value={editForm.firstName} onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))} />
          <Input placeholder="Last name" value={editForm.lastName} onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))} />
          <Input placeholder="Email" value={editForm.email} onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))} />
          <Input placeholder="Phone" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} />
          <Input placeholder="Job title" value={editForm.jobTitle} onChange={(e) => setEditForm((p) => ({ ...p, jobTitle: e.target.value }))} />
          <Input placeholder="Company" value={editForm.companyName} onChange={(e) => setEditForm((p) => ({ ...p, companyName: e.target.value }))} />
          <textarea
            className="sm:col-span-2 min-h-[100px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
            placeholder="Notes"
            value={editForm.notes}
            onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </div>
      </CrmModalShell>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete contact?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteContact.isPending}
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteContact.mutateAsync(deleteId);
          setDeleteId(null);
        }}
      />
    </section>
  );
}
