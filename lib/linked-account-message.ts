/** Shown when user tries Xero but email is registered with another method. */
export function linkedAccountAuthMessage(
  provider: string | null | undefined,
): string {
  const p = provider?.trim().toUpperCase();
  if (p === "GOOGLE") {
    return "This email is already linked to Google. Use Continue with Google to sign in.";
  }
  if (p === "EMAIL") {
    return "This email is already registered. Sign in with your email and password.";
  }
  if (p === "XERO") {
    return "This email is already linked to Xero. Use Continue with Xero to sign in.";
  }
  return "This email is already registered. Sign in with your existing method.";
}
