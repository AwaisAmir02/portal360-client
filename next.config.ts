import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

/** Inlined for Azure runtime — deploy package may omit `./lib` (only `.next` + config). */
const SIMPLE_ICONS_VERSION = "11.14.0";
const PROD_MAIN_API_ORIGIN =
  "https://portal360v2backend-chhyc3dccdcug6d9.australiaeast-01.azurewebsites.net";

function resolveBackendOrigin(): string {
  if (process.env.NODE_ENV === "production") {
    return PROD_MAIN_API_ORIGIN;
  }
  const raw =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.BACKEND_URL ||
    "";
  const trimmed = raw.replace(/\/$/, "");
  if (trimmed) return trimmed;
  return "http://127.0.0.1:8080";
}

/** Absolute app root — must match `portal360_web` so Turbopack does not resolve from `~/` or `Documents/tussle`. */
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

const nm = (pkg: string) => path.join(projectRoot, "node_modules", pkg);

const backend = resolveBackendOrigin();

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "framer-motion",
      "@heroui/react",
      "date-fns",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.jsdelivr.net",
        pathname: `/npm/simple-icons@${SIMPLE_ICONS_VERSION}/icons/**`,
      },
    ],
  },
  /** Monorepo / stray lockfiles: keep tracing & imports anchored to this app. */
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
    resolveAlias: {
      tailwindcss: nm("tailwindcss"),
      "@tailwindcss/postcss": nm("@tailwindcss/postcss"),
      "tw-animate-css": nm("tw-animate-css"),
      shadcn: nm("shadcn"),
    },
  },
  /** Proxy `/api/*` to Nest so the browser can call same-origin `/api/...` (no CORS issues in dev). */
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backend}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
