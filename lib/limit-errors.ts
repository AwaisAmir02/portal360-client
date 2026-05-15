import { apiErrorMessage } from "@/lib/api-client";

export function isPlanLimitError(error: unknown): boolean {
  const msg = apiErrorMessage(error).toLowerCase();
  return (
    msg.includes("plan limit exceeded") ||
    msg.includes("storage limit reached") ||
    msg.includes("subscription is not active") ||
    msg.includes("no subscription for this workspace")
  );
}

export function isWorksheetLimitError(error: unknown): boolean {
  const message = apiErrorMessage(error).toLowerCase();
  return (
    message.includes("plan limit exceeded") &&
    (message.includes("max workspaces") || message.includes("workspaces"))
  );
}

