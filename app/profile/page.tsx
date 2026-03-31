"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiDelete, apiPatch, apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useMemo, useState } from "react";

type ProfileRow = {
  id: string;
  email: string;
  role: string;
  fullName?: string | null;
  profileImage?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  companySize?: string | null;
  designation?: string | null;
  country?: string | null;
  timezone?: string | null;
  profileCompleted?: boolean;
};

export default function ProfilePage() {
  return (
    <OnboardingGate>
      <ProfilePageContent />
    </OnboardingGate>
  );
}

function ProfilePageContent() {
  const router = useRouter();
  const { data: session } = usePortalSession();
  const { displayName, companyName, role } = useMemo(() => derivePortalLabels(session), [session]);

  const profileQuery = useQuery({
    queryKey: ["users", "me", "profile"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ProfileRow>>("/api/users/me");
      return unwrapApiData(raw);
    },
  });

  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  const updateMut = useMutation({
    mutationFn: async (payload: Partial<Omit<ProfileRow, "id" | "email" | "role">>) => {
      const raw = await apiPatch<ApiSuccessEnvelope<ProfileRow>, typeof payload>("/api/users/profile", payload);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void profileQuery.refetch();
      setSaveMsg("Profile updated.");
      window.setTimeout(() => setSaveMsg(null), 2500);
    },
    onError: () => {
      setSaveMsg("Could not update profile.");
      window.setTimeout(() => setSaveMsg(null), 2500);
    },
  });

  const deleteMut = useMutation({
    mutationFn: async () => {
      if (!profileQuery.data?.id) throw new Error("Missing profile id");
      const raw = await apiDelete<ApiSuccessEnvelope<unknown>>(`/api/users/${profileQuery.data.id}`);
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("portal360-access-token");
      }
      router.push("/sign-in");
    },
  });

  const [form, setForm] = useState({
    fullName: "",
    profileImage: "",
    phone: "",
    dateOfBirth: "",
    companySize: "",
    designation: "",
    country: "",
    timezone: "",
  });

  React.useEffect(() => {
    if (!profileQuery.data) return;
    setForm({
      fullName: profileQuery.data.fullName ?? "",
      profileImage: profileQuery.data.profileImage ?? "",
      phone: profileQuery.data.phone ?? "",
      dateOfBirth: profileQuery.data.dateOfBirth ? String(new Date(profileQuery.data.dateOfBirth).toISOString().slice(0, 10)) : "",
      companySize: profileQuery.data.companySize ?? "",
      designation: profileQuery.data.designation ?? "",
      country: profileQuery.data.country ?? "",
      timezone: profileQuery.data.timezone ?? "",
    });
  }, [profileQuery.data]);

  const onSave = () => {
    if (!profileQuery.data) return;
    setSaveMsg(null);
    updateMut.mutate({
      fullName: form.fullName.trim() || undefined,
      profileImage: form.profileImage.trim() || undefined,
      phone: form.phone.trim() || undefined,
      dateOfBirth: form.dateOfBirth ? `${form.dateOfBirth}T00:00:00.000Z` : undefined,
      companySize: form.companySize.trim() || undefined,
      designation: form.designation.trim() || undefined,
      country: form.country.trim() || undefined,
      timezone: form.timezone.trim() || undefined,
    });
  };

  if (profileQuery.isLoading || !session) {
    return (
      <PortalPageLoader label="Loading profile…" />
    );
  }

  return (
    <PortalAppShell displayName={displayName} companyName={companyName}>
      <ConfirmDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        title="Deactivate this account?"
        description="You will be signed out and this workspace user will be deactivated."
        confirmLabel="Deactivate"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteMut.isPending}
        onConfirm={async () => {
          await deleteMut.mutateAsync();
        }}
      />
      <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-8">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Profile</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Personal details</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Update your onboarding profile. Your changes help automate workspace setup.
          </p>
        </div>

        <Card className="border-border/60">
          <CardHeader className="space-y-1">
            <CardTitle className="text-base">Your account</CardTitle>
            <p className="text-sm text-muted-foreground">{profileQuery.data?.email}</p>
            {saveMsg ? <p className="text-sm text-emerald-700">{saveMsg}</p> : null}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-medium">Full name</span>
                <Input value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} placeholder="Jane Doe" />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Phone</span>
                <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+1 415 ..." />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-medium">Profile image URL</span>
                <Input value={form.profileImage} onChange={(e) => setForm((f) => ({ ...f, profileImage: e.target.value }))} placeholder="https://..." />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Date of birth</span>
                <Input type="date" value={form.dateOfBirth} onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))} />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-medium">Company size</span>
                <Input value={form.companySize} onChange={(e) => setForm((f) => ({ ...f, companySize: e.target.value }))} placeholder="1-50" />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Designation</span>
                <Input value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))} placeholder="Accountant / CFO ..." />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-medium">Country</span>
                <Input value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} placeholder="United States" />
              </label>
              <label className="space-y-1">
                <span className="text-sm font-medium">Timezone</span>
                <Input value={form.timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} placeholder="America/New_York" />
              </label>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={updateMut.isPending}
                onClick={onSave}
              >
                {updateMut.isPending ? "Saving…" : "Save profile"}
              </Button>

              {role === "ADMIN" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                  disabled={deleteMut.isPending}
                  onClick={() => setDeactivateOpen(true)}
                >
                  Deactivate account
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Account deletion is admin-only.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </PortalAppShell>
  );
}

