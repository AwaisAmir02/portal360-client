"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import { useCreateTeamMemberMutation, useRemoveTeamMemberMutation, useTeamInviteMutation } from "@/hooks/use-team-actions";
import { canReceiveTaskAssignment } from "@/lib/task-assignees";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { HardDrive, Loader2, Mail, Settings, Shield, Upload, UserPlus, Users } from "lucide-react";
import { CsvImportModal } from "@/components/import/CsvImportModal";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { isPlanLimitError } from "@/lib/limit-errors";
import { apiErrorMessage } from "@/lib/api-client";

type TeamTab = "people" | "invite" | "access";

function memberBadge(m: TeamMemberRow) {
  if (m.memberKind === "CLIENT_PORTAL") {
    return (
      <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-200">
        Client portal
      </span>
    );
  }
  if (m.role === "USER") {
    return (
      <span className="rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-200">
        Owner
      </span>
    );
  }
  return (
    <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-200">
      Staff
    </span>
  );
}

export function TeamManagementView({ canManage }: { canManage: boolean }) {
  const { data: members = [], isLoading, isError, refetch } = useTeamMembersQuery();
  const invite = useTeamInviteMutation();
  const createMember = useCreateTeamMemberMutation();
  const removeMember = useRemoveTeamMemberMutation();

  const [tab, setTab] = React.useState<TeamTab>("people");

  const [inviteEmail, setInviteEmail] = React.useState("");
  const [kind, setKind] = React.useState<"STAFF" | "CLIENT_PORTAL">("STAFF");

  const [directEmail, setDirectEmail] = React.useState("");
  const [directPassword, setDirectPassword] = React.useState("");
  const [directName, setDirectName] = React.useState("");
  const [directKind, setDirectKind] = React.useState<"STAFF" | "CLIENT_PORTAL">("STAFF");
  const [removeTarget, setRemoveTarget] = React.useState<TeamMemberRow | null>(null);
  const [showTeamImport, setShowTeamImport] = React.useState(false);
  const [planUpgradeOpen, setPlanUpgradeOpen] = React.useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = React.useState<string | null>(null);

  const openUpgrade = (err: unknown) => {
    setPlanUpgradeReason(apiErrorMessage(err));
    setPlanUpgradeOpen(true);
  };

  const onInvite = async () => {
    const e = inviteEmail.trim();
    if (!e) return;
    try {
      await invite.mutateAsync({ email: e, memberKind: kind });
      setInviteEmail("");
    } catch (err) {
      if (isPlanLimitError(err)) openUpgrade(err);
    }
  };

  const onCreate = async () => {
    const e = directEmail.trim();
    if (!e || directPassword.length < 8) return;
    try {
      await createMember.mutateAsync({
        email: e,
        password: directPassword,
        fullName: directName.trim() || undefined,
        memberKind: directKind,
      });
      setDirectEmail("");
      setDirectPassword("");
      setDirectName("");
    } catch (err) {
      if (isPlanLimitError(err)) openUpgrade(err);
    }
  };

  return (
    <>
    <div className="mx-auto max-w-[1040px] space-y-8 p-4 md:p-8">
      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
        title="Remove member?"
        description={
          removeTarget
            ? `Remove ${removeTarget.fullName || removeTarget.email} from this workspace? They will lose access.`
            : undefined
        }
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="danger"
        loading={removeMember.isPending}
        onConfirm={async () => {
          if (!removeTarget) return;
          const id = removeTarget.id;
          await removeMember.mutateAsync(id);
          setRemoveTarget(null);
        }}
      />

      <div className="rounded-[28px] border border-border/70 bg-gradient-to-br from-[#6366F1]/12 via-card to-emerald-500/5 p-6 shadow-sm dark:border-white/10 md:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Team & access</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight md:text-4xl">Your workspace people</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Invite <strong>staff</strong> for tasks and internal work, or <strong>client portal</strong> logins for clients.
              Worksheets and CRM are shared per tenant; use <strong>Communication</strong> folders to share files with specific
              clients.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/settings"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 bg-background px-4 text-sm font-medium transition hover:bg-muted/80 dark:border-white/10"
            >
              <Settings className="size-4 text-[#6366F1]" />
              Settings
            </Link>
            <Link
              href="/settings"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 bg-background px-4 text-sm font-medium transition hover:bg-muted/80 dark:border-white/10"
            >
              <HardDrive className="size-4 text-emerald-600" />
              Usage & plan
            </Link>
          </div>
        </div>

        {canManage ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {(
              [
                { id: "people" as const, label: "Directory", icon: Users },
                { id: "invite" as const, label: "Invite & create", icon: Mail },
                { id: "access" as const, label: "Roles & access", icon: Shield },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition",
                  tab === t.id
                    ? "border-[#6366F1] bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/25"
                    : "border-border/60 bg-background/80 text-muted-foreground hover:border-[#6366F1]/40 hover:text-foreground dark:border-white/10",
                )}
              >
                <t.icon className="size-4" />
                {t.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {!canManage ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          Only the workspace owner can invite users or manage access. Contact your administrator.
        </p>
      ) : null}

      {canManage && tab === "invite" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="size-4 text-[#6366F1]" /> Email invite
              </CardTitle>
              <p className="text-xs text-muted-foreground">Sends an email with a secure link (7-day expiry).</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="colleague@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                type="email"
              />
              <div className="flex gap-2">
                <select
                  className="h-10 flex-1 rounded-md border border-input bg-background px-2 text-sm dark:border-white/10"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as "STAFF" | "CLIENT_PORTAL")}
                >
                  <option value="STAFF">Staff (internal — can be assigned tasks)</option>
                  <option value="CLIENT_PORTAL">Client portal (external)</option>
                </select>
                <Button
                  className="bg-[#6366F1] text-white"
                  disabled={!inviteEmail.trim() || invite.isPending}
                  onClick={() => void onInvite()}
                >
                  {invite.isPending ? <Loader2 className="size-4 animate-spin" /> : "Send"}
                </Button>
              </div>
              {invite.isError ? (
                <p className="text-xs text-destructive">{(invite.error as Error).message}</p>
              ) : null}
              {invite.isSuccess ? <p className="text-xs text-emerald-600">Invite queued.</p> : null}
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="size-4 text-[#6366F1]" /> Create login now
              </CardTitle>
              <p className="text-xs text-muted-foreground">Creates an account immediately with the password you set.</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Email"
                value={directEmail}
                onChange={(e) => setDirectEmail(e.target.value)}
                type="email"
              />
              <Input
                placeholder="Temporary password (min 8 chars)"
                value={directPassword}
                onChange={(e) => setDirectPassword(e.target.value)}
                type="password"
              />
              <Input placeholder="Full name (optional)" value={directName} onChange={(e) => setDirectName(e.target.value)} />
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm dark:border-white/10"
                value={directKind}
                onChange={(e) => setDirectKind(e.target.value as "STAFF" | "CLIENT_PORTAL")}
              >
                <option value="STAFF">Staff (assignable on tasks)</option>
                <option value="CLIENT_PORTAL">Client portal</option>
              </select>
              <Button
                className="w-full bg-[#6366F1] text-white"
                disabled={directPassword.length < 8 || !directEmail.trim() || createMember.isPending}
                onClick={() => void onCreate()}
              >
                {createMember.isPending ? <Loader2 className="size-4 animate-spin" /> : "Create user"}
              </Button>
              {createMember.isError ? (
                <p className="text-xs text-destructive">{(createMember.error as Error).message}</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {canManage && tab === "access" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">Who can do what</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">Workspace owner</strong> — full billing, team, worksheets, tasks, CRM,
                and integrations.
              </p>
              <p>
                <strong className="text-foreground">Staff</strong> — internal teammates; appear in task assignment lists and
                can use workspace tools you allow.
              </p>
              <p>
                <strong className="text-foreground">Client portal</strong> — external client logins; good for sharing
                communication folders and limited CRM;{" "}
                <span className="font-medium text-foreground">not used as task assignees</span>.
              </p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">Fine-grained sharing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>
                Per-client file access is managed in{" "}
                <Link href="/communicationcenter" className="font-medium text-[#6366F1] underline">
                  Communication Center
                </Link>{" "}
                (folder members).
              </p>
              <p>
                Plan limits and storage:{" "}
                <Link href="/settings" className="font-medium text-[#6366F1] underline">
                  Settings → Usage & plan
                </Link>
                .
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!canManage || tab === "people" ? (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Team directory</CardTitle>
            <div className="flex gap-2">
              {canManage && (
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setShowTeamImport(true)}>
                  <Upload className="mr-1 size-3.5" />
                  Import CSV
                </Button>
              )}
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => void refetch()}>
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-14">
                <Loader2 className="size-8 animate-spin text-[#6366F1]" />
              </div>
            ) : isError ? (
              <p className="text-sm text-destructive">Could not load team.</p>
            ) : members.length === 0 ? (
              <p className="text-sm text-muted-foreground">No members yet.</p>
            ) : (
              <ul className="space-y-2">
                {members.map((m: TeamMemberRow) => (
                  <li
                    key={m.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-muted/5 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex size-12 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-[#6366F1] to-indigo-600 text-base font-semibold text-white">
                        {m.profileImage ? (
                          <img
                            src={m.profileImage}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          (m.fullName || m.email || "U").slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">{m.fullName || m.email}</p>
                          {memberBadge(m)}
                          {canReceiveTaskAssignment(m) ? (
                            <span className="text-[10px] font-medium text-muted-foreground">· Tasks OK</span>
                          ) : (
                            <span className="text-[10px] font-medium text-muted-foreground">· Not for task assign</span>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "text-xs font-medium",
                          m.isActive ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                        )}
                      >
                        {m.isActive ? "Active" : "Inactive"}
                      </span>
                      {canManage ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10"
                          disabled={removeMember.isPending}
                          onClick={() => setRemoveTarget(m)}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
    {showTeamImport && (
      <CsvImportModal
        open={showTeamImport}
        resourceType="team"
        onClose={() => setShowTeamImport(false)}
        onSuccess={() => { setShowTeamImport(false); void refetch(); }}
      />
    )}
    <PlanUpgradeModal
      open={planUpgradeOpen}
      onClose={() => setPlanUpgradeOpen(false)}
      reason={planUpgradeReason}
    />
    </>
  );
}
