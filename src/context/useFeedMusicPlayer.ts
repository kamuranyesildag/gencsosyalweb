import { create } from "zustand";
import type { SelectedMusicTrack } from "../components/stories/MusicPickerSheet";

export function isSafeAppleMediaClientUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "mzstatic.com" ||
      host.endsWith(".mzstatic.com") ||
      host === "apple.com" ||
      host.endsWith(".apple.com")
    );
  } catch {
    return false;
  }
}

export function formatMusicSecClock(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function toPostMusicPayload(track: SelectedMusicTrack | null) {
  if (!track || !track.previewUrl || !isSafeAppleMediaClientUrl(track.previewUrl)) {
    return {
      musicTrackId: null,
      musicStartSec: 0,
      musicSnippetSec: 15,
      musicTrack: null,
    };
  }

  const safeStart = Math.max(0, Math.min(25, Math.round(track.startSeconds ?? 0)));
  const safeArtwork =
    track.artworkUrl && isSafeAppleMediaClientUrl(track.artworkUrl)
      ? track.artworkUrl
      : null;

  return {
    musicTrackId: track.id,
    musicStartSec: safeStart,
    musicSnippetSec: 15,
    musicTrack: {
      externalId: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album || null,
      artworkUrl: safeArtwork,
      previewUrl: track.previewUrl,
      durationSec: 30,
      coverColor: track.coverColor || "#38BDF8",
    },
  };
}

interface FeedMusicPlayerState {
  activePostId: number | null;
  isPlaying: boolean;
  isMuted: boolean;
  currentSec: number;
  durationSec: number;
  snippetStartSec: number;
  snippetEndSec: number;
  errorPostId: number | null;
  togglePlay: (
    postId: number,
    previewUrl: string | null | undefined,
    startSec?: number,
    snippetSec?: number
  ) => void;
  toggleMute: () => void;
  stop: (postId?: number) => void;
}

let sharedAudio: HTMLAudioElement | null = null;
let listenersAttached = false;

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = "metadata";
  }

  if (!listenersAttached) {
    listenersAttached = true;

    sharedAudio.addEventListener("timeupdate", () => {
      if (!sharedAudio) return;
      const state = useFeedMusicPlayer.getState();
      if (state.activePostId === null) return;

      const t = sharedAudio.currentTime || 0;
      const end = state.snippetEndSec > state.snippetStartSec ? state.snippetEndSec : 30;
      if (t >= end) {
        try {
          sharedAudio.currentTime = state.snippetStartSec;
          useFeedMusicPlayer.setState({ currentSec: state.snippetStartSec });
        } catch {}
        return;
      }
      useFeedMusicPlayer.setState({ currentSec: t });
    });

    sharedAudio.addEventListener("ended", () => {
      if (!sharedAudio) return;
      const state = useFeedMusicPlayer.getState();
      if (state.activePostId === null) return;
      try {
        sharedAudio.currentTime = state.snippetStartSec;
        sharedAudio
          .play()
          .then(() => useFeedMusicPlayer.setState({ isPlaying: true }))
          .catch(() => useFeedMusicPlayer.setState({ isPlaying: false }));
      } catch {
        useFeedMusicPlayer.setState({ isPlaying: false });
      }
    });

    sharedAudio.addEventListener("error", () => {
      const state = useFeedMusicPlayer.getState();
      if (state.activePostId !== null) {
        useFeedMusicPlayer.setState({
          isPlaying: false,
          errorPostId: state.activePostId,
        });
      }
    });

    window.addEventListener("pagehide", () => {
      useFeedMusicPlayer.getState().stop();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        useFeedMusicPlayer.getState().stop();
      }
    });
  }

  return sharedAudio;
}

export const useFeedMusicPlayer = create<FeedMusicPlayerState>((set, get) => ({
  activePostId: null,
  isPlaying: false,
  isMuted: false,
  currentSec: 0,
  durationSec: 30,
  snippetStartSec: 0,
  snippetEndSec: 15,
  errorPostId: null,

  togglePlay: (postId, previewUrl, startSec = 0, snippetSec = 15) => {
    const audio = getSharedAudio();
    if (!audio || !isSafeAppleMediaClientUrl(previewUrl)) {
      get().stop();
      return;
    }

    const safeStart = Math.max(0, Math.min(29, Math.round(startSec || 0)));
    const safeSnippet = Math.max(5, Math.min(30, Math.round(snippetSec || 15)));
    const state = get();

    // Toggle play/pause for already active post
    if (state.activePostId === postId && audio.src === previewUrl) {
      if (state.isPlaying) {
        audio.pause();
        set({ isPlaying: false });
        return;
      }

      if (audio.currentTime < safeStart || audio.currentTime >= state.snippetEndSec) {
        try {
          audio.currentTime = safeStart;
        } catch {}
      }
      audio.muted = state.isMuted;
      audio.volume = 0.8;
      audio
        .play()
        .then(() => set({ isPlaying: true, errorPostId: null }))
        .catch(() => set({ isPlaying: false }));
      return;
    }

    // Switching to another post: cleanly pause previous audio first
    try {
      audio.pause();
    } catch {}

    const initialEnd = Math.min(30, safeStart + safeSnippet);
    set({
      activePostId: postId,
      isPlaying: false,
      currentSec: safeStart,
      durationSec: 30,
      snippetStartSec: safeStart,
      snippetEndSec: initialEnd,
      errorPostId: null,
    });

    audio.src = previewUrl!;
    audio.muted = get().isMuted;
    audio.volume = 0.8;

    const applySeek = () => {
      try {
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
        const clampedStart = Math.max(0, Math.min(safeStart, Math.max(0, dur - 2)));
        const clampedEnd = Math.min(dur, clampedStart + safeSnippet);
        audio.currentTime = clampedStart;
        set({
          durationSec: dur,
          snippetStartSec: clampedStart,
          snippetEndSec: clampedEnd,
          currentSec: clampedStart,
        });
      } catch {}
    };

    if (audio.readyState >= 1) {
      applySeek();
    } else {
      audio.addEventListener("loadedmetadata", applySeek, { once: true });
    }

    audio
      .play()
      .then(() => {
        if (get().activePostId === postId) {
          set({ isPlaying: true, errorPostId: null });
        } else {
          audio.pause();
        }
      })
      .catch(() => {
        if (get().activePostId === postId) {
          set({ isPlaying: false });
        }
      });
  },

  toggleMute: () => {
    const nextMuted = !get().isMuted;
    const audio = getSharedAudio();
    if (audio) {
      audio.muted = nextMuted;
    }
    set({ isMuted: nextMuted });
  },

  stop: (postId) => {
    const state = get();
    if (postId !== undefined && state.activePostId !== postId) return;

    if (sharedAudio) {
      try {
        sharedAudio.pause();
        sharedAudio.removeAttribute("src");
        sharedAudio.load();
      } catch {}
    }

    set({
      activePostId: null,
      isPlaying: false,
      currentSec: 0,
      errorPostId: null,
    });
  },
}));
