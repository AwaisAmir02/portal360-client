/** Paths that do not require a portal session (marketing + auth entry). */
const PUBLIC_EXACT = new Set([
  "/",
  "/sign-in",
  "/get-started",
  "/forgot-password",
  "/reset-password",
  "/help",
  "/contact",
  "/privacy-policy",
  "/security",
]);

const PUBLIC_PREFIXES = [
  "/solutions",
  "/features",
  "/auth/",
] as const;

export function isPublicAppPath(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
