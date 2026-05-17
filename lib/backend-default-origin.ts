/**
 * Nest API origin for SSR, sockets, and `next.config` rewrites.
 * Set `NEXT_PUBLIC_BACKEND_URL` in `.env.local` to match `portal360-backend` `PORT`.
 * Default `8080`: Next.js usually runs on `3000`, so the API is typically on `8080` locally.
 */
export function resolveBackendOrigin(): string {
  // Prefer NEXT_PUBLIC_API_BASE_URL — tenant portal API. Some Azure configs mistakenly set
  // NEXT_PUBLIC_BACKEND_URL to the admin API; API_BASE_URL is the reliable tenant target.
  const raw =
    (typeof process !== "undefined" &&
      (process.env.NEXT_PUBLIC_API_BASE_URL ||
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        process.env.BACKEND_URL)) ||
    "";
  const trimmed = raw.replace(/\/$/, "");
  if (trimmed) return trimmed;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Set BACKEND_URL, NEXT_PUBLIC_BACKEND_URL, or NEXT_PUBLIC_API_BASE_URL for portal360_web (rewrites + SSR). See .env.example."
    );
  }
  return "http://127.0.0.1:8080";
}

/** Cached default for modules that need a string constant (same resolution as {@link resolveBackendOrigin}). */
export const DEFAULT_BACKEND_ORIGIN = resolveBackendOrigin();
