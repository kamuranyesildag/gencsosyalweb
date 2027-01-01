import React from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, Clapperboard, Eye, Play } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { triggerHaptic } from "../../utils/haptics";

export interface RecommendedVideoItem {
  id: number;
  publicId?: string | null;
  content: string | null;
  viewCount?: number;
  mediaUrl: string;
  thumbnailUrl?: string | null;
  duration?: number | null;
  user: {
    id: number;
    username: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    isVerified?: boolean;
  };
}

const TEST_PATTERN = /\b(test|dummy|sample|lorem|fake|placeholder|deneme_bot)\b/i;

export function extractRecommendedVideos(rawPosts: any[]): RecommendedVideoItem[] {
  if (!Array.isArray(rawPosts)) return [];
  const seenIds = new Set<number>();
  const videos: RecommendedVideoItem[] = [];

  for (const post of rawPosts) {
    const id = Number(post?.id);
    if (!id || seenIds.has(id)) continue;

    const username = String(post?.user?.username || "");
    const displayName = String(post?.user?.displayName || "");
    const caption = String(post?.content || "");

    // Exclude test/dummy/deleted accounts or placeholder content
    if (!username || TEST_PATTERN.test(username) || TEST_PATTERN.test(displayName)) {
      continue;
    }

    const mediaList = Array.isArray(post?.media) ? post.media : [];
    const videoMedia = mediaList.find((m: any) => {
      const url = typeof m === "string" ? m : m?.mediaUrl || m?.url || "";
      const type = typeof m === "object" ? String(m?.mediaType || m?.type || "").toLowerCase() : "";
      return (
        type.includes("video") ||
        /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)
      );
    });

    if (!videoMedia) continue;

    const mediaUrl =
      typeof videoMedia === "string"
        ? videoMedia
        : videoMedia.mediaUrl || videoMedia.url || "";
    if (!mediaUrl) continue;

    // Optional separate image thumbnail if present on post media
    const imageFallback = mediaList.find((m: any) => {
      if (typeof m !== "object") return false;
      const t = String(m?.mediaType || m?.type || "").toLowerCase();
      return t.includes("image") && (m?.mediaUrl || m?.url);
    });
    const thumbnailUrl =
      (typeof videoMedia === "object" && (videoMedia.thumbnailUrl || videoMedia.posterUrl)) ||
      (imageFallback ? imageFallback.mediaUrl || imageFallback.url : null);

    seenIds.add(id);
    videos.push({
      id,
      publicId: post.publicId || null,
      content: caption.trim() || null,
      viewCount: Number(post.viewCount || 0),
      mediaUrl,
      thumbnailUrl,
      duration: typeof videoMedia === "object" ? videoMedia.duration ?? null : null,
      user: {
        id: Number(post.user?.id || 0),
        username,
        displayName: post.user?.displayName || null,
        avatarUrl: post.user?.avatarUrl || null,
        isVerified: Boolean(post.user?.isVerified),
      },
    });
  }

  return videos;
}

function formatViews(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return "Yeni";
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}B`;
  return String(count);
}

interface RecommendedVideosStripProps {
  videos: RecommendedVideoItem[];
}

export const RecommendedVideosStrip = React.memo(function RecommendedVideosStrip({
  videos,
}: RecommendedVideosStripProps) {
  const navigate = useNavigate();

  // Never render strip if no real community videos are available
  if (!videos || videos.length === 0) return null;

  return (
    <section
      aria-label="Senin İçin Önerilen Videolar"
      className="w-full gs-post-card py-4 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Clapperboard className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
            <h2 className="text-[14.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
              Senin İçin Önerilen Videolar
            </h2>
          </div>
          <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
            Topluluktan keşfedebileceğin videolar.
          </p>
        </div>

        <Link
          to="/scroll"
          onClick={() => triggerHaptic("selection")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0 py-1 px-2 rounded-full"
        >
          <span>Scroll</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Horizontal 9:16 Vertical Video Cards */}
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory touch-pan-x overscroll-x-contain px-4 pb-0.5">
        {videos.map((video) => (
          <button
            key={video.id}
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              navigate(`/scroll?postId=${video.id}`, {
                state: { initialPostId: video.id },
              });
            }}
            aria-label={`${video.user.displayName || video.user.username} videosunu Scroll'da izle`}
            className="group relative w-[148px] sm:w-[162px] aspect-[9/16] shrink-0 snap-start rounded-[18px] overflow-hidden bg-[#101827] border border-[var(--lg-border)] text-left cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3478F6]"
          >
            {/* Thumbnail-only media (NO autoplay to preserve battery & 60 FPS) */}
            {video.thumbnailUrl ? (
              <img
                src={video.thumbnailUrl}
                alt={video.content?.slice(0, 60) || `@${video.user.username} videosu`}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
            ) : (
              <>
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-[#101827] via-[#1B2330] to-[#132944]"
                />
                <video
                  src={`${video.mediaUrl}#t=0.1`}
                  muted
                  playsInline
                  preload="metadata"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
              </>
            )}

            {/* Bottom dark gradient for crisp caption legibility */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#080C14]/95 via-[#080C14]/35 to-[#080C14]/25"
            />

            {/* Top Selective Liquid Glass User Badge */}
            <div className="absolute top-2 left-2 right-2 z-10 flex items-center">
              <span className="gs-selective-glass-badge inline-flex items-center gap-1.5 max-w-full px-2 py-1 rounded-full">
                <Avatar
                  url={video.user.avatarUrl}
                  name={video.user.displayName || video.user.username}
                  size="xs"
                  className="w-4 h-4 shrink-0"
                />
                <span className="text-[10.5px] font-semibold text-[#F5F7FA] truncate">
                  @{video.user.username}
                </span>
              </span>
            </div>

            {/* Subtle Center Play Indicator */}
            <span
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 border border-white/25 text-white flex items-center justify-center transition-transform duration-150 group-hover:scale-110 group-hover:bg-[#3478F6]/85"
            >
              <Play className="w-4 h-4 fill-white ml-0.5" />
            </span>

            {/* Bottom Caption + Views */}
            <div className="absolute inset-x-0 bottom-0 z-10 p-2.5 space-y-1.5">
              {video.content && (
                <p className="text-[11.5px] font-medium text-[#F5F7FA] leading-snug line-clamp-2 break-words">
                  {video.content}
                </p>
              )}
              <div className="flex items-center justify-between gap-1 text-[10.5px] font-semibold text-[#D6DFEC]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Eye className="w-3 h-3 text-[#35C6D8]" />
                  <span>{formatViews(video.viewCount || 0)}</span>
                </span>
                <span className="text-[10px] text-[#93C5FD] font-semibold">İzle</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
});
