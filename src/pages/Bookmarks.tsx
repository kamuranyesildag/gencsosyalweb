import { useSEO } from "../hooks/useSEO";
import React, { useEffect } from "react";
import { useNavigate } from "react-router";
import { PostCard } from "../components/PostCard";
import { Bookmark, Sparkles } from "lucide-react";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";

export function Bookmarks() {
  useSEO({ allowIndexing: false });
  const navigate = useNavigate();
  const { data: posts, setData: setPosts, loading, loadingMore, hasMore, loadInitial, loadMore } = usePagination("/bookmarks");

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  return (
    <div className="flex flex-col h-full w-full max-w-2xl mx-auto min-h-screen bg-transparent">
      {/* Sticky M3 Header */}
      <header className="sticky top-0 md:top-[64px] z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)]/50 px-4 sm:px-6 py-3.5 flex items-center gap-3 transition-colors">
        <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
          <Bookmark className="w-4.5 h-4.5" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
            Kaydedilenler
          </h1>
          <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
            Daha sonra incelemek için sakladığın gönderiler
          </p>
        </div>
      </header>

      {/* Content */}
      <div className="flex flex-col flex-1 pb-24">
        {loading ? (
          <SkeletonList count={3} className="p-4 sm:p-6" />
        ) : posts.length > 0 ? (
          <div className="p-3 sm:p-4 flex flex-col gap-3.5">
            <InfiniteScroll items={posts} hasMore={hasMore} isLoading={loadingMore} onLoadMore={loadMore} renderItem={(post) => (<PostCard key={post.id} post={{ ...post, isSaved: true }} onPostDeleted={(id) => setPosts(prev => prev.filter((p: any) => p.id !== id))} onBookmarkToggled={(id, isSaved) => { if (!isSaved) setPosts(prev => prev.filter((p: any) => p.id !== id)); }} />)} />
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6">
            <EmptyState
              icon={<Bookmark className="w-7 h-7" />}
              title="Kaydedilen Gönderi Yok"
              description="Daha sonra tekrar incelemek istediğiniz gönderilerin altındaki yer imi simgesine dokunarak kaydedebilirsiniz."
              action={{ label: "Keşfet", onClick: () => navigate("/explore") }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
