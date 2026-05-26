"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { AiAssistantDrawer } from "@/components/ai/AiAssistantDrawer";
import { AiAssistantToggle } from "@/components/ai/AiAssistantToggle";
import { apiErrorMessage, apiPatch, apiPost, apiPostForm } from "@/lib/api-client";
import { performPortalLogout } from "@/lib/portal-logout";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Bot,
  ChevronDown,
  ChevronLeft,
  FolderOpen,
  Building2,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Timer,
  Upload,
  Settings2,
  Users2,
  X as XIcon,
} from "lucide-react";

import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useChatSocketConnection } from "@/hooks/use-chat-socket";
import { useNotificationInbox } from "@/hooks/use-notifications-socket";
import { isPlanLimitError } from "@/lib/limit-errors";
import { GlobalTopLoader } from "@/components/common/GlobalTopLoader";
import { PostLoginWelcomeOverlay } from "@/components/portal/PostLoginWelcomeOverlay";
import { WorkspaceUsageChip } from "@/components/portal/WorkspaceUsageChip";
import { CallOverlay } from "@/components/calls/CallOverlay";
import { InAppNotificationBanner } from "@/components/notifications/InAppNotificationBanner";
import { CallUiProvider } from "@/contexts/call-ui-context";
import { useCallsSession } from "@/hooks/use-calls-session";
import { derivePortalLabels, portalSessionQueryKey, usePortalSession } from "@/hooks/use-portal-session";
import { PORTAL_ACTIVE_TASK_TIMER_KEY } from "@/lib/active-task-timer";
import type { AiAssistantPageContext } from "@/hooks/use-ai-assistant";

/** Bumped so old sidebar order (and any hybrid state) cannot resurrect demo labels. */
const SIDEBAR_WORKSHEET_ORDER_KEY = "portal360.sidebar.worksheets.v2";
const SIDEBAR_COLLAPSE_KEY = "portal360.sidebar.collapsed.v2";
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

export function LogoMark({ className, logoUrl, companyName }: { className?: string; logoUrl?: string; companyName?: string }) {
  if (logoUrl) {
    return (
      <div className={cn("flex h-8 shrink-0 items-center gap-2 overflow-hidden", className)}>
        <div className="size-8 rounded-md bg-white p-1 flex items-center justify-center border shadow-sm">
          <img src={logoUrl} alt={companyName || "Logo"} className="max-w-full max-h-full object-contain" />
        </div>
        <span className="text-sm font-bold truncate max-w-[120px] dark:text-white">
          {companyName || "Portal 360"}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex h-8 w-[118px] shrink-0 items-center justify-center overflow-hidden",
        className
      )}
      aria-hidden
    >
      <Image
        src="/branding/p360.svg"
        alt="Portal 360"
        width={112}
        height={28}
        priority
        className="h-7 w-auto max-w-full object-contain"
      />
    </div>
  );
}

type PortalAppShellProps = {
  children: React.ReactNode;
  displayName: string;
  companyName?: string;
  /** Extra controls in the header bar (e.g. upload) */
  headerExtra?: React.ReactNode;
  aiContext?: AiAssistantPageContext;
  hideAssistantButton?: boolean;
};

function inferAiPageKey(pathname?: string | null): string {
  if (!pathname) return "workspace";
  if (pathname.startsWith("/tasks")) return "tasks";
  if (pathname.startsWith("/communicationcenter")) return "communication";
  if (pathname.startsWith("/crm")) return "crm";
  if (pathname.startsWith("/file-center")) return "file-center";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/notifications")) return "notifications";
  if (pathname.startsWith("/automation")) return "automation";
  if (pathname.startsWith("/marketplace")) return "marketplace";
  return "workspace";
}

function titleForAiPage(pageKey: string): string {
  switch (pageKey) {
    case "tasks":
      return "Tasks";
    case "communication":
      return "Communication Center";
    case "crm":
      return "CRM";
    case "file-center":
      return "File Center";
    case "reports":
      return "Reports";
    case "settings":
      return "Settings";
    case "notifications":
      return "Notifications";
    case "automation":
      return "AI Automation";
    case "marketplace":
      return "Marketplace";
    default:
      return "Workspace";
  }
}

export function PortalAppShell({
  children,
  displayName,
  companyName,
  headerExtra,
  aiContext,
  hideAssistantButton = false,
}: PortalAppShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: portalSessionData } = usePortalSession();
  const sessionReady = Boolean(portalSessionData?.userRes?.data);
  const {
    isClientPortalUser,
    userId: portalUserId,
    companyName: sessionCompanyName,
    companyLogo: sessionCompanyLogo,
    canManageWorkspaceBranding,
  } = React.useMemo(() => derivePortalLabels(portalSessionData), [portalSessionData]);
  const profileImage = React.useMemo(() => {
    const user = (portalSessionData?.userRes?.data ?? {}) as Record<string, unknown>;
    return typeof user.profileImage === "string" && user.profileImage.trim()
      ? user.profileImage
      : undefined;
  }, [portalSessionData]);

  const calls = useCallsSession({
    displayName,
    currentUserId: portalUserId,
  });
  const [quickOpen, setQuickOpen] = React.useState(false);
  const quickRef = React.useRef<HTMLDivElement>(null);
  const [workspaceList, setWorkspaceList] = React.useState<string[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [dragWorkspace, setDragWorkspace] = React.useState<string | null>(null);
  const [createWsSidebarOpen, setCreateWsSidebarOpen] = React.useState(false);
  const [newSidebarClient, setNewSidebarClient] = React.useState("");
  const [newSidebarWorkspace, setNewSidebarWorkspace] = React.useState("");
  const [workspaceNameDraft, setWorkspaceNameDraft] = React.useState("");
  const [workspaceBrandingBusy, setWorkspaceBrandingBusy] = React.useState(false);
  const [workspaceBrandingErr, setWorkspaceBrandingErr] = React.useState<string | null>(null);
  const [createWsSidebarError, setCreateWsSidebarError] = React.useState<string | null>(null);
  const [planUpgradeOpen, setPlanUpgradeOpen] = React.useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = React.useState<string | null>(null);
  const logoFileRef = React.useRef<HTMLInputElement | null>(null);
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
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [assistantOpen, setAssistantOpen] = React.useState(false);
  const [assistantMinimized, setAssistantMinimized] = React.useState(false);
  const [usageMenuOpen, setUsageMenuOpen] = React.useState(false);
  const profileRef = React.useRef<HTMLDivElement>(null);
  const resolvedAiContext = React.useMemo<AiAssistantPageContext>(() => {
    const pageKey = aiContext?.pageKey ?? inferAiPageKey(pathname);
    return {
      pageKey,
      pageTitle: aiContext?.pageTitle ?? titleForAiPage(pageKey),
      pathname: aiContext?.pathname ?? pathname ?? undefined,
      entityId: aiContext?.entityId,
      taskId: aiContext?.taskId,
      worksheetId: aiContext?.worksheetId,
      roomKey: aiContext?.roomKey,
      selectionLabel: aiContext?.selectionLabel,
      recentContext: aiContext?.recentContext,
    };
  }, [aiContext, pathname]);

  const {
    data: worksheets = [],
    isFetched: worksheetsFetched,
    isSuccess: worksheetsOk,
    isError: worksheetsErr,
  } = useWorksheetsListQuery();
  const createWorksheet = useCreateWorksheetMutation();

  const {
    inbox,
    unread: notifUnread,
    clearUnread: clearNotifUnread,
    notificationsEnabled,
    setNotificationsEnabled,
    socketStatus,
    socketError,
    last: lastNotif,
  } = useNotificationInbox();

  const [notifPanelOpen, setNotifPanelOpen] = React.useState(false);
  const notifRef = React.useRef<HTMLDivElement>(null);
  const closeAllDropdowns = React.useCallback(() => {
    setQuickOpen(false);
    setProfileMenuOpen(false);
    setNotifPanelOpen(false);
    setUsageMenuOpen(false);
  }, []);

  /** Chat socket only on communication routes — avoids extra WS work on every tab. */
  const chatSocketEnabled =
    Boolean(pathname?.startsWith("/communicationcenter")) ||
    Boolean(pathname?.startsWith("/chat"));
  useChatSocketConnection(chatSocketEnabled);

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

  React.useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    try {
      for (const k of LEGACY_SIDEBAR_ORDER_KEYS) {
        window.localStorage.removeItem(k);
      }
      const raw = window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
      if (raw === "1") setSidebarCollapsed(true);
    } catch {
      // ignore private mode / quota
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        SIDEBAR_COLLAPSE_KEY,
        sidebarCollapsed ? "1" : "0",
      );
    } catch {
      // ignore private mode / quota
    }
  }, [sidebarCollapsed]);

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

  const workspaceDisplayName = React.useMemo(
    () => (sessionCompanyName || companyName || "").trim() || "Your workspace",
    [sessionCompanyName, companyName],
  );

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (!quickRef.current?.contains(t)) setQuickOpen(false);
      if (!profileRef.current?.contains(t)) setProfileMenuOpen(false);
      if (!notifRef.current?.contains(t)) setNotifPanelOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  React.useEffect(() => {
    setQuickOpen(false);
    setProfileMenuOpen(false);
    setAssistantOpen(false);
    setUsageMenuOpen(false);
  }, [pathname]);

  const handleLogout = React.useCallback(async () => {
    setLogoutLoading(true);
    setProfileMenuOpen(false);
    setQuickOpen(false);
    try {
      await performPortalLogout({
        queryClient,
        redirectTo: "/get-started",
      });
    } finally {
      setLogoutLoading(false);
    }
  }, [queryClient]);

  React.useEffect(() => {
    if (!createWsSidebarOpen) return;
    const n = (sessionCompanyName ?? companyName ?? "").trim();
    setWorkspaceNameDraft(n);
    setWorkspaceBrandingErr(null);
    setCreateWsSidebarError(null);
  }, [createWsSidebarOpen, sessionCompanyName, companyName]);

  const persistWorkspaceName = React.useCallback(async () => {
    if (!canManageWorkspaceBranding) return;
    const n = workspaceNameDraft.trim();
    if (!n) return;
    setWorkspaceBrandingBusy(true);
    setWorkspaceBrandingErr(null);
    try {
      const raw = await apiPatch<ApiSuccessEnvelope<unknown>, { companyName: string }>("/api/client", {
        companyName: n,
      });
      unwrapApiData(raw);
      await queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
    } catch (e) {
      setWorkspaceBrandingErr(apiErrorMessage(e));
    } finally {
      setWorkspaceBrandingBusy(false);
    }
  }, [canManageWorkspaceBranding, workspaceNameDraft, queryClient]);

  const onWorkspaceLogoFile = React.useCallback(
    async (file: File | undefined) => {
      if (!canManageWorkspaceBranding || !file) return;
      setWorkspaceBrandingBusy(true);
      setWorkspaceBrandingErr(null);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const raw = await apiPostForm<ApiSuccessEnvelope<unknown>>("/api/client/logo/upload", fd);
        unwrapApiData(raw);
        await queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
      } catch (e) {
        setWorkspaceBrandingErr(apiErrorMessage(e));
      } finally {
        setWorkspaceBrandingBusy(false);
      }
    },
    [canManageWorkspaceBranding, queryClient],
  );

  const handleCreateWorksheetSidebar = React.useCallback(async () => {
    const ws = newSidebarWorkspace.trim();
    if (!ws) return;
    const finalName = newSidebarClient.trim() ? `${newSidebarClient.trim()} / ${ws}` : ws;
    try {
      setCreateWsSidebarError(null);
      await createWorksheet.mutateAsync({ name: finalName });
      setNewSidebarWorkspace("");
      setNewSidebarClient("");
      setCreateWsSidebarOpen(false);
    } catch (error) {
      if (isPlanLimitError(error)) {
        createWorksheet.reset();
        setPlanUpgradeReason(apiErrorMessage(error));
        setPlanUpgradeOpen(true);
        setCreateWsSidebarOpen(false);
        return;
      }
      setCreateWsSidebarError(apiErrorMessage(error));
    }
  }, [
    createWorksheet,
    newSidebarClient,
    newSidebarWorkspace,
    setCreateWsSidebarError,
    setCreateWsSidebarOpen,
    setPlanUpgradeOpen,
    setPlanUpgradeReason,
  ]);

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
      return groupedWorksheets.map(([client]) => client);
    });
  }, [groupedWorksheets]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const key = PORTAL_ACTIVE_TASK_TIMER_KEY;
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
    const bump = () => {
      setTimerNow(Date.now());
      read();
    };
    read();
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) read();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") bump();
    };
    const onPageShow = () => bump();
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    const t = window.setInterval(bump, 1000);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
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

  const primaryNavFull = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/dashboard" || p === "/" },
    { href: "/tasks", label: "Productivity Centre", icon: ListTodo, match: (p: string) => p.startsWith("/tasks") },
    { href: "/approvals", label: "Approvals", icon: ShieldCheck, match: (p: string) => p.startsWith("/approvals") },
    { href: "/crm", label: "CRM", icon: Users2, match: (p: string) => p.startsWith("/crm") },
    { href: "/communicationcenter", label: "Communication Centre", icon: MessageSquare, match: (p: string) => p.startsWith("/communicationcenter") },
    { href: "/file-center", label: "File Centre", icon: FolderOpen, match: (p: string) => p.startsWith("/file-center") },
    { href: "/automation", label: "AI Automation", icon: Bot, match: (p: string) => p.startsWith("/automation") },
    { href: "/marketplace", label: "Marketplace", icon: Store, match: (p: string) => p.startsWith("/marketplace") },
  ];

  const primaryNav = isClientPortalUser
    ? primaryNavFull.filter((item) =>
      ["/dashboard", "/tasks", "/approvals", "/communicationcenter", "/file-center"].includes(
        item.href,
      ),
    )
    : primaryNavFull;

  const quickActionsFull = [
    { label: "Add Note", description: "Create a new note", href: "/communicationcenter?tab=notes" },
    { label: "Add Task", description: "Create a new task", href: "/tasks" },
    { label: "Add Entity", description: "Create a new client entity", href: "/crm/entities" },
    { label: "Send Message", description: "Open communication center", href: "/communicationcenter?tab=chat" },
    { label: "AI Automation", description: "Open the automation studio", href: "/automation" },
    { label: "Reports", description: "Export workspace snapshot", href: "/reports" },
    { label: "Plans", description: "Upgrade subscription", href: "/packages" },
    { label: "Settings", description: "Usage, notifications, CRM & task templates", href: "/settings" },
    { label: "Log out", description: "Sign out of Portal 360", href: "__logout__" },
  ];

  const quickActions = (isClientPortalUser
    ? quickActionsFull.filter(
      (a) =>
        !["Add Entity", "AI Automation", "Reports", "Plans"].includes(a.label) &&
        !a.href.startsWith("/crm"),
    )
    : quickActionsFull
  ).filter((a) => !(hideAssistantButton && a.label === "Send Message"));
  const communicationFullMode =
    pathname?.startsWith("/communicationcenter") &&
    searchParams?.get("full") === "1";

  return (
    <CallUiProvider value={{ startCall: calls.startCall }}>
      <div suppressHydrationWarning className="min-h-screen bg-gradient-to-br from-background via-muted/35 to-muted/60 text-foreground dark:from-black dark:via-neutral-950 dark:to-neutral-900">
        <GlobalTopLoader />
        {/* <InAppNotificationBanner last={lastNotif ?? null} /> */}
        <PostLoginWelcomeOverlay visible={sessionReady && pathname === "/dashboard"} />
        {/* Mobile nav drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="absolute left-0 top-0 flex h-full w-72 flex-col bg-card shadow-2xl dark:bg-neutral-900">
              <div className="flex h-14 items-center justify-between border-b border-border/60 px-4 dark:border-white/10">
                <LogoMark logoUrl={sessionCompanyLogo} companyName={sessionCompanyName || companyName} />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <XIcon className="size-4" />
                </button>
              </div>
              <nav className="flex flex-col gap-1 overflow-y-auto p-3">
                {primaryNav.map((item) => {
                  const active = item.match(pathname || "");
                  return item.href === "#" ? null : (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-[#6366F1]/10 text-[#6366F1] dark:bg-[#6366F1]/15"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground dark:hover:bg-white/5",
                      )}
                    >
                      <item.icon className="size-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-auto border-t border-border/60 p-3 dark:border-white/10">
                <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/15 p-3 dark:border-white/10">
                  <div className="size-9 shrink-0 rounded-full bg-gradient-to-br from-[#6366F1] to-violet-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{displayName || "Member"}</p>
                    <p className="truncate text-xs text-muted-foreground">{companyName || "Workspace"}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex min-h-screen">
          {!communicationFullMode ? (
            <aside
              className={cn(
                "hidden shrink-0 flex-col border-r border-border/60 bg-card/95 shadow-sm backdrop-blur-md transition-[width] duration-300 dark:border-white/10 dark:bg-neutral-900/95 md:flex",
                "h-screen sticky top-0 overflow-y-auto", // Fixed height aur scroll enable
                "scrollbar-none [ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:display-none",
                // sidebarCollapsed ? "w-[92px]" : "w-[280px] xl:w-[304px]",
                sidebarCollapsed ? "w-16" : "w-[280px] xl:w-[304px]",
              )}
            >
              {/* <div
                className={cn(
                  "flex h-14 items-center gap-3 border-b border-border/60 px-4 dark:border-white/10",
                  sidebarCollapsed ? "justify-center px-3" : "justify-between",
                )}
              >
                {!sidebarCollapsed ? (
                  <LogoMark logoUrl={sessionCompanyLogo} companyName={sessionCompanyName || companyName} />
                ) : (
                  <LogoMark className="w-8" logoUrl={sessionCompanyLogo} companyName={sessionCompanyName || companyName} />
                )}
                <button
                  type="button"
                  className="inline-flex size-8 items-center justify-center rounded-xl border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]"
                  onClick={() => setSidebarCollapsed((value) => !value)}
                  title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                  <ChevronLeft
                    className={cn(
                      "size-4 transition-transform duration-200",
                      sidebarCollapsed && "rotate-180",
                    )}
                  />
                </button>
              </div> */}

              <div
                className={cn(
                  "flex border-b border-border/60 dark:border-white/10 transition-all duration-300",
                  sidebarCollapsed
                    ? "flex-col h-24 justify-center items-center gap-3 py-3 px-0"
                    : "flex-row h-14 justify-between items-center gap-3 px-4"
                )}
              >
                {/* Logo Container */}
                <div className={cn("flex items-center justify-center", sidebarCollapsed ? "w-full" : "min-w-0")}>
                  {!sidebarCollapsed ? (
                    <LogoMark logoUrl={sessionCompanyLogo} companyName={sessionCompanyName || companyName} />
                  ) : (
                       <LogoMark className="w-18" logoUrl={sessionCompanyLogo} companyName={sessionCompanyName || companyName} />
                  )}
                </div>

                {/* Toggle Button (Jo dono states me chalega) */}
                <button
                  type="button"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-background/80 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]"
                  onClick={() => setSidebarCollapsed((value) => !value)}
                  title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                  <ChevronLeft
                    className={cn(
                      "size-4 transition-transform duration-200",
                      sidebarCollapsed && "rotate-180",
                    )}
                  />
                </button>
              </div>

              <nav className="flex flex-col gap-1 p-3">
                {primaryNav.map((item) => {
                  const active = item.match(pathname || "");
                  const inner = (
                    <>
                      <item.icon className="size-4 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                      {!sidebarCollapsed ? item.label : null}
                    </>
                  );
                  return item.href === "#" ? (
                    <button
                      key={item.label}
                      type="button"
                      className={cn(
                        "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted-foreground opacity-60",
                        sidebarCollapsed && "justify-center px-2",
                      )}
                      disabled
                      title={sidebarCollapsed ? item.label : undefined}
                    >
                      {inner}
                    </button>
                  ) : (
                    <Link
                      key={item.label}
                      href={item.href}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={cn(
                        "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/30",
                        sidebarCollapsed && "justify-center px-2",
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

              {!sidebarCollapsed ? (
                <div className="mt-1 border-t border-border/60 px-3 pt-3 dark:border-white/10">
                  <div className="flex items-center justify-between px-1 pb-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Worksheets</p>
                    <div className="flex items-center gap-0.5">
                      {!isClientPortalUser ? (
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
                  <div className="max-h-[24vh] space-y-0.5 overflow-y-auto pr-1 [scrollbar-color:rgba(0,0,0,0.15)_transparent] [scrollbar-width:thin]">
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
                  <p className="px-2 pt-2 text-[10px] text-muted-foreground">
                    Expand a group to open its worksheets.
                  </p>
                </div>
              ) : (
                <div className="mt-1 border-t border-border/60 px-2 pt-3 dark:border-white/10">
                  <button
                    type="button"
                    className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    onClick={() => router.push("/tasks")}
                    title="Open worksheets"
                  >
                    <LayoutGrid className="size-4" />
                  </button>
                </div>
              )}

              {/* <div className="mt-auto border-t border-border/60 p-3 dark:border-white/10">
                <div className="rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="px-1 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    Quick links
                  </p>
                  <div className={cn("flex gap-2", sidebarCollapsed ? "justify-center" : "flex-wrap")}> */}
              <div className={cn("mt-auto border-t border-border/60 dark:border-white/10", sidebarCollapsed ? "p-1" : "p-3")}>
                <div className={cn("rounded-xl border border-border/60 bg-muted/20 dark:border-white/10 dark:bg-white/[0.03]", sidebarCollapsed ? "p-1" : "p-2")}>
                  {!sidebarCollapsed && (
                    <p className="px-1 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                      Quick links
                    </p>
                  )}
                  <div className={cn("flex", sidebarCollapsed ? "flex-col items-center gap-1.5" : "flex-wrap gap-2")}>
                    <Link
                      href="/settings"
                      title="Settings"
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-lg border border-border/40 bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-[#6366F1]/30 hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]",
                        sidebarCollapsed && "w-9 justify-center px-0",
                      )}
                    >
                      <Settings2 className="size-4 shrink-0" />
                      {!sidebarCollapsed ? "Settings" : null}
                    </Link>
                    <Link
                      href="/notifications"
                      title="Notifications"
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-lg border border-border/40 bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-[#6366F1]/30 hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]",
                        sidebarCollapsed && "w-9 justify-center px-0",
                      )}
                    >
                      <Bell className="size-4 shrink-0" />
                      {!sidebarCollapsed ? "Notifications" : null}
                    </Link>
                    <Link
                      href="/packages"
                      title="Plans"
                      className={cn(
                        "inline-flex h-9 items-center gap-2 rounded-lg border border-border/40 bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-[#6366F1]/30 hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]",
                        sidebarCollapsed && "w-9 justify-center px-0",
                      )}
                    >
                      <Sparkles className="size-4 shrink-0" />
                      {!sidebarCollapsed ? "Plans" : null}
                    </Link>
                  </div>
                </div>
                {!hideAssistantButton ? (
                  <button
                    type="button"
                    className={cn(
                      "mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border/40 bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-[#6366F1]/30 hover:text-foreground dark:border-white/10 dark:bg-white/[0.03]",
                      sidebarCollapsed && "px-0",
                      assistantOpen && "border-[#6366F1]/35 bg-[#6366F1]/10 text-[#6366F1]",
                    )}
                    aria-pressed={assistantOpen}
                    onClick={() =>
                      setAssistantOpen((value) => {
                        const next = !value;
                        if (next) setAssistantMinimized(false);
                        return next;
                      })
                    }
                    title="Chat"
                  >
                    <MessageSquare className="size-4 shrink-0" />
                    {!sidebarCollapsed ? "Chat" : null}
                  </button>
                ) : null}
                <div
                  className={cn(
                    "mt-2 flex items-center gap-3 rounded-xl border border-border/60 bg-muted/15 p-3 dark:border-white/10",
                    sidebarCollapsed && "justify-center px-2",
                  )}
                >
                  <div className="size-9 rounded-full bg-gradient-to-br from-[#6366F1] to-violet-600" />
                  {!sidebarCollapsed ? (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{displayName || "Member"}</p>
                        <p className="truncate text-xs text-muted-foreground">{companyName || "Workspace"}</p>
                      </div>
                      <span className="size-2 shrink-0 rounded-full bg-emerald-500" title="Online" />
                    </>
                  ) : null}
                </div>
                <div
                  className={cn(
                    "flex items-center gap-2",
                    sidebarCollapsed ? "justify-center" : "justify-between",
                  )}
                >
                  <Link
                    href="/"
                    title="Help & marketing site"
                    className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/40"
                  >
                    <HelpCircle className="size-4" />
                  </Link>
                  {!sidebarCollapsed ? (
                    <span className="text-[10px] font-medium tabular-nums text-neutral-500">v2.0</span>
                  ) : null}
                </div>
              </div>
            </aside>
          ) : null}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {!communicationFullMode ? (
              <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/90 px-3 shadow-sm shadow-black/[0.04] backdrop-blur-xl dark:border-white/10 dark:bg-neutral-950/92 dark:shadow-black/25 sm:gap-4 sm:px-4">
                {/* Mobile hamburger */}
                <button
                  type="button"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden dark:border-white/10"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Open navigation"
                >
                  <Menu className="size-4" />
                </button>
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <form
                    className="group relative flex min-w-0 flex-1 items-center rounded-2xl transition-shadow duration-200 focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.18)] dark:focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.28)]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const q = headerSearch.trim();
                      router.push(q ? `/tasks?q=${encodeURIComponent(q)}` : "/tasks");
                    }}
                  >
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-[#6366F1]" />
                    <Input
                      value={headerSearch}
                      onChange={(e) => setHeaderSearch(e.target.value)}
                      className="h-10 rounded-2xl border-border/70 bg-muted/70 pl-10 text-sm shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-[#6366F1]/40 focus-visible:ring-[3px] focus-visible:ring-[#6366F1]/20 dark:border-white/10 dark:bg-white/5"
                      placeholder="Search tasks, CRM, clients, and files…"
                      title="Search workspace"
                      aria-label="Search workspace"
                    />
                  </form>
                  <div className="hidden md:block">
                    <WorkspaceUsageChip
                      open={usageMenuOpen}
                      onOpenChange={(next) => {
                        setUsageMenuOpen(next);
                        if (next) {
                          closeAllDropdowns();
                          setUsageMenuOpen(true);
                        }
                      }}
                      onUpgradeClick={() => {
                        setPlanUpgradeReason(
                          "One or more usage limits are close or full. Upgrade to continue without interruptions.",
                        );
                        setPlanUpgradeOpen(true);
                      }}
                    />
                  </div>
                </div>

                <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2" ref={quickRef}>
                  {headerExtra}
                  <div className="flex items-center gap-1.5">
                    <div className="relative" ref={notifRef}>
                      <button
                        type="button"
                        className="relative inline-flex size-10 items-center justify-center rounded-xl border border-border/60 bg-card transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10"
                        title={notifStatusTitle}
                        onClick={() => {
                          closeAllDropdowns();
                          setNotifPanelOpen(!notifPanelOpen);
                          if (!notifPanelOpen) {
                            clearNotifUnread();
                          }
                        }}
                      >
                        <Bell className="size-4 text-muted-foreground" />
                        {notificationsEnabled && notifUnread > 0 ? (
                          <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-[#6366F1] px-1 text-[10px] font-bold text-white">
                            {notifUnread > 99 ? "99+" : notifUnread}
                          </span>
                        ) : null}
                      </button>

                      {notifPanelOpen && (
                        <div className="absolute right-0 top-12 z-[999] w-80 max-h-[400px] flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-neutral-900/95 origin-top-right animate-in fade-in zoom-in-95 duration-150">
                          <div className="flex items-center justify-between border-b border-border/60 p-3 dark:border-white/10">
                            <h3 className="font-semibold text-sm">Notifications</h3>
                            <span className="text-xs text-muted-foreground">{inbox?.items?.length || 0} total</span>
                          </div>
                          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-3 py-2.5 dark:border-white/10">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground">Live notifications</p>
                              <p className="truncate text-[11px] text-muted-foreground">{notifStatusTitle}</p>
                            </div>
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
                          </div>
                          <div className="flex-1 overflow-y-auto p-1 divide-y divide-border/40 dark:divide-white/5">
                            {inbox?.items?.length ? (
                              inbox.items.map((notif: {
                                id: string;
                                type?: string | null;
                                readAt?: string | null;
                                title?: string | null;
                                body?: string | null;
                                createdAt: string;
                              }) => (
                                <div key={notif.id} className={cn("p-3 transition-colors hover:bg-muted/50 dark:hover:bg-white/5 flex gap-3", !notif.readAt && "bg-blue-50/50 dark:bg-blue-900/10")}>
                                  <div className="mt-0.5 shrink-0">
                                    {notif.type === "message" || notif.type === "reminder" ? (
                                      <MessageSquare className="size-4 text-blue-500" />
                                    ) : notif.type === "meeting" ? (
                                      <Users2 className="size-4 text-emerald-500" />
                                    ) : (
                                      <Bell className="size-4 text-amber-500" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium leading-tight text-foreground">{notif.title}</p>
                                    <p className="text-xs mt-1 text-muted-foreground line-clamp-2">{notif.body}</p>
                                    <p className="text-[10px] mt-1.5 text-muted-foreground/80">{new Date(notif.createdAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</p>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="p-8 text-center text-xs text-muted-foreground">
                                <Sparkles className="size-5 mx-auto mb-2 opacity-50" />
                                You&apos;re all caught up!
                              </div>
                            )}
                          </div>
                          <div className="flex items-center justify-end gap-2 border-t border-border/60 p-2 dark:border-white/10">
                            <Link href="/notifications" onClick={() => setNotifPanelOpen(false)} className="text-[11px] font-medium text-[#6366F1] hover:underline">
                              Open page
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={cn(
                      "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-card px-2 transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10",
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
                                  window.localStorage.removeItem(PORTAL_ACTIVE_TASK_TIMER_KEY);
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
                      className="h-10 gap-1 rounded-xl border-border/70 bg-card dark:bg-neutral-900"
                      onClick={() => {
                        closeAllDropdowns();
                        setQuickOpen((v) => !v);
                      }}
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
                        "flex items-center gap-2 rounded-2xl border border-border/60 bg-card px-2 py-1 transition-colors hover:bg-muted dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10",
                        profileMenuOpen && "ring-2 ring-[#6366F1]/30",
                      )}
                      onClick={() => {
                        closeAllDropdowns();
                        setProfileMenuOpen((v) => !v);
                      }}
                      aria-expanded={profileMenuOpen}
                      aria-haspopup="menu"
                    >
                      <div className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#6366F1] to-indigo-600 text-[10px] font-bold text-white">
                        {profileImage ? (
                          <Image
                            src={profileImage}
                            alt={`${displayName || "Portal"} profile`}
                            width={32}
                            height={32}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          (displayName || "P").slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <div className="pr-1 text-left">
                        <p className="text-xs font-semibold leading-tight">{displayName || "Portal"}</p>
                        <p className="text-[10px] text-muted-foreground">{workspaceDisplayName}</p>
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
                        <Link
                          href="/settings"
                          className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted dark:hover:bg-white/10"
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          Settings
                        </Link>
                        {!isClientPortalUser ? (
                          <Link
                            href="/packages"
                            className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted dark:hover:bg-white/10"
                            onClick={() => setProfileMenuOpen(false)}
                          >
                            Plans & Storage
                          </Link>
                        ) : null}
                        <Link
                          href="/reports"
                          className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted dark:hover:bg-white/10"
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          Reports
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
            ) : null}

            <main
              className={cn(
                "relative flex-1 h-screen",
                pathname?.startsWith("/communicationcenter")
                  ? "flex min-h-0 flex-col overflow-hidden"
                  : pathname?.startsWith("/automation")
                    ? "flex min-h-0 flex-col overflow-hidden"
                    : "overflow-x-hidden overflow-y-auto pb-12",
              )}
            >
              {pathname?.startsWith("/communicationcenter") ? (
                <div
                  className={cn(
                    "flex h-full w-full min-w-0 flex-1",
                    communicationFullMode && "max-w-none",
                  )}
                >
                  {children}
                </div>
              ) : pathname?.startsWith("/automation") ? (
                <div className="flex h-full w-full min-w-0 flex-1 overflow-hidden">
                  {children}
                </div>
              ) : (
                <div className="w-full px-4 py-5 sm:px-6 lg:px-8">
                  {children}
                </div>
              )}
            </main>
            {/* Assistant z-40: below CRM/dialog overlays (z-50) so modal footers stay clickable. */}
            {!hideAssistantButton ? (
              <div
                className={cn(
                  "pointer-events-none fixed z-40 flex flex-col-reverse items-end gap-2",
                  pathname?.startsWith("/communicationcenter")
                    ? "bottom-28 right-4 sm:bottom-32 sm:right-6"
                    : "bottom-4 right-4 sm:bottom-6 sm:right-6",
                )}
              >
                <div className="pointer-events-auto">
                  <AiAssistantToggle
                    open={assistantOpen}
                    onClick={() => {
                      setAssistantOpen((v) => !v);
                      if (!assistantOpen) setAssistantMinimized(false);
                    }}
                  />
                </div>
                <AiAssistantDrawer
                  open={assistantOpen}
                  minimized={assistantMinimized}
                  onClose={() => {
                    setAssistantOpen(false);
                    setAssistantMinimized(false);
                  }}
                  onMinimize={() => setAssistantMinimized((m) => !m)}
                  context={resolvedAiContext}
                />
              </div>
            ) : null}
            <CrmModalShell
              open={createWsSidebarOpen}
              onClose={() => {
                setCreateWsSidebarOpen(false);
                setCreateWsSidebarError(null);
              }}
              title="Create worksheet"
              subtitle="Review your workspace, then pick a client label and worksheet name"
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
                    onClick={() => void handleCreateWorksheetSidebar()}
                  >
                    {createWorksheet.isPending ? "Creating…" : "Create"}
                  </Button>
                </div>
              }
            >
              <div className="space-y-3">
                <div className="rounded-2xl border border-border/60 bg-muted/30 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Workspace branding
                  </p>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/60 bg-background shadow-sm dark:border-white/10">
                      {sessionCompanyLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element -- tenant URLs may be arbitrary hosts
                        <img
                          src={sessionCompanyLogo}
                          alt=""
                          className="size-16 object-contain p-1"
                        />
                      ) : (
                        <span className="flex size-16 items-center justify-center text-muted-foreground">
                          <Building2 className="size-7" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-sm font-semibold text-foreground dark:text-white">{workspaceDisplayName}</p>
                      {canManageWorkspaceBranding ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              className="max-w-full sm:max-w-xs rounded-xl"
                              value={workspaceNameDraft}
                              onChange={(e) => setWorkspaceNameDraft(e.target.value)}
                              placeholder="Workspace / company name"
                              disabled={workspaceBrandingBusy}
                            />
                            <Button
                              type="button"
                              size="sm"
                              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                              disabled={
                                workspaceBrandingBusy ||
                                !workspaceNameDraft.trim() ||
                                workspaceNameDraft.trim() === (sessionCompanyName ?? companyName ?? "").trim()
                              }
                              onClick={() => void persistWorkspaceName()}
                            >
                              {workspaceBrandingBusy ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                "Save name"
                              )}
                            </Button>
                          </div>
                          <input
                            ref={logoFileRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const input = e.currentTarget;
                              const file = input.files?.[0];
                              void onWorkspaceLogoFile(file).finally(() => {
                                input.value = "";
                              });
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-xl gap-1.5"
                            disabled={workspaceBrandingBusy}
                            onClick={() => logoFileRef.current?.click()}
                          >
                            {workspaceBrandingBusy ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Upload className="size-3.5" />
                            )}
                            Upload logo
                          </Button>
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Only the workspace owner can change the organization name and logo.{" "}
                          <Link
                            href="/settings?tab=usage"
                            className="font-medium text-[#6366F1] underline-offset-2 hover:underline"
                            onClick={() => setCreateWsSidebarOpen(false)}
                          >
                            Settings
                          </Link>{" "}
                          and{" "}
                          <Link
                            href="/file-center"
                            className="font-medium text-[#6366F1] underline-offset-2 hover:underline"
                            onClick={() => setCreateWsSidebarOpen(false)}
                          >
                            File Center
                          </Link>{" "}
                          have more workspace tools for owners.
                        </p>
                      )}
                      {workspaceBrandingErr ? (
                        <p className="text-xs text-destructive">{workspaceBrandingErr}</p>
                      ) : null}
                    </div>
                  </div>
                </div>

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
                {createWsSidebarError ? (
                  <p className="text-xs text-destructive">{createWsSidebarError}</p>
                ) : createWorksheet.isError ? (
                  <p className="text-xs text-destructive">
                    {(createWorksheet.error as Error | undefined)?.message ?? "Could not create worksheet."}
                  </p>
                ) : null}
              </div>
            </CrmModalShell>
          </div>
        </div>
      </div>
      <PlanUpgradeModal
        open={planUpgradeOpen}
        onClose={() => {
          setPlanUpgradeOpen(false);
          setPlanUpgradeReason(null);
        }}
        reason={planUpgradeReason}
      />
      <CallOverlay
        incoming={calls.incoming}
        phase={calls.phase}
        ringingPeerName={calls.outgoingPeerLabel}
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
