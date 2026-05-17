"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  Inbox,
  Send,
  FileText,
  Trash2,
  Star,
  Archive,
  Tag,
  Users,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  Mail,
  Clock,
  CheckSquare,
  Briefcase,
  Palmtree,
  X,
} from "lucide-react";
import { useSetOutOfOfficeMutation, type EmailAccountRow as _EmailAccountRow } from "@/hooks/email-center/use-email-center";
import { addToast } from "@heroui/react";
import type {
  EmailAccountRow,
  EmailFolder,
  EmailTag,
  SharedMailboxRow,
} from "@/hooks/email-center/use-email-center";
import type { EmailView } from "./EmailCenterView";

const MAIN_FOLDERS: { folder: EmailFolder; label: string; icon: React.ElementType }[] = [
  { folder: "INBOX", label: "Inbox", icon: Inbox },
  { folder: "SENT", label: "Sent", icon: Send },
  { folder: "DRAFT", label: "Drafts", icon: FileText },
];

const MORE_FOLDERS: { folder: EmailFolder; label: string; icon: React.ElementType }[] = [
  { folder: "ARCHIVE", label: "Archive", icon: Archive },
  { folder: "TRASH", label: "Trash", icon: Trash2 },
];

interface EmailSidebarProps {
  view: EmailView;
  onViewChange: (v: EmailView) => void;
  accounts: EmailAccountRow[];
  tags: EmailTag[];
  sharedMailboxes: SharedMailboxRow[];
  unreadCounts: Record<string, number>;
  onAddAccount: () => void;
  searchQuery: string;
  onSearch: (q: string) => void;
}

function SidebarItem({
  active,
  icon: Icon,
  label,
  badge,
  onClick,
  color,
  badgeColor,
}: {
  active: boolean;
  icon: React.ElementType;
  label: string;
  badge?: number | null;
  onClick: () => void;
  color?: string;
  badgeColor?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all",
        active
          ? "bg-[#6366F1]/12 font-semibold text-[#6366F1]"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      <Icon
        className="size-4 shrink-0"
        style={color && !active ? { color } : undefined}
      />
      <span className="flex-1 truncate text-left">{label}</span>
      {badge ? (
        <span
          className="inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold"
          style={
            active
              ? { backgroundColor: "#6366F1", color: "#fff" }
              : badgeColor
                ? { backgroundColor: badgeColor, color: "#fff" }
                : undefined
          }
        >
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </button>
  );
}

function SidebarSection({
  label,
  children,
  action,
  defaultOpen = true,
}: {
  label: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between px-3 py-1">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 hover:text-muted-foreground"
        >
          {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
          {label}
        </button>
        {action}
      </div>
      {open && children}
    </div>
  );
}

export function EmailSidebar({
  view,
  onViewChange,
  accounts,
  tags,
  sharedMailboxes,
  unreadCounts,
  onAddAccount,
  searchQuery,
  onSearch,
}: EmailSidebarProps) {
  const isFolder = (f: EmailFolder) => view.type === "folder" && view.folder === f;
  const isTag = (id: string) => view.type === "tag" && view.tagId === id;
  const isShared = (id: string) => view.type === "shared" && view.mailboxId === id;


  return (
    <aside className="flex w-[260px] shrink-0 flex-col gap-2 overflow-y-auto border-r border-border/50 bg-background px-2 py-3">
      {/* Search */}
      <div className="relative px-1 mb-1">
        <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="h-8 pl-8 text-xs"
          placeholder="Search emails…"
          value={searchQuery}
          onChange={(e) => onSearch(e.target.value)}
        />
      </div>

      {/* Primary folders */}
      <SidebarSection label="Mailbox">
        {MAIN_FOLDERS.map(({ folder, label, icon }) => (
          <SidebarItem
            key={folder}
            active={isFolder(folder)}
            icon={icon}
            label={label}
            badge={folder === "INBOX" ? (unreadCounts["INBOX"] ?? null) : null}
            onClick={() => onViewChange({ type: "folder", folder })}
          />
        ))}
        <SidebarItem
          active={view.type === "scheduled"}
          icon={Clock}
          label="Scheduled"
          onClick={() => onViewChange({ type: "scheduled" })}
        />
        <SidebarItem
          active={view.type === "tasks"}
          icon={CheckSquare}
          label="Tasks"
          onClick={() => onViewChange({ type: "tasks" })}
        />
        <SidebarItem
          active={view.type === "starred"}
          icon={Star}
          label="Starred"
          onClick={() => onViewChange({ type: "starred" })}
        />
        {MORE_FOLDERS.map(({ folder, label, icon }) => (
          <SidebarItem
            key={folder}
            active={isFolder(folder)}
            icon={icon}
            label={label}
            onClick={() => onViewChange({ type: "folder", folder })}
          />
        ))}
      </SidebarSection>

      {/* Tags */}
      {tags.length > 0 && (
        <SidebarSection label="Tags">
          {tags.map((tag) => (
            <SidebarItem
              key={tag.id}
              active={isTag(tag.id)}
              icon={Tag}
              label={tag.name}
              color={tag.color}
              onClick={() => onViewChange({ type: "tag", tagId: tag.id, tagName: tag.name })}
            />
          ))}
        </SidebarSection>
      )}

      {/* Shared mailboxes */}
      {sharedMailboxes.length > 0 && (
        <SidebarSection label="Shared">
          {sharedMailboxes.map((mb) => {
            const isClient = mb.mailboxType === "CLIENT";
            return (
              <button
                key={mb.id}
                onClick={() => onViewChange({ type: "shared", mailboxId: mb.id, mailboxName: mb.name })}
                className={cn(
                  "group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-all",
                  isShared(mb.id)
                    ? "bg-[#6366F1]/12 font-semibold text-[#6366F1]"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                {isClient ? (
                  <Briefcase className="size-4 shrink-0" style={{ color: isShared(mb.id) ? undefined : "#22C55E" }} />
                ) : (
                  <Users className="size-4 shrink-0" style={{ color: isShared(mb.id) ? undefined : "#3B82F6" }} />
                )}
                <span className="flex-1 truncate text-left text-sm">{mb.name}</span>
                <span
                  className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-white"
                  style={{ backgroundColor: isClient ? "#22C55E" : "#3B82F6" }}
                >
                  {isClient ? "Client" : "Internal"}
                </span>
              </button>
            );
          })}
        </SidebarSection>
      )}

      {/* Accounts */}
      <SidebarSection
        label="Accounts"
        defaultOpen={accounts.length > 0}
        action={
          <button
            onClick={onAddAccount}
            className="flex size-5 items-center justify-center rounded-md hover:bg-muted"
            title="Connect email account"
          >
            <Plus className="size-3 text-muted-foreground" />
          </button>
        }
      >
        {accounts.length === 0 ? (
          <button
            onClick={onAddAccount}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-muted-foreground hover:bg-muted/60"
          >
            <Mail className="size-4" />
            Connect Gmail / Outlook
          </button>
        ) : (
          accounts.map((acc) => (
            <AccountItem key={acc.id} account={acc} />
          ))
        )}
      </SidebarSection>
    </aside>
  );
}

function AccountItem({ account }: { account: import("@/hooks/email-center/use-email-center").EmailAccountRow }) {
  const [showOoo, setShowOoo] = React.useState(false);
  const [oooMessage, setOooMessage] = React.useState("");
  const [oooEnd, setOooEnd] = React.useState("");
  const setOoo = useSetOutOfOfficeMutation();
  const isOoo = (account as any).outOfOfficeEnabled as boolean | undefined;

  return (
    <div className="rounded-xl border border-border/40 bg-muted/20 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <ProviderDot provider={account.provider} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium text-foreground">
            {account.displayName ?? account.emailAddress}
          </p>
          <p className="truncate text-[10px] text-muted-foreground">
            {account.emailAddress}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {account.isDefault && (
            <span className="text-[9px] text-[#6366F1] font-semibold">Default</span>
          )}
          {account.status === "ERROR" && (
            <AlertCircle className="size-3.5 shrink-0 text-red-500" />
          )}
          <button
            type="button"
            title="Out of Office"
            onClick={() => setShowOoo((p) => !p)}
            className={cn(
              "rounded p-0.5 text-[10px] transition",
              isOoo
                ? "text-amber-500 hover:text-amber-600"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Palmtree className="size-3.5" />
          </button>
        </div>
      </div>
      {showOoo && (
        <div className="mt-2 space-y-2 rounded-xl border border-border/50 bg-background p-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Out of Office</p>
            <button type="button" onClick={() => setShowOoo(false)}><X className="size-3" /></button>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              className="accent-amber-500"
              checked={!!isOoo}
              onChange={async (e) => {
                await setOoo.mutateAsync({
                  accountId: account.id,
                  enabled: e.target.checked,
                  message: oooMessage || undefined,
                  endDate: oooEnd || undefined,
                });
                addToast({ title: e.target.checked ? "Out of Office enabled" : "Out of Office disabled", color: "success" });
              }}
            />
            Enable auto-reply
          </label>
          <textarea
            rows={2}
            className="w-full resize-none rounded-lg border border-border/50 bg-muted/30 px-2 py-1.5 text-xs outline-none"
            placeholder="Auto-reply message…"
            value={oooMessage}
            onChange={(e) => setOooMessage(e.target.value)}
          />
          <div>
            <p className="mb-1 text-[10px] text-muted-foreground">Make emails public until:</p>
            <input
              type="date"
              className="w-full rounded-lg border border-border/50 bg-background px-2 py-1 text-xs outline-none"
              value={oooEnd}
              onChange={(e) => setOooEnd(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function ProviderDot({ provider }: { provider: string }) {
  if (provider === "GMAIL")
    return (
      <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/40">
        <span className="text-[9px] font-bold text-red-600">G</span>
      </div>
    );
  if (provider === "OUTLOOK")
    return (
      <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950/40">
        <span className="text-[9px] font-bold text-blue-600">O</span>
      </div>
    );
  return (
    <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted">
      <Mail className="size-3 text-muted-foreground" />
    </div>
  );
}
