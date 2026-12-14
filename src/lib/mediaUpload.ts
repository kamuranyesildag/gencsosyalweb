import { useAuthStore, sanitizeToken, isJwtExpired } from "../context/useAuth";
import { requestTokenRefresh } from "./api";
import {
  optimizeImageForUpload,
  formatTransferSpeed,
} from "./fastMediaEngine";

export type UploadPhase =
  | "idle"
  | "validating"
  | "uploading"
  | "processing"
  | "completed"
  | "error"
  | "cancelled";

export interface MediaUploadItem {
  id: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  phase: UploadPhase;
  progress: number; // 0 to 100 during uploading
  loadedBytes: number;
  totalBytes: number;
  statusMessage: string;
  speedLabel?: string;
  savedPercent?: number;
  processingMs?: number;
  error?: string;
  duration?: number; // in seconds for video
  width?: number;
  height?: number;
  result?: {
    url: string;
    thumbnailUrl?: string;
    type: "image" | "video";
    width?: number;
    height?: number;
    duration?: number;
    size?: number;
    processingMs?: number;
    fastPath?: boolean;
  };
  xhr?: XMLHttpRequest;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export async function inspectVideoMetadata(
  file: File
): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    let settled = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.remove();
    };

    video.onloadedmetadata = () => {
      const duration = Math.round(video.duration || 0);
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      cleanup();
      resolve({ duration, width, height });
    };

    video.onerror = () => {
      cleanup();
      resolve({ duration: 0, width: 1280, height: 720 });
    };

    setTimeout(() => {
      cleanup();
      resolve({ duration: 0, width: 1280, height: 720 });
    }, 3000);
  });
}

export function uploadMediaFile(
  item: MediaUploadItem,
  onUpdate: (updated: MediaUploadItem) => void
): () => void {
  const isVideo =
    item.file.type.startsWith("video/") ||
    item.file.name.match(/\.(mp4|mov|webm|mkv|3gp|avi)$/i) !== null;
  const maxVideoSize = 100 * 1024 * 1024; // 100MB
  const maxImageSize = 15 * 1024 * 1024; // 15MB (matches server limit)

  if (isVideo && item.file.size > maxVideoSize) {
    onUpdate({
      ...item,
      phase: "error",
      statusMessage: "Dosya boyutu çok büyük.",
      error: "Videolar en fazla 100MB olabilir.",
    });
    return () => {};
  }

  if (!isVideo && item.file.size > maxImageSize) {
    onUpdate({
      ...item,
      phase: "error",
      statusMessage: "Dosya boyutu çok büyük.",
      error: "Görseller en fazla 15MB olabilir.",
    });
    return () => {};
  }

  let activeXhr: XMLHttpRequest | null = null;
  let cancelled = false;
  let retried = false;
  let preparedFile: File | null = null;
  let preparedWidth = item.width;
  let preparedHeight = item.height;
  let preparedSavedPercent = 0;

  const startUpload = async () => {
    // 1. Run instant client-side WebP pre-compression for images (once)
    if (!preparedFile) {
      if (!isVideo) {
        onUpdate({
          ...item,
          phase: "validating",
          progress: 0,
          statusMessage: "Görsel hızlandırılıyor...",
        });
        const optimized = await optimizeImageForUpload(item.file, {
          maxWidth: 2048,
          maxHeight: 2048,
          quality: 0.84,
        });
        if (cancelled) return;
        preparedFile = optimized.file;
        preparedWidth = optimized.width ?? item.width;
        preparedHeight = optimized.height ?? item.height;
        preparedSavedPercent = optimized.savedPercent;
      } else {
        preparedFile = item.file;
      }
    }

    let accessToken =
      sanitizeToken(useAuthStore.getState().accessToken) ||
      sanitizeToken(localStorage.getItem("gencsosyal_token"));
    const refreshToken =
      sanitizeToken(useAuthStore.getState().refreshToken) ||
      sanitizeToken(localStorage.getItem("gencsosyal_refresh_token"));

    if (!accessToken || isJwtExpired(accessToken)) {
      const refreshed = await requestTokenRefresh();
      if (refreshed.success) {
        accessToken = refreshed.accessToken;
      }
    }

    if (cancelled) return;

    const uploadTarget = preparedFile;
    const uploadStartedAt = performance.now();
    const xhr = new XMLHttpRequest();
    activeXhr = xhr;
    const formData = new FormData();
    formData.append("file", uploadTarget, uploadTarget.name);

    let lastProgressEmit = 0;

    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const now = performance.now();
      const isDone = e.loaded >= e.total;
      // Throttle UI repaints to ~20fps except on completion
      if (!isDone && now - lastProgressEmit < 50) return;
      lastProgressEmit = now;

      const percent = Math.min(99, Math.round((e.loaded / e.total) * 100));
      const elapsedSec = Math.max(0.05, (now - uploadStartedAt) / 1000);
      const speedLabel = formatTransferSpeed(e.loaded / elapsedSec);
      const loadedStr = formatFileSize(e.loaded);
      const totalStr = formatFileSize(e.total);

      if (isDone) {
        onUpdate({
          ...item,
          xhr,
          phase: "processing",
          progress: 100,
          loadedBytes: e.loaded,
          totalBytes: e.total,
          width: preparedWidth,
          height: preparedHeight,
          savedPercent: preparedSavedPercent,
          speedLabel,
          statusMessage: isVideo
            ? "Video hızlı işleniyor..."
            : "Görsel sonlandırılıyor...",
        });
      } else {
        onUpdate({
          ...item,
          xhr,
          phase: "uploading",
          progress: percent,
          loadedBytes: e.loaded,
          totalBytes: e.total,
          width: preparedWidth,
          height: preparedHeight,
          savedPercent: preparedSavedPercent,
          speedLabel,
          statusMessage: `${isVideo ? "Video" : "Görsel"} yükleniyor · ${loadedStr} / ${totalStr}${
            speedLabel ? ` · ${speedLabel}` : ""
          }`,
        });
      }
    };

    xhr.onload = async () => {
      const refreshedHeader = xhr.getResponseHeader("x-refreshed-access-token");
      if (refreshedHeader) {
        useAuthStore.getState().setAccessToken(refreshedHeader);
      }

      if (xhr.status === 401 && !retried) {
        retried = true;
        const refreshed = await requestTokenRefresh();
        if (refreshed.success && !cancelled) {
          startUpload();
          return;
        }
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText);
          if (json.success && json.data) {
            onUpdate({
              ...item,
              xhr: undefined,
              phase: "completed",
              progress: 100,
              totalBytes: uploadTarget.size,
              loadedBytes: uploadTarget.size,
              savedPercent: preparedSavedPercent,
              processingMs: json.data.processingMs,
              statusMessage: "Tamamlandı",
              result: json.data,
              duration: json.data.duration || item.duration,
              width: json.data.width || preparedWidth,
              height: json.data.height || preparedHeight,
            });
            return;
          } else {
            onUpdate({
              ...item,
              xhr: undefined,
              phase: "error",
              statusMessage: "İşlem başarısız",
              error: json.error?.message || "Dosya sunucuda işlenemedi.",
            });
          }
        } catch {
          onUpdate({
            ...item,
            xhr: undefined,
            phase: "error",
            statusMessage: "Yanıt okunamadı",
            error: "Sunucudan geçersiz yanıt alındı.",
          });
        }
      } else {
        let errorMsg = "Yükleme sırasında hata oluştu.";
        if (xhr.status === 413) {
          errorMsg = "Dosya boyutu çok büyük (Sunucu sınırı aşıldı).";
        } else if (xhr.status === 503) {
          errorMsg = "Video işleme servisi (FFmpeg) şu anda kullanılamıyor.";
        } else if (xhr.status === 504) {
          errorMsg = "Video işleme süresi zaman aşımına uğradı.";
        }

        try {
          const errJson = JSON.parse(xhr.responseText);
          if (errJson.error?.message) {
            errorMsg = errJson.error.message;
          } else if (errJson.message) {
            errorMsg = errJson.message;
          }
        } catch {}

        onUpdate({
          ...item,
          xhr: undefined,
          phase: "error",
          statusMessage: "Hata",
          error: errorMsg,
        });
      }
    };

    xhr.onerror = () => {
      onUpdate({
        ...item,
        xhr: undefined,
        phase: "error",
        statusMessage: "Bağlantı hatası",
        error: "Ağ bağlantısı kesildi. Lütfen tekrar deneyin.",
      });
    };

    xhr.ontimeout = () => {
      onUpdate({
        ...item,
        xhr: undefined,
        phase: "error",
        statusMessage: "Zaman aşımı",
        error:
          "Yükleme zaman aşımına uğradı. İnternet bağlantınızı kontrol edip tekrar deneyin.",
      });
    };

    xhr.onabort = () => {
      onUpdate({
        ...item,
        xhr: undefined,
        phase: "cancelled",
        statusMessage: "İptal edildi",
        error: "Yükleme kullanıcı tarafından iptal edildi.",
      });
    };

    xhr.open("POST", "/api/v1/media/upload", true);
    xhr.timeout = isVideo ? 240_000 : 60_000;
    xhr.withCredentials = true;
    if (accessToken) {
      xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    }
    if (refreshToken) {
      xhr.setRequestHeader("x-refresh-token", refreshToken);
    }

    onUpdate({
      ...item,
      xhr,
      phase: "uploading",
      progress: 0,
      totalBytes: uploadTarget.size,
      width: preparedWidth,
      height: preparedHeight,
      savedPercent: preparedSavedPercent,
      statusMessage:
        preparedSavedPercent >= 15
          ? `Optimize edildi (%${preparedSavedPercent} küçültüldü) · Yükleniyor...`
          : "Yükleme başlatılıyor...",
    });

    xhr.send(formData);
  };

  startUpload();

  return () => {
    cancelled = true;
    try {
      activeXhr?.abort();
    } catch {}
  };
}
