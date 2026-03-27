"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { cn } from "@/lib/utils";

export function AddClientModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = React.useState<"invite" | "manual">("invite");
  const [step, setStep] = React.useState(1);

  React.useEffect(() => {
    if (!open) return;
    setTab("invite");
    setStep(1);
  }, [open]);

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Add New Client"
      subtitle={tab === "invite" ? "Invite clients to register themselves" : `Step ${step} of 3`}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          {tab === "manual" && step < 3 ? (
            <Button size="sm" className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={() => setStep((s) => Math.min(3, s + 1))}>
              Next
            </Button>
          ) : (
            <Button size="sm" className="bg-[#6366F1] text-white hover:bg-[#5558E3]">
              {tab === "invite" ? "Send invitation" : "Save client"}
            </Button>
          )}
        </>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border/60 bg-muted/25 p-1 dark:border-white/10">
        <button type="button" className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", tab === "invite" ? "bg-white text-[#6366F1] shadow dark:bg-neutral-900" : "text-muted-foreground")} onClick={() => setTab("invite")}>
          Invite by Email
        </button>
        <button type="button" className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", tab === "manual" ? "bg-white text-[#6366F1] shadow dark:bg-neutral-900" : "text-muted-foreground")} onClick={() => setTab("manual")}>
          Manual Entity
        </button>
      </div>

      {tab === "invite" ? (
        <div className="space-y-3 rounded-xl border border-border/60 bg-muted/10 p-4 dark:border-white/10">
          <p className="text-sm font-semibold">Email Invitation</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Entity name</label>
              <Input placeholder="ABC Consulting Pty Ltd" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Email address</label>
              <Input placeholder="client@example.com" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Phone</label>
              <Input placeholder="+61 400 000 000" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Entity type</label>
              <select className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-sm">
                <option>Select entity type</option>
                <option>Company</option>
                <option>Individual</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Industry</label>
              <select className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-sm">
                <option>Select industry</option>
                <option>Professional Services</option>
                <option>Retail</option>
                <option>Construction</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Workspace access</label>
              <select className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-sm">
                <option>Limited</option>
                <option>Standard</option>
                <option>Admin</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Address</label>
              <Input placeholder="Street / city / state" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Website</label>
              <Input placeholder="https://example.com" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Notes for client</label>
            <textarea className="min-h-[88px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" defaultValue="Awaiting client registration" />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-xs">
            {["Basic Structure", "Contacts", "Ownership"].map((s, i) => (
              <div key={s} className={cn("rounded-lg border px-2 py-1.5 text-center font-semibold", i + 1 <= step ? "border-[#6366F1]/40 bg-[#6366F1]/10 text-[#6366F1]" : "border-border/60 text-muted-foreground")}>
                {i + 1}. {s}
              </div>
            ))}
          </div>
          {step === 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Entity name" />
              <Input placeholder="Trading name" />
              <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Entity type</option></select>
              <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Company category</option></select>
              <Input placeholder="admin@company.com" />
              <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>AUD</option></select>
              <Input placeholder="ABN / Tax number" />
              <Input placeholder="Business registration no." />
              <Input placeholder="Website URL" />
              <Input placeholder="Primary phone" />
              <Input placeholder="Registered address line 1" />
              <Input placeholder="Registered address line 2" />
              <Input placeholder="City / State" />
              <Input placeholder="Postal code" />
              <textarea className="sm:col-span-2 min-h-[88px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" placeholder="Description of the entity..." />
            </div>
          ) : step === 2 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Primary contact name" />
              <Input placeholder="Email" />
              <Input placeholder="Phone" />
              <Input placeholder="Position" />
              <Input placeholder="Secondary contact name" />
              <Input placeholder="Secondary contact email" />
              <Input placeholder="Secondary contact phone" />
              <Input placeholder="Billing contact email" />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-border/60 p-3">
                <p className="text-sm font-semibold">Ownership settings</p>
                <p className="text-xs text-muted-foreground">Set client access, role ownership and worksheet permissions.</p>
              </div>
              <label className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2 text-sm">
                Enable portal access
                <input type="checkbox" className="size-4 accent-[#6366F1]" defaultChecked />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2 text-sm">
                Require 2FA
                <input type="checkbox" className="size-4 accent-[#6366F1]" />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2 text-sm">
                Assign as primary client
                <input type="checkbox" className="size-4 accent-[#6366F1]" defaultChecked />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Client manager</option></select>
                <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"><option>Default worksheet access</option></select>
              </div>
            </div>
          )}
        </div>
      )}
    </CrmModalShell>
  );
}

