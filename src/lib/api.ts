import { useAuthStore, sanitizeToken, isJwtExpired } from "../context/useAuth";
import { useGShieldStore } from "../context/useGShieldStore";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  gShield?: Record<string, any>;
  error?: {
    code?: string;
    message: string;
  };
}

const API_BASE = "/api/v1";

// In-flight GET deduplication & Stale-While-Revalidate (SWR) response cache (auto-invalidated on mutations)
interface SwrCacheEntry {
  response: Response;
  freshUntil: number;
  staleUntil: number;
}

const inFlightGetRequests = new Map<string, Promise<Response>>();
const shortGetCache = new Map<string, SwrCacheEntry>();
const MAX_CACHE_ENTRIES = 96;

function getSwrPolicyForEndpoint(endpoint: string): { freshMs: number; staleMs: number } {
  if (
    endpoint.startsWith("/hashtags/trending") ||
    endpoint.startsWith("/announcements/active") ||
    endpoint.startsWith("/emergency-alerts/active") ||
    endpoint.startsWith("/gamification/leaderboard") ||
    endpoint.startsWith("/users/suggestions") ||
    endpoint.startsWith("/communities") ||
    endpoint.startsWith("/projects")
  ) {
    return { freshMs: 30_000, staleMs: 90_000 };
  }
  if (
    endpoint.startsWith("/feed/for-you") ||
    endpoint.startsWith("/feed/following") ||
    endpoint.startsWith("/feed/scroll") ||
    endpoint.startsWith("/stories") ||
    endpoint.startsWith("/users/")
  ) {
    return { freshMs: 15_000, staleMs: 45_000 };
  }
  if (
    endpoint.startsWith("/notifications") ||
    endpoint.startsWith("/messages/conversations")
  ) {
    return { freshMs: 8_000, staleMs: 25_000 };
  }
  return { freshMs: 0, staleMs: 0 };
}

export function clearApiGetCache(): void {
  shortGetCache.clear();
}

/**
 * Selective SWR cache invalidation:
 * Optimistic interaction mutations (like/reaction/bookmark/repost/follow/view/vote)
 * DO NOT wipe the entire SWR cache so lists stay instant without re-fetching/re-rendering.
 */
function invalidateSwrCacheForMutation(endpoint: string): void {
  // Purely optimistic / lightweight engagement mutations — keep SWR cache warm
  if (
    /\/(reaction|bookmark|repost|follow|view|like|vote|acknowledge|read)(\/|\?|$)/.test(endpoint)
  ) {
    return;
  }

  // Structural mutations invalidate ONLY related prefixes
  const prefixesToClear: string[] = [];
  if (endpoint.startsWith("/posts")) {
    prefixesToClear.push("/feed/", "/users/");
  } else if (endpoint.startsWith("/stories")) {
    prefixesToClear.push("/stories");
  } else if (endpoint.startsWith("/messages")) {
    prefixesToClear.push("/messages/conversations");
  } else if (endpoint.startsWith("/notifications")) {
    prefixesToClear.push("/notifications");
  } else if (endpoint.startsWith("/communities")) {
    prefixesToClear.push("/communities");
  } else if (endpoint.startsWith("/projects")) {
    prefixesToClear.push("/projects");
  } else if (endpoint.startsWith("/users") || endpoint.startsWith("/profile")) {
    prefixesToClear.push("/users/");
  } else {
    shortGetCache.clear();
    return;
  }

  for (const key of shortGetCache.keys()) {
    const colonIdx = key.indexOf(":");
    const pathPart = colonIdx >= 0 ? key.slice(colonIdx + 1) : key;
    if (prefixesToClear.some((prefix) => pathPart.startsWith(prefix))) {
      shortGetCache.delete(key);
    }
  }
}

interface FetchOptions extends RequestInit {
  data?: unknown;
}

export type RefreshResult = 
  | { success: true; accessToken: string; refreshToken: string }
  | { success: false; reason: 'unauthorized' | 'suspended' | 'network' | 'unknown' };

let refreshPromise: Promise<RefreshResult> | null = null;

/**
 * Singleton Single-Flight Refresh Coordinator
 * Ensures all concurrent requests share the exact same refresh promise
 * and isolates network errors from explicit authorization failures.
 * Supports both localStorage refreshToken and HttpOnly refreshToken cookie.
 */
export async function requestTokenRefresh(): Promise<RefreshResult> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async (): Promise<RefreshResult> => {
    try {
      const storedRefreshToken =
        sanitizeToken(useAuthStore.getState().refreshToken) ||
        sanitizeToken(localStorage.getItem('gencsosyal_refresh_token'));

      const controller = new AbortController();
      const timeoutTimer = setTimeout(() => controller.abort(), 8000);

      const refreshHeaders: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (storedRefreshToken) {
        refreshHeaders["x-refresh-token"] = storedRefreshToken;
      }

      let refreshResponse: Response;
      try {
        refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: refreshHeaders,
          body: JSON.stringify(storedRefreshToken ? { refreshToken: storedRefreshToken } : {}),
          signal: controller.signal,
        });
      } catch (netErr: any) {
        // Network timeout / connection dropped / offline
        console.warn("[api] Token refresh network error, maintaining session offline:", netErr?.message);
        return { success: false, reason: 'network' };
      } finally {
        clearTimeout(timeoutTimer);
      }

      if (refreshResponse.ok) {
        const refreshResult = await refreshResponse.json();
        if (refreshResult.success && refreshResult.data?.accessToken) {
          const newToken = refreshResult.data.accessToken;
          const newRefreshToken = refreshResult.data.refreshToken || storedRefreshToken || "";
          useAuthStore.getState().setAccessToken(newToken, newRefreshToken || null);
          return { success: true, accessToken: newToken, refreshToken: newRefreshToken };
        }
      } else if (refreshResponse.status === 403) {
        const refreshResult = await refreshResponse.json().catch(() => null);
        if (refreshResult?.error?.code === "ACCOUNT_SUSPENDED") {
          useAuthStore.getState().setSuspension(refreshResult.error.suspension);
          if (window.location.pathname !== "/account-suspended") {
            window.location.href = "/account-suspended";
          }
          return { success: false, reason: 'suspended' };
        }
      } else if (refreshResponse.status === 401) {
        return { success: false, reason: 'unauthorized' };
      } else if (refreshResponse.status >= 500) {
        // Server 5xx error / proxy error
        console.warn("[api] Token refresh 5xx server error, maintaining session:", refreshResponse.status);
        return { success: false, reason: 'network' };
      }

      return { success: false, reason: 'unknown' };
    } catch {
      return { success: false, reason: 'network' };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function fetchApi(endpoint: string, options: FetchOptions = {}) {
  const { data, headers: customHeaders, body: customBody, ...rest } = options;
  const method = (rest.method || (data !== undefined ? "POST" : "GET")).toUpperCase();

  // Selectively invalidate only relevant SWR cache entries (preserves feed/profile cache on optimistic actions)
  if (method !== "GET" && method !== "HEAD") {
    invalidateSwrCacheForMutation(endpoint);
  }

  const authState = useAuthStore.getState();
  let accessToken = sanitizeToken(authState.accessToken);
  if (!accessToken) {
    accessToken = sanitizeToken(localStorage.getItem('gencsosyal_token'));
  }

  let storedRefreshToken = sanitizeToken(authState.refreshToken);
  if (!storedRefreshToken) {
    storedRefreshToken = sanitizeToken(localStorage.getItem('gencsosyal_refresh_token'));
  }

  const isAuthEndpoint =
    endpoint.startsWith("/auth/login") ||
    endpoint.startsWith("/auth/register") ||
    endpoint.startsWith("/auth/refresh") ||
    endpoint.startsWith("/auth/logout");

  // Single-flight GET dedupe + short-TTL cache for safe read endpoints (without custom AbortSignal)
  const canDedupeGet = method === "GET" && !isAuthEndpoint && !rest.signal && !customBody && data === undefined;
  const authScopeKey = accessToken ? accessToken.slice(-12) : "anon";
  const requestCacheKey = canDedupeGet ? `${authScopeKey}:${endpoint}` : "";

  let swrBackgroundRevalidate = false;
  let staleCachedResponse: Response | null = null;

  if (canDedupeGet) {
    const now = Date.now();
    const cached = shortGetCache.get(requestCacheKey);
    if (cached && cached.freshUntil > now) {
      return cached.response.clone();
    }
    if (cached && cached.staleUntil > now) {
      // Stale-While-Revalidate: serve cached payload immediately (0ms tab switch) and refresh in background
      staleCachedResponse = cached.response.clone();
      swrBackgroundRevalidate = !inFlightGetRequests.has(requestCacheKey);
      if (!swrBackgroundRevalidate) {
        return staleCachedResponse;
      }
    } else if (cached) {
      shortGetCache.delete(requestCacheKey);
    }

    if (!staleCachedResponse) {
      const existingInFlight = inFlightGetRequests.get(requestCacheKey);
      if (existingInFlight) {
        const sharedRes = await existingInFlight;
        return sharedRes.clone();
      }
    }
  }

  // Proactively refresh if we know the accessToken is expired or if user is marked authenticated but accessToken expired
  if (!isAuthEndpoint && ((accessToken && isJwtExpired(accessToken)) || (!accessToken && (storedRefreshToken || useAuthStore.getState().isAuthenticated)))) {
    const preRefresh = await requestTokenRefresh();
    if (preRefresh.success) {
      accessToken = preRefresh.accessToken;
    } else if (preRefresh.reason === 'unauthorized') {
      accessToken = null;
      const currentAuth = useAuthStore.getState();
      if (currentAuth.isAuthenticated || currentAuth.accessToken || localStorage.getItem('gencsosyal_token')) {
        currentAuth.logout();
        window.dispatchEvent(new CustomEvent("session_expired"));
      }
    }
  }

  const headers = new Headers(customHeaders);
  if (data && !(data instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  } else if (customBody && typeof customBody === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (accessToken && !isJwtExpired(accessToken)) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  } else {
    headers.delete("Authorization");
  }

  if (storedRefreshToken && !headers.has("x-refresh-token")) {
    headers.set("x-refresh-token", storedRefreshToken);
  }

  const finalBody = customBody !== undefined
    ? customBody
    : (data ? (data instanceof FormData ? data : JSON.stringify(data)) : undefined);

  let response: Response;
  const executeFetch = async (): Promise<Response> => {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      credentials: "include",
      cache: "no-store",
      ...rest,
      headers,
      body: finalBody,
    });
    if (canDedupeGet && res.ok) {
      const { freshMs, staleMs } = getSwrPolicyForEndpoint(endpoint);
      if (freshMs > 0) {
        if (shortGetCache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = shortGetCache.keys().next().value;
          if (oldestKey) shortGetCache.delete(oldestKey);
        }
        const now = Date.now();
        shortGetCache.set(requestCacheKey, {
          response: res.clone(),
          freshUntil: now + freshMs,
          staleUntil: now + staleMs,
        });
      }
    }
    return res;
  };

  // If serving SWR stale cache, kick off non-blocking background refresh and return immediately
  if (staleCachedResponse && swrBackgroundRevalidate) {
    const bgPromise = executeFetch()
      .catch(() => staleCachedResponse!)
      .finally(() => {
        inFlightGetRequests.delete(requestCacheKey);
      });
    inFlightGetRequests.set(requestCacheKey, bgPromise);
    return staleCachedResponse;
  }

  try {
    if (canDedupeGet) {
      const p = executeFetch().finally(() => {
        inFlightGetRequests.delete(requestCacheKey);
      });
      inFlightGetRequests.set(requestCacheKey, p);
      response = (await p).clone();
    } else {
      response = await executeFetch();
    }
  } catch (networkError) {
    // Network failure (offline, DNS, timeout, connection reset)
    // NEVER log out user on network errors!
    throw networkError;
  }

  // Sync transparently refreshed access token from server middleware if present
  const serverRefreshedToken = response.headers.get("x-refreshed-access-token");
  if (serverRefreshedToken) {
    useAuthStore.getState().setAccessToken(serverRefreshedToken);
  }

  // Handle 401: Token expired or invalid
  if (response.status === 401 && !isAuthEndpoint) {
    const refreshRes = await requestTokenRefresh();
    if (refreshRes.success) {
      // Retry original request with new token
      headers.set("Authorization", `Bearer ${refreshRes.accessToken}`);
      if (refreshRes.refreshToken) {
        headers.set("x-refresh-token", refreshRes.refreshToken);
      }
      response = await fetch(`${API_BASE}${endpoint}`, {
        credentials: "include",
        cache: "no-store",
        ...rest,
        headers,
        body: finalBody,
      });
    } else if (refreshRes.reason === 'unauthorized') {
      // Server explicitly rejected the refresh token (session revoked or expired)
      const currentAuth = useAuthStore.getState();
      if (currentAuth.isAuthenticated || currentAuth.accessToken || localStorage.getItem('gencsosyal_token')) {
        currentAuth.logout();
        window.dispatchEvent(new CustomEvent("session_expired"));
      }
      return response;
    } else {
      // Network issue or server 5xx: keep session alive!
      return response;
    }
  }

  const contentType = response.headers.get("content-type") || "";
  const isGShieldSandbox = endpoint.startsWith("/g-shield/admin/test");
  if (
    !isGShieldSandbox &&
    contentType.includes("application/json") &&
    (response.status === 403 ||
      response.status === 429 ||
      response.status === 200 ||
      response.status === 201)
  ) {
    try {
      const cloned = response.clone();
      const body = await cloned.json();
      if (response.status === 403 && body?.error?.code === "ACCOUNT_SUSPENDED") {
        useAuthStore.getState().setSuspension(body.error.suspension);
        if (window.location.pathname !== "/account-suspended") {
          window.location.href = "/account-suspended";
        }
      } else if (body?.gShield && typeof body.gShield === "object") {
        useGShieldStore.getState().handlePayload(body.gShield);
      }
    } catch {}
  }

  return response;
}

export const api = {
  get: async <T = any>(url: string): Promise<{ data: ApiResponse<T> }> => {
    const endpoint = url.startsWith('/api/v1') ? url.replace('/api/v1', '') : url;
    const res = await fetchApi(endpoint);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw { response: { data: err } };
    }
    return { data: await res.json() };
  },
  post: async <T = any>(url: string, data?: unknown): Promise<{ data: ApiResponse<T> }> => {
    const endpoint = url.startsWith('/api/v1') ? url.replace('/api/v1', '') : url;
    const res = await fetchApi(endpoint, { method: 'POST', data });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw { response: { data: err } };
    }
    return { data: await res.json() };
  },
  patch: async <T = any>(url: string, data?: unknown): Promise<{ data: ApiResponse<T> }> => {
    const endpoint = url.startsWith('/api/v1') ? url.replace('/api/v1', '') : url;
    const res = await fetchApi(endpoint, { method: 'PATCH', data });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw { response: { data: err } };
    }
    return { data: await res.json() };
  },
  put: async <T = any>(url: string, data?: unknown): Promise<{ data: ApiResponse<T> }> => {
    const endpoint = url.startsWith('/api/v1') ? url.replace('/api/v1', '') : url;
    const res = await fetchApi(endpoint, { method: 'PUT', data });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw { response: { data: err } };
    }
    return { data: await res.json() };
  },
  upload: async <T = any>(url: string, formData: FormData): Promise<{ data: ApiResponse<T>; url?: string }> => {
    const endpoint = url.startsWith('/api/v1') ? url.replace('/api/v1', '') : url;
    const res = await fetchApi(endpoint, { method: 'POST', data: formData });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw { response: { data: err } };
    }
    const json = await res.json();
    return { data: json, url: json?.data?.url || json?.url };
  },
  delete: async <T = any>(url: string): Promise<{ data: ApiResponse<T> }> => {
    const endpoint = url.startsWith('/api/v1') ? url.replace('/api/v1', '') : url;
    const res = await fetchApi(endpoint, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw { response: { data: err } };
    }
    return { data: await res.json() };
  }
};
