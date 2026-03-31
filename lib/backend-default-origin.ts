/**
 * Nest API origin for SSR, sockets, and `next.config` rewrites.
 * Set `NEXT_PUBLIC_BACKEND_URL` in `.env.local` to match `portal360-backend` `PORT`.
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
  return "http://127.0.0.1:3001";
}

/** Cached default for modules that need a string constant (same resolution as {@link resolveBackendOrigin}). */
export const DEFAULT_BACKEND_ORIGIN = resolveBackendOrigin();
