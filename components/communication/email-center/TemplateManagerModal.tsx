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
  useEmailTemplatesQuery,
  useCreateEmailTemplateMutation,
} from "@/hooks/email-center/use-email-center";
import { apiDelete } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Loader2, Plus, Trash2 } from "lucide-react";

interface Props {
  onClose: () => void;
}

export function TemplateManagerModal({ onClose }: Props) {
  const { data: templates = [], isLoading } = useEmailTemplatesQuery();
  const createTemplate = useCreateEmailTemplateMutation();
  const qc = useQueryClient();

  const [name, setName] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [bodyHtml, setBodyHtml] = React.useState("");
  const [isShared, setIsShared] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await apiDelete(`/api/email-center/templates/${id}`);
      await qc.invalidateQueries({ queryKey: ["email-center", "templates"] });
      addToast({ title: "Template deleted", color: "success" });
    } catch {
      addToast({ title: "Failed to delete template", color: "danger" });
    } finally {
      setDeletingId(null);
    }
  }

  function handleCreate() {
    if (!name.trim() || !subject.trim() || !bodyHtml.trim()) {
      addToast({ title: "Fill in all fields", color: "danger" });
      return;
    }
    createTemplate.mutate(
      { name: name.trim(), subject: subject.trim(), bodyHtml: bodyHtml.trim(), isShared },
      {
        onSuccess: () => {
          addToast({ title: "Template created", color: "success" });
          setName(""); setSubject(""); setBodyHtml(""); setShowForm(false);
        },
        onError: () => addToast({ title: "Failed to create template", color: "danger" }),
      },
    );
  }

  return (
    <Modal isOpen onClose={onClose} size="2xl" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader className="flex items-center gap-2">
          <FileText className="size-4 text-[#6366F1]" />
          Email Templates
        </ModalHeader>
        <ModalBody className="space-y-4 pb-2">
          {/* Template list */}
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 animate-spin text-[#6366F1]" />
            </div>
          ) : templates.length === 0 && !showForm ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <FileText className="size-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">No templates yet</p>
              <Button size="sm" onClick={() => setShowForm(true)}>
                <Plus className="mr-1.5 size-3.5" /> Create first template
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{t.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{t.subject}</p>
                    {t.isShared && (
                      <span className="mt-1 inline-block rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]">
                        Shared
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0 text-muted-foreground hover:text-red-500"
                    disabled={deletingId === t.id}
                    onClick={() => void handleDelete(t.id)}
                  >
                    {deletingId === t.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Create form */}
          {showForm && (
            <div className="rounded-2xl border border-[#6366F1]/20 bg-[#6366F1]/5 p-4 space-y-3">
              <p className="text-sm font-semibold text-foreground">New Template</p>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Template name</label>
                <input
                  className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#6366F1]/40"
                  placeholder="e.g. Welcome email"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Subject line</label>
                <input
                  className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#6366F1]/40"
                  placeholder="e.g. Welcome to Portal 360"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Body (HTML or plain text)</label>
                <textarea
                  className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#6366F1]/40"
                  placeholder="<p>Dear client,</p><p>...</p>"
                  rows={5}
                  value={bodyHtml}
                  onChange={(e) => setBodyHtml(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isShared}
                  onChange={(e) => setIsShared(e.target.checked)}
                  className="rounded"
                />
                Share with team
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button
                  size="sm"
                  className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                  disabled={createTemplate.isPending}
                  onClick={handleCreate}
                >
                  {createTemplate.isPending ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Plus className="mr-1.5 size-3.5" />}
                  Save template
                </Button>
              </div>
            </div>
          )}
        </ModalBody>
        <ModalFooter className="justify-between">
          {!showForm && templates.length > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowForm(true)}>
              <Plus className="mr-1.5 size-3.5" /> New template
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose} className="ml-auto">Close</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
