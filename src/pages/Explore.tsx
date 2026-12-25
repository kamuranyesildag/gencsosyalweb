import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  Search,
  X,
  Hash,
  Users,
  FileText,
  TrendingUp,
  AlertCircle,
  Heart,
  MessageCircle,
  Play,
  Layers,
  Clock,
  ArrowUpRight,
  BarChart2,
  Rocket,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { fetchApi } from "../lib/api";
import { Avatar } from "../components/ui/Avatar";
import { PostCard } from "../components/PostCard";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton, SkeletonCircle } from "../components/ui/Skeleton";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { toast } from "../components/ui/Toast";
import { cn } from "../lib/utils";

export type ExploreTab = "all" | "users" | "tags" | "posts";

const RECENT_SEARCHES_KEY = "gencsosyal_explore_recent_searches";

const EXPLORE_CATEGORIES = [
  { id: "all", label: "Tümü", query: "" },
  { id: "yazilim", label: "Yazılım", query: "yazilim" },
  { id: "yapayzeka", label: "Yapay Zekâ", query: "yapayzeka" },
  { id: "robotik", label: "Robotik", query: "robotik" },
  { id: "tasarim", label: "Tasarım", query: "tasarim" },
  { id: "teknofest", label: "TEKNOFEST", query: "teknofest", route: "/teknofest" },
  { id: "bilim", label: "Bilim", query: "bilim" },
  { id: "girisim", label: "Girişim", query: "girisim" },
];

export function Explore() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialQ = searchParams.get("q") || "";

  const [query, setQuery] = useState(initialQ);
  const [isSearchActive, setIsSearchActive] = useState(Boolean(initialQ));
  const [activeTab, setActiveTab] = useState<ExploreTab>("all");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Search results state
  const [userResults, setUserResults] = useState<any[]>([]);
  const [tagResults, setTagResults] = useState<any[]>([]);
  const [postResults, setPostResults] = useState<any[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Recent searches (localStorage)
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
    } catch {
      return [];
    }
  });

  // Discovery Mosaic & Suggestions state
  const [mosaicPosts, setMosaicPosts] = useState<any[]>([]);
  const [loadingMosaic, setLoadingMosaic] = useState(true);
  const [trendingTags, setTrendingTags] = useState<any[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<any[]>([]);
  const [followedIds, setFollowedIds] = useState<Set<number>>(new Set());

  const searchInputRef = useRef<HTMLInputElement>(null);
  const { isAuthenticated, user: currentUser } = useAuthStore();
  const { openModal } = useAuthModalStore();

  useSEO({
    title: query.trim()
      ? `"${query}" Arama Sonuçları | Genç Sosyal`
      : "Keşfet — Gündem, Etiketler ve Topluluk | Genç Sosyal",
    description:
      "Genç Sosyal Keşfet ile güncel paylaşımları, popüler etiketleri, teknoloji projelerini, aktif toplulukları ve genç geliştiricileri keşfet.",
    canonicalPath: "/explore",
    allowIndexing: !query.trim(),
  });

  const saveRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {}
  };

  // Load initial Trending Tags & Suggested Users once
  useEffect(() => {
    fetchApi("/hashtags/trending/top?limit=8")
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) setTrendingTags(j.data);
      })
      .catch(() => {});

    fetchApi("/users/suggestions?limit=10")
      .then((r) => r.json())
      .then((j) => {
        const list = Array.isArray(j.data)
          ? j.data
          : Array.isArray(j.data?.suggestions)
          ? j.data.suggestions
          : [];
        setSuggestedUsers(list.filter((u: any) => u && u.id !== currentUser?.id));
      })
      .catch(() => {});
  }, [currentUser?.id]);

  // Load Discovery Mosaic Posts (supports category filtering)
  useEffect(() => {
    let cancelled = false;
    setLoadingMosaic(true);

    const catObj = EXPLORE_CATEGORIES.find((c) => c.id === selectedCategory);
    const endpoint =
      catObj && catObj.query
        ? `/search?q=${encodeURIComponent(catObj.query)}&type=posts&limit=30`
        : `/feed?page=1&limit=30`;

    fetchApi(endpoint)
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        const list = Array.isArray(j.data)
          ? j.data
          : Array.isArray(j.data?.posts)
          ? j.data.posts
          : [];
        // Put media-rich posts first for a cohesive Instagram visual mosaic while keeping all real posts
        const sorted = [...list].sort((a, b) => {
          const aHasMedia = Array.isArray(a.media) && a.media.length > 0 ? 1 : 0;
          const bHasMedia = Array.isArray(b.media) && b.media.length > 0 ? 1 : 0;
          return bHasMedia - aHasMedia;
        });
        setMosaicPosts(sorted);
      })
      .catch(() => {
        if (!cancelled) setMosaicPosts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMosaic(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCategory]);

  // Live Debounced Search across users, tags, posts
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setUserResults([]);
      setTagResults([]);
      setPostResults([]);
      setSearchError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoadingSearch(true);
      setSearchError(null);
      try {
        if (activeTab === "all") {
          const [uRes, tRes, pRes] = await Promise.all([
            fetchApi(`/search?q=${encodeURIComponent(trimmed)}&type=users&limit=8`).then((r) => r.json()),
            fetchApi(`/search?q=${encodeURIComponent(trimmed)}&type=tags&limit=6`).then((r) => r.json()),
            fetchApi(`/search?q=${encodeURIComponent(trimmed)}&type=posts&limit=18`).then((r) => r.json()),
          ]);
          setUserResults(uRes.success && Array.isArray(uRes.data) ? uRes.data : []);
          setTagResults(tRes.success && Array.isArray(tRes.data) ? tRes.data : []);
          setPostResults(pRes.success && Array.isArray(pRes.data) ? pRes.data : []);
        } else {
          const res = await fetchApi(
            `/search?q=${encodeURIComponent(trimmed)}&type=${activeTab}&limit=24`
          );
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            if (activeTab === "users") setUserResults(json.data);
            else if (activeTab === "tags") setTagResults(json.data);
            else setPostResults(json.data);
          } else {
            setSearchError(json.error?.message || "Arama sırasında bir hata oluştu.");
          }
        }
      } catch {
        setSearchError("Arama sunucusuna bağlanılamadı.");
      } finally {
        setLoadingSearch(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query, activeTab]);

  const handleFollowToggle = async (targetUser: any) => {
    if (!isAuthenticated) return openModal();
    const uid = Number(targetUser.id);
    const isNowFollowed = !followedIds.has(uid);

    setFollowedIds((prev) => {
      const next = new Set(prev);
      if (isNowFollowed) next.add(uid);
      else next.delete(uid);
      return next;
    });

    try {
      const res = await fetchApi(`/users/${uid}/follow`, {
        method: isNowFollowed ? "POST" : "DELETE",
      });
      if (res.ok) {
        toast.success(isNowFollowed ? "Takip edildi" : "Takipten çıkıldı");
      }
    } catch {
      toast.error("İşlem gerçekleştirilemedi");
    }
  };

  const handleCancelSearch = () => {
    setQuery("");
    setIsSearchActive(false);
    setUserResults([]);
    setTagResults([]);
    setPostResults([]);
    searchInputRef.current?.blur();
  };

  const isTypingQuery = query.trim().length >= 2;

  return (
    <div className="min-h-screen w-full bg-transparent text-[var(--md-sys-color-on-surface)] gs-scroll-clearance transition-colors">
      {/* 1. CLEAN INSTAGRAM-STYLE FIXED TOP SEARCH HEADER (Global AppHeader is hidden on /explore) */}
      <header className="sticky top-0 z-30 liquid-glass-header border-b border-[var(--lg-border)]">
        <div className="w-full px-4 pt-3 pb-0 space-y-2.5">
          {/* Search Input Row */}
          <div className="flex items-center gap-2.5 pb-1">
            <div className="relative flex-1 group">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onFocus={() => setIsSearchActive(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (!isSearchActive) setIsSearchActive(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && query.trim().length >= 2) {
                    saveRecentSearch(query.trim());
                  }
                }}
                placeholder="Ara: Kişi, #etiket veya gönderi..."
                aria-label="Keşfet Arama"
                className="w-full h-10 liquid-glass-input rounded-lg pl-10 pr-9 text-sm font-normal outline-none placeholder:text-[var(--md-sys-color-on-surface-variant)]"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Metni temizle"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isSearchActive && (
              <button
                type="button"
                onClick={handleCancelSearch}
                className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] px-2 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                İptal
              </button>
            )}
          </div>

          {/* Underline Tabs in Search Mode OR Horizontal Category Strip */}
          {isSearchActive ? (
            <div
              className="flex items-stretch -mx-4 px-2 overflow-x-auto no-scrollbar"
              role="tablist"
              aria-label="Arama Kategorileri"
            >
              {(
                [
                  { id: "all" as ExploreTab, label: "Öne Çıkanlar" },
                  { id: "users" as ExploreTab, label: "Hesaplar" },
                  { id: "tags" as ExploreTab, label: "Etiketler" },
                  { id: "posts" as ExploreTab, label: "Gönderiler" },
                ]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className="gs-underline-tab flex-1"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2.5">
              {EXPLORE_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      if (cat.route) {
                        navigate(cat.route);
                      } else {
                        setSelectedCategory(cat.id);
                      }
                    }}
                    aria-pressed={active}
                    className="gs-chip shrink-0"
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* =================================================================
          2. SEARCH OVERLAY MODE OR INSTAGRAM 3-COLUMN MOSAIC MODE
         ================================================================= */}
      <main className="max-w-4xl mx-auto">
        {isSearchActive ? (
          <div className="px-3 sm:px-5 pt-4 space-y-6">
            {!isTypingQuery ? (
              /* RECENT SEARCHES & POPULAR TAGS BEFORE TYPING */
              <div className="space-y-6">
                {recentSearches.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold">Son Aramalar</h2>
                      <button
                        type="button"
                        onClick={clearAllRecentSearches}
                        className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                      >
                        Tümünü Temizle
                      </button>
                    </div>
                    <div className="divide-y divide-[var(--lg-border)]">
                      {recentSearches.map((term) => (
                        <div
                          key={term}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => setQuery(term)}
                            className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer group"
                          >
                            <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center shrink-0">
                              <Clock className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                            </div>
                            <span className="text-sm font-medium truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                              {term}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRecentSearch(term)}
                            aria-label="Aramayı sil"
                            className="w-8 h-8 rounded-full hover:bg-[var(--md-sys-color-surface-container)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {trendingTags.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                      <h2 className="text-sm font-bold">Popüler Etiketler</h2>
                    </div>
                    <div className="divide-y divide-[var(--lg-border)]">
                      {trendingTags.map((item, idx) => {
                        const tagName = item.name || item.tag;
                        const count = item.postCount ?? item.count ?? 0;
                        return (
                          <button
                            key={tagName || idx}
                            type="button"
                            onClick={() => {
                              saveRecentSearch(`#${tagName}`);
                              navigate(`/hashtags/${encodeURIComponent(tagName)}`);
                            }}
                            className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--md-sys-color-surface-container-low)] rounded-xl px-1 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-full border border-[var(--lg-border)] flex items-center justify-center shrink-0">
                                <Hash className="w-4 h-4 text-[var(--md-sys-color-on-surface)]" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate">#{tagName}</div>
                                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                                  {count} gönderi
                                </div>
                              </div>
                            </div>
                            <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            ) : loadingSearch ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-2">
                    <SkeletonCircle size="md" />
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-4 w-36 rounded-md" />
                      <Skeleton className="h-3 w-24 rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            ) : searchError ? (
              <EmptyState
                icon={<AlertCircle className="w-8 h-8 text-rose-500" />}
                title="Arama Başarısız"
                description={searchError}
              />
            ) : (
              /* LIVE TABBED SEARCH RESULTS */
              <div className="space-y-6">
                {/* 1. Matching Accounts */}
                {(activeTab === "all" || activeTab === "users") &&
                  userResults.length > 0 && (
                    <section className="space-y-2">
                      {activeTab === "all" && (
                        <div className="flex items-center justify-between">
                          <h2 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                            Hesaplar
                          </h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab("users")}
                            className="text-xs font-semibold text-[var(--md-sys-color-primary)] cursor-pointer"
                          >
                            Tümünü Gör
                          </button>
                        </div>
                      )}
                      <div className="divide-y divide-[var(--lg-border)]">
                        {userResults.map((u) => {
                          const isFollowing = followedIds.has(Number(u.id));
                          return (
                            <div
                              key={u.id}
                              className="py-2.5 flex items-center justify-between gap-3"
                            >
                              <Link
                                to={`/profile/${u.username}`}
                                onClick={() => saveRecentSearch(query)}
                                className="flex items-center gap-3 flex-1 min-w-0 group"
                              >
                                <Avatar
                                  url={u.avatarUrl}
                                  name={u.displayName || u.username}
                                  size="md"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1">
                                    <span className="text-sm font-bold truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                      {u.displayName || u.username}
                                    </span>
                                    {u.isVerified && <VerifiedBadge iconClassName="w-3.5 h-3.5" />}
                                  </div>
                                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                                    @{u.username}
                                    {u.bio ? ` · ${u.bio}` : ""}
                                  </p>
                                </div>
                              </Link>

                              {u.id !== currentUser?.id && (
                                <button
                                  type="button"
                                  onClick={() => handleFollowToggle(u)}
                                  className={cn(
                                    "px-4 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap",
                                    isFollowing ? "lg-btn-outline" : "lg-btn-primary"
                                  )}
                                >
                                  {isFollowing ? "Takipte" : "Takip Et"}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                {/* 2. Matching Tags */}
                {(activeTab === "all" || activeTab === "tags") &&
                  tagResults.length > 0 && (
                    <section className="space-y-2">
                      {activeTab === "all" && (
                        <h2 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                          Etiketler
                        </h2>
                      )}
                      <div className="divide-y divide-[var(--lg-border)]">
                        {tagResults.map((tag) => (
                          <Link
                            key={tag.id || tag.name}
                            to={`/hashtags/${encodeURIComponent(tag.name)}`}
                            onClick={() => saveRecentSearch(`#${tag.name}`)}
                            className="py-2.5 flex items-center justify-between gap-3 group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-full border border-[var(--lg-border)] flex items-center justify-center shrink-0">
                                <Hash className="w-4.5 h-4.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-bold group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                  #{tag.name}
                                </div>
                                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                                  {tag.postCount || 0} gönderi
                                </div>
                              </div>
                            </div>
                            <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}

                {/* 3. Matching Posts */}
                {(activeTab === "all" || activeTab === "posts") &&
                  postResults.length > 0 && (
                    <section className="space-y-3">
                      {activeTab === "all" && (
                        <h2 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                          Gönderiler
                        </h2>
                      )}
                      <div className="space-y-3">
                        {postResults.map((post) => (
                          <PostCard
                            key={post.id}
                            post={post}
                            onPostDeleted={(id) =>
                              setPostResults((prev) => prev.filter((p) => p.id !== id))
                            }
                          />
                        ))}
                      </div>
                    </section>
                  )}

                {/* Empty Results Fallback */}
                {((activeTab === "all" &&
                  userResults.length === 0 &&
                  tagResults.length === 0 &&
                  postResults.length === 0) ||
                  (activeTab === "users" && userResults.length === 0) ||
                  (activeTab === "tags" && tagResults.length === 0) ||
                  (activeTab === "posts" && postResults.length === 0)) && (
                  <EmptyState
                    icon={<Search className="w-8 h-8" />}
                    title="Sonuç Bulunamadı"
                    description={`"${query}" aramasıyla eşleşen bir kayıt bulunamadı.`}
                  />
                )}
              </div>
            )}
          </div>
        ) : (
          /* DISCOVERY MODE: CLEAN HAIRLINE TRENDING + 3-COLUMN MOSAIC */
          <div className="w-full">
            {/* Numbered "Gündemdekiler" 1px hairline list */}
            {trendingTags.length > 0 && (
              <section
                aria-label="Gündemdekiler"
                className="border-b border-[var(--lg-border)]"
              >
                <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
                  <TrendingUp className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                    Gündemdekiler
                  </h2>
                </div>
                <ol className="divide-y divide-[var(--lg-border)]">
                  {trendingTags.slice(0, 6).map((item, idx) => {
                    const tagName = item.name || item.tag;
                    const count = item.postCount ?? item.count ?? 0;
                    return (
                      <li key={tagName || idx}>
                        <button
                          type="button"
                          onClick={() => {
                            saveRecentSearch(`#${tagName}`);
                            navigate(`/hashtags/${encodeURIComponent(tagName)}`);
                          }}
                          className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
                        >
                          <span className="w-6 text-xs font-mono font-semibold tabular-nums text-[var(--md-sys-color-outline)]">
                            {idx + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                              #{tagName}
                            </span>
                            <span className="block text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {count} gönderi
                            </span>
                          </span>
                          <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-outline)] shrink-0" />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {loadingMosaic ? (
              <div className="grid grid-cols-3 gap-0.5 sm:gap-1.5 pt-0.5 sm:px-5 sm:pt-3">
                {Array.from({ length: 12 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-square w-full rounded-none sm:rounded-xl" />
                ))}
              </div>
            ) : mosaicPosts.length === 0 ? (
              <div className="px-4 py-12">
                <EmptyState
                  icon={<FileText className="w-8 h-8" />}
                  title="Bu kategoride henüz paylaşım yok"
                  description="Farklı bir kategori seçebilir veya kendi paylaşımını oluşturabilirsin."
                  action={{
                    label: "Tümünü Göster",
                    onClick: () => setSelectedCategory("all"),
                  }}
                />
              </div>
            ) : (
              /* Asymmetric 3-Column Instagram Mosaic */
              <div className="grid grid-cols-3 grid-flow-dense gap-0.5 sm:gap-1.5 pt-0.5 sm:px-5 sm:pt-3">
                {mosaicPosts.map((post, index) => {
                  const mediaList = Array.isArray(post.media) ? post.media : [];
                  const firstMedia = mediaList[0];
                  const mediaUrl =
                    typeof firstMedia === "string"
                      ? firstMedia
                      : firstMedia?.url || firstMedia?.mediaUrl || "";
                  const mediaType =
                    typeof firstMedia === "string"
                      ? ""
                      : firstMedia?.type || firstMedia?.mediaType || "";
                  const isVideo =
                    mediaType.includes("video") || /\.(mp4|webm|ogg)$/i.test(mediaUrl);

                  // Every 10-item block features one tall vertical spotlight tile (Instagram pattern)
                  const blockIndex = Math.floor(index / 5);
                  const isTallFeature = index % 5 === 2 && Boolean(mediaUrl);

                  return (
                    <Link
                      key={post.id}
                      to={`/post/${post.id}`}
                      className={cn(
                        "group relative overflow-hidden bg-[var(--md-sys-color-surface-container)] sm:rounded-xl block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                        isTallFeature
                          ? cn(
                              "row-span-2 aspect-[1/2.02]",
                              blockIndex % 2 === 0 ? "col-start-3" : "col-start-1"
                            )
                          : "aspect-square"
                      )}
                    >
                      {mediaUrl ? (
                        isVideo ? (
                          <video
                            src={mediaUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                          />
                        ) : (
                          <img
                            src={mediaUrl}
                            alt={post.content?.slice(0, 60) || "Keşfet gönderisi"}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                          />
                        )
                      ) : (
                        /* Cohesive Carbon-Neutral Typographic Tile for Text/Poll Posts */
                        <div className="w-full h-full p-2.5 sm:p-4 flex flex-col justify-between bg-[var(--lg-bg)] border border-[var(--lg-border)]">
                          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            <span className="truncate">@{post.user?.username || "uye"}</span>
                            {post.postType === "POLL" && (
                              <BarChart2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] sm:text-xs font-semibold text-[var(--md-sys-color-on-surface)] line-clamp-4 leading-snug">
                            {post.content || "Paylaşım"}
                          </p>
                          <div className="flex items-center gap-2.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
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
                      )}

                      {/* Top-right Video / Multi-slide Indicator */}
                      {isVideo ? (
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center">
                          <Play className="w-3 h-3 fill-white" />
                        </div>
                      ) : mediaList.length > 1 ? (
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center">
                          <Layers className="w-3 h-3" />
                        </div>
                      ) : null}

                      {/* Desktop Hover Overlay */}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs sm:text-sm font-bold tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-4 h-4 fill-white" />
                          {post.likeCount || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="w-4 h-4 fill-white" />
                          {post.commentCount || 0}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Suggested Creators Strip Beneath Mosaic */}
            {suggestedUsers.length > 0 && (
              <section className="px-3 sm:px-5 pt-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-bold">Keşfedilecek Üreticiler</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchActive(true);
                      setActiveTab("users");
                      setTimeout(() => searchInputRef.current?.focus(), 40);
                    }}
                    className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                  >
                    Ara
                  </button>
                </div>

                <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-2">
                  {suggestedUsers.map((u) => {
                    const isFollowing = followedIds.has(Number(u.id));
                    return (
                      <div
                        key={u.id}
                        className="min-w-[155px] max-w-[170px] liquid-glass rounded-2xl p-4 flex flex-col items-center text-center justify-between shrink-0"
                      >
                        <Link
                          to={`/profile/${u.username}`}
                          className="flex flex-col items-center group"
                        >
                          <Avatar
                            url={u.avatarUrl}
                            name={u.displayName || u.username}
                            size="lg"
                            className="w-14 h-14 mb-2.5 group-hover:scale-105 transition-transform"
                          />
                          <div className="flex items-center justify-center gap-1 max-w-full">
                            <span className="text-xs sm:text-sm font-bold truncate">
                              {u.displayName || u.username}
                            </span>
                            {u.isVerified && (
                              <VerifiedBadge iconClassName="w-3.5 h-3.5 shrink-0" withModal={false} />
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-1 mt-0.5">
                            @{u.username}
                          </p>
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleFollowToggle(u)}
                          className={cn(
                            "w-full mt-3 py-1.5 px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap",
                            isFollowing ? "lg-btn-outline" : "lg-btn-primary"
                          )}
                        >
                          {isFollowing ? "Takipte" : "Takip Et"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Quick Portal Shortcut to Projects Showcase */}
            <div className="px-3 sm:px-5 pb-4">
              <Link
                to="/projects"
                className="liquid-glass rounded-2xl hover:border-[var(--md-sys-color-primary)]/40 px-4 py-3.5 flex items-center justify-between gap-3 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      Genç Üretici Projelerini İncele
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                      Açık kaynak yazılımlar, TEKNOFEST prototipleri ve takım projeleri
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
export default Explore;
