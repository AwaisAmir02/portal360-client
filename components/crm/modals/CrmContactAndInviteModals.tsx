"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import {
  useCreateTeamMemberMutation,
} from "@/hooks/use-team-members";
import { apiErrorMessage } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

export function AddContactModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createMember = useCreateTeamMemberMutation();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    createMember.reset();
    setEmail("");
    setPassword("");
    setFullName("");
    setPhone("");
    // Only when modal opens — not on mutation identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || password.length < 8) return;
    createMember.mutate(
      {
        email: trimmed,
        password,
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || undefined,
      },
      {
        onSuccess: () => onClose(),
      },
    );
  };

  const errMsg = createMember.isError ? apiErrorMessage(createMember.error) : null;

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Add team contact"
      subtitle="Creates a portal user under your workspace (POST /api/team/members)."
      footer={
        <>
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={createMember.isPending}>
            Cancel
          </Button>
          <Button
            size="sm"
            type="submit"
            form="add-contact-form"
            className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
            disabled={createMember.isPending || !email.trim() || password.length < 8}
          >
            {createMember.isPending ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Adding…
              </>
            ) : (
              "Add contact"
            )}
          </Button>
        </>
      }
      maxWidth="max-w-lg"
    >
      <form id="add-contact-form" className="space-y-3" onSubmit={handleSubmit}>
        {errMsg ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errMsg}
          </p>
        ) : null}
        <div className="grid gap-2">
          <label className="text-xs font-semibold uppercase text-muted-foreground">Email</label>
          <Input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="h-10"
          />
        </div>
        <div className="grid gap-2">
          <label className="text-xs font-semibold uppercase text-muted-foreground">Temporary password</label>
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
            className="h-10"
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Full name</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Optional" className="h-10" />
          </div>
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Phone</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Optional" className="h-10" />
          </div>
        </div>
      </form>
    </CrmModalShell>
  );
}

export function ShareInviteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Share Invite Client"
      subtitle="Share invite to client via email"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" className="bg-[#6366F1] text-white hover:bg-[#5558E3]">
            Share invite
          </Button>
        </>
      }
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="rounded-xl border border-border/60 p-3">
          <p className="mb-2 text-sm font-semibold">Basic Information</p>
          <Input placeholder="Enter email address" />
        </div>
        <div className="rounded-xl border border-border/60 p-3">
          <p className="mb-2 text-sm font-semibold">Organization & role</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Select organization</option></select>
            <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Client</option></select>
          </div>
        </div>
        <div className="rounded-xl border border-border/60 p-3">
          <p className="mb-2 text-sm font-semibold">Status & permissions</p>
          <label className="flex items-center justify-between py-1.5 text-sm">Active <input type="checkbox" className="size-4 accent-[#6366F1]" defaultChecked /></label>
          <label className="flex items-center justify-between py-1.5 text-sm">Portal access <input type="checkbox" className="size-4 accent-[#6366F1]" /></label>
          <label className="flex items-center justify-between py-1.5 text-sm">Primary contact <input type="checkbox" className="size-4 accent-[#6366F1]" defaultChecked /></label>
        </div>
      </div>
    </CrmModalShell>
  );
}
