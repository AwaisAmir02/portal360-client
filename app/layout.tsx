import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: {
    default: "Portal 360",
    template: "%s · Portal 360",
  },
  description:
    "Workspace for tasks, CRM, communication, files, and team collaboration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning className="min-h-screen bg-background">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
