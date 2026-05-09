"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchClientRecordInvite } from "@/lib/crm/api";
import { ClientRecordWizard } from "@/components/crm/ClientRecordWizard";
import { PublicInviteShell } from "@/components/crm/PublicInviteShell";

export default function ClientInvitePage() {
  const sp = useSearchParams();
  const token = useMemo(() => (sp.get("token") ?? "").trim(), [sp]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!token) return;
    void fetchClientRecordInvite(token)
      .then(() => {
        if (cancelled) return;
        setStatus("ready");
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setStatus("error");
        const msg = e instanceof Error ? e.message : "Invite link is invalid or expired.";
        setErr(msg);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Missing invite token.
        </div>
      </main>
    );
  }

  return (
    <PublicInviteShell
      status={status}
      readyTitle="Client profile"
      readySubtitle="Complete the information below for your advisor."
      loadingSubtitle="Loading your invite…"
      maxWidthClass="w-full max-w-7xl"
    >
      {status === "loading" ? (
        <p className="text-sm text-zinc-500">Loading invite…</p>
      ) : status === "error" ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {err ?? "Invite error."}
        </div>
      ) : (
        <div className="w-full rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-8">
          <ClientRecordWizard inviteToken={token} />
        </div>
      )}
    </PublicInviteShell>
  );
}
