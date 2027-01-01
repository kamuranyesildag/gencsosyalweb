import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate, Link } from "react-router";
import { useSEO } from "../hooks/useSEO";
import { PostCard } from "../components/PostCard";
import { StoriesBar } from "../components/StoriesBar";
import { FeedSuggestedUsers } from "../components/FeedSuggestedUsers";
import { Wrapped2026Card } from "../components/feed/Wrapped2026Card";
import {
  RecommendedVideosStrip,
  extractRecommendedVideos,
  type RecommendedVideoItem,
} from "../components/feed/RecommendedVideosStrip";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useFollowStore } from "../context/useFollowStore";
import { useCreateMenuStore } from "../context/useCreateMenu";
import { useUnreadStore } from "../context/useUnreadStore";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { triggerHaptic } from "../utils/haptics";
import {
  Users,
  ArrowUp,
  RefreshCw,
  AlertCircle,
  X,
  Command,
  ArrowRight,
  FolderGit2,
  Compass,
  Plus,
  Layers,
  List,
  LayoutGrid,
  Heart,
  MessageCircle,
  Play,
  Search,
  Brain,
  Camera,
  Trophy,
  Bell,
} from "lucide-react";
import { Avatar } from "../components/ui/Avatar";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { Skeleton } from "../components/ui/Skeleton";
import {
  PULL_REFRESH_EVENT,
  triggerPullToRefresh,
  type PullRefreshEventDetail,
} from "../components/ui/PullToRefresh";
import { StateAnimation } from "../components/ui/StateAnimation";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../lib/utils";

interface Post {
  id: number;
  content: string;
  media?: any[];
  likeCount: number;
  commentCount: number;
  repostCount?: number;
  viewCount?: number;
  isLiked?: boolean;
  isReposted?: boolean;
  isSaved?: boolean;
  createdAt: string;
  visibility?: "PUBLIC" | "FOLLOWERS" | "PRIVATE";
  postType?: "NORMAL" | "POLL" | "SENSITIVE";
  contentWarning?: string;
  pollData?: any;
  community?: {
    id: number;
    name: string;
    slug: string;
  };
  project?: {
    id: number;
    title: string;
    category: string;
    status?: string;
    imageUrl?: string;
  };
  user: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl?: string;
    isVerified?: boolean;
    isFollowing?: boolean;
    followsMe?: boolean;
  };
}

interface FeaturedProject {
  id: number;
  title: string;
  description?: string | null;
  category?: string | null;
  status?: string | null;
  imageUrl?: string | null;
  username?: string | null;
}

interface FeaturedCommunity {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  avatarUrl?: string | null;
  category?: string | null;
  memberCount?: number;
  postCount?: number;
  isMember?: boolean;
}

interface FeaturedTeam {
  id: number;
  name: string;
  slug: string;
  category?: string | null;
  description?: string | null;
  memberCount?: number;
  maxMembers?: number;
}

type PrimaryFeedTab = "for_you" | "following" | "projects" | "communities";

const FEED_TABS: { id: PrimaryFeedTab; label: string }[] = [
  { id: "for_you", label: "Senin İçin" },
  { id: "following", label: "Takip Edilenler" },
  { id: "projects", label: "Projeler" },
  { id: "communities", label: "Topluluklar" },
];

const PLATFORM_MODULES = [
  {
    to: "/teams",
    label: "Takımlar",
    subtitle: "Ekip kur & katıl",
    icon: Users,
    containerClass:
      "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]",
  },
  {
    to: "/quiz",
    label: "Genç Quiz",
    subtitle: "Canlı bilgi odaları",
    icon: Brain,
    containerClass:
      "bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]",
  },
  {
    to: "/teknofest",
    label: "TEKNOFEST",
    subtitle: "Anı & fotoğraf köşesi",
    icon: Camera,
    containerClass:
      "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]",
  },
  {
    to: "/youth-league",
    label: "Gençlik Ligi",
    subtitle: "Haftalık mücadele",
    icon: Trophy,
    containerClass:
      "bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200",
  },
];

// 60-second in-memory SWR cache so returning to Feed renders instantly with 0ms skeleton flicker
const feedMemoryCache: Record<
  "for_you" | "following",
  { posts: Post[]; hasMore: boolean; ts: number } | undefined
> = {
  for_you: undefined,
  following: undefined,
};
const FEED_CACHE_TTL = 60_000;

export function Feed() {
  useSEO({
    title: "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı",
    description:
      "Türkiye'nin gençlik sosyal ağı Genç Sosyal'de gündemi keşfet, topluluklara ve TEKNOFEST takımlarına katıl, projelerini sergile ve Genç AI (Huwen) ile üret.",
    canonicalPath: "/",
    allowIndexing: true,
  });

  const navigate = useNavigate();
  const [activePrimaryTab, setActivePrimaryTab] = useState<PrimaryFeedTab>("for_you");
  const [feedType, setFeedType] = useState<"for_you" | "following">("for_you");
  const initialFeedCache =
    feedMemoryCache.for_you &&
    Date.now() - feedMemoryCache.for_you.ts < FEED_CACHE_TTL
      ? feedMemoryCache.for_you
      : undefined;
  const [posts, setPosts] = useState<Post[]>(() => initialFeedCache?.posts ?? []);
  const [loading, setLoading] = useState<boolean>(() => !initialFeedCache);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setPage] = useState(1);
  const [hasMore, setHasMore] = useState<boolean>(() => initialFeedCache?.hasMore ?? true);
  const [newPostsAvailable, setNewPostsAvailable] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const [featuredProjects, setFeaturedProjects] = useState<FeaturedProject[]>([]);
  const [featuredCommunities, setFeaturedCommunities] = useState<FeaturedCommunity[]>([]);
  const [featuredTeams, setFeaturedTeams] = useState<FeaturedTeam[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [communitiesLoading, setCommunitiesLoading] = useState(true);
  const [recommendedVideos, setRecommendedVideos] = useState<RecommendedVideoItem[]>([]);

  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState<boolean>(false);
  const [feedSearchQuery, setFeedSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"list" | "grid">(() => {
    try {
      return sessionStorage.getItem("gencsosyal_feed_view") === "grid" ? "grid" : "list";
    } catch {
      return "list";
    }
  });

  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { toggleCreateMenu } = useCreateMenuStore();
  const unreadNotifications = useUnreadStore((s) => s.unreadNotifications);
  const { openCreateMenu } = useCreateMenuStore();

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const isFetchingRef = useRef<boolean>(false);

  const handleViewModeChange = useCallback((mode: "list" | "grid") => {
    triggerHaptic("selection");
    React.startTransition(() => {
      setViewMode(mode);
    });
    queueMicrotask(() => {
      try {
        sessionStorage.setItem("gencsosyal_feed_view", mode);
      } catch {
        // ignore
      }
    });
  }, []);

  const handleFeedSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = feedSearchQuery.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
  };

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 650;
      setShowScrollTop((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!showKeyboardHelp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowKeyboardHelp(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showKeyboardHelp]);

  const loadedSecondaryTabsRef = useRef<{ projects: boolean; communities: boolean }>({
    projects: false,
    communities: false,
  });

  // Load real community videos once (non-blocking) for in-feed RecommendedVideosStrip
  useEffect(() => {
    let active = true;
    fetchApi("/feed/scroll?page=1&limit=18&filter=videos")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success) return;
        const raw = json.data?.posts || json.posts || [];
        const valid = extractRecommendedVideos(raw);
        if (valid.length > 0) {
          setRecommendedVideos(valid);
        }
      })
      .catch(() => {
        // Silent fallback: strip simply stays hidden if video API fails
      });
    return () => {
      active = false;
    };
  }, []);

  // Load projects/communities/teams ONLY when their tab is opened (saves 3 API calls on home feed startup)
  useEffect(() => {
    let active = true;

    if (activePrimaryTab === "projects" && !loadedSecondaryTabsRef.current.projects) {
      loadedSecondaryTabsRef.current.projects = true;
      fetchApi("/projects?limit=6")
        .then((r) => r.json())
        .then((j) => {
          if (!active) return;
          const list = Array.isArray(j.data)
            ? j.data
            : Array.isArray(j.data?.projects)
            ? j.data.projects
            : [];
          setFeaturedProjects(list);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setProjectsLoading(false);
        });
    }

    if (activePrimaryTab === "communities" && !loadedSecondaryTabsRef.current.communities) {
      loadedSecondaryTabsRef.current.communities = true;
      fetchApi("/communities?limit=6")
        .then((r) => r.json())
        .then((j) => {
          if (!active) return;
          const list = Array.isArray(j.data) ? j.data : [];
          setFeaturedCommunities(list);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setCommunitiesLoading(false);
        });

      fetchApi("/teams?limit=4")
        .then((r) => r.json())
        .then((j) => {
          if (!active) return;
          const list = Array.isArray(j.data) ? j.data : [];
          setFeaturedTeams(list);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [activePrimaryTab]);

  const loadPosts = useCallback(
    async (
      currentPage: number,
      type: "for_you" | "following",
      reset = false,
      silent = false
    ) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;

      if (reset) {
        if (!silent) {
          setLoading(true);
        }
        setError(null);
      } else {
        setLoadingMore(true);
      }

      try {
        const endpoint =
          type === "following"
            ? `/feed/following?page=${currentPage}&limit=10`
            : `/feed/for-you?page=${currentPage}&limit=10`;

        let res = await fetchApi(endpoint);
        if (!res.ok && type === "for_you") {
          res = await fetchApi(`/feed?page=${currentPage}&limit=10`);
        }

        if (!res.ok) {
          if (reset) setError("Gönderiler alınırken bir sorun oluştu.");
          setHasMore(false);
          return;
        }

        const json = await res.json();

        if (json.success && (json.data || json.posts)) {
          let fetchedPosts: Post[] = [];
          if (Array.isArray(json.data)) {
            fetchedPosts = json.data;
          } else if (Array.isArray(json.data?.posts)) {
            fetchedPosts = json.data.posts;
          } else if (Array.isArray(json.posts)) {
            fetchedPosts = json.posts;
          }

          if (type === "following") {
            fetchedPosts = fetchedPosts.map((p) => ({
              ...p,
              user: { ...p.user, isFollowing: true },
            }));
          }

          fetchedPosts.forEach((p) => {
            if (p.user?.id && (p.user.isFollowing || type === "following")) {
              useFollowStore.getState().syncFromUser(p.user.id, true);
            }
          });

          if (reset) {
            setPosts(fetchedPosts);
            setFocusedIndex(-1);
          } else {
            setPosts((prev) => {
              const existingIds = new Set(prev.map((p) => p.id));
              const uniqueNew = fetchedPosts.filter((p) => !existingIds.has(p.id));
              return [...prev, ...uniqueNew];
            });
          }

          const backendHasMore =
            typeof json.data?.hasMore === "boolean"
              ? json.data.hasMore
              : typeof json.hasMore === "boolean"
              ? json.hasMore
              : fetchedPosts.length >= 10;
          setHasMore(backendHasMore);

          if (reset && currentPage === 1) {
            feedMemoryCache[type] = {
              posts: fetchedPosts,
              hasMore: backendHasMore,
              ts: Date.now(),
            };
          }
        } else {
          if (reset) setError(json.error?.message || "Gönderiler yüklenemedi.");
          setHasMore(false);
        }
      } catch (err) {
        console.error("Feed fetch error:", err);
        if (reset) setError("Sunucuya bağlanırken bir hata oluştu.");
        setHasMore(false);
      } finally {
        isFetchingRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    setPage(1);
    setNewPostsAvailable(false);
    const cached = feedMemoryCache[feedType];
    if (cached && Date.now() - cached.ts < FEED_CACHE_TTL && cached.posts.length > 0) {
      setPosts(cached.posts);
      setHasMore(cached.hasMore);
      setLoading(false);
      // Silently refresh in background (SWR) so feed stays live without skeleton flash
      loadPosts(1, feedType, true, true);
    } else {
      loadPosts(1, feedType, true, false);
    }
  }, [feedType, loadPosts]);

  useEffect(() => {
    const handleUserFollowToggled = (e: CustomEvent) => {
      const targetUserId = Number(e.detail?.userId);
      const isFollowing = Boolean(e.detail?.isFollowing);
      if (!targetUserId) return;

      setPosts((prev) =>
        prev.map((p) =>
          Number(p.user?.id) === targetUserId
            ? { ...p, user: { ...p.user, isFollowing } }
            : p
        )
      );
    };

    window.addEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
    return () => {
      window.removeEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
    };
  }, []);

  useEffect(() => {
    if (loading || loadingMore || !hasMore || posts.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetchingRef.current && hasMore) {
          setPage((prevPage) => {
            const nextPage = prevPage + 1;
            loadPosts(nextPage, feedType, false);
            return nextPage;
          });
        }
      },
      { threshold: 0.1, rootMargin: "250px" }
    );

    const currentRef = loadMoreRef.current;
    if (currentRef) observer.observe(currentRef);

    return () => {
      if (currentRef) observer.unobserve(currentRef);
    };
  }, [loading, loadingMore, hasMore, posts.length, feedType, loadPosts]);

  const handlePostDeleted = useCallback((deletedId: number) => {
    setPosts((prev) => prev.filter((p) => p.id !== deletedId));
  }, []);

  const handleRefreshToNewPosts = () => {
    triggerHaptic("medium");
    window.scrollTo({ top: 0, behavior: "smooth" });
    setNewPostsAvailable(false);
    setPage(1);
    loadPosts(1, feedType, true);
  };

  const filteredPosts = useMemo(() => {
    if (activePrimaryTab === "projects") {
      return posts.filter(
        (p) =>
          Boolean(p.project) ||
          /#proje\b|proje|github|prototip|açık kaynak|uygulama|yazılım|robot/i.test(p.content)
      );
    }
    if (activePrimaryTab === "communities") {
      return posts.filter(
        (p) =>
          Boolean(p.community) ||
          /topluluk|kulüp|atölye|etkinlik|takım|buluşma/i.test(p.content)
      );
    }
    return posts;
  }, [posts, activePrimaryTab]);

  const handleLikeCurrent = useCallback(() => {
    if (focusedIndex < 0 || focusedIndex >= filteredPosts.length) return;
    const postElem = document.getElementById(`post-index-${focusedIndex}`);
    const likeBtn = postElem?.querySelector<HTMLButtonElement>('[aria-label*="tepki"]');
    if (likeBtn) likeBtn.click();
  }, [focusedIndex, filteredPosts.length]);

  const handleRepostCurrent = useCallback(() => {
    if (focusedIndex < 0 || focusedIndex >= filteredPosts.length) return;
    const postElem = document.getElementById(`post-index-${focusedIndex}`);
    const repostBtn = postElem?.querySelector<HTMLButtonElement>('[aria-label*="paylaşım"]');
    if (repostBtn) repostBtn.click();
  }, [focusedIndex, filteredPosts.length]);

  const handleFocusCompose = useCallback(() => {
    triggerHaptic("light");
    if (!isAuthenticated) {
      openModal();
      return;
    }
    navigate("/create");
  }, [isAuthenticated, navigate, openModal]);

  const handleToggleHelpModal = useCallback(() => {
    triggerHaptic("light");
    setShowKeyboardHelp((prev) => !prev);
  }, []);

  const handleRefreshFeed = useCallback(() => {
    triggerHaptic("medium");
    triggerPullToRefresh();
  }, []);

  useEffect(() => {
    const onPullRefresh = (e: Event) => {
      const custom = e as CustomEvent<PullRefreshEventDetail>;
      setNewPostsAvailable(false);
      setPage(1);
      const promise = loadPosts(1, feedType, true, true);
      custom.detail?.registerPromise?.(promise);
    };

    window.addEventListener(PULL_REFRESH_EVENT, onPullRefresh);
    return () => {
      window.removeEventListener(PULL_REFRESH_EVENT, onPullRefresh);
    };
  }, [feedType, loadPosts]);

  useKeyboardShortcuts({
    postsLength: filteredPosts.length,
    focusedIndex,
    setFocusedIndex,
    onLikeCurrent: handleLikeCurrent,
    onRepostCurrent: handleRepostCurrent,
    onFocusCompose: handleFocusCompose,
    onToggleHelpModal: handleToggleHelpModal,
    onRefreshFeed: handleRefreshFeed,
  });

  const handleSelectPrimaryTab = useCallback(
    (tab: PrimaryFeedTab) => {
      triggerHaptic("selection");
      if (tab === "following") {
        if (!isAuthenticated) {
          openModal();
          return;
        }
        React.startTransition(() => {
          setFeedType("following");
          setActivePrimaryTab(tab);
          setFocusedIndex(-1);
        });
        return;
      }
      React.startTransition(() => {
        if (
          (tab === "for_you" || tab === "projects" || tab === "communities") &&
          feedType !== "for_you"
        ) {
          setFeedType("for_you");
        }
        setActivePrimaryTab(tab);
        setFocusedIndex(-1);
      });
    },
    [isAuthenticated, openModal, feedType]
  );

  return (
    <section
      aria-label="Sosyal Akış"
      className="w-full min-h-screen bg-transparent transition-colors"
    >
      {/* Floating New Posts Pill */}
      <AnimatePresence>
        {newPostsAvailable && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.94 }}
            className="sticky top-[56px] z-30 flex justify-center pointer-events-none py-1.5"
          >
            <button
              type="button"
              onClick={handleRefreshToNewPosts}
              className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 bg-[#1D9BF0] text-white text-xs font-semibold rounded-full transition-all active:scale-95 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Yeni Gönderiler Var</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN FOCUSED 620PX OLED STREAM */}
      <div className="w-full flex flex-col">
        {/* 1. CLEAN OLED TOP BAR: Left (+) Create | Center Senin için / Takip Edilenler | Right Bell */}
        <header className="sticky top-0 z-30 bg-[var(--md-sys-color-surface)]/95 border-b border-[var(--lg-border)] pt-safe">
          <div className="h-[52px] px-3 sm:px-4 flex items-center justify-between gap-2">
            {/* Left: Create (+) Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                if (!isAuthenticated) openModal();
                else toggleCreateMenu();
              }}
              aria-label="Yeni içerik oluştur"
              title="Oluştur"
              className="w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center active:scale-92 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-[19px] h-[19px] stroke-[2.3]" />
            </button>

            {/* Center: Senin için / Takip Edilenler Switcher */}
            <div
              role="tablist"
              aria-label="Akış seçimi"
              className="flex items-center justify-center gap-1 min-w-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activePrimaryTab === "for_you"}
                onClick={() => handleSelectPrimaryTab("for_you")}
                className={cn(
                  "relative h-[52px] px-3 text-[15px] tracking-tight transition-colors cursor-pointer whitespace-nowrap",
                  activePrimaryTab === "for_you"
                    ? "font-bold text-[var(--md-sys-color-on-surface)]"
                    : "font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <span>Senin için</span>
                {activePrimaryTab === "for_you" && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-[#1D9BF0]"
                  />
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activePrimaryTab === "following"}
                onClick={() => handleSelectPrimaryTab("following")}
                className={cn(
                  "relative h-[52px] px-3 text-[15px] tracking-tight transition-colors cursor-pointer whitespace-nowrap",
                  activePrimaryTab === "following"
                    ? "font-bold text-[var(--md-sys-color-on-surface)]"
                    : "font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <span>Takip Edilenler</span>
                {activePrimaryTab === "following" && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-[#1D9BF0]"
                  />
                )}
              </button>
            </div>

            {/* Right: Notification Bell */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                if (!isAuthenticated) openModal();
                else navigate("/notifications");
              }}
              aria-label="Bildirimler"
              title="Bildirimler"
              className="relative w-9 h-9 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center active:scale-92 transition-all cursor-pointer shrink-0"
            >
              <Bell className="w-[20px] h-[20px] stroke-[2]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#F4212E] text-[9.5px] font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-[var(--md-sys-color-surface)]">
                  {unreadNotifications > 99 ? "99+" : unreadNotifications}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Secondary Compact Filter Strip (Projeler, Topluluklar, Sırayla/Izgara) */}
        <div className="px-3 sm:px-4 py-2 border-b border-[var(--lg-border)] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => handleSelectPrimaryTab(activePrimaryTab === "projects" ? "for_you" : "projects")}
              className={cn(
                "h-7.5 px-3 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer whitespace-nowrap",
                activePrimaryTab === "projects"
                  ? "bg-[#1D9BF0]/16 border-[#1D9BF0]/45 text-[#1D9BF0]"
                  : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              Projeler
            </button>
            <button
              type="button"
              onClick={() => handleSelectPrimaryTab(activePrimaryTab === "communities" ? "for_you" : "communities")}
              className={cn(
                "h-7.5 px-3 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer whitespace-nowrap",
                activePrimaryTab === "communities"
                  ? "bg-[#1D9BF0]/16 border-[#1D9BF0]/45 text-[#1D9BF0]"
                  : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              Topluluklar
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                if (!isAuthenticated) openModal();
                else navigate("/ai");
              }}
              className="lg:hidden h-7.5 px-3 rounded-full text-[12px] font-semibold bg-[#1D9BF0]/12 border border-[#1D9BF0]/30 text-[#1D9BF0] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5" />
              <span>Genç AI</span>
            </button>
          </div>

          {(activePrimaryTab === "for_you" || activePrimaryTab === "following") && (
            <button
              type="button"
              onClick={() => handleViewModeChange(viewMode === "list" ? "grid" : "list")}
              aria-label={viewMode === "list" ? "Sırayla görünüm aktif — Izgaraya geç" : "Izgara görünüm aktif — Sırayla görünüme geç"}
              aria-pressed={viewMode === "list"}
              className="h-7.5 px-2.5 rounded-full text-[11.5px] font-semibold bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {viewMode === "list" ? (
                <>
                  <List className="w-3.5 h-3.5 text-[#1D9BF0]" />
                  <span>Sırayla</span>
                </>
              ) : (
                <>
                  <LayoutGrid className="w-3.5 h-3.5 text-[#1D9BF0]" />
                  <span>Izgara</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* 2. STORIES STRIP + 2026 WRAPPED CARD + STREAMLINED 1-ROW COMPOSER */}
        {(activePrimaryTab === "for_you" || activePrimaryTab === "following") && (
          <>
            <div className="border-b border-[var(--lg-border)]">
              <StoriesBar />
            </div>

            <Wrapped2026Card />

            {/* Clean Modern Edge-to-Edge Post Composer Strip */}
            <div className="px-4 py-3 border-b border-[var(--lg-border)]">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  if (!isAuthenticated) {
                    openModal();
                    return;
                  }
                  navigate("/create");
                }}
                className="group w-full flex items-center gap-3 text-left cursor-pointer"
              >
                <Avatar
                  url={user?.avatarUrl}
                  name={user?.displayName || user?.username || "Sen"}
                  size="sm"
                  className="w-9 h-9 shrink-0 ring-1 ring-[var(--lg-border)]"
                />
                <span className="flex-1 h-9.5 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] group-hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[13.5px] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] inline-flex items-center transition-colors truncate">
                  Ne paylaşmak istersin?
                </span>
                <span className="inline-flex items-center h-9 px-4 rounded-full bg-[#1D9BF0] text-white text-xs font-bold shrink-0 group-hover:brightness-110 transition-all">
                  Paylaş
                </span>
              </button>
            </div>
          </>
        )}

        {/* 3. REAL-DATA PROJECTS SHOWCASE */}
        {activePrimaryTab === "projects" && (
          <div className="flex flex-col gap-4 px-4 py-4 border-b border-[var(--lg-border)]">
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <h1 className="text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Öğrenci & Üretici Projeleri
                </h1>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  Topluluk tarafından geliştirilen açık kaynak çalışmalar ve prototipler
                </p>
              </div>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-xs font-semibold transition-all hover:brightness-95 shrink-0"
              >
                <span>Tümü</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {projectsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="m3-card p-4 space-y-2.5">
                    <Skeleton className="h-28 w-full rounded-2xl" />
                    <Skeleton className="h-4 w-3/4 rounded-md" />
                    <Skeleton className="h-3 w-1/2 rounded-md" />
                  </div>
                ))}
              </div>
            ) : featuredProjects.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {featuredProjects.slice(0, 4).map((proj) => (
                  <Link
                    key={proj.id}
                    to={`/projects/${proj.id}`}
                    className="group m3-card overflow-hidden flex flex-col hover:shadow-[var(--md-elevation-2)] transition-all"
                  >
                    {proj.imageUrl ? (
                      <div className="h-32 w-full overflow-hidden bg-[var(--md-sys-color-surface-container-high)]">
                        <img
                          src={proj.imageUrl}
                          alt={proj.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div className="h-22 w-full bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] px-4 flex items-center justify-between">
                        <FolderGit2 className="w-6 h-6 text-[var(--md-sys-color-primary)]" />
                        {proj.category && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                            {proj.category}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                      <div>
                        {proj.imageUrl && proj.category && (
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)] mb-1">
                            {proj.category}
                          </p>
                        )}
                        <h2 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors line-clamp-1">
                          {proj.title}
                        </h2>
                        {proj.description && (
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-1 leading-relaxed">
                            {proj.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]/35 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        <span className="truncate">
                          {proj.username ? `@${proj.username}` : "Genç Üretici"}
                        </span>
                        <span className="font-semibold text-[var(--md-sys-color-primary)] shrink-0">
                          İncele &rarr;
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="m3-card p-6 text-center">
                <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                  Henüz vitrinde proje bulunmuyor
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 mb-4">
                  Üzerinde çalıştığın ilk projeyi ekleyerek topluluğa ilham ol.
                </p>
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Projeler Sayfasına Git</span>
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Proje Paylaşımları
              </h2>
            </div>
          </div>
        )}

        {/* 4. REAL-DATA COMMUNITIES & TEAMS HUB */}
        {activePrimaryTab === "communities" && (
          <div className="flex flex-col gap-4 px-4 py-4 border-b border-[var(--lg-border)]">
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <h1 className="text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Topluluklar ve Takımlar
                </h1>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  İlgi alanına göre kulüplere katıl, birlikte üretim yap
                </p>
              </div>
              <Link
                to="/communities"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-xs font-semibold transition-all hover:brightness-95 shrink-0"
              >
                <span>Tümü</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {communitiesLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="m3-card p-4 space-y-2">
                    <Skeleton className="h-4 w-2/3 rounded-md" />
                    <Skeleton className="h-3 w-full rounded-md" />
                    <Skeleton className="h-3 w-1/3 rounded-md" />
                  </div>
                ))}
              </div>
            ) : featuredCommunities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {featuredCommunities.slice(0, 4).map((comm) => (
                  <Link
                    key={comm.id}
                    to={`/communities/${comm.slug}`}
                    className="group m3-card p-4 flex flex-col justify-between gap-3 hover:shadow-[var(--md-elevation-2)] transition-all"
                  >
                    <div className="flex items-start gap-3">
                      {comm.avatarUrl ? (
                        <img
                          src={comm.avatarUrl}
                          alt={comm.name}
                          className="w-11 h-11 rounded-2xl object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center font-bold text-xs shrink-0">
                          {comm.name.substring(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                          {comm.name}
                        </h2>
                        {comm.description && (
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-0.5 leading-relaxed">
                            {comm.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]/35 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="tabular-nums">
                        {comm.memberCount ?? 0} üye
                        {typeof comm.postCount === "number" ? ` · ${comm.postCount} gönderi` : ""}
                      </span>
                      <span className="font-semibold text-[var(--md-sys-color-primary)]">
                        {comm.isMember ? "Üyesin" : "İncele"} &rarr;
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="m3-card p-6 text-center">
                <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                  Henüz aktif topluluk bulunmuyor
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 mb-4">
                  Kendi ilgi alanın için ilk topluluğu kurabilirsin.
                </p>
                <Link
                  to="/communities"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all"
                >
                  <span>Toplulukları Keşfet</span>
                </Link>
              </div>
            )}

            {featuredTeams.length > 0 && (
              <div className="m3-card p-4.5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <h2 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                      Aktif Takımlar
                    </h2>
                  </div>
                  <Link
                    to="/teams"
                    className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
                  >
                    Tüm Takımlar &rarr;
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {featuredTeams.slice(0, 4).map((team) => (
                    <Link
                      key={team.id}
                      to={`/teams/${team.slug}`}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)]/75 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors group"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                          {team.name}
                        </p>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums mt-0.5">
                          {team.memberCount ?? 1}
                          {team.maxMembers ? ` / ${team.maxMembers}` : ""} üye
                        </p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0 transition-colors" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Topluluk Paylaşımları
              </h2>
            </div>
          </div>
        )}

        {/* 5. EDGE-TO-EDGE OLED TIMELINE POSTS STREAM */}
        <div role="feed" aria-label="Sosyal akış" className="w-full flex flex-col">
          {loading ? (
            <div className="w-full flex flex-col">
              {[1, 2, 3].map((i) => (
                <div key={i} className="w-full gs-post-card px-4 py-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32 rounded-md" />
                      <Skeleton className="h-3 w-20 rounded-md" />
                    </div>
                  </div>
                  <Skeleton className="h-3.5 w-full rounded-md" />
                  <Skeleton className="h-3.5 w-4/5 rounded-md" />
                  <Skeleton className="h-44 sm:h-52 w-full rounded-2xl mt-1" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="w-full p-8 text-center border-b border-[var(--lg-border)]">
              <StateAnimation
                variant="error"
                size="md"
                className="mx-auto mb-4"
              />
              <h3 className="text-base font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight mb-1">
                Akış yüklenemedi
              </h3>
              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto mb-5">
                {error}
              </p>
              <button
                type="button"
                onClick={() => loadPosts(1, feedType, true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold lg-btn-primary cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tekrar Dene</span>
              </button>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="w-full p-8 text-center border-b border-[var(--lg-border)]">
              <StateAnimation
                variant="empty-feed"
                size="md"
                className="mx-auto mb-4"
              />

              <h3 className="text-base font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight mb-1">
                {activePrimaryTab === "following"
                  ? "Takip ettiğin kişilerden henüz gönderi yok"
                  : activePrimaryTab === "projects"
                  ? "Henüz proje etiketiyle gönderi yok"
                  : activePrimaryTab === "communities"
                  ? "Henüz topluluk paylaşımı bulunmuyor"
                  : "Henüz gönderi bulunmuyor"}
              </h3>

              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto mb-5 leading-relaxed">
                {activePrimaryTab === "following"
                  ? "İlgini çeken üreticileri ve geliştiricileri takip ederek kişisel akışını oluştur."
                  : activePrimaryTab === "projects"
                  ? "Üzerinde çalıştığın projeyi #proje etiketiyle paylaşarak ilk adımı atabilirsin."
                  : activePrimaryTab === "communities"
                  ? "Bir topluluğa katılıp ilk sohbeti başlatabilir veya tüm akışa dönebilirsin."
                  : "İlk gönderiyi paylaşarak toplulukta sohbeti başlatabilirsin."}
              </p>

              {activePrimaryTab === "following" ? (
                <button
                  type="button"
                  onClick={() => handleSelectPrimaryTab("for_you")}
                  className="px-5 py-2.5 rounded-full font-semibold text-xs lg-btn-primary cursor-pointer"
                >
                  Senin İçin Akışına Dön
                </button>
              ) : (
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) openModal();
                      else navigate("/create");
                    }}
                    className="px-5 py-2.5 rounded-full font-semibold text-xs lg-btn-primary cursor-pointer"
                  >
                    Gönderi Paylaş
                  </button>
                  {activePrimaryTab !== "for_you" && (
                    <button
                      type="button"
                      onClick={() => handleSelectPrimaryTab("for_you")}
                      className="px-5 py-2.5 rounded-full font-semibold text-xs lg-btn-secondary cursor-pointer"
                    >
                      Tüm Akışı Gör
                    </button>
                  )}
                </div>
              )}

              {activePrimaryTab === "following" && (
                <div className="mt-7 text-left pt-4">
                  <FeedSuggestedUsers />
                </div>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <>
              <div className="grid grid-cols-2 gap-3 p-4">
                {filteredPosts.map((post) => {
                  const firstMedia = Array.isArray(post.media) && post.media.length > 0 ? post.media[0] : null;
                  const mediaUrl =
                    typeof firstMedia === "string"
                      ? firstMedia
                      : firstMedia?.url || firstMedia?.mediaUrl || null;
                  const isVideo =
                    typeof firstMedia === "object" &&
                    (firstMedia?.type === "video" ||
                      firstMedia?.mediaType === "video" ||
                      (typeof mediaUrl === "string" && /\.(mp4|webm|mov)(\?|$)/i.test(mediaUrl)));

                  return (
                    <Link
                      key={post.id}
                      to={`/post/${post.id}`}
                      className="group liquid-glass rounded-[22px] overflow-hidden flex flex-col justify-between transition-all hover:border-[var(--md-sys-color-primary)]/40 active:scale-[0.98]"
                    >
                      {mediaUrl ? (
                        <div className="relative aspect-[4/3] w-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                          {isVideo ? (
                            <video
                              src={mediaUrl}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src={mediaUrl}
                              alt={post.content?.slice(0, 60) || "Gönderi medyası"}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          )}
                          {isVideo && (
                            <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="p-3.5 pb-2 flex-1 flex flex-col justify-between bg-gradient-to-br from-[var(--md-sys-color-primary)]/[0.06] via-transparent to-indigo-500/[0.06]">
                          <p className="text-[12.5px] sm:text-[13px] leading-snug font-medium text-[var(--md-sys-color-on-surface)] line-clamp-5 whitespace-pre-wrap break-words">
                            {post.content}
                          </p>
                        </div>
                      )}

                      <div className="p-3 flex flex-col gap-2">
                        {mediaUrl && post.content && (
                          <p className="text-[12px] text-[var(--md-sys-color-on-surface)] line-clamp-2 leading-snug">
                            {post.content}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[var(--md-sys-color-outline-variant)]/30">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Avatar
                              url={post.user?.avatarUrl}
                              name={post.user?.displayName || post.user?.username || "Kullanıcı"}
                              size="xs"
                              className="w-5 h-5 shrink-0"
                            />
                            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                              {(post.user?.displayName || post.user?.username || "").split(" ")[0]}
                            </span>
                            {post.user?.isVerified && (
                              <VerifiedBadge
                                iconClassName="w-3 h-3 text-[var(--md-sys-color-primary)] shrink-0"
                                withModal={false}
                              />
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums shrink-0">
                            <span className="inline-flex items-center gap-0.5">
                              <Heart className="w-3 h-3" />
                              {post.likeCount || 0}
                            </span>
                            <span className="inline-flex items-center gap-0.5">
                              <MessageCircle className="w-3 h-3" />
                              {post.commentCount || 0}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {!hasMore && (
                <div className="text-center py-4 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium select-none">
                  Tüm güncel gönderileri gördün
                </div>
              )}
            </>
          ) : (
            <>
              <div className="w-full flex flex-col">
              {filteredPosts.map((post, idx) => (
                <React.Fragment key={post.id}>
                  <PostCard
                    post={post}
                    index={idx}
                    isKeyboardFocused={focusedIndex === idx}
                    onPostDeleted={handlePostDeleted}
                  />

                  {/* Organic Suggested Creators Carousel woven cleanly after 2nd post */}
                  {(activePrimaryTab === "for_you" || activePrimaryTab === "following") && idx === 1 && (
                    <div className="empty:hidden">
                      <FeedSuggestedUsers />
                    </div>
                  )}

                  {/* In-Feed Horizontal Video Discovery Strip every 5 posts (unique videos, never repeated) */}
                  {(activePrimaryTab === "for_you" || activePrimaryTab === "following") &&
                    (idx + 1) % 5 === 0 && (() => {
                      const stripIndex = Math.floor((idx + 1) / 5) - 1;
                      const sliceStart = stripIndex * 5;
                      const videoSlice = recommendedVideos.slice(sliceStart, sliceStart + 5);
                      if (videoSlice.length === 0) return null;
                      return <RecommendedVideosStrip videos={videoSlice} />;
                    })()}

                  {/* Organic Real-Data Projects Discovery Shelf after 4th post */}
                  {activePrimaryTab === "for_you" && idx === 3 && featuredProjects.length > 0 && (
                    <section aria-label="Topluluktan Projeler" className="w-full gs-post-card p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2 mb-3.5">
                        <div>
                          <h2 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
                            Topluluktan Projeler
                          </h2>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                            Genç geliştiricilerin son paylaştığı çalışmalar
                          </p>
                        </div>
                        <Link
                          to="/projects"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0"
                        >
                          <span>Tümünü Gör</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>

                      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                        {featuredProjects.slice(0, 5).map((proj) => (
                          <Link
                            key={proj.id}
                            to={`/projects/${proj.id}`}
                            className="group w-[224px] shrink-0 rounded-[20px] bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)]/75 hover:bg-[var(--md-sys-color-surface-container)] dark:hover:bg-[var(--md-sys-color-surface-container-high)] p-4 flex flex-col justify-between gap-2.5 transition-colors"
                          >
                            <div>
                              {proj.category && (
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)] mb-1 truncate">
                                  {proj.category}
                                </p>
                              )}
                              <h3 className="text-xs sm:text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] line-clamp-1 transition-colors">
                                {proj.title}
                              </h3>
                              {proj.description && (
                                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-1 leading-relaxed">
                                  {proj.description}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)] pt-2 border-t border-[var(--md-sys-color-outline-variant)]/35">
                              <span className="truncate">
                                {proj.username ? `@${proj.username}` : "Proje"}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0 transition-colors" />
                            </div>
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Projects Discovery Shelf preserved above; Suggested Users card sits cleanly at top of stream */}
                </React.Fragment>
              ))}
              </div>

              {!hasMore && (
                <div className="pt-2 pb-4 flex flex-col gap-4">
                  <div className="text-center py-4 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium select-none">
                    Tüm güncel gönderileri gördün
                  </div>
                </div>
              )}
            </>
          )}

          {hasMore && !loading && posts.length > 0 && (
            <div ref={loadMoreRef} className="py-5 flex justify-center">
              {loadingMore && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container)] text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--md-sys-color-primary)]" />
                  <span>Daha fazla gönderi yükleniyor...</span>
                </div>
              )}
            </div>
          )}

          {/* Semantic Internal-Linking Footer for Guests, Users & Search Crawlers */}
          <footer
            aria-label="Genç Sosyal Alt Bağlantıları"
            className="mt-4 pt-5 pb-4 px-4 border-t border-[var(--lg-border)] flex flex-col gap-2.5 text-[12px] text-[var(--md-sys-color-on-surface-variant)]"
          >
            <nav aria-label="Platform Bağlantıları" className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-medium">
              <Link to="/explore" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
                Keşfet
              </Link>
              <Link to="/communities" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
                Topluluklar
              </Link>
              <Link to="/projects" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
                Projeler
              </Link>
              <Link to="/ai" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
                Genç AI
              </Link>
              <Link to="/quiz" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
                Genç Quiz
              </Link>
              <Link to="/profile/gencsosyal" className="hover:text-[var(--md-sys-color-primary)] transition-colors font-semibold">
                @gencsosyal
              </Link>
            </nav>
            <nav aria-label="Yasal Bağlantılar" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] opacity-85">
              <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                Gizlilik Politikası
              </Link>
              <span>·</span>
              <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                KVKK Aydınlatma Metni
              </Link>
              <span>·</span>
              <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                Kullanım Şartları
              </Link>
              <span>·</span>
              <Link to="/sitemap" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                Site Haritası
              </Link>
              <span className="ml-auto">© {new Date().getFullYear()} Genç Sosyal</span>
            </nav>
          </footer>
        </div>
      </div>

      {/* M3 SMALL FAB: SCROLL TO TOP */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 12 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              triggerHaptic("light");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="Başa dön"
            title="Başa dön"
            className="m3-fab fixed bottom-[calc(154px+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 md:right-6 z-30 w-10 h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center active:scale-95 cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* M3 DIALOG: KEYBOARD SHORTCUTS */}
      <AnimatePresence>
        {showKeyboardHelp && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="keyboard-help-title"
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 overflow-hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowKeyboardHelp(false)}
              className="fixed inset-0 bg-black/45 dark:bg-black/65"
            />
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="relative w-full max-w-md bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] rounded-t-[28px] sm:rounded-[28px] shadow-[var(--md-elevation-3)] p-6 z-10 overflow-hidden"
            >
              <div className="pt-0.5 pb-3 flex justify-center items-center sm:hidden">
                <div className="w-9 h-1 bg-[var(--md-sys-color-on-surface-variant)]/40 rounded-full" />
              </div>

              <div className="flex items-center justify-between pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
                    <Command className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3
                      id="keyboard-help-title"
                      className="text-base font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight"
                    >
                      Klavye Kısayolları
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      Akışta hızlı gezinme tuşları
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowKeyboardHelp(false)}
                  aria-label="Kapat"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-2 space-y-1">
                {[
                  { keys: ["J", "↓"], label: "Sonraki gönderiye odaklan" },
                  { keys: ["K", "↑"], label: "Önceki gönderiye odaklan" },
                  { keys: ["L"], label: "Odaklanılan gönderiyi beğen" },
                  { keys: ["R"], label: "Odaklanılan gönderiyi yeniden paylaş" },
                  { keys: ["C"], label: "Yeni gönderi kutusuna odaklan" },
                  { keys: ["."], label: "Akışı baştan yenile" },
                  { keys: ["?", "H"], label: "Kısayollar penceresini aç / kapat" },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs py-2 px-3 rounded-xl hover:bg-[var(--md-sys-color-on-surface)]/6 transition-colors"
                  >
                    <span className="text-[var(--md-sys-color-on-surface)] font-medium">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {item.keys.map((k, kIdx) => (
                        <kbd
                          key={kIdx}
                          className="min-w-[26px] text-center px-2 py-0.5 rounded-lg bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-highest)] text-[11px] font-mono font-semibold text-[var(--md-sys-color-on-surface)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowKeyboardHelp(false)}
                  className="px-6 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold text-xs transition-all active:scale-95 cursor-pointer"
                >
                  Anlaşıldı
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
