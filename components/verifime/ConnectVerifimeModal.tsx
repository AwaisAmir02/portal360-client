"use client";
import * as React from "react";
import { Loader2, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { useConnectVerifimeMutation } from "@/hooks/use-verifime";
import { apiErrorMessage } from "@/lib/api-client";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function ConnectVerifimeModal({ open, onClose }: Props) {
  const [webhookSecret, setWebhookSecret] = React.useState("");
  const [orgCode, setOrgCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const connectMut = useConnectVerifimeMutation();

  React.useEffect(() => {
    if (!open) {
      setWebhookSecret("");
      setOrgCode("");
      setError(null);
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookSecret.trim()) return;
    setError(null);
    connectMut.mutate(
      {
        verifimeWebhookSecret: webhookSecret.trim(),
        ...(orgCode.trim() ? { verifimeOrgCode: orgCode.trim() } : {}),
      },
      {
        onSuccess: () => onClose(),
        onError: (err) => setError(apiErrorMessage(err)),
      }
    );
  };

  return (
    <CrmModalShell
      open={open}
      title="Connect VerifiMe"
      subtitle="Enter your VerifiMe credentials to enable KYC/AML verification"
      onClose={onClose}
      maxWidth="max-w-md"
      footer={
        <>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={connectMut.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="connect-verifime-form"
            disabled={!webhookSecret.trim() || connectMut.isPending}
            className="gap-2"
          >
            {connectMut.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Link2 className="w-4 h-4" />
            )}
            Connect
          </Button>
        </>
      }
    >
      <form id="connect-verifime-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Webhook Secret <span className="text-red-500">*</span>
          </label>
          <Input
            type="password"
            placeholder="Your VerifiMe webhook secret"
            value={webhookSecret}
            onChange={(e) => setWebhookSecret(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Organisation Code{" "}
            <span className="text-[10px] font-normal text-muted-foreground">
              (optional)
            </span>
          </label>
          <Input
            placeholder="Overrides platform default org code"
            value={orgCode}
            onChange={(e) => setOrgCode(e.target.value)}
          />
          <p className="text-[10px] text-muted-foreground">
            Leave blank to use the platform default
          </p>
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-xs text-red-600 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </p>
        )}
      </form>
    </CrmModalShell>
  );
}
