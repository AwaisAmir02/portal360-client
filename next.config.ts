import type { NextConfig } from "next";

import { resolveBackendOrigin } from "./lib/backend-default-origin";

const backend = resolveBackendOrigin();

const nextConfig: NextConfig = {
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
