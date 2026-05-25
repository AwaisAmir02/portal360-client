import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ChunkLoadRecovery } from "@/components/system/ChunkLoadRecovery";
import { ExtensionDomGuard } from "@/components/system/ExtensionDomGuard";
import { APP_VERSION } from "@/lib/version";

export const metadata: Metadata = {
  title: {
    default: "Portal 360",
    template: "%s · Portal 360",
  },
  description:
    "Workspace for tasks, CRM, communication, files, and team collaboration.",
  icons: {
    icon: [
      { url: "/favIcon.png", type: "image/png" },
    ],
    apple: [
      { url: "/favIcon.png", type: "image/png" },
    ],
    shortcut: "/favIcon.png",
  },
  other: {
    "app-version": APP_VERSION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head suppressHydrationWarning>
        {/* External file + suppressHydrationWarning: Bitdefender/Browsec inject attrs into inline scripts and break hydration. */}
        <script src="/strip-extension-attrs.js" suppressHydrationWarning />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-background">
        <ExtensionDomGuard />
        <ChunkLoadRecovery />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
