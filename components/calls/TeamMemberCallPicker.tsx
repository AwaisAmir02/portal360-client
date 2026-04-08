"use client";

import * as React from "react";
import { ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  TeamMemberPresenceStatus,
  TeamMemberRow,
} from "@/hooks/use-team-members";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import type { CallPeer } from "@/contexts/call-ui-context";

function labelFromMember(m: TeamMemberRow) {
  return m.fullName?.trim() || m.email?.split("@")[0] || "Member";
}

function presenceMeta(status?: TeamMemberPresenceStatus) {
  switch (status) {
    case "on_call":
      return {
        label: "On call",
        dot: "bg-rose-500",
        tone:
          "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
      };
    case "online":
      return {
        label: "Online",
        dot: "bg-emerald-500",
        tone:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
      };
    default:
      return {
        label: "Offline",
        dot: "bg-amber-400",
        tone:
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
      };
  }
}

export function TeamMemberCallPicker({
  currentUserId,
  enabled,
  selected,
  onSelect,
  compact,
}: {
  currentUserId?: string;
  enabled: boolean;
  selected: CallPeer | null;
  onSelect: (p: CallPeer | null) => void;
  /** Narrower control for chat chrome. */
  compact?: boolean;
}) {
  const { data: members = [], isLoading } = useTeamMembersQuery({ enabled });
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);

  const others = React.useMemo(
    () => members.filter((m) => m.isActive && m.id !== currentUserId),
    [members, currentUserId],
  );

  const filtered = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return others;
    return others.filter((m) => {
      const blob = `${m.email} ${m.fullName ?? ""} ${m.firstName ?? ""} ${m.lastName ?? ""}`.toLowerCase();
      return blob.includes(s);
    });
  }, [others, q]);
  const selectedMember = React.useMemo(
    () => others.find((member) => member.id === selected?.userId),
    [others, selected?.userId],
  );
  const selectedPresence = presenceMeta(selectedMember?.presenceStatus);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", onDoc);
      return () => document.removeEventListener("mousedown", onDoc);
    }
  }, [open]);

  if (!enabled) {
    return (
      <p className="text-[11px] leading-snug text-muted-foreground">
        Team calls need a workspace login. Client portal accounts cannot place team calls.
      </p>
    );
  }

  return (
    <div ref={containerRef} className={cn("relative w-full", compact ? "max-w-[min(100%,240px)]" : "max-w-[min(100%,320px)]")}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn(
          "h-10 w-full justify-between gap-2 rounded-xl border-border/60 px-3 text-left font-normal",
          compact && "h-9 min-h-[36px] text-xs",
        )}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
          {selected ? (
            <span className={cn("size-2 shrink-0 rounded-full", selectedPresence.dot)} aria-hidden />
          ) : null}
          <span className="min-w-0 truncate">
            {isLoading ? "Loading…" : selected ? selected.displayName : "Select teammate…"}
          </span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
      </Button>
      {open ? (
        <div
          className="absolute left-0 right-0 top-full z-[80] mt-1 overflow-hidden rounded-xl border border-border/60 bg-popover text-popover-foreground shadow-lg dark:border-white/10 dark:bg-neutral-900"
          role="listbox"
        >
          <div className="flex items-center gap-2 border-b border-border/60 px-2 py-2 dark:border-white/10">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Input
              className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
              placeholder="Search name or email…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
            />
          </div>
          <ul className="max-h-52 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-muted-foreground">No matches.</li>
            ) : (
              filtered.map((m) => {
                const peer: CallPeer = { userId: m.id, displayName: labelFromMember(m) };
                const active = selected?.userId === m.id;
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={cn(
                        "flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left text-sm transition hover:bg-muted/80",
                        active && "bg-muted/60",
                      )}
                      onClick={() => {
                        onSelect(peer);
                        setOpen(false);
                        setQ("");
                      }}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={cn("size-2 shrink-0 rounded-full", presenceMeta(m.presenceStatus).dot)} aria-hidden />
                          <span className="truncate font-medium leading-tight">{peer.displayName}</span>
                        </span>
                        <span
                          className={cn(
                            "inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            presenceMeta(m.presenceStatus).tone,
                          )}
                        >
                          {presenceMeta(m.presenceStatus).label}
                        </span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">{m.email}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
