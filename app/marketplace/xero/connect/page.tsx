"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getOAuthAuthorizeUrl } from "@/hooks/use-integrations-catalog";
import { useXeroOAuthScopesQuery } from "@/hooks/use-xero";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AlertCircle, ArrowLeft, Loader2, ShieldCheck } from "lucide-react";

export default function XeroConnectConsentPage() {
  const router = useRouter();
  const scopes = useXeroOAuthScopesQuery();
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [accepted, setAccepted] = React.useState(false);

  const onConnect = async () => {
    if (!accepted) return;
    setBusy(true);
    setErr(null);
    try {
      const { url } = await getOAuthAuthorizeUrl("xero");
      window.location.href = url;
    } catch (e) {
      setBusy(false);
      setErr(apiErrorMessage(e));
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1 text-sm font-medium text-[#13B5EA] hover:underline"
      >
        <ArrowLeft className="size-4" />
        Back to Marketplace
      </Link>

      <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#13B5EA]/10 text-xl font-bold text-[#13B5EA]">
            X
          </div>
          <div>
            <h1 className="text-xl font-semibold text-foreground">Connect to Xero</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Portal 360 will request access to your Xero organisation so we can sync accounting
              data and support workflows you enable. Review the permissions below before
              continuing.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-2 rounded-lg border border-[#13B5EA]/25 bg-[#13B5EA]/5 p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#13B5EA]" />
          <p className="text-sm text-muted-foreground">
            You will be redirected to Xero to sign in and approve access. We store refresh tokens
            securely and only use the scopes listed here.
          </p>
        </div>

        <h2 className="mt-6 text-sm font-semibold text-foreground">Requested permissions</h2>

        {scopes.isLoading ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading scope list…
          </div>
        ) : scopes.isError ? (
          <p className="mt-4 text-sm text-destructive">Could not load permissions. Try again later.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {scopes.data?.map((s) => (
              <li
                key={s.scope}
                className="rounded-lg border border-border/50 bg-muted/30 px-4 py-3"
              >
                <p className="text-sm font-medium text-foreground">{s.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{s.purpose}</p>
                <p className="mt-1 font-mono text-[10px] text-muted-foreground/80">{s.scope}</p>
              </li>
            ))}
          </ul>
        )}

        <label className="mt-6 flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 size-4 rounded border-input"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          <span className="text-sm text-muted-foreground">
            I understand Portal 360 will access the Xero data described above for this workspace.
          </span>
        </label>

        {err ? (
          <p className="mt-4 inline-flex items-center gap-1 text-sm text-destructive">
            <AlertCircle className="size-4" />
            {err}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={!accepted || busy || scopes.isLoading}
            onClick={() => void onConnect()}
            className={cn(
              "min-w-[180px] bg-[#13B5EA] text-white hover:bg-[#0fa3d4]",
              "disabled:opacity-50",
            )}
          >
            {busy ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Redirecting…
              </>
            ) : (
              "Connect to Xero"
            )}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.push("/marketplace")}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
