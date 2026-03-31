import { DEFAULT_BACKEND_ORIGIN } from "@/lib/backend-default-origin";

export type ApiError = {
  message: string;
  status?: number;
  details?: unknown;
};

/** Milliseconds before `fetch` is aborted so React Query does not pend forever. */
const DEFAULT_FETCH_TIMEOUT_MS = 45_000;

const DEFAULT_API_BASE_URL = DEFAULT_BACKEND_ORIGIN;
const ACCESS_TOKEN_KEY = "portal360-access-token";

function getAccessToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    return token || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Base URL for REST calls.
 * - In the browser, always use same-origin (empty string) so `fetch("/api/...")` hits Next and is rewritten to the backend
 *   (see `next.config.ts`). Avoids CORS and wrong-port issues when `NEXT_PUBLIC_BACKEND_URL` is set for rewrites/sockets only.
 * - On the server (SSR), use env or localhost.
 */
function getApiBaseUrl() {
  if (typeof window !== "undefined") return "";
  const fromEnv =
    (typeof process !== "undefined" &&
      (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_BACKEND_URL)) ||
    "";
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return DEFAULT_API_BASE_URL;
}

function toAbsoluteUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = getApiBaseUrl();
  // If caller passes `/api/...` keep it as is.
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}

async function parseJsonSafe(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isAbortError(e: unknown): boolean {
  return (
    e instanceof DOMException && e.name === "AbortError"
  ) || (e instanceof Error && e.name === "AbortError");
}

function mapFetchFailure(e: unknown): ApiError {
  if (isAbortError(e)) {
    return {
      message:
        "Request timed out. Confirm the API is running and NEXT_PUBLIC_API_BASE_URL matches it.",
      status: 408,
      details: e,
    };
  }
  if (e instanceof TypeError) {
    return {
      message:
        "Network error — check your connection and that the backend URL is correct.",
      status: 0,
      details: e,
    };
  }
  return {
    message: e instanceof Error ? e.message : String(e),
    status: undefined,
    details: e,
  };
}

/** Human-readable string for API / validation payloads (Nest may send objects or arrays). */
function normalizeMessagePart(m: unknown): string | undefined {
  if (m == null) return undefined;
  if (typeof m === "string") {
    const t = m.trim();
    return t.length ? t : undefined;
  }
  if (Array.isArray(m)) {
    const parts = m.map((x) => normalizeMessagePart(x) ?? String(x)).filter(Boolean);
    return parts.length ? parts.join("; ") : undefined;
  }
  if (typeof m === "object") {
    const o = m as Record<string, unknown>;
    if (typeof o.message === "string" || Array.isArray(o.message)) {
      return normalizeMessagePart(o.message);
    }
    try {
      return JSON.stringify(m);
    } catch {
      return String(m);
    }
  }
  return String(m);
}

export function apiErrorMessage(e: unknown): string {
  if (e == null) return "Something went wrong";
  if (e instanceof Error && e.message.trim()) return e.message;
  if (typeof e === "object" && e !== null && "message" in e) {
    const m = normalizeMessagePart((e as { message: unknown }).message);
    if (m) return m;
  }
  if (typeof e === "object" && e !== null && "details" in e) {
    const d = normalizeMessagePart((e as { details: unknown }).details);
    if (d && d !== "{}") return d;
  }
  if (e instanceof Error) return e.message;
  if (typeof e === "object") {
    const s = normalizeMessagePart(e);
    if (s && s !== "{}") return s;
  }
  return String(e);
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  const token = getAccessToken();
  let res: Response;
  try {
    res = await fetch(toAbsoluteUrl(path), {
      ...init,
      credentials: "include",
      signal: init.signal ?? AbortSignal.timeout(DEFAULT_FETCH_TIMEOUT_MS),
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch (e) {
    throw mapFetchFailure(e);
  }

  if (!res.ok) {
    const data = await parseJsonSafe(res);
    const raw = data && (data as { message?: unknown; error?: unknown }).message != null
      ? (data as { message: unknown }).message
      : data && (data as { error?: unknown }).error != null
        ? (data as { error: unknown }).error
        : "Request failed";
    const message = normalizeMessagePart(raw) ?? "Request failed";
    throw {
      message,
      status: res.status,
      details: data,
    } satisfies ApiError;
  }

  const data = await parseJsonSafe(res);
  return data as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return requestJson<T>(path, { method: "GET" });
}

export async function apiPost<T, B = unknown>(
  path: string,
  body: B,
): Promise<T> {
  return requestJson<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function apiPatch<T, B = unknown>(
  path: string,
  body: B,
): Promise<T> {
  return requestJson<T>(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function apiDelete<T>(path: string): Promise<T> {
  return requestJson<T>(path, { method: "DELETE" });
}
