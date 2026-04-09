"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateFileShareLinkMutation } from "@/hooks/use-user-personal-workspace";
import { apiErrorMessage } from "@/lib/api-client";
import { Check, Copy, Link2, Loader2, X } from "lucide-react";

type FileRef = { id: string; fileName: string; fileUrl: string };

export function FileCenterShareModal({
  file,
  open,
  onOpenChange,
}: {
  file: FileRef | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const createShare = useCreateFileShareLinkMutation();
  const [password, setPassword] = React.useState("");
  const [ttlDays, setTtlDays] = React.useState(7);
  const [copied, setCopied] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState<string | null>(null);
  const [requiresPwd, setRequiresPwd] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setPassword("");
      setShareUrl(null);
      setRequiresPwd(false);
      setCopied(false);
      setErr(null);
    }
  }, [open]);

  if (!open || !file) return null;

  const isDataUrl = file.fileUrl.startsWith("data:");
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  const onCreate = async () => {
    setErr(null);
    try {
      const res = await createShare.mutateAsync({
        fileId: file.id,
        password: password.trim() || undefined,
        ttlDays,
      });
      const url = `${baseUrl}/file-share/${res.token}`;
      setShareUrl(url);
      setRequiresPwd(res.requiresPassword);
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  };

  const copy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr("Could not copy to clipboard");
    }
  };

  return (
    <div className="fixed inset-0 z-[310] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        onClick={() => onOpenChange(false)}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl dark:border-white/10 dark:bg-neutral-950"
      >
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4 dark:border-white/5">
          <div className="flex items-center gap-2">
            <Link2 className="size-5 text-indigo-600" />
            <h2 className="font-semibold text-neutral-900 dark:text-white">Share link</h2>
          </div>
          <button type="button" className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/5" onClick={() => onOpenChange(false)}>
            <X className="size-5" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            <span className="font-medium text-neutral-900 dark:text-white">{file.fileName}</span>
          </p>
          {isDataUrl ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
              Inline uploads can’t get a short public link. Add a hosted URL (S3, Drive, etc.) to this file, then share.
            </p>
          ) : (
            <>
              {!shareUrl ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-neutral-600">Optional password (min 4 chars)</label>
                    <Input
                      type="password"
                      className="mt-1 rounded-xl"
                      placeholder="Recipients enter this to open the link"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-600">Expires in (days)</label>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      className="mt-1 rounded-xl"
                      value={ttlDays}
                      onChange={(e) => setTtlDays(Number(e.target.value) || 7)}
                    />
                  </div>
                  {err ? <p className="text-xs text-red-600">{err}</p> : null}
                  <Button
                    className="w-full rounded-xl bg-indigo-600 text-white"
                    disabled={createShare.isPending || (password.length > 0 && password.length < 4)}
                    onClick={() => void onCreate()}
                  >
                    {createShare.isPending ? <Loader2 className="size-4 animate-spin" /> : "Create share link"}
                  </Button>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-neutral-500">
                    {requiresPwd ? "Recipients need the password you set." : "Anyone with the link can open the file."}
                  </p>
                  <div className="flex gap-2">
                    <Input readOnly className="rounded-xl font-mono text-xs" value={shareUrl} />
                    <Button type="button" variant="secondary" className="shrink-0 rounded-xl" onClick={() => void copy()}>
                      {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                    </Button>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Opens in Portal360 unlock page. Link expires after {ttlDays} day(s).
                  </p>
                  <Button type="button" variant="outline" className="w-full rounded-xl" onClick={() => onOpenChange(false)}>
                    Done
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
