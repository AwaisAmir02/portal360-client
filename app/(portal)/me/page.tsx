"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiErrorMessage, apiGet, apiPatch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

type ApiEnvelope<T> = { success?: boolean; message?: string; data?: T };

type PortalContact = {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  role?: string | null;
  entity?: {
    id: string;
    entityName: string;
    entityType?: string | null;
    status?: string | null;
  } | null;
};

const meQueryKey = ["crm-v2", "me"] as const;

export default function ClientPortalMyDetailsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = usePortalSession();
  const { isClientPortalUser } = derivePortalLabels(session);

  React.useEffect(() => {
    if (session && !isClientPortalUser) {
      router.replace("/settings?tab=profile");
    }
  }, [session, isClientPortalUser, router]);

  const { data, isPending, isError, error } = useQuery({
    queryKey: meQueryKey,
    queryFn: () => apiGet<ApiEnvelope<PortalContact> | PortalContact>("/api/crm-v2/me"),
    enabled: Boolean(session && isClientPortalUser),
  });

  const contact: PortalContact | undefined = React.useMemo(() => {
    if (!data) return undefined;
    if (typeof data === "object" && data !== null && "data" in data) {
      return (data as ApiEnvelope<PortalContact>).data;
    }
    return data as PortalContact;
  }, [data]);

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [dirty, setDirty] = React.useState(false);

  React.useEffect(() => {
    if (!contact) return;
    setFirstName(contact.firstName ?? "");
    setLastName(contact.lastName ?? "");
    setPhone(contact.phone ?? "");
    setDirty(false);
  }, [contact]);

  const mutation = useMutation({
    mutationFn: () =>
      apiPatch<ApiEnvelope<PortalContact>, Partial<PortalContact>>(
        "/api/crm-v2/me",
        {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: meQueryKey });
      setDirty(false);
    },
  });

  if (!isClientPortalUser) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">My details</h1>
        <p className="text-sm text-muted-foreground">
          Update the contact information your accountant has on file for you.
          Changes are recorded in the firm&apos;s audit trail.
        </p>
      </header>

      {contact?.entity ? (
        <Card>
          <CardHeader>
            <CardTitle>Linked entity</CardTitle>
            <CardDescription>
              Your portal access is tied to this entity. Contact your accountant
              to change it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border border-border/60 bg-muted/30 px-4 py-3 text-sm">
              <div className="font-medium text-foreground">
                {contact.entity.entityName}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {contact.entity.entityType ?? "—"}
                {contact.entity.status ? ` · ${contact.entity.status}` : ""}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Personal information</CardTitle>
          <CardDescription>
            Only your name and phone number can be edited from the portal.
            Updates to your email address must be made by the firm.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!dirty || mutation.isPending) return;
              mutation.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="firstName">First name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(event) => {
                    setFirstName(event.target.value);
                    setDirty(true);
                  }}
                  required
                  autoComplete="given-name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lastName">Last name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(event) => {
                    setLastName(event.target.value);
                    setDirty(true);
                  }}
                  autoComplete="family-name"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                value={contact?.email ?? ""}
                disabled
                readOnly
              />
              <p className="text-xs text-muted-foreground">
                Email is locked because it is also your portal sign-in.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setDirty(true);
                }}
                autoComplete="tel"
              />
            </div>
            {mutation.isError ? (
              <p className="text-sm text-destructive">
                {apiErrorMessage(mutation.error)}
              </p>
            ) : null}
            {mutation.isSuccess && !dirty ? (
              <p className="text-sm text-emerald-600 dark:text-emerald-400">
                Saved.
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button type="submit" disabled={!dirty || mutation.isPending}>
                {mutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : null}
      {isError ? (
        <p className="text-sm text-destructive">{apiErrorMessage(error)}</p>
      ) : null}
    </div>
  );
}
