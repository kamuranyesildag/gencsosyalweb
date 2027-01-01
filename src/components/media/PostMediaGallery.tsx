import React, { Suspense, lazy, useMemo, useState } from "react";
import { ImageOff, Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";
import { PostVideoPlayer } from "./PostVideoPlayer";
import { FloatingLikersOverlay, type PostLiker } from "./FloatingLikersOverlay";

const MediaLightboxModal = lazy(() =>
  import("./MediaLightboxModal").then((m) => ({
    default: m.MediaLightboxModal,
  }))
);

interface PostMediaGalleryProps {
  media: (string | any)[];
  user?: {
    username: string;
    displayName?: string;
    avatarUrl?: string;
    isVerified?: boolean;
  };
  createdAt?: string;
  className?: string;
  recentLikers?: PostLiker[];
  likeCount?: number;
  postId?: number | string;
}

interface ImageTileProps {
  src: string;
  alt: string;
  className?: string;
  onClick: (e: React.MouseEvent) => void;
  overlayBadge?: string;
  ariaLabel?: string;
  aspectClass?: string;
  aspectStyle?: React.CSSProperties;
}

const ImageTile = React.memo(function ImageTile({
  src,
  alt,
  className,
  onClick,
  overlayBadge,
  ariaLabel,
  aspectClass = "w-full h-full object-cover",
  aspectStyle,
}: ImageTileProps) {
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel || alt}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(e as any);
        }
      }}
      style={aspectStyle}
      className={cn(
        "relative overflow-hidden bg-slate-100 dark:bg-[#101C38] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
        className
      )}
    >
      {/* Loading Skeleton */}
      {!loaded && !hasError && (
        <div className="absolute inset-0 bg-slate-200 dark:bg-[#142244] animate-pulse flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-slate-400 dark:text-slate-600" />
        </div>
      )}

      {/* Error Fallback */}
      {hasError ? (
        <div className="w-full h-full min-h-[140px] flex flex-col items-center justify-center gap-1.5 p-3 text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-[#101C38]">
          <ImageOff className="w-6 h-6 stroke-[1.5]" />
          <span className="text-[11px] font-medium">Görsel yüklenemedi</span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(true);
            setHasError(true);
          }}
          className={cn(
            aspectClass,
            "transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-[1.02]",
            !loaded && "opacity-0",
            loaded && "opacity-100"
          )}
        />
      )}

      {/* Dynamic +N Overlay Badge for 5+ images */}
      {overlayBadge && (
        <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 transition-colors group-hover:bg-black/55">
          <div className="px-4 py-2 rounded-full bg-slate-900/75 backdrop-blur-md border border-white/25 text-white flex items-center gap-1.5 shadow-lg">
            <span className="text-base sm:text-lg font-bold tracking-tight leading-none">
              {overlayBadge}
            </span>
            <span className="text-xs font-semibold text-white/90">
              daha
            </span>
          </div>
        </div>
      )}
    </div>
  );
});

export const PostMediaGallery = React.memo(function PostMediaGallery({
  media,
  user,
  createdAt,
  className,
  recentLikers,
  likeCount,
  postId,
}: PostMediaGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const parsedMedia = useMemo(() => {
    if (!media || !Array.isArray(media)) return [];
    return media.map((item) => {
      const url = typeof item === "string" ? item : item?.url || item?.mediaUrl || "";
      const type = typeof item === "string" ? "" : item?.type || item?.mediaType || "";
      const width = typeof item === "object" && item?.width ? Number(item.width) : null;
      const height = typeof item === "object" && item?.height ? Number(item.height) : null;
      const isVideo =
        type.includes("video") ||
        url.match(/\.(mp4|webm|ogg)$/i) ||
        url.includes("video");

      return {
        raw: item,
        url,
        type,
        width,
        height,
        isVideo,
      };
    });
  }, [media]);

  if (parsedMedia.length === 0) {
    return null;
  }

  const openLightboxAt = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setLightboxIndex(index);
  };

  const videoCount = parsedMedia.filter((m) => m.isVideo).length;
  const imageCount = parsedMedia.length - videoCount;

  const likersOverlayNode =
    recentLikers && recentLikers.length > 0 ? (
      <FloatingLikersOverlay
        variant="media"
        likers={recentLikers}
        likeCount={likeCount}
        postId={postId}
      />
    ) : null;

  const renderLightbox = () =>
    lightboxIndex !== null ? (
      <Suspense fallback={null}>
        <MediaLightboxModal
          isOpen
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          media={parsedMedia.map((m) => m.url)}
          user={user}
          createdAt={createdAt}
        />
      </Suspense>
    ) : null;

  // Case A: Pure video (or single video)
  if (videoCount > 0 && imageCount === 0) {
    return (
      <div className={cn("mt-2.5 mb-1 flex flex-col gap-2", className)}>
        {parsedMedia.map((vid, idx) => (
          <PostVideoPlayer
            key={vid.url || idx}
            src={vid.url}
            onOpenLightbox={() => setLightboxIndex(idx)}
            overlay={idx === 0 ? likersOverlayNode : undefined}
          />
        ))}
        {renderLightbox()}
      </div>
    );
  }

  // Case B: Pure images
  if (videoCount === 0) {
    const total = parsedMedia.length;
    const singleItem = parsedMedia[0];
    const singleAspectStyle: React.CSSProperties | undefined =
      total === 1 && singleItem?.width && singleItem?.height && singleItem.width > 0 && singleItem.height > 0
        ? {
            aspectRatio: `${Math.max(0.75, Math.min(2.0, singleItem.width / singleItem.height))}`,
          }
        : undefined;

    return (
      <div className={cn("relative mt-2.5 mb-1 select-none", className)}>
        {likersOverlayNode}
        {/* 1 PHOTO: Reserved aspect ratio / min-height prevents CLS while preserving natural fit */}
        {total === 1 && (
          <div className="w-full rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] shadow-xs bg-slate-100 dark:bg-[#0B1329] max-h-[520px] flex items-center justify-center">
            <ImageTile
              src={singleItem.url}
              alt="Gönderi görseli"
              aspectClass="w-full h-auto max-h-[520px] object-contain"
              aspectStyle={singleAspectStyle}
              onClick={(e) => openLightboxAt(0, e)}
              className="w-full min-h-[220px] sm:min-h-[280px] max-h-[520px] flex items-center justify-center"
            />
          </div>
        )}

        {/* 2 PHOTOS: Clean dual column */}
        {total === 2 && (
          <div className="grid grid-cols-2 gap-1.5 h-[240px] sm:h-[320px] rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
            <ImageTile
              src={parsedMedia[0].url}
              alt="Görsel 1"
              onClick={(e) => openLightboxAt(0, e)}
              className="h-full"
            />
            <ImageTile
              src={parsedMedia[1].url}
              alt="Görsel 2"
              onClick={(e) => openLightboxAt(1, e)}
              className="h-full"
            />
          </div>
        )}

        {/* 3 PHOTOS: Asymmetric balanced layout (1 large on left, 2 stacked on right) */}
        {total === 3 && (
          <div className="grid grid-cols-3 gap-1.5 h-[270px] sm:h-[350px] rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
            <div className="col-span-2 h-full">
              <ImageTile
                src={parsedMedia[0].url}
                alt="Görsel 1"
                onClick={(e) => openLightboxAt(0, e)}
                className="w-full h-full"
              />
            </div>
            <div className="col-span-1 flex flex-col gap-1.5 h-full">
              <ImageTile
                src={parsedMedia[1].url}
                alt="Görsel 2"
                onClick={(e) => openLightboxAt(1, e)}
                className="w-full h-1/2"
              />
              <ImageTile
                src={parsedMedia[2].url}
                alt="Görsel 3"
                onClick={(e) => openLightboxAt(2, e)}
                className="w-full h-1/2"
              />
            </div>
          </div>
        )}

        {/* 4 PHOTOS: 2x2 Balanced Grid */}
        {total === 4 && (
          <div className="grid grid-cols-2 gap-1.5 h-[280px] sm:h-[360px] rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
            {parsedMedia.map((m, idx) => (
              <ImageTile
                key={m.url || idx}
                src={m.url}
                alt={`Görsel ${idx + 1}`}
                onClick={(e) => openLightboxAt(idx, e)}
                className="h-full"
              />
            ))}
          </div>
        )}

        {/* 5+ PHOTOS: First 4 displayed in 2x2 with dynamic +N overlay badge on the 4th */}
        {total >= 5 && (
          <div className="grid grid-cols-2 gap-1.5 h-[280px] sm:h-[360px] rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] shadow-xs">
            {parsedMedia.slice(0, 3).map((m, idx) => (
              <ImageTile
                key={m.url || idx}
                src={m.url}
                alt={`Görsel ${idx + 1}`}
                onClick={(e) => openLightboxAt(idx, e)}
                className="h-full"
              />
            ))}
            {/* 4th tile with +N badge */}
            <ImageTile
              key={parsedMedia[3].url || 3}
              src={parsedMedia[3].url}
              alt="Görsel 4"
              overlayBadge={`+${total - 4}`}
              ariaLabel={`+${total - 4} fotoğraf daha görüntüle`}
              onClick={(e) => openLightboxAt(3, e)}
              className="h-full"
            />
          </div>
        )}

        {/* Fullscreen Lightbox Modal (mounted lazily on click only) */}
        {renderLightbox()}
      </div>
    );
  }

  // Case C: Mixed media (Images & Videos in same post)
  return (
    <div className={cn("mt-2.5 mb-1 flex flex-col gap-2 select-none", className)}>
      {parsedMedia.map((item, idx) => {
        if (item.isVideo) {
          return (
            <PostVideoPlayer
              key={item.url || idx}
              src={item.url}
              onOpenLightbox={() => setLightboxIndex(idx)}
              overlay={idx === 0 ? likersOverlayNode : undefined}
            />
          );
        }

        return (
          <div
            key={item.url || idx}
            className="relative w-full rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/[0.08] shadow-xs max-h-[480px] bg-slate-100 dark:bg-[#0B1329] flex items-center justify-center"
          >
            {idx === 0 && likersOverlayNode}
            <ImageTile
              src={item.url}
              alt={`Medya ${idx + 1}`}
              aspectClass="w-full h-auto max-h-[480px] object-contain"
              onClick={(e) => openLightboxAt(idx, e)}
              className="w-full min-h-[200px]"
            />
          </div>
        );
      })}

      {renderLightbox()}
    </div>
  );
});
