"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { apiErrorMessage, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { Download, ExternalLink, FileText, Loader2, Lock } from "lucide-react";

type SharePayload = {
  fileName: string;
  fileUrl: string;
  mimeType: string | null;
};

export default function PublicFileSharePage() {
  const params = useParams();
  const token = typeof params.token === "string" ? params.token : "";

  const [phase, setPhase] = React.useState<
    "loading" | "unlock" | "ready" | "error"
  >("loading");
  const [payload, setPayload] = React.useState<SharePayload | null>(null);
  const [password, setPassword] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const open = React.useCallback(
    async (pw?: string) => {
      if (!token) return;
      setErr(null);
      setBusy(true);
      try {
        const raw = await apiPost<
          ApiSuccessEnvelope<SharePayload>,
          { password?: string }
        >(
          `/api/public/file-share/${encodeURIComponent(token)}`,
          pw?.trim() ? { password: pw.trim() } : {},
        );
        setPayload(unwrapApiData(raw));
        setPhase("ready");
      } catch (e) {
        const st =
          typeof e === "object" && e !== null && "status" in e
            ? (e as { status?: number }).status
            : undefined;
        if (st === 401 && !pw) {
          setPhase("unlock");
        } else if (st === 401) {
          setErr("Wrong password. Try again.");
          setPhase("unlock");
        } else {
          setPhase("error");
          setErr(apiErrorMessage(e));
        }
      } finally {
        setBusy(false);
      }
    },
    [token],
  );

  React.useEffect(() => {
    if (!token) {
      setPhase("error");
      setErr("Invalid link.");
      return;
    }
    void open();
  }, [token, open]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-neutral-50 to-neutral-100 p-6 dark:from-neutral-950 dark:to-neutral-900">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200/80 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-950">
        <div className="border-b border-neutral-100 px-6 py-5 dark:border-white/5">
          <div className="flex items-center gap-2 text-neutral-900 dark:text-white">
            <FileText className="size-6 text-indigo-600" />
            <h1 className="text-lg font-semibold">Shared file</h1>
          </div>
          <p className="mt-1 text-xs text-neutral-500">Portal360 secure link</p>
        </div>

        <div className="px-6 py-8">
          {phase === "loading" ? (
            <div className="flex flex-col items-center gap-3 py-6 text-neutral-500">
              <Loader2 className="size-8 animate-spin text-indigo-500" />
              <p className="text-sm">Opening link…</p>
            </div>
          ) : null}

          {phase === "unlock" ? (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void open(password);
              }}
            >
              <div className="flex items-start gap-3 rounded-2xl border border-indigo-200/60 bg-indigo-50/50 px-4 py-3 dark:border-indigo-500/20 dark:bg-indigo-500/10">
                <Lock className="mt-0.5 size-5 shrink-0 text-indigo-600" />
                <p className="text-sm text-neutral-700 dark:text-neutral-300">
                  This link is password-protected. Enter the password you
                  received with the link.
                </p>
              </div>
              <div>
                <label className="text-xs font-medium text-neutral-600">
                  Password
                </label>
                <Input
                  type="password"
                  className="mt-1 rounded-xl"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="off"
                  autoFocus
                />
              </div>
              {err ? <p className="text-xs text-red-600">{err}</p> : null}
              <Button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 text-white"
                disabled={busy || !password.trim()}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : "Unlock"}
              </Button>
            </form>
          ) : null}

          {phase === "ready" && payload ? (
            <div className="space-y-5 text-center">
              <p className="text-base font-medium text-neutral-900 dark:text-white">
                {payload.fileName}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <a
                  href={payload.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "rounded-xl bg-indigo-600 text-white hover:bg-indigo-600/90",
                  )}
                >
                  <ExternalLink className="mr-2 size-4" /> Open
                </a>
                <a
                  href={`${payload.fileUrl}${payload.fileUrl.includes("?") ? "&" : "?"}download=1`}
                  download={payload.fileName}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "rounded-xl",
                  )}
                >
                  <Download className="mr-2 size-4" /> Download
                </a>
              </div>
              {payload.mimeType ? (
                <p className="text-[11px] text-neutral-500">
                  {payload.mimeType}
                </p>
              ) : null}
            </div>
          ) : null}

          {phase === "error" ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100">
              {err ?? "This link is invalid or has expired."}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
