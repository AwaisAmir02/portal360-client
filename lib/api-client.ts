import { DEFAULT_BACKEND_ORIGIN } from "@/lib/backend-default-origin";
import { isPublicAppPath } from "@/lib/public-app-paths";

export type ApiError = {
  message: string;
  status?: number;
  details?: unknown;
};

/** Milliseconds before `fetch` is aborted so React Query does not pend forever. */
const DEFAULT_FETCH_TIMEOUT_MS = 45_000;

const DEFAULT_API_BASE_URL = DEFAULT_BACKEND_ORIGIN;
const ACCESS_TOKEN_KEY = "portal360-access-token";
const REFRESH_TOKEN_KEY = "portal360-refresh-token";

function getAccessToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    return token || undefined;
  } catch {
    return undefined;
  }
}

function getRefreshToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const token = window.localStorage.getItem(REFRESH_TOKEN_KEY);
    return token || undefined;
  } catch {
    return undefined;
  }
}

function persistTokens(accessToken?: string, refreshToken?: string) {
  if (typeof window === "undefined") return;
  try {
    if (accessToken) window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken)
      window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // ignore localStorage failures
  }
}

function removeStoredTokens() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore localStorage failures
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
      (process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
        process.env.NEXT_PUBLIC_BACKEND_URL?.trim() ||
        process.env.BACKEND_URL?.trim())) ||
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

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefreshTokens(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch(toAbsoluteUrl("/api/auth/refresh"), {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        removeStoredTokens();
        return false;
      }
      const payload = (await parseJsonSafe(res)) as {
        data?: { accessToken?: string; refreshToken?: string };
      } | null;
      const nextAccess = payload?.data?.accessToken;
      const nextRefresh = payload?.data?.refreshToken;
      if (!nextAccess || !nextRefresh) {
        removeStoredTokens();
        return false;
      }
      persistTokens(nextAccess, nextRefresh);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function isAbortError(e: unknown): boolean {
  return (
    (e instanceof DOMException && e.name === "AbortError") ||
    (e instanceof Error && e.name === "AbortError")
  );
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
    const parts = m
      .map((x) => normalizeMessagePart(x) ?? String(x))
      .filter(Boolean);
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

function nestValidationFromDetails(details: unknown): string | undefined {
  if (!details || typeof details !== "object") return undefined;
  const d = details as Record<string, unknown>;
  const msg = normalizeMessagePart(d.message);
  if (msg && msg !== "Bad Request") return msg;
  return undefined;
}

export function apiErrorMessage(e: unknown): string {
  if (e == null) return "Something went wrong";
  if (e instanceof Error && e.message.trim()) return e.message;
  if (typeof e === "object" && e !== null && "message" in e) {
    const m = normalizeMessagePart((e as { message: unknown }).message);
    if (m && m !== "Bad Request") return m;
  }
  if (typeof e === "object" && e !== null && "details" in e) {
    const fromNest = nestValidationFromDetails((e as { details: unknown }).details);
    if (fromNest) return fromNest;
    const d = normalizeMessagePart((e as { details: unknown }).details);
    if (d && d !== "{}") return d;
  }
  if (typeof e === "object" && e !== null && "message" in e) {
    const m = normalizeMessagePart((e as { message: unknown }).message);
    if (m) return m;
  }
  if (e instanceof Error) return e.message;
  if (typeof e === "object") {
    const s = normalizeMessagePart(e);
    if (s && s !== "{}") return s;
  }
  return String(e);
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  hasRetried = false,
): Promise<T> {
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
    const isAuthPath = path.startsWith("/api/auth/");
    if (res.status === 401 && !hasRetried && !isAuthPath) {
      const refreshed = await tryRefreshTokens();
      if (refreshed) {
        return requestJson<T>(path, init, true);
      }
      if (typeof window !== "undefined") {
        removeStoredTokens();
        window.dispatchEvent(new Event("portal360-auth-changed"));
        const p = window.location?.pathname || "";
        const s = window.location?.search || "";
        if (!p.startsWith("/sign-in") && !isPublicAppPath(p)) {
          window.location.assign(
            `/sign-in?next=${encodeURIComponent(`${p}${s}`)}`,
          );
        }
      }
    }
    const data = await parseJsonSafe(res);
    const raw =
      data && (data as { message?: unknown; error?: unknown }).message != null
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

async function requestBlob(
  path: string,
  init: RequestInit,
  hasRetried = false,
): Promise<Blob> {
  const token = getAccessToken();
  let res: Response;
  try {
    res = await fetch(toAbsoluteUrl(path), {
      ...init,
      credentials: "include",
      signal: init.signal ?? AbortSignal.timeout(DEFAULT_FETCH_TIMEOUT_MS),
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch (e) {
    throw mapFetchFailure(e);
  }

  if (!res.ok) {
    const isAuthPath = path.startsWith("/api/auth/");
    if (res.status === 401 && !hasRetried && !isAuthPath) {
      const refreshed = await tryRefreshTokens();
      if (refreshed) {
        return requestBlob(path, init, true);
      }
      if (typeof window !== "undefined") {
        removeStoredTokens();
        window.dispatchEvent(new Event("portal360-auth-changed"));
        const p = window.location?.pathname || "";
        const s = window.location?.search || "";
        if (!p.startsWith("/sign-in") && !isPublicAppPath(p)) {
          window.location.assign(
            `/sign-in?next=${encodeURIComponent(`${p}${s}`)}`,
          );
        }
      }
    }
    const data = await parseJsonSafe(res);
    const raw =
      data && (data as { message?: unknown; error?: unknown }).message != null
        ? (data as { message: unknown }).message
        : data && (data as { error?: unknown }).error != null
          ? (data as { error: unknown }).error
          : "Download failed";
    const message = normalizeMessagePart(raw) ?? "Download failed";
    throw {
      message,
      status: res.status,
      details: data,
    } satisfies ApiError;
  }

  return res.blob();
}

export async function apiGet<T>(path: string): Promise<T> {
  return requestJson<T>(path, { method: "GET" });
}

export async function apiGetBlob(path: string): Promise<Blob> {
  return requestBlob(path, { method: "GET" });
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

export async function apiPostForm<T>(path: string, body: FormData): Promise<T> {
  return requestJson<T>(path, {
    method: "POST",
    body,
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

export async function apiPut<T, B = unknown>(
  path: string,
  body: B,
): Promise<T> {
  return requestJson<T>(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function apiDelete<T>(path: string): Promise<T> {
  return requestJson<T>(path, { method: "DELETE" });
}

export async function apiDeleteWithBody<T, B = unknown>(
  path: string,
  body: B,
): Promise<T> {
  return requestJson<T>(path, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function storePortalTokens(accessToken: string, refreshToken?: string) {
  persistTokens(accessToken, refreshToken);
}

export function clearPortalTokens() {
  removeStoredTokens();
}
