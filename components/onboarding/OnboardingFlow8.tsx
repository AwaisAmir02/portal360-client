"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
// No step-change animation in onboarding flow UI.
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  ShieldCheck,
  Users,
} from "lucide-react";

import { apiErrorMessage, apiGet, apiPost, storePortalTokens } from "@/lib/api-client";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";
import { normalizeAddons, normalizePlans, type Addon, type Plan } from "@/lib/plans";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PricingCard } from "@/components/pricing/PricingCard";
import { AddonsPicker } from "@/components/pricing/AddonsPicker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/onboarding/FormField";
import { GooglePlacesAddressInput } from "@/components/onboarding/GooglePlacesAddressInput";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { Sparkles, Check } from "lucide-react";

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
const TOTAL_STEPS = 8;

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

export function OnboardingFlow8() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const planFromQuery = searchParams.get("plan");
  const inviteTokenFromUrl = searchParams.get("invite");

  const [step, setStep] = useState<Step>(1);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");

  const plansQuery = useQuery({
    queryKey: ["plans", "billing", "onboarding8"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/plans");
      return normalizePlans(payload);
    },
    enabled: step === 7 || step === 8,
  });

  const addonsQuery = useQuery({
    queryKey: ["addons", "billing", "onboarding8"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/addons");
      return normalizeAddons(payload);
    },
    enabled: step === 7 || step === 8,
  });

  const plans: Plan[] = plansQuery.data ?? [];
  const plansLoading = plansQuery.isLoading;
  const plansError: string | null = plansQuery.error
    ? (plansQuery.error as Error)?.message ?? "Unable to load plans."
    : null;

  const addons: Addon[] = addonsQuery.data ?? [];

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(planFromQuery ?? null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = window.localStorage.getItem("portal360-access-token");
    setStep(Boolean(token) ? 2 : 1);
  }, []);

  // Step 1: Email OTP + account fields
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpErr, setOtpErr] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [updatesAccepted, setUpdatesAccepted] = useState(false);

  // Step 2: Company details
  const [companyName, setCompanyName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [country, setCountry] = useState("Australia");
  const [postcode, setPostcode] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  // Step 3: Workspace
  const [practiceName, setPracticeName] = useState("");

  const practiceSuggestions = useMemo(() => {
    const seed = (companyName || "Practice").split(" ").filter(Boolean)[0] || "Practice";
    return [seed, `${seed} Firm`, `${seed} Pty Ltd`];
  }, [companyName]);

  // Step 4: Industry
  const industryOptions = useMemo(
    () => [
      { id: "Accounting", label: "Accounting", disabled: false },
      { id: "Conveyancing", label: "Conveyancing", disabled: true },
      { id: "Marketing", label: "Marketing", disabled: true },
      { id: "Legal", label: "Legal", disabled: true },
    ],
    [],
  );
  const [industry, setIndustry] = useState<string | null>(null);

  // Step 5/6: Team members + distribution
  const [teamSize, setTeamSize] = useState<number>(10);
  const [partners, setPartners] = useState(0);
  const [admins, setAdmins] = useState(0);
  const [techs, setTechs] = useState(0);
  const [clients, setClients] = useState(0);
  const distributionSum = partners + admins + techs + clients;
  const distributionComplete = teamSize > 0 && distributionSum === teamSize;

  // Step 7: Plan auto-change based on team size
  const selectedPlan = useMemo(() => {
    if (!selectedPlanId) return null;
    return plans.find((p) => p.id === selectedPlanId) ?? null;
  }, [plans, selectedPlanId]);

  const selectedPlanFitsTeamSize = useMemo(() => {
    if (!selectedPlan) return false;
    const max = selectedPlan.userLimitMax;
    if (max === null) return true; // Unlimited
    if (typeof max === "number") return max >= teamSize;
    return true;
  }, [selectedPlan, teamSize]);

  const mostPopularPlanId = useMemo(() => {
    // Fallback heuristic: highest discountPercentage
    const withDiscount = plans
      .filter((p) => typeof p.discountPercentage === "number")
      .sort((a, b) => (b.discountPercentage ?? 0) - (a.discountPercentage ?? 0));
    return withDiscount[0]?.id ?? null;
  }, [plans]);

  const recommendedPlanId = useMemo(() => {
    if (!teamSize || !plans.length) return selectedPlanId;
    const sorted = plans
      .slice()
      .sort((a, b) => (a.monthlyPrice ?? Number.POSITIVE_INFINITY) - (b.monthlyPrice ?? Number.POSITIVE_INFINITY));

    const fits = sorted.filter((p) => {
      const max = p.userLimitMax;
      if (max === null) return true; // Unlimited
      if (typeof max === "number") return max >= teamSize;
      // If we can't infer, keep them as candidates (UI fallback)
      return true;
    });

    return (fits[0]?.id ?? sorted[0]?.id ?? selectedPlanId) as string | null;
  }, [plans, selectedPlanId, teamSize]);

  useEffect(() => {
    if (!recommendedPlanId) return;
    setSelectedPlanId((prev) => {
      if (!prev) return recommendedPlanId;
      // Only upgrade if current selection no longer fits.
      if (!selectedPlanFitsTeamSize) return recommendedPlanId;
      return prev;
    });
  }, [recommendedPlanId, selectedPlanFitsTeamSize]);

  // Step 8: Add-ons
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  useEffect(() => {
    setSelectedAddonIds([]);
  }, [selectedPlanId]);

  const [completed, setCompleted] = useState(false);

  // Submit
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const displayPrice = useMemo(() => {
    if (!selectedPlan) return null;
    if (billingCycle === "annual") {
      if (typeof selectedPlan.annualPrice === "number" && Number.isFinite(selectedPlan.annualPrice)) {
        return `$${selectedPlan.annualPrice}/yr`;
      }
    }
    if (typeof selectedPlan.monthlyPrice === "number" && Number.isFinite(selectedPlan.monthlyPrice)) {
      return `$${selectedPlan.monthlyPrice}/mo`;
    }
    return selectedPlan.price ?? null;
  }, [billingCycle, selectedPlan]);

  const pricePerUser = useMemo(() => {
    if (!selectedPlan) return null;
    if (billingCycle === "annual") {
      return typeof selectedPlan.annualPrice === "number" && Number.isFinite(selectedPlan.annualPrice)
        ? selectedPlan.annualPrice
        : null;
    }
    return typeof selectedPlan.monthlyPrice === "number" && Number.isFinite(selectedPlan.monthlyPrice)
      ? selectedPlan.monthlyPrice
      : null;
  }, [billingCycle, selectedPlan]);

  const totalPriceForTeam = useMemo(() => {
    if (typeof pricePerUser !== "number") return null;
    return pricePerUser * Math.max(0, teamSize);
  }, [pricePerUser, teamSize]);

  const requireSignupOtp =
    typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_REQUIRE_SIGNUP_EMAIL_VERIFICATION === "true";

  const step1CanContinue =
    firstName.trim().length >= 1 &&
    lastName.trim().length >= 1 &&
    password.trim().length >= 8 &&
    termsAccepted &&
    privacyAccepted &&
    (!requireSignupOtp || otpVerified || Boolean(inviteTokenFromUrl?.trim()));
  const step2CanContinue = companyName.trim().length >= 2 && fullAddress.trim().length >= 3 && city.trim().length >= 2 && stateProvince.trim().length >= 1 && postcode.trim().length >= 2;
  const step3CanContinue = practiceName.trim().length >= 2;
  const step4CanContinue = Boolean(industry);
  const step5CanContinue = teamSize > 0;
  const step6CanContinue = distributionComplete;
  const step7CanContinue =
    Boolean(selectedPlanId) &&
    !plansLoading &&
    !plansError &&
    plans.length > 0;

  const stepper = (
    <div className="flex flex-wrap gap-2 pb-1">
      {[
        { s: 1, label: "Account" },
        { s: 2, label: "Company" },
        { s: 3, label: "Workspace" },
        { s: 4, label: "Industry" },
        { s: 5, label: "Team" },
        { s: 6, label: "Roles" },
        { s: 7, label: "Plan" },
        { s: 8, label: "Confirm" },
      ].map((it) => {
        const complete = step > it.s;
        const active = step === it.s;
        const canNavigate = (() => {
          // Always allow going backwards.
          if (it.s <= step) return true;
          // Allow forwards only if the previous step inputs are valid.
          if (it.s === 2) return step1CanContinue;
          if (it.s === 3) return step2CanContinue;
          if (it.s === 4) return step3CanContinue;
          if (it.s === 5) return step4CanContinue;
          if (it.s === 6) return step5CanContinue;
          if (it.s === 7) return step6CanContinue;
          if (it.s === 8) return step7CanContinue;
          return false;
        })();
        return (
          <button
            key={it.s}
            type="button"
            disabled={!canNavigate}
            onClick={() => setStep(it.s as Step)}
            className={[
              "inline-flex min-w-[160px] items-center justify-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap",
              active
                ? "border-primary bg-primary/10 text-primary"
                : complete
                  ? "border-primary bg-primary/10 text-primary"
                  : canNavigate
                    ? "border-border/60 bg-muted/20 text-muted-foreground hover:bg-card"
                    : "cursor-not-allowed opacity-60",
            ].join(" ")}
          >
            <span className="inline-flex items-center justify-center">
              {complete ? <CheckCircle2 className="size-4" /> : <span className="size-4" />}
            </span>
            <span>
              {it.s}. {it.label}
            </span>
          </button>
        );
      })}
    </div>
  );

  const planPreview = (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <p className="text-sm font-semibold text-foreground">Plan</p>
        <p className="mt-1 text-sm text-muted-foreground">{selectedPlan?.name ?? "—"}</p>
        {typeof totalPriceForTeam === "number" ? (
          <p className="mt-3 text-3xl font-semibold text-foreground">
            {billingCycle === "annual" ? `$${totalPriceForTeam}/yr` : `$${totalPriceForTeam}/month`}
          </p>
        ) : (
          <p className="mt-3 text-3xl font-semibold text-foreground">{displayPrice ?? "Custom pricing"}</p>
        )}

        <div className="mt-2 text-sm text-muted-foreground">
          <p>Calculated for {teamSize} {teamSize === 1 ? "user" : "users"}</p>
          {typeof pricePerUser === "number" ? (
            <p className="mt-1">Actual Price ${pricePerUser}/user</p>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <p className="text-sm font-semibold text-foreground">Roles</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Requirement: All {teamSize} seats must be distributed.
        </p>
        <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
          <div className="flex items-center justify-between">
            <span>Partners</span>
            <span className="font-semibold text-foreground">{partners}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Admins</span>
            <span className="font-semibold text-foreground">{admins}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Techs</span>
            <span className="font-semibold text-foreground">{techs}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Clients</span>
            <span className="font-semibold text-foreground">{clients}</span>
          </div>
        </div>
      </div>
    </div>
  );

  const onSendOtp = async () => {
    if (otpSending) return;
    const addr = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      setOtpErr("Enter a valid email address.");
      return;
    }
    setOtpErr(null);
    setOtpSending(true);
    setOtpSent(false);
    setOtpVerified(false);
    setOtpCode("");
    try {
      await apiPost<unknown, { email: string }>("/api/auth/signup/send-otp", {
        email: addr,
      });
      setOtpSent(true);
    } catch (e) {
      setOtpErr(apiErrorMessage(e));
      setOtpSent(false);
    } finally {
      setOtpSending(false);
    }
  };

  const onVerifyOtp = async () => {
    if (otpVerifying) return;
    const trimmed = otpCode.trim();
    if (trimmed.length !== 6) {
      setOtpErr("Enter the 6-digit code from your email.");
      return;
    }
    setOtpErr(null);
    setOtpVerifying(true);
    try {
      await apiPost<unknown, { email: string; code: string }>(
        "/api/auth/signup/verify-otp",
        { email: email.trim(), code: trimmed },
      );
      setOtpVerified(true);
    } catch (e) {
      setOtpErr(apiErrorMessage(e));
      setOtpVerified(false);
    } finally {
      setOtpVerifying(false);
    }
  };

  const onFinish = async () => {
    if (completed) return;
    const inviteTok = inviteTokenFromUrl?.trim();
    if (!inviteTok && !selectedPlanId) return;
    const company = companyName.trim();
    if (!email.trim() || password.length < 8) {
      setSubmitError("Enter a valid email and password (min 8 characters) before finishing.");
      return;
    }
    if (!inviteTok && company.length < 2) {
      setSubmitError("Complete company details before finishing, or open your invite link from email.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const reg = await apiPost<{
        data?: { accessToken?: string; refreshToken?: string };
        accessToken?: string;
        refreshToken?: string;
      }>("/api/auth/register", {
        email: email.trim(),
        password,
        ...(inviteTok
          ? { inviteToken: inviteTok }
          : { clientName: company, planId: selectedPlanId }),
      });
      const accessToken =
        reg?.data?.accessToken ?? (reg as { accessToken?: string })?.accessToken;
      const refreshToken =
        reg?.data?.refreshToken ?? (reg as { refreshToken?: string })?.refreshToken;
      if (accessToken && typeof window !== "undefined") {
        storePortalTokens(accessToken, refreshToken);
        void queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
      }

      if (!inviteTok && selectedAddonIds.length) {
        await Promise.all(
          selectedAddonIds.map((addOnId) =>
            apiPost("/api/billing/add-addon", { addOnId, quantity: 1 }),
          ),
        );
      }

      const selected = !inviteTok && selectedPlanId ? plans.find((p) => p.id === selectedPlanId) : null;
      const monthly = selected?.monthlyPrice ?? 0;
      const isPaid = typeof monthly === "number" && monthly > 0;

      if (!inviteTok && isPaid && typeof window !== "undefined") {
        const origin = window.location.origin;
        try {
          const checkout = await apiPost<{
            data?: { url?: string };
            url?: string;
          }>("/api/billing/stripe/checkout-session", {
            planId: selectedPlanId,
            billingCycle: billingCycle === "annual" ? "YEARLY" : "MONTHLY",
            successUrl: `${origin}/dashboard?checkout=success`,
            cancelUrl: `${origin}/get-started?checkout=cancel`,
          });
          const url = checkout?.data?.url ?? checkout?.url;
          if (url) {
            window.location.href = url;
            return;
          }
        } catch {
          // Stripe not configured or checkout failed — account still exists; continue to app.
        }
      }

      setCompleted(true);
      window.setTimeout(() => router.push("/dashboard"), 600);
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message?: string }).message)
          : "Unable to complete setup. Please try again.";
      if (/already registered/i.test(msg)) {
        setSubmitError("This email is already registered. Sign in instead.");
      } else {
        setSubmitError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const canContinue =
    (step === 1 && step1CanContinue) ||
    (step === 2 && step2CanContinue) ||
    (step === 3 && step3CanContinue) ||
    (step === 4 && step4CanContinue) ||
    (step === 5 && step5CanContinue) ||
    (step === 6 && step6CanContinue) ||
    (step === 7 && step7CanContinue) ||
    step === 8;

  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-6 md:px-10">
      <div className="mb-4">{stepper}</div>

      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-primary">
            Step {step} of {TOTAL_STEPS}
          </p>
          <p className="text-sm text-muted-foreground">Get everything ready in minutes.</p>
        </div>

      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="rounded-2xl border border-border/60 bg-card/40 p-1">
          <Card className="border-border/60 bg-card shadow-sm">
            <CardContent className="p-6 sm:p-7">
              <div>
                  {step === 1 ? (
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                        Create your account
                      </h1>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Get started with Portal360. Fill account details to begin.
                      </p>

                      <div className="mt-6 grid gap-4">
                        <FormField label="Email Address">
                          <Input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@company.com"
                            aria-invalid={email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
                          />
                        </FormField>

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <Button
                            variant="secondary"
                            type="button"
                            onClick={onSendOtp}
                            disabled={!email.trim() || otpSent || otpSending}
                            className="w-full sm:w-auto"
                          >
                            {otpSending ? (
                              <Loader2 className="mr-2 size-4 animate-spin" />
                            ) : (
                              <Mail className="mr-2 size-4" />
                            )}
                            {otpSending ? "Sending..." : "Send verification code"}
                          </Button>

                          <Button
                            type="button"
                            onClick={onVerifyOtp}
                            disabled={!otpSent || otpVerified || otpVerifying || otpCode.trim().length < 4}
                            className="w-full sm:w-auto"
                          >
                            {otpVerifying ? (
                              <Loader2 className="mr-2 size-4 animate-spin" />
                            ) : (
                              <ShieldCheck className="mr-2 size-4" />
                            )}
                            {otpVerifying ? "Verifying..." : otpVerified ? "Verified" : "Verify code"}
                          </Button>
                        </div>

                        {otpSent ? (
                          <FormField label="Enter OTP code">
                            <Input
                              value={otpCode}
                              onChange={(e) =>
                                setOtpCode(
                                  e.target.value
                                    .replace(/\D/g, "")
                                    .slice(0, 6),
                                )
                              }
                              placeholder="e.g. 123456"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={6}
                            />
                          </FormField>
                        ) : null}

                        {otpErr ? (
                          <p className="text-sm text-destructive" role="alert">
                            {otpErr}
                          </p>
                        ) : null}
                        {otpVerified ? (
                          <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-primary">
                            <CheckCircle2 className="size-4" />
                            Email verified — you can continue.
                          </div>
                        ) : null}
                        {!otpVerified ? (
                          <p className="text-xs text-muted-foreground">
                            We send a 6-digit code to your inbox. Set <code className="rounded bg-muted px-1">SENDGRID_API_KEY</code> and{" "}
                            <code className="rounded bg-muted px-1">REQUIRE_SIGNUP_EMAIL_VERIFICATION=true</code> on the server for production.
                          </p>
                        ) : null}

                        <div className="grid gap-4 sm:grid-cols-2">
                          <FormField label="First Name">
                            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" />
                          </FormField>
                          <FormField label="Last Name">
                            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
                          </FormField>
                        </div>

                        <FormField label="Password">
                          <Input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 8 characters"
                          />
                        </FormField>

                        <div className="grid gap-3 rounded-2xl border border-border/60 bg-background p-4">
                          <label className="flex items-start gap-2 text-sm text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={termsAccepted}
                              onChange={(e) => setTermsAccepted(e.target.checked)}
                              className="mt-1"
                            />
                            I agree to the Terms and Conditions
                          </label>
                          <label className="flex items-start gap-2 text-sm text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={privacyAccepted}
                              onChange={(e) => setPrivacyAccepted(e.target.checked)}
                              className="mt-1"
                            />
                            I agree to the Privacy Policy
                          </label>
                          <label className="flex items-start gap-2 text-sm text-muted-foreground">
                            <input
                              type="checkbox"
                              checked={updatesAccepted}
                              onChange={(e) => setUpdatesAccepted(e.target.checked)}
                              className="mt-1"
                            />
                            I'd like to receive updates & news
                          </label>
                        </div>

                        {submitError ? (
                          <p className="mt-2 text-sm text-destructive" role="alert">
                            {submitError}
                          </p>
                        ) : null}

                        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                          <Button variant="secondary" type="button" disabled className="w-full sm:w-auto">
                            Back
                          </Button>
                          <Button
                            type="button"
                            disabled={!step1CanContinue}
                            onClick={() => setStep(2)}
                            className="w-full sm:w-auto"
                          >
                            Continue
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {step === 2 ? (
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Company details</h1>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Tell us about your company so we can configure your workspace.
                      </p>

                      <div className="mt-6 grid gap-4">
                        <FormField label="Company Name *">
                          <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="360 SaaS Pty Ltd" />
                        </FormField>

                        <FormField label="Full Address *">
                          <GooglePlacesAddressInput
                            value={fullAddress}
                            onChange={setFullAddress}
                            placeholder="Office 204, Tower 1"
                          />
                        </FormField>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <FormField label="City *">
                            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Sydney" />
                          </FormField>
                          <FormField label="State / Province *">
                            <Input
                              value={stateProvince}
                              onChange={(e) => setStateProvince(e.target.value)}
                              placeholder="NSW"
                            />
                          </FormField>
                        </div>

                        <FormField label="Country *">
                          <Input
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            list="portal360-country-list"
                            placeholder="Select your country"
                          />
                          <datalist id="portal360-country-list">
                            {COUNTRY_OPTIONS.map((c) => (
                              <option key={c.name} value={c.name} />
                            ))}
                          </datalist>
                        </FormField>

                        <FormField label="Post Code *">
                          <Input value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder="2000" />
                        </FormField>

                        <FormField label="Phone Number (optional)">
                          <Input
                            type="tel"
                            value={phoneNumber}
                            onChange={(e) =>
                              setPhoneNumber(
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

                        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                          <Button variant="secondary" type="button" onClick={() => setStep(1)} className="w-full sm:w-auto">
                            Back
                          </Button>
                          <Button
                            type="button"
                            disabled={!step2CanContinue}
                            onClick={() => setStep(3)}
                            className="w-full sm:w-auto"
                          >
                            Continue
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {step === 3 ? (
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Name your practice</h1>
                      <p className="mt-2 text-sm text-muted-foreground">How should we identify your workspace?</p>

                      <div className="mt-6 space-y-4">
                        <div className="rounded-2xl border border-border/60 bg-background p-4">
                          <p className="text-sm font-semibold text-foreground">Suggested for you</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {practiceSuggestions.map((s) => {
                              const active = practiceName.trim() === s.trim();
                              return (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => setPracticeName(s)}
                                  className={[
                                    "rounded-full border px-4 py-2 text-sm transition",
                                    active ? "border-primary bg-primary/10 text-foreground" : "border-border/60 bg-card hover:bg-background",
                                  ].join(" ")}
                                >
                                  {s}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <FormField label="Your workspace name *">
                          <Input value={practiceName} onChange={(e) => setPracticeName(e.target.value)} placeholder="Enter your own" />
                        </FormField>

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <Button variant="secondary" type="button" onClick={() => setStep(2)} className="w-full sm:w-auto">
                            Back
                          </Button>
                          <Button type="button" disabled={!step3CanContinue} onClick={() => setStep(4)} className="w-full sm:w-auto">
                            Continue
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {step === 4 ? (
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Your industry</h1>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Select the industry that best describes your practice.
                      </p>

                      <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        {industryOptions.map((opt) => {
                          const active = industry === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={opt.disabled}
                              onClick={() => setIndustry(opt.id)}
                              className={[
                                "rounded-2xl border px-4 py-4 text-left transition",
                                opt.disabled ? "cursor-not-allowed border-border/60 bg-muted/20 text-muted-foreground" : active ? "border-primary bg-primary/10 text-foreground" : "border-border/60 bg-card hover:bg-background text-foreground",
                              ].join(" ")}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-sm font-semibold">{opt.label}</span>
                                {opt.disabled ? <Badge variant="secondary">Coming Soon</Badge> : null}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button variant="secondary" type="button" onClick={() => setStep(3)} className="w-full sm:w-auto">
                          Back
                        </Button>
                        <Button type="button" disabled={!step4CanContinue} onClick={() => setStep(5)} className="w-full sm:w-auto">
                          Continue
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 5 ? (
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                        How many in your Team ?
                      </h1>
                      <p className="mt-2 text-sm text-muted-foreground">Total Team Members</p>

                      <div className="mt-6 grid gap-4">
                        <FormField label="Total Team Members *">
                          <Input
                            type="number"
                            min={1}
                            value={teamSize}
                            onChange={(e) => setTeamSize(Math.max(1, Math.floor(Number(e.target.value) || 0)))}
                          />
                        </FormField>

                        <div className="rounded-2xl border border-border/60 bg-background p-4">
                          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                            <Users className="size-4" />
                            Workspace access quota
                          </div>
                          <p className="mt-2 text-sm text-muted-foreground">
                            Your plan and seat allocation will update automatically.
                          </p>
                        </div>
                      </div>

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button variant="secondary" type="button" onClick={() => setStep(4)} className="w-full sm:w-auto">
                          Back
                        </Button>
                        <Button type="button" disabled={!step5CanContinue} onClick={() => setStep(6)} className="w-full sm:w-auto">
                          Continue
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 6 ? (
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Team Distribution</h1>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Assign roles so every seat is distributed.
                      </p>

                      <div className="mt-6 grid gap-4">
                        <div className="rounded-2xl border border-border/60 bg-background p-4">
                          <p className="text-sm font-semibold text-foreground">
                            Requirement: All {teamSize} seats must be distributed.
                          </p>
                          <p className="mt-2 text-sm text-muted-foreground">
                            Total assigned: {distributionSum} / {teamSize}
                          </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          {[
                            { key: "partners", label: "Partners", value: partners, set: setPartners },
                            { key: "admins", label: "Admins", value: admins, set: setAdmins },
                            { key: "techs", label: "Techs", value: techs, set: setTechs },
                            { key: "clients", label: "Clients", value: clients, set: setClients },
                          ].map((row) => (
                            <div key={row.key} className="rounded-2xl border border-border/60 bg-card p-4">
                              <p className="text-sm font-semibold text-foreground">{row.label}</p>
                              <div className="mt-3 flex items-center gap-3">
                                <Button type="button" variant="secondary" onClick={() => row.set(Math.max(0, row.value - 1))} disabled={row.value <= 0}>
                                  -
                                </Button>
                                <div className="w-16">
                                  <Input
                                    type="number"
                                    min={0}
                                    value={row.value}
                                    onChange={(e) => row.set(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                                  />
                                </div>
                                <Button type="button" variant="secondary" onClick={() => row.set(row.value + 1)}>
                                  +
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {!distributionComplete ? (
                          <p className="text-sm text-destructive" role="alert">
                            You must distribute all {teamSize} seats before continuing.
                          </p>
                        ) : (
                          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm text-primary">
                            <CheckCircle2 className="inline-block size-4" /> Complete Distribution
                          </div>
                        )}
                      </div>

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button variant="secondary" type="button" onClick={() => setStep(5)} className="w-full sm:w-auto">
                          Back
                        </Button>
                        <Button type="button" disabled={!step6CanContinue} onClick={() => setStep(7)} className="w-full sm:w-auto">
                          Continue
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 7 ? (
                    <div>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Plan selection</h1>
                          <p className="mt-2 text-sm text-muted-foreground">
                            Choose the plan that matches your team seats.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="shrink-0">
                            {plansLoading ? (
                              <span className="inline-flex items-center gap-2">
                                <Loader2 className="size-4 animate-spin" />
                                Loading plans…
                              </span>
                            ) : (
                              `${plans.length} plan${plans.length === 1 ? "" : "s"}`
                            )}
                          </Badge>
                          {recommendedPlanId && recommendedPlanId !== selectedPlanId ? (
                            <div className="rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary whitespace-nowrap">
                              Recommended: {plans.find((p) => p.id === recommendedPlanId)?.name ?? "—"}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-5 flex items-center gap-3 rounded-full border border-border/60 bg-card/40 p-1">
                        <button
                          type="button"
                          onClick={() => setBillingCycle("monthly")}
                          className={[
                            "rounded-full px-4 py-2 text-sm transition",
                            billingCycle === "monthly" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                          ].join(" ")}
                        >
                          Monthly
                        </button>
                        <button
                          type="button"
                          onClick={() => setBillingCycle("annual")}
                          className={[
                            "rounded-full px-4 py-2 text-sm transition",
                            billingCycle === "annual" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                          ].join(" ")}
                        >
                          Yearly
                        </button>
                      </div>

                      {plansError ? (
                        <p className="mt-4 text-sm text-destructive" role="alert">
                          {plansError}
                        </p>
                      ) : null}

                      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                        {plansLoading
                          ? null
                          : plans.slice(0, 4).map((p) => (
                              <PricingCard
                                key={p.id}
                                plan={p}
                                mostPopular={p.id === mostPopularPlanId}
                                selected={p.id === selectedPlanId}
                                onSelect={(id) => setSelectedPlanId(id)}
                                ctaLabel="Select plan"
                                billingCycle={billingCycle}
                                addonCount={addons.length}
                              />
                            ))}
                      </div>

                      {!plansLoading && !plans.length && !plansError ? (
                        <p className="mt-4 text-sm text-muted-foreground">No plans are available right now.</p>
                      ) : null}

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button variant="secondary" type="button" onClick={() => setStep(6)} className="w-full sm:w-auto">
                          Back
                        </Button>
                        <Button type="button" disabled={!step7CanContinue} onClick={() => setStep(8)} className="w-full sm:w-auto">
                          Continue
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {step === 8 ? (
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Confirmation</h1>
                          <p className="mt-2 text-sm text-muted-foreground">
                            Review your plan and optionally add features.
                          </p>
                        </div>
                        <div className="rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary whitespace-nowrap">
                          <CreditCard className="inline-block mr-2 size-4" />
                          {selectedPlan?.name ?? "—"}
                        </div>
                      </div>

                      <div className="mt-6">
                        <div className="rounded-2xl border border-border/60 bg-background p-4">
                          <p className="text-sm font-semibold text-foreground">Your setup</p>
                          <div className="mt-3 grid gap-2 text-sm text-muted-foreground">
                            <div className="flex items-center justify-between">
                              <span>Company</span>
                              <span className="font-semibold text-foreground">{companyName || "—"}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>Workspace</span>
                              <span className="font-semibold text-foreground">{practiceName || "—"}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>Industry</span>
                              <span className="font-semibold text-foreground">{industry || "—"}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>Team seats</span>
                              <span className="font-semibold text-foreground">{teamSize}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-6">
                        {addonsQuery.isLoading ? (
                          <div className="flex items-center gap-2 rounded-2xl border border-border/60 bg-card p-6 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin" />
                            Loading add-ons…
                          </div>
                        ) : (
                          <AddonsPicker addons={addons} selectedAddonIds={selectedAddonIds} onChange={setSelectedAddonIds} />
                        )}
                      </div>

                      {submitError ? (
                        <p className="mt-4 text-sm text-destructive" role="alert">
                          {submitError}
                        </p>
                      ) : null}

                      {completed ? (
                        <div className="mt-4 overflow-hidden rounded-2xl border border-primary/20 bg-card/60 p-4">
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 inline-flex size-9 items-center justify-center rounded-xl bg-primary/10">
                              <CheckCircle2 className="size-4 text-primary" />
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-semibold text-foreground">Setup complete</p>
                              <p className="text-sm text-muted-foreground">
                                Your workspace is ready. Redirecting you to the dashboard…
                              </p>
                            </div>
                          </div>
                          <div className="mt-4 h-1 w-full bg-gradient-to-r from-primary/40 via-indigo-500/30 to-emerald-500/30" />
                        </div>
                      ) : null}

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <Button variant="secondary" type="button" onClick={() => setStep(7)} className="w-full sm:w-auto" disabled={submitting}>
                          Back
                        </Button>
                        <Button
                          type="button"
                          onClick={onFinish}
                          disabled={(!inviteTokenFromUrl?.trim() && !selectedPlanId) || submitting || completed}
                          className="w-full sm:w-auto"
                        >
                          {submitting ? (
                            <span className="inline-flex items-center gap-2">
                              <Loader2 className="size-4 animate-spin" />
                              Processing…
                            </span>
                          ) : (
                            completed ? "Completed" : "Get started with Portal360"
                          )}
                        </Button>
                      </div>
                    </div>
                  ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="hidden lg:block">
          <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-card/40">
            <GlowingEffect
              blur={0}
              spread={60}
              proximity={80}
              inactiveZone={0.01}
              glow
              disabled={false}
              borderWidth={2}
              className="opacity-100"
            />

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-transparent" />
            <div className="pointer-events-none absolute -left-14 -top-14 h-56 w-56 rounded-full bg-primary/20 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full bg-indigo-500/10 blur-2xl" />

            <div className="relative z-10 p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-primary">
                    <Sparkles className="size-3.5" />
                    Onboarding
                  </p>
                  <h2 className="text-base font-semibold text-foreground">
                    {step === 1
                      ? "Verify your email"
                      : step === 2
                        ? "Add company details"
                        : step === 3
                          ? "Name your workspace"
                          : step === 4
                            ? "Choose your industry"
                            : step === 5
                              ? "Set team size"
                              : step === 6
                                ? "Distribute roles"
                                : step === 7
                                  ? "Pick a plan"
                                  : "Confirm setup"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {step <= 4
                      ? "Complete the required fields to unlock the next step."
                      : "Review your plan and optionally add capabilities."}
                  </p>
                </div>
                <div className="rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary">
                  Step {step} / {TOTAL_STEPS}
                </div>
              </div>

              {step >= 5 ? (
                <div className="mt-5">{planPreview}</div>
              ) : (
                <div className="mt-5 space-y-3">
                  <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur">
                    <p className="text-sm font-semibold text-foreground">Quick checklist</p>
                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {[
                        { label: "Email verified", ok: otpVerified },
                        { label: "Company name", ok: companyName.trim().length >= 2 },
                        { label: "Workspace name", ok: practiceName.trim().length >= 2 },
                        { label: "Industry selected", ok: Boolean(industry) },
                      ].map((row) => (
                        <div key={row.label} className="flex items-center justify-between">
                          <span>{row.label}</span>
                          <span className={row.ok ? "inline-flex items-center gap-1 text-primary" : ""}>
                            {row.ok ? <Check className="size-3.5" /> : null}
                            {row.ok ? "Done" : "Pending"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur">
                    <p className="text-sm font-semibold text-foreground">Next up</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {step === 1
                        ? "Enter OTP and create your account."
                        : step === 2
                          ? "Add address and postcode."
                          : step === 3
                            ? "Choose a workspace name."
                            : "Select your industry to continue."}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border/60 bg-background/60 p-4 backdrop-blur">
                    <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Sparkles className="size-4 text-primary" />
                      Trusted setup
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
                        <img
                          src="/branding/logo.png"
                          alt="Portal 360"
                          className="size-4"
                        />
                        Portal360
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-1 text-xs font-semibold text-foreground">
                        <ShieldCheck className="size-4 text-primary" />
                        ISO27001
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-1 text-xs font-semibold text-foreground">
                        <ShieldCheck className="size-4 text-primary" />
                        SOC compliant
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card px-3 py-1 text-xs font-semibold text-foreground">
                        <ShieldCheck className="size-4 text-primary" />
                        On-shore support
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

