const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

let sharedStoryAudio: HTMLAudioElement | null = null;

export function getStoryAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedStoryAudio) {
    sharedStoryAudio = new Audio();
    sharedStoryAudio.preload = "auto";
    sharedStoryAudio.loop = true;
  }
  return sharedStoryAudio;
}

/**
 * Call synchronously inside a user tap/click handler (e.g. clicking a story ring)
 * so strict mobile/desktop browsers allow unmuted story audio playback immediately.
 */
export function unlockStoryAudio(previewUrl?: string | null, startSeconds = 0) {
  const audio = getStoryAudioElement();
  if (!audio) return;

  audio.muted = false;
  audio.volume = 0.78;

  if (previewUrl && typeof previewUrl === "string") {
    const safeStart = Math.max(0, Math.min(29, Math.round(startSeconds || 0)));
    if (audio.src !== previewUrl) {
      audio.src = previewUrl;
      const seek = () => {
        try {
          audio.currentTime = safeStart;
        } catch {}
      };
      if (audio.readyState >= 1) {
        seek();
      } else {
        audio.addEventListener("loadedmetadata", seek, { once: true });
      }
    }
    audio.play().catch(() => {});
    return;
  }

  // No preview on the initial frame: play a silent 1-sample WAV to bless the audio session
  if (!audio.currentSrc || audio.paused) {
    try {
      audio.src = SILENT_WAV_DATA_URI;
      audio
        .play()
        .then(() => {
          if (audio.src === SILENT_WAV_DATA_URI) {
            audio.pause();
            audio.removeAttribute("src");
          }
        })
        .catch(() => {});
    } catch {}
  }
}

export function stopStoryAudio() {
  if (!sharedStoryAudio) return;
  try {
    sharedStoryAudio.pause();
    sharedStoryAudio.removeAttribute("src");
    sharedStoryAudio.load();
  } catch {}
}
