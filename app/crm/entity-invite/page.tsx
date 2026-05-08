"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchEntityInvite } from "@/lib/crm/api";
import { AddEntityWizard } from "@/components/crm/AddEntityWizard";

export default function EntityInvitePage() {
  const sp = useSearchParams();
  const token = useMemo(() => (sp.get("token") ?? "").trim(), [sp]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!token) return;
    void fetchEntityInvite(token)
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
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Missing invite token.
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      {status === "loading" ? (
        <p className="text-sm text-muted-foreground">Loading invite…</p>
      ) : status === "error" ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {err ?? "Invite error."}
        </div>
      ) : (
        <AddEntityWizard inviteToken={token} />
      )}
    </main>
  );
}

