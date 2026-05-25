import type { PortalSessionPayload } from "@/hooks/use-portal-session";

export type PasswordRotationStatus = {
  /** True when the change-password modal should be shown immediately. */
  mustChangePassword: boolean;
  /** Days remaining before the next forced rotation; 0 when overdue. */
  daysRemaining: number;
  /** Email of the user (for display in the modal). */
  email?: string;
};

export function passwordRotationFromSession(
  data: PortalSessionPayload | undefined,
): PasswordRotationStatus {
  const user = (data?.userRes?.data ?? {}) as Record<string, unknown>;
  const mustChangePassword = user.mustChangePassword === true;
  const rawDays = user.passwordDaysRemaining;
  const daysRemaining =
    typeof rawDays === "number" && Number.isFinite(rawDays) && rawDays >= 0
      ? Math.floor(rawDays)
      : 0;
  const email = typeof user.email === "string" ? user.email : undefined;
  return { mustChangePassword, daysRemaining, email };
}
