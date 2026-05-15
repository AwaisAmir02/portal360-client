"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { FormField } from "@/components/onboarding/FormField";
import { GooglePlacesAddressInput } from "@/components/onboarding/GooglePlacesAddressInput";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  derivePortalLabels,
  portalSessionQueryKey,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { apiErrorMessage, apiPatch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const COUNTRY_OPTIONS = [
  { name: "Australia" },
  { name: "New Zealand" },
  { name: "United Kingdom" },
  { name: "United States" },
  { name: "Canada" },
  { name: "Singapore" },
  { name: "India" },
  { name: "Pakistan" },
  { name: "United Arab Emirates" },
] as const;

type PatchBody = {
  companyName: string;
  tradingName?: string;
  industry?: string;
  companySize?: string;
  registeredAddressLine1?: string;
  registeredCity?: string;
  registeredState?: string;
  registeredPostcode?: string;
  registeredCountry?: string;
  companyPhone?: string;
};

export function WorkspaceCompanyOnboarding() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isPending, isError } = usePortalSession();

  const [companyName, setCompanyName] = useState("");
  const [tradingName, setTradingName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [country, setCountry] = useState("Australia");
  const [postcode, setPostcode] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    if (isError) {
      router.replace("/sign-in");
    }
  }, [isError, router]);

  useEffect(() => {
    if (!data?.clientRes.success || !data.clientRes.data) return;
    const org = data.clientRes.data as Record<string, unknown>;
    const id = typeof org.id === "string" ? org.id : "";
    if (!id || loadedKey === id) return;

    setCompanyName(typeof org.name === "string" ? org.name : "");
    setTradingName(typeof org.tradingName === "string" ? org.tradingName : "");
    setFullAddress(
      typeof org.registeredAddressLine1 === "string" ? org.registeredAddressLine1 : "",
    );
    setCity(typeof org.registeredCity === "string" ? org.registeredCity : "");
    setStateProvince(typeof org.registeredState === "string" ? org.registeredState : "");
    setPostcode(typeof org.registeredPostcode === "string" ? org.registeredPostcode : "");
    setCountry(
      typeof org.registeredCountry === "string" && org.registeredCountry.trim()
        ? org.registeredCountry
        : "Australia",
    );
    setCompanyPhone(typeof org.companyPhone === "string" ? org.companyPhone : "");
    setIndustry(typeof org.industry === "string" ? org.industry : "");
    setCompanySize(typeof org.companySize === "string" ? org.companySize : "");
    setLoadedKey(id);
  }, [data, loadedKey]);

  const labels = derivePortalLabels(data);

  const canEdit = labels.canManageWorkspaceBranding;

  const onSubmit = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    setSaveError(null);
    const body: PatchBody = {
      companyName: companyName.trim(),
      tradingName: tradingName.trim() || undefined,
      industry: industry.trim() || undefined,
      companySize: companySize.trim() || undefined,
      registeredAddressLine1: fullAddress.trim() || undefined,
      registeredCity: city.trim() || undefined,
      registeredState: stateProvince.trim() || undefined,
      registeredPostcode: postcode.trim() || undefined,
      registeredCountry: country.trim() || undefined,
      companyPhone: companyPhone.trim() || undefined,
    };
    try {
      await apiPatch("/api/client", body);
      setSavedAt(Date.now());
      void queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
    } catch (e) {
      setSaveError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (isPending) {
    return <PortalPageLoader label="Loading workspace…" />;
  }

  if (!data?.userRes.success) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-6 text-sm text-muted-foreground">
        Unable to load your account.{" "}
        <Link href="/sign-in" className="text-primary underline">
          Sign in
        </Link>
      </div>
    );
  }

  if (!data.clientRes.success || !data.clientRes.data) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-6 text-sm text-muted-foreground">
        No company workspace is linked to this account.{" "}
        <Link href="/get-started" className="text-primary underline">
          Create a workspace
        </Link>
      </div>
    );
  }

  return (
    <Card className="border-border/60 bg-card shadow-sm">
      <CardContent className="p-6 sm:p-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Company & address
          </h1>
          <p className="text-sm text-muted-foreground">
            Legal name, registered address, and workspace details for your organisation.
          </p>
        </div>

        {!canEdit ? (
          <p className="mt-6 text-sm text-muted-foreground">
            Only the workspace owner can edit company details. Contact your administrator if something
            looks wrong.
          </p>
        ) : (
          <div className="mt-8 space-y-4">
            <FormField label="Legal company name">
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="360 SaaS Pty Ltd"
                disabled={saving}
              />
            </FormField>

            <FormField label="Workspace / trading name">
              <Input
                value={tradingName}
                onChange={(e) => setTradingName(e.target.value)}
                placeholder="Shown in the app when different from legal name"
                disabled={saving}
              />
            </FormField>

            <FormField label="Street address">
              <GooglePlacesAddressInput
                value={fullAddress}
                onChange={setFullAddress}
                placeholder="Office 204, Tower 1"
                disabled={saving}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="City / suburb">
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Sydney" />
              </FormField>
              <FormField label="State / province">
                <Input
                  value={stateProvince}
                  onChange={(e) => setStateProvince(e.target.value)}
                  placeholder="NSW"
                />
              </FormField>
            </div>

            <FormField label="Country">
              <Input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                list="portal360-onboarding-country-list"
                placeholder="Country"
              />
              <datalist id="portal360-onboarding-country-list">
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
            </FormField>

            <FormField label="Postcode">
              <Input value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder="2000" />
            </FormField>

            <FormField label="Company phone">
              <Input
                type="tel"
                value={companyPhone}
                onChange={(e) =>
                  setCompanyPhone(
                    e.target.value
                      .replace(/[^\d+]/g, "")
                      .slice(0, 20),
                  )
                }
                placeholder="+61 4xx xxx xxx"
                inputMode="tel"
                autoComplete="tel"
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Industry">
                <Input
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Accounting"
                />
              </FormField>
              <FormField label="Company size (label)">
                <Input
                  value={companySize}
                  onChange={(e) => setCompanySize(e.target.value)}
                  placeholder="e.g. 2-10"
                />
              </FormField>
            </div>

            {saveError ? (
              <p className="text-sm text-destructive" role="alert">
                {saveError}
              </p>
            ) : null}

            {savedAt ? (
              <p className="text-sm text-emerald-600 dark:text-emerald-400" role="status">
                Saved successfully.
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="button" onClick={onSubmit} disabled={saving || !companyName.trim()}>
                {saving ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save company details"
                )}
              </Button>
              <Link
                href="/dashboard"
                className={cn(buttonVariants({ variant: "secondary" }))}
              >
                Back to dashboard
              </Link>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
