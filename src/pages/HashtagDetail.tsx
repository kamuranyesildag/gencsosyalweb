import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import { fetchApi } from "../lib/api";
import { PostCard } from "../components/PostCard";
import { ArrowLeft, Hash } from "lucide-react";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { useSEO } from "../hooks/useSEO";

export function HashtagDetail() {
  const { name } = useParams();
  const navigate = useNavigate();
  const [hashtagInfo, setHashtagInfo] = useState<any>(null);

  useSEO({
    title: name ? `#${name} Etiketi — Trend Gönderiler | Genç Sosyal` : "Hashtag | Genç Sosyal",
    description: name ? `#${name} etiketi altındaki en popüler yazılım projelerini, teknoloji gönderilerini ve genç üretici tartışmalarını hemen keşfedin.` : "Genç Sosyal etiket akışındaki popüler içerikleri keşfedin.",
    canonicalPath: name ? `/hashtags/${encodeURIComponent(name)}` : undefined,
    allowIndexing: true,
  });

  const { data: posts, setData: setPosts, loading, loadingMore, hasMore, loadInitial, loadMore } = usePagination(`/hashtags/${name}`);

  useEffect(() => {
    const loadHashtag = async () => {
      try {
        const res = await fetchApi(`/hashtags/${name}`);
        const json = await res.json();
        if (json.success) {
          setHashtagInfo(json.data.hashtag);
        }
      } catch (e) {
        console.error(e);
      }
    };

    loadHashtag();
    loadInitial();
  }, [name, loadInitial]);

  return (
    <div className="flex flex-col h-full w-full max-w-2xl mx-auto min-h-screen bg-transparent">
      {/* M3 Header */}
      <header className="sticky top-0 md:top-[64px] z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)]/50 px-4 sm:px-6 py-3.5 flex items-center gap-3 transition-colors">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Geri"
          className="w-10 h-10 flex items-center justify-center -ml-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2]" />
        </button>
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-1">
            <span className="text-[var(--md-sys-color-primary)]">#</span>
            {name}
          </h1>
          {hashtagInfo && (
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">{hashtagInfo.usageCount} gönderi</p>
          )}
        </div>
      </header>

      {/* Content */}
      <div className="flex flex-col flex-1 pb-24">
        {loading ? (
          <div className="p-4 sm:p-6 space-y-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : posts.length > 0 ? (
          <div className="p-3 sm:p-4 flex flex-col gap-3.5">
            <InfiniteScroll items={posts} hasMore={hasMore} isLoading={loadingMore} onLoadMore={loadMore} renderItem={(post) => (<PostCard key={post.id} post={post} onPostDeleted={(id) => setPosts(prev => prev.filter((p: any) => p.id !== id))} />)} />
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6">
            <EmptyState
              icon={<Hash className="w-7 h-7" />}
              title="Gönderi Bulunamadı"
              description={`#${name} etiketiyle henüz bir gönderi paylaşılmamış.`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
