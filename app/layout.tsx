import type { Metadata } from "next";
import { Sora, Roboto } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { ChunkLoadRecovery } from "@/components/system/ChunkLoadRecovery";

/* ── Sora: Primary typeface — headings, titles, section headers ── */
const sora = Sora({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});

/* ── Roboto: Secondary typeface — body, subheadings, UI labels, forms ── */
const roboto = Roboto({
  subsets: ["latin"],
  weight: ["300", "400", "500", "700"],
  variable: "--font-roboto",
  display: "swap",
});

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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sora.variable} ${roboto.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-background">
        <ChunkLoadRecovery />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
