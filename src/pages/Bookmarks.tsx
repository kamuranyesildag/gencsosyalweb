import { useSEO } from "../hooks/useSEO";
import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router";
import { PostCard } from "../components/PostCard";
import { Bookmark, Grid3X3, List, Heart, MessageCircle, Play } from "lucide-react";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton, SkeletonList } from "../components/ui/Skeleton";
import { cn } from "../lib/utils";

export function Bookmarks() {
  useSEO({ allowIndexing: false, title: "Kaydedilenler | Genç Sosyal" });
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const {
    data: posts,
    setData: setPosts,
    loading,
    loadingMore,
    hasMore,
    loadInitial,
    loadMore,
  } = usePagination("/bookmarks");

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  return (
    <div className="flex flex-col w-full max-w-[660px] mx-auto px-3 sm:px-2 pt-3 sm:pt-4 pb-24 md:pb-12 gap-4">
      {/* Liquid Glass Header Card */}
      <header className="m3-card rounded-[24px] px-4 sm:px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Bookmark className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[18px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
              Kaydedilenler
            </h1>
            <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">
              Yalnızca senin görebileceğin kaydedilen gönderiler
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] rounded-full p-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="Liste görünümü"
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer",
              viewMode === "list"
                ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Izgara görünümü"
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer",
              viewMode === "grid"
                ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            <Grid3X3 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex flex-col flex-1 gap-3.5">
        {loading ? (
          viewMode === "grid" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="aspect-square w-full rounded-2xl" />
              ))}
            </div>
          ) : (
            <SkeletonList count={3} />
          )
        ) : posts.length > 0 ? (
          viewMode === "grid" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {posts.map((post: any) => {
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
                    className="group relative aspect-square m3-card rounded-2xl overflow-hidden block"
                  >
                    {mediaUrl ? (
                      isVideo ? (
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
                          alt={post.content?.slice(0, 60) || "Kaydedilen gönderi"}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      )
                    ) : (
                      <div className="w-full h-full p-3.5 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-low)]">
                        <p className="text-[12.5px] font-medium text-[var(--md-sys-color-on-surface)] line-clamp-5 leading-snug break-words">
                          {post.content}
                        </p>
                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] truncate">
                          @{post.user?.username}
                        </span>
                      </div>
                    )}

                    {isVideo && (
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center">
                        <Play className="w-3 h-3 fill-white ml-0.5" />
                      </span>
                    )}

                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs sm:text-sm font-bold">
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
          ) : (
            <div className="flex flex-col gap-3.5">
              <InfiniteScroll
                items={posts}
                hasMore={hasMore}
                isLoading={loadingMore}
                onLoadMore={loadMore}
                renderItem={(post) => (
                  <div key={post.id} className="mb-3.5 last:mb-0">
                    <PostCard
                      post={{ ...post, isSaved: true }}
                      onPostDeleted={(id) => setPosts((prev) => prev.filter((p: any) => p.id !== id))}
                      onBookmarkToggled={(id, isSaved) => {
                        if (!isSaved) setPosts((prev) => prev.filter((p: any) => p.id !== id));
                      }}
                    />
                  </div>
                )}
              />
            </div>
          )
        ) : (
          <div className="m3-card rounded-[24px] p-6">
            <EmptyState
              icon={<Bookmark className="w-7 h-7" />}
              title="Kaydedilen Gönderi Yok"
              description="Daha sonra tekrar incelemek istediğin gönderilerin altındaki kaydet simgesine dokunarak burada saklayabilirsin."
              action={{ label: "Keşfet", onClick: () => navigate("/explore") }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
