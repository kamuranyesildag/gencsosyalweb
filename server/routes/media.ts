import { Router } from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import { execSync } from "child_process";
import sharp from "sharp";
import { fileTypeFromFile } from "file-type";
import ffmpeg from "fluent-ffmpeg";
import { requireAuth, requireAuthContext } from "../middleware/auth.js";
import { strictLimiter } from "../middleware/rateLimiter.js";
import { getUploadDir } from "../utils/uploadConfig.js";
import { videoTranscodeQueue } from "../utils/transcodeQueue.js";
import { db } from "../../src/db/index.js";
import { posts, postMedia } from "../../src/db/schema.js";
import { eq } from "drizzle-orm";
import { getBlockedIds } from "../utils/blocks.js";
import { verifyPostAccess } from "../utils/visibility.js";

// Dynamic discovery of ffmpeg and ffprobe binaries
function getBinaryPath(name: string, envVar: string): string | null {
  if (process.env[envVar] && fs.existsSync(process.env[envVar]!)) {
    return process.env[envVar]!;
  }
  const knownPaths = [
    `/usr/bin/${name}`,
    `/usr/local/bin/${name}`,
    `/opt/homebrew/bin/${name}`,
    `/bin/${name}`
  ];
  for (const p of knownPaths) {
    if (fs.existsSync(p)) return p;
  }
  try {
    const found = execSync(`which ${name}`, { encoding: "utf8", stdio: ["pipe", "pipe", "ignore"] }).trim();
    if (found && fs.existsSync(found)) return found;
  } catch {}
  return null;
}

const ffmpegBinary = getBinaryPath("ffmpeg", "FFMPEG_PATH");
const ffprobeBinary = getBinaryPath("ffprobe", "FFPROBE_PATH");

if (ffmpegBinary) {
  ffmpeg.setFfmpegPath(ffmpegBinary);
  console.log(`[media] FFmpeg binary configured at: ${ffmpegBinary}`);
} else {
  console.warn(`[media] WARNING: FFmpeg binary not found on system.`);
}

if (ffprobeBinary) {
  ffmpeg.setFfprobePath(ffprobeBinary);
  console.log(`[media] FFprobe binary configured at: ${ffprobeBinary}`);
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
  destination: (req, file, cb) => {
    cb(null, getUploadDir());
  },
  filename: (req, file, cb) => {
    const conf = MIME_CONFIG[file.mimetype];
    const ext = conf ? conf.ext : path.extname(file.originalname).toLowerCase() || ".bin";
    const id = crypto.randomBytes(16).toString("hex");
    cb(null, `temp_raw_${id}${ext}`);
  }
});

const dangerousExts = [
  '.exe', '.sh', '.bat', '.cmd', '.php', '.phtml', '.js', '.mjs', '.cjs',
  '.html', '.htm', '.xhtml', '.svg', '.svgz', '.xml', '.jar', '.vbs', '.scr', '.msi', '.dll'
];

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
  fileFilter: (req, file, cb) => {
    const allowedMimes = Object.keys(MIME_CONFIG);
    const ext = path.extname(file.originalname).toLowerCase();
    const loweredMime = (file.mimetype || "").toLowerCase();

    if (dangerousExts.includes(ext) || loweredMime.includes("svg") || loweredMime.includes("html") || loweredMime.includes("xml")) {
      return cb(new Error("Güvenlik nedeniyle bu dosya türüne izin verilmiyor."));
    }

    if (!allowedMimes.includes(loweredMime)) {
      return cb(new Error("Desteklenmeyen dosya formatı. Desteklenenler: JPG, PNG, GIF, WebP, MP4, MOV, WebM."));
    }
    cb(null, true);
  }
});

export const mediaRouter = Router();

mediaRouter.post("/upload", requireAuth, strictLimiter, (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ 
          success: false, 
          error: { code: "FILE_TOO_LARGE", message: "Dosya boyutu çok büyük (Maksimum 100MB)." } 
        });
      }
      return res.status(400).json({ 
        success: false, 
        error: { code: "BAD_REQUEST", message: err.message || "Dosya yüklenemedi." } 
      });
    }
    next();
  });
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Lütfen bir dosya seçin." } });
  }

  const tempFilePath = req.file.path;
  const originalFileName = req.file.filename;
  const baseId = originalFileName.replace(/^temp_raw_/, '').split('.')[0];
  const uploadDir = getUploadDir();

  let isAborted = false;
  let activeFfmpegProcess: any = null;
  const finalFilePath = path.join(uploadDir, `${baseId}_compressed.mp4`);
  const thumbFilePath = path.join(uploadDir, `${baseId}_thumb.webp`);

  // Handle actual premature client disconnection (use res.on("close"), NOT req.on("close") which fires on Node 18+ right after multer finishes reading the body)
  res.on("close", () => {
    if (!res.writableEnded) {
      isAborted = true;
      console.log(`[video] Client disconnected before response completed for task ${baseId}`);
      if (activeFfmpegProcess) {
        try {
          activeFfmpegProcess.kill("SIGKILL");
        } catch (e) {}
      }
      videoTranscodeQueue.cancel(baseId);
      // Clean up temporary files immediately
      try {
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
        if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
        if (fs.existsSync(thumbFilePath)) fs.unlinkSync(thumbFilePath);
      } catch (e) {}
    }
  });

  try {
    // 1. Strictly verify actual binary magic bytes via file-type (never trust client-supplied MIME header)
    const detected = await fileTypeFromFile(tempFilePath);
    if (!detected || !detected.mime) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_FILE_SIGNATURE", message: "Dosya imzası doğrulanamadı. Yalnızca geçerli görsel veya video dosyaları yüklenebilir." }
      });
    }

    const mime = detected.mime.toLowerCase();
    const isVideo = SAFE_VIDEO_MIMES.has(mime);
    const isImage = SAFE_IMAGE_MIMES.has(mime);

    if (!isVideo && !isImage) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({ 
        success: false, 
        error: { code: "INVALID_FILE_TYPE", message: "Geçersiz veya güvenlik politikasına aykırı dosya içeriği." } 
      });
    }

    const isStoryContext = req.query.context === "story" || req.body?.context === "story";
    const fileSize = req.file.size;

    // 2. Size limits based on file type & context
    if (isImage && fileSize > 15 * 1024 * 1024) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({ 
        success: false, 
        error: { code: "IMAGE_TOO_LARGE", message: "Görseller maksimum 15MB olabilir." } 
      });
    }

    const maxVideoBytes = isStoryContext ? 60 * 1024 * 1024 : 100 * 1024 * 1024;
    if (isVideo && fileSize > maxVideoBytes) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({ 
        success: false, 
        error: {
          code: "VIDEO_TOO_LARGE",
          message: isStoryContext
            ? "Hikaye videoları maksimum 60MB olabilir."
            : "Videolar maksimum 100MB olabilir."
        } 
      });
    }

    // 3. Process Images (pixel-bomb limit + EXIF/GPS stripping + re-encode to safe WebP)
    if (isImage) {
      const imageFileName = `${baseId}.webp`;
      const imageFilePath = path.join(uploadDir, imageFileName);

      const metadata = await sharp(tempFilePath, { limitInputPixels: 64_000_000 }).metadata();

      if (!metadata.width || !metadata.height || metadata.width > 8000 || metadata.height > 8000) {
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
        return res.status(400).json({ 
          success: false, 
          error: { code: "BAD_DIMENSIONS", message: "Görsel boyutları geçersiz veya çok büyük (Maksimum 8000x8000)." } 
        });
      }

      // Re-encoding without .withMetadata() strips all EXIF, GPS location, and embedded ICC/comment payloads
      await sharp(tempFilePath, { limitInputPixels: 64_000_000 })
        .rotate() // auto rotate based on EXIF orientation before stripping EXIF
        .resize({ width: isStoryContext ? 1440 : 2560, height: isStoryContext ? 2560 : 2560, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84, effort: 4 })
        .toFile(imageFilePath);

      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);

      const url = `/uploads/${imageFileName}`;
      return res.json({ 
        success: true, 
        data: { 
          url, 
          type: "image",
          width: metadata.width,
          height: metadata.height,
          metadataStripped: true
        } 
      });
    }

    // 4. Process Videos
    console.log(`[VIDEO] input: ${tempFilePath}`);
    console.log(`[VIDEO] mime: ${mime}`);
    console.log(`[VIDEO] size: ${(fileSize / 1024 / 1024).toFixed(2)} MB (${fileSize} bytes)`);
    console.log(`[VIDEO] ffmpeg path: ${ffmpegBinary || "NOT FOUND"}`);
    console.log(`[VIDEO] ffprobe path: ${ffprobeBinary || "NOT FOUND"}`);

    if (!ffmpegBinary || !ffprobeBinary) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(503).json({
        success: false,
        error: {
          code: "FFMPEG_NOT_FOUND",
          message: "Video işleme servisi (FFmpeg/FFprobe) sunucuda bulunamadı."
        }
      });
    }

    // ffprobe inspection with Promise & detailed error separation
    let metadata: ffmpeg.FfprobeData;
    try {
      metadata = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
        ffmpeg.ffprobe(tempFilePath, (err, data) => {
          if (err) reject(err);
          else resolve(data);
        });
      });
    } catch (probeErr: any) {
      console.error(`[VIDEO] ffprobe failed for ${baseId}:`, probeErr?.message || probeErr);
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_FILE",
          message: "Dosya geçerli bir video formatında değil veya bozuk (ffprobe analiz edemedi)."
        }
      });
    }

    const videoStream = metadata.streams?.find(s => s.codec_type === "video");
    if (!videoStream) {
      console.error(`[VIDEO] No video stream found in ${baseId}`);
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({ 
        success: false, 
        error: { code: "NO_VIDEO_STREAM", message: "Yüklenen dosyada geçerli bir video akışı bulunamadı." } 
      });
    }

    const audioStream = metadata.streams?.find(s => s.codec_type === "audio");
    const rawDuration = metadata.format?.duration ?? videoStream.duration ?? 0;
    const duration = Math.round(Number(rawDuration) || 0);

    const maxVideoDurationSec = isStoryContext ? 60 : 600;
    if (duration > maxVideoDurationSec) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      return res.status(400).json({ 
        success: false, 
        error: {
          code: "VIDEO_TOO_LONG",
          message: isStoryContext
            ? "Hikaye videoları en fazla 60 saniye olabilir."
            : "Video süresi en fazla 10 dakika (600 saniye) olabilir."
        } 
      });
    }

    const hasAudio = Boolean(audioStream);
    const origWidth = videoStream.width || 1280;
    const origHeight = videoStream.height || 720;
    const videoCodec = (videoStream.codec_name || "unknown").toLowerCase();
    const audioCodec = (audioStream?.codec_name || "none").toLowerCase();
    const audioChannels = Number(audioStream?.channels || 2);
    const pixFmt = (videoStream.pix_fmt || "").toLowerCase();
    const isWebCompatiblePixFmt = !pixFmt || pixFmt === "yuv420p" || pixFmt === "yuvj420p";
    const maxDimension = Math.max(origWidth, origHeight);
    const isMp4CompatibleContainer =
      mime === "video/mp4" || mime === "video/quicktime" || mime === "application/mp4";
    const remuxSizeLimit = isStoryContext ? 35 * 1024 * 1024 : 45 * 1024 * 1024;
    const canFastRemux =
      isMp4CompatibleContainer &&
      videoCodec === "h264" &&
      isWebCompatiblePixFmt &&
      maxDimension <= 1920 &&
      fileSize <= remuxSizeLimit;
    const canCopyAudio = hasAudio && (audioCodec === "aac" || audioCodec === "mp3") && audioChannels <= 2;

    console.log(
      `[VIDEO] ffprobe result: codec=${videoCodec}, pixFmt=${pixFmt || "unknown"}, res=${origWidth}x${origHeight}, duration=${duration}s, audioCodec=${audioCodec}, fastRemux=${canFastRemux}`
    );

    if (isAborted) return;

    const runFfmpegPass = (mode: "remux" | "transcode") =>
      new Promise<void>((resolve, reject) => {
        if (isAborted) {
          return reject(new Error("Transcoding aborted by client."));
        }

        let ffmpegStderr = "";
        const maxEdge = isStoryContext ? 1080 : 1280;
        const passTimeoutMs = mode === "remux" ? 25_000 : 120_000;
        console.log(`[VIDEO] Starting FFmpeg (${mode}) for ${baseId}...`);

        const cmd = ffmpeg(tempFilePath);
        if (mode === "remux") {
          cmd.outputOptions([
            "-map 0:v:0",
            "-map_metadata -1",
            "-c:v copy",
            ...(hasAudio
              ? canCopyAudio
                ? ["-map 0:a:0?", "-c:a copy"]
                : ["-map 0:a:0?", "-c:a aac", "-b:a 128k", "-ac 2"]
              : ["-an"]),
            "-movflags +faststart",
          ]);
        } else {
          cmd.outputOptions([
            "-map 0:v:0",
            "-map_metadata -1",
            "-c:v libx264",
            "-preset ultrafast",
            "-tune fastdecode",
            "-crf 27",
            "-pix_fmt yuv420p",
            "-r 30",
            "-threads 0",
            `-vf scale=w='min(${maxEdge},iw)':h='min(${maxEdge},ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2`,
            "-movflags +faststart",
            ...(hasAudio
              ? canCopyAudio
                ? ["-map 0:a:0?", "-c:a copy"]
                : ["-map 0:a:0?", "-c:a aac", "-b:a 96k", "-ac 2"]
              : ["-an"]),
          ]);
        }

        const timeoutTimer = setTimeout(() => {
          console.error(`[VIDEO] FFmpeg ${mode} timeout (${passTimeoutMs / 1000}s) reached for ${baseId}`);
          try {
            cmd.kill("SIGKILL");
          } catch {}
          reject(new Error("TIMEOUT"));
        }, passTimeoutMs);

        cmd
          .toFormat("mp4")
          .on("start", (commandLine) => {
            console.log(`[VIDEO] ${mode} command: ${commandLine}`);
          })
          .on("stderr", (stderrLine: string) => {
            ffmpegStderr += stderrLine + "\n";
            if (ffmpegStderr.length > 40000) {
              ffmpegStderr = ffmpegStderr.slice(-20000);
            }
          })
          .on("end", () => {
            clearTimeout(timeoutTimer);
            activeFfmpegProcess = null;
            console.log(`[VIDEO] FFmpeg ${mode} finished for ${baseId}`);
            resolve();
          })
          .on("error", (err) => {
            clearTimeout(timeoutTimer);
            activeFfmpegProcess = null;
            console.error(`[VIDEO] FFmpeg ${mode} error for ${baseId}:`, err.message);
            console.error(`[VIDEO] stderr:\n${ffmpegStderr.slice(-1200)}`);
            reject(err);
          })
          .save(finalFilePath);

        activeFfmpegProcess = cmd;
      });

    // Fast bounded thumbnail generation (input-seeking, max 6s timeout, non-fatal)
    const generateFastThumbnail = async () => {
      const tempThumbJpg = path.join(uploadDir, `${baseId}_thumb.jpg`);
      const seekSec = duration > 1 ? 1 : 0;
      try {
        await new Promise<void>((thumbResolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            thumbResolve();
          };
          const thumbCmd = ffmpeg(finalFilePath)
            .inputOptions(["-ss", String(seekSec)])
            .outputOptions(["-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "4"]);

          const thumbTimer = setTimeout(() => {
            try {
              thumbCmd.kill("SIGKILL");
            } catch {}
            finish();
          }, 6000);

          thumbCmd
            .on("end", async () => {
              clearTimeout(thumbTimer);
              if (fs.existsSync(tempThumbJpg)) {
                try {
                  await sharp(tempThumbJpg).webp({ quality: 75 }).toFile(thumbFilePath);
                  fs.unlinkSync(tempThumbJpg);
                } catch {}
              }
              finish();
            })
            .on("error", () => {
              clearTimeout(thumbTimer);
              try {
                if (fs.existsSync(tempThumbJpg)) fs.unlinkSync(tempThumbJpg);
              } catch {}
              finish();
            })
            .save(tempThumbJpg);
        });
      } catch (thumbErr) {
        console.warn(`[VIDEO] Thumbnail generation warning for ${baseId}:`, thumbErr);
      }
    };

    let usedFastRemux = false;

    // Run remux (fast path) or transcode through concurrency queue
    await videoTranscodeQueue.enqueue(
      baseId,
      async () => {
        if (canFastRemux) {
          try {
            await runFfmpegPass("remux");
            if (fs.existsSync(finalFilePath) && fs.statSync(finalFilePath).size > 0) {
              usedFastRemux = true;
            }
          } catch (remuxErr: any) {
            if (isAborted) throw remuxErr;
            console.warn(
              `[VIDEO] Fast remux failed for ${baseId}, falling back to ultrafast transcode:`,
              remuxErr?.message || remuxErr
            );
            try {
              if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
            } catch {}
          }
        }

        if (!usedFastRemux) {
          await runFfmpegPass("transcode");
        }

        if (!isAborted && fs.existsSync(finalFilePath) && fs.statSync(finalFilePath).size > 0) {
          await generateFastThumbnail();
        }
      },
      () => {
        if (activeFfmpegProcess) {
          try {
            activeFfmpegProcess.kill("SIGKILL");
          } catch {}
        }
      }
    );

    if (isAborted) return;

    // 1. Verify output file exists and has size > 0
    if (!fs.existsSync(finalFilePath) || fs.statSync(finalFilePath).size === 0) {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
      return res.status(500).json({ 
        success: false, 
        error: { code: "TRANSCODE_EMPTY", message: "Video işlenemedi veya çıktı dosyası boş." } 
      });
    }

    // 2. Post-transcoding output validation (only needed for re-encoded outputs; fast-remux was already validated)
    if (!usedFastRemux) {
      try {
        const outProbe = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
          const probeTimer = setTimeout(() => reject(new Error("PROBE_TIMEOUT")), 6000);
          ffmpeg.ffprobe(finalFilePath, (err, data) => {
            clearTimeout(probeTimer);
            if (err) reject(err);
            else resolve(data);
          });
        });

        const outVideoStream = outProbe.streams?.find(s => s.codec_type === "video");
        if (!outVideoStream) {
          throw new Error("Output contains no valid video stream");
        }
      } catch (valErr: any) {
        console.error(`[VIDEO] Output validation failed for ${baseId}:`, valErr?.message);
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
        if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
        return res.status(500).json({
          success: false,
          error: { code: "OUTPUT_INVALID", message: "Sıkıştırılan video çıktısı doğrulanamadı." }
        });
      }
    }

    // Clean up original temp raw file
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }

    const compressedSize = fs.statSync(finalFilePath).size;
    console.log(
      `[VIDEO] Video ready (${usedFastRemux ? "fast-remux" : "ultrafast-transcode"}) for ${baseId}: ${(compressedSize / 1024 / 1024).toFixed(2)} MB`
    );

    const finalVideoUrl = `/uploads/${baseId}_compressed.mp4`;
    const finalThumbUrl = fs.existsSync(thumbFilePath) ? `/uploads/${baseId}_thumb.webp` : undefined;

    return res.json({
      success: true,
      data: {
        url: finalVideoUrl,
        thumbnailUrl: finalThumbUrl,
        type: "video",
        duration,
        width: origWidth,
        height: origHeight,
        size: compressedSize
      }
    });

  } catch (error: any) {
    console.error(`[VIDEO] Media upload/transcode failure for ${baseId}:`, error);

    // Clean up temporary files on error
    try {
      if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
      if (fs.existsSync(thumbFilePath)) fs.unlinkSync(thumbFilePath);
    } catch (e) {}

    if (!res.headersSent) {
      const errMsg = error?.message || "";
      if (errMsg === "TIMEOUT") {
        return res.status(504).json({
          success: false,
          error: {
            code: "TIMEOUT",
            message: "Video işleme süresi zaman aşımına uğradı (180 saniye)."
          }
        });
      }

      return res.status(500).json({ 
        success: false, 
        error: { 
          code: "COMPRESSION_FAILED", 
          message: "Video sıkıştırma işlemi sırasında hata oluştu. Lütfen videonun geçerli olduğundan emin olup tekrar deneyin." 
        } 
      });
    }
  }
});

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
    const overlayPngPath = path.join(uploadDir, `temp_overlay_${baseId}.png`);
    const finalFilePath = path.join(uploadDir, `${baseId}_compressed.mp4`);

    let isAborted = false;
    let activeFfmpegProcess: any = null;

    res.on("close", () => {
      if (!res.writableEnded) {
        isAborted = true;
        if (activeFfmpegProcess) {
          try {
            activeFfmpegProcess.kill("SIGKILL");
          } catch {}
        }
        videoTranscodeQueue.cancel(`story_${baseId}`);
        try {
          if (fs.existsSync(overlayPngPath)) fs.unlinkSync(overlayPngPath);
          if (fs.existsSync(finalFilePath)) fs.unlinkSync(finalFilePath);
        } catch {}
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
          error: { code: "POST_NOT_FOUND", message: "Paylaşılmak istenen gönderi bulunamadı." },
        });
      }

      if (foundPost.visibility === "PRIVATE" && foundPost.userId !== currentUserId) {
        return res.status(403).json({
          success: false,
          error: { code: "POST_PRIVATE", message: "Gizli gönderiler hikâyede paylaşılamaz." },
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

      const requestedUrl = typeof req.body?.mediaUrl === "string" ? req.body.mediaUrl.trim() : "";
      const videoCandidates = mediaRows.filter(
        (m) =>
          m.mediaType === "video" ||
          /\.(mp4|webm|mov|m4v)(\?|$)/i.test(m.mediaUrl || "")
      );

      if (videoCandidates.length === 0) {
        return res.status(400).json({
          success: false,
          error: { code: "NO_VIDEO_MEDIA", message: "Bu gönderide video medyası bulunamadı." },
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
          fs.copyFileSync(sourceVideoPath, finalFilePath);
          return res.json({
            success: true,
            data: { url: `/uploads/${baseId}_compressed.mp4`, type: "video" },
          });
        }
        return res.status(503).json({
          success: false,
          error: { code: "FFMPEG_NOT_FOUND", message: "Video işleme servisi hazır değil." },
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
          vidW = Math.max(80, Math.min(STORY_CANVAS_W, Math.floor((rawW * coordScale) / 2) * 2));
          vidH = Math.max(80, Math.min(STORY_CANVAS_H, Math.floor((rawH * coordScale) / 2) * 2));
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

          // Re-encode overlay PNG through sharp at 720x1280 (2.25x faster video compositing than 1080x1920)
          await sharp(req.file.buffer, { limitInputPixels: 16_000_000 })
            .resize(STORY_CANVAS_W, STORY_CANVAS_H, { fit: "fill" })
            .ensureAlpha()
            .png({ compressionLevel: 4 })
            .toFile(overlayPngPath);
          hasOverlay = fs.existsSync(overlayPngPath);
        }
      }

      // Inspect source video stream
      let hasAudio = false;
      let sourceDuration = 0;
      let sourceAudioCodec = "none";
      try {
        const probeData = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
          ffmpeg.ffprobe(sourceVideoPath, (err, data) => {
            if (err) reject(err);
            else resolve(data);
          });
        });
        const srcAudio = probeData.streams?.find((s) => s.codec_type === "audio");
        hasAudio = Boolean(srcAudio);
        sourceAudioCodec = (srcAudio?.codec_name || "none").toLowerCase();
        sourceDuration = Number(probeData.format?.duration || 0);
      } catch {
        // Fallback safe defaults
      }

      // Fast copy path when no overlay/mute/trim is needed and already MP4
      if (!hasOverlay && !muteVideo && sourceVideoPath.toLowerCase().endsWith(".mp4") && sourceDuration > 0 && sourceDuration <= 60) {
        fs.copyFileSync(sourceVideoPath, finalFilePath);
        return res.json({
          success: true,
          data: { url: `/uploads/${baseId}_compressed.mp4`, type: "video" },
        });
      }

      try {
        await videoTranscodeQueue.enqueue(
          `story_${baseId}`,
          () =>
            new Promise<void>((resolve, reject) => {
              if (isAborted) return reject(new Error("Aborted"));

              const cmd = ffmpeg(sourceVideoPath);
              const audioOpts =
                hasAudio && !muteVideo
                  ? sourceAudioCodec === "aac"
                    ? ["-map 0:a?", "-c:a copy"]
                    : ["-map 0:a?", "-c:a aac", "-b:a 96k", "-ac 2"]
                  : ["-an"];

              if (hasOverlay) {
                cmd.input(overlayPngPath);
                cmd.complexFilter([
                  `[0:v]scale=${vidW}:${vidH}:force_original_aspect_ratio=decrease,setsar=1,scale=trunc(iw/2)*2:trunc(ih/2)*2,pad=${vidW}:${vidH}:(ow-iw)/2:(oh-ih)/2:#090d16,pad=${STORY_CANVAS_W}:${STORY_CANVAS_H}:${vidX}:${vidY}:black[vidbg]`,
                  `[vidbg][1:v]overlay=0:0:eof_action=repeat,format=yuv420p[outv]`,
                ]);
                cmd.outputOptions([
                  "-map [outv]",
                  ...audioOpts,
                  "-c:v libx264",
                  "-preset ultrafast",
                  "-tune fastdecode",
                  "-crf 27",
                  "-r 30",
                  "-threads 0",
                  "-t 60",
                  "-movflags +faststart",
                  "-map_metadata -1",
                ]);
              } else if (sourceVideoPath.toLowerCase().endsWith(".mp4")) {
                // Fast stream-copy mute/trim without re-encoding video
                cmd.outputOptions([
                  "-map 0:v:0",
                  "-c:v copy",
                  ...audioOpts,
                  "-t 60",
                  "-movflags +faststart",
                  "-map_metadata -1",
                ]);
              } else {
                cmd.outputOptions([
                  "-c:v libx264",
                  "-preset ultrafast",
                  "-tune fastdecode",
                  "-crf 27",
                  "-pix_fmt yuv420p",
                  "-r 30",
                  "-threads 0",
                  "-t 60",
                  "-movflags +faststart",
                  "-map_metadata -1",
                  ...(hasAudio && !muteVideo ? ["-c:a aac", "-b:a 96k", "-ac 2"] : ["-an"]),
                ]);
              }

              const timer = setTimeout(() => {
                try {
                  cmd.kill("SIGKILL");
                } catch {}
                reject(new Error("TIMEOUT"));
              }, 55_000);

              cmd
                .toFormat("mp4")
                .on("end", () => {
                  clearTimeout(timer);
                  activeFfmpegProcess = null;
                  resolve();
                })
                .on("error", (err) => {
                  clearTimeout(timer);
                  activeFfmpegProcess = null;
                  reject(err);
                })
                .save(finalFilePath);

              activeFfmpegProcess = cmd;
            }),
          () => {
            if (activeFfmpegProcess) {
              try {
                activeFfmpegProcess.kill("SIGKILL");
              } catch {}
            }
          }
        );
      } catch (composeErr) {
        if (isAborted) return;
        console.warn(`[compose-story-video] FFmpeg compose failed, using direct copy fallback:`, composeErr);
        if (sourceVideoPath.toLowerCase().endsWith(".mp4")) {
          fs.copyFileSync(sourceVideoPath, finalFilePath);
        } else {
          throw composeErr;
        }
      }

      if (isAborted) return;

      if (!fs.existsSync(finalFilePath) || fs.statSync(finalFilePath).size === 0) {
        return res.status(500).json({
          success: false,
          error: { code: "COMPOSE_FAILED", message: "Video hikâyeye dönüştürülemedi." },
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
      try {
        if (fs.existsSync(overlayPngPath)) fs.unlinkSync(overlayPngPath);
      } catch {}
    }
  }
);
