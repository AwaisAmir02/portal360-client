import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

import { resolveBackendOrigin } from "./lib/backend-default-origin";
import { SIMPLE_ICONS_VERSION } from "./lib/simple-icon-cdn";

/** Absolute app root — must match `portal360_web` so Turbopack does not resolve from `~/` or `Documents/tussle`. */
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

const nm = (pkg: string) => path.join(projectRoot, "node_modules", pkg);

const backend = resolveBackendOrigin();

const nextConfig: NextConfig = {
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
