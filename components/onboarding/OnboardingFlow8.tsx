"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useLayoutEffect } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Files,
  Loader2,
  Mail,
  ShieldCheck,
  Building2,
  Calculator,
  Scale,
  Megaphone,
  Briefcase,
  PartyPopper,
  PlugZap,
  Users,
} from "lucide-react";

import { apiErrorMessage, apiGet, apiPatch, apiPost, storePortalTokens } from "@/lib/api-client";
import {
  canUsePortalWorkspace,
  hasActivePlan,
  portalSessionQueryKey,
  type PortalSessionPayload,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import {
  normalizePlans,
  pickRecommendedPlan,
  planSupportsUserCount,
  resolvePlanIdForBillingCycle,
  type Plan,
} from "@/lib/plans";
import { GOOGLE_WEB_CLIENT_ID } from "@/lib/google-auth";
import { linkedAccountAuthMessage } from "@/lib/linked-account-message";
import { startXeroAuth, XERO_AUTH_ENABLED, xeroAuthErrorMessage } from "@/lib/xero-auth";
import { hasPortalAccessToken, clearLocalPortalSession, performPortalLogout } from "@/lib/portal-logout";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SocialOAuthButton } from "@/components/auth/SocialOAuthButton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GooglePlacesAddressInput } from "@/components/onboarding/GooglePlacesAddressInput";
import { SignupOtpInput } from "@/components/onboarding/SignupOtpInput";
import { OnboardingOrderSummary } from "@/components/onboarding/onboarding-order-summary";
import { OnboardingPlanConfigPanel } from "@/components/onboarding/onboarding-plan-config-panel";
import { OnboardingPlanSidebar } from "@/components/onboarding/onboarding-plan-sidebar";
import { GetStartedPlanCard } from "@/components/pricing/get-started-plan-card";
import { PlanAccessTable } from "@/components/pricing/PlanAccessTable";
import { PerUserInfoBanner } from "@/components/pricing/PerUserInfoBanner";
import { PricingPillarsSection } from "@/components/pricing/PricingPillarsSection";
import { TeamSizeSlider } from "@/components/pricing/TeamSizeSlider";
import { snapTeamSize } from "@/lib/onboarding-order";
import {
  calculatePerUserPlanTotal,
  formatPerUserPlanTotal,
  perUserPlanUnitPrice,
} from "@/lib/plan-pricing";
import { cn } from "@/lib/utils";

/* ─── Types ──────────────────────────────────────────────────── */
type FlowStep = "plan" | "configure" | "account" | "workspace" | "payment" | "success";

const VISIBLE_STEPS: FlowStep[] = ["plan", "configure", "account", "payment", "workspace"];

const STEP_LABEL: Record<FlowStep, string> = {
  plan: "Choose plan",
  configure: "Review & seats",
  account: "Your account",
  workspace: "Company details",
  payment: "Card details",
  success: "Done",
};

const COUNTRY_OPTIONS = [
  "Australia",
  "New Zealand",
  "United Kingdom",
  "United States",
  "Canada",
  "Singapore",
  "India",
  "Pakistan",
  "United Arab Emirates",
];

const INDUSTRY_OPTIONS = [
  { id: "Accounting", label: "Accounting", icon: Calculator, desc: "Tax, bookkeeping & audit", disabled: false },
  { id: "Legal", label: "Legal", icon: Scale, desc: "Law firms & conveyancing", disabled: true },
  { id: "Marketing", label: "Marketing", icon: Megaphone, desc: "Agencies & consultancies", disabled: true },
  { id: "Consulting", label: "Consulting", icon: Briefcase, desc: "Business & management", disabled: true },
];

/* ─── Google OAuth helpers ───────────────────────────────────── */
function decodeGoogleJwt(token: string): Record<string, unknown> {
  try {
    const base64 = token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
    if (!base64) return {};
    return JSON.parse(atob(base64));
  } catch {
    return {};
  }
}

function extractTokens(v: unknown): { accessToken: string; refreshToken?: string } | null {
  const d = (v as { data?: unknown } | null)?.data ?? v;
  if (
    typeof d === "object" &&
    d !== null &&
    "accessToken" in d &&
    typeof (d as Record<string, unknown>).accessToken === "string" &&
    (d as Record<string, unknown>).accessToken
  ) {
    const rec = d as Record<string, unknown>;
    return {
      accessToken: rec.accessToken as string,
      refreshToken: typeof rec.refreshToken === "string" ? rec.refreshToken : undefined,
    };
  }
  return null;
}

/* ─── Animation helpers ──────────────────────────────────────── */
const pageVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? 48 : -48,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? -32 : 32,
  }),
};

const pageTransition = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
};

/* ─── Tiny helpers ───────────────────────────────────────────── */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="w-full rounded-2xl border border-border/80 bg-background/85 px-4 py-3 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
    />
  );
}

function SurfaceCard({
  eyebrow,
  title,
  description,
  className,
  children,
}: {
  eyebrow?: string;
  title?: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[1.75rem] border border-border/70 bg-card/95 p-5 shadow-[0_24px_80px_-44px_rgba(15,23,42,0.35)] backdrop-blur sm:p-6",
        className,
      )}
    >
      {(eyebrow || title || description) && (
        <div className="mb-5 space-y-2">
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
              {eyebrow}
            </p>
          ) : null}
          {title ? <h2 className="text-2xl font-bold tracking-tight text-foreground">{title}</h2> : null}
          {description ? <p className="text-sm leading-6 text-muted-foreground">{description}</p> : null}
        </div>
      )}
      {children}
    </div>
  );
}

function StatTile({
  label,
  value,
  hint,
  className,
  compact,
}: {
  label: string;
  value: string;
  hint?: string;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border/70 bg-background/70 px-4",
        compact ? "py-2.5" : "py-3",
        className,
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      {compact ? (
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-base font-semibold text-foreground">{value}</p>
          {hint ? (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              {hint}
            </span>
          ) : null}
        </div>
      ) : (
        <>
          <p className="mt-2 text-lg font-semibold text-foreground">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </>
      )}
    </div>
  );
}

function userCapacityLabel(plan: Plan | null) {
  if (!plan) return "Custom";
  if (plan.userLimitMax === null) return "Unlimited users";
  if (typeof plan.userLimitMax === "number" && typeof plan.userLimitMin === "number") {
    if (plan.userLimitMin === plan.userLimitMax) {
      return `${plan.userLimitMax} user${plan.userLimitMax === 1 ? "" : "s"}`;
    }
    return `${plan.userLimitMin}-${plan.userLimitMax} users`;
  }
  if (typeof plan.userLimitMax === "number") {
    return `Up to ${plan.userLimitMax} users`;
  }
  return "Flexible users";
}

function worksheetsLabel(plan: Plan | null) {
  if (!plan) return "Flexible";
  if (plan.worksheetsLimit === null) return "Unlimited";
  if (typeof plan.worksheetsLimit === "number") return `${plan.worksheetsLimit}`;
  return "Flexible";
}

/* ─── Main component ─────────────────────────────────────────── */
export function OnboardingFlow8() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const planFromQuery = searchParams.get("plan");
  const emailFromXero = searchParams.get("email");
  const fromXero = searchParams.get("from") === "xero";
  const xeroSignupReturn = searchParams.get("xero_signup") === "1";
  const xeroPlanFromQuery = searchParams.get("plan");
  const xeroFirstFromQuery = searchParams.get("firstName");
  const xeroLastFromQuery = searchParams.get("lastName");
  const inviteToken = searchParams.get("invite")?.trim() ?? "";
  const checkoutReturned = searchParams.get("paid") === "1";
  const checkoutSessionId = searchParams.get("session_id")?.trim() ?? "";

  const onboardingResumeFlow =
    checkoutReturned ||
    Boolean(checkoutSessionId) ||
    Boolean(inviteToken) ||
    xeroSignupReturn ||
    searchParams.get("auth_error") === "account_exists";

  const [sessionProbeReady, setSessionProbeReady] = useState(false);

  useLayoutEffect(() => {
    if (onboardingResumeFlow) {
      setSessionProbeReady(true);
      return;
    }
    clearLocalPortalSession(queryClient);
    void apiPost("/api/auth/logout", {}).catch(() => undefined);
    setSessionProbeReady(true);
  }, [onboardingResumeFlow, queryClient]);

  const portalSession = usePortalSession({ enabled: sessionProbeReady });

  /* ── Step management ─────────────────────────────────── */
  const [step, setStep] = useState<FlowStep>(() => {
    if (checkoutReturned) return "workspace";
    if (inviteToken) return "account";
    return "plan";
  });
  const [slideDir, setSlideDir] = useState(1);
  const [accountCheckSlow, setAccountCheckSlow] = useState(false);

  const goTo = (next: FlowStep) => {
    const currentIdx = VISIBLE_STEPS.indexOf(step);
    const nextIdx = VISIBLE_STEPS.indexOf(next);
    setSlideDir(nextIdx >= currentIdx ? 1 : -1);
    setStep(next);
  };

  const goBack = () => {
    const idx = VISIBLE_STEPS.indexOf(step);
    if (idx > 0) goTo(VISIBLE_STEPS[idx - 1]!);
  };

  /* ── Billing cycle ───────────────────────────────────── */
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [requestedUsers, setRequestedUsers] = useState(1);

  /* ── Plans ───────────────────────────────────────────── */
  const plansQuery = useQuery({
    queryKey: ["plans", "billing", "onboarding8"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/plans");
      return normalizePlans(payload);
    },
  });

  const plans = useMemo(() => plansQuery.data ?? [], [plansQuery.data]);

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(planFromQuery ?? null);
  const displayPlans = useMemo(() => {
    const orderedFamilies = ["discovery", "starter", "professional", "advanced"];
    return orderedFamilies
      .map((family) => {
        if (family === "discovery") {
          return plans.find((p) => p.family === family) ?? null;
        }
        const exactCode =
          billingCycle === "annual" ? `${family}_yearly` : `${family}_monthly`;
        return (
          plans.find((p) => p.code === exactCode) ??
          plans.find((p) => p.family === family && p.billingInterval === billingCycle) ??
          plans.find((p) => p.family === family) ??
          null
        );
      })
      .filter(Boolean) as Plan[];
  }, [billingCycle, plans]);

  const recommendedPlan = useMemo(
    () => pickRecommendedPlan(displayPlans, requestedUsers),
    [displayPlans, requestedUsers],
  );

  const existingWorkspace = useMemo(() => {
    const data = portalSession.data;
    if (!data?.userRes.success || !data.clientRes.success || !data.clientRes.data) {
      return null;
    }
    const user = data.userRes.data as Record<string, unknown>;
    const org = data.clientRes.data as Record<string, unknown>;
    const clientId = typeof user.clientId === "string" ? user.clientId : "";
    if (!clientId) return null;
    return {
      clientId,
      companyName: typeof org.name === "string" ? org.name : "your workspace",
      needsStripe: org.requiresStripeCheckout === true,
      onboardingDone: Boolean(org.onboardingCompletedAt),
    };
  }, [portalSession.data]);

  const selectedPlan =
    displayPlans.find((p) => p.id === selectedPlanId) ??
    plans.find((p) => p.id === selectedPlanId) ??
    null;

  useEffect(() => {
    if (!displayPlans.length) return;
    if (!selectedPlanId) {
      setSelectedPlanId(recommendedPlan?.id ?? displayPlans[0]?.id ?? null);
      return;
    }
    const selectedFamily =
      plans.find((p) => p.id === selectedPlanId)?.family ??
      selectedPlan?.family ??
      null;
    if (!selectedFamily) return;
    const nextForFamily = displayPlans.find((p) => p.family === selectedFamily);
    if (nextForFamily && nextForFamily.id !== selectedPlanId) {
      setSelectedPlanId(nextForFamily.id);
    }
  }, [displayPlans, plans, recommendedPlan, selectedPlan, selectedPlanId]);

  /** Slider drives recommended plan — keep selection in sync unless user picked another tier. */
  const sliderSyncSkipRef = useRef(false);
  const sliderInteractionRef = useRef(false);

  useEffect(() => {
    if (!recommendedPlan?.id || sliderSyncSkipRef.current) return;
    setSelectedPlanId(recommendedPlan.id);
  }, [recommendedPlan?.id, requestedUsers]);

  /** Scroll plan cards into view when team size changes via slider. */
  useEffect(() => {
    if (step !== "plan" || !sliderInteractionRef.current) return;
    if (sliderSyncSkipRef.current) return;
    const family = recommendedPlan?.family;
    if (!family) return;

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`onboarding-plan-${family}`)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [recommendedPlan?.family, requestedUsers, step]);

  useEffect(() => {
    if (!sessionProbeReady || !onboardingResumeFlow) return;
    if (portalSession.isPending || inviteToken) return;
    const data = portalSession.data;
    if (!data?.userRes.success) return;

    if (hasActivePlan(data) && canUsePortalWorkspace(data)) {
      router.replace("/dashboard");
      return;
    }
    if (hasActivePlan(data) && !canUsePortalWorkspace(data)) {
      router.replace("/billing/activate");
      return;
    }

    if (existingWorkspace && hasActivePlan(data)) {
      setRegistrationComplete(true);
      if (existingWorkspace.needsStripe) {
        goTo("payment");
      } else if (!existingWorkspace.onboardingDone) {
        goTo("workspace");
      }
    }
  }, [
    sessionProbeReady,
    onboardingResumeFlow,
    portalSession.isPending,
    portalSession.data,
    inviteToken,
    existingWorkspace,
    router,
  ]);

  useEffect(() => {
    if (!portalSession.isPending || inviteToken || checkoutReturned) {
      setAccountCheckSlow(false);
      return;
    }
    const t = window.setTimeout(() => setAccountCheckSlow(true), 6500);
    return () => window.clearTimeout(t);
  }, [portalSession.isPending, inviteToken, checkoutReturned]);

  const eligiblePlans = useMemo(
    () => displayPlans.filter((plan) => planSupportsUserCount(plan, requestedUsers)),
    [displayPlans, requestedUsers],
  );

  const selectedEligibleIndex = useMemo(() => {
    if (!selectedPlanId) return 0;
    const idx = eligiblePlans.findIndex((plan) => plan.id === selectedPlanId);
    return idx >= 0 ? idx : 0;
  }, [eligiblePlans, selectedPlanId]);

  const navigateEligiblePlan = (direction: -1 | 1) => {
    if (!eligiblePlans.length) return;
    const nextIndex =
      (selectedEligibleIndex + direction + eligiblePlans.length) % eligiblePlans.length;
    const nextPlan = eligiblePlans[nextIndex];
    if (nextPlan) {
      sliderSyncSkipRef.current = false;
      setSelectedPlanId(nextPlan.id);
    }
  };

  const handleAccountContinue = async () => {
    if (inviteToken) {
      void onFinish();
      return;
    }
    if (!accountCanContinue || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await ensureRegistered();
      goTo("payment");
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message?: string }).message)
          : "Something went wrong. Please try again.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectPlan = (planId: string) => {
    sliderSyncSkipRef.current = true;
    const resolved = resolvePlanIdForBillingCycle(plans, planId, billingCycle);
    setSelectedPlanId(resolved);
    setTimeout(() => goTo("configure"), 280);
  };

  const selectPlanOnly = (planId: string) => {
    sliderSyncSkipRef.current = true;
    const resolved = resolvePlanIdForBillingCycle(plans, planId, billingCycle);
    setSelectedPlanId(resolved);
  };

  const applyUsersForPlan = (plan: Plan) => {
    if (plan.userLimitMax === null) {
      setRequestedUsers(30);
      return;
    }
    if (typeof plan.userLimitMax === "number") {
      setRequestedUsers(plan.userLimitMax);
      return;
    }
    if (typeof plan.userLimitMin === "number") {
      setRequestedUsers(plan.userLimitMin);
    }
  };

  const requestedUsersDisplay =
    selectedPlan?.userLimitMax === null ? "Unlimited" : String(requestedUsers);

  const displayPrice = useMemo(() => {
    if (!selectedPlan) return null;
    const cycle = billingCycle === "annual" ? "annual" : "monthly";
    const total = calculatePerUserPlanTotal(selectedPlan, cycle, requestedUsers);
    if (total === null) return selectedPlan.price ?? null;
    return `$${total.toLocaleString()}${billingCycle === "annual" ? "/yr" : "/mo"}`;
  }, [billingCycle, requestedUsers, selectedPlan]);

  const planPricePreview = useMemo(() => {
    if (!selectedPlan) return null;
    const cycle = billingCycle === "annual" ? "annual" : "monthly";
    const unit = perUserPlanUnitPrice(selectedPlan, cycle);
    const totalLabel = formatPerUserPlanTotal(selectedPlan, cycle, requestedUsers);
    if (unit === null || !totalLabel) return null;
    return `$${unit}/user${billingCycle === "annual" ? "/yr" : "/mo"} × ${requestedUsers} = ${totalLabel}`;
  }, [billingCycle, requestedUsers, selectedPlan]);
  const [paymentSyncing, setPaymentSyncing] = useState(false);
  const [paymentSyncError, setPaymentSyncError] = useState<string | null>(null);
  const [registrationComplete, setRegistrationComplete] = useState(Boolean(checkoutReturned));
  const [billingCompleted, setBillingCompleted] = useState(Boolean(checkoutReturned));

  /* ── OTP config ──────────────────────────────────────── */
  const signupConfigQuery = useQuery({
    queryKey: ["auth", "signup", "public-config"],
    queryFn: async () => {
      const raw = (await apiGet<unknown>("/api/auth/signup/config")) as {
        data?: { requireEmailVerification?: boolean };
      };
      return { requireEmailVerification: raw?.data?.requireEmailVerification === true };
    },
    staleTime: 60_000,
  });
  const requireOtp = inviteToken
    ? false
    : signupConfigQuery.data?.requireEmailVerification !== false;

  /* ── Account state ───────────────────────────────────── */
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(!requireOtp || Boolean(inviteToken));
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpErr, setOtpErr] = useState<string | null>(null);
  const [showAccountFields, setShowAccountFields] = useState(
    Boolean(inviteToken) || !requireOtp,
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  /* ── Google OAuth ────────────────────────────────────── */
  const googleClientId = GOOGLE_WEB_CLIENT_ID;
  const googleLoginAvailable = Boolean(googleClientId);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [xeroLoading, setXeroLoading] = useState(false);
  const [googleErr, setGoogleErr] = useState<string | null>(null);
  const [xeroErr, setXeroErr] = useState<string | null>(null);
  const [googleAuthDone, setGoogleAuthDone] = useState(false);
  const [xeroAuthDone, setXeroAuthDone] = useState(false);
  const [hasStoredSession, setHasStoredSession] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  useEffect(() => {
    const sync = () => setHasStoredSession(hasPortalAccessToken());
    sync();
    window.addEventListener("portal360-auth-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("portal360-auth-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (searchParams.get("auth_error") !== "account_exists") return;
    const fromServer = searchParams.get("message")?.trim();
    setXeroErr(
      fromServer
        ? decodeURIComponent(fromServer)
        : linkedAccountAuthMessage(searchParams.get("linked_provider")),
    );
    const linkedEmail = searchParams.get("email")?.trim();
    if (linkedEmail) setEmail(linkedEmail);
    goTo("account");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot OAuth return
  }, [searchParams]);

  useEffect(() => {
    if (fromXero && emailFromXero?.trim()) {
      setEmail(emailFromXero.trim());
      setOtpVerified(true);
      setShowAccountFields(true);
    }
  }, [fromXero, emailFromXero]);

  /** After Xero OAuth signup: same as Google — account registered, continue to payment → workspace. */
  useEffect(() => {
    if (!xeroSignupReturn || !hasPortalAccessToken()) return;
    if (xeroPlanFromQuery) setSelectedPlanId(xeroPlanFromQuery);
    if (emailFromXero?.trim()) setEmail(emailFromXero.trim());
    if (xeroFirstFromQuery?.trim()) setFirstName(xeroFirstFromQuery.trim());
    if (xeroLastFromQuery?.trim()) setLastName(xeroLastFromQuery.trim());
    setOtpVerified(true);
    setShowAccountFields(true);
    setXeroAuthDone(true);
    setRegistrationComplete(true);
    setTermsAccepted(true);
    setPrivacyAccepted(true);
    void queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
    goTo("account");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when returning from Xero OAuth
  }, [xeroSignupReturn]);

  const onGoogleCredential = async (cred: { credential: string }) => {
    setGoogleLoading(true);
    setGoogleErr(null);
    try {
      const jwt = decodeGoogleJwt(cred.credential);

      // Always pre-fill from JWT immediately
      if (typeof jwt.email === "string" && jwt.email) setEmail(jwt.email);
      if (typeof jwt.given_name === "string" && jwt.given_name) setFirstName(jwt.given_name);
      if (typeof jwt.family_name === "string" && jwt.family_name) setLastName(jwt.family_name);
      setOtpVerified(true);
      setShowAccountFields(true);

      const raw = await apiPost("/api/auth/google", {
        idToken: cred.credential,
        clientName:
          [typeof jwt.given_name === "string" ? jwt.given_name : "", typeof jwt.family_name === "string" ? jwt.family_name : ""]
            .filter(Boolean).join(" ").trim() || "My Workspace",
        planId: selectedPlanId ?? undefined,
      });
      const tokens = extractTokens(raw);

      if (tokens) {
        storePortalTokens(tokens.accessToken, tokens.refreshToken);
        await queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
        await queryClient.refetchQueries({ queryKey: portalSessionQueryKey });
        const session = queryClient.getQueryData<PortalSessionPayload>(portalSessionQueryKey);
        const userRec = session?.userRes.data as Record<string, unknown> | undefined;
        const hasClient =
          Boolean(session?.clientRes.success) &&
          typeof userRec?.clientId === "string" &&
          userRec.clientId.length > 0;
        setRegistrationComplete(hasClient);
        setGoogleAuthDone(true);
        setTermsAccepted(true);
        setPrivacyAccepted(true);
        if (hasClient && session && hasActivePlan(session) && !canUsePortalWorkspace(session)) {
          goTo("payment");
        }
      } else {
        setGoogleErr("Google sign-in succeeded but no session was returned. Please try again.");
      }
    } catch (e) {
      // Backend call failed — email/name pre-filled, password still required
      setGoogleErr(apiErrorMessage(e) || "Google se email verify hua. Password set karein to signup complete karein.");
    } finally {
      setGoogleLoading(false);
    }
  };

  const onSignOutBeforeSignup = async () => {
    setLogoutLoading(true);
    try {
      await performPortalLogout({ queryClient, redirectTo: "/get-started" });
    } finally {
      setLogoutLoading(false);
    }
  };

  const onContinueWithXero = async () => {
    if (hasStoredSession) {
      setXeroErr("Pehle sign out karein, phir naya account Xero se banayein.");
      return;
    }
    if (!selectedPlanId) {
      setXeroErr("Pehle plan select karein, phir Sign up with Xero use karein.");
      return;
    }
    setXeroLoading(true);
    setXeroErr(null);
    const workspaceName =
      [firstName.trim(), lastName.trim()].filter(Boolean).join(" ").trim() ||
      "My Workspace";
    try {
      await startXeroAuth({
        mode: "signup",
        planId: selectedPlanId,
        clientName: workspaceName,
        next: `/get-started?xero_signup=1&plan=${encodeURIComponent(selectedPlanId)}`,
      });
    } catch (e) {
      setXeroErr(xeroAuthErrorMessage(e));
      setXeroLoading(false);
    }
  };

  useEffect(() => {
    if (otpVerified && !showAccountFields) {
      const t = setTimeout(() => setShowAccountFields(true), 350);
      return () => clearTimeout(t);
    }
  }, [otpVerified, showAccountFields]);

  useEffect(() => {
    if (!checkoutReturned || !checkoutSessionId) return;
    let cancelled = false;
    setPaymentSyncing(true);
    setPaymentSyncError(null);
    void (async () => {
      try {
        await apiPost("/api/billing/stripe/sync-checkout-session", {
          sessionId: checkoutSessionId,
        });
        await queryClient.refetchQueries({ queryKey: portalSessionQueryKey });
        if (!cancelled) {
          setBillingCompleted(true);
          const fresh = queryClient.getQueryData<PortalSessionPayload>(portalSessionQueryKey);
          if (fresh && canUsePortalWorkspace(fresh)) {
            router.replace("/dashboard");
          }
        }
      } catch (e) {
        if (!cancelled) {
          setPaymentSyncError(apiErrorMessage(e));
        }
      } finally {
        if (!cancelled) {
          setPaymentSyncing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [checkoutReturned, checkoutSessionId, queryClient, router]);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const onSendOtp = async () => {
    if (otpSending || !emailValid) return;
    setOtpErr(null);
    setOtpSending(true);
    setOtpCode("");
    try {
      await apiPost("/api/auth/signup/send-otp", { email: email.trim() });
      setOtpSent(true);
    } catch (e) {
      setOtpErr(apiErrorMessage(e));
    } finally {
      setOtpSending(false);
    }
  };

  const onVerifyOtp = async () => {
    if (otpVerifying) return;
    const code = otpCode.replace(/\D/g, "");
    if (code.length !== 6) {
      setOtpErr("Enter the full 6-digit code.");
      return;
    }
    setOtpErr(null);
    setOtpVerifying(true);
    try {
      await apiPost("/api/auth/signup/verify-otp", {
        email: email.trim(),
        code,
      });
      setOtpVerified(true);
    } catch (e) {
      setOtpErr(apiErrorMessage(e));
    } finally {
      setOtpVerifying(false);
    }
  };

  const accountCanContinue =
    firstName.trim().length >= 1 &&
    lastName.trim().length >= 1 &&
    (googleAuthDone || xeroAuthDone || password.trim().length >= 8) &&
    termsAccepted &&
    privacyAccepted &&
    (otpVerified || Boolean(inviteToken));

  /* ── Workspace state ─────────────────────────────────── */
  const [companyName, setCompanyName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [country, setCountry] = useState("Australia");
  const [postcode, setPostcode] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [practiceName, setPracticeName] = useState("");
  const [industry, setIndustry] = useState<string | null>(null);
  const practiceSuggestions = useMemo(() => {
    const seed =
      companyName.split(" ").filter(Boolean)[0] ?? "My Firm";
    return [seed, `${seed} Firm`, `${seed} & Co`];
  }, [companyName]);

  const workspaceCanContinue =
    companyName.trim().length >= 2 &&
    fullAddress.trim().length >= 3 &&
    city.trim().length >= 2 &&
    stateProvince.trim().length >= 1 &&
    postcode.trim().length >= 2 &&
    practiceName.trim().length >= 2 &&
    Boolean(industry);

  /* ── Payment / submit ────────────────────────────────── */
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const createCheckoutAndRedirect = async () => {
    const origin = window.location.origin;
    const checkout = await apiPost<{
      data?: { url?: string };
      url?: string;
    }>("/api/billing/stripe/checkout-session", {
      planId: resolvePlanIdForBillingCycle(
        plans,
        selectedPlanId ?? recommendedPlan?.id ?? "",
        billingCycle,
      ),
      billingCycle: billingCycle === "annual" ? "YEARLY" : "MONTHLY",
      licensedSeats: requestedUsers,
      successUrl: `${origin}/get-started?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/get-started?cancel=1`,
    });
    const url = checkout?.data?.url ?? checkout?.url;
    if (url) {
      window.location.href = url;
      return true;
    }
    return false;
  };

  const ensureRegistered = async () => {
    if (registrationComplete || inviteToken) return;

    const session = queryClient.getQueryData<PortalSessionPayload>(portalSessionQueryKey);
    const linkedClientId = (session?.userRes.data as Record<string, unknown> | undefined)
      ?.clientId;
    if (
      typeof linkedClientId === "string" &&
      linkedClientId.length > 0 &&
      session?.clientRes.success
    ) {
      setRegistrationComplete(true);
      return;
    }

    if (hasPortalAccessToken() && session?.userRes.success) {
      throw new Error(
        "You are already signed in with a workspace. Sign out before creating another account.",
      );
    }

    const planId = resolvePlanIdForBillingCycle(
      plans,
      selectedPlanId ?? recommendedPlan?.id ?? "",
      billingCycle,
    );
    if (!planId) {
      throw new Error("Choose a plan to continue.");
    }

    const reg = await apiPost<{
      data?: { accessToken?: string; refreshToken?: string };
      accessToken?: string;
      refreshToken?: string;
    }>("/api/auth/register", {
      email: email.trim(),
      password,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      clientName:
        companyName.trim() ||
        `${firstName.trim()} ${lastName.trim()}`.trim() ||
        "Portal360 Workspace",
      planId,
      licensedSeats: requestedUsers,
    }).catch((regErr: unknown) => {
      const regMsg = apiErrorMessage(regErr);
      if (/already registered|already exists|conflict/i.test(regMsg)) {
        throw new Error(
          "This email is already registered. Sign in with your existing account instead.",
        );
      }
      throw regErr;
    });

    const accessToken =
      reg?.data?.accessToken ?? (reg as { accessToken?: string })?.accessToken;
    const refreshToken =
      reg?.data?.refreshToken ?? (reg as { refreshToken?: string })?.refreshToken;
    if (accessToken) {
      storePortalTokens(accessToken, refreshToken);
      await queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
      setRegistrationComplete(true);
    }
  };

  const onFinish = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (inviteToken) {
        const reg = await apiPost("/api/auth/register", {
          email: email.trim(),
          password,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          inviteToken,
        });
        const accessToken = (reg as { data?: { accessToken?: string }; accessToken?: string })?.data?.accessToken ??
          (reg as { accessToken?: string })?.accessToken;
        const refreshToken = (reg as { data?: { refreshToken?: string }; refreshToken?: string })?.data?.refreshToken ??
          (reg as { refreshToken?: string })?.refreshToken;
        if (accessToken) {
          storePortalTokens(accessToken, refreshToken);
          void queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
        }
        setStep("success");
        return;
      }

      if (!registrationComplete && !inviteToken) {
        await ensureRegistered();
      }

      if (isPaidPlan && !billingCompleted) {
        const redirected = await createCheckoutAndRedirect();
        if (!redirected) {
          setSubmitError(
            "Account ready but payment link failed. Sign in and complete billing from settings.",
          );
        }
        return;
      }

      setBillingCompleted(true);
      goTo("workspace");
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message?: string }).message)
          : "Something went wrong. Please try again.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const onCompleteWorkspace = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const sizeBucket =
        requestedUsers <= 1
          ? "1"
          : requestedUsers <= 10
            ? "2-10"
            : requestedUsers <= 50
              ? "11-50"
              : "51+";

      await ensureRegistered();

      await apiPatch("/api/client", {
        companyName: companyName.trim(),
        tradingName: practiceName.trim() || undefined,
        industry: industry ?? undefined,
        companySize: sizeBucket,
        registeredAddressLine1: fullAddress.trim() || undefined,
        registeredCity: city.trim() || undefined,
        registeredState: stateProvince.trim() || undefined,
        registeredPostcode: postcode.trim() || undefined,
        registeredCountry: country.trim() || undefined,
        companyPhone: phoneNumber.trim() || undefined,
      });

      await queryClient.refetchQueries({ queryKey: portalSessionQueryKey });
      setStep("success");
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "message" in e
          ? String((e as { message?: string }).message)
          : "Something went wrong. Please try again.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Derived ─────────────────────────────────────────── */
  const stepIndex = VISIBLE_STEPS.indexOf(step);
  const progressPct =
    step === "success" ? 100 : ((stepIndex + 1) / VISIBLE_STEPS.length) * 100;

  const isPaidPlan =
    typeof selectedPlan?.monthlyPrice === "number" &&
    selectedPlan.monthlyPrice > 0;

  const billingJourney = useMemo(() => {
    if (!selectedPlan) return [];
    if (!isPaidPlan) {
      return [
        "Today: create the workspace and activate your Discovery plan.",
        "Discovery starts immediately and skips the 7-day trial.",
        "You can upgrade later from billing settings.",
      ];
    }
    if (selectedPlan.trialDays) {
      return [
        "Today: secure your card in Stripe Checkout without a subscription charge.",
        `After ${selectedPlan.trialDays} days: first prorated charge is applied.`,
        "After that: billing renews automatically on the 1st of each month.",
      ];
    }
    return [
      "Today: secure your card in Stripe Checkout.",
      "Billing starts immediately after card setup.",
      "After that: billing renews automatically on the 1st of each month.",
    ];
  }, [isPaidPlan, selectedPlan]);

  const stepFrameWidth =
    step === "success"
      ? "max-w-4xl"
      : step === "plan" ||
          step === "configure" ||
          step === "account" ||
          step === "payment"
        ? "max-w-7xl"
        : "max-w-4xl";

  /** Block only when a workspace is already linked — not bare “signed in”. */
  const signupBlocked = Boolean(existingWorkspace) && !inviteToken;

  /* ─────────────────────────────────────────────────────── */
  /*  RENDER                                                 */
  /* ─────────────────────────────────────────────────────── */
  return (
    <div className="relative flex min-h-[calc(100vh-6rem)] flex-col items-center overflow-hidden bg-background px-4 py-10 sm:px-6 sm:py-14">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,91,219,0.07),transparent_24%),radial-gradient(circle_at_top_right,rgba(16,185,129,0.05),transparent_18%)]" />

      {/* ── Progress header ───────────────────────────────── */}
      {step !== "success" && (
        <div className={cn("relative mb-8 w-full", stepFrameWidth)}>
          <div className="rounded-[1.5rem] border border-border/70 bg-card/95 p-4 shadow-sm backdrop-blur sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                {step !== "plan" && !inviteToken && (
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Go back"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-background/80 text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                )}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                    Portal360 onboarding
                  </p>
                  <span className="mt-1 block text-sm font-semibold text-foreground">
                    {STEP_LABEL[step]}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {portalSession.isPending && onboardingResumeFlow && !inviteToken && !checkoutReturned ? (
                  accountCheckSlow ? (
                    <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                      <Loader2 className="size-3.5 animate-spin" />
                      Checking account…
                      <button
                        type="button"
                        onClick={() =>
                          void performPortalLogout({
                            callApi: true,
                            queryClient,
                            redirectTo: "/get-started",
                          })
                        }
                        className="rounded-full border border-amber-600/30 bg-background/60 px-2 py-1 text-[10px] font-semibold text-amber-900 transition hover:bg-background/80 dark:text-amber-100"
                      >
                        Clear session
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3 py-2 text-xs font-semibold text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" />
                      Checking account…
                    </div>
                  )
                ) : null}
                {VISIBLE_STEPS.map((item, index) => {
                  const isActive = item === step;
                  const isPast = stepIndex > index;
                  return (
                    <div
                      key={item}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition",
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : isPast
                            ? "border-primary/20 bg-primary/5 text-primary"
                            : "border-border/70 bg-background/80 text-muted-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-5 w-5 items-center justify-center rounded-full text-[10px]",
                          isActive
                            ? "bg-primary-foreground/15 text-primary-foreground"
                            : isPast
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {isPast ? <Check className="size-3" strokeWidth={3} /> : index + 1}
                      </span>
                      {STEP_LABEL[item]}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-foreground">
                {selectedPlan ? `${selectedPlan.name} selected` : "No plan selected yet"}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {stepIndex + 1} / {VISIBLE_STEPS.length}
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 24 }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Content area ─────────────────────────────────── */}
      <div className={cn("relative w-full", stepFrameWidth)}>
        <AnimatePresence mode="wait" custom={slideDir}>

          {/* ══════════════════════════════════════════════ */}
          {/*  STEP 1 — PLAN SELECTION                      */}
          {/* ══════════════════════════════════════════════ */}
          {step === "plan" && (
            <motion.div
              key="plan"
              custom={slideDir}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={pageTransition}
              className="space-y-5"
            >
              <SurfaceCard className="border-primary/20 bg-gradient-to-b from-primary/5 via-card/95 to-card/90">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      One platform. Six pillars.
                    </div>
                    <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                      Choose your plan
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Plans differ in allowances, not features.
                    </p>
                  </div>

                  <div className="inline-flex items-center rounded-full border border-border/70 bg-background/85 p-1 text-sm shadow-sm">
                    {(["monthly", "annual"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBillingCycle(c)}
                        className={cn(
                          "relative rounded-full px-4 py-2 font-semibold transition-all duration-200",
                          billingCycle === c
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {c === "monthly" ? "Monthly" : "Yearly"}
                        {c === "annual" ? (
                          <span
                            className={cn(
                              "ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                              billingCycle === c
                                ? "bg-primary-foreground/20 text-primary-foreground"
                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
                            )}
                          >
                            Save 2 months
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>
              </SurfaceCard>

              <PricingPillarsSection showHeader={false} />
              <PerUserInfoBanner />
              <TeamSizeSlider
                value={requestedUsers}
                onChange={(next) => {
                  sliderSyncSkipRef.current = false;
                  sliderInteractionRef.current = true;
                  setRequestedUsers(snapTeamSize(next));
                }}
                rightPrimary={requestedUsersDisplay}
                rightSecondary={planPricePreview ?? undefined}
              />

              {plansQuery.isLoading ? (
                <div className="flex items-center gap-3 py-10 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Loading plans…
                </div>
              ) : plansQuery.isError ? (
                <p className="text-sm text-destructive">
                  Unable to load plans. Refresh to try again.
                </p>
              ) : displayPlans.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No plans available right now.
                </p>
              ) : (
                <>
                  <div
                    id="onboarding-plan-cards"
                    className="grid grid-cols-1 items-stretch gap-5 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:auto-rows-fr"
                  >
                    {displayPlans.map((plan) => {
                      const isSelected = plan.id === selectedPlanId;
                      const isMostPopular = plan.mostPopular === true || plan.family === "starter";
                      const supportsUsers = planSupportsUserCount(plan, requestedUsers);
                      const label = isSelected ? "Selected, continue" : "Select plan";

                      return (
                        <div
                          key={plan.id}
                          id={plan.family ? `onboarding-plan-${plan.family}` : undefined}
                          className="scroll-mt-28"
                        >
                        <GetStartedPlanCard
                          plan={plan}
                          billingCycle={billingCycle}
                          mostPopular={isMostPopular}
                          selected={isSelected}
                          disabled={false}
                          requestedUsers={requestedUsers}
                          ctaLabel={supportsUsers ? label : "Select plan"}
                          onSelect={() => {
                            selectPlanOnly(plan.id);
                            applyUsersForPlan(plan);
                          }}
                          onCtaClick={() => {
                            if (!isSelected) {
                              selectPlanOnly(plan.id);
                              applyUsersForPlan(plan);
                              return;
                            }
                            handleSelectPlan(plan.id);
                          }}
                        />
                        </div>
                      );
                    })}
                  </div>
                  {selectedPlan ? (
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => goTo("configure")}
                        className="inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                      >
                        Continue with {selectedPlan.name}
                        <ArrowRight className="size-4" />
                      </button>
                    </div>
                  ) : null}
                  <PlanAccessTable plans={displayPlans} className="mt-6" />
                </>
              )}

            </motion.div>
          )}

          {/* ══════════════════════════════════════════════ */}
          {/*  STEP 2 — REVIEW, SEATS & ORDER SUMMARY         */}
          {/* ══════════════════════════════════════════════ */}
          {step === "configure" && (
            <motion.div
              key="configure"
              custom={slideDir}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={pageTransition}
              className="space-y-5"
            >
              {!selectedPlan ? (
                <p className="text-sm text-muted-foreground">Select a plan first.</p>
              ) : (
                <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
                  <OnboardingPlanSidebar
                    plan={selectedPlan}
                    billingCycle={billingCycle}
                    seats={requestedUsers}
                    onPrev={() => navigateEligiblePlan(-1)}
                    onNext={() => navigateEligiblePlan(1)}
                    canPrev={eligiblePlans.length > 1}
                    canNext={eligiblePlans.length > 1}
                  />
                  <OnboardingPlanConfigPanel
                    plan={selectedPlan}
                    billingCycle={billingCycle}
                    seats={requestedUsers}
                    onSeatsChange={(next) => {
                      sliderSyncSkipRef.current = false;
                      setRequestedUsers(snapTeamSize(next));
                    }}
                    onBillingCycleChange={setBillingCycle}
                  />
                  <OnboardingOrderSummary
                    plan={selectedPlan}
                    billingCycle={billingCycle}
                    seats={requestedUsers}
                    submitLabel="Continue"
                    onSubmit={() => goTo("account")}
                  />
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════ */}
          {/*  STEP 2 — ACCOUNT (email + OTP + details)     */}
          {/* ══════════════════════════════════════════════ */}
          {step === "account" && (
            <motion.div
              key="account"
              custom={slideDir}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={pageTransition}
              className="space-y-5"
            >
              {signupBlocked ? (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-5 py-4 text-sm text-amber-950 dark:text-amber-100">
                  <p className="font-semibold">You already have a Portal360 workspace.</p>
                  <p className="mt-1 text-xs opacity-90">
                    {existingWorkspace
                      ? `Signed in as ${existingWorkspace.companyName}. Finish company details or open the dashboard — you cannot create a second account while logged in.`
                      : "Sign out before creating another account, or open your dashboard."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => router.push("/dashboard")}
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    >
                      Go to dashboard
                    </button>
                    {existingWorkspace && !existingWorkspace.onboardingDone ? (
                      <button
                        type="button"
                        onClick={() => goTo("workspace")}
                        className="rounded-lg border border-amber-600/30 px-3 py-1.5 text-xs font-semibold"
                      >
                        Complete company setup
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={logoutLoading}
                      onClick={() => void onSignOutBeforeSignup()}
                      className="rounded-lg border border-amber-600/30 px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                    >
                      {logoutLoading ? "Signing out…" : "Sign out"}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="grid gap-6 xl:grid-cols-[minmax(280px,320px)_minmax(0,1fr)] xl:items-start">
                <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
                  {selectedPlan ? (
                    <>
                      <OnboardingPlanSidebar
                        plan={selectedPlan}
                        billingCycle={billingCycle}
                        seats={requestedUsers}
                        canPrev={false}
                        canNext={false}
                      />
                      <OnboardingOrderSummary
                        plan={selectedPlan}
                        billingCycle={billingCycle}
                        seats={requestedUsers}
                      />
                    </>
                  ) : null}
                </aside>

                <motion.div className="rounded-[1.75rem] border border-border/70 bg-card/95 p-6 shadow-sm">
                  <div className="mb-5 border-b border-border/60 pb-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      Account setup
                    </p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                      Create your <span className="text-primary">account</span>
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Sign in with Xero, Google, or Microsoft — or verify your work email below.
                    </p>
                  </div>

                  <div className="space-y-4">

              {/* ── Google / Microsoft quick sign-up ── */}
              {!inviteToken && !googleAuthDone && !xeroAuthDone && (
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Quick sign-up
                  </p>
                  {hasStoredSession ? (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
                      <p className="font-medium">You are already signed in.</p>
                      <p className="mt-1 text-xs opacity-90">
                        Sign out first so Google or Xero sign-up does not mix with your current session.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => router.push("/dashboard")}
                          className="rounded-lg bg-background px-3 py-1.5 text-xs font-semibold shadow-sm"
                        >
                          Go to dashboard
                        </button>
                        <button
                          type="button"
                          disabled={logoutLoading}
                          onClick={() => void onSignOutBeforeSignup()}
                          className="rounded-lg border border-amber-600/30 px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          {logoutLoading ? "Signing out…" : "Sign out"}
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {XERO_AUTH_ENABLED && (
                    <SocialOAuthButton
                      label="Sign up with Xero"
                      loadingLabel="Redirecting to Xero…"
                      iconSrc="/branding/icons8-xero-24.png"
                      loading={xeroLoading}
                      disabled={googleLoading || logoutLoading || hasStoredSession}
                      onClick={() => void onContinueWithXero()}
                    />
                  )}
                  {googleLoginAvailable && (
                    <GoogleSignInButton
                      onCredential={(cred) => void onGoogleCredential(cred)}
                      loading={googleLoading}
                    />
                  )}
                  <SocialOAuthButton
                    label="Continue with Microsoft"
                    iconSrc="/branding/icons8-microsoft-48.png"
                    disabled={xeroLoading || googleLoading || logoutLoading}
                    onClick={() => router.push("/sign-in")}
                  />
                  {(googleErr || xeroErr) && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      {googleErr ?? xeroErr}
                    </p>
                  )}
                  <div className="relative my-2">
                    <div className="absolute inset-0 flex items-center" aria-hidden>
                      <span className="w-full border-t border-border/60" />
                    </div>
                    <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      <span className="bg-card px-3">Or email</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Email + Send OTP — hidden when invite token present */}
              {!inviteToken && !googleAuthDone && !xeroAuthDone && !signupBlocked && (
                <SurfaceCard
                  eyebrow="Email verification"
                  title="Create your account"
                >
                  <Field label="Work email">
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !otpSent) void onSendOtp();
                        }}
                        placeholder="you@company.com"
                        disabled={otpVerified}
                        className="flex-1 rounded-2xl border border-border/80 bg-background/85 px-4 py-3 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={onSendOtp}
                        disabled={!emailValid || otpSending || otpVerified}
                        className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-border/80 bg-muted/40 px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-muted/70 disabled:pointer-events-none disabled:opacity-50"
                      >
                        {otpSending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Mail className="size-4" />
                        )}
                        {otpSending ? "Sending…" : otpSent && !otpVerified ? "Resend" : "Send code"}
                      </button>
                    </div>
                  </Field>

                  {/* OTP input — appears after send */}
                  <AnimatePresence>
                    {otpSent && !otpVerified && (
                      <motion.div
                        key="otp-panel"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="mt-4 rounded-[1.5rem] border border-border/70 bg-background/70 p-5 shadow-sm"
                      >
                        <p className="text-center text-xs text-muted-foreground">
                          Code sent to{" "}
                          <span className="font-medium text-foreground">{email}</span>
                        </p>
                        <SignupOtpInput
                          value={otpCode.replace(/\D/g, "").slice(0, 6)}
                          onChange={(v) =>
                            setOtpCode(v.replace(/\D/g, "").slice(0, 6))
                          }
                          disabled={otpVerifying}
                        />
                        <button
                          type="button"
                          onClick={onVerifyOtp}
                          disabled={
                            otpVerifying ||
                            otpCode.replace(/\D/g, "").length !== 6
                          }
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-foreground px-4 py-3 text-sm font-semibold text-background transition hover:opacity-90 disabled:opacity-40"
                        >
                          {otpVerifying ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="size-4" />
                          )}
                          {otpVerifying ? "Verifying…" : "Verify code"}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Verified badge */}
                  <AnimatePresence>
                    {otpVerified && (
                      <motion.div
                        key="verified"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.22 }}
                        className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
                      >
                        <CheckCircle2 className="size-4 shrink-0" />
                        Email verified
                      </motion.div>
                    )}
                  </AnimatePresence>
                </SurfaceCard>
              )}

              {/* Error */}
              {otpErr && (
                <p className="text-sm text-destructive" role="alert">
                  {otpErr}
                </p>
              )}

              {/* Account fields — revealed after OTP verified */}
              <AnimatePresence>
              {showAccountFields && (
                  <motion.div
                    key="account-fields"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-5 rounded-[1.5rem] border border-border/70 bg-card/95 p-5 shadow-sm sm:p-6"
                  >
                    <div className="space-y-2">
                      <h2 className="text-2xl font-bold tracking-tight text-foreground">Your details</h2>
                    </div>

                    {/* Email field for invite flow */}
                    {inviteToken && (
                      <Field label="Work email">
                        <TextInput
                          value={email}
                          onChange={setEmail}
                          placeholder="you@company.com"
                          type="email"
                        />
                      </Field>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="First name">
                        <TextInput
                          value={firstName}
                          onChange={setFirstName}
                          placeholder="Jane"
                        />
                      </Field>
                      <Field label="Last name">
                        <TextInput
                          value={lastName}
                          onChange={setLastName}
                          placeholder="Smith"
                        />
                      </Field>
                    </div>

                    {googleAuthDone ? (
                      <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        Signed in with Google — no password needed
                      </div>
                    ) : xeroAuthDone ? (
                      <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        Signed in with Xero — continue to payment and workspace setup
                      </div>
                    ) : (
                      <Field label="Password">
                        <div className="relative">
                          <input
                            type={showPw ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min. 8 characters"
                            className="w-full rounded-2xl border border-border/80 bg-background/85 px-4 py-3 pr-11 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => setShowPw((p) => !p)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                          >
                            {showPw ? (
                              <EyeOff className="size-4" />
                            ) : (
                              <Eye className="size-4" />
                            )}
                          </button>
                        </div>
                        {password.length > 0 && password.length < 8 && (
                          <p className="mt-1 text-xs text-destructive">
                            At least 8 characters required.
                          </p>
                        )}
                      </Field>
                    )}

                    <div className="space-y-2.5">
                      {[
                        {
                          checked: termsAccepted,
                          set: setTermsAccepted,
                          label: "I agree to the Terms & Conditions",
                        },
                        {
                          checked: privacyAccepted,
                          set: setPrivacyAccepted,
                          label: "I agree to the Privacy Policy",
                        },
                      ].map((item) => (
                        <label
                          key={item.label}
                          className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border/70 bg-background/70 px-4 py-3 text-sm text-muted-foreground"
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => item.set(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-primary"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleAccountContinue()}
                      disabled={
                        !accountCanContinue ||
                        (inviteToken ? submitting : false)
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-40"
                    >
                      {submitting ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <>
                          {inviteToken ? "Complete setup" : "Continue"}
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════ */}
          {/*  STEP 3 — WORKSPACE                           */}
          {/* ══════════════════════════════════════════════ */}
          {step === "workspace" && (
            <motion.div
              key="workspace"
              custom={slideDir}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={pageTransition}
              className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]"
            >
              <div className="space-y-6">
                <SurfaceCard
                  title="Company details"
                >
                  {selectedPlan?.trialDays ? (
                    <div className="mb-4 inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
                      {selectedPlan.trialDays}-day free trial
                    </div>
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <StatTile label="Plan" value={selectedPlan?.name ?? "Selected"} />
                    <StatTile label="Users" value={`${requestedUsers}`} />
                    <StatTile label="Worksheets" value={worksheetsLabel(selectedPlan)} />
                  </div>
                </SurfaceCard>

                {/* ── Section: Company ──────────────────────── */}
                <SurfaceCard
                  title="Company"
                  className="space-y-5"
                >
                  <Field label="Legal company name *">
                    <TextInput
                      value={companyName}
                      onChange={setCompanyName}
                      placeholder="Acme Accounting Pty Ltd"
                    />
                  </Field>

                  <Field label="Workspace / practice name *">
                    <div className="mb-3 flex flex-wrap gap-2">
                      {practiceSuggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setPracticeName(s)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                            practiceName === s
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <TextInput
                      value={practiceName}
                      onChange={setPracticeName}
                      placeholder="Your practice name"
                    />
                  </Field>

                  <Field label="Phone (optional)">
                    <div className="flex overflow-hidden rounded-2xl border border-border/80 bg-background/95 shadow-sm transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                      <div className="flex items-center gap-2 border-r border-border/70 bg-muted/35 px-4 text-sm font-semibold text-foreground">
                        <span className="rounded-full bg-background px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                          AU
                        </span>
                        +61
                      </div>
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) =>
                          setPhoneNumber(e.target.value.replace(/[^\d\s()+-]/g, "").slice(0, 24))
                        }
                        placeholder="400 000 000"
                        inputMode="tel"
                        autoComplete="tel"
                        className="h-12 flex-1 bg-transparent px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground/55"
                      />
                    </div>
                  </Field>
                </SurfaceCard>

                {/* ── Section: Address ──────────────────────── */}
                <SurfaceCard
                  title="Address"
                  className="space-y-5"
                >

                <Field label="Street address *">
                  <GooglePlacesAddressInput
                    value={fullAddress}
                    onChange={(addr) => {
                      setFullAddress(addr);
                    }}
                    placeholder="Start typing your office address…"
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="City *">
                    <TextInput value={city} onChange={setCity} placeholder="Sydney" />
                  </Field>
                  <Field label="State *">
                    <TextInput value={stateProvince} onChange={setStateProvince} placeholder="NSW" />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Postcode *">
                    <TextInput value={postcode} onChange={setPostcode} placeholder="2000" />
                  </Field>
                  <Field label="Country">
                    <input
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      list="portal360-country-list"
                      className="w-full rounded-2xl border border-border/80 bg-background/85 px-4 py-3 text-sm text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                    <datalist id="portal360-country-list">
                      {COUNTRY_OPTIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </Field>
                </div>
                </SurfaceCard>
              </div>

              <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
              {/* ── Section: Industry ────────────────────── */}
              <SurfaceCard title="Your industry">
                <p className="mb-4 text-xs text-muted-foreground">Select your primary industry to personalise your workspace.</p>
                <div className="grid grid-cols-2 gap-3">
                  {INDUSTRY_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = industry === opt.id;
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => !opt.disabled && setIndustry(opt.id)}
                        whileHover={opt.disabled ? {} : { y: -2 }}
                        whileTap={opt.disabled ? {} : { scale: 0.98 }}
                        transition={{ duration: 0.15 }}
                        className={cn(
                          "relative flex flex-col items-start gap-2 rounded-[1.4rem] border p-4 text-left transition-all duration-200",
                          opt.disabled
                            ? "cursor-not-allowed border-border/30 bg-muted/20 opacity-50"
                            : selected
                              ? "border-primary bg-primary/5 shadow-md shadow-primary/10 ring-1 ring-primary/30"
                              : "border-border bg-card hover:border-primary/40 hover:shadow-sm",
                        )}
                      >
                        {selected && (
                          <div className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                            <Check className="size-3 text-primary-foreground" strokeWidth={3} />
                          </div>
                        )}
                        <div className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl",
                          selected ? "bg-primary/10" : "bg-muted",
                        )}>
                          <Icon className={cn("size-4", selected ? "text-primary" : "text-muted-foreground")} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{opt.label}</p>
                          <p className="text-xs text-muted-foreground">{opt.desc}</p>
                        </div>
                        {opt.disabled && (
                          <span className="absolute right-3 bottom-3 rounded-full bg-muted px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Coming soon
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </SurfaceCard>

              <SurfaceCard className="border-primary/20 bg-primary/5">
                {selectedPlan?.trialDays ? (
                  <div className="mb-3 inline-flex items-center rounded-full border border-primary/15 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                    {selectedPlan.trialDays}-day free trial active
                  </div>
                ) : null}
                <p className="text-xs text-muted-foreground leading-5 mb-4">
                  Fill in your company details above and select an industry to complete setup. You can skip this and add details later from settings.
                </p>
                <button
                  type="button"
                  onClick={onCompleteWorkspace}
                  disabled={submitting || !workspaceCanContinue}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-40"
                >
                  {submitting ? (
                    <><Loader2 className="size-4 animate-spin" /> Saving…</>
                  ) : (
                    <>Complete setup <ArrowRight className="size-4" /></>
                  )}
                </button>
                {submitError && (
                  <p className="mt-3 text-xs text-destructive">{submitError}</p>
                )}
                <button
                  type="button"
                  onClick={() => setStep("success")}
                  disabled={submitting}
                  className="mt-3 w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline disabled:opacity-40"
                >
                  Skip for now — I&apos;ll add this later
                </button>
              </SurfaceCard>
              </div>
            </motion.div>
          )}

          {/* ══════════════════════════════════════════════ */}
          {/*  STEP 4 — PAYMENT / REVIEW                    */}
          {/* ══════════════════════════════════════════════ */}
          {step === "payment" && (
            <motion.div
              key="payment"
              custom={slideDir}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={pageTransition}
              className="space-y-5"
            >
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] xl:items-start">
                <div className="space-y-5">
                <div className="rounded-[1.75rem] border border-border/70 bg-card/95 p-6 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Secure checkout
                  </p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                    Payment <span className="text-primary">credentials</span>
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                    Activate your {selectedPlan?.name ?? "selected plan"} license for{" "}
                    {requestedUsers} user{requestedUsers === 1 ? "" : "s"}. You&apos;ll complete
                    card entry on Stripe&apos;s secure page.
                  </p>
                  <div className="mt-6 rounded-2xl border border-border/60 bg-muted/25 p-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <ShieldCheck className="size-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">Credit / debit card</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {isPaidPlan
                            ? "Redirect to Stripe Checkout — card details are never stored on Portal360 servers."
                            : "No card is required for this plan."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {billingJourney.length > 0 ? (
                    <div className="mt-6 space-y-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        What happens next
                      </p>
                      <ul className="space-y-2.5">
                        {billingJourney.map((line) => (
                          <li
                            key={line}
                            className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-background/70 px-4 py-3 text-sm text-muted-foreground"
                          >
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    onClick={onFinish}
                    disabled={submitting || (isPaidPlan && !termsAccepted)}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-bold uppercase tracking-[0.12em] text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40 xl:hidden"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Processing…
                      </>
                    ) : (
                      <>
                        {isPaidPlan ? "Continue to Stripe" : "Complete setup"}
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </button>
                  <p className="mt-3 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground xl:hidden">
                    Secured by Stripe
                  </p>
                </div>
                </div>

                <aside className="xl:sticky xl:top-6 xl:self-start">
                  <OnboardingOrderSummary
                  plan={selectedPlan}
                  billingCycle={billingCycle}
                  seats={requestedUsers}
                  showTerms
                  termsAccepted={termsAccepted}
                  onTermsChange={setTermsAccepted}
                  submitLabel={isPaidPlan ? "Agree & continue" : "Complete setup"}
                  onSubmit={onFinish}
                  submitting={submitting}
                  disabled={isPaidPlan && !termsAccepted}
                  paymentDateLabel={
                    selectedPlan?.trialDays
                      ? `Payment will be deducted after your ${selectedPlan.trialDays}-day trial.`
                      : undefined
                  }
                />
                </aside>
              </div>

              {submitError ? (
                <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {submitError}
                </div>
              ) : null}
            </motion.div>
          )}

          {step === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center py-12 text-center"
            >
              {/* Confetti-style floating particles */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {[...Array(12)].map((_, i) => (
                  <motion.div
                    key={i}
                    className={cn(
                      "absolute h-2 w-2 rounded-full",
                      i % 4 === 0 ? "bg-primary" :
                      i % 4 === 1 ? "bg-emerald-400" :
                      i % 4 === 2 ? "bg-amber-400" : "bg-violet-400",
                    )}
                    style={{
                      left: `${10 + (i * 7.5) % 80}%`,
                      top: `${20 + (i * 13) % 40}%`,
                    }}
                    initial={{ y: 0, opacity: 0, scale: 0 }}
                    animate={{
                      y: [0, -60 - i * 8, -20 - i * 6],
                      opacity: [0, 1, 0],
                      scale: [0, 1.2, 0.6],
                      rotate: [0, i % 2 === 0 ? 180 : -180],
                    }}
                    transition={{
                      delay: 0.2 + i * 0.08,
                      duration: 1.4,
                      ease: "easeOut",
                    }}
                  />
                ))}
              </div>

              {/* Icon ring */}
              <motion.div
                initial={{ scale: 0, opacity: 0, rotate: -30 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 200, damping: 16 }}
                className="relative mb-8"
              >
                <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 ring-4 ring-primary/10">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 20 }}
                  >
                    <CheckCircle2 className="size-14 text-primary" />
                  </motion.div>
                </div>
                {/* Pulse ring */}
                <motion.div
                  className="absolute inset-0 rounded-full border-2 border-primary/30"
                  initial={{ scale: 1, opacity: 0.6 }}
                  animate={{ scale: 1.5, opacity: 0 }}
                  transition={{ delay: 0.5, duration: 1.2, repeat: 1 }}
                />
              </motion.div>

              {/* Text */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-3"
              >
                <div className="flex items-center justify-center gap-2">
                  <PartyPopper className="size-5 text-amber-500" />
                  <h1 className="text-3xl font-bold tracking-tight text-foreground">
                    Welcome aboard!
                  </h1>
                  <PartyPopper className="size-5 text-amber-500 -scale-x-100" />
                </div>
                <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">
                  {paymentSyncing
                    ? "Finalising your billing setup and activating the workspace."
                    : "Your Portal360 workspace is all set. Everything is configured and ready to go."}
                </p>
              </motion.div>

              {paymentSyncing && (
                <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-4 py-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Confirming billing…
                </div>
              )}

              {paymentSyncError && (
                <div className="mt-6 max-w-md rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {paymentSyncError}
                </div>
              )}

              {/* Feature pills */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="mt-7 flex flex-wrap justify-center gap-2"
              >
                {["Client portal", "Task management", "CRM", "Integrations"].map((f, i) => (
                  <motion.span
                    key={f}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.55 + i * 0.07 }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground"
                  >
                    <Check className="size-3 text-emerald-500" strokeWidth={3} />
                    {f}
                  </motion.span>
                ))}
              </motion.div>

              {/* CTA */}
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => router.push("/dashboard")}
                disabled={paymentSyncing}
                className="mt-10 flex items-center gap-2.5 rounded-2xl bg-primary px-10 py-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
              >
                <Building2 className="size-4" />
                Go to my dashboard
                <ArrowRight className="size-4" />
              </motion.button>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="mt-4 text-xs text-muted-foreground"
              >
                You can invite your team from the dashboard settings.
              </motion.p>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
