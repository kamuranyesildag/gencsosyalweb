import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import {
  Search,
  X,
  Play,
  Pause,
  Music,
  Volume2,
  VolumeX,
  Check,
  RefreshCw,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { cn } from "../../lib/utils";
import { useFeedMusicPlayer } from "../../context/useFeedMusicPlayer";

export interface SelectedMusicTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string | null;
  previewUrl?: string | null;
  coverColor: string;
  startSeconds?: number;
}

interface MusicSearchTrackResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string | null;
  previewUrl: string;
  durationSec: number;
  genre: string;
  coverColor: string;
}

interface MusicPickerSheetProps {
  mediaType?: "image" | "video" | null;
  videoMuted?: boolean;
  onToggleVideoMuted?: () => void;
  selectedMusic: SelectedMusicTrack | null;
  onSelectMusic: (track: SelectedMusicTrack) => void;
  onRemoveMusic: () => void;
  onClose: () => void;
  confirmLabel?: string;
  subtitleLabel?: string;
  hideVideoMuteToggle?: boolean;
  asModal?: boolean;
}

type CategoryId =
  | "trending"
  | "turkce_pop"
  | "rap_hiphop"
  | "lofi"
  | "rock"
  | "akustik";

const CATEGORIES: Array<{ id: CategoryId; label: string }> = [
  { id: "trending", label: "Trendler" },
  { id: "turkce_pop", label: "Türkçe Pop" },
  { id: "rap_hiphop", label: "Rap & Trap" },
  { id: "lofi", label: "Lo-Fi & Odak" },
  { id: "rock", label: "Rock" },
  { id: "akustik", label: "Akustik" },
];

const WAVEFORM_HEIGHTS = [
  32, 58, 44, 78, 92, 65, 40, 84, 70, 52, 95, 62, 46, 80, 68, 36, 74, 88, 54, 42,
  76, 64, 48, 86,
];

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function formatSecClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function MusicPickerSheet({
  mediaType = null,
  videoMuted = false,
  onToggleVideoMuted,
  selectedMusic,
  onSelectMusic,
  onRemoveMusic,
  onClose,
  confirmLabel = "Hikâyeye Ekle",
  subtitleLabel = "iTunes kataloğundan 30 sn önizlemeli parça seç",
  hideVideoMuteToggle = false,
  asModal = false,
}: MusicPickerSheetProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryId>("trending");

  const [tracks, setTracks] = useState<MusicSearchTrackResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const [stagedTrack, setStagedTrack] = useState<SelectedMusicTrack | null>(selectedMusic);
  const [startSeconds, setStartSeconds] = useState<number>(selectedMusic?.startSeconds ?? 0);

  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewCurrentSec, setPreviewCurrentSec] = useState(0);
  const [failedArtIds, setFailedArtIds] = useState<Set<string>>(() => new Set());

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Fetch tracks from server iTunes Search proxy
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadTracks() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        if (debouncedQuery) {
          params.set("q", debouncedQuery);
        } else {
          params.set("category", activeCategory);
        }
        params.set("country", "TR");
        params.set("limit", "24");

        const res = await fetchApi(`/music/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => null);
        if (cancelled) return;

        if (!res.ok || !json?.success) {
          throw new Error(
            json?.error?.message || "Şarkılar yüklenirken bir sorun oluştu."
          );
        }
        setTracks(Array.isArray(json.data) ? json.data : []);
      } catch (err: unknown) {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMsg(
          err instanceof Error && err.message
            ? err.message
            : "Müzik araması şu anda yapılamıyor."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadTracks();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [debouncedQuery, activeCategory, retryToken]);

  const stopPreviewAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {}
    }
    setIsPlaying(false);
    setPlayingTrackId(null);
    setPreviewCurrentSec(0);
  }, []);

  // Cleanup preview audio on unmount
  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.removeAttribute("src");
        } catch {}
      }
    };
  }, []);

  const playPreviewTrack = useCallback(
    (track: { id: string; previewUrl?: string | null }, seekStartSec = 0) => {
      if (!track.previewUrl) return;
      useFeedMusicPlayer.getState().stop();
      let audio = audioRef.current;
      if (!audio) {
        audio = new Audio();
        audio.preload = "auto";
        audioRef.current = audio;
      }

      const safeStart = Math.max(0, Math.min(25, Math.round(seekStartSec)));

      // Toggle pause if already playing the exact same track & not explicitly seeking
      if (playingTrackId === track.id && audio.src === track.previewUrl && isPlaying) {
        audio.pause();
        setIsPlaying(false);
        return;
      }

      if (audio.src !== track.previewUrl) {
        audio.src = track.previewUrl;
      }

      const handleLoaded = () => {
        try {
          const maxSeek = Number.isFinite(audio!.duration)
            ? Math.max(0, Math.min(safeStart, audio!.duration - 3))
            : safeStart;
          audio!.currentTime = maxSeek;
        } catch {}
      };

      if (audio.readyState >= 1) {
        handleLoaded();
      } else {
        audio.addEventListener("loadedmetadata", handleLoaded, { once: true });
      }

      setPlayingTrackId(track.id);
      setPreviewCurrentSec(safeStart);
      audio.volume = 0.85;
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    },
    [playingTrackId, isPlaying]
  );

  // Sync audio timeupdate & loop inside chosen 15s snippet window when staged
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      const t = audio.currentTime || 0;
      setPreviewCurrentSec(t);
      if (stagedTrack && playingTrackId === stagedTrack.id) {
        const snippetEnd = Math.min(
          Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30,
          startSeconds + 15
        );
        if (t >= snippetEnd) {
          audio.currentTime = startSeconds;
        }
      }
    };

    const onEnded = () => {
      if (stagedTrack && playingTrackId === stagedTrack.id) {
        audio.currentTime = startSeconds;
        audio.play().catch(() => setIsPlaying(false));
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
    };
  }, [stagedTrack, playingTrackId, startSeconds]);

  const handleStageTrack = (track: MusicSearchTrackResult) => {
    const nextStart = stagedTrack?.id === track.id ? startSeconds : 0;
    const nextStaged: SelectedMusicTrack = {
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      artworkUrl: track.artworkUrl,
      previewUrl: track.previewUrl,
      coverColor: track.coverColor,
      startSeconds: nextStart,
    };
    setStagedTrack(nextStaged);
    setStartSeconds(nextStart);

    // Automatically start preview playback on tap
    if (playingTrackId !== track.id || !isPlaying) {
      playPreviewTrack(track, nextStart);
    }
  };

  const handleStartSecondsChange = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(25, Math.round(nextSec)));
    setStartSeconds(clamped);
    if (stagedTrack) {
      setStagedTrack({ ...stagedTrack, startSeconds: clamped });
    }
    const audio = audioRef.current;
    if (audio && stagedTrack && playingTrackId === stagedTrack.id) {
      try {
        audio.currentTime = clamped;
        setPreviewCurrentSec(clamped);
        if (audio.paused) {
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      } catch {}
    }
  };

  const handleConfirmSelection = () => {
    if (!stagedTrack) return;
    stopPreviewAudio();
    onSelectMusic({
      ...stagedTrack,
      startSeconds,
    });
  };

  const handleRemove = () => {
    stopPreviewAudio();
    setStagedTrack(null);
    onRemoveMusic();
  };

  const handleClose = useCallback(() => {
    stopPreviewAudio();
    onClose();
  }, [stopPreviewAudio, onClose]);

  useEffect(() => {
    if (!asModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [asModal, handleClose]);

  const markArtworkFailed = (id: string) => {
    setFailedArtIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const sheetContent = (
    <motion.div
      initial={{ opacity: 0, y: asModal ? 32 : "100%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: asModal ? 32 : "100%" }}
      transition={{ type: "spring", damping: 28, stiffness: 310 }}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "bg-zinc-950/96 backdrop-blur-2xl flex flex-col overflow-hidden shadow-2xl",
        asModal
          ? "w-full sm:max-w-lg h-[86vh] sm:h-[640px] max-h-[88vh] rounded-t-[28px] sm:rounded-[28px] border border-white/15"
          : "absolute inset-x-0 bottom-0 top-12 sm:top-16 z-[52] rounded-t-[28px] border-t border-white/15"
      )}
      role={asModal ? "dialog" : "region"}
      aria-modal={asModal ? "true" : undefined}
      aria-label="Müzik Seçici"
    >
      {/* Drag Handle & Header */}
      <div className="px-4 pt-2.5 pb-2 shrink-0 border-b border-white/10">
        <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
              <Music className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white tracking-tight truncate">
                Müzik Ekle
              </h3>
              <p className="text-[11px] text-white/55 truncate">
                {subtitleLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Müzik ekranını kapat"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="mt-3 relative flex items-center">
          <Search className="w-4 h-4 text-white/50 absolute left-3.5 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Şarkı, sanatçı veya albüm ara..."
            maxLength={80}
            aria-label="Şarkı, sanatçı veya albüm ara"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-2xl bg-white/[0.08] border border-white/12 focus:border-sky-400/70 focus:bg-white/[0.11] text-sm text-white placeholder:text-white/45 outline-none transition-colors"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                searchInputRef.current?.focus();
              }}
              aria-label="Aramayı temizle"
              className="absolute right-1.5 w-9 h-9 rounded-full hover:bg-white/15 text-white/65 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        {!debouncedQuery && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "min-h-[36px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer",
                    active
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "bg-white/[0.07] hover:bg-white/[0.14] text-white/75"
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Video Original Sound Toggle */}
      {!hideVideoMuteToggle && mediaType === "video" && onToggleVideoMuted && (
        <div className="px-4 pt-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleVideoMuted}
            className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.11] border border-white/10 flex items-center justify-between text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {videoMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>Video Orijinal Sesi</span>
            </span>
            <span className="text-xs font-semibold text-white/75">
              {videoMuted ? "Kapalı" : "Açık"}
            </span>
          </button>
        </div>
      )}

      {/* Track Results List */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-2.5 space-y-1.5">
        {loading ? (
          <div className="space-y-2 px-1" aria-label="Şarkılar yükleniyor">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.04] animate-pulse"
              >
                <div className="w-12 h-12 rounded-xl bg-white/10 shrink-0" />
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="h-3.5 w-2/3 rounded bg-white/12" />
                  <div className="h-3 w-1/2 rounded bg-white/8" />
                </div>
                <div className="w-11 h-11 rounded-full bg-white/10 shrink-0" />
              </div>
            ))}
          </div>
        ) : errorMsg ? (
          <div className="py-12 px-4 text-center space-y-3">
            <p className="text-sm font-semibold text-white/85">{errorMsg}</p>
            <button
              type="button"
              onClick={() => setRetryToken((n) => n + 1)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white text-zinc-950 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        ) : tracks.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-3">
            <Music className="w-8 h-8 text-white/35 mx-auto" />
            <p className="text-sm font-semibold text-white/75">
              &ldquo;{debouncedQuery}&rdquo; için eşleşen şarkı bulunamadı.
            </p>
            {debouncedQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="min-h-[44px] px-4 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                Popüler Parçalara Dön
              </button>
            )}
          </div>
        ) : (
          tracks.map((track) => {
            const isStaged = stagedTrack?.id === track.id;
            const isTrackPlaying = playingTrackId === track.id && isPlaying;
            const showFallbackArt = !track.artworkUrl || failedArtIds.has(track.id);

            return (
              <div
                key={track.id}
                className={cn(
                  "flex items-center gap-3 p-2 rounded-2xl border transition-all",
                  isStaged
                    ? "bg-sky-500/15 border-sky-400/50"
                    : "bg-white/[0.04] hover:bg-white/[0.09] border-transparent"
                )}
              >
                {/* Select Track Area */}
                <button
                  type="button"
                  onClick={() => handleStageTrack(track)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[48px] cursor-pointer"
                >
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-zinc-800 flex items-center justify-center shadow">
                    {!showFallbackArt ? (
                      <img
                        src={track.artworkUrl!}
                        alt={track.album}
                        referrerPolicy="no-referrer"
                        onError={() => markArtworkFailed(track.id)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: track.coverColor }}
                        className="w-full h-full flex items-center justify-center text-zinc-950"
                      >
                        <Music className="w-5 h-5" />
                      </div>
                    )}

                    {isTrackPlaying && (
                      <div className="absolute inset-0 bg-black/50 flex items-end justify-center gap-0.5 pb-2">
                        <span className="w-1 bg-sky-400 rounded-full animate-[bounce_0.8s_infinite_0ms] h-3.5" />
                        <span className="w-1 bg-white rounded-full animate-[bounce_0.8s_infinite_150ms] h-5" />
                        <span className="w-1 bg-sky-400 rounded-full animate-[bounce_0.8s_infinite_300ms] h-3" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[13px] font-bold text-white truncate">
                        {track.title}
                      </p>
                      {isStaged && (
                        <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-white/60 truncate tabular-nums mt-0.5">
                      {track.artist} · {formatDuration(track.durationSec)}
                    </p>
                  </div>
                </button>

                {/* Preview Audition Button (>= 44px touch target) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isTrackPlaying) {
                      audioRef.current?.pause();
                      setIsPlaying(false);
                    } else {
                      playPreviewTrack(track, isStaged ? startSeconds : 0);
                    }
                  }}
                  aria-label={
                    isTrackPlaying
                      ? `${track.title} önizlemesini duraklat`
                      : `${track.title} önizlemesini çal`
                  }
                  className={cn(
                    "w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer",
                    isTrackPlaying
                      ? "bg-sky-500 text-zinc-950 shadow-lg"
                      : "bg-white/10 hover:bg-white/20 text-white"
                  )}
                >
                  {isTrackPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Staged Track Snippet Scrubber & Confirm Dock */}
      {stagedTrack && (
        <div className="shrink-0 bg-zinc-900/95 border-t border-white/15 px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] space-y-3">
          {/* Selected Track Preview Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-zinc-800 flex items-center justify-center">
                {stagedTrack.artworkUrl && !failedArtIds.has(stagedTrack.id) ? (
                  <img
                    src={stagedTrack.artworkUrl}
                    alt={stagedTrack.title}
                    referrerPolicy="no-referrer"
                    onError={() => markArtworkFailed(stagedTrack.id)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    style={{ backgroundColor: stagedTrack.coverColor }}
                    className="w-full h-full flex items-center justify-center text-zinc-950"
                  >
                    <Music className="w-4 h-4" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white truncate">
                  {stagedTrack.title}
                </p>
                <p className="text-[11px] text-white/60 truncate">
                  {stagedTrack.artist}
                </p>
              </div>
            </div>

            {stagedTrack.previewUrl && (
              <button
                type="button"
                onClick={() => {
                  if (playingTrackId === stagedTrack.id && isPlaying) {
                    audioRef.current?.pause();
                    setIsPlaying(false);
                  } else {
                    playPreviewTrack(stagedTrack, startSeconds);
                  }
                }}
                aria-label={
                  playingTrackId === stagedTrack.id && isPlaying
                    ? "Önizlemeyi duraklat"
                    : "Seçili kesiti dinle"
                }
                className="w-10 h-10 rounded-full bg-white/12 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                {playingTrackId === stagedTrack.id && isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
            )}
          </div>

          {/* 30s Preview Start-Second Trimmer */}
          {stagedTrack.previewUrl && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-white/70 tabular-nums">
                <span className="flex items-center gap-1.5 font-semibold">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                  <span>Kesit Başlangıcı: {formatSecClock(startSeconds)}</span>
                </span>
                <span>
                  {formatSecClock(
                    playingTrackId === stagedTrack.id && isPlaying
                      ? previewCurrentSec
                      : startSeconds
                  )}{" "}
                  / 0:30
                </span>
              </div>

              {/* Waveform visualization with highlighted 15s snippet window */}
              <div className="relative h-7 flex items-center gap-1 px-1 rounded-xl bg-white/[0.05] overflow-hidden">
                {WAVEFORM_HEIGHTS.map((hPct, i) => {
                  const barSec = (i / WAVEFORM_HEIGHTS.length) * 30;
                  const inWindow = barSec >= startSeconds && barSec <= startSeconds + 15;
                  const isPassed =
                    playingTrackId === stagedTrack.id &&
                    isPlaying &&
                    barSec <= previewCurrentSec &&
                    barSec >= startSeconds;
                  return (
                    <span
                      key={i}
                      style={{ height: `${hPct}%` }}
                      className={cn(
                        "flex-1 rounded-full transition-colors",
                        isPassed
                          ? "bg-sky-400"
                          : inWindow
                          ? "bg-white/70"
                          : "bg-white/20"
                      )}
                    />
                  );
                })}
              </div>

              <input
                type="range"
                min={0}
                max={25}
                step={1}
                value={startSeconds}
                onChange={(e) => handleStartSecondsChange(Number(e.target.value))}
                aria-label="Şarkı başlangıç saniyesi"
                className="w-full accent-sky-400 cursor-pointer h-5"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5">
            {selectedMusic && (
              <button
                type="button"
                onClick={handleRemove}
                className="min-h-[44px] px-3.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Kaldır</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirmSelection}
              className="flex-1 min-h-[44px] rounded-2xl bg-white hover:bg-white/90 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{confirmLabel}</span>
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );

  if (!asModal) {
    return sheetContent;
  }

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      onClick={handleClose}
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      {sheetContent}
    </div>,
    document.body
  );
}
