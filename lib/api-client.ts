export type ApiError = {
  message: string;
  status?: number;
  details?: unknown;
};

const DEFAULT_API_BASE_URL = "http://localhost:4000";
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

function getApiBaseUrl() {
  if (typeof process === "undefined") return DEFAULT_API_BASE_URL;
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    DEFAULT_API_BASE_URL
  );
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

export async function apiGet<T>(path: string): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(toAbsoluteUrl(path), {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw {
      message: (data && (data.message || data.error)) || "Request failed",
      status: res.status,
      details: data,
    } satisfies ApiError;
  }

  const data = await parseJsonSafe(res);
  return data as T;
}

export async function apiPost<T, B = unknown>(
  path: string,
  body: B,
): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(toAbsoluteUrl(path), {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = await parseJsonSafe(res);
    throw {
      message: (data && (data.message || data.error)) || "Request failed",
      status: res.status,
      details: data,
    } satisfies ApiError;
  }

  const data = await parseJsonSafe(res);
  return data as T;
}

