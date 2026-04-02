"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { apiErrorMessage, apiPost, clearPortalTokens } from "@/lib/api-client";
import {
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  Cloud,
  FileText,
  FolderOpen,
  Store,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Timer,
  Upload,
  User,
  UserPlus,
  Users2,
} from "lucide-react";

import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useChatSocketConnection } from "@/hooks/use-chat-socket";
import { requestNotificationPermission, useNotificationInbox } from "@/hooks/use-notifications-socket";
import { GlobalTopLoader } from "@/components/common/GlobalTopLoader";
import { CallOverlay } from "@/components/calls/CallOverlay";
import { CallUiProvider } from "@/contexts/call-ui-context";
import { useCallsSession } from "@/hooks/use-calls-session";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

const accent = "bg-[#6366F1] text-white";

/** Bumped so old sidebar order (and any hybrid state) cannot resurrect demo labels. */
const SIDEBAR_WORKSHEET_ORDER_KEY = "portal360.sidebar.worksheets.v2";
const LEGACY_SIDEBAR_ORDER_KEYS = [
  "portal360.sidebar.workspace-order",
  "portal360.sidebar.worksheet-order",
] as const;

// If the DB still has legacy demo worksheets, hide them by default so the sidebar shows
// only real worksheet entries going forward.
const DEMO_WORKSHEET_NAME_BLACKLIST = new Set<string>([
  "Entity 1",
  "Entity 2",
  "Operations hub",
  "QA · Portal",
  "QA & Portal",
  "QA",
]);

export function LogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#6366F1] text-xs font-bold text-white shadow-md shadow-[#6366F1]/25 ring-2 ring-white/20",
        className
      )}
      aria-hidden
    >
      P
    </div>
  );
}

type PortalAppShellProps = {
  children: React.ReactNode;
  displayName: string;
  companyName?: string;
  /** Extra controls in the header bar (e.g. upload) */
  headerExtra?: React.ReactNode;
};

export function PortalAppShell({ children, displayName, companyName, headerExtra }: PortalAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: portalSessionData } = usePortalSession();
  const { isClientPortalUser, userId: portalUserId } = React.useMemo(
    () => derivePortalLabels(portalSessionData),
    [portalSessionData],
  );

  const calls = useCallsSession({
    displayName,
    currentUserId: portalUserId,
  });
  const [quickOpen, setQuickOpen] = React.useState(false);
  const quickRef = React.useRef<HTMLDivElement>(null);
  const [workspaceList, setWorkspaceList] = React.useState<string[]>([]);
  const [dragWorkspace, setDragWorkspace] = React.useState<string | null>(null);
  const [createWsSidebarOpen, setCreateWsSidebarOpen] = React.useState(false);
  const [newSidebarClient, setNewSidebarClient] = React.useState("");
  const [newSidebarWorkspace, setNewSidebarWorkspace] = React.useState("");
  const [expandedClients, setExpandedClients] = React.useState<string[]>([]);
  const [activeTimer, setActiveTimer] = React.useState<{
    taskId: string;
    taskTitle?: string;
    startedAtMs: number;
  } | null>(null);
  const [timerNow, setTimerNow] = React.useState(Date.now());
  const [timerStopOpen, setTimerStopOpen] = React.useState(false);
  const [timerStopLoading, setTimerStopLoading] = React.useState(false);
  const [timerStopError, setTimerStopError] = React.useState<string | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false);
  const [headerSearch, setHeaderSearch] = React.useState("");
  const [logoutLoading, setLogoutLoading] = React.useState(false);
  const profileRef = React.useRef<HTMLDivElement>(null);

  const {
    data: worksheets = [],
    isFetched: worksheetsFetched,
    isSuccess: worksheetsOk,
    isError: worksheetsErr,
  } = useWorksheetsListQuery();
  const createWorksheet = useCreateWorksheetMutation();

  const {
    unread: notifUnread,
    last: lastNotif,
    clearUnread: clearNotifUnread,
    notificationsEnabled,
    setNotificationsEnabled,
    socketStatus,
    socketError,
    reconnect,
  } = useNotificationInbox();

  /** Realtime chat (/chat namespace) — independent of notification bell toggle. */
  useChatSocketConnection(true);

  const notifStatusTitle = !notificationsEnabled
    ? "Live notifications off"
    : socketStatus === "connected"
      ? "Socket connected — receiving notifications"
      : socketStatus === "connecting"
        ? "Connecting to notification server…"
        : socketStatus === "error"
          ? `Connection error: ${socketError ?? "unknown"}`
          : socketError
            ? socketError
            : "Socket disconnected";

  const [showEnableDesktopAlerts, setShowEnableDesktopAlerts] = React.useState(false);
  React.useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setShowEnableDesktopAlerts(Notification.permission !== "granted");
  }, []);

  React.useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    try {
      for (const k of LEGACY_SIDEBAR_ORDER_KEYS) {
        window.localStorage.removeItem(k);
      }
    } catch {
      // ignore private mode / quota
    }
  }, []);

  const apiWorksheetRows = React.useMemo(
    () =>
      [...worksheets]
        .sort((a, b) => a.name.localeCompare(b.name))
        .filter((w) => !DEMO_WORKSHEET_NAME_BLACKLIST.has(w.name)),
    [worksheets],
  );
  const apiWorksheetNames = React.useMemo(() => apiWorksheetRows.map((w) => w.name), [apiWorksheetRows]);
  const worksheetByName = React.useMemo(
    () => new Map(apiWorksheetRows.map((w) => [w.name, w])),
    [apiWorksheetRows],
  );
  const groupedWorksheets = React.useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const name of workspaceList) {
      const client = name.includes(" / ") ? name.split(" / ")[0] : "General";
      const list = groups.get(client) ?? [];
      list.push(name);
      groups.set(client, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [workspaceList]);
  const sidebarClientOptions = React.useMemo(
    () => groupedWorksheets.map(([client]) => client).filter((c) => c !== "General"),
    [groupedWorksheets],
  );

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (!quickRef.current?.contains(t)) setQuickOpen(false);
      if (!profileRef.current?.contains(t)) setProfileMenuOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  React.useEffect(() => {
    setQuickOpen(false);
    setProfileMenuOpen(false);
  }, [pathname]);

  const handleLogout = React.useCallback(async () => {
    setLogoutLoading(true);
    setProfileMenuOpen(false);
    setQuickOpen(false);
    try {
      await apiPost("/api/auth/logout", {});
    } catch {
      /* still clear local session */
    } finally {
      try {
        clearPortalTokens();
      } catch {
        /* ignore */
      }
      setLogoutLoading(false);
      router.push("/sign-in");
    }
  }, [router]);

  React.useEffect(() => {
    if (!worksheetsFetched || typeof window === "undefined") return;
    if (!worksheetsOk) {
      if (worksheetsErr) setWorkspaceList([]);
      return;
    }
    let saved: string[] = [];
    try {
      const raw = window.localStorage.getItem(SIDEBAR_WORKSHEET_ORDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) saved = parsed.filter((x) => typeof x === "string");
      }
    } catch {
      saved = [];
    }
    const inApi = new Set(apiWorksheetNames);
    const fromSaved = saved.filter((n) => inApi.has(n));
    const rest = apiWorksheetNames.filter((n) => !fromSaved.includes(n));
    setWorkspaceList([...fromSaved, ...rest]);
  }, [apiWorksheetNames, worksheetsFetched, worksheetsOk, worksheetsErr]);

  React.useEffect(() => {
    if (typeof window === "undefined" || workspaceList.length === 0) return;
    window.localStorage.setItem(SIDEBAR_WORKSHEET_ORDER_KEY, JSON.stringify(workspaceList));
  }, [workspaceList]);
  React.useEffect(() => {
    setExpandedClients((prev) => {
      const valid = new Set(groupedWorksheets.map(([c]) => c));
      const keep = prev.filter((c) => valid.has(c));
      if (keep.length > 0) return keep;
      return groupedWorksheets[0] ? [groupedWorksheets[0][0]] : [];
    });
  }, [groupedWorksheets]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const key = "portal360.active-task-timer";
    const read = () => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) {
          setActiveTimer(null);
          return;
        }
        const parsed = JSON.parse(raw) as {
          taskId?: string;
          taskTitle?: string;
          startedAtMs?: number;
        };
        if (!parsed.taskId || !parsed.startedAtMs) {
          setActiveTimer(null);
          return;
        }
        setActiveTimer({
          taskId: parsed.taskId,
          taskTitle: parsed.taskTitle,
          startedAtMs: parsed.startedAtMs,
        });
      } catch {
        setActiveTimer(null);
      }
    };
    read();
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) read();
    };
    window.addEventListener("storage", onStorage);
    const t = window.setInterval(() => {
      setTimerNow(Date.now());
      read();
    }, 1000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(t);
    };
  }, []);

  const timerText = React.useMemo(() => {
    if (!activeTimer) return null;
    const sec = Math.max(0, Math.floor((timerNow - activeTimer.startedAtMs) / 1000));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [activeTimer, timerNow]);

  const isTasks = pathname?.startsWith("/tasks");
  const isApprovals = pathname?.startsWith("/approvals");
  const isCrm = pathname?.startsWith("/crm-v2") || pathname?.startsWith("/crm");
  const isCommunication = pathname?.startsWith("/communicationcenter");
  const isMarketplace = pathname?.startsWith("/marketplace");
  const isFileCenter = pathname?.startsWith("/file-center");
  const isDashboard = pathname === "/dashboard" || pathname === "/";
  const isReports = pathname?.startsWith("/reports");
  const isTeam = pathname?.startsWith("/team");
  const isPackages = pathname?.startsWith("/packages");
  const isProfile = pathname?.startsWith("/profile");

  const primaryNavFull = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/dashboard" || p === "/" },
    { href: "/tasks", label: "Tasks", icon: ListTodo, match: (p: string) => p.startsWith("/tasks") },
    { href: "/crm-v2", label: "CRM", icon: Users2, match: (p: string) => p.startsWith("/crm-v2") || p.startsWith("/crm") },
    { href: "/communicationcenter", label: "Communication", icon: MessageSquare, match: (p: string) => p.startsWith("/communicationcenter") },
    { href: "/file-center", label: "Files", icon: FolderOpen, match: (p: string) => p.startsWith("/file-center") },
    { href: "/reports", label: "Reports", icon: BarChart3, match: (p: string) => p.startsWith("/reports") },
    { href: "/team", label: "Team", icon: UserPlus, match: (p: string) => p.startsWith("/team") },
    { href: "/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/profile") },
    { href: "/approvals", label: "Approvals", icon: Check, match: (p: string) => p.startsWith("/approvals") },
    { href: "/marketplace", label: "Marketplace", icon: Store, match: (p: string) => p.startsWith("/marketplace") },
  ];

  const primaryNav = isClientPortalUser
    ? primaryNavFull.filter((item) =>
        ["/dashboard", "/tasks", "/communicationcenter", "/file-center", "/profile"].includes(item.href),
      )
    : primaryNavFull;

  const miniRailFull = [
    { href: "/dashboard", label: "Home", icon: LayoutGrid, active: isDashboard },
    { href: "/tasks", label: "Tasks", icon: ListTodo, active: isTasks },
    { href: "/crm-v2", label: "CRM", icon: Users2, active: isCrm },
    { href: "/communicationcenter", label: "Communication", icon: MessageSquare, active: isCommunication },
    { href: "/reports", label: "Reports", icon: BarChart3, active: isReports },
    { href: "/team", label: "Team", icon: UserPlus, active: isTeam },
    { href: "/approvals", label: "Documents", icon: FileText, active: isApprovals },
    { href: "/file-center", label: "Files", icon: FolderOpen, active: isFileCenter },
    { href: "/marketplace", label: "Apps", icon: Store, active: isMarketplace },
    { href: "/packages", label: "Plans", icon: Sparkles, active: isPackages },
    { href: "/marketplace", label: "Cloud", icon: Cloud, active: isMarketplace },
    { href: "/communicationcenter", label: "Alerts", icon: Bell, active: isCommunication },
    { href: "/profile", label: "Profile", icon: User, active: isProfile },
  ];

  const miniRail = isClientPortalUser
    ? [
        { href: "/dashboard", label: "Home", icon: LayoutGrid, active: isDashboard },
        { href: "/tasks", label: "Tasks", icon: ListTodo, active: isTasks },
        { href: "/communicationcenter", label: "Comm", icon: MessageSquare, active: isCommunication },
        { href: "/file-center", label: "Files", icon: FolderOpen, active: isFileCenter },
        { href: "/profile", label: "Profile", icon: User, active: isProfile },
      ]
    : miniRailFull;

  const quickActionsFull = [
    { label: "Add Note", description: "Create a new note", href: "/communicationcenter?tab=notes" },
    { label: "Add Task", description: "Create a new task", href: "/tasks" },
    { label: "Add Entity", description: "Create a new client entity", href: "/crm-v2" },
    { label: "Send Message", description: "Open communication center", href: "/communicationcenter?tab=chat" },
    { label: "Approvals", description: "Open approvals", href: "/approvals" },
    { label: "Reports", description: "Export workspace snapshot", href: "/reports" },
    { label: "Team", description: "Invite users & portal access", href: "/team" },
    { label: "Plans", description: "Upgrade subscription", href: "/packages" },
    { label: "Profile", description: "Edit your account", href: "/profile" },
    { label: "Log out", description: "Sign out of Portal 360", href: "__logout__" },
  ];

  const quickActions = isClientPortalUser
    ? quickActionsFull.filter(
        (a) =>
          !["Add Entity", "Approvals", "Reports", "Team", "Plans"].includes(a.label) &&
          !a.href.startsWith("/crm"),
      )
    : quickActionsFull;

  return (
    <CallUiProvider value={{ startCall: calls.startCall }}>
    <div className="min-h-screen bg-gradient-to-br from-[#f0f1f5] via-[#f4f5f8] to-[#eceef7] text-foreground dark:from-neutral-950 dark:via-neutral-950 dark:to-neutral-900">
      <GlobalTopLoader />
      <div className="flex min-h-screen">
        <aside className="hidden w-[52px] shrink-0 flex-col items-center border-r border-white/[0.08] bg-[#171524] py-3 text-neutral-300 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.35)] md:flex">
          <Link
            href="/dashboard"
            className="mb-3 flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-white/15 to-white/5 text-[10px] font-bold tracking-tight text-white shadow-inner ring-1 ring-white/10"
          >
            P360
          </Link>
          <div className="flex w-full flex-col items-center gap-1 px-1">
            {miniRail.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                title={item.label}
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/50",
                  item.active
                    ? "bg-[#6366F1] text-white shadow-lg shadow-[#6366F1]/35"
                    : "text-neutral-400 hover:bg-white/[0.08] hover:text-white"
                )}
              >
                <item.icon className="size-[18px]" strokeWidth={item.active ? 2.25 : 1.75} />
              </Link>
            ))}
          </div>
          <div className="mt-auto flex flex-col items-center gap-2 pb-2">
            <Link
              href="/"
              title="Help & marketing site"
              className="flex size-10 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/40"
            >
              <HelpCircle className="size-[18px]" />
            </Link>
            <Link
              href="/profile"
              className="size-9 rounded-full bg-gradient-to-br from-[#6366F1] to-indigo-600 ring-2 ring-white/25 shadow-md"
              title={displayName ? `${displayName} — Profile` : "Profile"}
            />
            <span className="text-[9px] font-medium tabular-nums text-neutral-500">v1.0.1</span>
          </div>
        </aside>

        <aside className="hidden w-[272px] shrink-0 flex-col border-r border-border/60 bg-white/90 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-900/95 lg:flex">
          <div className="flex h-14 items-center gap-2 border-b border-border/60 px-4 dark:border-white/10">
            <LogoMark />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Portal 360</p>
              <p className="truncate text-xs text-muted-foreground">
                {companyName?.trim() || "Your workspace"}
              </p>
            </div>
          </div>

          <nav className="flex flex-col gap-0.5 p-2">
            {primaryNav.map((item) => {
              const active = item.match(pathname || "");
              const inner = (
                <>
                  <item.icon className="size-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                  {item.label}
                </>
              );
              return item.href === "#" ? (
                <button
                  key={item.label}
                  type="button"
                  className="relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted-foreground opacity-60"
                  disabled
                >
                  {inner}
                </button>
              ) : (
                <Link
                  key={item.label}
                  href={item.href}
                  className={cn(
                    "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/30",
                    active
                      ? "bg-[#6366F1]/10 text-[#6366F1] before:absolute before:left-0 before:top-1/2 before:h-7 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-[#6366F1] dark:bg-[#6366F1]/15"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground dark:hover:bg-white/5"
                  )}
                >
                  {inner}
                </Link>
              );
            })}
          </nav>

          <div className="mt-2 border-t border-border/60 px-2 pt-3 dark:border-white/10">
            <div className="flex items-center justify-between px-2 pb-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Worksheets</p>
              <div className="flex items-center gap-0.5">
                {!isClientPortalUser ? (
                  <>
                    <Link
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setCreateWsSidebarOpen(true);
                      }}
                      className="hidden items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted sm:inline-flex"
                      title="Create worksheet"
                    >
                      <Plus className="size-4" />
                      Create
                    </Link>
                    <Link
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setCreateWsSidebarOpen(true);
                      }}
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted sm:hidden"
                      title="Create worksheet"
                    >
                      <Plus className="size-4" />
                    </Link>
                  </>
                ) : null}
                <button
                  type="button"
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                  title="Search tasks"
                  onClick={() => router.push("/tasks")}
                >
                  <Search className="size-4" />
                </button>
              </div>
            </div>
            <div className="max-h-[40vh] space-y-0.5 overflow-y-auto pr-1 [scrollbar-color:rgba(0,0,0,0.15)_transparent] [scrollbar-width:thin]">
              {!worksheetsFetched ? (
                <p className="px-2 py-2 text-sm text-muted-foreground">Loading worksheets…</p>
              ) : worksheetsErr ? (
                <p className="px-2 py-2 text-sm text-muted-foreground">
                  Worksheets unavailable. Open Tasks after the API is running.
                </p>
              ) : workspaceList.length === 0 ? (
                <p className="px-2 py-2 text-sm text-muted-foreground">
                  No worksheets yet.
                  {!isClientPortalUser ? (
                    <>
                      {" "}
                      <button
                        type="button"
                        onClick={() => setCreateWsSidebarOpen(true)}
                        className="font-medium text-[#6366F1] hover:underline"
                      >
                        Create one now
                      </button>
                      .
                    </>
                  ) : (
                    " Your firm will share worksheets linked to your entity."
                  )}
                </p>
              ) : (
                groupedWorksheets.map(([client, worksheetNames]) => {
                  const open = expandedClients.includes(client);
                  return (
                    <div key={client} className="rounded-lg border border-border/60 bg-background/60 dark:border-white/10 dark:bg-white/[0.02]">
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-2 py-2 text-left"
                        onClick={() =>
                          setExpandedClients((prev) =>
                            prev.includes(client)
                              ? prev.filter((x) => x !== client)
                              : [...prev, client],
                          )
                        }
                      >
                        <span className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {client}
                        </span>
                        <ChevronDown className={cn("size-4 shrink-0 opacity-50 transition", open && "rotate-180")} />
                      </button>
                      {open ? (
                        <div className="space-y-0.5 border-t border-border/50 px-1 py-1 dark:border-white/10">
                          {worksheetNames.map((name) => {
                            const workspaceLabel = name.includes(" / ")
                              ? name.split(" / ").slice(1).join(" / ")
                              : name;
                            const row = worksheetByName.get(name);
                            return (
                              <Link
                                key={name}
                                href={`/tasks?worksheet=${encodeURIComponent(name)}`}
                                draggable
                                onDragStart={() => setDragWorkspace(name)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => {
                                  if (!dragWorkspace || dragWorkspace === name) return;
                                  const srcIndex = workspaceList.indexOf(dragWorkspace);
                                  const dstIndex = workspaceList.indexOf(name);
                                  if (srcIndex < 0 || dstIndex < 0) return;
                                  const next = [...workspaceList];
                                  const [removed] = next.splice(srcIndex, 1);
                                  next.splice(dstIndex, 0, removed);
                                  setWorkspaceList(next);
                                  setDragWorkspace(null);
                                }}
                                onDragEnd={() => setDragWorkspace(null)}
                                className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate">{workspaceLabel}</span>
                                  {row?.description ? (
                                    <span className="block truncate text-[10px] text-muted-foreground">
                                      {row.description}
                                    </span>
                                  ) : null}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
            <p className="px-2 pt-2 text-[10px] text-muted-foreground">Client pe click karo, uske worksheets open hongay.</p>
          </div>

          <div className="mt-auto space-y-2 border-t border-border/60 p-3 dark:border-white/10">
            {!isClientPortalUser ? (
              <div className="rounded-xl border border-border/60 bg-gradient-to-br from-muted/50 to-muted/20 p-3 text-xs shadow-inner dark:border-white/10 dark:from-white/5 dark:to-transparent">
                <p className="font-semibold text-foreground dark:text-white">Need more seats?</p>
                <p className="mt-1 text-muted-foreground">Upgrade your Portal 360 plan.</p>
                <Link
                  href="/packages"
                  className={cn(
                    "mt-3 inline-flex h-8 w-full items-center justify-center rounded-lg text-sm font-medium shadow-md transition hover:brightness-105",
                    accent,
                  )}
                >
                  View plans
                </Link>
              </div>
            ) : null}
            <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/15 p-3 dark:border-white/10">
              <div className="size-9 rounded-full bg-gradient-to-br from-[#6366F1] to-violet-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{displayName || "Member"}</p>
                <p className="truncate text-xs text-muted-foreground">{companyName || "Workspace"}</p>
              </div>
              <span className="size-2 shrink-0 rounded-full bg-emerald-500" title="Online" />
            </div>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/60 bg-white/90 px-3 shadow-sm shadow-black/[0.03] backdrop-blur-xl dark:border-white/10 dark:bg-neutral-950/90 dark:shadow-black/20 sm:gap-4 sm:px-4">
            <div className="hidden items-center gap-2 sm:flex">
              <LogoMark />
              <span className="bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-sm font-semibold text-transparent dark:from-white dark:to-white/75">
                Portal 360
              </span>
            </div>
            <div className="group relative mx-auto flex min-w-0 w-full max-w-2xl flex-1 items-center rounded-2xl transition-shadow duration-200 focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.18)] dark:focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.28)]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-[#6366F1]" />
              <Input
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  const q = headerSearch.trim();
                  router.push(q ? `/tasks?q=${encodeURIComponent(q)}` : "/tasks");
                }}
                className="h-10 rounded-2xl border-border/70 bg-[#F3F4F6] pl-10 text-sm shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-[#6366F1]/40 focus-visible:ring-0 dark:border-white/10 dark:bg-white/5"
                placeholder="Search tasks (press Enter)…"
                title="Search tasks — Enter to open Tasks"
                aria-label="Search tasks"
              />
            </div>

            <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2" ref={quickRef}>
              {headerExtra}
              <button
                type="button"
                className="inline-flex size-10 items-center justify-center rounded-xl border border-border/60 bg-white transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10"
                title="File Center — upload & shared folders"
                onClick={() => router.push("/file-center")}
              >
                <Upload className="size-4 text-muted-foreground" />
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationsEnabled}
                  title={notificationsEnabled ? "Turn off live notifications" : "Turn on live notifications"}
                  onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors",
                    notificationsEnabled
                      ? "border-[#6366F1]/50 bg-[#6366F1]"
                      : "border-border/60 bg-muted dark:border-white/10",
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform",
                      notificationsEnabled && "translate-x-5",
                    )}
                  />
                </button>
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    !notificationsEnabled && "bg-muted-foreground/40",
                    notificationsEnabled && socketStatus === "connected" && "bg-emerald-500",
                    notificationsEnabled && socketStatus === "connecting" && "animate-pulse bg-amber-400",
                    notificationsEnabled &&
                      (socketStatus === "disconnected" || socketStatus === "idle") &&
                      "bg-muted-foreground/50",
                    notificationsEnabled && socketStatus === "error" && "bg-destructive",
                  )}
                  title={notifStatusTitle}
                  aria-hidden
                />
                <button
                  type="button"
                  className="relative inline-flex size-10 items-center justify-center rounded-xl border border-border/60 bg-white transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10"
                  title={
                    lastNotif?.title
                      ? `${lastNotif.title}${lastNotif.body ? ` — ${lastNotif.body}` : ""}`
                      : notifStatusTitle
                  }
                  onClick={() => clearNotifUnread()}
                >
                  <Bell className="size-4 text-muted-foreground" />
                  {notificationsEnabled && notifUnread > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-[#6366F1] px-1 text-[10px] font-bold text-white">
                      {notifUnread > 99 ? "99+" : notifUnread}
                    </span>
                  ) : null}
                </button>
                {notificationsEnabled && socketStatus === "error" ? (
                  <button
                    type="button"
                    className="text-[11px] font-medium text-[#6366F1] underline-offset-2 hover:underline"
                    onClick={() => reconnect()}
                  >
                    Retry
                  </button>
                ) : null}
              </div>
              {showEnableDesktopAlerts ? (
                <button
                  type="button"
                  className="hidden h-8 shrink-0 items-center rounded-lg border border-border/60 bg-white px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted sm:inline-flex dark:border-white/10 dark:bg-neutral-900"
                  title="Browser notifications for task assign, update, comments…"
                  onClick={() => {
                    void requestNotificationPermission().then((p) => {
                      if (p === "granted") setShowEnableDesktopAlerts(false);
                    });
                  }}
                >
                  Enable alerts
                </button>
              ) : null}
              <button
                type="button"
                className={cn(
                  "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-white px-2 transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10",
                  activeTimer && "border-[#6366F1]/35 bg-[#6366F1]/10 text-[#6366F1]",
                )}
                title={activeTimer ? "Timer is running — click to stop" : "Time tracking — start from task modal"}
                onClick={() => {
                  setTimerStopError(null);
                  if (activeTimer) {
                    setTimerStopOpen(true);
                  }
                }}
              >
                <Timer className="size-4" />
                {timerText ? (
                  <span className="text-xs font-semibold tabular-nums">{timerText}</span>
                ) : null}
              </button>
              {timerStopOpen && activeTimer ? (
                <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-border/60 bg-popover p-3 shadow-xl dark:border-white/10 dark:bg-neutral-900">
                  <p className="text-sm font-semibold">Stop active timer?</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {activeTimer.taskTitle || "Task"} is currently tracking time.
                  </p>
                  {timerStopError ? (
                    <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-xs text-destructive">
                      {timerStopError}
                    </p>
                  ) : null}
                  <div className="mt-3 flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      disabled={timerStopLoading}
                      onClick={() => setTimerStopOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1 bg-[#6366F1] text-white hover:bg-[#5558E3]"
                      disabled={timerStopLoading}
                      onClick={() => {
                        void (async () => {
                          setTimerStopLoading(true);
                          setTimerStopError(null);
                          try {
                            await apiPost(`/api/tasks/${activeTimer.taskId}/stop-timer`, {});
                            try {
                              window.localStorage.removeItem("portal360.active-task-timer");
                            } catch {
                              // ignore storage issues
                            }
                            setActiveTimer(null);
                            setTimerStopOpen(false);
                          } catch (e) {
                            setTimerStopError(apiErrorMessage(e));
                          } finally {
                            setTimerStopLoading(false);
                          }
                        })();
                      }}
                    >
                      {timerStopLoading ? "Stopping…" : "Stop timer"}
                    </Button>
                  </div>
                </div>
              ) : null}
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 gap-1 rounded-xl border-border/70 bg-white dark:bg-neutral-900"
                  onClick={() => setQuickOpen((v) => !v)}
                >
                  Quick Actions
                  <ChevronDown className="size-4 opacity-60" />
                </Button>
                {quickOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-52 origin-top-right rounded-xl border border-border/60 bg-popover/95 p-1 shadow-xl shadow-black/10 backdrop-blur-md dark:border-white/10 dark:bg-neutral-900/95">
                    {quickActions.map((a) => (
                      <button
                        key={a.label}
                        type="button"
                        className="flex w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted dark:hover:bg-white/10"
                        onClick={() => {
                          setQuickOpen(false);
                          if (a.href === "__logout__") {
                            void handleLogout();
                            return;
                          }
                          router.push(a.href);
                        }}
                      >
                        <span>
                          <span className="block font-medium">{a.label}</span>
                          <span className="block text-[11px] text-muted-foreground">{a.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  className={cn(
                    "flex items-center gap-2 rounded-2xl border border-border/60 bg-white px-2 py-1 transition-colors hover:bg-muted dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10",
                    profileMenuOpen && "ring-2 ring-[#6366F1]/30",
                  )}
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                >
                  <div className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-indigo-600 text-[10px] font-bold text-white">
                    {(displayName || "P").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="pr-1 text-left">
                    <p className="text-xs font-semibold leading-tight">Portal</p>
                    <p className="text-[10px] text-muted-foreground">Pro</p>
                  </div>
                  <ChevronDown className="size-4 opacity-50" />
                </button>
                {profileMenuOpen ? (
                  <div
                    className="absolute right-0 top-full z-50 mt-2 w-52 origin-top-right rounded-xl border border-border/60 bg-popover/95 p-1 shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-neutral-900/95"
                    role="menu"
                  >
                    <Link
                      href="/profile"
                      className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted dark:hover:bg-white/10"
                      onClick={() => setProfileMenuOpen(false)}
                    >
                      Profile
                    </Link>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
                      disabled={logoutLoading}
                      onClick={() => void handleLogout()}
                    >
                      <LogOut className="size-4 shrink-0" />
                      {logoutLoading ? "Signing out…" : "Log out"}
                    </button>
                  </div>
                ) : null}
              </div>

              <ThemeToggle className="!size-10 !rounded-xl !shadow-none" />
            </div>
          </header>

          <main
            className={cn(
              "relative flex-1",
              pathname?.startsWith("/communicationcenter")
                ? "flex min-h-0 flex-col overflow-hidden p-0"
                : "overflow-auto pb-10",
            )}
          >
            {children}
          </main>
          <CrmModalShell
            open={createWsSidebarOpen}
            onClose={() => setCreateWsSidebarOpen(false)}
            title="Create worksheet"
            subtitle="Select client, then add worksheet name"
            maxWidth="max-w-xl"
            footer={
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  disabled={createWorksheet.isPending}
                  onClick={() => setCreateWsSidebarOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                  disabled={!newSidebarWorkspace.trim() || createWorksheet.isPending}
                  onClick={() => {
                    const ws = newSidebarWorkspace.trim();
                    if (!ws) return;
                    const finalName = newSidebarClient.trim()
                      ? `${newSidebarClient.trim()} / ${ws}`
                      : ws;
                    void createWorksheet
                      .mutateAsync({ name: finalName })
                      .then(() => {
                        setNewSidebarWorkspace("");
                        setCreateWsSidebarOpen(false);
                      })
                      .catch(() => undefined);
                  }}
                >
                  {createWorksheet.isPending ? "Creating…" : "Create"}
                </Button>
              </div>
            }
          >
            <div className="space-y-3">
              <label className="space-y-1.5">
                <p className="text-sm font-medium">Client (optional)</p>
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
                  value={newSidebarClient}
                  onChange={(e) => setNewSidebarClient(e.target.value)}
                >
                  <option value="">No client prefix</option>
                  {sidebarClientOptions.map((client) => (
                    <option key={client} value={client}>
                      {client}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5">
                <p className="text-sm font-medium">Worksheet name</p>
                <Input
                  placeholder="e.g. BAS April"
                  value={newSidebarWorkspace}
                  onChange={(e) => setNewSidebarWorkspace(e.target.value)}
                />
              </label>
              {createWorksheet.isError ? (
                <p className="text-xs text-destructive">
                  {(createWorksheet.error as Error | undefined)?.message ?? "Could not create worksheet."}
                </p>
              ) : null}
            </div>
          </CrmModalShell>

          <button
            type="button"
            className="fixed bottom-6 right-6 z-40 flex size-12 items-center justify-center rounded-full bg-[#6366F1] text-white shadow-xl shadow-[#6366F1]/40 ring-4 ring-[#6366F1]/20 transition-all duration-200 hover:scale-105 hover:bg-[#5558E3] hover:ring-[#6366F1]/35 active:scale-95 dark:shadow-black/50"
            title="Open Communication Center"
            onClick={() => router.push("/communicationcenter")}
          >
            <Sparkles className="size-5" />
          </button>
        </div>
      </div>
    </div>
    <CallOverlay
      incoming={calls.incoming}
      phase={calls.phase}
      activeCallKind={calls.activeCallKind}
      error={calls.error}
      localStream={calls.localStream}
      remoteStream={calls.remoteStream}
      callConnectedAtMs={calls.callConnectedAtMs}
      onBeginAnswer={calls.beginAnswerCall}
      onReject={calls.reject}
      onEndCall={calls.endCall}
      mediaPermissionGate={calls.mediaPermissionGate}
      onConfirmMediaPermission={calls.confirmMediaPermission}
      onCancelMediaPermission={calls.cancelMediaPermission}
      screenSharing={calls.screenSharing}
      onToggleScreenShare={calls.toggleScreenShare}
    />
    </CallUiProvider>
  );
}
