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
  useEmailAccountsQuery,
  useEmailSignaturesQuery,
  useCreateEmailSignatureMutation,
} from "@/hooks/email-center/use-email-center";
import { apiDelete } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { PenLine, Trash2 } from "lucide-react";

interface SignatureManagerModalProps {
  onClose: () => void;
}

export function SignatureManagerModal({ onClose }: SignatureManagerModalProps) {
  const { data: accounts = [] } = useEmailAccountsQuery();
  const { data: signatures = [] } = useEmailSignaturesQuery();
  const createSignature = useCreateEmailSignatureMutation();
  const qc = useQueryClient();

  const [accountId, setAccountId] = React.useState(accounts[0]?.id ?? "");
  const [name, setName] = React.useState("");
  const [bodyHtml, setBodyHtml] = React.useState("");
  const [isDefault, setIsDefault] = React.useState(false);

  React.useEffect(() => {
    if (!accountId && accounts[0]?.id) {
      setAccountId(accounts[0].id);
    }
  }, [accountId, accounts]);

  async function handleDelete(signatureId: string) {
    try {
      await apiDelete(`/api/email-center/signatures/${signatureId}`);
      await qc.invalidateQueries({ queryKey: ["email-center", "signatures"] });
      addToast({ title: "Signature deleted", color: "success" });
    } catch {
      addToast({ title: "Failed to delete signature", color: "danger" });
    }
  }

  function handleCreate() {
    if (!accountId || !name.trim() || !bodyHtml.trim()) {
      addToast({ title: "Complete all signature fields", color: "danger" });
      return;
    }
    createSignature.mutate(
      {
        accountId,
        name: name.trim(),
        bodyHtml: bodyHtml.trim(),
        isDefault,
      },
      {
        onSuccess: () => {
          addToast({ title: "Signature created", color: "success" });
          setName("");
          setBodyHtml("");
          setIsDefault(false);
        },
        onError: () => addToast({ title: "Failed to create signature", color: "danger" }),
      },
    );
  }

  return (
    <Modal isOpen size="4xl" onClose={onClose} scrollBehavior="inside">
      <ModalContent>
        {(close) => (
          <>
            <ModalHeader className="border-b border-border/70">
              Signatures
            </ModalHeader>
            <ModalBody className="grid gap-5 p-5 md:grid-cols-[380px_minmax(0,1fr)]">
              <div className="space-y-4 rounded-3xl border border-border/60 p-4">
                <div className="flex items-center gap-2">
                  <PenLine className="size-4 text-[#6366F1]" />
                  <h3 className="font-semibold">Create signature</h3>
                </div>
                <label className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Mailbox
                  </span>
                  <select
                    value={accountId}
                    onChange={(event) => setAccountId(event.target.value)}
                    className="h-11 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                  >
                    <option value="">Select mailbox</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.displayName ?? account.emailAddress}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Signature name
                  </span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="h-11 w-full rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                    placeholder="Standard reply"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    HTML / text body
                  </span>
                  <textarea
                    value={bodyHtml}
                    onChange={(event) => setBodyHtml(event.target.value)}
                    rows={8}
                    className="w-full rounded-xl border border-border/60 bg-background px-3 py-3 text-sm outline-none"
                    placeholder={"Regards,<br/>Portal 360 Team"}
                  />
                </label>
                <label className="flex items-center gap-3 rounded-2xl border border-border/60 px-4 py-3 text-sm">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(event) => setIsDefault(event.target.checked)}
                  />
                  Make default signature
                </label>
              </div>

              <div className="space-y-3">
                {signatures.length === 0 ? (
                  <div className="flex min-h-[220px] items-center justify-center rounded-3xl border border-dashed border-border/60 text-sm text-muted-foreground">
                    No signatures yet.
                  </div>
                ) : (
                  signatures.map((signature) => (
                    <div
                      key={signature.id}
                      className="rounded-3xl border border-border/60 bg-background p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{signature.name}</p>
                            {signature.isDefault ? (
                              <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]">
                                Default
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Account ID: {signature.accountId}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => void handleDelete(signature.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <div
                        className="mt-4 rounded-2xl border border-border/50 bg-muted/20 p-3 text-sm"
                        dangerouslySetInnerHTML={{ __html: signature.bodyHtml }}
                      />
                    </div>
                  ))
                )}
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={close}>
                Close
              </Button>
              <Button
                className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                onClick={handleCreate}
                disabled={createSignature.isPending}
              >
                {createSignature.isPending ? "Saving…" : "Create signature"}
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
