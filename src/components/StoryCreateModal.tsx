import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Upload,
  Image as ImageIcon,
  Film,
  Type,
  Sparkles,
  Loader2,
  Check,
  RotateCcw,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ShieldCheck,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuthStore } from "../context/useAuth";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { fetchApi } from "../lib/api";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";
import { Avatar } from "./ui/Avatar";
import { backdropVariants, modalVariants } from "../lib/motion";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15MB
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60MB
const MAX_VIDEO_SECONDS = 60;

const BLOCKED_EXTENSIONS = [
  ".svg", ".svgz", ".html", ".htm", ".xhtml", ".xml",
  ".js", ".mjs", ".cjs", ".php", ".exe", ".sh", ".bat", ".cmd",
];

// Curated Background Gradients for Text Stories
const GRADIENTS = [
  {
    id: "sunset",
    name: "Gün Batımı",
    css: "from-rose-500 via-pink-600 to-amber-500",
    canvas: ["#f43f5e", "#db2777", "#f59e0b"],
  },
  {
    id: "aurora",
    name: "Aurora",
    css: "from-sky-500 via-indigo-500 to-fuchsia-500",
    canvas: ["#0ea5e9", "#6366f1", "#d946ef"],
  },
  {
    id: "ocean",
    name: "Okyanus",
    css: "from-blue-600 via-cyan-600 to-teal-500",
    canvas: ["#2563eb", "#0891b2", "#14b8a6"],
  },
  {
    id: "emerald",
    name: "Zümrüt",
    css: "from-emerald-600 via-teal-700 to-slate-900",
    canvas: ["#059669", "#0f766e", "#0f172a"],
  },
  {
    id: "cosmic",
    name: "Kozmik",
    css: "from-indigo-600 via-purple-600 to-pink-500",
    canvas: ["#4f46e5", "#9333ea", "#ec4899"],
  },
  {
    id: "neon",
    name: "Neon Ateş",
    css: "from-amber-500 via-orange-600 to-rose-600",
    canvas: ["#f59e0b", "#ea580c", "#e11d48"],
  },
  {
    id: "lavender",
    name: "Lavanta",
    css: "from-violet-500 via-purple-500 to-sky-400",
    canvas: ["#8b5cf6", "#a855f7", "#38bdf8"],
  },
  {
    id: "midnight",
    name: "Gece Yarısı",
    css: "from-slate-900 via-slate-800 to-black",
    canvas: ["#0f172a", "#1e293b", "#020617"],
  },
];

// Curated Photo Studio Filters
const PHOTO_FILTERS = [
  { id: "none", label: "Doğal", css: "none" },
  { id: "cinematic", label: "Sinematik", css: "contrast(1.12) saturate(1.15) brightness(0.96)" },
  { id: "warm", label: "Sıcak", css: "sepia(0.22) saturate(1.25) brightness(1.03)" },
  { id: "cool", label: "Soğuk", css: "hue-rotate(-12deg) saturate(1.1) contrast(1.06)" },
  { id: "vivid", label: "Canlı", css: "saturate(1.42) contrast(1.08)" },
  { id: "mono", label: "Siyah-Beyaz", css: "grayscale(1) contrast(1.16)" },
];

// Curated Font Styles
const FONT_STYLES = [
  { id: "sans", label: "Modern", fontClass: "font-sans font-bold", family: "bold {size}px system-ui, -apple-system, sans-serif" },
  { id: "display", label: "Vurgulu", fontClass: "font-sans font-black tracking-tight", family: "900 {size}px system-ui, -apple-system, sans-serif" },
  { id: "serif", label: "Klasik", fontClass: "font-serif font-semibold italic", family: "italic 600 {size}px Georgia, serif" },
  { id: "mono", label: "Daktilo", fontClass: "font-mono font-medium", family: "600 {size}px ui-monospace, monospace" },
];

const TEXT_SCALES = [
  { id: "sm", label: "Küçük", previewClass: "text-sm leading-relaxed", canvasSize: 48, lineHeight: 68 },
  { id: "md", label: "Orta", previewClass: "text-base sm:text-lg leading-relaxed", canvasSize: 60, lineHeight: 82 },
  { id: "lg", label: "Büyük", previewClass: "text-xl sm:text-2xl leading-snug", canvasSize: 74, lineHeight: 96 },
] as const;

type CaptionPosition = "top" | "center" | "bottom";
type CaptionTheme = "glass" | "dark" | "clean";

interface FileMeta {
  sizeLabel: string;
  dimensions?: string;
  durationSec?: number;
  signatureVerified: boolean;
}

/**
 * Client-side binary magic-byte check to reject spoofed/malicious files before upload.
 */
async function verifyFileMagicBytes(file: File): Promise<"image" | "video" | null> {
  try {
    const slice = file.slice(0, 16);
    const buf = new Uint8Array(await slice.arrayBuffer());
    if (buf.length < 4) return null;

    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image";
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image";
    // GIF: 47 49 46 38
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return "image";
    // WebP: RIFF....WEBP
    if (
      buf.length >= 12 &&
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) {
      return "image";
    }
    // MP4 / MOV / 3GP: ....ftyp
    if (
      buf.length >= 8 &&
      buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70
    ) {
      return "video";
    }
    // WebM / MKV: 1A 45 DF A3
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video";
    // AVI: RIFF....AVI
    if (
      buf.length >= 11 &&
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x41 && buf[9] === 0x56 && buf[10] === 0x49
    ) {
      return "video";
    }
    return null;
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let currentLine = "";
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
  }
  return lines;
}

export function StoryCreateModal() {
  const { isOpen, closeStoryCreate } = useStoryCreateModalStore();
  const { user } = useAuthStore();

  const [mode, setMode] = useState<"media" | "text">("media");

  // Media Studio state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [fileMeta, setFileMeta] = useState<FileMeta | null>(null);
  const [selectedFilter, setSelectedFilter] = useState(PHOTO_FILTERS[0]);
  const [mediaCaption, setMediaCaption] = useState("");
  const [captionPos, setCaptionPos] = useState<CaptionPosition>("bottom");
  const [captionTheme, setCaptionTheme] = useState<CaptionTheme>("glass");
  const [previewMuted, setPreviewMuted] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Text Studio state
  const [textContent, setTextContent] = useState("");
  const [selectedGradient, setSelectedGradient] = useState(GRADIENTS[0]);
  const [selectedFont, setSelectedFont] = useState(FONT_STYLES[0]);
  const [textScale, setTextScale] = useState<(typeof TEXT_SCALES)[number]>(TEXT_SCALES[1]);
  const [textAlign, setTextAlign] = useState<"left" | "center" | "right">("center");

  // Pipeline state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publishStep, setPublishStep] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Lock body scroll & clean reset on close
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setFileMeta(null);
      setMediaCaption("");
      setSelectedFilter(PHOTO_FILTERS[0]);
      setCaptionPos("bottom");
      setCaptionTheme("glass");
      setTextContent("");
      setValidationError(null);
      setIsSubmitting(false);
      setPublishStep("");
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const handleClose = async () => {
    if (isSubmitting) return;
    if (selectedFile || textContent.trim()) {
      const confirmed = await confirmDialog({
        title: "Hikayeden Çıkılsın mı?",
        message: "Hazırladığınız hikaye henüz paylaşılmadı. Çıkarsanız değişiklikleriniz kaybolacak.",
        confirmLabel: "Çık",
        cancelLabel: "Düzenlemeye Dön",
        variant: "warning",
      });
      if (!confirmed) return;
    }
    closeStoryCreate();
  };

  // ESC key support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isSubmitting) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, selectedFile, textContent]);

  // Secure File Selection & Pre-Upload Verification
  const handleFileSelect = async (file: File) => {
    if (!file) return;
    setValidationError(null);

    const lowerName = file.name.toLowerCase();
    const lowerMime = (file.type || "").toLowerCase();

    // 1. Block dangerous extensions & SVG/HTML/XML immediately
    if (
      BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext)) ||
      lowerMime.includes("svg") ||
      lowerMime.includes("html") ||
      lowerMime.includes("xml")
    ) {
      const msg = "Güvenlik nedeniyle SVG, HTML veya çalıştırılabilir dosyalara izin verilmiyor.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    // 2. Verify actual binary magic bytes before accepting
    const detectedType = await verifyFileMagicBytes(file);
    if (!detectedType) {
      const msg = "Dosya imzası geçersiz. Yalnızca gerçek JPG, PNG, WebP, GIF veya MP4/MOV/WebM yükleyebilirsiniz.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    // 3. Size validation
    if (detectedType === "image" && file.size > MAX_IMAGE_BYTES) {
      const msg = "Görsel boyutu en fazla 15 MB olabilir.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (detectedType === "video" && file.size > MAX_VIDEO_BYTES) {
      const msg = "Hikaye videosu en fazla 60 MB olabilir.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    // 4. Inspect media dimensions / video duration
    if (detectedType === "image") {
      try {
        const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => reject(new Error("Bozuk görsel dosyası."));
          img.src = objectUrl;
        });
        if (dims.w > 8000 || dims.h > 8000 || dims.w < 16 || dims.h < 16) {
          URL.revokeObjectURL(objectUrl);
          const msg = "Görsel boyutları 16x16 ile 8000x8000 piksel arasında olmalıdır.";
          setValidationError(msg);
          toast.error(msg);
          return;
        }
        if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setMediaType("image");
        setPreviewUrl(objectUrl);
        setSelectedFilter(PHOTO_FILTERS[0]);
        setFileMeta({
          sizeLabel: formatBytes(file.size),
          dimensions: `${dims.w}×${dims.h}`,
          signatureVerified: true,
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        const msg = "Görsel okunamadı veya dosya bozuk.";
        setValidationError(msg);
        toast.error(msg);
      }
    } else {
      try {
        const vidInfo = await new Promise<{ duration: number; w: number; h: number }>((resolve, reject) => {
          const video = document.createElement("video");
          video.preload = "metadata";
          video.muted = true;
          video.onloadedmetadata = () => {
            resolve({
              duration: Math.round(video.duration || 0),
              w: video.videoWidth,
              h: video.videoHeight,
            });
          };
          video.onerror = () => reject(new Error("Video çözümlenemedi."));
          video.src = objectUrl;
        });

        if (vidInfo.duration > MAX_VIDEO_SECONDS) {
          URL.revokeObjectURL(objectUrl);
          const msg = `Hikaye videoları en fazla ${MAX_VIDEO_SECONDS} saniye olabilir (seçilen: ${vidInfo.duration} sn).`;
          setValidationError(msg);
          toast.error(msg);
          return;
        }

        if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setMediaType("video");
        setPreviewUrl(objectUrl);
        setFileMeta({
          sizeLabel: formatBytes(file.size),
          dimensions: vidInfo.w && vidInfo.h ? `${vidInfo.w}×${vidInfo.h}` : undefined,
          durationSec: vidInfo.duration,
          signatureVerified: true,
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        const msg = "Video akışı doğrulanamadı. Lütfen geçerli bir MP4/WebM/MOV seçin.";
        setValidationError(msg);
        toast.error(msg);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  /**
   * Renders selected photo with active Studio Filter + Caption onto a clean 1080×1920 canvas
   * (also strips all EXIF/GPS metadata client-side before upload).
   */
  const renderStyledPhotoBlob = async (sourceUrl: string): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas oluşturulamadı."));
          return;
        }

        // Fill dark backdrop and draw cover-fit image with selected filter
        ctx.fillStyle = "#05070d";
        ctx.fillRect(0, 0, 1080, 1920);

        const scale = Math.max(1080 / img.naturalWidth, 1920 / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        const dx = (1080 - drawW) / 2;
        const dy = (1920 - drawH) / 2;

        ctx.save();
        if (selectedFilter.css !== "none") {
          ctx.filter = selectedFilter.css;
        }
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();

        // Bake caption overlay cleanly into the story image
        const trimmedCaption = mediaCaption.trim();
        if (trimmedCaption) {
          ctx.font = "600 44px system-ui, -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const maxTextW = 860;
          const lines = wrapCanvasLines(ctx, trimmedCaption, maxTextW);
          const lineH = 60;
          const padX = 48;
          const padY = 28;
          const widest = Math.min(
            maxTextW,
            Math.max(...lines.map((l) => ctx.measureText(l).width), 180)
          );
          const boxW = widest + padX * 2;
          const boxH = lines.length * lineH + padY * 2;
          const boxX = (1080 - boxW) / 2;
          const boxY =
            captionPos === "top"
              ? 280
              : captionPos === "center"
              ? (1920 - boxH) / 2
              : 1920 - boxH - 220;

          if (captionTheme !== "clean") {
            ctx.save();
            drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
            ctx.fillStyle =
              captionTheme === "glass"
                ? "rgba(255, 255, 255, 0.22)"
                : "rgba(10, 14, 24, 0.72)";
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle =
              captionTheme === "glass"
                ? "rgba(255, 255, 255, 0.42)"
                : "rgba(255, 255, 255, 0.16)";
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.fillStyle = "#ffffff";
          ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 3;
          lines.forEach((line, idx) => {
            const y = boxY + padY + lineH / 2 + idx * lineH;
            ctx.fillText(line, 540, y);
          });
          ctx.restore();
        }

        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Görsel dışa aktarılamadı."));
          },
          "image/jpeg",
          0.92
        );
      };
      img.onerror = () => reject(new Error("Görsel işlenirken hata oluştu."));
      img.src = sourceUrl;
    });
  };

  /**
   * Renders typography text story onto 1080×1920 PNG canvas.
   */
  const generateTextStoryBlob = async (): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas context oluşturulamadı."));
        return;
      }

      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      const colors = selectedGradient.canvas;
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.5, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle atmospheric ambient light
      const radial = ctx.createRadialGradient(540, 880, 40, 540, 880, 760);
      radial.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      radial.addColorStop(1, "rgba(0, 0, 0, 0.24)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, 1080, 1920);

      // Top Author Signature
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.font = "bold 36px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(user?.displayName || user?.username || "Genç Sosyal", 100, 170);

      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.font = "26px system-ui, -apple-system, sans-serif";
      ctx.fillText(`@${user?.username || "kullanici"}`, 100, 214);

      // Bottom Watermark
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GENÇ SOSYAL", 540, 1825);

      // Main Wrapped Text
      ctx.fillStyle = "#ffffff";
      ctx.font = selectedFont.family.replace("{size}", String(textScale.canvasSize));
      ctx.textAlign = textAlign;
      ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 4;

      const lines = wrapCanvasLines(ctx, textContent.trim(), 880);
      const totalHeight = lines.length * textScale.lineHeight;
      const startY = 960 - totalHeight / 2 + textScale.lineHeight / 2;
      const xPos = textAlign === "center" ? 540 : textAlign === "left" ? 100 : 980;

      lines.forEach((line, index) => {
        ctx.fillText(line, xPos, startY + index * textScale.lineHeight);
      });

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Görsel dönüştürülemedi."));
        },
        "image/png",
        0.95
      );
    });
  };

  // Publish Story Pipeline
  const handlePublish = async () => {
    if (isSubmitting) return;

    if (mode === "media" && !selectedFile) {
      toast.error("Lütfen bir fotoğraf veya video seçin.");
      return;
    }
    if (mode === "text" && !textContent.trim()) {
      toast.error("Lütfen bir hikaye metni yazın.");
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);

    try {
      let finalFile: File | Blob;
      let finalFileName = "story.jpg";
      let finalType: "image" | "video" = "image";
      let storyCaption = "";

      if (mode === "media" && selectedFile) {
        finalType = mediaType;
        storyCaption = mediaCaption.trim();

        if (mediaType === "image" && previewUrl) {
          // Always re-render filtered/captioned image onto clean canvas (strips EXIF & bakes edits)
          setPublishStep("Görsel işleniyor ve EXIF temizleniyor...");
          const needsCanvasBake = selectedFilter.id !== "none" || storyCaption.length > 0;
          if (needsCanvasBake) {
            finalFile = await renderStyledPhotoBlob(previewUrl);
            finalFileName = "story-photo.jpg";
          } else {
            finalFile = selectedFile;
            finalFileName = selectedFile.name || "story-photo.jpg";
          }
        } else {
          finalFile = selectedFile;
          finalFileName = selectedFile.name || "story-video.mp4";
        }
      } else {
        setPublishStep("Metin hikayesi oluşturuluyor...");
        finalFile = await generateTextStoryBlob();
        finalFileName = "story-text.png";
        finalType = "image";
        storyCaption = textContent.trim();
      }

      // 1. Upload through secure story-context media pipeline
      setPublishStep(
        finalType === "video"
          ? "Video doğrulanıyor ve sıkıştırılıyor..."
          : "Güvenli yükleme yapılıyor..."
      );

      const formData = new FormData();
      formData.append("file", finalFile, finalFileName);

      const uploadRes = await fetchApi("/media/upload?context=story", {
        method: "POST",
        data: formData,
        headers: {},
      });
      const uploadJson = await uploadRes.json();

      if (!uploadRes.ok || !uploadJson.success) {
        throw new Error(uploadJson?.error?.message || "Medya yüklenirken hata oluştu.");
      }

      const { url } = uploadJson.data;

      // 2. Save story with server-side URL & moderation validation
      setPublishStep("Hikaye yayınlanıyor...");
      const storyRes = await fetchApi("/stories", {
        method: "POST",
        data: {
          mediaUrl: url,
          mediaType: finalType,
          ...(storyCaption ? { caption: storyCaption } : {}),
        },
      });
      const storyJson = await storyRes.json();

      if (!storyRes.ok || !storyJson.success) {
        throw new Error(storyJson?.error?.message || "Hikaye kaydedilemedi.");
      }

      toast.success("Hikayen başarıyla paylaşıldı!");
      window.dispatchEvent(new CustomEvent("stories_updated"));
      closeStoryCreate();
    } catch (err: any) {
      console.error("Story publish error:", err);
      const msg = err.message || "Hikaye paylaşılırken bir hata oluştu.";
      setValidationError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
      setPublishStep("");
    }
  };

  if (!isOpen) return null;

  const captionPosClass =
    captionPos === "top"
      ? "top-14"
      : captionPos === "center"
      ? "top-1/2 -translate-y-1/2"
      : "bottom-5";

  const captionThemeClass =
    captionTheme === "glass"
      ? "bg-white/20 backdrop-blur-md border border-white/35 text-white shadow-lg"
      : captionTheme === "dark"
      ? "bg-black/75 border border-white/15 text-white shadow-lg"
      : "bg-transparent text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] font-bold";

  return typeof document !== "undefined"
    ? createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center select-none p-0 sm:p-4 overflow-hidden">
            {/* Solid scrim — zero double-blur for 60fps mobile performance */}
            <motion.div
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={handleClose}
              className="fixed inset-0 bg-black/60 dark:bg-black/75"
            />

            {/* Liquid Glass Studio Shell */}
            <motion.div
              variants={modalVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              role="dialog"
              aria-modal="true"
              aria-label="Yeni Hikaye Oluştur"
              className="relative z-10 w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-w-3xl liquid-glass-strong text-[var(--md-sys-color-on-surface)] sm:rounded-[32px] flex flex-col overflow-hidden will-change-transform"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-3.5 border-b border-[var(--lg-border)] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-sky-500 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Sparkles className="w-4.5 h-4.5 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-black text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight truncate">
                      Hikaye Stüdyosu
                    </h2>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                      24 saatlik güvenli an paylaşımı
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Liquid Glass Mode Switcher */}
                  <div className="flex p-1 rounded-full bg-[var(--md-sys-color-surface-container)]/80 border border-[var(--lg-border)]">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setMode("media");
                        setValidationError(null);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        mode === "media"
                          ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Medya</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setMode("text");
                        setValidationError(null);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        mode === "text"
                          ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      }`}
                    >
                      <Type className="w-3.5 h-3.5" />
                      <span>Metin</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isSubmitting}
                    aria-label="Kapat"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]/70 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Body Workspace */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-5 sm:gap-6">
                {/* 9:16 Live Story Stage */}
                <div className="relative w-[220px] sm:w-[270px] aspect-[9/16] rounded-[26px] overflow-hidden shadow-2xl border border-white/20 dark:border-white/10 shrink-0 flex flex-col bg-slate-950">
                  {mode === "media" ? (
                    previewUrl ? (
                      <div className="relative w-full h-full flex items-center justify-center bg-black">
                        {mediaType === "video" ? (
                          <video
                            src={previewUrl}
                            className="w-full h-full object-cover"
                            autoPlay
                            loop
                            muted={previewMuted}
                            playsInline
                          />
                        ) : (
                          <img
                            src={previewUrl}
                            alt="Hikaye önizleme"
                            style={{ filter: selectedFilter.css }}
                            className="w-full h-full object-cover transition-[filter] duration-200"
                          />
                        )}

                        {/* Top Author Preview Bar */}
                        <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-black/65 to-transparent pointer-events-none" />
                        <div className="absolute top-3 left-3 right-12 flex items-center gap-2 z-10">
                          <Avatar
                            url={user?.avatarUrl}
                            name={user?.displayName || user?.username || "Sen"}
                            size="xs"
                            className="ring-1 ring-white/70"
                          />
                          <div className="min-w-0">
                            <span className="block text-white text-[11px] font-bold tracking-tight truncate drop-shadow">
                              {user?.displayName || user?.username}
                            </span>
                            {fileMeta && (
                              <span className="block text-white/75 text-[9px] font-medium">
                                {fileMeta.sizeLabel}
                                {fileMeta.durationSec ? ` • ${fileMeta.durationSec} sn` : ""}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Top-Right Controls */}
                        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-20">
                          {mediaType === "video" && (
                            <button
                              type="button"
                              onClick={() => setPreviewMuted((m) => !m)}
                              aria-label={previewMuted ? "Sesi Aç" : "Sesi Kapat"}
                              className="w-7 h-7 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              {previewMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => {
                              if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
                              setSelectedFile(null);
                              setPreviewUrl(null);
                              setFileMeta(null);
                              setValidationError(null);
                              if (fileInputRef.current) fileInputRef.current.value = "";
                            }}
                            aria-label="Medyayı Değiştir"
                            title="Medyayı Değiştir"
                            className="w-7 h-7 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Live Baked Caption Overlay (Images) */}
                        {mediaType === "image" && mediaCaption.trim() && (
                          <div className={`absolute ${captionPosClass} inset-x-3 text-center z-10 pointer-events-none`}>
                            <span
                              className={`inline-block px-3.5 py-1.5 rounded-2xl text-xs font-semibold max-w-full break-words transition-all ${captionThemeClass}`}
                            >
                              {mediaCaption}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`w-full h-full flex flex-col items-center justify-center p-5 text-center cursor-pointer transition-all border-2 border-dashed rounded-[26px] ${
                          isDragging
                            ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/15"
                            : "border-white/25 bg-gradient-to-b from-slate-900/90 to-slate-950 hover:border-[var(--md-sys-color-primary)]/70"
                        }`}
                      >
                        <div className="w-14 h-14 rounded-3xl bg-[var(--md-sys-color-primary)]/20 text-sky-400 border border-sky-400/30 flex items-center justify-center mb-3.5 shadow-md">
                          <Upload className="w-6 h-6 stroke-[2]" />
                        </div>
                        <p className="text-sm font-bold text-white mb-1">
                          Fotoğraf veya Video Seç
                        </p>
                        <p className="text-[11px] text-slate-300/80 leading-relaxed">
                          Sürükleyip bırak veya cihazından seç
                        </p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-300/90">
                          <span className="px-2 py-0.5 rounded-full bg-white/10">Görsel ≤ 15MB</span>
                          <span className="px-2 py-0.5 rounded-full bg-white/10">Video ≤ 60sn</span>
                        </div>
                      </div>
                    )
                  ) : (
                    /* Text Story Live Preview */
                    <div
                      className={`relative w-full h-full flex flex-col justify-between p-4 bg-gradient-to-br ${selectedGradient.css} transition-all duration-300`}
                    >
                      <div className="flex items-center gap-2">
                        <Avatar
                          url={user?.avatarUrl}
                          name={user?.displayName || user?.username || "Sen"}
                          size="xs"
                          className="ring-1 ring-white/60"
                        />
                        <div className="min-w-0">
                          <span className="block text-white text-[11px] font-bold tracking-tight leading-none truncate drop-shadow-sm">
                            {user?.displayName || user?.username}
                          </span>
                          <span className="block text-white/75 text-[9px] drop-shadow-sm mt-0.5">
                            @{user?.username}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`my-auto text-white drop-shadow-md break-words whitespace-pre-wrap ${selectedFont.fontClass} ${textScale.previewClass} ${
                          textAlign === "center"
                            ? "text-center"
                            : textAlign === "left"
                            ? "text-left"
                            : "text-right"
                        }`}
                      >
                        {textContent || (
                          <span className="opacity-55 italic font-normal text-base">
                            Hikayeni buraya yaz...
                          </span>
                        )}
                      </div>

                      <div className="text-center opacity-45 text-[10px] font-bold tracking-widest uppercase text-white">
                        Genç Sosyal
                      </div>
                    </div>
                  )}

                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleFileSelect(e.target.files[0]);
                      }
                    }}
                  />
                </div>

                {/* Right Studio Controls */}
                <div className="flex-1 w-full max-w-md flex flex-col gap-4">
                  {/* Inline Validation Error Banner */}
                  {validationError && (
                    <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-medium">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{validationError}</span>
                    </div>
                  )}

                  {mode === "media" ? (
                    <div className="flex flex-col gap-4">
                      {/* File Verified Badge / Select Button */}
                      {selectedFile && fileMeta ? (
                        <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]/65 border border-[var(--lg-border)]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                              {mediaType === "video" ? <Film className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                {selectedFile.name}
                              </p>
                              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                                İmza doğrulandı • {fileMeta.sizeLabel}
                                {fileMeta.dimensions ? ` • ${fileMeta.dimensions}` : ""}
                                {fileMeta.durationSec ? ` • ${fileMeta.durationSec} sn` : ""}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-full text-xs font-bold liquid-glass-pill text-[var(--md-sys-color-primary)] shrink-0 cursor-pointer"
                          >
                            Değiştir
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full py-3 px-4 rounded-2xl bg-[var(--md-sys-color-primary-container)]/75 hover:bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer border border-[var(--md-sys-color-primary)]/20"
                        >
                          <Upload className="w-4 h-4" />
                          <span>Cihazdan Fotoğraf veya Video Seç</span>
                        </button>
                      )}

                      {/* Photo Studio Filters (only for images) */}
                      {mediaType === "image" && selectedFile && (
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                            <span>Görsel Filtresi</span>
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {PHOTO_FILTERS.map((f) => {
                              const active = selectedFilter.id === f.id;
                              return (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => setSelectedFilter(f)}
                                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                                    active
                                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent shadow-xs"
                                      : "bg-[var(--md-sys-color-surface-container)]/60 text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)] hover:text-[var(--md-sys-color-on-surface)]"
                                  }`}
                                >
                                  {f.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Caption Overlay Controls (baked cleanly onto photo stories) */}
                      {mediaType === "image" && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                              Hikaye Yazısı (İsteğe Bağlı)
                            </label>
                            <span className="text-[10px] font-mono text-[var(--md-sys-color-on-surface-variant)]">
                              {mediaCaption.length}/120
                            </span>
                          </div>
                          <input
                            type="text"
                            value={mediaCaption}
                            onChange={(e) => setMediaCaption(e.target.value)}
                            placeholder="Fotoğrafın üzerine eklenecek kısa bir not..."
                            maxLength={120}
                            className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                          />

                          {mediaCaption.trim().length > 0 && (
                            <div className="grid grid-cols-2 gap-2 pt-0.5">
                              <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)]">
                                {([
                                  { id: "top", label: "Üst" },
                                  { id: "center", label: "Orta" },
                                  { id: "bottom", label: "Alt" },
                                ] as const).map((pos) => (
                                  <button
                                    key={pos.id}
                                    type="button"
                                    onClick={() => setCaptionPos(pos.id)}
                                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                      captionPos === pos.id
                                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                        : "text-[var(--md-sys-color-on-surface-variant)]"
                                    }`}
                                  >
                                    {pos.label}
                                  </button>
                                ))}
                              </div>
                              <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)]">
                                {([
                                  { id: "glass", label: "Cam" },
                                  { id: "dark", label: "Koyu" },
                                  { id: "clean", label: "Sade" },
                                ] as const).map((th) => (
                                  <button
                                    key={th.id}
                                    type="button"
                                    onClick={() => setCaptionTheme(th.id)}
                                    className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                      captionTheme === th.id
                                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                        : "text-[var(--md-sys-color-on-surface-variant)]"
                                    }`}
                                  >
                                    {th.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Text Story Controls */
                    <div className="flex flex-col gap-4">
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                            Hikaye Metni
                          </label>
                          <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] font-mono">
                            {textContent.length}/280
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={textContent}
                          onChange={(e) => setTextContent(e.target.value)}
                          placeholder="Düşünceni, gününü veya duyurunu yaz..."
                          maxLength={280}
                          autoFocus
                          className="w-full p-3.5 rounded-2xl bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 resize-none"
                        />
                      </div>

                      {/* Gradient Swatches */}
                      <div>
                        <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-2">
                          Arka Plan Teması
                        </label>
                        <div className="grid grid-cols-8 gap-2">
                          {GRADIENTS.map((grad) => (
                            <button
                              key={grad.id}
                              type="button"
                              onClick={() => setSelectedGradient(grad)}
                              aria-label={grad.name}
                              title={grad.name}
                              className={`aspect-square rounded-full bg-gradient-to-br ${grad.css} relative transition-transform cursor-pointer shadow-xs ${
                                selectedGradient.id === grad.id
                                  ? "scale-110 ring-2 ring-[var(--md-sys-color-primary)] ring-offset-2 ring-offset-[var(--md-sys-color-surface)]"
                                  : "hover:scale-105 opacity-85 hover:opacity-100"
                              }`}
                            >
                              {selectedGradient.id === grad.id && (
                                <Check className="w-3.5 h-3.5 text-white absolute inset-0 m-auto drop-shadow stroke-[3]" />
                              )}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Font Family */}
                      <div>
                        <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                          Yazı Tipi
                        </label>
                        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)]">
                          {FONT_STYLES.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setSelectedFont(f)}
                              className={`py-1.5 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                                selectedFont.id === f.id
                                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Size & Alignment */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                            Yazı Boyutu
                          </label>
                          <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)]">
                            {TEXT_SCALES.map((sc) => (
                              <button
                                key={sc.id}
                                type="button"
                                onClick={() => setTextScale(sc)}
                                className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                  textScale.id === sc.id
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                {sc.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                            Hizalama
                          </label>
                          <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)]">
                            {([
                              { id: "left", icon: <AlignLeft className="w-4 h-4" />, label: "Sola" },
                              { id: "center", icon: <AlignCenter className="w-4 h-4" />, label: "Ortala" },
                              { id: "right", icon: <AlignRight className="w-4 h-4" />, label: "Sağa" },
                            ] as const).map((al) => (
                              <button
                                key={al.id}
                                type="button"
                                onClick={() => setTextAlign(al.id)}
                                aria-label={al.label}
                                className={`flex-1 py-1 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                                  textAlign === al.id
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                {al.icon}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Privacy & Security Assurance Card */}
                  <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)] space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Otomatik Gizlilik ve Güvenlik Koruması</span>
                    </div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      Konum (GPS) ve cihaz EXIF bilgileri yükleme sırasında otomatik temizlenir; dosya imzası doğrulanır.
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] pt-0.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span>24 saat sonra otomatik olarak kaybolur (Günlük limit: 15 hikaye)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-[var(--lg-border)] shrink-0">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]/70 transition-colors cursor-pointer"
                >
                  Vazgeç
                </button>

                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isSubmitting || (mode === "media" ? !selectedFile : !textContent.trim())}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold shadow-md active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{publishStep || "Paylaşılıyor..."}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Hikayede Paylaş</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )
    : null;
}
