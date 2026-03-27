"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";

export function AddContactModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Add New Contact"
      subtitle="Fill required information"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" className="bg-[#6366F1] text-white hover:bg-[#5558E3]">
            Add contact
          </Button>
        </>
      }
      maxWidth="max-w-2xl"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Input placeholder="First name" />
        <Input placeholder="Last name" />
        <Input placeholder="Email address" />
        <Input placeholder="+1 (555) 000-0000" />
        <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Associated organization</option></select>
        <Input placeholder="Position / title" />
        <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>System role</option><option>Client</option><option>Manager</option><option>Viewer</option></select>
        <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Status</option><option>Active</option><option>Inactive</option></select>
        <Input placeholder="Department" />
        <Input placeholder="LinkedIn / profile URL" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Input placeholder="Address line 1" />
        <Input placeholder="Address line 2" />
        <Input placeholder="City / State" />
        <Input placeholder="Postal code" />
      </div>
      <div className="mt-3">
        <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Profile pic url</label>
        <Input placeholder="https://example.com/profile/default.jpg" />
      </div>
      <div className="mt-3 rounded-xl border border-border/60 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Security & access</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-center justify-between rounded-lg border border-border/60 px-2.5 py-2 text-xs">Portal access <input type="checkbox" className="size-4 accent-[#6366F1]" defaultChecked /></label>
          <label className="flex items-center justify-between rounded-lg border border-border/60 px-2.5 py-2 text-xs">2FA required <input type="checkbox" className="size-4 accent-[#6366F1]" /></label>
          <label className="flex items-center justify-between rounded-lg border border-border/60 px-2.5 py-2 text-xs">Primary contact <input type="checkbox" className="size-4 accent-[#6366F1]" /></label>
        </div>
      </div>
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

