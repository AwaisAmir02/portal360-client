"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiGet, apiPost, storePortalTokens } from "@/lib/api-client";
import { PricingCard } from "@/components/pricing/PricingCard";
import { AddonsPicker } from "@/components/pricing/AddonsPicker";
import { cn } from "@/lib/utils";
import { normalizeAddons, normalizePlans } from "@/lib/plans";
import type { Addon, Plan } from "@/lib/plans";
import { FormField } from "@/components/onboarding/FormField";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  User,
} from "lucide-react";

type Organisation = {
  companyName: string;
};

type Account = {
  email: string;
};

type Step = 1 | 2 | 3 | 4;

function StepBadge({
  step,
  label,
  active,
  complete,
  icon,
}: {
  step: Step;
  label: string;
  active: boolean;
  complete: boolean;
  icon: ReactNode;
}) {
  return (
    <div
      className={cn(
        "inline-flex min-w-[160px] items-center justify-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap",
        active
          ? "border-primary bg-primary/10 text-primary"
          : complete
            ? "border-border bg-muted text-foreground"
            : "border-border bg-muted/30 text-muted-foreground",
      )}
    >
      <span className="inline-flex items-center gap-1">{icon}</span>
      <span>{step}. {label}</span>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-sm text-destructive" role="alert">
      {message}
    </p>
  );
}

export function OnboardingFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planFromQuery = searchParams.get("plan");

  const [step, setStep] = useState<Step>(1);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [hasToken, setHasToken] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [account, setAccount] = useState<Account>({
    email: "",
  });
  const [password, setPassword] = useState("");

  const [org, setOrg] = useState<Organisation>({
    companyName: "",
  });

  const plansQuery = useQuery({
    queryKey: ["plans", "billing"],
    queryFn: async () => {
      const payload = await apiGet<any>("/api/billing/plans");
      return normalizePlans(payload);
    },
    enabled: step === 3 || step === 4,
  });

  const plans: Plan[] = plansQuery.data ?? [];
  const plansLoading = plansQuery.isLoading;
  const plansError: string | null = plansQuery.error
    ? (plansQuery.error as any)?.message ?? "Unable to load plans."
    : null;

  const addonsQuery = useQuery({
    queryKey: ["addons", "billing"],
    queryFn: async () => {
      const payload = await apiGet<any>("/api/billing/addons");
      return normalizeAddons(payload);
    },
    enabled: step === 4,
  });

  const addons: Addon[] | undefined = addonsQuery.data;
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(
    planFromQuery ?? null,
  );

  const [subscription, setSubscription] = useState<any | null>(null);

  const selectedPlan = useMemo(() => {
    if (!selectedPlanId) return null;
    return plans.find((p) => p.id === selectedPlanId) ?? subscription?.plan ?? null;
  }, [plans, selectedPlanId, subscription]);

  const visiblePlansForSelection = useMemo(() => {
    const first = plans.slice(0, 4);
    if (!selectedPlanId) return first;
    if (first.some((p) => p.id === selectedPlanId)) return first;
    const selected = plans.find((p) => p.id === selectedPlanId);
    if (!selected) return first;
    return [...first.slice(0, 3), selected];
  }, [plans, selectedPlanId]);
  const mostPopularPlanId = useMemo(() => {
    if (!visiblePlansForSelection.length) return null;
    const best = visiblePlansForSelection.reduce<Plan | null>((acc, p) => {
      const pDiscount = p.discountPercentage ?? 0;
      const accDiscount = acc?.discountPercentage ?? 0;
      return pDiscount > accDiscount ? p : acc;
    }, null);
    return best?.id ?? visiblePlansForSelection[0]?.id ?? null;
  }, [visiblePlansForSelection]);

  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    // Keep onboarding UX snappy: no extra backend calls before rendering the first visible step.
    if (typeof window === "undefined") return;
    const token = window.localStorage.getItem("portal360-access-token");

    if (!token) {
      setHasToken(false);
      setStep(1);
      setBootstrapping(false);
      return;
    }

    // Signed in: skip account creation.
    setHasToken(true);
    setStep(2);
    setBootstrapping(false);
  }, [selectedPlanId]);

  useEffect(() => {
    setSelectedAddonIds([]);
    setSuccessMessage(null);
    setSubmitError(null);
  }, [selectedPlanId]);

  const emailError = useMemo(() => {
    if (!account.email.trim()) return undefined;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email.trim())) return "Enter a valid email address.";
    return undefined;
  }, [account.email]);

  const step1Errors = useMemo(() => {
    const errors: Partial<Record<"email" | "password", string>> = {};
    if (!account.email.trim()) errors.email = "Email is required.";
    if (emailError) errors.email = emailError;
    if (password.trim().length < 8) errors.password = "Password must be at least 8 characters.";
    return errors;
  }, [account, emailError, password]);

  const step1CanSubmit = useMemo(() => {
    return Object.keys(step1Errors).length === 0;
  }, [step1Errors]);

  const step2Errors = useMemo(() => {
    const errors: Partial<Record<keyof Organisation, string>> = {};
    const name = org.companyName.trim();
    if (!name) errors.companyName = "Company name is required.";
    else if (name.length < 2) errors.companyName = "Company name must be at least 2 characters.";
    else if (name.length > 200) errors.companyName = "Company name must be 200 characters or less.";
    return errors;
  }, [org]);

  const step2CanSubmit = useMemo(() => Object.keys(step2Errors).length === 0, [step2Errors]);

  const step3CanSubmit = useMemo(() => Boolean(selectedPlanId), [selectedPlanId]);

  const onCreateAccount = async () => {
    setSubmitError(null);
    if (!step1CanSubmit || loading) return;

    // Step 1 only collects account details.
    // Backend registration requires `clientName` + `planId`, so we call it at Step 4.
    setStep(2);
  };

  const onCreateOrganisation = async () => {
    setSubmitError(null);
    if (!step2CanSubmit || loading) return;

    setLoading(true);
    try {
      // Always show plan selection here so the user can still change the package.
      setStep(3);
    } finally {
      setLoading(false);
    }
  };

  const onSelectPlan = () => {
    setSubmitError(null);
    setSuccessMessage(null);
    if (!step3CanSubmit || loading) return;
    setStep(4);
  };

  const onContinueToDashboard = async () => {
    setSubmitError(null);
    setSuccessMessage(null);
    if (!selectedPlanId) return;

    setConfirmLoading(true);
    try {
      const companyName = org.companyName.trim();
      const slug = companyName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      if (!hasToken) {
        // Backend requires these at signup time:
        // - clientName (company name)
        // - planId (selected package)
        const res = await apiPost<any>("/api/auth/register", {
          email: account.email.trim(),
          password,
          clientName: companyName,
          planId: selectedPlanId,
        });

        const accessToken = res?.data?.accessToken ?? res?.accessToken;
        const refreshToken = res?.data?.refreshToken ?? res?.refreshToken;
        if (accessToken && typeof window !== "undefined") {
          storePortalTokens(accessToken, refreshToken);
        }
      } else {
        await apiPost("/api/client/create", {
          name: companyName,
          planId: selectedPlanId,
          slug,
        });
      }

      if (selectedAddonIds.length) {
        await Promise.all(
          selectedAddonIds.map((addOnId) =>
            apiPost("/api/billing/add-addon", { addOnId, quantity: 1 }),
          ),
        );
      }

      setSuccessMessage("Setup completed. Redirecting to your dashboard…");
      router.push("/dashboard");
    } catch (e: any) {
      setSubmitError(e?.message || "Unable to continue. Please try again.");
    } finally {
      setConfirmLoading(false);
    }
  };

  const stepper = (
    <div className="flex flex-row gap-2 overflow-x-auto pb-1">
      <StepBadge
        step={1}
        label="Account"
        active={step === 1}
        complete={step > 1}
        icon={step > 1 ? <CheckCircle2 className="size-4" /> : <User className="size-4" />}
      />
      <StepBadge
        step={2}
        label="Organisation"
        active={step === 2}
        complete={step > 2}
        icon={step > 2 ? <CheckCircle2 className="size-4" /> : <Building2 className="size-4" />}
      />
      <StepBadge
        step={3}
        label="Plan"
        active={step === 3}
        complete={step > 3}
        icon={step > 3 ? <CheckCircle2 className="size-4" /> : <CreditCard className="size-4" />}
      />
      <StepBadge
        step={4}
        label="Confirm"
        active={step === 4}
        complete={step === 4}
        icon={<CheckCircle2 className="size-4" />}
      />
    </div>
  );

  if (bootstrapping) {
    return (
      <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-6 md:px-10">
        <div className="rounded-2xl border-border/60 bg-card p-6">
          <p className="text-sm text-muted-foreground">Preparing your setup…</p>
          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-6 md:px-10">
      <div className="grid gap-8 lg:grid-cols-1">
        <div className="rounded-2xl">
          <div className="mb-6">{stepper}</div>

          <Card className="border-border/60 bg-card shadow-sm">
            <CardContent className="p-6 sm:p-7">
              <div className="hidden">{stepper}</div>

              {step === 1 && (
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    Create your account
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Enter your details to get started.
                  </p>

                  <div className="mt-6 grid gap-4">
                    <FormField label="Email" error={step1Errors.email}>
                      <Input
                        type="email"
                        value={account.email}
                        onChange={(e) => setAccount((s) => ({ ...s, email: e.target.value }))}
                        placeholder="name@company.com"
                        aria-invalid={Boolean(step1Errors.email)}
                      />
                    </FormField>

                    <FormField label="Password" error={step1Errors.password}>
                      <Input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        aria-invalid={Boolean(step1Errors.password)}
                      />
                    </FormField>
                  </div>

                  {submitError && (
                    <p className="mt-4 text-sm text-destructive" role="alert">
                      {submitError}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button onClick={onCreateAccount} disabled={!step1CanSubmit || loading} className="w-full sm:w-auto">
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" />
                          Creating…
                        </span>
                      ) : (
                        "Continue"
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    Organisation details
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Tell us about your organisation so we can configure your workspace.
                  </p>

                  <div className="mt-6 grid gap-4">
                    <FormField label="Company name" error={step2Errors.companyName}>
                      <Input
                        value={org.companyName}
                        onChange={(e) => setOrg((s) => ({ ...s, companyName: e.target.value }))}
                        placeholder="Company name"
                        aria-invalid={Boolean(step2Errors.companyName)}
                      />
                    </FormField>

                    <p className="text-sm text-muted-foreground">
                      This is required to create your workspace.
                    </p>
                  </div>

                  {submitError && (
                    <p className="mt-4 text-sm text-destructive" role="alert">
                      {submitError}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button
                      variant="secondary"
                      onClick={() => setStep(1)}
                      disabled={loading}
                      className="w-full sm:w-auto"
                    >
                      Back
                    </Button>
                    <Button onClick={onCreateOrganisation} disabled={!step2CanSubmit || loading} className="w-full sm:w-auto">
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" />
                          Saving…
                        </span>
                      ) : (
                        "Continue"
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                        Choose a plan
                      </h1>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Select the subscription that matches your workflow.
                      </p>
                    </div>
                    <Badge variant="outline" className="mt-1">
                      {plansLoading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" />
                          Loading plans…
                        </span>
                      ) : (
                        `${plans.length} plan${plans.length === 1 ? "" : "s"}`
                      )}
                    </Badge>
                  </div>

                  <div className="mt-5 flex items-center gap-3 rounded-full border border-border/60 bg-card/40 p-1 backdrop-blur">
                    <button
                      type="button"
                      onClick={() => setBillingCycle("monthly")}
                      className={[
                        "rounded-full px-4 py-2 text-sm transition",
                        billingCycle === "monthly"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      ].join(" ")}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle("annual")}
                      className={[
                        "rounded-full px-4 py-2 text-sm transition",
                        billingCycle === "annual"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      ].join(" ")}
                    >
                      Yearly
                    </button>
                  </div>

                  {plansError && (
                    <p className="mt-4 text-sm text-destructive" role="alert">
                      {plansError}
                    </p>
                  )}

                  <div className="mt-6 grid items-stretch grid-cols-1 gap-5 md:grid-cols-2">
                    {visiblePlansForSelection.map((p) => (
                      <motion.div
                        key={p.id}
                        className="h-full"
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-80px" }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                      >
                        <PricingCard
                          plan={p}
                          mostPopular={p.id === mostPopularPlanId}
                          selected={p.id === selectedPlanId}
                          onSelect={(planId) => setSelectedPlanId(planId)}
                          ctaLabel="Select plan"
                          billingCycle={billingCycle}
                        />
                      </motion.div>
                    ))}
                  </div>

                  {!plansLoading && !plans.length && !plansError ? (
                    <p className="mt-4 text-sm text-muted-foreground">
                      No plans are available right now.
                    </p>
                  ) : null}

                  {submitError && (
                    <p className="mt-4 text-sm text-destructive" role="alert">
                      {submitError}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button variant="secondary" onClick={() => setStep(2)} disabled={loading} className="w-full sm:w-auto">
                      Back
                    </Button>
                    <Button
                      onClick={onSelectPlan}
                      disabled={!step3CanSubmit || loading || plansLoading || !selectedPlanId}
                      className="w-full sm:w-auto"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" />
                          Continuing…
                        </span>
                      ) : (
                        "Continue to confirmation"
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    Confirm your setup
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Review your account, organisation, and plan. Add-ons are optional.
                  </p>

                  <div className="mt-6 grid gap-4 md:grid-cols-2">
                    <Card className="border-border/60 bg-background">
                      <CardContent className="p-5">
                        <p className="text-sm font-semibold text-foreground">User</p>
                        <div className="mt-2 text-sm text-muted-foreground">
                          <div>{account.email}</div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-border/60 bg-background">
                      <CardContent className="p-5">
                        <p className="text-sm font-semibold text-foreground">Organisation</p>
                        <div className="mt-2 text-sm text-muted-foreground">
                          <div>{org.companyName}</div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-border/60 bg-background md:col-span-2">
                      <CardContent className="p-5">
                        <p className="text-sm font-semibold text-foreground">Subscription plan</p>
                        <div className="mt-2 text-sm text-muted-foreground">
                          <div>{selectedPlan?.name ?? selectedPlanId ?? "—"}</div>
                          <div>
                            {billingCycle === "annual" ? (
                              typeof selectedPlan?.annualPrice === "number" ? (
                                <span>{`$${selectedPlan.annualPrice}/yr`}</span>
                              ) : selectedPlan?.price ? (
                                <span>{selectedPlan.price}</span>
                              ) : (
                                "Custom pricing"
                              )
                            ) : typeof selectedPlan?.monthlyPrice === "number" ? (
                              <span>{`$${selectedPlan.monthlyPrice}/mo`}</span>
                            ) : selectedPlan?.price ? (
                              <span>{selectedPlan.price}</span>
                            ) : (
                              "Custom pricing"
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <div className="md:col-span-2">
                      <AddonsPicker
                        addons={addons}
                        selectedAddonIds={selectedAddonIds}
                        onChange={setSelectedAddonIds}
                      />
                    </div>
                  </div>

                  {successMessage ? (
                    <p className="mt-4 text-sm text-emerald-600" role="status">
                      {successMessage}
                    </p>
                  ) : null}

                  {submitError && (
                    <p className="mt-4 text-sm text-destructive" role="alert">
                      {submitError}
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button
                      variant="secondary"
                      onClick={() => setStep(3)}
                      disabled={confirmLoading}
                      className="w-full sm:w-auto"
                    >
                      Back
                    </Button>
                    <Button
                      onClick={onContinueToDashboard}
                      disabled={confirmLoading || loading}
                      className="w-full sm:w-auto"
                    >
                      {confirmLoading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" />
                          Creating subscription…
                        </span>
                      ) : (
                        "Continue to dashboard"
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="hidden">
          <Card className="border-border/60 bg-card shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CheckCircle2 className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Setup checklist</p>
                  <p className="text-sm text-muted-foreground">
                    Complete the steps below to unlock the dashboard.
                  </p>
                </div>
              </div>

              <ul className="mt-5 grid gap-3">
                <li
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    step >= 1 ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2 className={cn("size-4", step >= 1 ? "text-primary" : "text-muted-foreground")} />
                  1. Account details
                </li>
                <li
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    step >= 2 ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2 className={cn("size-4", step >= 2 ? "text-primary" : "text-muted-foreground")} />
                  2. Organisation profile
                </li>
                <li
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    step >= 3 ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2 className={cn("size-4", step >= 3 ? "text-primary" : "text-muted-foreground")} />
                  3. Plan selection
                </li>
                <li
                  className={cn(
                    "flex items-center gap-2 text-sm",
                    step >= 4 ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2 className={cn("size-4", step >= 4 ? "text-primary" : "text-muted-foreground")} />
                  4. Confirmation
                </li>
              </ul>

              <div className="mt-6 rounded-xl border border-border/60 bg-background p-4">
                <p className="text-sm font-semibold text-foreground">What happens next?</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  After you select a plan, your subscription and workspace configuration are created and ready for the dashboard.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

