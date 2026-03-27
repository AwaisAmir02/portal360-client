"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  Cloud,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  Timer,
  Upload,
  Users2,
} from "lucide-react";

const accent = "bg-[#6366F1] text-white";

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

const workspaceEntities = [
  "Jennifer Copeland",
  "Hidayat samK",
  "Entity 1",
  "Entity 2",
  "Operations hub",
];

export function PortalAppShell({ children, displayName, companyName, headerExtra }: PortalAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [quickOpen, setQuickOpen] = React.useState(false);
  const quickRef = React.useRef<HTMLDivElement>(null);
  const [workspaceList, setWorkspaceList] = React.useState<string[]>(workspaceEntities);
  const [dragWorkspace, setDragWorkspace] = React.useState<string | null>(null);

  React.useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!quickRef.current?.contains(e.target as Node)) setQuickOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem("portal360.sidebar.workspace-order");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed) && parsed.length > 0) setWorkspaceList(parsed);
    } catch {
      // ignore corrupted saved order
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("portal360.sidebar.workspace-order", JSON.stringify(workspaceList));
  }, [workspaceList]);

  const isTasks = pathname?.startsWith("/tasks");
  const isApprovals = pathname?.startsWith("/approvals");
  const isCrm = pathname?.startsWith("/crm");
  const isCommunication = pathname?.startsWith("/communicationcenter");
  const isDashboard = pathname === "/dashboard" || pathname === "/";

  const primaryNav = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: (p: string) => p === "/dashboard" || p === "/" },
    { href: "/tasks", label: "Tasks", icon: ListTodo, match: (p: string) => p.startsWith("/tasks") },
    { href: "/crm", label: "CRM", icon: Users2, match: (p: string) => p.startsWith("/crm") },
    { href: "/communicationcenter", label: "Communication", icon: MessageSquare, match: (p: string) => p.startsWith("/communicationcenter") },
    { href: "#", label: "Reports", icon: BarChart3, match: () => false },
    { href: "/approvals", label: "Approvals", icon: Check, match: (p: string) => p.startsWith("/approvals") },
    { href: "#", label: "Pi-Intelligence", icon: Sparkles, match: () => false },
  ];

  const miniRail = [
    { href: "/dashboard", label: "Home", icon: LayoutGrid, active: isDashboard },
    { href: "/tasks", label: "Tasks", icon: ListTodo, active: isTasks },
    { href: "/crm", label: "CRM", icon: Users2, active: isCrm },
    { href: "/communicationcenter", label: "Communication", icon: MessageSquare, active: isCommunication },
    { href: "/approvals", label: "Documents", icon: FileText, active: isApprovals },
    { href: "#", label: "Cloud", icon: Cloud, active: false },
    { href: "#", label: "Notifications", icon: Bell, active: false },
    { href: "#", label: "Settings", icon: Settings, active: false },
  ];
  const quickActions = [
    { label: "Add Note", description: "Create a new note", href: "/communicationcenter?tab=notes" },
    { label: "Add Task", description: "Create a new task", href: "/tasks" },
    { label: "Add Client", description: "Create a new client", href: "/crm?tab=clients" },
    { label: "Add Lead", description: "Add a new lead", href: "/crm?tab=leads" },
    { label: "Send Message", description: "Open communication center", href: "/communicationcenter?tab=chat" },
    { label: "Approvals", description: "Open approvals", href: "/approvals" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f1f5] via-[#f4f5f8] to-[#eceef7] text-foreground dark:from-neutral-950 dark:via-neutral-950 dark:to-neutral-900">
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
            <button
              type="button"
              title="Help"
              className="flex size-10 items-center justify-center rounded-xl text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/40"
            >
              <HelpCircle className="size-[18px]" />
            </button>
            <div
              className="size-9 rounded-full bg-gradient-to-br from-[#6366F1] to-indigo-600 ring-2 ring-white/25 shadow-md"
              title={displayName}
            />
            <span className="text-[9px] font-medium tabular-nums text-neutral-500">v1.0.1</span>
          </div>
        </aside>

        <aside className="hidden w-[272px] shrink-0 flex-col border-r border-border/60 bg-white/90 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-900/95 lg:flex">
          <div className="flex h-14 items-center gap-2 border-b border-border/60 px-4 dark:border-white/10">
            <LogoMark />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Portal 360</p>
              <p className="truncate text-xs text-muted-foreground">Workspace</p>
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
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Favorite projects</p>
              <div className="flex items-center gap-0.5">
                <button type="button" className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted" title="Add">
                  <Plus className="size-4" />
                </button>
                <button type="button" className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted" title="Search">
                  <Search className="size-4" />
                </button>
              </div>
            </div>
            <div className="max-h-[40vh] space-y-0.5 overflow-y-auto pr-1 [scrollbar-color:rgba(0,0,0,0.15)_transparent] [scrollbar-width:thin]">
              {workspaceList.map((name) => (
                <button
                  key={name}
                  type="button"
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
                  className="group flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
                >
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <ChevronDown className="size-4 shrink-0 opacity-40" />
                </button>
              ))}
            </div>
            <p className="px-2 pt-2 text-[10px] text-muted-foreground">Drag clients to reorder your menu.</p>
          </div>

          <div className="mt-auto space-y-2 border-t border-border/60 p-3 dark:border-white/10">
            <div className="rounded-xl border border-border/60 bg-gradient-to-br from-muted/50 to-muted/20 p-3 text-xs shadow-inner dark:border-white/10 dark:from-white/5 dark:to-transparent">
              <p className="font-semibold text-foreground dark:text-white">Need more seats?</p>
              <p className="mt-1 text-muted-foreground">Upgrade your Portal 360 plan.</p>
              <Button size="sm" className={cn("mt-3 w-full rounded-lg shadow-md transition hover:brightness-105", accent)}>
                View plans
              </Button>
            </div>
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

        <div className="flex min-w-0 flex-1 flex-col">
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
                className="h-10 rounded-2xl border-border/70 bg-[#F3F4F6] pl-10 text-sm shadow-none transition-colors placeholder:text-muted-foreground focus-visible:border-[#6366F1]/40 focus-visible:ring-0 dark:border-white/10 dark:bg-white/5"
                placeholder="Search tasks, clients, and files…"
              />
            </div>

            <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2" ref={quickRef}>
              {headerExtra}
              <button
                type="button"
                className="inline-flex size-10 items-center justify-center rounded-xl border border-border/60 bg-white transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10"
                title="Upload"
              >
                <Upload className="size-4 text-muted-foreground" />
              </button>
              <button
                type="button"
                className="inline-flex size-10 items-center justify-center rounded-xl border border-border/60 bg-white transition-colors hover:bg-muted hover:shadow-sm dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/10"
                title="Time tracking"
              >
                <Timer className="size-4 text-muted-foreground" />
              </button>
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

              <div className="hidden items-center gap-2 rounded-2xl border border-border/60 bg-white px-2 py-1 sm:flex dark:border-white/10 dark:bg-neutral-900">
                <div className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-indigo-600 text-[10px] font-bold text-white">
                  {(displayName || "P").slice(0, 1).toUpperCase()}
                </div>
                <div className="pr-1">
                  <p className="text-xs font-semibold leading-tight">Portal</p>
                  <p className="text-[10px] text-muted-foreground">Pro</p>
                </div>
              </div>

              <ThemeToggle className="!size-10 !rounded-xl !shadow-none" />
            </div>
          </header>

          <main className="relative flex-1 overflow-auto pb-10">{children}</main>

          <button
            type="button"
            className="fixed bottom-6 right-6 z-40 flex size-12 items-center justify-center rounded-full bg-[#6366F1] text-white shadow-xl shadow-[#6366F1]/40 ring-4 ring-[#6366F1]/20 transition-all duration-200 hover:scale-105 hover:bg-[#5558E3] hover:ring-[#6366F1]/35 active:scale-95 dark:shadow-black/50"
            title="Portal assistant"
          >
            <Sparkles className="size-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
