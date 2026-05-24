"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { Button } from "@/components/ui/button";
import {
  canUsePortalWorkspace,
  portalSessionQueryKey,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { useSubscriptionQuery } from "@/hooks/use-subscription";
import { apiErrorMessage, apiPost } from "@/lib/api-client";

function BillingActivateInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const queryClient = useQueryClient();
  const { data: portal, isPending: portalPending, isError } = usePortalSession();

  const user = (portal?.userRes?.data ?? {}) as Record<string, unknown>;
  const role =
    typeof user.role === "string" ? user.role.trim().toUpperCase() : "";
  const isOwner = role === "USER";

  const [syncError, setSyncError] = useState<string | null>(null);
  const [checkoutErr, setCheckoutErr] = useState<string | null>(null);
  const [startingCheckout, setStartingCheckout] = useState(false);

  const needsCheckout =
    portal?.clientRes?.success === true &&
    portal.clientRes.data &&
    (portal.clientRes.data as Record<string, unknown>).requiresStripeCheckout ===
      true;

  const subQuery = useSubscriptionQuery({
    enabled:
      isOwner &&
      Boolean(needsCheckout) &&
      (!sessionId || Boolean(syncError)),
  });

  useEffect(() => {
    if (isError) {
      router.replace("/sign-in");
    }
  }, [isError, router]);

  useEffect(() => {
    if (portalPending || !portal?.clientRes.success) return;
    if (canUsePortalWorkspace(portal)) {
      router.replace("/dashboard");
    }
  }, [portalPending, portal, router]);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setSyncError(null);
    void (async () => {
      try {
        await apiPost("/api/billing/stripe/sync-checkout-session", {
          sessionId,
        });
        await queryClient.refetchQueries({ queryKey: portalSessionQueryKey });
        if (!cancelled) router.replace("/dashboard");
      } catch (e) {
        if (!cancelled) setSyncError(apiErrorMessage(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId, queryClient, router]);

  const startCheckout = async () => {
    if (!subQuery.data) return;
    setCheckoutErr(null);
    setStartingCheckout(true);
    try {
      const origin = window.location.origin;
      const checkout = await apiPost<unknown, {
        planId: string;
        billingCycle: string;
        successUrl: string;
        cancelUrl: string;
      }>("/api/billing/stripe/checkout-session", {
        planId: subQuery.data.planId,
        billingCycle: subQuery.data.billingCycle,
        successUrl: `${origin}/billing/activate?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${origin}/billing/activate`,
      });
      const url =
        typeof checkout === "object" &&
        checkout !== null &&
        "data" in checkout &&
        typeof (checkout as { data?: { url?: string } }).data?.url === "string"
          ? (checkout as { data: { url: string } }).data.url
          : typeof checkout === "object" &&
              checkout !== null &&
              "url" in checkout &&
              typeof (checkout as { url?: string }).url === "string"
            ? (checkout as { url: string }).url
            : undefined;
      if (url) {
        window.location.href = url;
        return;
      }
      setCheckoutErr("Stripe did not return a checkout URL. Check API keys.");
    } catch (e) {
      setCheckoutErr(apiErrorMessage(e));
    } finally {
      setStartingCheckout(false);
    }
  };

  if (!portalPending && portal?.clientRes.success && canUsePortalWorkspace(portal)) {
    return null;
  }

  if (portalPending || !portal) {
    return <PortalPageLoader label="Checking billing…" />;
  }

  if (!portal.clientRes.success) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Sign in to continue.</p>
      </div>
    );
  }

  if (sessionId && !syncError) {
    return <PortalPageLoader label="Confirming payment…" />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-foreground">Add billing details</h1>
        <p className="text-sm text-muted-foreground">
          Your workspace is on a paid plan. Add a card in Stripe Checkout to continue.
          You will not be charged until your trial ends; after that, billing runs automatically
          each month.
        </p>
        {!isOwner ? (
          <p className="text-sm text-amber-800 dark:text-amber-200">
            Only the company owner can complete checkout. Ask them to sign in and open this
            page, or use Billing in settings after they pay.
          </p>
        ) : null}
        {syncError ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {syncError}
          </p>
        ) : null}
        {checkoutErr ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {checkoutErr}
          </p>
        ) : null}
        {isOwner ? (
          <Button
            type="button"
            className="w-full rounded-xl"
            disabled={
              startingCheckout || subQuery.isLoading || !subQuery.data || Boolean(sessionId)
            }
            onClick={() => void startCheckout()}
          >
            {startingCheckout || subQuery.isLoading ? "Please wait…" : "Add card & continue"}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="w-full rounded-xl"
          onClick={() => router.push("/sign-in")}
        >
          Back to sign in
        </Button>
      </div>
    </div>
  );
}

export default function BillingActivatePage() {
  return (
    <Suspense fallback={<PortalPageLoader label="Loading…" />}>
      <BillingActivateInner />
    </Suspense>
  );
}
