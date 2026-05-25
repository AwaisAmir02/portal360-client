"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { Button } from "@/components/ui/button";
import { ForcePasswordChangeModal } from "@/components/auth/ForcePasswordChangeModal";
import { performPortalLogout } from "@/lib/portal-logout";
import {
  canUsePortalWorkspace,
  hasActivePlan,
  useHasPortalSessionToken,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { passwordRotationFromSession } from "@/lib/password-rotation";

const clientSnapshot = () => true;
const serverSnapshot = () => false;
const emptySubscribe = () => () => {};

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot,
  );


  const hasToken = useHasPortalSessionToken();
  const { data, isPending, isError, refetch, isFetching } = usePortalSession();
  const billingRefetchDoneRef = useRef(false);

  useEffect(() => {
    if (mounted && !hasToken) {
      router.replace("/sign-in");
    }
  }, [mounted, hasToken, router]);

  useEffect(() => {
    if (isPending || !data) return;
    if (!data.clientRes.success) return;
    if (!hasActivePlan(data)) {
      router.replace("/get-started");
      return;
    }
    if (!canUsePortalWorkspace(data)) {
      if (!billingRefetchDoneRef.current) {
        billingRefetchDoneRef.current = true;
        void refetch().then((result) => {
          const next = result.data;
          if (next && canUsePortalWorkspace(next)) return;
          router.replace("/billing/activate");
        });
        return;
      }
      router.replace("/billing/activate");
    }
  }, [isPending, data, router, refetch]);

  useEffect(() => {

    if (isError) {
      router.replace("/sign-in");
    }
  }, [isError, router]);

  if (!mounted) {
    return null;
  }

  if (!hasToken) {
    return null;
  }

  if (isPending) {
    return <PortalPageLoader label="Verifying your workspace…" />;
  }

  if (isError) {
    return null;
  }

  if (data && !data.clientRes.success) {
    const user = (data.userRes?.data ?? {}) as Record<string, unknown>;
    const role =
      typeof user.role === "string" ? user.role.trim().toUpperCase() : "";
    const userClientId = user.clientId;
    const hasTenantLink =
      typeof userClientId === "string" && userClientId.length > 0;
    const apiMsg =
      typeof data.clientRes.message === "string" ? data.clientRes.message : "";

    const isPlatformAdmin = role === "ADMIN";
    const needsWorkspace =
      (role === "USER" || role === "CLIENT") && !hasTenantLink;

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/90 p-6 shadow-lg dark:border-white/10">
          <p className="text-sm font-semibold text-foreground">
            Couldn&apos;t load workspace
          </p>
          {isPlatformAdmin ? (
            <p className="mt-2 text-sm text-muted-foreground">
              This app is for tenant workspaces (a linked company). Platform
              admin accounts have no company on this portal—use the{" "}
              <span className="font-medium text-foreground">Admin</span> app,
              or sign in with a workspace user (for example the demo tenant
              owner from seed).
            </p>
          ) : needsWorkspace ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Your account isn&apos;t linked to a company yet. Create a workspace
              or finish signup to continue.
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Your account is signed in, but company details didn&apos;t load.
              Check the message below—if it mentions Prisma or migrations, your
              database schema must match the code (run migrate deploy on the API
              database).
            </p>
          )}
          {apiMsg ? (
            <p className="mt-3 rounded-lg border border-border/50 bg-muted/40 px-3 py-2 font-mono text-xs text-muted-foreground">
              {apiMsg}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {needsWorkspace ? (
              <Button
                type="button"
                className="rounded-xl"
                onClick={() => router.push("/get-started")}
              >
                Get started
              </Button>
            ) : null}
            <Button
              type="button"
              variant={needsWorkspace ? "outline" : "default"}
              className="rounded-xl"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {isFetching ? "Retrying…" : "Try again"}
            </Button>
            {isPlatformAdmin || needsWorkspace ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => {
                  void performPortalLogout({ queryClient, redirectTo: "/get-started" });
                }}
              >
                Sign out
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return <PortalPageLoader label="Verifying your workspace…" />;
  }

  if (data.clientRes.success && !hasActivePlan(data)) {
    return <PortalPageLoader label="Opening setup…" />;
  }

  if (data.clientRes.success && !canUsePortalWorkspace(data)) {
    return <PortalPageLoader label="Checking billing…" />;
  }

  if (!data.clientRes.success || !canUsePortalWorkspace(data)) {
    return null;
  }

  const rotation = passwordRotationFromSession(data);
  if (rotation.mustChangePassword) {
    return (
      <>
        {children}
        <ForcePasswordChangeModal email={rotation.email} />
      </>
    );
  }

  return <>{children}</>;
}
