"use client";

import { Bot, Check, Folder, Mail, Store, Users, Workflow } from "lucide-react";

import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

function tableHeaderLabel(plan: Plan) {
  if ((plan.family ?? "").toLowerCase() === "professional") return "Pro";
  if ((plan.family ?? "").toLowerCase() === "advanced") return "Advanced";
  if ((plan.family ?? "").toLowerCase() === "starter") return "Starter";
  if ((plan.family ?? "").toLowerCase() === "discovery") return "Discovery";
  return plan.name ?? plan.family ?? "Plan";
}

function tableHeaderClass(plan: Plan) {
  const family = (plan.family ?? "").toLowerCase();
  if (family === "starter") return "text-blue-600";
  if (family === "advanced") return "text-amber-700";
  if (family === "discovery") return "text-muted-foreground";
  return "text-foreground";
}

function mailboxesPerUser(plan: Plan) {
  const n = plan.mailboxesLimit;
  if (n === null) return "Unlimited/user";
  if (typeof n === "number") {
    if (n <= 0) return "—";
    return `${n} mailbox${n === 1 ? "" : "es"}/user`;
  }
  return "—";
}

function storagePerUser(plan: Plan) {
  const n = plan.storageGbLimit;
  if (n === null) return "Unlimited/user";
  if (typeof n === "number") {
    if (n <= 0) return "—";
    return `${n} GB/user`;
  }
  return "—";
}

function formatCreditsK(credits: number) {
  if (credits >= 1000 && credits % 1000 === 0) return `${credits / 1000}k`;
  return credits.toLocaleString();
}

function aiCreditsPerUser(plan: Plan) {
  const n = plan.aiCreditsLimit;
  if (n === null) return "Unlimited/user";
  if (typeof n === "number") {
    if (n <= 0) return "—";
    return `${formatCreditsK(n)} credits/user`;
  }
  return "—";
}

function marketplaceAccess(plan: Plan) {
  const integrations = plan.includedIntegrations ?? [];
  if (integrations.length === 0) return "—";
  if (integrations.length === 1 && integrations[0]?.toLowerCase() === "xero") return "Xero only";
  return "All apps";
}

export function PlanAccessTable({
  plans,
  className,
}: {
  plans: Plan[];
  className?: string;
}) {
  if (!plans.length) return null;

  const rows = [
    {
      label: "Productivity Centre",
      Icon: Workflow,
      cells: plans.map(() => <Check className="mx-auto size-4 text-emerald-600" strokeWidth={3} />),
    },
    {
      label: "CRM (incl. Entity Manager)",
      Icon: Users,
      cells: plans.map(() => <Check className="mx-auto size-4 text-emerald-600" strokeWidth={3} />),
    },
    {
      label: "Communication Centre",
      Icon: Mail,
      cells: plans.map((p) => (
        <span className={cn("block text-center font-medium", mailboxesPerUser(p) === "—" && "text-muted-foreground")}>
          {mailboxesPerUser(p)}
        </span>
      )),
    },
    {
      label: "File Centre",
      Icon: Folder,
      cells: plans.map((p) => (
        <span className={cn("block text-center font-medium", storagePerUser(p) === "—" && "text-muted-foreground")}>
          {storagePerUser(p)}
        </span>
      )),
    },
    {
      label: "AI Automation",
      Icon: Bot,
      cells: plans.map((p) => (
        <span className={cn("block text-center font-medium", aiCreditsPerUser(p) === "—" && "text-muted-foreground")}>
          {aiCreditsPerUser(p)}
        </span>
      )),
    },
    {
      label: "Marketplace",
      Icon: Store,
      cells: plans.map((p) => (
        <span className={cn("block text-center font-medium", marketplaceAccess(p) === "—" && "text-muted-foreground")}>
          {marketplaceAccess(p)}
        </span>
      )),
    },
  ] as const;

  return (
    <div className={cn("mt-10 overflow-hidden rounded-3xl border border-border/60 bg-background px-6 py-6 shadow-sm sm:px-8", className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-xl font-semibold text-foreground">Platform access by plan</h3>
        <div className="text-sm text-muted-foreground">All allowances per user, per month</div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr className="border-b border-border/60">
              <th className="py-4 text-left text-sm font-semibold text-muted-foreground">Pillar</th>
              {plans.map((p) => (
                <th key={p.id} className={cn("py-4 text-center text-sm font-semibold", tableHeaderClass(p))}>
                  {tableHeaderLabel(p)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 text-sm">
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="py-5 pr-6">
                  <div className="flex items-center gap-3">
                    <row.Icon className="size-5 text-foreground" />
                    {row.label === "CRM (incl. Entity Manager)" ? (
                      <div className="font-semibold text-foreground">
                        CRM{" "}
                        <span className="font-medium text-muted-foreground">(incl. Entity Manager)</span>
                      </div>
                    ) : (
                      <div className="font-semibold text-foreground">{row.label}</div>
                    )}
                  </div>
                </td>
                {row.cells.map((cell, idx) => (
                  <td key={`${row.label}-${idx}`} className="py-5 text-foreground">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
