import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CrmModalShell } from "./CrmModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ImageUpload } from "@/components/ui/image-upload";
import { CrmSearchableSelect } from "../CrmSearchableSelect";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { Loader2 } from "lucide-react";
import { SelectField } from "@/components/ui/select-field";
import { useCustomFields, customValuesToArray } from "@/hooks/crm/use-custom-fields";
import { CustomFieldInjector } from "@/components/crm/CustomFieldInjector";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export type AddContactModalProps = {
  open: boolean;
  onClose: () => void;
  entityGroupedSearchOptions: any[];
  defaultEntityId?: string;
  onSuccess: () => void;
};

export function AddContactModal({
  open,
  onClose,
  entityGroupedSearchOptions,
  defaultEntityId,
  onSuccess,
}: AddContactModalProps) {
  const queryClient = useQueryClient();
  const { createEntityContact } = useCrmMutations();
  const { data: sessionData } = usePortalSession();
  const { userId } = derivePortalLabels(sessionData);
  const sessionClientId = typeof sessionData?.clientRes?.data?.id === "string" ? sessionData.clientRes.data.id : undefined;

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [entityId, setEntityId] = React.useState(defaultEntityId || "");
  const [role, setRole] = React.useState("Client");
  const [title, setTitle] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState("");

  const [isActive, setIsActive] = React.useState(true);
  const [isPrimary, setIsPrimary] = React.useState(false);
  const [hasPortalAccess, setHasPortalAccess] = React.useState(false);
  const [portalPassword, setPortalPassword] = React.useState("");

  const [contactCustomValues, setContactCustomValues] = React.useState<Record<string, unknown>>({});
  const { fields: contactCustomFields } = useCustomFields("CONTACT");
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);

  React.useEffect(() => {
    if (open) {
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setEntityId(defaultEntityId || "");
      setRole("Client");
      setTitle("");
      setImageUrl("");
      setIsActive(true);
      setIsPrimary(false);
      setHasPortalAccess(false);
      setPortalPassword("");
      setContactCustomValues({});
    }
  }, [open, defaultEntityId]);

  const handleSave = async () => {
    if (!firstName.trim()) {
      setToast({ type: "error", text: "First Name is required." });
      setTimeout(() => setToast(null), 2000);
      return;
    }
    if (!lastName.trim()) {
      setToast({ type: "error", text: "Last Name is required." });
      setTimeout(() => setToast(null), 2000);
      return;
    }
    if (!email.trim()) {
      setToast({ type: "error", text: "Email Address is required." });
      setTimeout(() => setToast(null), 2000);
      return;
    }
    if (!entityId) {
      setToast({ type: "error", text: "Associated Organisation is required." });
      setTimeout(() => setToast(null), 2000);
      return;
    }

    if (hasPortalAccess && !portalPassword.trim()) {
      setToast({ type: "error", text: "Portal Password is required when access is enabled." });
      setTimeout(() => setToast(null), 2000);
      return;
    }

    try {
      await createEntityContact.mutateAsync({
        entityId,
        payload: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          role,
          title: title.trim() || undefined,
          imageUrl: imageUrl || undefined,
          contactStatus: isActive ? "Active" : "Inactive",
          isPrimaryContact: isPrimary,
          hasPortalAccess,
          portalPassword: hasPortalAccess ? portalPassword.trim() : undefined,
          customFieldValues: contactCustomFields.length
            ? customValuesToArray(contactCustomValues, contactCustomFields)
            : undefined,
        },
      });

      await queryClient.invalidateQueries({ queryKey: ["crm", "entities"] });
      await queryClient.invalidateQueries({ queryKey: ["crm", "entity", entityId] });
      await queryClient.invalidateQueries({ queryKey: ["crm", "directory-contacts"] });
      await queryClient.invalidateQueries({ queryKey: ["crm", "contacts"] });

      setToast({ type: "success", text: "Contact successfully created." });
      setTimeout(() => {
        setToast(null);
        onSuccess();
        onClose();
      }, 1000);
    } catch (e) {
      setToast({ type: "error", text: "Failed to create contact." });
      setTimeout(() => setToast(null), 2000);
    }
  };

  return (
    <>
      <CrmModalShell
        open={open}
        onClose={onClose}
        title="Add New Contact"
        subtitle="Fill in the required information to add a new contact."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-8 p-1">
          {/* Profile & Organisation Details */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-foreground border-b border-border/40 pb-2">
              Profile & Organisation Details
            </h3>
            <div className="grid gap-5 md:grid-cols-2 [&_input]:h-11 [&_input]:rounded-xl [&_select]:h-11 [&_select]:rounded-xl">
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  First Name *
                </label>
                <Input
                  className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="e.g. John"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Last Name *
                </label>
                <Input
                  className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="e.g. Doe"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Email Address *
                </label>
                <Input
                  className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="superadmin@portal360.app"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Phone Number
                </label>
                <Input
                  className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="+61 400 000 000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Associated Organisation *
                </label>
                <CrmSearchableSelect
                  options={entityGroupedSearchOptions}
                  value={entityId}
                  onValueChange={setEntityId}
                  placeholder="Select an organisation"
                  searchPlaceholder="Search entities…"
                  triggerClassName="h-11 rounded-xl dark:border-white/10 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  System Role *
                </label>
                <SelectField
                  className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="Client">Client</option>
                  <option value="Staff">Staff</option>
                  <option value="Admin">Admin</option>
                  <option value="Director">Director</option>
                  <option value="Accountant">Accountant</option>
                  <option value="Other">Other</option>
                </SelectField>
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Position / Title
                </label>
                <Input
                  className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="e.g. Financial Director"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Profile Pic URL
                </label>
                <ImageUpload
                  value={imageUrl}
                  onChange={setImageUrl}
                  className="mt-1"
                  clientId={sessionClientId}
                  ownerUserId={userId}
                />
              </div>
            </div>
          </div>

          {/* Security & Password Access */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-foreground border-b border-border/40 pb-2">
              Security & Password Access
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/25 p-4 dark:border-white/10">
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">Status Control</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Account Active - User can log into portal</p>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/25 p-4 dark:border-white/10">
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">Primary Contact</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Primary communication point</p>
                </div>
                <Switch checked={isPrimary} onCheckedChange={setIsPrimary} />
              </div>
              <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/25 p-4 dark:border-white/10 md:col-span-2">
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">Authentication</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Enable Portal Access - Independent portal login</p>
                  </div>
                  <Switch checked={hasPortalAccess} onCheckedChange={setHasPortalAccess} />
                </div>
                {hasPortalAccess && (
                  <div className="mt-2 pt-4 border-t border-border/40">
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Portal Password *
                    </label>
                    <Input
                      type="password"
                      className="max-w-md h-11 rounded-xl dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                      placeholder="Enter a secure password"
                      value={portalPassword}
                      onChange={(e) => setPortalPassword(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Worksheet Allocation */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-foreground border-b border-border/40 pb-2">
              Worksheet Allocation
            </h3>
            <div className="rounded-xl border border-border/60 bg-muted/25 p-4 dark:border-white/10 flex items-center justify-center">
              <p className="text-xs text-muted-foreground">
                Select an organisation to assign worksheets.
              </p>
            </div>
          </div>

          {contactCustomFields.length > 0 && (
            <div className="space-y-4">
              <CustomFieldInjector
                fields={contactCustomFields}
                values={contactCustomValues}
                onChange={(k, v) =>
                  setContactCustomValues((prev) => ({ ...prev, [k]: v }))
                }
              />
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border/60 pt-6 mt-4">
            <p className="text-xs text-muted-foreground hidden sm:block">Complete all required fields to proceed.</p>
            <div className="flex justify-end gap-3 w-full sm:w-auto">
              <Button variant="ghost" className="rounded-xl text-muted-foreground hover:text-foreground" onClick={onClose}>
                Cancel
              </Button>
              <Button
                className="h-11 gap-2 rounded-xl bg-indigo-600 px-8 font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
                onClick={handleSave}
                disabled={createEntityContact.isPending}
              >
                {createEntityContact.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Contact
              </Button>
            </div>
          </div>
        </div>
      </CrmModalShell>
      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${toast.type === "success" ? "crm-toast-success" : "crm-toast-error"
            }`}
        >
          {toast.text}
        </div>
      ) : null}
    </>
  );
}
