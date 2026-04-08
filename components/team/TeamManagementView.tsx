"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import { useCreateTeamMemberMutation, useRemoveTeamMemberMutation, useTeamInviteMutation } from "@/hooks/use-team-actions";
import { Loader2, Mail, UserPlus } from "lucide-react";
import { ConfirmDialog } from "@/components/common/AppDialog";

export function TeamManagementView({ canManage }: { canManage: boolean }) {
  const { data: members = [], isLoading, isError, refetch } = useTeamMembersQuery();
  const invite = useTeamInviteMutation();
  const createMember = useCreateTeamMemberMutation();
  const removeMember = useRemoveTeamMemberMutation();

  const [inviteEmail, setInviteEmail] = React.useState("");
  const [kind, setKind] = React.useState<"STAFF" | "CLIENT_PORTAL">("STAFF");

  const [directEmail, setDirectEmail] = React.useState("");
  const [directPassword, setDirectPassword] = React.useState("");
  const [directName, setDirectName] = React.useState("");
  const [directKind, setDirectKind] = React.useState<"STAFF" | "CLIENT_PORTAL">("CLIENT_PORTAL");
  const [removeTarget, setRemoveTarget] = React.useState<TeamMemberRow | null>(null);

  const onInvite = async () => {
    const e = inviteEmail.trim();
    if (!e) return;
    await invite.mutateAsync({ email: e, memberKind: kind });
    setInviteEmail("");
  };

  const onCreate = async () => {
    const e = directEmail.trim();
    if (!e || directPassword.length < 8) return;
    await createMember.mutateAsync({
      email: e,
      password: directPassword,
      fullName: directName.trim() || undefined,
      memberKind: directKind,
    });
    setDirectEmail("");
    setDirectPassword("");
    setDirectName("");
  };

  return (
    <div className="mx-auto max-w-[960px] space-y-8 p-4 md:p-8">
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
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Team</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Users & client access</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Invite staff by email, or create a <strong>client portal</strong> login with password. APIs:{" "}
          <code className="rounded bg-muted px-1 text-xs">POST /api/team/invite</code>,{" "}
          <code className="rounded bg-muted px-1 text-xs">POST /api/team/members</code>,{" "}
          <code className="rounded bg-muted px-1 text-xs">GET /api/team/members</code>.
        </p>
      </div>

      {!canManage ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          Only the workspace owner can invite users or create portal accounts. Contact your administrator.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="size-4 text-[#6366F1]" /> Email invite
              </CardTitle>
              <p className="text-xs text-muted-foreground">Sends an email with an invite token (7-day expiry).</p>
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
                  className="h-10 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as "STAFF" | "CLIENT_PORTAL")}
                >
                  <option value="STAFF">Staff (internal)</option>
                  <option value="CLIENT_PORTAL">Client portal</option>
                </select>
                <Button
                  className="bg-[#6366F1] text-white"
                  disabled={!inviteEmail.trim() || invite.isPending}
                  onClick={() => void onInvite()}
                >
                  {invite.isPending ? <Loader2 className="size-4 animate-spin" /> : "Send invite"}
                </Button>
              </div>
              {invite.isError ? (
                <p className="text-xs text-destructive">{(invite.error as Error).message}</p>
              ) : null}
              {invite.isSuccess ? <p className="text-xs text-emerald-600">Invite queued.</p> : null}
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserPlus className="size-4 text-[#6366F1]" /> Create login (direct)
              </CardTitle>
              <p className="text-xs text-muted-foreground">Creates a user immediately (e.g. client portal access).</p>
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
                className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                value={directKind}
                onChange={(e) => setDirectKind(e.target.value as "STAFF" | "CLIENT_PORTAL")}
              >
                <option value="CLIENT_PORTAL">Client portal user</option>
                <option value="STAFF">Staff</option>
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
      )}

      <Card className="border-border/60">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Team directory</CardTitle>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-8 animate-spin text-[#6366F1]" />
            </div>
          ) : isError ? (
            <p className="text-sm text-destructive">Could not load team (owner/staff only).</p>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted-foreground">No members returned.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {members.map((m: TeamMemberRow) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-[#6366F1] to-indigo-600 text-sm font-semibold text-white">
                      {m.profileImage ? (
                        <img
                          src={m.profileImage}
                          alt={`${m.fullName || m.email} profile`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        (m.fullName || m.email || "U").slice(0, 1).toUpperCase()
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{m.fullName || m.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.email} · {m.role} {m.memberKind ? `· ${m.memberKind}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{m.isActive ? "Active" : "Inactive"}</span>
                    {canManage ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        className="border-border/60 bg-background px-2 text-xs text-destructive hover:bg-red-500/5"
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
    </div>
  );
}
