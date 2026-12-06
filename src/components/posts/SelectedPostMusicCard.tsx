import React, { useState } from "react";
import { Music, Clock, SlidersHorizontal, X } from "lucide-react";
import type { SelectedMusicTrack } from "../stories/MusicPickerSheet";
import { formatMusicSecClock, isSafeAppleMediaClientUrl } from "../../context/useFeedMusicPlayer";
import { cn } from "../../lib/utils";

interface SelectedPostMusicCardProps {
  track: SelectedMusicTrack;
  onEdit: () => void;
  onRemove: () => void;
  className?: string;
}

export function SelectedPostMusicCard({
  track,
  onEdit,
  onRemove,
  className,
}: SelectedPostMusicCardProps) {
  const [artworkFailed, setArtworkFailed] = useState(false);
  const startSec = Math.max(0, Math.min(25, Math.round(track.startSeconds ?? 0)));
  const hasArtwork =
    Boolean(track.artworkUrl) &&
    !artworkFailed &&
    isSafeAppleMediaClientUrl(track.artworkUrl);

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-2xl border border-sky-500/25 bg-sky-500/[0.07] dark:bg-sky-500/[0.11]",
        className
      )}
    >
      <button
        type="button"
        onClick={onEdit}
        className="flex items-center gap-3 min-w-0 flex-1 text-left group cursor-pointer"
        aria-label={`Seçili müziği düzenle: ${track.title}`}
      >
        <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-zinc-800 flex items-center justify-center shadow-xs">
          {hasArtwork ? (
            <img
              src={track.artworkUrl!}
              alt={track.title}
              referrerPolicy="no-referrer"
              onError={() => setArtworkFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              style={{ backgroundColor: track.coverColor || "#38BDF8" }}
              className="w-full h-full flex items-center justify-center text-zinc-950"
            >
              <Music className="w-5 h-5" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Music className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <p className="text-xs sm:text-[13px] font-bold text-[var(--md-sys-color-on-surface)] truncate group-hover:underline">
              {track.title}
            </p>
          </div>
          <p className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
            {track.artist}
          </p>
          <div className="inline-flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
            <Clock className="w-3 h-3 shrink-0" />
            <span>Başlangıç: {formatMusicSecClock(startSec)} · 15 sn kesit</span>
          </div>
        </div>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onEdit}
          aria-label="Müziği değiştir"
          title="Müziği veya başlangıç saniyesini değiştir"
          className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-xl bg-white/75 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.15] border border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Değiştir</span>
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Müziği Kaldır"
          title="Müziği Kaldır"
          className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] font-bold transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Müziği Kaldır</span>
        </button>
      </div>
    </div>
  );
}
