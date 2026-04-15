"use client";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { FileCenterCompanyCard } from "@/components/file-center/FileCenterCompanyCard";
import { UserFileCenterView } from "@/components/file-center/UserFileCenterView";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useMemo } from "react";

export default function FileCenterPage() {
  const { data } = usePortalSession();
  const { displayName, companyName, role } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );
  const canEditCompany = role === "USER";

  return (
    <OnboardingGate>
      <PortalAppShell
        displayName={displayName}
        companyName={companyName}
        aiContext={{
          pageKey: "file-center",
          pageTitle: "File Center",
        }}
      >
        <div className="space-y-6">
          <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="rounded-[24px] border border-border/70 bg-card/95 p-5 shadow-sm dark:border-white/10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-600 dark:text-indigo-400">
                File Center
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground dark:text-white">
                Clean file vault for the workspace
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Personal folders sit on the left and file operations on the right. Shared client documents stay in{" "}
                <span className="font-medium text-foreground/90">Communication Center</span>, so this area remains
                focused on storage and retrieval only.
              </p>
            </div>
            <FileCenterCompanyCard canEdit={canEditCompany} />
          </section>
          <UserFileCenterView />
        </div>
      </PortalAppShell>
    </OnboardingGate>
  );
}
