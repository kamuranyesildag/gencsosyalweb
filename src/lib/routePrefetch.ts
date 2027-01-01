/**
 * Route-level chunk loaders, zero-localStorage-touch prefetch helper, and idle core route prefetcher.
 * Keeps initial JS lean while making mobile/desktop tab switches feel instantaneous (0ms chunk wait).
 */

export const routeLoaders = {
  feed: () => import("../pages/Feed"),
  explore: () => import("../pages/Explore"),
  scroll: () => import("../pages/ScrollFeed"),
  notifications: () => import("../pages/Notifications"),
  messages: () => import("../pages/Messages"),
  profile: () => import("../pages/Profile"),
  communities: () => import("../pages/Communities"),
  projects: () => import("../pages/Projects"),
  settings: () => import("../pages/Settings"),
  ai: () => import("../pages/GencAiPage"),
  bookmarks: () => import("../pages/Bookmarks"),
  create: () => import("../pages/CreatePostPage"),
  quiz: () => import("../pages/GencQuiz"),
  youthLeague: () => import("../pages/YouthLeague"),
  teams: () => import("../pages/Teams"),
  teknofest: () => import("../pages/Teknofest"),
  analytics: () => import("../pages/Analytics"),
  guides: () => import("../pages/Guides"),
} as const;

type RouteKey = keyof typeof routeLoaders;

const prefetched = new Set<RouteKey>();
let cachedDataSaver: boolean | null = null;
let idleCorePrefetchStarted = false;

function readDataSaverCached(): boolean {
  if (cachedDataSaver !== null) return cachedDataSaver;
  if (typeof window === "undefined") return true;
  try {
    cachedDataSaver = window.localStorage.getItem("gencsosyal_data_saver") === "true";
    window.addEventListener("storage", (e) => {
      if (e.key === "gencsosyal_data_saver") {
        cachedDataSaver = e.newValue === "true";
      }
    });
  } catch {
    cachedDataSaver = false;
  }
  return cachedDataSaver;
}

function isDataSaverOrSlow(): boolean {
  if (typeof window === "undefined") return true;
  if (readDataSaverCached()) return true;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  )?.connection;
  if (conn?.saveData) return true;
  if (conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g") {
    return true;
  }
  return false;
}

function resolveKeyFromPath(path: string): RouteKey | null {
  if (!path) return null;
  if (path === "/" || path === "/home" || path === "/feed") return "feed";
  if (path.startsWith("/explore")) return "explore";
  if (path.startsWith("/scroll")) return "scroll";
  if (path.startsWith("/notifications")) return "notifications";
  if (path.startsWith("/messages")) return "messages";
  if (path.startsWith("/profile")) return "profile";
  if (path.startsWith("/communities")) return "communities";
  if (path.startsWith("/projects")) return "projects";
  if (path.startsWith("/settings")) return "settings";
  if (path.startsWith("/ai")) return "ai";
  if (path.startsWith("/bookmarks")) return "bookmarks";
  if (path.startsWith("/create")) return "create";
  if (path.startsWith("/quiz")) return "quiz";
  if (path.startsWith("/youth-league")) return "youthLeague";
  if (path.startsWith("/teams")) return "teams";
  if (path.startsWith("/teknofest")) return "teknofest";
  if (path.startsWith("/analytics") || path.startsWith("/analizler")) return "analytics";
  if (path.startsWith("/rehber")) return "guides";
  return null;
}

function prefetchKey(key: RouteKey): void {
  if (prefetched.has(key) || isDataSaverOrSlow()) return;
  prefetched.add(key);
  routeLoaders[key]().catch(() => {
    prefetched.delete(key);
  });
}

/**
 * Prefetches the lazy JS chunk for a given route path (deduplicated & zero sync localStorage on tap).
 */
export function prefetchRoute(path: string): void {
  const key = resolveKeyFromPath(path);
  if (!key) return;
  prefetchKey(key);
}

/**
 * Quietly prefetches the 5 highest-frequency tab chunks when browser is idle after initial paint.
 */
export function prefetchCoreRoutesIdle(): void {
  if (idleCorePrefetchStarted || typeof window === "undefined" || isDataSaverOrSlow()) {
    return;
  }
  idleCorePrefetchStarted = true;
  const coreKeys: RouteKey[] = ["feed", "scroll", "messages", "explore", "profile"];
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };

  coreKeys.forEach((key, idx) => {
    const schedule = () => {
      if (typeof w.requestIdleCallback === "function") {
        w.requestIdleCallback(() => prefetchKey(key), { timeout: 2500 });
      } else {
        prefetchKey(key);
      }
    };
    window.setTimeout(schedule, 350 * (idx + 1));
  });
}
