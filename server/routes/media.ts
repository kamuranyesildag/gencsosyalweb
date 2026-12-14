import { Router } from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import fsp from "fs/promises";
import { execFileSync, type ChildProcess } from "child_process";
import sharp from "sharp";
import { fileTypeFromFile } from "file-type";
import { requireAuth, requireAuthContext } from "../middleware/auth.js";
import { strictLimiter } from "../middleware/rateLimiter.js";
import { getUploadDir } from "../utils/uploadConfig.js";
import {
  videoTranscodeQueue,
  videoRemuxQueue,
} from "../utils/transcodeQueue.js";
import {
  fastProbeVideo,
  runFastFfmpeg,
  extractFastThumbnailWebp,
  verifyMp4OutputHeader,
  processFastImage,
  safeUnlink,
  safeFileSize,
} from "../utils/fastMediaProcessor.js";
import { db } from "../../src/db/index.js";
import { posts, postMedia } from "../../src/db/schema.js";
import { eq } from "drizzle-orm";
import { getBlockedIds } from "../utils/blocks.js";
import { verifyPostAccess } from "../utils/visibility.js";

// Dynamic discovery of ffmpeg and ffprobe binaries (shell-free)
function getBinaryPath(name: "ffmpeg" | "ffprobe", envVar: string): string | null {
  if (process.env[envVar] && fs.existsSync(process.env[envVar]!)) {
    return process.env[envVar]!;
  }
  const knownPaths = [
    `/usr/bin/${name}`,
    `/usr/local/bin/${name}`,
    `/opt/homebrew/bin/${name}`,
    `/bin/${name}`,
  ];
  for (const p of knownPaths) {
    if (fs.existsSync(p)) return p;
  }
  try {
    const found = execFileSync("which", [name], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
    }).trim();
    if (found && fs.existsSync(found)) return found;
  } catch {}
  return null;
}

const ffmpegBinary = getBinaryPath("ffmpeg", "FFMPEG_PATH");
const ffprobeBinary = getBinaryPath("ffprobe", "FFPROBE_PATH");

if (ffmpegBinary) {
  console.log(`[media] Fast FFmpeg engine ready at: ${ffmpegBinary}`);
} else {
  console.warn(`[media] WARNING: FFmpeg binary not found on system.`);
}

if (ffprobeBinary) {
  console.log(`[media] Fast FFprobe engine ready at: ${ffprobeBinary}`);
} else {
  console.warn(`[media] WARNING: FFprobe binary not found on system.`);
}

const MIME_CONFIG: Record<string, { ext: string; isVideo: boolean }> = {
  "image/jpeg": { ext: ".jpg", isVideo: false },
  "image/png": { ext: ".png", isVideo: false },
  "image/gif": { ext: ".gif", isVideo: false },
  "image/webp": { ext: ".webp", isVideo: false },
  "video/mp4": { ext: ".mp4", isVideo: true },
  "video/quicktime": { ext: ".mov", isVideo: true },
  "video/webm": { ext: ".webm", isVideo: true },
  "video/x-matroska": { ext: ".mkv", isVideo: true },
  "video/3gpp": { ext: ".3gp", isVideo: true },
  "video/x-msvideo": { ext: ".avi", isVideo: true },
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, getUploadDir());
  },
  filename: (_req, file, cb) => {
    const conf = MIME_CONFIG[(file.mimetype || "").toLowerCase()];
    const ext = conf ? conf.ext : ".bin";
    const id = crypto.randomBytes(16).toString("hex");
    cb(null, `temp_raw_${id}${ext}`);
  },
});

const dangerousExts = new Set([
  ".exe", ".sh", ".bat", ".cmd", ".php", ".phtml", ".js", ".mjs", ".cjs",
  ".html", ".htm", ".xhtml", ".svg", ".svgz", ".xml", ".jar", ".vbs", ".scr", ".msi", ".dll",
]);

const SAFE_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const SAFE_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-matroska",
  "video/3gpp",
  "video/x-msvideo",
  "application/mp4",
]);

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max upload limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const loweredMime = (file.mimetype || "").toLowerCase();

    if (
      dangerousExts.has(ext) ||
      loweredMime.includes("svg") ||
      loweredMime.includes("html") ||
      loweredMime.includes("xml")
    ) {
      return cb(new Error("Güvenlik nedeniyle bu dosya türüne izin verilmiyor."));
    }

    if (!MIME_CONFIG[loweredMime]) {
      return cb(
        new Error(
          "Desteklenmeyen dosya formatı. Desteklenenler: JPG, PNG, GIF, WebP, MP4, MOV, WebM."
        )
      );
    }
    cb(null, true);
  },
});

function buildSafeUploadPath(uploadDir: string, filename: string): string {
  const root = path.resolve(uploadDir);
  const resolved = path.resolve(root, filename);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error("INVALID_UPLOAD_PATH");
  }
  return resolved;
}

export const mediaRouter = Router();

mediaRouter.post(
  "/upload",
  requireAuth,
  strictLimiter,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            success: false,
            error: {
              code: "FILE_TOO_LARGE",
              message: "Dosya boyutu çok büyük (Maksimum 100MB).",
            },
          });
        }
        return res.status(400).json({
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: err.message || "Dosya yüklenemedi.",
          },
        });
      }
      next();
    });
  },
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Lütfen bir dosya seçin." },
      });
    }

    const startedAt = Date.now();
    const tempFilePath = req.file.path;
    const originalFileName = req.file.filename;
    const baseId = originalFileName.replace(/^temp_raw_/, "").split(".")[0];
    const uploadDir = getUploadDir();

    let isAborted = false;
    let activeProcess: ChildProcess | null = null;
    const finalFilePath = buildSafeUploadPath(uploadDir, `${baseId}_compressed.mp4`);
    const thumbFilePath = buildSafeUploadPath(uploadDir, `${baseId}_thumb.webp`);

    res.on("close", () => {
      if (!res.writableEnded) {
        isAborted = true;
        if (activeProcess) {
          try {
            activeProcess.kill("SIGKILL");
          } catch {}
        }
        videoRemuxQueue.cancel(baseId);
        videoTranscodeQueue.cancel(baseId);
        void safeUnlink(tempFilePath);
        void safeUnlink(finalFilePath);
        void safeUnlink(thumbFilePath);
      }
    });

    try {
      // 1. Strictly verify actual binary magic bytes via file-type
      const detected = await fileTypeFromFile(tempFilePath);
      if (!detected || !detected.mime) {
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "INVALID_FILE_SIGNATURE",
            message:
              "Dosya imzası doğrulanamadı. Yalnızca geçerli görsel veya video dosyaları yüklenebilir.",
          },
        });
      }

      const mime = detected.mime.toLowerCase();
      const isVideo = SAFE_VIDEO_MIMES.has(mime);
      const isImage = SAFE_IMAGE_MIMES.has(mime);

      if (!isVideo && !isImage) {
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "INVALID_FILE_TYPE",
            message: "Geçersiz veya güvenlik politikasına aykırı dosya içeriği.",
          },
        });
      }

      const isStoryContext =
        req.query.context === "story" || req.body?.context === "story";
      const fileSize = req.file.size;

      // 2. Context-aware size caps
      if (isImage && fileSize > 15 * 1024 * 1024) {
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "IMAGE_TOO_LARGE",
            message: "Görseller maksimum 15MB olabilir.",
          },
        });
      }

      const maxVideoBytes = isStoryContext ? 60 * 1024 * 1024 : 100 * 1024 * 1024;
      if (isVideo && fileSize > maxVideoBytes) {
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "VIDEO_TOO_LARGE",
            message: isStoryContext
              ? "Hikaye videoları maksimum 60MB olabilir."
              : "Videolar maksimum 100MB olabilir.",
          },
        });
      }

      // 3. High-speed Image Pipeline (single-pass sharp + EXIF/GPS strip + low-latency WebP)
      if (isImage) {
        const imageFileName = `${baseId}.webp`;
        const imageFilePath = buildSafeUploadPath(uploadDir, imageFileName);

        try {
          const processed = await processFastImage({
            inputPath: tempFilePath,
            outputPath: imageFilePath,
            detectedMime: mime,
            fileSize,
            isStoryContext,
          });

          await safeUnlink(tempFilePath);

          return res.json({
            success: true,
            data: {
              url: `/uploads/${imageFileName}`,
              type: "image",
              width: processed.width,
              height: processed.height,
              size: processed.outputSize,
              processingMs: Date.now() - startedAt,
              metadataStripped: true,
            },
          });
        } catch (imgErr: any) {
          await safeUnlink(tempFilePath);
          await safeUnlink(imageFilePath);
          if (imgErr?.message === "BAD_DIMENSIONS") {
            return res.status(400).json({
              success: false,
              error: {
                code: "BAD_DIMENSIONS",
                message:
                  "Görsel boyutları geçersiz veya çok büyük (Maksimum 8000x8000).",
              },
            });
          }
          throw imgErr;
        }
      }

      // 4. High-speed Video Pipeline (fast probe + dual-lane remux/transcode + parallel thumbnail)
      if (!ffmpegBinary || !ffprobeBinary) {
        await safeUnlink(tempFilePath);
        return res.status(503).json({
          success: false,
          error: {
            code: "FFMPEG_NOT_FOUND",
            message: "Video işleme servisi (FFmpeg/FFprobe) sunucuda bulunamadı.",
          },
        });
      }

      let probeResult;
      try {
        probeResult = await fastProbeVideo(ffprobeBinary, tempFilePath, 8000);
      } catch (probeErr: any) {
        console.error(`[VIDEO] Fast ffprobe failed for ${baseId}:`, probeErr?.message);
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "INVALID_FILE",
            message:
              "Dosya geçerli bir video formatında değil veya bozuk (analiz edilemedi).",
          },
        });
      }

      const { videoStream, audioStream, duration } = probeResult;
      if (!videoStream) {
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "NO_VIDEO_STREAM",
            message: "Yüklenen dosyada geçerli bir video akışı bulunamadı.",
          },
        });
      }

      const maxVideoDurationSec = isStoryContext ? 60 : 600;
      if (duration > maxVideoDurationSec) {
        await safeUnlink(tempFilePath);
        return res.status(400).json({
          success: false,
          error: {
            code: "VIDEO_TOO_LONG",
            message: isStoryContext
              ? "Hikaye videoları en fazla 60 saniye olabilir."
              : "Video süresi en fazla 10 dakika (600 saniye) olabilir.",
          },
        });
      }

      const hasAudio = Boolean(audioStream);
      const origWidth = videoStream.width || 1280;
      const origHeight = videoStream.height || 720;
      const videoCodec = (videoStream.codec_name || "unknown").toLowerCase();
      const audioCodec = (audioStream?.codec_name || "none").toLowerCase();
      const audioChannels = Number(audioStream?.channels || 2);
      const pixFmt = (videoStream.pix_fmt || "").toLowerCase();
      const isWebCompatiblePixFmt =
        !pixFmt || pixFmt === "yuv420p" || pixFmt === "yuvj420p";
      const maxDimension = Math.max(origWidth, origHeight);
      const isMp4CompatibleContainer =
        mime === "video/mp4" ||
        mime === "video/quicktime" ||
        mime === "application/mp4";

      // Expanded zero-reencode stream-copy threshold for instant MP4/MOV uploads
      const remuxSizeLimit = isStoryContext ? 55 * 1024 * 1024 : 75 * 1024 * 1024;
      const canFastRemux =
        isMp4CompatibleContainer &&
        videoCodec === "h264" &&
        isWebCompatiblePixFmt &&
        maxDimension <= 1920 &&
        fileSize <= remuxSizeLimit;

      const canCopyAudio =
        hasAudio &&
        (audioCodec === "aac" || audioCodec === "mp3") &&
        audioChannels <= 2;

      if (isAborted) return;

      const buildVideoArgs = (mode: "remux" | "transcode"): string[] => {
        const audioArgs = hasAudio
          ? canCopyAudio
            ? ["-map", "0:a:0?", "-c:a", "copy"]
            : ["-map", "0:a:0?", "-c:a", "aac", "-b:a", isStoryContext ? "96k" : "128k", "-ac", "2"]
          : ["-an"];

        if (mode === "remux") {
          return [
            "-i",
            tempFilePath,
            "-map",
            "0:v:0",
            "-map_metadata",
            "-1",
            "-c:v",
            "copy",
            ...audioArgs,
            "-movflags",
            "+faststart",
            "-f",
            "mp4",
            finalFilePath,
          ];
        }

        const maxEdge = isStoryContext ? 1080 : 1280;
        const crf = isStoryContext ? "28" : "27";
        return [
          "-i",
          tempFilePath,
          "-map",
          "0:v:0",
          "-map_metadata",
          "-1",
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-tune",
          "fastdecode",
          "-crf",
          crf,
          "-maxrate",
          isStoryContext ? "3500k" : "4500k",
          "-bufsize",
          isStoryContext ? "7000k" : "9000k",
          "-pix_fmt",
          "yuv420p",
          "-g",
          "60",
          "-r",
          "30",
          "-threads",
          "0",
          "-vf",
          `scale=w='min(${maxEdge},iw)':h='min(${maxEdge},ih)':force_original_aspect_ratio=decrease:flags=fast_bilinear,scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=fast_bilinear`,
          ...audioArgs,
          "-movflags",
          "+faststart",
          "-f",
          "mp4",
          finalFilePath,
        ];
      };

      const seekSec = duration > 1 ? 1 : 0;
      let usedFastRemux = false;

      // Kick off thumbnail extraction in parallel with video remux/transcode (0ms added wait)
      const thumbPromise = extractFastThumbnailWebp(
        ffmpegBinary,
        tempFilePath,
        thumbFilePath,
        seekSec,
        5500
      );

      const cancelActive = () => {
        if (activeProcess) {
          try {
            activeProcess.kill("SIGKILL");
          } catch {}
        }
      };

      // Lane 1: Fast I/O remux queue (never stalls behind heavy transcodes)
      if (canFastRemux) {
        try {
          await videoRemuxQueue.enqueue(
            baseId,
            async () => {
              if (isAborted) throw new Error("Aborted");
              await runFastFfmpeg(
                ffmpegBinary,
                buildVideoArgs("remux"),
                25_000,
                (proc) => {
                  activeProcess = proc;
                }
              );
            },
            cancelActive
          );
          if (await verifyMp4OutputHeader(finalFilePath)) {
            usedFastRemux = true;
          }
        } catch (remuxErr: any) {
          if (isAborted) return;
          console.warn(
            `[VIDEO] Fast remux fallback to ultrafast transcode for ${baseId}:`,
            remuxErr?.message
          );
          await safeUnlink(finalFilePath);
        }
      }

      // Lane 2: CPU ultrafast transcode queue (only when stream copy isn't possible)
      if (!usedFastRemux && !isAborted) {
        await videoTranscodeQueue.enqueue(
          baseId,
          async () => {
            if (isAborted) throw new Error("Aborted");
            await runFastFfmpeg(
              ffmpegBinary,
              buildVideoArgs("transcode"),
              120_000,
              (proc) => {
                activeProcess = proc;
              }
            );
          },
          cancelActive
        );
      }

      // Wait for parallel thumbnail (typically already finished before video finished)
      const hasThumb = await thumbPromise;

      if (isAborted) return;

      // Fast <1ms MP4 container signature check
      const isValidMp4 = await verifyMp4OutputHeader(finalFilePath);
      if (!isValidMp4) {
        await safeUnlink(tempFilePath);
        await safeUnlink(finalFilePath);
        await safeUnlink(thumbFilePath);
        return res.status(500).json({
          success: false,
          error: {
            code: "TRANSCODE_EMPTY",
            message: "Video işlenemedi veya çıktı dosyası doğrulanamadı.",
          },
        });
      }

      await safeUnlink(tempFilePath);

      const compressedSize = await safeFileSize(finalFilePath);
      const processingMs = Date.now() - startedAt;
      console.log(
        `[VIDEO] Ready (${usedFastRemux ? "fast-remux" : "ultrafast-transcode"}) ${baseId}: ${(
          compressedSize /
          1024 /
          1024
        ).toFixed(2)}MB in ${processingMs}ms`
      );

      return res.json({
        success: true,
        data: {
          url: `/uploads/${baseId}_compressed.mp4`,
          thumbnailUrl: hasThumb ? `/uploads/${baseId}_thumb.webp` : undefined,
          type: "video",
          duration,
          width: origWidth,
          height: origHeight,
          size: compressedSize,
          processingMs,
          fastPath: usedFastRemux,
        },
      });
    } catch (error: any) {
      console.error(`[VIDEO] Media upload/transcode failure for ${baseId}:`, error);
      await safeUnlink(tempFilePath);
      await safeUnlink(finalFilePath);
      await safeUnlink(thumbFilePath);

      if (!res.headersSent) {
        if (error?.message === "TIMEOUT") {
          return res.status(504).json({
            success: false,
            error: {
              code: "TIMEOUT",
              message: "Video işleme süresi zaman aşımına uğradı.",
            },
          });
        }

        return res.status(500).json({
          success: false,
          error: {
            code: "COMPRESSION_FAILED",
            message:
              "Video sıkıştırma işlemi sırasında hata oluştu. Lütfen videonun geçerli olduğundan emin olup tekrar deneyin.",
          },
        });
      }
    }
  }
);

const overlayUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

const SAFE_LOCAL_VIDEO_REGEX = /^\/uploads\/([a-zA-Z0-9_-]{8,128})\.(mp4|webm|mov|m4v)$/i;

function resolveLocalVideoDiskPath(mediaUrl: string): string | null {
  const match = SAFE_LOCAL_VIDEO_REGEX.exec(mediaUrl.trim());
  if (!match) return null;
  const filename = `${match[1]}.${match[2]}`;
  const uploadRoot = path.resolve(getUploadDir());
  const resolved = path.resolve(uploadRoot, filename);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    return null;
  }
  return resolved;
}

mediaRouter.post(
  "/compose-story-video",
  requireAuth,
  strictLimiter,
  (req, res, next) => {
    overlayUpload.single("overlay")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          error: {
            code: "OVERLAY_UPLOAD_ERROR",
            message: err.message || "Hikâye katmanı yüklenemedi.",
          },
        });
      }
      next();
    });
  },
  async (req, res) => {
    const baseId = crypto.randomBytes(16).toString("hex");
    const uploadDir = getUploadDir();
    const overlayPngPath = buildSafeUploadPath(uploadDir, `temp_overlay_${baseId}.png`);
    const finalFilePath = buildSafeUploadPath(uploadDir, `${baseId}_compressed.mp4`);

    let isAborted = false;
    let activeProcess: ChildProcess | null = null;

    res.on("close", () => {
      if (!res.writableEnded) {
        isAborted = true;
        if (activeProcess) {
          try {
            activeProcess.kill("SIGKILL");
          } catch {}
        }
        videoRemuxQueue.cancel(`story_${baseId}`);
        videoTranscodeQueue.cancel(`story_${baseId}`);
        void safeUnlink(overlayPngPath);
        void safeUnlink(finalFilePath);
      }
    });

    try {
      const currentUserId = requireAuthContext(req);
      const postId = parseInt(String(req.body?.postId || ""), 10);
      if (!Number.isInteger(postId) || postId <= 0) {
        return res.status(400).json({
          success: false,
          error: { code: "INVALID_POST_ID", message: "Geçersiz gönderi kimliği." },
        });
      }

      const [foundPost] = await db
        .select({
          id: posts.id,
          userId: posts.userId,
          visibility: posts.visibility,
          moderationStatus: posts.moderationStatus,
        })
        .from(posts)
        .where(eq(posts.id, postId))
        .limit(1);

      const blockedIds = await getBlockedIds(currentUserId);
      if (
        !foundPost ||
        blockedIds.includes(foundPost.userId) ||
        (foundPost.moderationStatus !== "APPROVED" && foundPost.userId !== currentUserId)
      ) {
        return res.status(404).json({
          success: false,
          error: {
            code: "POST_NOT_FOUND",
            message: "Paylaşılmak istenen gönderi bulunamadı.",
          },
        });
      }

      if (foundPost.visibility === "PRIVATE" && foundPost.userId !== currentUserId) {
        return res.status(403).json({
          success: false,
          error: {
            code: "POST_PRIVATE",
            message: "Gizli gönderiler hikâyede paylaşılamaz.",
          },
        });
      }

      if (!(await verifyPostAccess(postId, currentUserId))) {
        return res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN", message: "Bu gönderiye erişiminiz yok." },
        });
      }

      const mediaRows: Array<{
        mediaUrl: string;
        mediaType: string;
        sortOrder: number;
      }> = await db
        .select({
          mediaUrl: postMedia.mediaUrl,
          mediaType: postMedia.mediaType,
          sortOrder: postMedia.sortOrder,
        })
        .from(postMedia)
        .where(eq(postMedia.postId, postId));

      const requestedUrl =
        typeof req.body?.mediaUrl === "string" ? req.body.mediaUrl.trim() : "";
      const videoCandidates = mediaRows.filter(
        (m) =>
          m.mediaType === "video" ||
          /\.(mp4|webm|mov|m4v)(\?|$)/i.test(m.mediaUrl || "")
      );

      if (videoCandidates.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: "NO_VIDEO_MEDIA",
            message: "Bu gönderide video medyası bulunamadı.",
          },
        });
      }

      const selectedMedia =
        (requestedUrl && videoCandidates.find((m) => m.mediaUrl === requestedUrl)) ||
        [...videoCandidates].sort((a, b) => a.sortOrder - b.sortOrder)[0];

      const sourceVideoPath = resolveLocalVideoDiskPath(selectedMedia.mediaUrl);
      if (!sourceVideoPath || !fs.existsSync(sourceVideoPath)) {
        return res.status(404).json({
          success: false,
          error: {
            code: "VIDEO_FILE_NOT_FOUND",
            message: "Gönderinin video dosyası sunucuda bulunamadı.",
          },
        });
      }

      if (!ffmpegBinary || !ffprobeBinary) {
        if (sourceVideoPath.toLowerCase().endsWith(".mp4")) {
          await fsp.copyFile(sourceVideoPath, finalFilePath);
          return res.json({
            success: true,
            data: { url: `/uploads/${baseId}_compressed.mp4`, type: "video" },
          });
        }
        return res.status(503).json({
          success: false,
          error: {
            code: "FFMPEG_NOT_FOUND",
            message: "Video işleme servisi hazır değil.",
          },
        });
      }

      const muteVideo = String(req.body?.muteVideo || "").toLowerCase() === "true";

      const STORY_CANVAS_W = 720;
      const STORY_CANVAS_H = 1280;
      const coordScale = STORY_CANVAS_W / 1080;

      let hasOverlay = false;
      let vidX = Math.floor((152 * coordScale) / 2) * 2;
      let vidY = Math.floor((500 * coordScale) / 2) * 2;
      let vidW = Math.floor((776 * coordScale) / 2) * 2;
      let vidH = Math.floor((440 * coordScale) / 2) * 2;

      if (req.file?.buffer && req.file.buffer.length > 0) {
        const rawW = Number(req.body?.videoW);
        const rawH = Number(req.body?.videoH);
        const rawX = Number(req.body?.videoX);
        const rawY = Number(req.body?.videoY);

        if (
          Number.isFinite(rawW) &&
          Number.isFinite(rawH) &&
          rawW >= 120 &&
          rawH >= 120
        ) {
          vidW = Math.max(
            80,
            Math.min(STORY_CANVAS_W, Math.floor((rawW * coordScale) / 2) * 2)
          );
          vidH = Math.max(
            80,
            Math.min(STORY_CANVAS_H, Math.floor((rawH * coordScale) / 2) * 2)
          );
          vidX = Math.max(
            0,
            Math.min(
              STORY_CANVAS_W - vidW,
              Math.floor(((Number.isFinite(rawX) ? rawX : 0) * coordScale) / 2) * 2
            )
          );
          vidY = Math.max(
            0,
            Math.min(
              STORY_CANVAS_H - vidH,
              Math.floor(((Number.isFinite(rawY) ? rawY : 0) * coordScale) / 2) * 2
            )
          );

          // Fast compressionLevel 1 PNG write for transient overlay layer
          await sharp(req.file.buffer, { limitInputPixels: 16_000_000 })
            .resize(STORY_CANVAS_W, STORY_CANVAS_H, { fit: "fill" })
            .ensureAlpha()
            .png({ compressionLevel: 1 })
            .toFile(overlayPngPath);
          hasOverlay = (await safeFileSize(overlayPngPath)) > 0;
        }
      }

      let hasAudio = false;
      let sourceDuration = 0;
      let sourceAudioCodec = "none";
      try {
        const probe = await fastProbeVideo(ffprobeBinary, sourceVideoPath, 6000);
        hasAudio = Boolean(probe.audioStream);
        sourceAudioCodec = (probe.audioStream?.codec_name || "none").toLowerCase();
        sourceDuration = probe.duration;
      } catch {}

      if (
        !hasOverlay &&
        !muteVideo &&
        sourceVideoPath.toLowerCase().endsWith(".mp4") &&
        sourceDuration > 0 &&
        sourceDuration <= 60
      ) {
        await fsp.copyFile(sourceVideoPath, finalFilePath);
        return res.json({
          success: true,
          data: { url: `/uploads/${baseId}_compressed.mp4`, type: "video" },
        });
      }

      const audioOpts =
        hasAudio && !muteVideo
          ? sourceAudioCodec === "aac"
            ? ["-map", "0:a?", "-c:a", "copy"]
            : ["-map", "0:a?", "-c:a", "aac", "-b:a", "96k", "-ac", "2"]
          : ["-an"];

      const isStreamCopyOnly = !hasOverlay && sourceVideoPath.toLowerCase().endsWith(".mp4");
      const targetQueue = isStreamCopyOnly ? videoRemuxQueue : videoTranscodeQueue;

      const ffmpegArgs = hasOverlay
        ? [
            "-i",
            sourceVideoPath,
            "-i",
            overlayPngPath,
            "-filter_complex",
            `[0:v]scale=${vidW}:${vidH}:force_original_aspect_ratio=decrease:flags=fast_bilinear,setsar=1,scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=fast_bilinear,pad=${vidW}:${vidH}:(ow-iw)/2:(oh-ih)/2:#090d16,pad=${STORY_CANVAS_W}:${STORY_CANVAS_H}:${vidX}:${vidY}:black[vidbg];[vidbg][1:v]overlay=0:0:eof_action=repeat,format=yuv420p[outv]`,
            "-map",
            "[outv]",
            ...audioOpts,
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-tune",
            "fastdecode",
            "-crf",
            "28",
            "-g",
            "60",
            "-r",
            "30",
            "-threads",
            "0",
            "-t",
            "60",
            "-movflags",
            "+faststart",
            "-map_metadata",
            "-1",
            "-f",
            "mp4",
            finalFilePath,
          ]
        : isStreamCopyOnly
        ? [
            "-i",
            sourceVideoPath,
            "-map",
            "0:v:0",
            "-c:v",
            "copy",
            ...audioOpts,
            "-t",
            "60",
            "-movflags",
            "+faststart",
            "-map_metadata",
            "-1",
            "-f",
            "mp4",
            finalFilePath,
          ]
        : [
            "-i",
            sourceVideoPath,
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-tune",
            "fastdecode",
            "-crf",
            "28",
            "-pix_fmt",
            "yuv420p",
            "-g",
            "60",
            "-r",
            "30",
            "-threads",
            "0",
            "-t",
            "60",
            "-movflags",
            "+faststart",
            "-map_metadata",
            "-1",
            ...(hasAudio && !muteVideo ? ["-c:a", "aac", "-b:a", "96k", "-ac", "2"] : ["-an"]),
            "-f",
            "mp4",
            finalFilePath,
          ];

      try {
        await targetQueue.enqueue(
          `story_${baseId}`,
          async () => {
            if (isAborted) throw new Error("Aborted");
            await runFastFfmpeg(ffmpegBinary, ffmpegArgs, 55_000, (proc) => {
              activeProcess = proc;
            });
          },
          () => {
            if (activeProcess) {
              try {
                activeProcess.kill("SIGKILL");
              } catch {}
            }
          }
        );
      } catch (composeErr) {
        if (isAborted) return;
        console.warn(
          `[compose-story-video] FFmpeg compose failed, using direct copy fallback:`,
          composeErr
        );
        if (sourceVideoPath.toLowerCase().endsWith(".mp4")) {
          await fsp.copyFile(sourceVideoPath, finalFilePath);
        } else {
          throw composeErr;
        }
      }

      if (isAborted) return;

      if (!(await verifyMp4OutputHeader(finalFilePath))) {
        return res.status(500).json({
          success: false,
          error: {
            code: "COMPOSE_FAILED",
            message: "Video hikâyeye dönüştürülemedi.",
          },
        });
      }

      return res.json({
        success: true,
        data: {
          url: `/uploads/${baseId}_compressed.mp4`,
          type: "video",
        },
      });
    } catch (error) {
      console.error("[compose-story-video] Error:", error);
      if (!res.headersSent) {
        return res.status(500).json({
          success: false,
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Video gönderisi hikâye için hazırlanırken bir hata oluştu.",
          },
        });
      }
    } finally {
      await safeUnlink(overlayPngPath);
    }
  }
);
