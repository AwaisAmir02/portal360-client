/** Live customer portal. */
export const PROD_TENANT_PORTAL_ORIGIN = "https://au1.portal360.ai";

/** Live main Nest API — tenant backend rewrites + sockets. */
export const PROD_MAIN_API_ORIGIN =
  "https://portal360v2backend-chhyc3dccdcug6d9.australiaeast-01.azurewebsites.net";

/** Nest API origin for SSR rewrites and Socket.IO. */
export function resolveMainApiOrigin(): string {
  if (process.env.NODE_ENV === "production") {
    return PROD_MAIN_API_ORIGIN;
  }

  const raw =
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_BACKEND_URL?.trim() ||
    process.env.BACKEND_URL?.trim() ||
    "";
  const trimmed = raw.replace(/\/+$/, "");
  if (trimmed) return trimmed;
  return "http://127.0.0.1:8080";
}
