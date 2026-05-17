"use client";

import * as React from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  addToast,
} from "@heroui/react";
import { Button } from "@/components/ui/button";
import {
  useSharedMailboxesQuery,
  useSharedMailboxDetailQuery,
  useAddSharedMailboxMemberMutation,
  useRemoveSharedMailboxMemberMutation,
  useArchiveSharedMailboxMutation,
  type SharedMailboxRow,
} from "@/hooks/email-center/use-email-center";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { Users, Briefcase, Mail, Trash2, UserPlus } from "lucide-react";

interface SharedMailboxManagerModalProps {
  onClose: () => void;
}

const ROLE_OPTIONS = ["OWNER", "MANAGER", "MEMBER"] as const;

export function SharedMailboxManagerModal({
  onClose,
}: SharedMailboxManagerModalProps) {
  const { data: mailboxes = [] } = useSharedMailboxesQuery();
  const { data: members = [] } = useTeamMembersQuery();
  const [selectedMailboxId, setSelectedMailboxId] = React.useState<string | null>(
    mailboxes[0]?.id ?? null,
  );
  const [selectedUserId, setSelectedUserId] = React.useState("");
  const [selectedRole, setSelectedRole] =
    React.useState<(typeof ROLE_OPTIONS)[number]>("MEMBER");

  React.useEffect(() => {
    if (!selectedMailboxId && mailboxes[0]?.id) {
      setSelectedMailboxId(mailboxes[0].id);
    }
  }, [mailboxes, selectedMailboxId]);

  const { data: mailboxDetail } = useSharedMailboxDetailQuery(selectedMailboxId);
  const addMember = useAddSharedMailboxMemberMutation();
  const removeMember = useRemoveSharedMailboxMemberMutation();
  const archiveMailbox = useArchiveSharedMailboxMutation();

  const availableMembers = members.filter(
    (member) =>
      !mailboxDetail?.members.some((entry) => entry.user.id === member.id),
  );

  function handleAddMember() {
    if (!selectedMailboxId || !selectedUserId) {
      addToast({ title: "Select a team member", color: "danger" });
      return;
    }
    addMember.mutate(
      { mailboxId: selectedMailboxId, userId: selectedUserId, role: selectedRole },
      {
        onSuccess: () => {
          addToast({ title: "Member added", color: "success" });
          setSelectedUserId("");
          setSelectedRole("MEMBER");
        },
        onError: () => addToast({ title: "Failed to add member", color: "danger" }),
      },
    );
  }

  function handleArchive(mailbox: SharedMailboxRow) {
    archiveMailbox.mutate(mailbox.id, {
      onSuccess: () => {
        addToast({ title: "Shared mailbox archived", color: "success" });
        if (selectedMailboxId === mailbox.id) {
          setSelectedMailboxId(null);
        }
      },
      onError: () =>
        addToast({ title: "Failed to archive mailbox", color: "danger" }),
    });
  }

  return (
    <Modal isOpen size="5xl" onClose={onClose} scrollBehavior="inside">
      <ModalContent>
        {(close) => (
          <>
            <ModalHeader className="border-b border-border/70">
              Shared mailboxes
            </ModalHeader>
            <ModalBody className="p-0">
              <div className="grid min-h-[560px] grid-cols-[280px_minmax(0,1fr)]">
                <aside className="border-r border-border/70 p-3">
                  <div className="space-y-2">
                    {mailboxes.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-border/60 p-4 text-sm text-muted-foreground">
                        No shared mailboxes yet.
                      </p>
                    ) : (
                      mailboxes.map((mailbox) => {
                        const isClient = mailbox.mailboxType === "CLIENT";
                        const active = mailbox.id === selectedMailboxId;
                        return (
                          <button
                            key={mailbox.id}
                            type="button"
                            onClick={() => setSelectedMailboxId(mailbox.id)}
                            className={`w-full rounded-2xl border px-3 py-3 text-left transition ${
                              active
                                ? "border-[#6366F1] bg-[#6366F1]/8"
                                : "border-border/60 hover:border-[#6366F1]/40 hover:bg-muted/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {isClient ? (
                                  <Briefcase className="size-4 text-emerald-500" />
                                ) : (
                                  <Users className="size-4 text-sky-500" />
                                )}
                                <span className="text-sm font-semibold">
                                  {mailbox.name}
                                </span>
                              </div>
                              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                {isClient ? "Client" : "Internal"}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                              <Mail className="size-3.5" />
                              {mailbox.emailAddress}
                            </div>
                            <div className="mt-2 text-xs text-muted-foreground">
                              {mailbox._count.members} member(s) ·{" "}
                              {mailbox._count.accounts} account(s)
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </aside>

                <section className="p-5">
                  {!mailboxDetail ? (
                    <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border/60 text-sm text-muted-foreground">
                      Select a shared mailbox to manage it.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-xl font-semibold">
                            {mailboxDetail.name}
                          </h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {mailboxDetail.emailAddress}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          className="gap-2 text-red-600 hover:text-red-700"
                          onClick={() => handleArchive(mailboxDetail)}
                          disabled={archiveMailbox.isPending}
                        >
                          <Trash2 className="size-4" />
                          Archive mailbox
                        </Button>
                      </div>

                      <div className="grid gap-3 md:grid-cols-4">
                        <MailboxMetric
                          label="Type"
                          value={
                            mailboxDetail.mailboxType === "CLIENT"
                              ? "Client"
                              : "Internal"
                          }
                        />
                        <MailboxMetric
                          label="Members"
                          value={String(mailboxDetail._count.members)}
                        />
                        <MailboxMetric
                          label="Accounts"
                          value={String(mailboxDetail.accounts.length)}
                        />
                        <MailboxMetric
                          label="Auto task"
                          value={mailboxDetail.autoCreateTasks ? "On" : "Off"}
                        />
                      </div>

                      <div className="rounded-2xl border border-border/60 p-4">
                        <div className="mb-4 flex items-center gap-2">
                          <UserPlus className="size-4 text-[#6366F1]" />
                          <h4 className="font-semibold">Add member</h4>
                        </div>
                        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_160px_auto]">
                          <select
                            value={selectedUserId}
                            onChange={(event) => setSelectedUserId(event.target.value)}
                            className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                          >
                            <option value="">Select team member</option>
                            {availableMembers.map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.fullName || member.email}
                              </option>
                            ))}
                          </select>
                          <select
                            value={selectedRole}
                            onChange={(event) =>
                              setSelectedRole(
                                event.target.value as (typeof ROLE_OPTIONS)[number],
                              )
                            }
                            className="h-10 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                          >
                            {ROLE_OPTIONS.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                          <Button
                            className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                            onClick={handleAddMember}
                            disabled={addMember.isPending || availableMembers.length === 0}
                          >
                            Add
                          </Button>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-border/60 p-4">
                        <h4 className="mb-4 font-semibold">Current members</h4>
                        <div className="space-y-3">
                          {mailboxDetail.members.map((entry) => (
                            <div
                              key={entry.user.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/50 px-3 py-3"
                            >
                              <div>
                                <p className="text-sm font-medium">
                                  {entry.user.firstName || entry.user.lastName
                                    ? `${entry.user.firstName ?? ""} ${entry.user.lastName ?? ""}`.trim()
                                    : entry.user.email}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {entry.user.email}
                                </p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                                  {entry.role}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                  onClick={() =>
                                    removeMember.mutate(
                                      {
                                        mailboxId: mailboxDetail.id,
                                        userId: entry.user.id,
                                      },
                                      {
                                        onSuccess: () =>
                                          addToast({
                                            title: "Member removed",
                                            color: "success",
                                          }),
                                        onError: () =>
                                          addToast({
                                            title: "Failed to remove member",
                                            color: "danger",
                                          }),
                                      },
                                    )
                                  }
                                >
                                  Remove
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={close}>
                Close
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

function MailboxMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 px-4 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-lg font-semibold">{value}</p>
    </div>
  );
}
