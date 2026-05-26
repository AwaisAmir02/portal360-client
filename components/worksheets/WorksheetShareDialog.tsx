"use client";

import * as React from "react";
import { Loader2, Share2, Trash2, UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { apiErrorMessage } from "@/lib/api-client";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import {
  useShareWorksheetMutation,
  useUnshareWorksheetMutation,
  useWorksheetAssignmentsQuery,
} from "@/hooks/use-worksheet-share";

type WorksheetShareDialogProps = {
  open: boolean;
  onClose: () => void;
  worksheet: { id: string; name: string } | null;
};

function displayName(member: TeamMemberRow): string {
  return (
    member.fullName?.trim() ||
    [member.firstName, member.lastName]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(" ")
      .trim() ||
    member.email
  );
}

export function WorksheetShareDialog({
  open,
  onClose,
  worksheet,
}: WorksheetShareDialogProps) {
  const worksheetId = worksheet?.id ?? "";
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    if (!open) setSearch("");
  }, [open]);

  const teamQuery = useTeamMembersQuery({ enabled: open });
  const assignmentsQuery = useWorksheetAssignmentsQuery(
    open ? worksheetId : undefined,
  );
  const assignments = assignmentsQuery.data;
  const shareMut = useShareWorksheetMutation(worksheetId);
  const unshareMut = useUnshareWorksheetMutation(worksheetId);

  // Only CLIENT_PORTAL members can be granted a worksheet share — the backend
  // rejects anything else with 400 / "Worksheet shares are only meaningful
  // for client-portal users".
  const portalMembers = React.useMemo(() => {
    const rows = teamQuery.data ?? [];
    return rows.filter(
      (m) => (m.memberKind ?? "").toUpperCase() === "CLIENT_PORTAL",
    );
  }, [teamQuery.data]);

  const sharedUserIds = React.useMemo(() => {
    const rows = assignments ?? [];
    return new Set(rows.map((r) => r.granteeUserId));
  }, [assignments]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return portalMembers;
    return portalMembers.filter((m) => {
      const name = displayName(m).toLowerCase();
      return name.includes(q) || (m.email ?? "").toLowerCase().includes(q);
    });
  }, [portalMembers, search]);

  const lastErr = shareMut.isError
    ? apiErrorMessage(shareMut.error)
    : unshareMut.isError
      ? apiErrorMessage(unshareMut.error)
      : null;

  if (!worksheet) return null;

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Share worksheet"
      subtitle={`Grant a client-portal user access to "${worksheet.name}". They will see this worksheet (and only its tasks) when they sign in.`}
      maxWidth="max-w-xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            onClick={onClose}
          >
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Input
            placeholder="Search by name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoFocus
          />
        </div>

        {teamQuery.isPending || assignmentsQuery.isPending ? (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Loading client-portal users…
          </div>
        ) : portalMembers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
            No client-portal users in this workspace yet. Invite one from
            <span className="mx-1 font-medium text-foreground">
              Team → Invite member
            </span>
            and pick the <span className="font-medium">Client portal</span> kind.
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
            No matches for &quot;{search}&quot;.
          </div>
        ) : (
          <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card">
            {filtered.map((member) => {
              const shared = sharedUserIds.has(member.id);
              const busy =
                (shareMut.isPending && shareMut.variables === member.id) ||
                (unshareMut.isPending && unshareMut.variables === member.id);
              return (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {displayName(member)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.email}
                    </p>
                  </div>
                  {shared ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="rounded-lg text-destructive hover:text-destructive"
                      disabled={busy}
                      onClick={() => unshareMut.mutate(member.id)}
                    >
                      {busy ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="mr-1.5 size-3.5" />
                      )}
                      Revoke
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]"
                      disabled={busy}
                      onClick={() => shareMut.mutate(member.id)}
                    >
                      {busy ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="mr-1.5 size-3.5" />
                      )}
                      Share
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {lastErr ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {lastErr}
          </p>
        ) : null}

        <p className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          <Share2 className="mt-0.5 size-3.5 shrink-0 text-foreground/60" />
          <span>
            Only client-portal users can be added here. Internal staff already
            see every worksheet by default.
          </span>
        </p>
      </div>
    </CrmModalShell>
  );
}
