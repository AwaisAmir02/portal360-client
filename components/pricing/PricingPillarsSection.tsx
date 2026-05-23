"use client";

import { Bot, Folder, Mail, Store, Users, Workflow } from "lucide-react";

import { cn } from "@/lib/utils";

export function PricingPillarsSection({
  className,
  showHeader = true,
}: {
  className?: string;
  showHeader?: boolean;
}) {
  const items = [
    {
      title: "Productivity Centre",
      desc: "Approvals · Signatures · Workflows · Automation",
      Icon: Workflow,
    },
    {
      title: "CRM",
      desc: "Entity Manager · Leads · Proposals · Invoicing · Payments",
      Icon: Users,
    },
    {
      title: "Communication Centre",
      desc: "Emails · Chat · Calls · Meetings · Scheduling · Broadcasts",
      Icon: Mail,
    },
    {
      title: "File Centre",
      desc: "Documents · Storage · Sharing · Version control",
      Icon: Folder,
    },
    {
      title: "AI Automation",
      desc: "Agentic AI · AI Workflow Builder · Manual Workflows",
      Icon: Bot,
    },
    {
      title: "Marketplace",
      desc: "XPM · Xero · QuickBooks · MYOB · M365 · Google · more",
      Icon: Store,
    },
  ] as const;

  return (
    <div className={cn("space-y-4", className)}>
      {showHeader ? (
        <div className="text-center">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            One platform. Six pillars.
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Every paid plan includes the full Portal 360 platform. Plans differ in allowances, not
            features.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {items.map(({ title, desc, Icon }) => (
          <div key={title} className="rounded-2xl border border-border/60 bg-muted/30 px-5 py-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-background">
                <Icon className="size-5 text-foreground" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-semibold text-foreground">{title}</div>
                <div className="mt-1 text-sm text-muted-foreground">{desc}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
