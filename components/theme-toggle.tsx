"use client";

import { Eye, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

type ThemeToggleProps = {
  className?: string;
};

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <span
        className={cn("inline-flex size-9 items-center justify-center", className)}
        aria-hidden
      />
    );
  }

  const currentTheme = theme === "system" ? resolvedTheme ?? "light" : theme ?? resolvedTheme ?? "light";
  const nextTheme =
    currentTheme === "light"
      ? "eye"
      : currentTheme === "eye"
        ? "dark"
        : "light";
  const Icon =
    currentTheme === "dark"
      ? Moon
      : currentTheme === "eye"
        ? Eye
        : Sun;
  const label =
    currentTheme === "dark"
      ? "Dark mode"
      : currentTheme === "eye"
        ? "Eye comfort mode"
        : "Light mode";

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition hover:bg-muted",
        className,
      )}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Current: ${label}. Click to switch.`}
    >
      <Icon className="size-4" />
    </button>
  );
}
