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
    isPlanLimitError(error) &&
    (message.includes("max worksheets") || message.includes("worksheets"))
  );
}

export function isClientRecordLimitError(error: unknown): boolean {
  const message = apiErrorMessage(error).toLowerCase();
  return (
    isPlanLimitError(error) &&
    (message.includes("client workspaces") || message.includes("max workspaces"))
  );
}

