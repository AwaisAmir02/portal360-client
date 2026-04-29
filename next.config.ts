import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

import { resolveBackendOrigin } from "./lib/backend-default-origin";

/** Absolute app root — must match `portal360_web` so Turbopack does not resolve from `~/` or `Documents/tussle`. */
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

const nm = (pkg: string) => path.join(projectRoot, "node_modules", pkg);

const backend = resolveBackendOrigin();

const nextConfig: NextConfig = {
  /** Azure ZIP Deploy: ship minimal runtime (~tens of MB) instead of full `node_modules`. */
  output: "standalone",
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
