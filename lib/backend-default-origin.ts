/**
 * Nest API origin for SSR, sockets, and `next.config` rewrites.
 * Set `NEXT_PUBLIC_BACKEND_URL` in `.env.local` to match `portal360-backend` `PORT`.
 * Default `3001`: Next.js usually runs on `3000`, so the API is typically on `3001` locally.
 */
export function resolveBackendOrigin(): string {
  const raw =
    (typeof process !== "undefined" &&
      (process.env.BACKEND_URL ||
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        process.env.NEXT_PUBLIC_API_BASE_URL)) ||
    "";
  const trimmed = raw.replace(/\/$/, "");
  if (trimmed) return trimmed;
  if (process.env.NODE_ENV === "production") {
    return "https://portal360v2backend-chhyc3dccdcug6d9.australiaeast-01.azurewebsites.net";
  }
  return "https://portal360v2backend-chhyc3dccdcug6d9.australiaeast-01.azurewebsites.net";
}

/** Cached default for modules that need a string constant (same resolution as {@link resolveBackendOrigin}). */
export const DEFAULT_BACKEND_ORIGIN = resolveBackendOrigin();
