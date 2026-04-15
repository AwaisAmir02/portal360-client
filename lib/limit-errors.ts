import { apiErrorMessage } from "@/lib/api-client";

export function isWorksheetLimitError(error: unknown): boolean {
  const message = apiErrorMessage(error).toLowerCase();
  return (
    message.includes("plan limit exceeded") &&
    (message.includes("max worksheets") || message.includes("worksheets"))
  );
}

