const KNOWN_ERRORS: Record<string, string> = {
  missing_code_or_state:
    "The authorization request was incomplete. Please try connecting again.",
  invalid_grant:
    "Your authorization has expired or was already used. Please reconnect to continue.",
  access_denied:
    "You cancelled or denied access to Xero. Please try connecting again when ready.",
  token_expired:
    "Your Xero session has expired. Please reconnect to continue syncing data.",
  xero_callback_failed:
    "Xero was unable to complete the authorization. Please try again.",
  invalid_client:
    "There is a configuration issue with the Xero connection. Please contact support.",
  invalid_scope:
    "The required Xero permissions were not granted. Please reconnect and accept all requested scopes.",
  unauthorized_client:
    "This application is not authorized to connect to Xero. Please contact support.",
  server_error:
    "Xero encountered a server error. Please wait a moment and try again.",
  temporarily_unavailable:
    "Xero is temporarily unavailable. Please try again in a few minutes.",
  unsupported_response_type:
    "The Xero authorization request was malformed. Please try connecting again.",
};

/**
 * Converts a raw OAuth error string (from URL params or backend message) into
 * a user-friendly sentence. Never exposes raw JSON, stack traces, or HTTP codes.
 */
export function friendlyXeroError(raw: string | null | undefined): string {
  if (!raw) return "Connection failed. Please try connecting again.";

  const decoded = (() => {
    try {
      return decodeURIComponent(raw).trim();
    } catch {
      return raw.trim();
    }
  })();

  // Exact match on known error codes
  if (KNOWN_ERRORS[decoded]) return KNOWN_ERRORS[decoded];

  // Substring match (handles "Xero callback failed (400): invalid_grant" etc.)
  for (const [key, msg] of Object.entries(KNOWN_ERRORS)) {
    if (decoded.toLowerCase().includes(key)) return msg;
  }

  // Strip raw JSON blobs, HTTP status codes, and stack traces — keep first clean sentence
  const stripped = decoded
    .replace(/\{[\s\S]*?\}/g, "")   // remove JSON objects
    .replace(/\[[\s\S]*?\]/g, "")   // remove JSON arrays
    .replace(/\(\d{3}\)/g, "")       // remove (400), (500) etc.
    .replace(/\n[\s\S]*/g, "")       // keep only first line
    .replace(/\s+/g, " ")
    .trim();

  if (stripped.length > 5 && stripped.length < 200) return stripped;

  return "An unexpected error occurred while connecting to Xero. Please try again.";
}
