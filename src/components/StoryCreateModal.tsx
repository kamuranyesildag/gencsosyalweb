import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Camera,
  Sparkles,
  Type,
  Smile,
  Music,
  Check,
  Loader2,
  Trash2,
  RotateCcw,
  Download,
  Maximize2,
  Minimize2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  MapPin,
  Clock,
  AtSign,
  Hash,
  Share2,
  Star,
  Volume2,
  VolumeX,
  Undo2,
  PenTool,
  Palette,
  Search,
  CheckCircle2,
  X,
  Film,
  Sliders,
  Play,
  Pause,
} from "lucide-react";
import { fetchApi, requestTokenRefresh } from "../lib/api";
import {
  supportsCanvasWebpExport,
  optimizeImageForUpload,
} from "../lib/fastMediaEngine";
import { useAuthStore, sanitizeToken, isJwtExpired } from "../context/useAuth";
import {
  useStoryCreateModalStore,
  type SharedPostForStory,
} from "../context/useStoryCreateModal";
import { useFeedMusicPlayer } from "../context/useFeedMusicPlayer";
import { videoPlaybackManager } from "./media/videoPlaybackManager";
import { Avatar } from "./ui/Avatar";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";
import { cn } from "../lib/utils";
import {
  MusicPickerSheet,
  type SelectedMusicTrack,
} from "./stories/MusicPickerSheet";
import {
  GencAiInlineAssistant,
  GencAiTriggerButton,
} from "./genai/GencAiInlineAssistant";

interface StoryCreateModalProps {
  onClose?: () => void;
  onSuccess?: () => void;
}

type ActiveTool =
  | null
  | "text"
  | "stickers"
  | "music"
  | "effects"
  | "draw_bg"
  | "more"
  | "post_picker";

type FontStyleId = "modern" | "serif" | "mono" | "display";
type TextBgMode = "glass" | "solid" | "accent" | "none";
type TextAlignMode = "left" | "center" | "right";
type FilterPresetId =
  | "none"
  | "cinema"
  | "warm"
  | "cool"
  | "vivid"
  | "mono"
  | "cyber"
  | "vintage";
type PostCardThemeId = "glass" | "terminal" | "showcase" | "editorial";

interface CanvasStickerItem {
  id: string;
  kind: "location" | "time" | "mention" | "hashtag" | "badge" | "emoji";
  label: string;
  x: number; // 0.1 to 0.9 normalized canvas width
  y: number; // 0.1 to 0.85 normalized canvas height
  color?: string;
}

interface DrawStroke {
  color: string;
  size: number; // in 1080x1920 coordinate space
  neon: boolean;
  points: Array<{ x: number; y: number }>; // normalized 0..1
}

interface CommunityPostOption {
  id: number;
  content: string;
  createdAt: string;
  mediaUrl?: string | null;
  mediaType?: "image" | "video" | null;
  media?: Array<{
    mediaUrl?: string;
    url?: string;
    mediaType?: string;
    type?: string;
  }>;
  musicTrack?: SharedPostForStory["musicTrack"];
  musicStartSec?: number;
  user: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    isVerified?: boolean;
  };
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 35 * 1024 * 1024; // 35 MB
const MAX_VIDEO_DURATION_SECONDS = 60;
const OUTPUT_CANVAS_WIDTH = 1080;
const OUTPUT_CANVAS_HEIGHT = 1920;

const FONT_STYLES: Array<{
  id: FontStyleId;
  label: string;
  cssFont: string;
  canvasFont: (px: number) => string;
}> = [
  {
    id: "modern",
    label: "Modern",
    cssFont: "font-sans font-bold tracking-tight",
    canvasFont: (px) => `800 ${px}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`,
  },
  {
    id: "display",
    label: "Vurgulu",
    cssFont: "font-sans font-black uppercase tracking-wider",
    canvasFont: (px) => `900 ${px}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`,
  },
  {
    id: "serif",
    label: "Klasik",
    cssFont: "font-serif font-bold italic",
    canvasFont: (px) => `italic 700 ${px}px Georgia, Cambria, "Times New Roman", serif`,
  },
  {
    id: "mono",
    label: "Daktilo",
    cssFont: "font-mono font-bold tracking-tight",
    canvasFont: (px) => `700 ${px}px ui-monospace, SFMono-Regular, Menlo, monospace`,
  },
];

const TEXT_COLORS = [
  { id: "white", hex: "#FFFFFF", label: "Beyaz" },
  { id: "sky", hex: "#38BDF8", label: "Gök Mavisi" },
  { id: "amber", hex: "#FACC15", label: "Kehribar" },
  { id: "emerald", hex: "#34D399", label: "Zümrüt" },
  { id: "rose", hex: "#FB7185", label: "Mercan" },
  { id: "violet", hex: "#A78BFA", label: "Mor" },
  { id: "orange", hex: "#FB923C", label: "Turuncu" },
  { id: "lime", hex: "#A3E635", label: "Limon" },
  { id: "dark", hex: "#0F172A", label: "Gece" },
];

const FILTER_PRESETS: Array<{
  id: FilterPresetId;
  label: string;
  cssFilter: string;
}> = [
  { id: "none", label: "Doğal", cssFilter: "none" },
  {
    id: "cinema",
    label: "Sinematik",
    cssFilter: "contrast(1.16) saturate(1.12) brightness(0.95)",
  },
  {
    id: "warm",
    label: "Sıcak",
    cssFilter: "sepia(0.24) saturate(1.32) brightness(1.03)",
  },
  {
    id: "cool",
    label: "Soğuk",
    cssFilter: "hue-rotate(-14deg) saturate(1.15) contrast(1.06)",
  },
  {
    id: "vivid",
    label: "Canlı",
    cssFilter: "saturate(1.5) contrast(1.12)",
  },
  {
    id: "mono",
    label: "S&B",
    cssFilter: "grayscale(1) contrast(1.22)",
  },
  {
    id: "cyber",
    label: "Siber",
    cssFilter: "hue-rotate(18deg) saturate(1.45) contrast(1.18)",
  },
  {
    id: "vintage",
    label: "Retro",
    cssFilter: "sepia(0.42) contrast(0.95) brightness(1.04)",
  },
];

const CANVAS_BACKGROUNDS: Array<{
  id: string;
  label: string;
  css: string;
  stops: [string, string, string];
}> = [
  {
    id: "olive_dark",
    label: "Koyu Zeytin",
    css: "linear-gradient(180deg, #1b1f14 0%, #12140d 55%, #0c0d09 100%)",
    stops: ["#1b1f14", "#12140d", "#0c0d09"],
  },
  {
    id: "midnight",
    label: "Gece Mavisi",
    css: "linear-gradient(160deg, #020617 0%, #0f172a 50%, #1e1b4b 100%)",
    stops: ["#020617", "#0f172a", "#1e1b4b"],
  },
  {
    id: "cyber",
    label: "Siber İndigo",
    css: "linear-gradient(160deg, #090d16 0%, #1e1b4b 48%, #0369a1 100%)",
    stops: ["#090d16", "#1e1b4b", "#0369a1"],
  },
  {
    id: "aurora",
    label: "Kuzey Işıkları",
    css: "linear-gradient(160deg, #022c22 0%, #0f172a 52%, #1d4ed8 100%)",
    stops: ["#022c22", "#0f172a", "#1d4ed8"],
  },
  {
    id: "sunset",
    label: "Gün Batımı",
    css: "linear-gradient(160deg, #4c0519 0%, #881337 48%, #c2410c 100%)",
    stops: ["#4c0519", "#881337", "#c2410c"],
  },
  {
    id: "violet",
    label: "Kozmik Mor",
    css: "linear-gradient(160deg, #1e1b4b 0%, #4c1d95 50%, #701a75 100%)",
    stops: ["#1e1b4b", "#4c1d95", "#701a75"],
  },
  {
    id: "ocean",
    label: "Okyanus",
    css: "linear-gradient(160deg, #082f49 0%, #0369a1 52%, #0d9488 100%)",
    stops: ["#082f49", "#0369a1", "#0d9488"],
  },
  {
    id: "pitch",
    label: "Saf Siyah",
    css: "linear-gradient(180deg, #09090b 0%, #000000 50%, #09090b 100%)",
    stops: ["#09090b", "#000000", "#09090b"],
  },
];

const POST_CARD_THEMES: Array<{
  id: PostCardThemeId;
  label: string;
  badgeText: string;
}> = [
  { id: "glass", label: "Liquid Cam", badgeText: "Topluluk Gönderisi" },
  { id: "terminal", label: "Terminal", badgeText: "gencsosyal://post" },
  { id: "showcase", label: "Vitrin", badgeText: "Öne Çıkan" },
  { id: "editorial", label: "Alıntı", badgeText: "Günün Seçkisi" },
];

const BADGE_STICKERS = [
  "Mutlaka İnceleyin",
  "Kodlama Zamanı",
  "Yeni Proje",
  "Kahve & Kod",
  "Günün Fikri",
  "İlham Verici",
  "Hedef Tamam",
  "TEKNOFEST Hazırlık",
];

const QUICK_EMOJIS = ["🔥", "🚀", "❤️", "👏", "✨", "💡", "💻", "🎯", "⚡", "🎉", "🙌", "💯"];

async function verifyFileMagicBytes(file: File): Promise<"image" | "video" | null> {
  try {
    const slice = file.slice(0, 16);
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 4) return null;

    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image";
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return "image";
    }
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return "image";
    }
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes.length >= 12 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "image";
    }
    if (
      bytes.length >= 8 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    ) {
      return "video";
    }
    if (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    ) {
      return "video";
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeStoryApiError(rawMsg: unknown, status?: number): string {
  const text = typeof rawMsg === "string" ? rawMsg.trim() : "";
  if (
    status === 404 ||
    /api endpoint not found/i.test(text) ||
    /not found/i.test(text)
  ) {
    return "Hikâye veya medya servisi bulunamadı. Lütfen birkaç saniye sonra tekrar deneyin.";
  }
  if (text) return text;
  return status
    ? `Medya yüklenemedi (HTTP ${status}).`
    : "Medya yüklenirken beklenmeyen bir hata oluştu.";
}

async function resolveStoryUploadHeaders(): Promise<Record<string, string>> {
  let accessToken =
    sanitizeToken(useAuthStore.getState().accessToken) ||
    sanitizeToken(localStorage.getItem("gencsosyal_token"));

  const refreshToken =
    sanitizeToken(useAuthStore.getState().refreshToken) ||
    sanitizeToken(localStorage.getItem("gencsosyal_refresh_token"));

  if ((accessToken && isJwtExpired(accessToken)) || (!accessToken && refreshToken)) {
    const refreshed = await requestTokenRefresh();
    if (refreshed.success) {
      accessToken = refreshed.accessToken;
    }
  }

  const headers: Record<string, string> = {};
  if (accessToken && !isJwtExpired(accessToken)) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }
  if (refreshToken) {
    headers["x-refresh-token"] = refreshToken;
  }
  return headers;
}

function sendStoryMediaXhr(
  fileOrBlob: File | Blob,
  filename: string,
  headers: Record<string, string>,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<{ status: number; url?: string; errorMessage?: string }> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(new Error("ABORTED"));
    }

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/v1/media/upload?context=story", true);
    xhr.withCredentials = true;

    const handleAbort = () => {
      try {
        xhr.abort();
      } catch {}
    };
    signal?.addEventListener("abort", handleAbort, { once: true });

    const cleanup = () => {
      signal?.removeEventListener("abort", handleAbort);
    };

    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(95, Math.max(5, Math.round((event.loaded / event.total) * 90)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      cleanup();
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && parsed?.data?.url) {
          onProgress(98);
          resolve({ status: xhr.status, url: parsed.data.url as string });
        } else {
          resolve({
            status: xhr.status,
            errorMessage: normalizeStoryApiError(
              parsed?.error?.message || parsed?.message,
              xhr.status
            ),
          });
        }
      } catch {
        resolve({
          status: xhr.status,
          errorMessage: normalizeStoryApiError(undefined, xhr.status),
        });
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error("Ağ bağlantısı kesildi. Lütfen bağlantınızı kontrol edin."));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new Error("Yükleme zaman aşımına uğradı. Bağlantınızı kontrol edip tekrar deneyin."));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error("ABORTED"));
    };

    xhr.timeout = 240_000;
    const formData = new FormData();
    formData.append("file", fileOrBlob, filename);
    xhr.send(formData);
  });
}

async function uploadStoryMediaWithProgress(
  fileOrBlob: File | Blob,
  filename: string,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<string> {
  const initialHeaders = await resolveStoryUploadHeaders();
  let attempt = await sendStoryMediaXhr(
    fileOrBlob,
    filename,
    initialHeaders,
    onProgress,
    signal
  );

  if (attempt.status === 401 && !signal?.aborted) {
    const refreshed = await requestTokenRefresh();
    if (refreshed.success) {
      const retryHeaders: Record<string, string> = {
        Authorization: `Bearer ${refreshed.accessToken}`,
        ...(refreshed.refreshToken ? { "x-refresh-token": refreshed.refreshToken } : {}),
      };
      attempt = await sendStoryMediaXhr(
        fileOrBlob,
        filename,
        retryHeaders,
        onProgress,
        signal
      );
    }
  }

  if (attempt.url) {
    return attempt.url;
  }

  throw new Error(
    attempt.errorMessage || "Medya yüklenemedi. Lütfen tekrar deneyin."
  );
}

function sendComposeStoryVideoXhr(
  params: {
    postId: number;
    mediaUrl: string;
    muteVideo: boolean;
    overlayBlob: Blob | null;
    videoBox?: { x: number; y: number; w: number; h: number };
  },
  headers: Record<string, string>,
  onProgress: (percent: number) => void
): Promise<{ status: number; url?: string; errorMessage?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/v1/media/compose-story-video", true);
    xhr.withCredentials = true;

    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(60, Math.max(12, Math.round((event.loaded / event.total) * 55)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && parsed?.data?.url) {
          onProgress(95);
          resolve({ status: xhr.status, url: parsed.data.url as string });
        } else {
          resolve({
            status: xhr.status,
            errorMessage: normalizeStoryApiError(
              parsed?.error?.message || parsed?.message,
              xhr.status
            ),
          });
        }
      } catch {
        resolve({
          status: xhr.status,
          errorMessage: normalizeStoryApiError(undefined, xhr.status),
        });
      }
    };

    xhr.onerror = () => {
      reject(new Error("Ağ bağlantısı kesildi. Lütfen bağlantınızı kontrol edin."));
    };

    xhr.ontimeout = () => {
      reject(new Error("Video işleme zaman aşımına uğradı. Lütfen tekrar deneyin."));
    };

    xhr.timeout = 180_000;
    const formData = new FormData();
    formData.append("postId", String(params.postId));
    formData.append("mediaUrl", params.mediaUrl);
    formData.append("muteVideo", String(params.muteVideo));
    if (params.overlayBlob && params.videoBox) {
      formData.append("videoX", String(params.videoBox.x));
      formData.append("videoY", String(params.videoBox.y));
      formData.append("videoW", String(params.videoBox.w));
      formData.append("videoH", String(params.videoBox.h));
      formData.append("overlay", params.overlayBlob, "story-overlay.png");
    }
    xhr.send(formData);
  });
}

async function composeSharedVideoPostWithProgress(
  params: {
    postId: number;
    mediaUrl: string;
    muteVideo: boolean;
    overlayBlob: Blob | null;
    videoBox?: { x: number; y: number; w: number; h: number };
  },
  onProgress: (percent: number) => void
): Promise<string> {
  const initialHeaders = await resolveStoryUploadHeaders();
  let attempt = await sendComposeStoryVideoXhr(params, initialHeaders, onProgress);

  if (attempt.status === 401) {
    const refreshed = await requestTokenRefresh();
    if (refreshed.success) {
      const retryHeaders: Record<string, string> = {
        Authorization: `Bearer ${refreshed.accessToken}`,
        ...(refreshed.refreshToken ? { "x-refresh-token": refreshed.refreshToken } : {}),
      };
      attempt = await sendComposeStoryVideoXhr(params, retryHeaders, onProgress);
    }
  }

  if (attempt.url) {
    return attempt.url;
  }

  throw new Error(
    attempt.errorMessage || "Video gönderisi hikâye için hazırlanamadı."
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const rawParagraphs = text.split("\n");
  const lines: string[] = [];

  for (const paragraph of rawParagraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }
    if (currentLine) lines.push(currentLine);
  }

  return lines.slice(0, 8);
}

function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function StoryCreateModal({ onClose, onSuccess }: StoryCreateModalProps = {}) {
  const { user: currentUser } = useAuthStore();
  const isModalOpen = useStoryCreateModalStore((s) => s.isOpen);
  const closeStoryCreate = useStoryCreateModalStore((s) => s.closeStoryCreate);
  const initialSharedPost = useStoryCreateModalStore((s) => s.sharedPost);
  const [sharedPost, setSharedPost] = useState<SharedPostForStory | null>(initialSharedPost);

  useEffect(() => {
    setSharedPost(initialSharedPost);
    setSharedVideoMeta(null);
    if (initialSharedPost) {
      setBgGradientId("cyber");
      if (initialSharedPost.musicTrack?.previewUrl) {
        const prefilled: SelectedMusicTrack = {
          id: String(
            initialSharedPost.musicTrack.externalId ||
              initialSharedPost.musicTrack.id ||
              `post-music-${initialSharedPost.id}`
          ),
          title: initialSharedPost.musicTrack.title,
          artist: initialSharedPost.musicTrack.artist,
          album: initialSharedPost.musicTrack.album || undefined,
          artworkUrl: initialSharedPost.musicTrack.artworkUrl || null,
          previewUrl: initialSharedPost.musicTrack.previewUrl,
          coverColor: initialSharedPost.musicTrack.coverColor || "#38BDF8",
          startSeconds:
            typeof initialSharedPost.musicStartSec === "number"
              ? initialSharedPost.musicStartSec
              : 0,
        };
        setSelectedMusic(prefilled);
      }
    }
  }, [initialSharedPost]);

  // Speculative background pre-upload for story videos so publishing feels instant
  const videoPreuploadRef = useRef<{
    file: File;
    abortController: AbortController;
    promise: Promise<string>;
    status: "uploading" | "ready" | "error";
    progress: number;
    url?: string;
    listeners: Set<(pct: number) => void>;
  } | null>(null);

  const abortVideoPreupload = useCallback(() => {
    const current = videoPreuploadRef.current;
    if (current) {
      try {
        current.abortController.abort();
      } catch {}
      current.listeners.clear();
      videoPreuploadRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortVideoPreupload();
    };
  }, [abortVideoPreupload]);

  const startBackgroundVideoPreupload = useCallback(
    (selectedVideo: File) => {
      abortVideoPreupload();
      const abortController = new AbortController();
      const listeners = new Set<(pct: number) => void>();

      const entry: {
        file: File;
        abortController: AbortController;
        promise: Promise<string>;
        status: "uploading" | "ready" | "error";
        progress: number;
        url?: string;
        listeners: Set<(pct: number) => void>;
      } = {
        file: selectedVideo,
        abortController,
        promise: Promise.resolve(""),
        status: "uploading",
        progress: 5,
        listeners,
      };

      entry.promise = uploadStoryMediaWithProgress(
        selectedVideo,
        selectedVideo.name || `story-${Date.now()}.mp4`,
        (pct) => {
          entry.progress = pct;
          entry.listeners.forEach((fn) => fn(pct));
        },
        abortController.signal
      )
        .then((url) => {
          entry.status = "ready";
          entry.url = url;
          entry.progress = 98;
          entry.listeners.forEach((fn) => fn(98));
          return url;
        })
        .catch((err) => {
          entry.status = "error";
          throw err;
        });

      // Prevent unhandled rejection noise when user hasn't clicked Paylaş yet
      entry.promise.catch(() => {});

      videoPreuploadRef.current = entry;
    },
    [abortVideoPreupload]
  );

  const closeAndResetModal = useCallback(() => {
    abortVideoPreupload();
    const studioAudio = studioMusicAudioRef.current;
    if (studioAudio) {
      try {
        studioAudio.pause();
        studioAudio.removeAttribute("src");
      } catch {}
    }
    setIsStudioMusicPlaying(false);
    setFile(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setMediaType(null);
    setSharedVideoMeta(null);
    setOverlayText("");
    setStickers([]);
    setSelectedStickerId(null);
    setStrokes([]);
    setSelectedMusic(null);
    setCaption("");
    setFilterId("none");
    setActiveTool(null);
    setIsDrawingMode(false);
    closeStoryCreate();
    onClose?.();
  }, [abortVideoPreupload, closeStoryCreate, onClose]);

  // Media state
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video" | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number | null>(null);
  const [sharedVideoMeta, setSharedVideoMeta] = useState<{
    width: number;
    height: number;
    duration: number;
  } | null>(null);
  const [videoMuted, setVideoMuted] = useState(false);
  const [imageFitMode, setImageFitMode] = useState<"cover" | "contain">("cover");
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Active Instagram right-rail tool
  const [activeTool, setActiveTool] = useState<ActiveTool>(null);

  // Text overlay (`Aa`) state
  const [overlayText, setOverlayText] = useState("");
  const [fontStyleId, setFontStyleId] = useState<FontStyleId>("modern");
  const [textColorHex, setTextColorHex] = useState<string>("#FFFFFF");
  const [textBgMode, setTextBgMode] = useState<TextBgMode>("glass");
  const [textAlign, setTextAlign] = useState<TextAlignMode>("center");
  const [textSizeScale, setTextSizeScale] = useState<number>(30); // 18..52
  const [textPos, setTextPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.45 });

  // Filter & background state
  const [filterId, setFilterId] = useState<FilterPresetId>("none");
  const [bgGradientId, setBgGradientId] = useState<string>(
    initialSharedPost ? "cyber" : "olive_dark"
  );

  // Stickers state
  const [stickers, setStickers] = useState<CanvasStickerItem[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [customStickerInput, setCustomStickerInput] = useState("");
  const [customStickerMode, setCustomStickerMode] = useState<
    "location" | "mention" | "hashtag" | null
  >(null);

  // Music state
  const [selectedMusic, setSelectedMusic] = useState<SelectedMusicTrack | null>(null);
  const [musicPos, setMusicPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.16 });
  const studioMusicAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isStudioMusicPlaying, setIsStudioMusicPlaying] = useState(false);

  // Shared post card customization & position
  const [postCardTheme, setPostCardTheme] = useState<PostCardThemeId>("glass");
  const [postCardPos, setPostCardPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.52 });
  const [communityPosts, setCommunityPosts] = useState<CommunityPostOption[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postSearchQuery, setPostSearchQuery] = useState("");

  // Freehand drawing (`Çizim`) state
  const [drawSubMode, setDrawSubMode] = useState<"bg" | "brush">("bg");
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [brushColor, setBrushColor] = useState("#FFFFFF");
  const [brushSize, setBrushSize] = useState(14);
  const [brushNeon, setBrushNeon] = useState(true);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const currentStrokeRef = useRef<DrawStroke | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dragging canvas items state
  const storyStageRef = useRef<HTMLDivElement | null>(null);
  const draggingItemRef = useRef<{
    type: "text" | "music" | "post" | "sticker";
    id?: string;
    offsetX: number;
    offsetY: number;
    pointerId: number;
    captureEl: HTMLElement | null;
    startClientX: number;
    startClientY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextTapRef = useRef(false);

  // Bottom caption ("Bir açıklama ekle...") & audience ("PUBLIC" | "CLOSE_FRIENDS")
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState<"PUBLIC" | "CLOSE_FRIENDS">("PUBLIC");
  const [aiAssistTarget, setAiAssistTarget] = useState<"overlay" | "caption" | null>(null);

  // Upload & publish state
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);

  const activeFont = FONT_STYLES.find((f) => f.id === fontStyleId) || FONT_STYLES[0];
  const activeFilter = FILTER_PRESETS.find((f) => f.id === filterId) || FILTER_PRESETS[0];
  const activeBgGradient =
    CANVAS_BACKGROUNDS.find((g) => g.id === bgGradientId) || CANVAS_BACKGROUNDS[0];
  const activePostTheme =
    POST_CARD_THEMES.find((t) => t.id === postCardTheme) || POST_CARD_THEMES[0];

  const hasAnyContent = Boolean(
    file ||
      sharedPost ||
      overlayText.trim().length > 0 ||
      stickers.length > 0 ||
      strokes.length > 0 ||
      selectedMusic ||
      caption.trim().length > 0
  );

  // Body scroll lock when modal is open
  const isActuallyOpen = Boolean(onClose || isModalOpen);

  useEffect(() => {
    if (!isActuallyOpen) return;
    useFeedMusicPlayer.getState().stop();
    videoPlaybackManager.pauseAll();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow || "";
    };
  }, [isActuallyOpen]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Focus text input when opening `Aa` tool
  useEffect(() => {
    if (activeTool === "text") {
      setTimeout(() => {
        textInputRef.current?.focus();
      }, 60);
    }
  }, [activeTool]);

  // Fetch community posts when user opens post picker
  useEffect(() => {
    if (activeTool !== "post_picker" || communityPosts.length > 0) return;
    let cancelled = false;
    setPostsLoading(true);
    fetchApi("/posts?limit=15")
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled) return;
        const list = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.data?.posts)
          ? json.data.posts
          : [];
        setCommunityPosts(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPostsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTool, communityPosts.length]);

  // Redraw freehand strokes on the live overlay canvas
  const redrawLiveStrokes = useCallback(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const allStrokes = currentStrokeRef.current
      ? [...strokes, currentStrokeRef.current]
      : strokes;

    for (const stroke of allStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      if (stroke.neon) {
        ctx.shadowColor = stroke.color;
        ctx.shadowBlur = stroke.size * 1.3;
      }
      ctx.beginPath();
      const first = stroke.points[0];
      ctx.moveTo(first.x * canvas.width, first.y * canvas.height);
      for (let i = 1; i < stroke.points.length; i++) {
        const pt = stroke.points[i];
        ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(first.x * canvas.width + 0.5, first.y * canvas.height + 0.5);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [strokes]);

  useEffect(() => {
    redrawLiveStrokes();
  }, [redrawLiveStrokes]);

  const stopStudioMusic = useCallback(() => {
    const audio = studioMusicAudioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {}
    }
    setIsStudioMusicPlaying(false);
  }, []);

  const playStudioMusicPreview = useCallback((track: SelectedMusicTrack) => {
    if (!track.previewUrl) return;
    let audio = studioMusicAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audio.loop = true;
      studioMusicAudioRef.current = audio;
    }
    const startSec = Math.max(0, Math.min(25, track.startSeconds ?? 0));
    audio.src = track.previewUrl;
    audio.volume = 0.72;
    const seek = () => {
      try {
        audio!.currentTime = startSec;
      } catch {}
    };
    if (audio.readyState >= 1) {
      seek();
    } else {
      audio.addEventListener("loadedmetadata", seek, { once: true });
    }
    audio
      .play()
      .then(() => setIsStudioMusicPlaying(true))
      .catch(() => setIsStudioMusicPlaying(false));
  }, []);

  const toggleStudioMusicPlayback = useCallback(() => {
    if (!selectedMusic?.previewUrl) return;
    const audio = studioMusicAudioRef.current;
    if (!audio || !audio.src) {
      playStudioMusicPreview(selectedMusic);
      return;
    }
    if (isStudioMusicPlaying) {
      audio.pause();
      setIsStudioMusicPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsStudioMusicPlaying(true))
        .catch(() => setIsStudioMusicPlaying(false));
    }
  }, [selectedMusic, isStudioMusicPlaying, playStudioMusicPreview]);

  useEffect(() => {
    return () => {
      const audio = studioMusicAudioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.removeAttribute("src");
        } catch {}
      }
    };
  }, []);

  const handleBackOrClose = useCallback(async () => {
    if (loading) return;
    if (isDrawingMode) {
      setIsDrawingMode(false);
      setActiveTool(null);
      return;
    }
    if (activeTool !== null) {
      setActiveTool(null);
      setCustomStickerMode(null);
      return;
    }
    if (hasAnyContent) {
      const shouldDiscard = await confirmDialog({
        title: "Hikâyeden Çıkılsın mı?",
        message: "Paylaşmadan çıkarsanız hikâye üzerindeki düzenlemeleriniz silinecektir.",
        confirmLabel: "Taslağı Sil ve Çık",
        cancelLabel: "Düzenlemeye Dön",
        variant: "danger",
      });
      if (!shouldDiscard) return;
    }
    closeAndResetModal();
  }, [loading, isDrawingMode, activeTool, hasAnyContent, closeAndResetModal]);

  // Escape shortcut
  useEffect(() => {
    if (!isActuallyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleBackOrClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActuallyOpen, handleBackOrClose]);

  const validateAndLoadFile = async (selected: File) => {
    const detectedType = await verifyFileMagicBytes(selected);
    if (!detectedType) {
      toast.error(
        "Seçilen dosya geçerli bir görsel (JPEG, PNG, WEBP) veya video (MP4, WEBM) değil."
      );
      return;
    }

    if (detectedType === "image" && selected.size > MAX_IMAGE_BYTES) {
      toast.error("Görsel boyutu en fazla 10 MB olabilir.");
      return;
    }

    if (detectedType === "video" && selected.size > MAX_VIDEO_BYTES) {
      toast.error("Video boyutu en fazla 35 MB olabilir.");
      return;
    }

    const nextObjectUrl = URL.createObjectURL(selected);

    if (detectedType === "video") {
      try {
        const duration = await new Promise<number>((resolve, reject) => {
          const tempVideo = document.createElement("video");
          tempVideo.preload = "metadata";
          tempVideo.onloadedmetadata = () => resolve(tempVideo.duration || 0);
          tempVideo.onerror = () => reject(new Error("Video okunamadı."));
          tempVideo.src = nextObjectUrl;
        });

        if (duration > MAX_VIDEO_DURATION_SECONDS) {
          URL.revokeObjectURL(nextObjectUrl);
          toast.error(`Hikâye videoları en fazla ${MAX_VIDEO_DURATION_SECONDS} saniye olabilir.`);
          return;
        }
        setVideoDurationSec(Math.max(1, Math.round(duration)));
      } catch {
        URL.revokeObjectURL(nextObjectUrl);
        toast.error("Video dosyası doğrulanamadı.");
        return;
      }
    } else {
      setVideoDurationSec(null);
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setMediaType(detectedType);
    setPreviewUrl(nextObjectUrl);
    setActiveTool(null);

    if (detectedType === "video") {
      // Begin background upload + FFmpeg optimization immediately while user edits
      startBackgroundVideoPreupload(selected);
    } else {
      abortVideoPreupload();
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) validateAndLoadFile(selected);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) validateAndLoadFile(dropped);
  };

  const addStickerItem = (
    kind: CanvasStickerItem["kind"],
    label: string,
    color?: string
  ) => {
    const count = stickers.length;
    const offset = (count % 4) * 0.06;
    const newItem: CanvasStickerItem = {
      id: `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      label,
      x: Math.min(0.78, Math.max(0.22, 0.5 + (count % 2 === 0 ? offset : -offset))),
      y: Math.min(0.72, Math.max(0.2, 0.32 + offset)),
      color,
    };
    setStickers((prev) => [...prev, newItem]);
    setSelectedStickerId(newItem.id);
    setActiveTool(null);
    setCustomStickerMode(null);
    setCustomStickerInput("");
  };

  const removeStickerItem = useCallback((id: string) => {
    setStickers((prev) => prev.filter((s) => s.id !== id));
    setSelectedStickerId((cur) => (cur === id ? null : cur));
  }, []);

  const resetAllEdits = async () => {
    const ok = await confirmDialog({
      title: "Düzenlemeler Sıfırlansın mı?",
      message: "Eklediğiniz metin, çıkartma, çizim ve filtreler sıfırlanacaktır.",
      confirmLabel: "Sıfırla",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!ok) return;
    setOverlayText("");
    setStickers([]);
    setSelectedStickerId(null);
    setStrokes([]);
    setSelectedMusic(null);
    setFilterId("none");
    setTextPos({ x: 0.5, y: 0.45 });
    setActiveTool(null);
    toast.info("Tüm hikâye düzenlemeleri sıfırlandı.");
  };

  const updateDragPositionFromClient = useCallback((clientX: number, clientY: number) => {
    const stage = storyStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = Math.min(0.95, Math.max(0.05, (clientX - rect.left) / rect.width));
    const normY = Math.min(0.9, Math.max(0.08, (clientY - rect.top) / rect.height));

    if (isDrawingMode && currentStrokeRef.current) {
      currentStrokeRef.current.points.push({ x: normX, y: normY });
      redrawLiveStrokes();
      return;
    }

    const drag = draggingItemRef.current;
    if (!drag) return;

    if (
      !drag.moved &&
      (Math.abs(clientX - drag.startClientX) > 4 || Math.abs(clientY - drag.startClientY) > 4)
    ) {
      drag.moved = true;
      suppressNextTapRef.current = true;
    }

    const rawPointerX = (clientX - rect.left) / rect.width;
    const rawPointerY = (clientY - rect.top) / rect.height;
    const targetX = Math.min(0.88, Math.max(0.12, rawPointerX - drag.offsetX));
    const targetY = Math.min(0.78, Math.max(0.12, rawPointerY - drag.offsetY));

    if (drag.type === "text") {
      setTextPos({ x: targetX, y: targetY });
    } else if (drag.type === "music") {
      setMusicPos({ x: targetX, y: targetY });
    } else if (drag.type === "post") {
      setPostCardPos({ x: targetX, y: targetY });
    } else if (drag.type === "sticker" && drag.id) {
      setStickers((prev) =>
        prev.map((s) => (s.id === drag.id ? { ...s, x: targetX, y: targetY } : s))
      );
    }
  }, [isDrawingMode, redrawLiveStrokes]);

  const finishActiveDrag = useCallback(() => {
    if (isDrawingMode && currentStrokeRef.current) {
      const finished = currentStrokeRef.current;
      currentStrokeRef.current = null;
      if (finished.points.length > 0) {
        setStrokes((prev) => [...prev, finished]);
      }
    }
    const active = draggingItemRef.current;
    if (active?.captureEl) {
      try {
        if (active.captureEl.hasPointerCapture?.(active.pointerId)) {
          active.captureEl.releasePointerCapture(active.pointerId);
        }
      } catch {}
    }
    draggingItemRef.current = null;
    if (suppressNextTapRef.current) {
      window.setTimeout(() => {
        suppressNextTapRef.current = false;
      }, 60);
    }
  }, [isDrawingMode]);

  useEffect(() => {
    if (!isActuallyOpen) return;
    const onWinPointerMove = (e: PointerEvent) => {
      if (!draggingItemRef.current) return;
      updateDragPositionFromClient(e.clientX, e.clientY);
    };
    const onWinPointerUp = () => {
      if (!draggingItemRef.current) return;
      finishActiveDrag();
    };
    window.addEventListener("pointermove", onWinPointerMove);
    window.addEventListener("pointerup", onWinPointerUp);
    window.addEventListener("pointercancel", onWinPointerUp);
    return () => {
      window.removeEventListener("pointermove", onWinPointerMove);
      window.removeEventListener("pointerup", onWinPointerUp);
      window.removeEventListener("pointercancel", onWinPointerUp);
    };
  }, [isActuallyOpen, updateDragPositionFromClient, finishActiveDrag]);

  // Pointer dragging for canvas elements
  const startDraggingElement = (
    e: React.PointerEvent<HTMLElement>,
    type: "text" | "music" | "post" | "sticker",
    currentPos: { x: number; y: number },
    id?: string
  ) => {
    if (isDrawingMode) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();

    if (type === "sticker" && id) {
      setSelectedStickerId(id);
    } else {
      setSelectedStickerId(null);
    }

    const stage = storyStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pointerX = (e.clientX - rect.left) / rect.width;
    const pointerY = (e.clientY - rect.top) / rect.height;
    const captureEl = e.currentTarget as HTMLElement;

    draggingItemRef.current = {
      type,
      id,
      offsetX: pointerX - currentPos.x,
      offsetY: pointerY - currentPos.y,
      pointerId: e.pointerId,
      captureEl,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    };

    try {
      captureEl.setPointerCapture?.(e.pointerId);
    } catch {}
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    updateDragPositionFromClient(e.clientX, e.clientY);
  };

  const handleStagePointerUp = () => {
    finishActiveDrag();
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode) return;
    e.stopPropagation();
    const stage = storyStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const normX = Math.min(0.98, Math.max(0.02, (e.clientX - rect.left) / rect.width));
    const normY = Math.min(0.98, Math.max(0.02, (e.clientY - rect.top) / rect.height));
    currentStrokeRef.current = {
      color: brushColor,
      size: brushSize,
      neon: brushNeon,
      points: [{ x: normX, y: normY }],
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    redrawLiveStrokes();
  };

  /**
   * Renders the entire 9:16 story composition onto a high-DPI 1080x1920 canvas:
   * - Background gradient / olive dark backdrop
   * - Photo with selected filter & fit/cover mode
   * - Freehand brush strokes
   * - Shared Post Card (if attached)
   * - Music track badge (if selected)
   * - All interactive stickers (Location, Time, Mention, Hashtag, Badges, Emojis)
   * - Main `Aa` text overlay
   */
  const generateCompositeStoryPayload = useCallback(
    async (
      punchVideoHole = false
    ): Promise<{
      blob: Blob | null;
      videoBox?: { x: number; y: number; w: number; h: number };
    }> => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = OUTPUT_CANVAS_WIDTH;
        canvas.height = OUTPUT_CANVAS_HEIGHT;
        const ctx = canvas.getContext("2d");
        if (!ctx) return { blob: null };

        // 1. Background gradient
        const bgGrad = ctx.createLinearGradient(0, 0, OUTPUT_CANVAS_WIDTH, OUTPUT_CANVAS_HEIGHT);
        bgGrad.addColorStop(0, activeBgGradient.stops[0]);
        bgGrad.addColorStop(0.55, activeBgGradient.stops[1]);
        bgGrad.addColorStop(1, activeBgGradient.stops[2]);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, OUTPUT_CANVAS_WIDTH, OUTPUT_CANVAS_HEIGHT);

        // 2. Photo layer (if image is loaded)
        if (mediaType === "image" && previewUrl) {
          const img = await loadImageSafe(previewUrl);
          if (img) {
            const imgW = img.naturalWidth || img.width;
            const imgH = img.naturalHeight || img.height;

            if (imageFitMode === "contain") {
              ctx.save();
              ctx.filter = "blur(42px) brightness(0.45)";
              const bgScale = Math.max(OUTPUT_CANVAS_WIDTH / imgW, OUTPUT_CANVAS_HEIGHT / imgH) * 1.1;
              const bgW = imgW * bgScale;
              const bgH = imgH * bgScale;
              ctx.drawImage(
                img,
                (OUTPUT_CANVAS_WIDTH - bgW) / 2,
                (OUTPUT_CANVAS_HEIGHT - bgH) / 2,
                bgW,
                bgH
              );
              ctx.restore();
            }

            ctx.save();
            if (activeFilter.cssFilter !== "none") {
              ctx.filter = activeFilter.cssFilter;
            }

            const scale =
              imageFitMode === "cover"
                ? Math.max(OUTPUT_CANVAS_WIDTH / imgW, OUTPUT_CANVAS_HEIGHT / imgH)
                : Math.min(OUTPUT_CANVAS_WIDTH / imgW, OUTPUT_CANVAS_HEIGHT / imgH);

            const drawW = imgW * scale;
            const drawH = imgH * scale;
            const drawX = (OUTPUT_CANVAS_WIDTH - drawW) / 2;
            const drawY = (OUTPUT_CANVAS_HEIGHT - drawH) / 2;
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
            ctx.restore();
          }
        }

        // 3. Freehand brush strokes layer
        for (const stroke of strokes) {
          if (stroke.points.length === 0) continue;
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = stroke.color;
          ctx.lineWidth = stroke.size;
          if (stroke.neon) {
            ctx.shadowColor = stroke.color;
            ctx.shadowBlur = stroke.size * 1.4;
          }
          ctx.beginPath();
          const first = stroke.points[0];
          ctx.moveTo(first.x * OUTPUT_CANVAS_WIDTH, first.y * OUTPUT_CANVAS_HEIGHT);
          for (let i = 1; i < stroke.points.length; i++) {
            const pt = stroke.points[i];
            ctx.lineTo(pt.x * OUTPUT_CANVAS_WIDTH, pt.y * OUTPUT_CANVAS_HEIGHT);
          }
          if (stroke.points.length === 1) {
            ctx.lineTo(
              first.x * OUTPUT_CANVAS_WIDTH + 1,
              first.y * OUTPUT_CANVAS_HEIGHT + 1
            );
          }
          ctx.stroke();
          ctx.restore();
        }

        let computedVideoBox: { x: number; y: number; w: number; h: number } | undefined;

        // 4. Shared Post Card (if attached)
        if (sharedPost) {
          const cardW = 860;
          const hasPostVideo = Boolean(
            sharedPost.mediaUrl && sharedPost.mediaType === "video"
          );
          const hasPostImage = Boolean(
            sharedPost.mediaUrl && sharedPost.mediaType !== "video"
          );
          const postMediaImg =
            hasPostImage && sharedPost.mediaUrl
              ? await loadImageSafe(sharedPost.mediaUrl)
              : null;
          const authorAvatarImg = sharedPost.user.avatarUrl
            ? await loadImageSafe(sharedPost.user.avatarUrl)
            : null;

          ctx.font = `600 32px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
          const contentLines = wrapCanvasLines(
            ctx,
            sharedPost.content || (hasPostVideo ? "Video gönderisi" : "Topluluk gönderisi"),
            cardW - 110
          ).slice(0, 5);

          const isPortraitVideo =
            sharedVideoMeta ? sharedVideoMeta.height > sharedVideoMeta.width : false;
          const videoBoxH = hasPostVideo ? (isPortraitVideo ? 520 : 420) : 0;
          const mediaBlockH = hasPostVideo ? videoBoxH + 28 : postMediaImg ? 420 : 0;
          const textBlockH = Math.max(1, contentLines.length) * 44;
          const cardH = 140 + mediaBlockH + textBlockH + 100;
        const centerX = postCardPos.x * OUTPUT_CANVAS_WIDTH;
        const centerY = postCardPos.y * OUTPUT_CANVAS_HEIGHT;
        const cardX = Math.min(
          OUTPUT_CANVAS_WIDTH - cardW - 30,
          Math.max(30, centerX - cardW / 2)
        );
        const cardY = Math.min(
          OUTPUT_CANVAS_HEIGHT - cardH - 120,
          Math.max(120, centerY - cardH / 2)
        );

        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 44;
        ctx.shadowOffsetY = 18;

        drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 42);
        if (postCardTheme === "terminal") {
          ctx.fillStyle = "rgba(9, 13, 22, 0.94)";
        } else if (postCardTheme === "editorial") {
          ctx.fillStyle = "rgba(24, 24, 27, 0.92)";
        } else {
          ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        }
        ctx.fill();

        ctx.lineWidth = 3;
        ctx.strokeStyle =
          postCardTheme === "terminal"
            ? "rgba(52, 211, 153, 0.45)"
            : "rgba(255, 255, 255, 0.24)";
        ctx.stroke();
        ctx.restore();

        const avX = cardX + 46;
        const avY = cardY + 38;
        const avSize = 64;

        ctx.save();
        ctx.beginPath();
        ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        if (authorAvatarImg) {
          ctx.drawImage(authorAvatarImg, avX, avY, avSize, avSize);
        } else {
          ctx.fillStyle = "#0284c7";
          ctx.fillRect(avX, avY, avSize, avSize);
        }
        ctx.restore();

        ctx.save();
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 30px system-ui, -apple-system, sans-serif`;
        const dispName = (sharedPost.user.displayName || sharedPost.user.username).slice(
          0,
          26
        );
        ctx.fillText(dispName, avX + avSize + 20, avY + 4);

        ctx.fillStyle = "rgba(148, 163, 184, 0.95)";
        ctx.font = `600 23px system-ui, -apple-system, sans-serif`;
        ctx.fillText(`@${sharedPost.user.username}`, avX + avSize + 20, avY + 38);

        ctx.textAlign = "right";
        ctx.fillStyle = postCardTheme === "terminal" ? "#34d399" : "#38bdf8";
        ctx.font = `700 20px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillText(activePostTheme.badgeText, cardX + cardW - 46, avY + 18);
        ctx.restore();

        let cursorY = cardY + 124;

        if (hasPostVideo) {
          const mX = Math.round(cardX + 42);
          const mW = cardW - 84;
          const mH = videoBoxH;
          const mY = Math.round(cursorY);

          if (punchVideoHole) {
            computedVideoBox = {
              x: mX - (mX % 2),
              y: mY - (mY % 2),
              w: mW - (mW % 2),
              h: mH - (mH % 2),
            };
            ctx.save();
            ctx.globalCompositeOperation = "destination-out";
            drawRoundedRect(ctx, mX, mY, mW, mH, 28);
            ctx.fill();
            ctx.restore();

            ctx.save();
            drawRoundedRect(ctx, mX, mY, mW, mH, 28);
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.save();
            drawRoundedRect(ctx, mX, mY, mW, mH, 28);
            ctx.fillStyle = "#090d16";
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(mX + mW / 2, mY + mH / 2, 46, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
            ctx.fill();
            ctx.fillStyle = "#FFFFFF";
            ctx.font = `700 28px system-ui, -apple-system, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("▶ Video", mX + mW / 2, mY + mH / 2);
            ctx.restore();
          }
          cursorY += mH + 28;
        } else if (postMediaImg) {
          const mX = cardX + 42;
          const mW = cardW - 84;
          const mH = 390;
          ctx.save();
          drawRoundedRect(ctx, mX, cursorY, mW, mH, 28);
          ctx.clip();
          const mScale = Math.max(
            mW / (postMediaImg.naturalWidth || 1),
            mH / (postMediaImg.naturalHeight || 1)
          );
          const dW = (postMediaImg.naturalWidth || mW) * mScale;
          const dH = (postMediaImg.naturalHeight || mH) * mScale;
          ctx.drawImage(
            postMediaImg,
            mX + (mW - dW) / 2,
            cursorY + (mH - dH) / 2,
            dW,
            dH
          );
          ctx.restore();
          cursorY += mH + 28;
        }

        ctx.save();
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#F8FAFC";
        ctx.font =
          postCardTheme === "editorial"
            ? `italic 600 32px Georgia, serif`
            : `600 31px system-ui, -apple-system, sans-serif`;

        for (const line of contentLines) {
          ctx.fillText(line, cardX + 52, cursorY);
          cursorY += 44;
        }
        ctx.restore();

        const footerY = cardY + cardH - 64;
        ctx.save();
        ctx.fillStyle = "rgba(56, 189, 248, 0.92)";
        ctx.font = `700 22px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = "left";
        ctx.fillText("Genç Sosyal • Gönderiyi İncele →", cardX + 52, footerY);
        ctx.restore();
      }

      // 5. Music badge card (if selected)
      if (selectedMusic) {
        const mText = `${selectedMusic.title} • ${selectedMusic.artist}`;
        const coverImg = selectedMusic.artworkUrl
          ? await loadImageSafe(selectedMusic.artworkUrl)
          : null;

        ctx.save();
        ctx.font = `700 28px system-ui, -apple-system, sans-serif`;
        const textW = Math.min(720, ctx.measureText(mText).width);
        const pillW = textW + 138;
        const pillH = 82;
        const pillX = Math.min(
          OUTPUT_CANVAS_WIDTH - pillW - 30,
          Math.max(30, musicPos.x * OUTPUT_CANVAS_WIDTH - pillW / 2)
        );
        const pillY = Math.min(
          OUTPUT_CANVAS_HEIGHT - pillH - 120,
          Math.max(80, musicPos.y * OUTPUT_CANVAS_HEIGHT - pillH / 2)
        );

        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 26);
        ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
        ctx.stroke();

        if (coverImg) {
          ctx.save();
          drawRoundedRect(ctx, pillX + 16, pillY + 15, 52, 52, 14);
          ctx.clip();
          ctx.drawImage(coverImg, pillX + 16, pillY + 15, 52, 52);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(pillX + 44, pillY + pillH / 2, 22, 0, Math.PI * 2);
          ctx.fillStyle = selectedMusic.coverColor;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pillX + 44, pillY + pillH / 2, 7, 0, Math.PI * 2);
          ctx.fillStyle = "#0F172A";
          ctx.fill();
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(mText.slice(0, 38), pillX + 84, pillY + pillH / 2);
        ctx.restore();
      }

      // 6. All placed Stickers
      for (const st of stickers) {
        ctx.save();
        const isEmoji = st.kind === "emoji";
        ctx.font = isEmoji
          ? `74px system-ui, -apple-system, sans-serif`
          : `800 32px system-ui, -apple-system, sans-serif`;
        const stW = ctx.measureText(st.label).width + (isEmoji ? 20 : 64);
        const stH = isEmoji ? 90 : 72;
        const stX = Math.min(
          OUTPUT_CANVAS_WIDTH - stW - 24,
          Math.max(24, st.x * OUTPUT_CANVAS_WIDTH - stW / 2)
        );
        const stY = Math.min(
          OUTPUT_CANVAS_HEIGHT - stH - 120,
          Math.max(70, st.y * OUTPUT_CANVAS_HEIGHT - stH / 2)
        );

        if (!isEmoji) {
          drawRoundedRect(ctx, stX, stY, stW, stH, 36);
          ctx.fillStyle = st.color || "rgba(15, 23, 42, 0.86)";
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
          ctx.stroke();
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(st.label, stX + stW / 2, stY + stH / 2);
        ctx.restore();
      }

      // 7. Main `Aa` Text Overlay
      const cleanOverlay = overlayText.trim();
      if (cleanOverlay.length > 0) {
        const fontPx = Math.round(textSizeScale * 1.85);
        const lineHeight = Math.round(fontPx * 1.32);
        const maxBoxWidth = Math.round(OUTPUT_CANVAS_WIDTH * 0.84);

        ctx.save();
        ctx.font = activeFont.canvasFont(fontPx);
        ctx.textBaseline = "top";

        const wrappedLines = wrapCanvasLines(ctx, cleanOverlay, maxBoxWidth - 64);
        const measuredWidths = wrappedLines.map((l) => ctx.measureText(l).width);
        const widestLine = Math.max(...measuredWidths, 120);

        const padX = 36;
        const padY = 24;
        const boxW = Math.min(OUTPUT_CANVAS_WIDTH - 64, widestLine + padX * 2);
        const boxH = wrappedLines.length * lineHeight + padY * 2;

        const boxX = Math.min(
          OUTPUT_CANVAS_WIDTH - boxW - 32,
          Math.max(32, textPos.x * OUTPUT_CANVAS_WIDTH - boxW / 2)
        );
        const boxY = Math.min(
          OUTPUT_CANVAS_HEIGHT - boxH - 130,
          Math.max(80, textPos.y * OUTPUT_CANVAS_HEIGHT - boxH / 2)
        );

        if (textBgMode !== "none") {
          drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
          if (textBgMode === "glass") {
            ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
          } else if (textBgMode === "solid") {
            ctx.fillStyle =
              textColorHex === "#0F172A"
                ? "rgba(255, 255, 255, 0.95)"
                : "rgba(9, 13, 22, 0.94)";
          } else if (textBgMode === "accent") {
            ctx.fillStyle = textColorHex === "#FFFFFF" ? "#0284C7" : textColorHex;
          }
          ctx.fill();
        }

        ctx.fillStyle =
          textBgMode === "accent"
            ? textColorHex === "#FACC15" || textColorHex === "#34D399" || textColorHex === "#A3E635"
              ? "#0F172A"
              : "#FFFFFF"
            : textColorHex;

        if (textBgMode === "none") {
          ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 4;
        }

        wrappedLines.forEach((line, index) => {
          const lineY = boxY + padY + index * lineHeight;
          if (textAlign === "left") {
            ctx.textAlign = "left";
            ctx.fillText(line, boxX + padX, lineY);
          } else if (textAlign === "right") {
            ctx.textAlign = "right";
            ctx.fillText(line, boxX + boxW - padX, lineY);
          } else {
            ctx.textAlign = "center";
            ctx.fillText(line, boxX + boxW / 2, lineY);
          }
        });

        ctx.restore();
      }

      const isAlphaOverlay = Boolean(punchVideoHole && computedVideoBox);
      const exportMime = isAlphaOverlay
        ? "image/png"
        : supportsCanvasWebpExport()
        ? "image/webp"
        : "image/jpeg";
      const exportQuality =
        exportMime === "image/webp"
          ? 0.88
          : exportMime === "image/jpeg"
          ? 0.9
          : undefined;
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((result) => resolve(result), exportMime, exportQuality);
      });
      return { blob, videoBox: computedVideoBox };
    } catch (err) {
      console.error("Story canvas render error:", err);
      return { blob: null };
    }
  }, [
    activeBgGradient,
    mediaType,
    previewUrl,
    imageFitMode,
    activeFilter,
    strokes,
    sharedPost,
    sharedVideoMeta,
    postCardPos,
    postCardTheme,
    activePostTheme,
    selectedMusic,
    musicPos,
    stickers,
    overlayText,
    textSizeScale,
    activeFont,
    textPos,
    textBgMode,
    textColorHex,
    textAlign,
  ]);

  const generateCompositeStoryBlob = useCallback(async (): Promise<Blob | null> => {
    const res = await generateCompositeStoryPayload(false);
    return res.blob;
  }, [generateCompositeStoryPayload]);

  const handleDownloadStoryImage = async () => {
    if (mediaType === "video") {
      toast.info("Video hikâyeler doğrudan paylaşılabilir.");
      return;
    }
    const blob = await generateCompositeStoryBlob();
    if (!blob) {
      toast.error("Hikâye görseli oluşturulamadı.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gencsosyal-hikaye-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setActiveTool(null);
    toast.success("Hikâye görseli cihazınıza indirildi.");
  };

  const handlePublish = async (targetAudience?: "PUBLIC" | "CLOSE_FRIENDS") => {
    if (loading) return;
    if (!hasAnyContent) {
      toast.info("Paylaşmak için fotoğraf/video seçin, yazı yazın veya çıkartma ekleyin.");
      return;
    }
    const chosenAudience = targetAudience || audience;
    setAudience(chosenAudience);

    setLoading(true);
    setUploadProgress(8);
    setStatusMessage("Hikâye hazırlanıyor...");

    try {
      let uploadTarget: File | Blob | null = file;
      let uploadFilename = file?.name || `story-${Date.now()}.jpg`;
      let finalMediaType: "image" | "video" = mediaType === "video" ? "video" : "image";
      let uploadedMediaUrl: string | null = null;

      const isSharingVideoPost = Boolean(
        !file &&
          sharedPost &&
          sharedPost.mediaType === "video" &&
          sharedPost.mediaUrl
      );

      if (isSharingVideoPost && sharedPost?.mediaUrl) {
        if (sharedPost.mediaUrl.startsWith("/uploads/")) {
          finalMediaType = "video";
          setStatusMessage("Video gönderisi hikâyeye uyarlanıyor...");
          const { blob: overlayBlob, videoBox } = await generateCompositeStoryPayload(true);
          setStatusMessage("Video katmanları işleniyor...");
          uploadedMediaUrl = await composeSharedVideoPostWithProgress(
            {
              postId: sharedPost.id,
              mediaUrl: sharedPost.mediaUrl,
              muteVideo: videoMuted || Boolean(selectedMusic),
              overlayBlob,
              videoBox,
            },
            (pct) => setUploadProgress(pct)
          );
        } else {
          finalMediaType = "image";
          setStatusMessage("Görsel katmanları işleniyor...");
          const { blob } = await generateCompositeStoryPayload(false);
          uploadTarget = blob;
          uploadFilename = `story-${Date.now()}.jpg`;
        }
      } else if (finalMediaType === "image") {
        setStatusMessage("Görsel katmanları işleniyor...");
        const compositeBlob = await generateCompositeStoryBlob();
        if (compositeBlob) {
          uploadTarget = compositeBlob;
          const ext = compositeBlob.type === "image/webp" ? "webp" : "jpg";
          uploadFilename = `story-${Date.now()}.${ext}`;
        } else if (uploadTarget instanceof File) {
          const optimized = await optimizeImageForUpload(uploadTarget, {
            maxWidth: 1440,
            maxHeight: 2560,
            quality: 0.86,
          });
          uploadTarget = optimized.file;
          uploadFilename = optimized.file.name;
        }
      } else if (finalMediaType === "video" && file) {
        const preupload = videoPreuploadRef.current;
        if (preupload && preupload.file === file) {
          if (preupload.status === "ready" && preupload.url) {
            // Already uploaded and optimized in the background — instant publish!
            setUploadProgress(96);
            uploadedMediaUrl = preupload.url;
          } else if (preupload.status === "uploading") {
            setStatusMessage("Video hazırlanıyor...");
            setUploadProgress(Math.max(12, preupload.progress));
            const progressListener = (pct: number) => setUploadProgress(pct);
            preupload.listeners.add(progressListener);
            try {
              uploadedMediaUrl = await preupload.promise;
            } catch {
              // Background pre-upload failed; cleanly fall back to fresh foreground upload below
              uploadedMediaUrl = null;
            } finally {
              preupload.listeners.delete(progressListener);
            }
          }
        }
      }

      if (!uploadedMediaUrl) {
        if (!uploadTarget) {
          throw new Error("Hikâye medyası oluşturulamadı.");
        }
        setStatusMessage("Hikâye sunucuya yükleniyor...");
        uploadedMediaUrl = await uploadStoryMediaWithProgress(
          uploadTarget,
          uploadFilename,
          (pct) => setUploadProgress(pct)
        );
      }

      setStatusMessage("Hikâyen yayınlanıyor...");
      const finalCaption =
        caption.trim() ||
        overlayText.trim() ||
        (selectedMusic ? `🎵 ${selectedMusic.title} - ${selectedMusic.artist}` : "");

      stopStudioMusic();
      const res = await fetchApi("/stories", {
        method: "POST",
        body: JSON.stringify({
          mediaUrl: uploadedMediaUrl,
          mediaType: finalMediaType,
          ...(finalCaption ? { caption: finalCaption.slice(0, 280) } : {}),
          ...(sharedPost ? { sharedPostId: sharedPost.id } : {}),
          audience: chosenAudience,
          ...(selectedMusic
            ? {
                musicTitle: `${selectedMusic.title} • ${selectedMusic.artist}`.slice(0, 120),
                musicMeta: {
                  title: selectedMusic.title.slice(0, 120),
                  artist: selectedMusic.artist.slice(0, 120),
                  artworkUrl: selectedMusic.artworkUrl || null,
                  previewUrl: selectedMusic.previewUrl || null,
                  startSeconds: selectedMusic.startSeconds ?? 0,
                },
              }
            : {}),
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          normalizeStoryApiError(
            payload?.error?.message || payload?.message || "Hikâye kaydedilemedi.",
            res.status
          )
        );
      }

      setUploadProgress(100);
      toast.success(
        chosenAudience === "CLOSE_FRIENDS"
          ? "Hikâyen Yakın Arkadaşlar ile paylaşıldı!"
          : "Hikâyen başarıyla paylaşıldı!"
      );
      window.dispatchEvent(new CustomEvent("stories_updated"));
      onSuccess?.();
      closeAndResetModal();
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Hikâye paylaşılırken bir hata oluştu.";
      toast.error(msg);
    } finally {
      setLoading(false);
      setUploadProgress(0);
      setStatusMessage(null);
    }
  };

  const filteredCommunityPosts = communityPosts.filter((p) => {
    if (!postSearchQuery.trim()) return true;
    const q = postSearchQuery.toLowerCase();
    return (
      (p.content || "").toLowerCase().includes(q) ||
      p.user.username.toLowerCase().includes(q) ||
      (p.user.displayName || "").toLowerCase().includes(q)
    );
  });

  if (typeof document === "undefined" || !isActuallyOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hikâye Oluştur"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleBackOrClose();
        }
      }}
      className="fixed inset-0 z-[105] bg-black md:bg-[#07090f]/95 md:backdrop-blur-xl flex flex-col items-center justify-between md:justify-center md:gap-3 md:px-6 md:py-4 select-none overflow-hidden"
    >
      {/* Hidden File & Camera Inputs */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleFileInputChange}
        accept="image/*,video/*"
        capture="environment"
        className="hidden"
      />

      {/* Desktop Studio Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="hidden md:flex items-center justify-between w-full max-w-[720px] shrink-0"
      >
        <div className="flex items-center gap-2.5 text-white/85">
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          <span className="text-sm font-semibold tracking-tight">Hikâye Stüdyosu</span>
        </div>
        <button
          type="button"
          onClick={() => handleBackOrClose()}
          disabled={loading}
          aria-label="Hikâye stüdyosunu kapat"
          className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/10 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* =====================================================================
          MAIN 9:16 STORY CANVAS CONTAINER
          Mobile: edge-to-edge flexible height | Desktop: true 9:16 stage ratio
          ===================================================================== */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] flex-1 min-h-0 flex flex-col px-1.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:flex-none md:h-[min(78dvh,740px)] md:w-[calc(min(78dvh,740px)*9/16)] md:min-w-[350px] md:max-w-[440px] md:p-0"
      >
        <div
          ref={storyStageRef}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleDrop}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          onClick={() => {
            setSelectedStickerId(null);
            if (activeTool === "more") setActiveTool(null);
          }}
          style={{
            touchAction: isDrawingMode ? "none" : "manipulation",
          }}
          className={cn(
            "relative flex-1 w-full rounded-[28px] overflow-hidden shadow-2xl border border-white/[0.07] transition-all",
            isDraggingOver && "ring-2 ring-sky-400"
          )}
        >
          {/* 0. Filtered Background Gradient Layer */}
          <div
            aria-hidden="true"
            style={{
              background: activeBgGradient.css,
              filter:
                !previewUrl && activeFilter.cssFilter !== "none"
                  ? activeFilter.cssFilter
                  : undefined,
            }}
            className="absolute inset-0 pointer-events-none"
          />

          {/* 1. Photo / Video Media Layer */}
          {previewUrl && mediaType === "image" && (
            <>
              {imageFitMode === "contain" && (
                <img
                  src={previewUrl}
                  alt=""
                  aria-hidden="true"
                  style={{ filter: "blur(28px) brightness(0.45)" }}
                  className="absolute inset-0 w-full h-full object-cover scale-110 pointer-events-none"
                />
              )}
              <img
                src={previewUrl}
                alt="Hikâye görseli"
                style={{
                  filter:
                    activeFilter.cssFilter !== "none" ? activeFilter.cssFilter : undefined,
                }}
                className={cn(
                  "relative z-[1] w-full h-full transition-all duration-200 pointer-events-none",
                  imageFitMode === "cover" ? "object-cover" : "object-contain"
                )}
              />
            </>
          )}

          {previewUrl && mediaType === "video" && (
            <video
              src={previewUrl}
              className="relative z-[1] w-full h-full object-contain bg-black"
              autoPlay
              loop
              muted={loading || videoMuted || Boolean(selectedMusic) || activeTool === "music"}
              playsInline
            />
          )}

          {/* 2. Freehand Brush Drawing Overlay Canvas */}
          <canvas
            ref={drawCanvasRef}
            width={540}
            height={960}
            onPointerDown={handleStagePointerDown}
            className={cn(
              "absolute inset-0 w-full h-full z-[6]",
              isDrawingMode ? "cursor-crosshair pointer-events-auto" : "pointer-events-none"
            )}
          />

          {/* 3. Subtle Top-Center Quick Media Pill (when no photo/video is loaded & no tool open) */}
          {!previewUrl && !activeTool && !isDrawingMode && (
            <div className="absolute top-4 left-16 right-16 z-[15] flex justify-center pointer-events-none">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white/90 text-xs font-semibold shadow-lg transition-all active:scale-95 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                <span>Galeriden Fotoğraf / Video Seç</span>
              </button>
            </div>
          )}

          {/* 4. Top-Left Floating Back Button (`←`) — Always above text overlay */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleBackOrClose();
            }}
            disabled={loading}
            aria-label="Geri"
            className="absolute top-3.5 left-3.5 z-[45] w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
          </button>

          {/* 5. Left-Edge Vertical Size Slider (`|`) — Always usable in text & draw mode */}
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-[45] flex flex-col items-center">
            {activeTool === "text" || isDrawingMode ? (
              <div className="h-44 w-8 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex flex-col items-center justify-center py-3 shadow-lg">
                <input
                  type="range"
                  min={isDrawingMode ? 4 : 18}
                  max={isDrawingMode ? 36 : 52}
                  value={isDrawingMode ? brushSize : textSizeScale}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (isDrawingMode) setBrushSize(val);
                    else setTextSizeScale(val);
                  }}
                  aria-label="Boyut ayarı"
                  style={{
                    writingMode: "vertical-lr",
                    direction: "rtl",
                  }}
                  className="h-36 w-2 accent-white cursor-pointer"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTool("text");
                }}
                title="Yazı boyutunu ayarla"
                className="w-1.5 h-24 rounded-full bg-white/30 hover:bg-white/60 transition-colors cursor-pointer"
              />
            )}
          </div>

          {/* 6. Right-Side Vertical Floating Tool Rail — Always clickable above canvas overlays */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-3.5 right-3.5 z-[45] flex flex-col items-center gap-2.5"
          >
            {/* Tool 1: Aa (Text) */}
            <button
              type="button"
              onClick={() => {
                setIsDrawingMode(false);
                setActiveTool((t) => (t === "text" ? null : "text"));
              }}
              aria-label="Metin Ekle (Aa)"
              className={cn(
                "w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center text-white font-bold text-[17px] tracking-tight shadow-lg transition-all active:scale-95 cursor-pointer",
                activeTool === "text"
                  ? "bg-white text-black ring-2 ring-white"
                  : "bg-black/55 hover:bg-black/75"
              )}
            >
              Aa
            </button>

            {/* Tool 2: Sticker / Emoji / Post Share */}
            <button
              type="button"
              onClick={() => {
                setIsDrawingMode(false);
                setActiveTool((t) => (t === "stickers" ? null : "stickers"));
              }}
              aria-label="Çıkartmalar ve Gönderi Kartı"
              className={cn(
                "w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer",
                activeTool === "stickers" || activeTool === "post_picker"
                  ? "bg-white text-black ring-2 ring-white"
                  : "bg-black/55 hover:bg-black/75"
              )}
            >
              <Smile className="w-5 h-5 stroke-[2.2]" />
            </button>

            {/* Tool 3: Music / Audio */}
            <button
              type="button"
              data-tour="story-music-btn"
              onClick={() => {
                setIsDrawingMode(false);
                setActiveTool((t) => {
                  const next = t === "music" ? null : "music";
                  if (next === "music") stopStudioMusic();
                  return next;
                });
              }}
              aria-label="Müzik ve Ses"
              className={cn(
                "relative w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer",
                activeTool === "music"
                  ? "bg-white text-black ring-2 ring-white"
                  : selectedMusic
                  ? "bg-sky-500/85 text-white"
                  : "bg-black/55 hover:bg-black/75"
              )}
            >
              <Music className="w-5 h-5 stroke-[2.2]" />
            </button>

            {/* Tool 4: Sparkles (Filters & Visual Effects) */}
            <button
              type="button"
              onClick={() => {
                setIsDrawingMode(false);
                setActiveTool((t) => (t === "effects" ? null : "effects"));
              }}
              aria-label="Filtreler ve Efektler"
              className={cn(
                "w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer",
                activeTool === "effects"
                  ? "bg-white text-black ring-2 ring-white"
                  : filterId !== "none"
                  ? "bg-amber-500/85 text-white"
                  : "bg-black/55 hover:bg-black/75"
              )}
            >
              <Sparkles className="w-5 h-5 stroke-[2.2]" />
            </button>

            {/* Tool 5: Circle (`◯` Background Gradient & Freehand Brush) */}
            <button
              type="button"
              onClick={() => {
                if (activeTool === "draw_bg") {
                  setActiveTool(null);
                  setIsDrawingMode(false);
                } else {
                  setActiveTool("draw_bg");
                }
              }}
              aria-label="Arka Plan ve Çizim Aracı"
              className={cn(
                "w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer",
                activeTool === "draw_bg" || isDrawingMode
                  ? "bg-white text-black ring-2 ring-white"
                  : "bg-black/55 hover:bg-black/75"
              )}
            >
              <span
                className={cn(
                  "w-5 h-5 rounded-full border-[2.4px]",
                  activeTool === "draw_bg" || isDrawingMode ? "border-black" : "border-white"
                )}
              />
            </button>

            {/* Tool 6: Chevron Down (`⌄` More Options) */}
            <button
              type="button"
              onClick={() => {
                setIsDrawingMode(false);
                setActiveTool((t) => (t === "more" ? null : "more"));
              }}
              aria-label="Daha Fazla Seçenek"
              className={cn(
                "w-11 h-8 rounded-full backdrop-blur-md flex items-center justify-center text-white shadow-lg transition-all active:scale-95 cursor-pointer",
                activeTool === "more"
                  ? "bg-white text-black"
                  : "bg-black/55 hover:bg-black/75"
              )}
            >
              {activeTool === "more" ? (
                <ChevronUp className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <ChevronDown className="w-4 h-4 stroke-[2.5]" />
              )}
            </button>
          </div>

          {/* =================================================================
              ON-CANVAS DRAGGABLE INTERACTIVE ELEMENTS
              ================================================================= */}

          {/* A. Music Sticker Card on Canvas */}
          {selectedMusic && (
            <div
              onPointerDown={(e) => startDraggingElement(e, "music", musicPos)}
              style={{
                left: `${musicPos.x * 100}%`,
                top: `${musicPos.y * 100}%`,
                transform: "translate(-50%, -50%)",
                touchAction: "none",
              }}
              className="absolute z-[22] touch-none select-none inline-flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-2xl bg-slate-950/88 backdrop-blur-xl border border-white/25 text-white shadow-2xl cursor-grab active:cursor-grabbing max-w-[88%]"
            >
              {selectedMusic.artworkUrl ? (
                <img
                  src={selectedMusic.artworkUrl}
                  alt={selectedMusic.title}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-xl object-cover shrink-0 shadow pointer-events-none"
                />
              ) : (
                <span
                  style={{ backgroundColor: selectedMusic.coverColor }}
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 pointer-events-none"
                >
                  <Music className="w-4 h-4 text-slate-950" />
                </span>
              )}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressNextTapRef.current) return;
                  stopStudioMusic();
                  setActiveTool("music");
                }}
                className="min-w-0 text-left cursor-pointer"
              >
                <p className="text-xs font-bold leading-tight truncate max-w-[165px]">
                  {selectedMusic.title}
                </p>
                <p className="text-[10px] text-white/70 truncate max-w-[165px]">
                  {selectedMusic.artist}
                </p>
              </div>
              {selectedMusic.previewUrl && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleStudioMusicPlayback();
                  }}
                  aria-label={isStudioMusicPlaying ? "Müziği duraklat" : "Müziği çal"}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-sky-500/80 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
                >
                  {isStudioMusicPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  stopStudioMusic();
                  setSelectedMusic(null);
                }}
                aria-label="Müziği kaldır"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-rose-500/80 flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* B. Shared Community Post Card on Canvas */}
          {sharedPost && (
            <div
              onPointerDown={(e) => startDraggingElement(e, "post", postCardPos)}
              style={{
                left: `${postCardPos.x * 100}%`,
                top: `${postCardPos.y * 100}%`,
                transform: "translate(-50%, -50%)",
                touchAction: "none",
              }}
              className="absolute z-[21] touch-none select-none w-[82%] max-w-[310px] cursor-grab active:cursor-grabbing"
            >
              <div
                className={cn(
                  "rounded-3xl p-4 shadow-2xl backdrop-blur-2xl border transition-all text-left relative group",
                  postCardTheme === "terminal"
                    ? "bg-slate-950/95 border-emerald-400/40"
                    : postCardTheme === "editorial"
                    ? "bg-zinc-900/95 border-white/20"
                    : "bg-slate-900/88 border-white/25"
                )}
              >
                {/* Remove or cycle style quick controls */}
                <div className="absolute -top-3 right-2 flex items-center gap-1 opacity-95">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      const idx = POST_CARD_THEMES.findIndex((t) => t.id === postCardTheme);
                      const next = POST_CARD_THEMES[(idx + 1) % POST_CARD_THEMES.length];
                      setPostCardTheme(next.id);
                    }}
                    className="px-2.5 py-1 rounded-full bg-sky-500 text-slate-950 text-[10px] font-bold shadow cursor-pointer"
                  >
                    {activePostTheme.label}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSharedPost(null);
                    }}
                    aria-label="Gönderi kartını kaldır"
                    className="w-7 h-7 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      url={sharedPost.user.avatarUrl || undefined}
                      name={sharedPost.user.displayName || sharedPost.user.username}
                      size="xs"
                      className="w-8 h-8 ring-1 ring-white/30 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {sharedPost.user.displayName || sharedPost.user.username}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        @{sharedPost.user.username}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "text-[9px] font-mono font-bold px-2 py-0.5 rounded-md shrink-0",
                      postCardTheme === "terminal"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-sky-500/15 text-sky-300"
                    )}
                  >
                    {activePostTheme.badgeText}
                  </span>
                </div>

                {sharedPost.mediaUrl && sharedPost.mediaType === "video" ? (
                  <div
                    className={cn(
                      "relative w-full rounded-2xl overflow-hidden mb-2.5 bg-[#090d16] border border-white/10",
                      sharedVideoMeta && sharedVideoMeta.height > sharedVideoMeta.width
                        ? "h-48 sm:h-52"
                        : "h-36 sm:h-40"
                    )}
                  >
                    <video
                      src={sharedPost.mediaUrl}
                      autoPlay
                      loop
                      playsInline
                      muted={loading || videoMuted || Boolean(selectedMusic) || activeTool === "music"}
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        if (v.videoWidth && v.videoHeight) {
                          setSharedVideoMeta({
                            width: v.videoWidth,
                            height: v.videoHeight,
                            duration: v.duration || 0,
                          });
                        }
                      }}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-white text-[10px] font-bold inline-flex items-center gap-1 pointer-events-none">
                      <Film className="w-3 h-3 text-sky-400" />
                      <span>Video</span>
                    </div>
                    {!selectedMusic && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setVideoMuted((m) => !m);
                        }}
                        aria-label={videoMuted ? "Video sesini aç" : "Video sesini kapat"}
                        className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        {videoMuted ? (
                          <VolumeX className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                        )}
                      </button>
                    )}
                  </div>
                ) : sharedPost.mediaUrl ? (
                  <div className="w-full h-32 rounded-2xl overflow-hidden mb-2.5 bg-black/40 border border-white/10">
                    <img
                      src={sharedPost.mediaUrl}
                      alt=""
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  </div>
                ) : null}

                <p
                  className={cn(
                    "text-xs text-slate-100 line-clamp-3 leading-relaxed",
                    postCardTheme === "editorial" ? "font-serif italic text-[13px]" : "font-medium"
                  )}
                >
                  {sharedPost.content || (sharedPost.mediaType === "video" ? "Video gönderisi" : "Topluluk gönderisi")}
                </p>

                <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-sky-300 font-semibold">
                  <span>Genç Sosyal</span>
                  <span>Gönderiyi İncele &rarr;</span>
                </div>
              </div>
            </div>
          )}

          {/* C. Interactive Stickers on Canvas (Touch & Desktop Drag + Quick Delete) */}
          {stickers.map((st) => {
            const isSelected = selectedStickerId === st.id;
            return (
              <div
                key={st.id}
                onPointerDown={(e) =>
                  startDraggingElement(e, "sticker", { x: st.x, y: st.y }, st.id)
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedStickerId(st.id);
                }}
                style={{
                  left: `${st.x * 100}%`,
                  top: `${st.y * 100}%`,
                  transform: "translate(-50%, -50%)",
                  touchAction: "none",
                }}
                className={cn(
                  "absolute group touch-none select-none cursor-grab active:cursor-grabbing",
                  isSelected ? "z-[32]" : "z-[26]"
                )}
              >
                {st.kind === "emoji" ? (
                  <div
                    className={cn(
                      "relative text-4xl sm:text-5xl drop-shadow-xl select-none p-2 rounded-2xl transition-shadow",
                      isSelected && "ring-2 ring-sky-400 bg-black/35 backdrop-blur-xs"
                    )}
                  >
                    <span className="pointer-events-none block leading-none">{st.label}</span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeStickerItem(st.id);
                      }}
                      aria-label="Çıkartmayı sil"
                      title="Çıkartmayı Sil"
                      className={cn(
                        "absolute -top-2 -right-2 w-7 h-7 rounded-full bg-rose-600 hover:bg-rose-500 text-white border border-white/80 flex items-center justify-center shadow-lg transition-opacity cursor-pointer",
                        isSelected ? "opacity-100" : "opacity-90 md:opacity-0 md:group-hover:opacity-100"
                      )}
                    >
                      <X className="w-3.5 h-3.5 stroke-[2.6]" />
                    </button>
                  </div>
                ) : (
                  <div
                    style={{ backgroundColor: st.color || "rgba(15, 23, 42, 0.85)" }}
                    className={cn(
                      "inline-flex items-center gap-1.5 pl-3.5 pr-1.5 py-1.5 rounded-full backdrop-blur-xl border text-white text-xs font-extrabold shadow-xl transition-shadow",
                      isSelected
                        ? "border-sky-300 ring-2 ring-sky-400"
                        : "border-white/25"
                    )}
                  >
                    <span className="pointer-events-none select-none">{st.label}</span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeStickerItem(st.id);
                      }}
                      aria-label="Çıkartmayı kaldır"
                      title="Çıkartmayı Kaldır"
                      className="w-7 h-7 rounded-full bg-white/18 hover:bg-rose-500 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Selected Sticker Action Bar (Top-Center Quick Remove Control for Mobile & Desktop) */}
          {selectedStickerId &&
            !activeTool &&
            !isDrawingMode &&
            (() => {
              const selectedSticker = stickers.find((s) => s.id === selectedStickerId);
              if (!selectedSticker) return null;
              return (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-3.5 left-16 right-16 z-[46] flex justify-center pointer-events-none"
                >
                  <div className="pointer-events-auto inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full bg-black/80 backdrop-blur-xl border border-white/20 text-white shadow-2xl max-w-full">
                    <span className="text-xs font-semibold truncate max-w-[110px]">
                      {selectedSticker.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeStickerItem(selectedSticker.id)}
                      className="min-h-[32px] px-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Sil</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStickerId(null)}
                      className="min-h-[32px] px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Tamam
                    </button>
                  </div>
                </div>
              );
            })()}

          {/* D. Main `Aa` Text Layer on Canvas */}
          {overlayText.trim().length > 0 && activeTool !== "text" && (
            <div
              onPointerDown={(e) => startDraggingElement(e, "text", textPos)}
              onDoubleClick={() => setActiveTool("text")}
              style={{
                left: `${textPos.x * 100}%`,
                top: `${textPos.y * 100}%`,
                transform: "translate(-50%, -50%)",
                touchAction: "none",
              }}
              className="absolute z-[27] touch-none select-none max-w-[86%] cursor-grab active:cursor-grabbing"
            >
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressNextTapRef.current) return;
                  setActiveTool("text");
                }}
                style={{
                  fontSize: `${Math.max(15, Math.round(textSizeScale * 0.72))}px`,
                  textAlign,
                  color:
                    textBgMode === "accent"
                      ? textColorHex === "#FACC15" ||
                        textColorHex === "#34D399" ||
                        textColorHex === "#A3E635"
                        ? "#0F172A"
                        : "#FFFFFF"
                      : textColorHex,
                  backgroundColor:
                    textBgMode === "glass"
                      ? "rgba(15, 23, 42, 0.68)"
                      : textBgMode === "solid"
                      ? textColorHex === "#0F172A"
                        ? "rgba(255, 255, 255, 0.95)"
                        : "rgba(9, 13, 22, 0.94)"
                      : textBgMode === "accent"
                      ? textColorHex === "#FFFFFF"
                        ? "#0284C7"
                        : textColorHex
                      : "transparent",
                }}
                className={cn(
                  "px-4 py-2.5 rounded-2xl break-words whitespace-pre-wrap leading-snug transition-all",
                  activeFont.cssFont,
                  textBgMode === "glass" && "backdrop-blur-md border border-white/15 shadow-xl",
                  textBgMode === "none" && "drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
                )}
              >
                {overlayText}
              </div>
            </div>
          )}

          {/* =================================================================
              TOOL OVERLAYS & DRAWERS INSIDE THE 9:16 CANVAS
              ================================================================= */}

          {/* TOOL 1 OVERLAY: `Aa` Full-Canvas Instagram Text Editor */}
          <AnimatePresence>
            {activeTool === "text" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-[35] bg-black/75 backdrop-blur-md flex flex-col justify-between p-4"
              >
                {/* Top Formatting Controls Bar */}
                <div className="flex items-center justify-between gap-2 pl-14 pr-14">
                  <div className="flex items-center gap-1.5">
                    {/* Alignment Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        setTextAlign((a) =>
                          a === "center" ? "left" : a === "left" ? "right" : "center"
                        )
                      }
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                      title="Hizalama"
                    >
                      {textAlign === "left" ? (
                        <AlignLeft className="w-4 h-4" />
                      ) : textAlign === "right" ? (
                        <AlignRight className="w-4 h-4" />
                      ) : (
                        <AlignCenter className="w-4 h-4" />
                      )}
                    </button>

                    {/* Background Pill Style Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        setTextBgMode((m) =>
                          m === "glass"
                            ? "solid"
                            : m === "solid"
                            ? "accent"
                            : m === "accent"
                            ? "none"
                            : "glass"
                        )
                      }
                      className="px-3 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                    >
                      {textBgMode === "glass"
                        ? "Buzlu Cam"
                        : textBgMode === "solid"
                        ? "Koyu Kutu"
                        : textBgMode === "accent"
                        ? "Renkli Kutu"
                        : "Şeffaf"}
                    </button>

                    <GencAiTriggerButton
                      onClick={() => setAiAssistTarget("overlay")}
                      label="AI Söz Öner"
                      variant="glass"
                      className="shrink-0"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTool(null)}
                    className="px-4 h-9 rounded-full bg-white text-black text-xs font-extrabold shadow cursor-pointer"
                  >
                    Bitti
                  </button>
                </div>

                {/* Center Live Textarea */}
                <div className="flex-1 flex items-center justify-center px-6">
                  <textarea
                    ref={textInputRef}
                    rows={4}
                    maxLength={220}
                    value={overlayText}
                    onChange={(e) => setOverlayText(e.target.value)}
                    placeholder="Bir şeyler yaz..."
                    style={{
                      fontSize: `${Math.max(18, Math.round(textSizeScale * 0.78))}px`,
                      textAlign,
                      color: textColorHex,
                    }}
                    className={cn(
                      "w-full bg-transparent focus:outline-none resize-none placeholder:text-white/35 leading-snug",
                      activeFont.cssFont
                    )}
                  />
                </div>

                {/* Bottom Font & Color Swatch Bar */}
                <div className="space-y-3 pb-2">
                  {/* Font Pills */}
                  <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
                    {FONT_STYLES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFontStyleId(f.id)}
                        className={cn(
                          "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0",
                          fontStyleId === f.id
                            ? "bg-white text-black shadow"
                            : "bg-white/15 text-white/80 hover:bg-white/25"
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Color Palette */}
                  <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-1">
                    {TEXT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setTextColorHex(c.hex)}
                        aria-label={c.label}
                        style={{ backgroundColor: c.hex }}
                        className={cn(
                          "w-7 h-7 rounded-full border-2 transition-transform cursor-pointer shrink-0",
                          textColorHex === c.hex
                            ? "border-white scale-115 ring-2 ring-sky-400"
                            : "border-white/30 hover:scale-105"
                        )}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOOL 2 OVERLAY: Stickers & Community Post Share Drawer */}
          <AnimatePresence>
            {activeTool === "stickers" && (
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 40 }}
                className="absolute inset-x-0 bottom-0 top-16 z-[48] bg-zinc-950/95 backdrop-blur-2xl rounded-t-3xl border-t border-white/15 p-4 flex flex-col gap-4 overflow-y-auto"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-white">
                    Çıkartmalar ve Etkileşim
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool(null);
                      setCustomStickerMode(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Custom Sticker Input (when Konum / @Bahset / #Etiket clicked) */}
                {customStickerMode && (
                  <div className="p-3 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-2">
                    <input
                      type="text"
                      value={customStickerInput}
                      onChange={(e) => setCustomStickerInput(e.target.value)}
                      placeholder={
                        customStickerMode === "location"
                          ? "Konum yaz (örn. İstanbul, Teknofest)..."
                          : customStickerMode === "mention"
                          ? "Kullanıcı adı yaz (örn. gencsosyal)..."
                          : "Etiket yaz (örn. Teknofest2026)..."
                      }
                      className="flex-1 bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const raw = customStickerInput.trim();
                        if (!raw) return;
                        if (customStickerMode === "location") {
                          addStickerItem("location", `📍 ${raw}`, "rgba(3, 105, 161, 0.9)");
                        } else if (customStickerMode === "mention") {
                          addStickerItem(
                            "mention",
                            `@${raw.replace(/^@/, "")}`,
                            "rgba(124, 58, 237, 0.9)"
                          );
                        } else {
                          addStickerItem(
                            "hashtag",
                            `#${raw.replace(/^#/, "")}`,
                            "rgba(5, 150, 105, 0.9)"
                          );
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      Ekle
                    </button>
                  </div>
                )}

                {/* Quick Media & Post Share Action Cards */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-3 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-white">Fotoğraf / Video</p>
                      <p className="text-[10px] text-white/60">Galeriden seç</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTool("post_picker")}
                    className="p-3 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-white">Gönderi Paylaş</p>
                      <p className="text-[10px] text-white/60">Hikâyeye kart ekle</p>
                    </div>
                  </button>
                </div>

                {/* Interactive Sticker Pills (Konum, Saat, @Bahset, #Etiket) */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomStickerMode("location")}
                    className="px-3 py-2.5 rounded-2xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Konum</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nowStr = new Date().toLocaleTimeString("tr-TR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      addStickerItem("time", nowStr, "rgba(15, 23, 42, 0.9)");
                    }}
                    className="px-3 py-2.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                    <span>Saat Etiketi</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomStickerMode("mention")}
                    className="px-3 py-2.5 rounded-2xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/30 text-violet-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <AtSign className="w-4 h-4" />
                    <span>@Bahset</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomStickerMode("hashtag")}
                    className="px-3 py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Hash className="w-4 h-4" />
                    <span>#Etiket</span>
                  </button>
                </div>

                {/* Status & Vibe Badges */}
                <div>
                  <p className="text-[11px] font-bold text-white/60 uppercase tracking-wider mb-2">
                    Durum Rozetleri
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {BADGE_STICKERS.map((badge) => (
                      <button
                        key={badge}
                        type="button"
                        onClick={() => addStickerItem("badge", badge)}
                        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        {badge}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Emoji Stickers */}
                <div>
                  <p className="text-[11px] font-bold text-white/60 uppercase tracking-wider mb-2">
                    Hızlı Emojiler
                  </p>
                  <div className="grid grid-cols-6 gap-2">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => addStickerItem("emoji", em)}
                        className="h-11 rounded-2xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-2xl transition-transform active:scale-90 cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOOL 2B OVERLAY: Community Post Picker for Story */}
          <AnimatePresence>
            {activeTool === "post_picker" && (
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 40 }}
                className="absolute inset-x-0 bottom-0 top-16 z-[49] bg-zinc-950/95 backdrop-blur-2xl rounded-t-3xl border-t border-white/15 p-4 flex flex-col gap-3 overflow-hidden"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Gönderiyi Hikâyeye Ekle
                    </h3>
                    <p className="text-[11px] text-white/60">
                      Seçtiğin gönderi etkileşimli kart olarak hikâyene eklenir
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTool(null)}
                    className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={postSearchQuery}
                    onChange={(e) => setPostSearchQuery(e.target.value)}
                    placeholder="Gönderi veya @kullanıcı ara..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/10 border border-white/10 text-xs text-white placeholder:text-white/40 focus:outline-none"
                  />
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {postsLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-white/60">
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-xs">Gönderiler yükleniyor...</span>
                    </div>
                  ) : filteredCommunityPosts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-white/50">
                      Paylaşılabilecek gönderi bulunamadı.
                    </div>
                  ) : (
                    filteredCommunityPosts.map((p) => {
                      const firstMedia =
                        Array.isArray(p.media) && p.media.length > 0 ? p.media[0] : null;
                      const resolvedUrl =
                        firstMedia?.mediaUrl || firstMedia?.url || p.mediaUrl || null;
                      const isVid = Boolean(
                        firstMedia?.mediaType === "video" ||
                          firstMedia?.type === "video" ||
                          p.mediaType === "video" ||
                          (resolvedUrl && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(resolvedUrl))
                      );
                      const resolvedType: "image" | "video" | null = resolvedUrl
                        ? isVid
                          ? "video"
                          : "image"
                        : null;

                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSharedVideoMeta(null);
                            setSharedPost({
                              id: p.id,
                              content: p.content || "",
                              createdAt: p.createdAt,
                              mediaUrl: resolvedUrl,
                              mediaType: resolvedType,
                              musicTrack: p.musicTrack || null,
                              musicStartSec:
                                typeof p.musicStartSec === "number" ? p.musicStartSec : 0,
                              user: {
                                id: p.user.id,
                                username: p.user.username,
                                displayName: p.user.displayName || p.user.username,
                                avatarUrl: p.user.avatarUrl || null,
                                isVerified: p.user.isVerified,
                              },
                            });
                            if (p.musicTrack?.previewUrl && !selectedMusic) {
                              setSelectedMusic({
                                id: String(
                                  p.musicTrack.externalId ||
                                    p.musicTrack.id ||
                                    `post-music-${p.id}`
                                ),
                                title: p.musicTrack.title,
                                artist: p.musicTrack.artist,
                                album: p.musicTrack.album || undefined,
                                artworkUrl: p.musicTrack.artworkUrl || null,
                                previewUrl: p.musicTrack.previewUrl,
                                coverColor: p.musicTrack.coverColor || "#38BDF8",
                                startSeconds:
                                  typeof p.musicStartSec === "number" ? p.musicStartSec : 0,
                              });
                            }
                            setActiveTool(null);
                            toast.success(
                              resolvedType === "video"
                                ? "Video gönderi kartı hikâyene eklendi!"
                                : "Gönderi kartı hikâyene eklendi!"
                            );
                          }}
                          className="w-full p-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                        >
                          <Avatar
                            url={p.user.avatarUrl || undefined}
                            name={p.user.displayName || p.user.username}
                            size="xs"
                            className="w-8 h-8 shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white truncate">
                                {p.user.displayName || p.user.username}
                              </span>
                              <span className="text-[10px] text-white/50 truncate">
                                @{p.user.username}
                              </span>
                              {resolvedType === "video" && (
                                <span className="ml-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/20 text-sky-300 text-[10px] font-bold shrink-0">
                                  <Film className="w-3 h-3" />
                                  Video
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-white/80 line-clamp-2 mt-0.5">
                              {p.content || (resolvedType === "video" ? "Video gönderisi" : "Görsel gönderi")}
                            </p>
                          </div>
                          {resolvedUrl && (
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-black/50 border border-white/15 shrink-0 flex items-center justify-center">
                              {resolvedType === "video" ? (
                                <video
                                  src={resolvedUrl}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={resolvedUrl}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOOL 3 OVERLAY: Modern iTunes Search Music Picker Sheet */}
          <AnimatePresence>
            {activeTool === "music" && (
              <MusicPickerSheet
                mediaType={
                  mediaType || (sharedPost?.mediaType === "video" ? "video" : null)
                }
                videoMuted={videoMuted}
                onToggleVideoMuted={() => setVideoMuted((m) => !m)}
                selectedMusic={selectedMusic}
                onSelectMusic={(track) => {
                  setSelectedMusic(track);
                  setActiveTool(null);
                  playStudioMusicPreview(track);
                }}
                onRemoveMusic={() => {
                  stopStudioMusic();
                  setSelectedMusic(null);
                  setActiveTool(null);
                }}
                onClose={() => setActiveTool(null)}
              />
            )}
          </AnimatePresence>

          {/* TOOL 4 OVERLAY: Visual Filters & Effects Bar */}
          <AnimatePresence>
            {activeTool === "effects" && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="absolute inset-x-3 bottom-14 z-[35] bg-zinc-950/90 backdrop-blur-2xl rounded-2xl border border-white/15 p-3 shadow-2xl"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Görsel Filtreler</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTool(null)}
                    className="text-[11px] font-bold text-sky-400 cursor-pointer"
                  >
                    Tamam
                  </button>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                  {FILTER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setFilterId(preset.id)}
                      className={cn(
                        "px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer",
                        filterId === preset.id
                          ? "bg-white text-black shadow"
                          : "bg-white/10 text-white/80 hover:bg-white/20"
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOOL 5 OVERLAY: Background Gradient & Freehand Drawing Mode (`◯`) */}
          <AnimatePresence>
            {activeTool === "draw_bg" && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="absolute inset-x-3 bottom-14 z-[35] bg-zinc-950/90 backdrop-blur-2xl rounded-2xl border border-white/15 p-3 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawSubMode("bg");
                        setIsDrawingMode(false);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer",
                        drawSubMode === "bg"
                          ? "bg-white text-black"
                          : "bg-white/10 text-white/80"
                      )}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>Arka Plan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawSubMode("brush");
                        setIsDrawingMode(true);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer",
                        drawSubMode === "brush"
                          ? "bg-white text-black"
                          : "bg-white/10 text-white/80"
                      )}
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Çizim Kalemi</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsDrawingMode(false);
                      setActiveTool(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-sky-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Bitti
                  </button>
                </div>

                {drawSubMode === "bg" ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                    {CANVAS_BACKGROUNDS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setBgGradientId(bg.id)}
                        style={{ background: bg.css }}
                        className={cn(
                          "px-3 py-2 rounded-xl text-[11px] font-bold text-white border shrink-0 transition-transform cursor-pointer",
                          bgGradientId === bg.id
                            ? "border-white scale-105 ring-2 ring-sky-400"
                            : "border-white/20 opacity-80 hover:opacity-100"
                        )}
                      >
                        {bg.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setBrushColor(c.hex)}
                          style={{ backgroundColor: c.hex }}
                          className={cn(
                            "w-6 h-6 rounded-full border-2 shrink-0 cursor-pointer",
                            brushColor === c.hex
                              ? "border-white scale-110 ring-2 ring-sky-400"
                              : "border-white/30"
                          )}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBrushNeon((n) => !n)}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer",
                          brushNeon
                            ? "bg-sky-500/30 text-sky-300 border border-sky-400/40"
                            : "bg-white/10 text-white/70"
                        )}
                      >
                        Neon
                      </button>
                      <button
                        type="button"
                        onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                        disabled={strokes.length === 0}
                        title="Geri Al"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Undo2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setStrokes([])}
                        disabled={strokes.length === 0}
                        title="Çizimleri Temizle"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/30 disabled:opacity-40 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* TOOL 6 OVERLAY: More Options Floating Menu (`⌄`) */}
          <AnimatePresence>
            {activeTool === "more" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -8 }}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-16 right-16 z-[48] w-60 rounded-2xl bg-zinc-950/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 text-white"
              >
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-xs font-bold text-left cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-sky-400" />
                  <span>{previewUrl ? "Medyayı Değiştir" : "Fotoğraf / Video Yükle"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-xs font-bold text-left cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>Kameradan Çek</span>
                </button>

                {mediaType === "image" && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageFitMode((m) => (m === "cover" ? "contain" : "cover"));
                      setActiveTool(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-xs font-bold text-left cursor-pointer"
                  >
                    {imageFitMode === "cover" ? (
                      <Minimize2 className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Maximize2 className="w-4 h-4 text-amber-400" />
                    )}
                    <span>
                      {imageFitMode === "cover" ? "Görseli Tam Sığdır" : "Ekranı Doldur"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadStoryImage}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-xs font-bold text-left cursor-pointer"
                >
                  <Download className="w-4 h-4 text-violet-400" />
                  <span>Hikâyeyi Cihaza İndir</span>
                </button>

                {previewUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      abortVideoPreupload();
                      if (previewUrl) URL.revokeObjectURL(previewUrl);
                      setFile(null);
                      setPreviewUrl(null);
                      setMediaType(null);
                      setActiveTool(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-2.5 text-xs font-bold text-left text-amber-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Medyayı Kaldır</span>
                  </button>
                )}

                <div className="my-1 border-t border-white/10" />

                <button
                  type="button"
                  onClick={resetAllEdits}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-rose-500/15 flex items-center gap-2.5 text-xs font-bold text-left text-rose-400 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Tüm Düzenlemeleri Sıfırla</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 7. Bottom-Left Inline Caption Input ("Bir açıklama ekle...") — Matches Screenshot 1:1 */}
          <div className="absolute bottom-0 inset-x-0 z-[25] bg-gradient-to-t from-black/80 via-black/35 to-transparent pt-8 pb-3.5 px-4 flex items-center gap-2">
            <input
              type="text"
              maxLength={280}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Bir açıklama ekle..."
              disabled={loading}
              className="w-full bg-transparent text-white/95 placeholder:text-white/60 text-[15px] font-medium focus:outline-none"
            />
            {caption.length > 0 && (
              <span className="text-[11px] font-mono text-white/45 shrink-0">
                {caption.length}/280
              </span>
            )}
            <GencAiTriggerButton
              onClick={() => setAiAssistTarget("caption")}
              label="AI Söz"
              variant="glass"
              className="h-8 px-2.5 text-[11.5px] shrink-0"
            />
          </div>

          {/* 8. Upload Progress Overlay */}
          <AnimatePresence>
            {loading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-[50] bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center gap-3"
              >
                <Loader2 className="w-10 h-10 animate-spin text-sky-400" />
                <p className="text-sm font-bold text-white">
                  {statusMessage || "Hikâyen paylaşılıyor..."}
                </p>
                <div className="w-48 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    style={{ width: `${uploadProgress}%` }}
                    className="h-full bg-sky-400 transition-all duration-200"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* =====================================================================
          BOTTOM PUBLISH BAR (OUTSIDE 9:16 CANVAS — MATCHES SCREENSHOT 1:1)
          [ (Avatar) Hikayen ]   [ (★ Green) Yakın Arkadaşlar ]   [ (>) Blue ]
          ===================================================================== */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] md:w-[calc(min(78dvh,740px)*9/16)] md:min-w-[350px] md:max-w-[440px] px-3 md:px-0 pt-1 md:pt-0 pb-[max(0.85rem,calc(env(safe-area-inset-bottom)+0.4rem))] md:pb-0 flex items-center gap-2.5 shrink-0"
      >
        {/* Left Pill: Hikayen */}
        <button
          type="button"
          disabled={loading}
          onClick={() => handlePublish("PUBLIC")}
          className={cn(
            "flex-1 h-12 rounded-full bg-[#1c1e21] hover:bg-[#272a2e] active:scale-[0.98] px-3.5 flex items-center gap-2.5 text-white transition-all cursor-pointer border",
            audience === "PUBLIC" ? "border-white/20" : "border-transparent"
          )}
        >
          <Avatar
            url={currentUser?.avatarUrl}
            name={currentUser?.displayName || currentUser?.username || "H"}
            size="xs"
            className="w-7 h-7 ring-1 ring-white/50 shrink-0"
          />
          <span className="text-[13.5px] font-bold tracking-tight truncate">
            Hikayen
          </span>
        </button>

        {/* Middle Pill: Yakın Arkadaşlar */}
        <button
          type="button"
          disabled={loading}
          onClick={() => handlePublish("CLOSE_FRIENDS")}
          className={cn(
            "flex-1 h-12 rounded-full bg-[#1c1e21] hover:bg-[#272a2e] active:scale-[0.98] px-3.5 flex items-center gap-2.5 text-white transition-all cursor-pointer border",
            audience === "CLOSE_FRIENDS" ? "border-emerald-400/50" : "border-transparent"
          )}
        >
          <span className="w-7 h-7 rounded-full bg-[#22c55e] flex items-center justify-center shrink-0 shadow">
            <Star className="w-4 h-4 text-white fill-white" />
          </span>
          <span className="text-[13.5px] font-bold tracking-tight truncate">
            Yakın Arkadaşlar
          </span>
        </button>

        {/* Right Primary Blue Send Circle (`>`) */}
        <button
          type="button"
          data-tour="story-share-btn"
          disabled={loading}
          onClick={() => handlePublish(audience)}
          aria-label="Hikâyeyi Paylaş"
          className="w-12 h-12 rounded-full bg-[#4f6ef7] hover:bg-[#3f5ee8] active:scale-95 text-white flex items-center justify-center shadow-lg transition-all shrink-0 cursor-pointer disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ChevronRight className="w-6 h-6 stroke-[2.6]" />
          )}
        </button>
      </div>

      <GencAiInlineAssistant
        open={aiAssistTarget !== null}
        onClose={() => setAiAssistTarget(null)}
        context="story"
        currentText={aiAssistTarget === "caption" ? caption : overlayText}
        maxLength={aiAssistTarget === "caption" ? 280 : 220}
        onApplyText={(next) => {
          if (aiAssistTarget === "caption") {
            setCaption(next.slice(0, 280));
          } else {
            setOverlayText(next.slice(0, 220));
          }
        }}
      />
    </div>,
    document.body
  );
}
