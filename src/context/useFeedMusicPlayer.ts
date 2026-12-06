import { create } from "zustand";
import type { SelectedMusicTrack } from "../components/stories/MusicPickerSheet";
import { useStoryViewerStore } from "./useStoryViewerStore";
import { useStoryCreateModalStore } from "./useStoryCreateModal";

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

interface PendingAutoplaySpec {
  postId: number;
  previewUrl: string;
  startSec: number;
  snippetSec: number;
}

interface FeedMusicPlayerState {
  activePostId: number | null;
  isPlaying: boolean;
  isMuted: boolean;
  autoplayBlocked: boolean;
  currentSec: number;
  durationSec: number;
  snippetStartSec: number;
  snippetEndSec: number;
  errorPostId: number | null;
  manuallyPausedPostIds: Record<number, true>;
  pendingAutoplay: PendingAutoplaySpec | null;
  togglePlay: (
    postId: number,
    previewUrl: string | null | undefined,
    startSec?: number,
    snippetSec?: number
  ) => void;
  autoPlayInView: (
    postId: number,
    previewUrl: string | null | undefined,
    startSec?: number,
    snippetSec?: number
  ) => void;
  clearManualPause: (postId: number) => void;
  toggleMute: () => void;
  stop: (postId?: number) => void;
}

let sharedAudio: HTMLAudioElement | null = null;
let listenersAttached = false;
let gestureUnlockListenerAttached = false;

function detachGestureUnlockListener() {
  if (!gestureUnlockListenerAttached || typeof window === "undefined") return;
  gestureUnlockListenerAttached = false;
  window.removeEventListener("pointerdown", handleGlobalAudioUnlock, true);
  window.removeEventListener("keydown", handleGlobalAudioUnlock, true);
}

function handleGlobalAudioUnlock() {
  const state = useFeedMusicPlayer.getState();
  const pending = state.pendingAutoplay;
  if (!pending) {
    detachGestureUnlockListener();
    return;
  }
  if (useStoryViewerStore.getState().isOpen || useStoryCreateModalStore.getState().isOpen) {
    detachGestureUnlockListener();
    useFeedMusicPlayer.setState({ pendingAutoplay: null, autoplayBlocked: false });
    return;
  }
  detachGestureUnlockListener();
  useFeedMusicPlayer.setState({ pendingAutoplay: null, autoplayBlocked: false });
  state.autoPlayInView(
    pending.postId,
    pending.previewUrl,
    pending.startSec,
    pending.snippetSec
  );
}

function attachGestureUnlockListener() {
  if (gestureUnlockListenerAttached || typeof window === "undefined") return;
  gestureUnlockListenerAttached = true;
  window.addEventListener("pointerdown", handleGlobalAudioUnlock, { capture: true, passive: true });
  window.addEventListener("keydown", handleGlobalAudioUnlock, { capture: true, passive: true });
}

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

function startAudioTrack(
  postId: number,
  previewUrl: string,
  safeStart: number,
  safeSnippet: number,
  isAutomatic: boolean
) {
  const audio = getSharedAudio();
  if (!audio) return;

  const { setState, getState } = useFeedMusicPlayer;

  try {
    audio.pause();
  } catch {}

  const initialEnd = Math.min(30, safeStart + safeSnippet);
  setState({
    activePostId: postId,
    isPlaying: false,
    currentSec: safeStart,
    durationSec: 30,
    snippetStartSec: safeStart,
    snippetEndSec: initialEnd,
    errorPostId: null,
  });

  audio.src = previewUrl;
  audio.muted = getState().isMuted;
  audio.volume = 0.78;

  const applySeek = () => {
    try {
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
      const clampedStart = Math.max(0, Math.min(safeStart, Math.max(0, dur - 2)));
      const clampedEnd = Math.min(dur, clampedStart + safeSnippet);
      audio.currentTime = clampedStart;
      setState({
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
      if (getState().activePostId === postId) {
        detachGestureUnlockListener();
        setState({
          isPlaying: true,
          errorPostId: null,
          autoplayBlocked: false,
          pendingAutoplay: null,
        });
      } else {
        audio.pause();
      }
    })
    .catch(() => {
      if (getState().activePostId !== postId) return;
      if (isAutomatic && !getState().isMuted) {
        // Keep isMuted=false (sound ON by default) and unlock automatically on next user gesture
        setState({
          isPlaying: false,
          autoplayBlocked: true,
          pendingAutoplay: {
            postId,
            previewUrl,
            startSec: safeStart,
            snippetSec: safeSnippet,
          },
        });
        attachGestureUnlockListener();
      } else {
        setState({ isPlaying: false });
      }
    });
}

export const useFeedMusicPlayer = create<FeedMusicPlayerState>((set, get) => ({
  activePostId: null,
  isPlaying: false,
  isMuted: false,
  autoplayBlocked: false,
  currentSec: 0,
  durationSec: 30,
  snippetStartSec: 0,
  snippetEndSec: 15,
  errorPostId: null,
  manuallyPausedPostIds: {},
  pendingAutoplay: null,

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
        detachGestureUnlockListener();
        set({
          isPlaying: false,
          autoplayBlocked: false,
          pendingAutoplay: null,
          manuallyPausedPostIds: {
            ...state.manuallyPausedPostIds,
            [postId]: true,
          },
        });
        return;
      }

      if (audio.currentTime < safeStart || audio.currentTime >= state.snippetEndSec) {
        try {
          audio.currentTime = safeStart;
        } catch {}
      }
      const nextPausedMap = { ...state.manuallyPausedPostIds };
      delete nextPausedMap[postId];
      set({
        manuallyPausedPostIds: nextPausedMap,
        autoplayBlocked: false,
        pendingAutoplay: null,
      });

      audio.muted = state.isMuted;
      audio.volume = 0.78;
      audio
        .play()
        .then(() => {
          detachGestureUnlockListener();
          set({ isPlaying: true, errorPostId: null, autoplayBlocked: false });
        })
        .catch(() => set({ isPlaying: false }));
      return;
    }

    const nextPausedMap = { ...state.manuallyPausedPostIds };
    delete nextPausedMap[postId];
    set({
      manuallyPausedPostIds: nextPausedMap,
      autoplayBlocked: false,
      pendingAutoplay: null,
    });
    startAudioTrack(postId, previewUrl!, safeStart, safeSnippet, false);
  },

  autoPlayInView: (postId, previewUrl, startSec = 0, snippetSec = 15) => {
    if (useStoryViewerStore.getState().isOpen || useStoryCreateModalStore.getState().isOpen) {
      return;
    }
    const audio = getSharedAudio();
    if (!audio || !isSafeAppleMediaClientUrl(previewUrl)) return;

    const state = get();
    if (state.manuallyPausedPostIds[postId]) return;
    if (state.activePostId === postId && state.isPlaying) return;
    if (state.activePostId !== null && state.activePostId !== postId && state.isPlaying) {
      return;
    }

    const safeStart = Math.max(0, Math.min(29, Math.round(startSec || 0)));
    const safeSnippet = Math.max(5, Math.min(30, Math.round(snippetSec || 15)));

    startAudioTrack(postId, previewUrl!, safeStart, safeSnippet, true);
  },

  clearManualPause: (postId) => {
    const state = get();
    if (!state.manuallyPausedPostIds[postId]) return;
    const nextMap = { ...state.manuallyPausedPostIds };
    delete nextMap[postId];
    set({ manuallyPausedPostIds: nextMap });
  },

  toggleMute: () => {
    const state = get();
    const nextMuted = !state.isMuted;
    const audio = getSharedAudio();
    if (audio) {
      audio.muted = nextMuted;
    }
    set({ isMuted: nextMuted, autoplayBlocked: false });

    // If user unmuted while playback was pending browser gesture, play immediately
    if (!nextMuted && state.pendingAutoplay) {
      const pending = state.pendingAutoplay;
      set({ pendingAutoplay: null });
      get().autoPlayInView(
        pending.postId,
        pending.previewUrl,
        pending.startSec,
        pending.snippetSec
      );
    } else if (!nextMuted && state.activePostId !== null && audio && audio.paused && audio.src) {
      audio
        .play()
        .then(() => set({ isPlaying: true }))
        .catch(() => {});
    }
  },

  stop: (postId) => {
    const state = get();
    if (postId !== undefined && state.activePostId !== postId) {
      if (state.pendingAutoplay?.postId === postId) {
        detachGestureUnlockListener();
        set({ pendingAutoplay: null, autoplayBlocked: false });
      }
      return;
    }

    detachGestureUnlockListener();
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
      autoplayBlocked: false,
      pendingAutoplay: null,
    });
  },
}));

