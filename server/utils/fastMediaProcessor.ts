import { spawn, type ChildProcess } from "child_process";
import fs from "fs";
import fsp from "fs/promises";
import sharp from "sharp";

// Configure libvips thread pool & cache for responsive multi-upload bursts
sharp.concurrency(0);
sharp.cache({ memory: 64, files: 0, items: 64 });

export interface FastProbeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  pix_fmt?: string;
  channels?: number;
  duration?: string | number;
  avg_frame_rate?: string;
}

export interface FastProbeResult {
  duration: number;
  bitRate: number;
  videoStream?: FastProbeStream;
  audioStream?: FastProbeStream;
}

export async function safeUnlink(filePath: string | null | undefined): Promise<void> {
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch {
    // Ignore ENOENT / already deleted
  }
}

export async function safeFileSize(filePath: string): Promise<number> {
  try {
    const st = await fsp.stat(filePath);
    return st.size;
  } catch {
    return 0;
  }
}

/**
 * Ultra-fast ffprobe inspection reading only required stream/format fields.
 * Spawns binary directly with shell: false to prevent command injection.
 */
export function fastProbeVideo(
  ffprobeBinary: string,
  inputPath: string,
  timeoutMs = 8000
): Promise<FastProbeResult> {
  return new Promise((resolve, reject) => {
    const args = [
      "-v",
      "error",
      "-probesize",
      "5M",
      "-analyzeduration",
      "3M",
      "-show_entries",
      "format=duration,bit_rate:stream=codec_type,codec_name,width,height,pix_fmt,channels,duration,avg_frame_rate",
      "-of",
      "json",
      inputPath,
    ];

    const proc = spawn(ffprobeBinary, args, {
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        proc.kill("SIGKILL");
      } catch {}
      reject(new Error("FFPROBE_TIMEOUT"));
    }, timeoutMs);

    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 4096) stderr += chunk.toString("utf8");
    });

    proc.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    proc.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        return reject(new Error(stderr.trim() || `ffprobe exited with code ${code}`));
      }

      try {
        const parsed = JSON.parse(stdout || "{}");
        const streams: FastProbeStream[] = Array.isArray(parsed.streams)
          ? parsed.streams
          : [];
        const videoStream = streams.find((s) => s.codec_type === "video");
        const audioStream = streams.find((s) => s.codec_type === "audio");
        const rawDur =
          parsed.format?.duration ?? videoStream?.duration ?? 0;
        const duration = Math.max(0, Math.round(Number(rawDur) || 0));
        const bitRate = Number(parsed.format?.bit_rate || 0);

        resolve({
          duration,
          bitRate,
          videoStream,
          audioStream,
        });
      } catch (parseErr) {
        reject(parseErr);
      }
    });
  });
}

/**
 * Direct child_process.spawn FFmpeg runner (shell: false) with bounded stderr,
 * hard timeout, and caller abort hook.
 */
export function runFastFfmpeg(
  ffmpegBinary: string,
  args: string[],
  timeoutMs: number,
  onProcess?: (proc: ChildProcess | null) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBinary, ["-hide_banner", "-loglevel", "error", "-y", ...args], {
      shell: false,
      stdio: ["ignore", "ignore", "pipe"],
      windowsHide: true,
    });

    onProcess?.(proc);

    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        proc.kill("SIGKILL");
      } catch {}
      onProcess?.(null);
      reject(new Error("TIMEOUT"));
    }, timeoutMs);

    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > 8192) {
        stderr = stderr.slice(-4096);
      }
    });

    proc.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      onProcess?.(null);
      reject(err);
    });

    proc.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      onProcess?.(null);

      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr.trim() || `ffmpeg exited with code ${code}`));
      }
    });
  });
}

/**
 * Extracts a single video poster frame directly in memory (ffmpeg -> image2pipe -> sharp WebP)
 * without writing an intermediate JPEG file to disk. Designed to run in parallel with transcode/remux.
 */
export async function extractFastThumbnailWebp(
  ffmpegBinary: string,
  inputPath: string,
  thumbWebpPath: string,
  seekSec: number,
  timeoutMs = 5500
): Promise<boolean> {
  return new Promise((resolve) => {
    const args = [
      "-hide_banner",
      "-loglevel",
      "error",
      "-ss",
      String(Math.max(0, seekSec)),
      "-i",
      inputPath,
      "-frames:v",
      "1",
      "-vf",
      "scale=w='min(640,iw)':h=-2:flags=fast_bilinear",
      "-f",
      "image2pipe",
      "-vcodec",
      "mjpeg",
      "-q:v",
      "5",
      "pipe:1",
    ];

    const proc = spawn(ffmpegBinary, args, {
      shell: false,
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    });

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const MAX_THUMB_BYTES = 2 * 1024 * 1024;
    let settled = false;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };

    const timer = setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch {}
      finish(false);
    }, timeoutMs);

    proc.stdout.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes <= MAX_THUMB_BYTES) {
        chunks.push(chunk);
      } else {
        try {
          proc.kill("SIGKILL");
        } catch {}
      }
    });

    proc.on("error", () => finish(false));

    proc.on("close", async (code) => {
      if (code !== 0 || chunks.length === 0) {
        return finish(false);
      }
      try {
        const jpegBuffer = Buffer.concat(chunks);
        await sharp(jpegBuffer, { limitInputPixels: 16_000_000 })
          .webp({ quality: 74, effort: 1 })
          .toFile(thumbWebpPath);
        finish(true);
      } catch {
        finish(false);
      }
    });
  });
}

/**
 * Lightweight <1ms MP4 container verification: confirms file > 256 bytes and valid ISO-BMFF ftyp box.
 */
export async function verifyMp4OutputHeader(filePath: string): Promise<boolean> {
  let handle: fsp.FileHandle | null = null;
  try {
    const stat = await fsp.stat(filePath);
    if (stat.size < 256) return false;
    handle = await fsp.open(filePath, "r");
    const buf = Buffer.alloc(64);
    const { bytesRead } = await handle.read(buf, 0, 64, 0);
    if (bytesRead < 12) return false;
    return buf.subarray(4, 8).toString("ascii") === "ftyp";
  } catch {
    return false;
  } finally {
    try {
      await handle?.close();
    } catch {}
  }
}

/**
 * High-speed, EXIF-stripping single-pass Sharp image processor.
 * Uses lower WebP effort when input is already a client pre-optimized WebP for sub-30ms turnaround.
 */
export async function processFastImage(params: {
  inputPath: string;
  outputPath: string;
  detectedMime: string;
  fileSize: number;
  isStoryContext: boolean;
}): Promise<{ width: number; height: number; outputSize: number }> {
  const { inputPath, outputPath, detectedMime, fileSize, isStoryContext } = params;

  const baseSharp = sharp(inputPath, {
    limitInputPixels: 64_000_000,
    failOn: "none",
  });

  const metadata = await baseSharp.metadata();
  if (
    !metadata.width ||
    !metadata.height ||
    metadata.width > 8000 ||
    metadata.height > 8000
  ) {
    throw new Error("BAD_DIMENSIONS");
  }

  const maxW = isStoryContext ? 1440 : 2048;
  const maxH = isStoryContext ? 2560 : 2048;

  const alreadyOptimizedWebp =
    detectedMime === "image/webp" &&
    fileSize <= 900 * 1024 &&
    metadata.width <= maxW &&
    metadata.height <= maxH;

  // Always re-encode without .withMetadata() to guarantee 100% EXIF/GPS stripping and payload safety.
  // Effort 1 for already-compressed client WebP finishes in ~15-25ms; effort 2 for raw photos is ~2.5x faster than effort 4.
  const info = await sharp(inputPath, {
    limitInputPixels: 64_000_000,
    failOn: "none",
  })
    .rotate()
    .resize({
      width: maxW,
      height: maxH,
      fit: "inside",
      withoutEnlargement: true,
      fastShrinkOnLoad: true,
    })
    .webp({
      quality: alreadyOptimizedWebp ? 85 : 83,
      effort: alreadyOptimizedWebp ? 1 : 2,
      smartSubsample: true,
    })
    .toFile(outputPath);

  return {
    width: info.width || metadata.width,
    height: info.height || metadata.height,
    outputSize: info.size || (fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0),
  };
}
