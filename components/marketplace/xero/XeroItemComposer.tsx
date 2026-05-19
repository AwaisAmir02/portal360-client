"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateXeroItemMutation } from "@/hooks/use-integrations-catalog";
import { useXeroAccountingSettingsQuery } from "@/hooks/use-xero";
import { apiErrorMessage } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

export function XeroItemComposer({
  enabled,
  onCreated,
  embedded,
}: {
  enabled: boolean;
  onCreated?: () => void;
  embedded?: boolean;
}) {
  const settingsQ = useXeroAccountingSettingsQuery(enabled);
  const create = useCreateXeroItemMutation();

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [salesUnitPrice, setSalesUnitPrice] = React.useState("");
  const [success, setSuccess] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const hasRevenueAccount = Boolean(settingsQ.data?.settings?.revenueAccountCode);

  const onSubmit = async () => {
    setErr(null);
    setSuccess(null);
    if (!code.trim() || !name.trim()) {
      setErr("Item code and name are required.");
      return;
    }
    if (!hasRevenueAccount) {
      setErr("Set a default sales account in Xero Settings first.");
      return;
    }
    const price = salesUnitPrice.trim() ? Number(salesUnitPrice) : undefined;
    if (salesUnitPrice.trim() && (!Number.isFinite(price) || (price ?? 0) < 0)) {
      setErr("Enter a valid sales unit price.");
      return;
    }
    try {
      const res = await create.mutateAsync({
        code: code.trim(),
        name: name.trim(),
        description: description.trim() || undefined,
        salesUnitPrice: price,
        isSold: true,
      });
      setSuccess(`Item ${res?.code ?? code.trim()} created in Xero.`);
      setCode("");
      setName("");
      setDescription("");
      setSalesUnitPrice("");
      onCreated?.();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  };

  if (!enabled) {
    return (
      <p className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-sm text-muted-foreground">
        Connect Xero to create inventory items from Portal 360.
      </p>
    );
  }

  const shellClass = embedded ? "space-y-4" : "rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-6";

  return (
    <div className={shellClass}>
      {!embedded ? (
        <>
          <h2 className="text-base font-semibold text-foreground">New inventory item</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Creates the item in your connected Xero organisation. Use the same code on invoice lines.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Creates the item in Xero. Use the same code when adding invoice lines.
        </p>
      )}

      {!hasRevenueAccount ? (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-100">
          Map a default sales account in{" "}
          <Link href="/marketplace/xero/settings" className="font-medium underline">
            Xero Settings
          </Link>{" "}
          before creating items.
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Item code</label>
          <Input
            className="mt-1"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. CONSULT-01"
            maxLength={30}
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Name</label>
          <Input
            className="mt-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Consulting — hourly"
            maxLength={200}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Description</label>
          <Input
            className="mt-1"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Sales unit price</label>
          <Input
            type="number"
            min="0"
            step="0.01"
            className="mt-1"
            value={salesUnitPrice}
            onChange={(e) => setSalesUnitPrice(e.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          className="bg-[#13B5EA] text-white hover:bg-[#0fa3d4]"
          disabled={create.isPending || !hasRevenueAccount}
          onClick={() => void onSubmit()}
        >
          {create.isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Creating…
            </>
          ) : (
            "Create in Xero"
          )}
        </Button>
      </div>

      {err ? <p className="mt-2 text-sm text-destructive">{err}</p> : null}
      {success ? <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">{success}</p> : null}
    </div>
  );
}
