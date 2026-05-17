"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { HeroUIProvider } from "@heroui/react";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FontPreferenceSync } from "@/components/font-preference-sync";

type ProvidersProps = {
  children: ReactNode;
};

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 300_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });
}

// ssr:false ensures no server-rendered HTML is produced for this element,
// eliminating hydration mismatches caused by browser extensions (e.g.
// Bitdefender Bank Protection, Browsec VPN) that inject `bis_skin_checked`
// attributes into <div>s between SSR output and React hydration.
const ReactQueryDevtools = dynamic(
  () =>
    import("@tanstack/react-query-devtools").then((m) => ({
      default: m.ReactQueryDevtools,
    })),
  { ssr: false },
);

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(makeQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        enableColorScheme
        disableTransitionOnChange
        themes={["light", "dark", "eye"]}
        storageKey="portal360-theme"
      >
        <FontPreferenceSync />
        <HeroUIProvider>{children}</HeroUIProvider>
      </ThemeProvider>
      {process.env.NODE_ENV === "development" ? (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
      ) : null}
    </QueryClientProvider>
  );
}
