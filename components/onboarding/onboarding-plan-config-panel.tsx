"use client";

import { Building2, Minus, Plus } from "lucide-react";

import { snapTeamSize, stepTeamSize, teamSizeMarks } from "@/lib/onboarding-order";
import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

function limitLabel(value: number | null | undefined) {
  if (value === null) return "unlimited";
  if (typeof value === "number") return String(value);
  return "—";
}

export function OnboardingPlanConfigPanel({
  plan,
  billingCycle,
  seats,
  onSeatsChange,
  onBillingCycleChange,
}: {
  plan: Plan | null;
  billingCycle: "monthly" | "annual";
  seats: number;
  onSeatsChange: (value: number) => void;
  onBillingCycleChange: (cycle: "monthly" | "annual") => void;
}) {
  // Allow stepping beyond the current plan cap — parent syncs the matching plan tier.
  const marks = teamSizeMarks(null);
  const snapped = snapTeamSize(seats);
  const atMin = snapped <= (marks[0] ?? 1);
  const atMax = snapped >= (marks[marks.length - 1] ?? 25);

  const dec = () => {
    if (atMin) return;
    onSeatsChange(stepTeamSize(seats, -1, null));
  };
  const inc = () => {
    if (atMax) return;
    onSeatsChange(stepTeamSize(seats, 1, null));
  };

  const rows = [
    { label: "Max Users", value: limitLabel(plan?.userLimitMax) },
    { label: "Max Clients", value: limitLabel(plan?.clientsLimit) },
    { label: "Max Clients With Portal Access", value: limitLabel(plan?.portalSeatsLimit) },
    { label: "Max Contacts", value: limitLabel(plan?.contactsLimit) },
    { label: "Max Mailboxes", value: limitLabel(plan?.mailboxesLimit) },
    { label: "Max Worksheets", value: limitLabel(plan?.worksheetsLimit) },
    { label: "Max Storage GB", value: limitLabel(plan?.storageGbLimit) },
  ];

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-card/95 shadow-sm">
      <div className="bg-gradient-to-br from-primary to-primary/85 px-5 py-4 text-primary-foreground">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/75">
              Users
            </p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={dec}
                disabled={atMin}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary-foreground/25 bg-primary-foreground/10 transition hover:bg-primary-foreground/15 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Decrease users"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[2rem] text-center text-2xl font-bold">{seats}</span>
              <button
                type="button"
                onClick={inc}
                disabled={atMax}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary-foreground/25 bg-primary-foreground/10 transition hover:bg-primary-foreground/15 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Increase users"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/75">
              Billing
            </p>
            <div className="mt-2 inline-flex rounded-full border border-primary-foreground/20 bg-primary-foreground/10 p-1">
              {(["monthly", "annual"] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => onBillingCycleChange(cycle)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition",
                    billingCycle === cycle
                      ? "bg-primary-foreground text-primary"
                      : "text-primary-foreground/75 hover:text-primary-foreground",
                  )}
                >
                  {cycle}
                </button>
              ))}
            </div>
          </div>
          <div className="hidden h-14 w-14 items-center justify-center rounded-2xl bg-primary-foreground/10 sm:flex">
            <Building2 className="h-7 w-7 text-primary-foreground/85" />
          </div>
        </div>
      </div>

      <div className="px-5 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Environment allocation
        </p>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5"
            >
              <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
              <dd className="text-sm font-semibold text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
