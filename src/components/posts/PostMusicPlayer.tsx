import React, { useEffect, useRef, useState } from "react";
import { Music, Play, Pause, Volume2, VolumeX } from "lucide-react";
import {
  useFeedMusicPlayer,
  formatMusicSecClock,
  isSafeAppleMediaClientUrl,
} from "../../context/useFeedMusicPlayer";
import { useStoryViewerStore } from "../../context/useStoryViewerStore";
import { useStoryCreateModalStore } from "../../context/useStoryCreateModal";
import { cn } from "../../lib/utils";

export interface PostMusicTrackInfo {
  id?: number | string;
  externalId?: string;
  title: string;
  artist: string;
  album?: string | null;
  artworkUrl?: string | null;
  previewUrl?: string | null;
  durationSec?: number;
  coverColor?: string | null;
}

interface PostMusicPlayerProps {
  postId: number;
  musicTrack: PostMusicTrackInfo;
  musicStartSec?: number | null;
  musicSnippetSec?: number | null;
  className?: string;
}

export function PostMusicPlayer({
  postId,
  musicTrack,
  musicStartSec = 0,
  musicSnippetSec = 15,
  className,
}: PostMusicPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [artworkFailed, setArtworkFailed] = useState(false);

  const activePostId = useFeedMusicPlayer((s) => s.activePostId);
  const isPlaying = useFeedMusicPlayer((s) => s.isPlaying);
  const isMuted = useFeedMusicPlayer((s) => s.isMuted);
  const currentSec = useFeedMusicPlayer((s) => s.currentSec);
  const snippetStartSec = useFeedMusicPlayer((s) => s.snippetStartSec);
  const snippetEndSec = useFeedMusicPlayer((s) => s.snippetEndSec);
  const errorPostId = useFeedMusicPlayer((s) => s.errorPostId);
  const togglePlay = useFeedMusicPlayer((s) => s.togglePlay);
  const autoPlayInView = useFeedMusicPlayer((s) => s.autoPlayInView);
  const clearManualPause = useFeedMusicPlayer((s) => s.clearManualPause);
  const toggleMute = useFeedMusicPlayer((s) => s.toggleMute);
  const stop = useFeedMusicPlayer((s) => s.stop);

  const isStoryViewerOpen = useStoryViewerStore((s) => s.isOpen);
  const isStoryCreateOpen = useStoryCreateModalStore((s) => s.isOpen);

  const isActive = activePostId === postId;
  const isThisPlaying = isActive && isPlaying;
  const hasPlaybackError = errorPostId === postId;

  const safeStart = Math.max(0, Math.min(29, Math.round(musicStartSec ?? 0)));
  const safeSnippet = Math.max(5, Math.min(30, Math.round(musicSnippetSec ?? 15)));
  const canPlayAudio = isSafeAppleMediaClientUrl(musicTrack.previewUrl);
  const showArtwork =
    Boolean(musicTrack.artworkUrl) &&
    !artworkFailed &&
    isSafeAppleMediaClientUrl(musicTrack.artworkUrl);

  // Cleanly stop audio if this card unmounts while playing
  useEffect(() => {
    return () => {
      useFeedMusicPlayer.getState().stop(postId);
    };
  }, [postId]);

  const hasActiveTrack = activePostId !== null;

  // Auto-play unmuted when this music card enters view (unless story modal is open),
  // and cleanly stop when scrolled completely off-screen
  useEffect(() => {
    if (!canPlayAudio || !containerRef.current || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (!entry.isIntersecting) {
          stop(postId);
          clearManualPause(postId);
          return;
        }

        if (
          entry.intersectionRatio >= 0.5 &&
          !useStoryViewerStore.getState().isOpen &&
          !useStoryCreateModalStore.getState().isOpen
        ) {
          autoPlayInView(postId, musicTrack.previewUrl, safeStart, safeSnippet);
        }
      },
      { threshold: [0.05, 0.55] }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [
    canPlayAudio,
    postId,
    musicTrack.previewUrl,
    safeStart,
    safeSnippet,
    isStoryViewerOpen,
    isStoryCreateOpen,
    hasActiveTrack,
    autoPlayInView,
    clearManualPause,
    stop,
  ]);

  const effectiveSpan = Math.max(1, snippetEndSec - snippetStartSec || safeSnippet);
  const progressPct = isActive
    ? Math.max(0, Math.min(100, ((currentSec - snippetStartSec) / effectiveSpan) * 100))
    : 0;

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "mt-2.5 mb-2 rounded-2xl border transition-all overflow-hidden",
        isThisPlaying
          ? "border-sky-500/45 bg-sky-500/[0.08] dark:bg-sky-500/[0.12] shadow-xs"
          : "border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.03]",
        className
      )}
    >
      <div className="flex items-center gap-3 p-2.5 sm:px-3 sm:py-2.5">
        {/* Album Cover / Animated Equalizer */}
        <div className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-zinc-800 flex items-center justify-center shadow-xs">
          {showArtwork ? (
            <img
              src={musicTrack.artworkUrl!}
              alt={musicTrack.album || musicTrack.title}
              referrerPolicy="no-referrer"
              onError={() => setArtworkFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              style={{ backgroundColor: musicTrack.coverColor || "#38BDF8" }}
              className="w-full h-full flex items-center justify-center text-zinc-950"
            >
              <Music className="w-5 h-5" />
            </div>
          )}

          {isThisPlaying && !isMuted && (
            <div className="absolute inset-0 bg-black/45 flex items-end justify-center gap-0.5 pb-2">
              <span className="w-1 bg-sky-400 rounded-full animate-[bounce_0.8s_infinite_0ms] h-3" />
              <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_infinite_150ms] h-4.5" />
              <span className="w-1 bg-sky-400 rounded-full animate-[bounce_0.8s_infinite_300ms] h-2.5" />
            </div>
          )}
        </div>

        {/* Track Title, Artist & Snippet Timing */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Music className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <p className="text-[13px] font-bold text-slate-900 dark:text-slate-100 truncate leading-tight">
              {musicTrack.title}
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {musicTrack.artist}
          </p>
          <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300/90 tabular-nums mt-0.5 truncate">
            {hasPlaybackError
              ? "Ses önizlemesi şu anda oynatılamıyor"
              : isActive
              ? `${formatMusicSecClock(currentSec)} / ${formatMusicSecClock(snippetEndSec)}`
              : `Başlangıç ${formatMusicSecClock(safeStart)} · ${safeSnippet} sn`}
          </p>
        </div>

        {/* Controlled Mute/Unmute & Play/Pause Actions */}
        {canPlayAudio && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleMute();
              }}
              aria-label={isMuted ? "Sesi aç" : "Sesi kapat"}
              title={isMuted ? "Sesi aç" : "Sesi kapat"}
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer",
                isMuted
                  ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                  : "bg-slate-200/70 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-white/[0.15]"
              )}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay(postId, musicTrack.previewUrl, safeStart, safeSnippet);
              }}
              aria-label={
                isThisPlaying
                  ? `${musicTrack.title} şarkısını duraklat`
                  : `${musicTrack.title} şarkısını çal`
              }
              title={isThisPlaying ? "Duraklat" : "Dinle"}
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs",
                isThisPlaying
                  ? "bg-sky-500 hover:bg-sky-600 text-white"
                  : "bg-slate-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90"
              )}
            >
              {isThisPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Slim active snippet progress indicator */}
      {isActive && (
        <div className="h-0.5 w-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full bg-sky-500 transition-[width] duration-150 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </div>
  );
}
