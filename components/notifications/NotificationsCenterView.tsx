"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNotificationInbox } from "@/hooks/use-notifications-socket";
import { cn } from "@/lib/utils";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function NotificationsCenterView() {
  const {
    inbox,
    unread,
    last,
    clearUnread,
    notificationsEnabled,
    setNotificationsEnabled,
    socketStatus,
  } = useNotificationInbox();

  const items = inbox?.items ?? [];
  const total = items.length;
  const latestLabel =
    last?.title?.trim() || items[0]?.title || "No recent notification";

  return (
    <div className="w-full max-w-[1200px] space-y-5 p-4 md:p-6 lg:p-8">
      {/* <Card className="overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-white via-[#6366F1]/[0.05] to-[#6366F1]/[0.10] shadow-lg shadow-[#6366F1]/10 dark:border-white/10 dark:from-neutral-950 dark:via-[#6366F1]/10 dark:to-neutral-900">
        <CardContent className="grid gap-4 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#6366F1]">
              Notification inbox
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl dark:text-white">
              Dedicated alerts, separate from chat
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              This page is for alerts only. Communication Center handles messages, calls, and shared workspace activity;
              this inbox keeps notifications clean and separate.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-2xl border border-border/60 bg-background/80 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-xs text-muted-foreground">Unread</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#6366F1]">{unread}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/80 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground dark:text-white">{total}</p>
            </div>
          </div>
        </CardContent>
      </Card> */}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
          onClick={() => void clearUnread()}
        >
          <CheckCheck className="mr-2 size-4" />
          Mark all read
        </Button>
        <span
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium",
            notificationsEnabled
              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-border/60 bg-muted text-muted-foreground dark:border-white/10",
          )}
        >
          {notificationsEnabled
            ? "Live notifications on"
            : "Live notifications off"}
        </span>
        {/* <span className="rounded-full border border-border/60 bg-muted px-3 py-1 text-xs text-muted-foreground dark:border-white/10">
          {socketStatus === "connected"
            ? "Connected"
            : socketStatus === "connecting"
              ? "Connecting"
              : socketStatus === "error"
                ? "Connection error"
                : "Disconnected"}
        </span> */}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <Card className="rounded-3xl border border-border/70 bg-card/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Inbox</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {items.length > 0 ? (
              items.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border px-4 py-3 transition-colors",
                    item.readAt
                      ? "border-border/50 bg-background/70 dark:border-white/10 dark:bg-white/[0.03]"
                      : "border-[#6366F1]/25 bg-[#6366F1]/[0.05] dark:border-[#6366F1]/35",
                  )}
                >
                  <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                    <Bell className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground dark:text-white">
                        {item.title}
                      </p>
                      {!item.readAt ? (
                        <span className="rounded-full border border-[#6366F1]/25 bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#6366F1]">
                          New
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.body}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="rounded-full border border-border/50 px-2 py-0.5 dark:border-white/10">
                        {item.event}
                      </span>
                      <span>{formatDate(item.createdAt)}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/60 px-4 py-12 text-center text-sm text-muted-foreground dark:border-white/10">
                <Sparkles className="mx-auto mb-2 size-5 opacity-50" />
                You&apos;re all caught up.
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="rounded-3xl border border-border/70 bg-card/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <div className="rounded-2xl border border-border/50 bg-muted/20 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs text-muted-foreground">Latest</p>
                <p className="mt-1 font-medium text-foreground dark:text-white">
                  {latestLabel}
                </p>
              </div>
              <div className="rounded-2xl border border-border/50 bg-muted/20 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs text-muted-foreground">Unread</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#6366F1]">
                  {unread}
                </p>
              </div>
              <div className="rounded-2xl border border-border/50 bg-muted/20 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs text-muted-foreground">Total items</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-foreground dark:text-white">
                  {total}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-border/70 bg-card/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">
                Quick links
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              <Link
                href="/dashboard"
                className="block rounded-xl border border-border/50 px-4 py-3 text-sm text-foreground hover:bg-muted dark:border-white/10 dark:hover:bg-white/[0.03]"
              >
                Dashboard
              </Link>
              <Link
                href="/communicationcenter"
                className="block rounded-xl border border-border/50 px-4 py-3 text-sm text-foreground hover:bg-muted dark:border-white/10 dark:hover:bg-white/[0.03]"
              >
                Communication Center
              </Link>
              <Link
                href="/settings"
                className="block rounded-xl border border-border/50 px-4 py-3 text-sm text-foreground hover:bg-muted dark:border-white/10 dark:hover:bg-white/[0.03]"
              >
                Settings
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
