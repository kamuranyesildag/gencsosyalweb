import React, { useState, useRef, useEffect, useCallback } from "react";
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
  Eye,
  ArrowLeft,
  ArrowRight,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RefreshCw,
  Users,
  Palette,
  Wand2,
  Share2,
  Heart,
  MessageCircle,
  Terminal,
  Quote,
  Layout,
  ExternalLink,
} from "lucide-react";
import { useAuthStore, sanitizeToken } from "../context/useAuth";
import {
  useStoryCreateModalStore,
  type SharedPostForStory,
} from "../context/useStoryCreateModal";
import { fetchApi } from "../lib/api";
import { toast } from "./ui/Toast";
import { confirmDialog, useConfirmStore } from "./ui/ConfirmDialog";
import { Avatar } from "./ui/Avatar";
import { backdropVariants, modalVariants } from "../lib/motion";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15MB
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60MB
const MAX_VIDEO_SECONDS = 60;

const BLOCKED_EXTENSIONS = [
  ".svg",
  ".svgz",
  ".html",
  ".htm",
  ".xhtml",
  ".xml",
  ".js",
  ".mjs",
  ".cjs",
  ".php",
  ".exe",
  ".sh",
  ".bat",
  ".cmd",
];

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

const PHOTO_FILTERS = [
  { id: "none", label: "Doğal", css: "none" },
  { id: "cinematic", label: "Sinematik", css: "contrast(1.12) saturate(1.15) brightness(0.96)" },
  { id: "warm", label: "Sıcak", css: "sepia(0.22) saturate(1.25) brightness(1.03)" },
  { id: "cool", label: "Soğuk", css: "hue-rotate(-12deg) saturate(1.1) contrast(1.06)" },
  { id: "vivid", label: "Canlı", css: "saturate(1.42) contrast(1.08)" },
  { id: "mono", label: "Siyah-Beyaz", css: "grayscale(1) contrast(1.16)" },
];

const FONT_STYLES = [
  {
    id: "sans",
    label: "Modern",
    fontClass: "font-sans font-bold",
    family: "bold {size}px system-ui, -apple-system, sans-serif",
  },
  {
    id: "display",
    label: "Vurgulu",
    fontClass: "font-sans font-black tracking-tight",
    family: "900 {size}px system-ui, -apple-system, sans-serif",
  },
  {
    id: "serif",
    label: "Klasik",
    fontClass: "font-serif font-semibold italic",
    family: "italic 600 {size}px Georgia, serif",
  },
  {
    id: "mono",
    label: "Daktilo",
    fontClass: "font-mono font-medium",
    family: "600 {size}px ui-monospace, monospace",
  },
];

const TEXT_SCALES = [
  {
    id: "sm",
    label: "Küçük",
    previewClass: "text-sm leading-relaxed",
    canvasSize: 48,
    lineHeight: 68,
  },
  {
    id: "md",
    label: "Orta",
    previewClass: "text-base sm:text-lg leading-relaxed",
    canvasSize: 60,
    lineHeight: 82,
  },
  {
    id: "lg",
    label: "Büyük",
    previewClass: "text-xl sm:text-2xl leading-snug",
    canvasSize: 74,
    lineHeight: 96,
  },
] as const;

const POST_CARD_STYLES = [
  {
    id: "glass",
    label: "Liquid Cam",
    desc: "Buzlu cam yüzey ve modern rozet",
  },
  {
    id: "developer",
    label: "Geliştirici",
    desc: "Terminal başlığı ve kod estetiği",
  },
  {
    id: "spotlight",
    label: "Vitrin",
    desc: "Yüksek kontrastlı koyu vitrin kartı",
  },
  {
    id: "quote",
    label: "Editoryal Alıntı",
    desc: "Büyük tırnak ve yazar imzası",
  },
] as const;

const POST_REACTION_BADGES = [
  "",
  "🚀 Mutlaka İnceleyin",
  "🔥 Katılıyorum",
  "💡 Sizin Fikriniz Ne?",
  "👏 Emeğe Saygı",
  "⚡ Günün Gönderisi",
];

type CaptionPosition = "top" | "center" | "bottom";
type CaptionTheme = "glass" | "dark" | "clean";
type StudioStep = "select" | "design" | "preview";
type CreationKind = "photo" | "video" | "text" | "post";
type PhotoFitMode = "contain" | "cover";
type PhotoEditTab = "visual" | "text";
type TextEditTab = "content" | "background" | "style";
type PostEditTab = "template" | "comment" | "background";
type PostCardStyleId = (typeof POST_CARD_STYLES)[number]["id"];

interface FileMeta {
  sizeLabel: string;
  dimensions?: string;
  durationSec?: number;
  signatureVerified: boolean;
}

const STUDIO_STEPS: { id: StudioStep; number: number; label: string }[] = [
  { id: "select", number: 1, label: "Tür & Medya" },
  { id: "design", number: 2, label: "Düzenle" },
  { id: "preview", number: 3, label: "Önizle & Paylaş" },
];

async function verifyFileMagicBytes(file: File): Promise<"image" | "video" | null> {
  try {
    const slice = file.slice(0, 16);
    const buf = new Uint8Array(await slice.arrayBuffer());
    if (buf.length < 4) return null;

    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image";
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image";
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return "image";
    if (
      buf.length >= 12 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    ) {
      return "image";
    }
    if (
      buf.length >= 8 &&
      buf[4] === 0x66 &&
      buf[5] === 0x74 &&
      buf[6] === 0x79 &&
      buf[7] === 0x70
    ) {
      return "video";
    }
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return "video";
    if (
      buf.length >= 11 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x41 &&
      buf[9] === 0x56 &&
      buf[10] === 0x49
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

function wrapCanvasLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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

function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function uploadStoryMediaWithProgress(
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<{ url: string }> {
  const token =
    sanitizeToken(useAuthStore.getState().accessToken) ||
    sanitizeToken(localStorage.getItem("gencsosyal_token"));
  const refreshToken =
    sanitizeToken(useAuthStore.getState().refreshToken) ||
    sanitizeToken(localStorage.getItem("gencsosyal_refresh_token"));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/v1/media/upload?context=story", true);
    xhr.withCredentials = true;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }
    if (refreshToken) {
      xhr.setRequestHeader("x-refresh-token", refreshToken);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && json.success && json.data?.url) {
          onProgress(100);
          resolve({ url: json.data.url });
        } else {
          reject(
            new Error(
              json?.error?.message || "Medya yüklenirken sunucu tarafında bir hata oluştu."
            )
          );
        }
      } catch {
        reject(new Error("Sunucu yanıtı okunamadı. Lütfen tekrar deneyin."));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Ağ bağlantısı kesildi. Lütfen internet bağlantınızı kontrol edin."));
    };

    xhr.ontimeout = () => {
      reject(new Error("Yükleme süresi zaman aşımına uğradı. Lütfen tekrar deneyin."));
    };

    xhr.send(formData);
  });
}

export function StoryCreateModal() {
  const { isOpen, sharedPost, setSharedPost, closeStoryCreate } = useStoryCreateModalStore();
  const { user } = useAuthStore();

  const [step, setStep] = useState<StudioStep>("select");
  const [kind, setKind] = useState<CreationKind>("photo");
  const [photoEditTab, setPhotoEditTab] = useState<PhotoEditTab>("visual");
  const [textEditTab, setTextEditTab] = useState<TextEditTab>("content");
  const [postEditTab, setPostEditTab] = useState<PostEditTab>("template");

  // Media Studio state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [fileMeta, setFileMeta] = useState<FileMeta | null>(null);
  const [photoFitMode, setPhotoFitMode] = useState<PhotoFitMode>("contain");
  const [selectedFilter, setSelectedFilter] = useState(PHOTO_FILTERS[0]);
  const [mediaCaption, setMediaCaption] = useState("");
  const [captionPos, setCaptionPos] = useState<CaptionPosition>("bottom");
  const [captionTheme, setCaptionTheme] = useState<CaptionTheme>("glass");
  const [captionAlign, setCaptionAlign] = useState<"left" | "center" | "right">("center");
  const [captionScale, setCaptionScale] = useState<(typeof TEXT_SCALES)[number]>(TEXT_SCALES[0]);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(true);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const anyMediaInputRef = useRef<HTMLInputElement>(null);
  const videoPreviewRef = useRef<HTMLVideoElement>(null);

  // Text Studio state
  const [textContent, setTextContent] = useState("");
  const [selectedGradient, setSelectedGradient] = useState(GRADIENTS[1]); // Aurora default
  const [selectedFont, setSelectedFont] = useState(FONT_STYLES[0]);
  const [textScale, setTextScale] = useState<(typeof TEXT_SCALES)[number]>(TEXT_SCALES[1]);
  const [textAlign, setTextAlign] = useState<"left" | "center" | "right">("center");
  const [textPos, setTextPos] = useState<CaptionPosition>("center");

  // Post-to-Story Studio state
  const [postCardStyle, setPostCardStyle] = useState<PostCardStyleId>("glass");
  const [postComment, setPostComment] = useState("");
  const [postReactionBadge, setPostReactionBadge] = useState<string>("🚀 Mutlaka İnceleyin");
  const [showPostStats, setShowPostStats] = useState(true);
  const [showPostPicker, setShowPostPicker] = useState(false);
  const [recentPosts, setRecentPosts] = useState<SharedPostForStory[]>([]);
  const [loadingRecentPosts, setLoadingRecentPosts] = useState(false);

  // Pipeline state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [publishStep, setPublishStep] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  // When opened with a sharedPost from PostCard/PostDetail, jump directly into Step 2 (Design)
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      if (sharedPost) {
        setKind("post");
        setPostEditTab("template");
        setStep("design");
      }
    } else {
      document.body.style.overflow = "";
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      setStep("select");
      setKind("photo");
      setPhotoEditTab("visual");
      setTextEditTab("content");
      setPostEditTab("template");
      setSelectedFile(null);
      setPreviewUrl(null);
      setFileMeta(null);
      setPhotoFitMode("contain");
      setMediaCaption("");
      setSelectedFilter(PHOTO_FILTERS[0]);
      setCaptionPos("bottom");
      setCaptionTheme("glass");
      setCaptionAlign("center");
      setCaptionScale(TEXT_SCALES[0]);
      setTextContent("");
      setTextPos("center");
      setPostCardStyle("glass");
      setPostComment("");
      setPostReactionBadge("🚀 Mutlaka İnceleyin");
      setShowPostStats(true);
      setShowPostPicker(false);
      setValidationError(null);
      setPublishError(null);
      setIsSubmitting(false);
      setUploadPercent(0);
      setPublishStep("");
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, sharedPost]);

  const loadRecentCommunityPosts = useCallback(async () => {
    setLoadingRecentPosts(true);
    try {
      const res = await fetchApi("/feed?page=1&limit=8");
      const json = await res.json();
      const rawList = Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.data?.posts)
        ? json.data.posts
        : [];
      const mapped: SharedPostForStory[] = rawList
        .filter((p: any) => p && p.visibility !== "PRIVATE")
        .map((p: any) => {
          const firstMedia =
            Array.isArray(p.media) && p.media.length > 0 ? p.media[0] : null;
          const rawUrl =
            typeof firstMedia === "string"
              ? firstMedia
              : firstMedia?.url || firstMedia?.mediaUrl || null;
          const isVid =
            typeof firstMedia === "object" &&
            (firstMedia?.type === "video" ||
              firstMedia?.mediaType === "video" ||
              (typeof rawUrl === "string" && /\.(mp4|webm|mov)(\?|$)/i.test(rawUrl)));
          return {
            id: p.id,
            content: p.content || "",
            createdAt: p.createdAt,
            visibility: p.visibility,
            likeCount: p.likeCount || 0,
            commentCount: p.commentCount || 0,
            mediaUrl: rawUrl,
            mediaType: rawUrl ? (isVid ? "video" : "image") : null,
            communityName: p.community?.name || null,
            projectTitle: p.project?.title || null,
            user: {
              id: p.user?.id || p.userId,
              username: p.user?.username || "kullanici",
              displayName: p.user?.displayName || p.user?.username || "Kullanıcı",
              avatarUrl: p.user?.avatarUrl || null,
              isVerified: Boolean(p.user?.isVerified),
            },
          };
        });
      setRecentPosts(mapped);
    } catch {
      toast.error("Gönderiler yüklenemedi.");
    } finally {
      setLoadingRecentPosts(false);
    }
  }, []);

  const hasUnsavedWork = Boolean(
    selectedFile || textContent.trim() || (kind === "post" && sharedPost)
  );

  const handleClose = useCallback(async () => {
    if (isSubmitting) return;
    if (hasUnsavedWork) {
      const confirmed = await confirmDialog({
        title: "Hikâyeden Çıkılsın mı?",
        message:
          "Hazırladığınız hikâye henüz paylaşılmadı. Çıkarsanız yaptığınız düzenlemeler kaybolacak.",
        confirmLabel: "Çık",
        cancelLabel: "Düzenlemeye Dön",
        variant: "warning",
      });
      if (!confirmed) return;
    }
    closeStoryCreate();
  }, [isSubmitting, hasUnsavedWork, closeStoryCreate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (useConfirmStore.getState().isOpen) return;
      if (e.key === "Escape" && isOpen && !isSubmitting) {
        if (step === "preview") {
          setStep("design");
        } else if (step === "design") {
          setStep("select");
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, step, handleClose]);

  const handleResetEdits = async () => {
    const confirmed = await confirmDialog({
      title: "Düzenlemeler Sıfırlansın mı?",
      message:
        "Bu hikâyede yaptığınız filtre, yazı, renk ve şablon ayarları varsayılan değerlere döndürülecek.",
      confirmLabel: "Sıfırla",
      cancelLabel: "Vazgeç",
      variant: "warning",
    });
    if (!confirmed) return;

    if (kind === "text") {
      setSelectedGradient(GRADIENTS[1]);
      setSelectedFont(FONT_STYLES[0]);
      setTextScale(TEXT_SCALES[1]);
      setTextAlign("center");
      setTextPos("center");
    } else if (kind === "post") {
      setPostCardStyle("glass");
      setPostComment("");
      setPostReactionBadge("🚀 Mutlaka İnceleyin");
      setSelectedGradient(GRADIENTS[1]);
      setShowPostStats(true);
    } else {
      setPhotoFitMode("contain");
      setSelectedFilter(PHOTO_FILTERS[0]);
      setMediaCaption("");
      setCaptionPos("bottom");
      setCaptionTheme("glass");
      setCaptionAlign("center");
      setCaptionScale(TEXT_SCALES[0]);
    }
    toast.info("Düzenleme ayarları sıfırlandı.");
  };

  const handleFileSelect = async (file: File, expectedKind?: "image" | "video") => {
    if (!file) return;
    setValidationError(null);
    setPublishError(null);

    const lowerName = file.name.toLowerCase();
    const lowerMime = (file.type || "").toLowerCase();

    if (
      BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext)) ||
      lowerMime.includes("svg") ||
      lowerMime.includes("html") ||
      lowerMime.includes("xml")
    ) {
      const msg =
        "Güvenlik nedeniyle SVG, HTML veya çalıştırılabilir dosya türleri hikâyelerde kullanılamaz.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    const detectedType = await verifyFileMagicBytes(file);
    if (!detectedType) {
      const msg =
        "Dosya türü desteklenmiyor veya dosya bozuk. Lütfen geçerli bir fotoğraf (JPG, PNG, WebP, GIF) veya video (MP4, MOV, WebM) seçin.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    if (expectedKind && detectedType !== expectedKind) {
      const msg =
        expectedKind === "image"
          ? "Lütfen fotoğraf formatında (JPG, PNG, WebP, GIF) bir dosya seçin."
          : "Lütfen video formatında (MP4, MOV, WebM) bir dosya seçin.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    if (detectedType === "image" && file.size > MAX_IMAGE_BYTES) {
      const msg = `Fotoğraf boyutu sınırı aşıldı (En fazla 15 MB, seçilen: ${formatBytes(file.size)}).`;
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (detectedType === "video" && file.size > MAX_VIDEO_BYTES) {
      const msg = `Video boyutu sınırı aşıldı (En fazla 60 MB, seçilen: ${formatBytes(file.size)}).`;
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    if (detectedType === "image") {
      try {
        const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => reject(new Error("Görsel okunamadı."));
          img.src = objectUrl;
        });
        if (dims.w > 8000 || dims.h > 8000 || dims.w < 16 || dims.h < 16) {
          URL.revokeObjectURL(objectUrl);
          const msg = "Görsel çözünürlüğü 16×16 ile 8000×8000 piksel arasında olmalıdır.";
          setValidationError(msg);
          toast.error(msg);
          return;
        }
        if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setMediaType("image");
        setKind("photo");
        setPhotoEditTab("visual");
        setPreviewUrl(objectUrl);
        setSelectedFilter(PHOTO_FILTERS[0]);
        setFileMeta({
          sizeLabel: formatBytes(file.size),
          dimensions: `${dims.w}×${dims.h}`,
          signatureVerified: true,
        });
        setStep("design");
      } catch {
        URL.revokeObjectURL(objectUrl);
        const msg = "Görsel yüklenemedi veya dosya bozuk. Lütfen başka bir fotoğraf seçin.";
        setValidationError(msg);
        toast.error(msg);
      }
    } else {
      try {
        const vidInfo = await new Promise<{ duration: number; w: number; h: number }>(
          (resolve, reject) => {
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
          }
        );

        if (vidInfo.duration > MAX_VIDEO_SECONDS) {
          URL.revokeObjectURL(objectUrl);
          const msg = `Hikâye videoları en fazla ${MAX_VIDEO_SECONDS} saniye olabilir (Seçilen video: ${vidInfo.duration} saniye).`;
          setValidationError(msg);
          toast.error(msg);
          return;
        }

        if (previewUrl && previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setMediaType("video");
        setKind("video");
        setPreviewUrl(objectUrl);
        setVideoPlaying(true);
        setFileMeta({
          sizeLabel: formatBytes(file.size),
          dimensions: vidInfo.w && vidInfo.h ? `${vidInfo.w}×${vidInfo.h}` : undefined,
          durationSec: vidInfo.duration,
          signatureVerified: true,
        });
        setStep("design");
      } catch {
        URL.revokeObjectURL(objectUrl);
        const msg = "Video önizlemesi oluşturulamadı. Lütfen geçerli bir MP4, MOV veya WebM seçin.";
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

  const renderStyledPhotoBlob = async (sourceUrl: string): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Görsel işleme alanı başlatılamadı."));
          return;
        }

        ctx.fillStyle = "#05070d";
        ctx.fillRect(0, 0, 1080, 1920);

        if (photoFitMode === "contain") {
          const bgScale = Math.max(1080 / img.naturalWidth, 1920 / img.naturalHeight);
          const bgW = img.naturalWidth * bgScale;
          const bgH = img.naturalHeight * bgScale;
          ctx.save();
          ctx.filter = "blur(36px) brightness(0.42)";
          ctx.drawImage(img, (1080 - bgW) / 2, (1920 - bgH) / 2, bgW, bgH);
          ctx.restore();
        }

        const scale =
          photoFitMode === "contain"
            ? Math.min(1080 / img.naturalWidth, 1920 / img.naturalHeight)
            : Math.max(1080 / img.naturalWidth, 1920 / img.naturalHeight);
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

        const trimmedCaption = mediaCaption.trim();
        if (trimmedCaption) {
          const fontPx = captionScale.canvasSize;
          const lineH = captionScale.lineHeight;
          ctx.font = `600 ${fontPx}px system-ui, -apple-system, sans-serif`;
          ctx.textBaseline = "middle";
          const maxTextW = 860;
          const lines = wrapCanvasLines(ctx, trimmedCaption, maxTextW);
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
              ? 260
              : captionPos === "center"
              ? (1920 - boxH) / 2
              : 1920 - boxH - 230;

          if (captionTheme !== "clean") {
            ctx.save();
            drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 32);
            ctx.fillStyle =
              captionTheme === "glass"
                ? "rgba(255, 255, 255, 0.24)"
                : "rgba(10, 14, 24, 0.78)";
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle =
              captionTheme === "glass"
                ? "rgba(255, 255, 255, 0.45)"
                : "rgba(255, 255, 255, 0.18)";
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = captionAlign;
          ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 3;
          const textX =
            captionAlign === "center"
              ? 540
              : captionAlign === "left"
              ? boxX + padX
              : boxX + boxW - padX;
          lines.forEach((line, idx) => {
            const y = boxY + padY + lineH / 2 + idx * lineH;
            ctx.fillText(line, textX, y);
          });
          ctx.restore();
        }

        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("Görsel dışa aktarılamadı."));
          },
          "image/jpeg",
          0.93
        );
      };
      img.onerror = () => reject(new Error("Görsel işlenirken hata oluştu."));
      img.src = sourceUrl;
    });
  };

  const generateTextStoryBlob = async (): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas oluşturulamadı."));
        return;
      }

      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      const colors = selectedGradient.canvas;
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.5, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      const radial = ctx.createRadialGradient(540, 880, 40, 540, 880, 760);
      radial.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      radial.addColorStop(1, "rgba(0, 0, 0, 0.24)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, 1080, 1920);

      ctx.fillStyle = "#ffffff";
      ctx.font = selectedFont.family.replace("{size}", String(textScale.canvasSize));
      ctx.textAlign = textAlign;
      ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 4;

      const lines = wrapCanvasLines(ctx, textContent.trim(), 880);
      const totalHeight = lines.length * textScale.lineHeight;
      const baseCenterY =
        textPos === "top"
          ? 460 + totalHeight / 2
          : textPos === "bottom"
          ? 1480 - totalHeight / 2
          : 960;
      const startY = baseCenterY - totalHeight / 2 + textScale.lineHeight / 2;
      const xPos = textAlign === "center" ? 540 : textAlign === "left" ? 100 : 980;

      lines.forEach((line, index) => {
        ctx.fillText(line, xPos, startY + index * textScale.lineHeight);
      });

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Metin hikâyesi görsele dönüştürülemedi."));
        },
        "image/png",
        0.95
      );
    });
  };

  /**
   * Renders a Genç Sosyal Shared Post Card story onto a 1080×1920 high-DPI canvas.
   */
  const generatePostStoryBlob = async (postItem: SharedPostForStory): Promise<Blob> => {
    const postImg =
      postItem.mediaUrl && postItem.mediaType === "image"
        ? await loadImageSafe(postItem.mediaUrl)
        : null;
    const avatarImg = postItem.user.avatarUrl
      ? await loadImageSafe(postItem.user.avatarUrl)
      : null;

    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas başlatılamadı."));
        return;
      }

      // 1. Gradient Background
      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      const colors = selectedGradient.canvas;
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.5, colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Ambient radial depth
      const radial = ctx.createRadialGradient(540, 960, 80, 540, 960, 880);
      radial.addColorStop(0, "rgba(255, 255, 255, 0.14)");
      radial.addColorStop(1, "rgba(0, 0, 0, 0.34)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, 1080, 1920);

      // 2. Calculate Post Content Wrapping
      ctx.font =
        postCardStyle === "quote"
          ? "italic 600 42px Georgia, serif"
          : postCardStyle === "developer"
          ? "600 36px ui-monospace, monospace"
          : "600 40px system-ui, -apple-system, sans-serif";
      const rawContent =
        (postItem.content || "").trim() ||
        (postItem.mediaType === "video" ? "🎬 Video Paylaşımı" : "📸 Medya Paylaşımı");
      const wrappedContent = wrapCanvasLines(ctx, rawContent, 780).slice(0, 6);
      const lineH = 56;
      const textBlockH = wrappedContent.length * lineH;

      const hasImageBlock = Boolean(postImg);
      const imgBlockH = hasImageBlock ? 420 : 0;
      const devHeaderH = postCardStyle === "developer" ? 64 : 0;
      const cardW = 900;
      const cardH = 220 + devHeaderH + textBlockH + (hasImageBlock ? imgBlockH + 28 : 0);

      // Reaction Badge + User Commentary above card
      const trimmedComment = postComment.trim();
      const hasBadge = Boolean(postReactionBadge);
      const topExtraH = (hasBadge ? 76 : 0) + (trimmedComment ? 110 : 0);

      const cardX = (1080 - cardW) / 2;
      const cardY = Math.max(250, Math.round((1920 - cardH + topExtraH) / 2));

      // 3. Draw Reaction Sticker Badge & User Comment Above Card
      let cursorAboveY = cardY - 28;
      if (trimmedComment) {
        ctx.font = "700 38px system-ui, -apple-system, sans-serif";
        const commentLines = wrapCanvasLines(ctx, trimmedComment, 820).slice(0, 2);
        const cBoxH = commentLines.length * 50 + 36;
        const cBoxW = Math.min(
          880,
          Math.max(...commentLines.map((l) => ctx.measureText(l).width), 240) + 72
        );
        const cBoxX = (1080 - cBoxW) / 2;
        const cBoxY = cursorAboveY - cBoxH;

        ctx.save();
        drawRoundedRect(ctx, cBoxX, cBoxY, cBoxW, cBoxH, 28);
        ctx.fillStyle = "rgba(10, 14, 26, 0.82)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        commentLines.forEach((line, i) => {
          ctx.fillText(line, 540, cBoxY + 18 + 25 + i * 50);
        });
        ctx.restore();
        cursorAboveY = cBoxY - 18;
      }

      if (hasBadge) {
        ctx.save();
        ctx.font = "800 32px system-ui, -apple-system, sans-serif";
        const bW = ctx.measureText(postReactionBadge).width + 64;
        const bH = 60;
        const bX = (1080 - bW) / 2;
        const bY = cursorAboveY - bH;
        drawRoundedRect(ctx, bX, bY, bW, bH, 30);
        ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(postReactionBadge, 540, bY + bH / 2);
        ctx.restore();
      }

      // 4. Draw Post Card Shell
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 18;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
      if (postCardStyle === "developer") {
        ctx.fillStyle = "rgba(9, 13, 24, 0.95)";
      } else if (postCardStyle === "spotlight") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
      } else if (postCardStyle === "quote") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
      }
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle =
        postCardStyle === "developer"
          ? "rgba(56, 189, 248, 0.45)"
          : "rgba(255, 255, 255, 0.35)";
      ctx.stroke();
      ctx.restore();

      let innerY = cardY + 36;

      // Developer terminal header bar
      if (postCardStyle === "developer") {
        ctx.save();
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath();
        ctx.arc(cardX + 48, innerY + 12, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(cardX + 80, innerY + 12, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#10b981";
        ctx.beginPath();
        ctx.arc(cardX + 112, innerY + 12, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "600 24px ui-monospace, monospace";
        ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
        ctx.textAlign = "right";
        ctx.fillText(`gencsosyal://post/${postItem.id}`, cardX + cardW - 44, innerY + 20);
        ctx.restore();
        innerY += 64;
      }

      // 5. Author Avatar + Name + @username
      const avX = cardX + 44;
      const avY = innerY;
      const avSize = 76;

      ctx.save();
      ctx.beginPath();
      ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
      } else {
        ctx.fillStyle = "#2563eb";
        ctx.fillRect(avX, avY, avSize, avSize);
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 34px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          (postItem.user.displayName || postItem.user.username || "G")
            .charAt(0)
            .toUpperCase(),
          avX + avSize / 2,
          avY + avSize / 2
        );
      }
      ctx.restore();

      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.font = "800 34px system-ui, -apple-system, sans-serif";
      const authorLabel = (postItem.user.displayName || postItem.user.username).slice(0, 26);
      ctx.fillText(authorLabel, avX + avSize + 22, avY + 34);

      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      const subLabel = `@${postItem.user.username}${
        postItem.communityName
          ? ` · ${postItem.communityName}`
          : postItem.projectTitle
          ? ` · ${postItem.projectTitle}`
          : ""
      }`;
      ctx.fillText(subLabel.slice(0, 40), avX + avSize + 22, avY + 68);
      ctx.restore();

      innerY += avSize + 34;

      // 6. Post Text Content
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.font =
        postCardStyle === "quote"
          ? "italic 600 42px Georgia, serif"
          : postCardStyle === "developer"
          ? "600 36px ui-monospace, monospace"
          : "600 40px system-ui, -apple-system, sans-serif";
      wrappedContent.forEach((line, idx) => {
        ctx.fillText(line, cardX + 48, innerY + 36 + idx * lineH);
      });
      ctx.restore();

      innerY += textBlockH + 28;

      // 7. Post Image Preview (if available)
      if (postImg) {
        const mediaX = cardX + 44;
        const mediaW = cardW - 88;
        const mediaH = imgBlockH;
        ctx.save();
        drawRoundedRect(ctx, mediaX, innerY, mediaW, mediaH, 28);
        ctx.clip();
        const scale = Math.max(mediaW / postImg.naturalWidth, mediaH / postImg.naturalHeight);
        const dw = postImg.naturalWidth * scale;
        const dh = postImg.naturalHeight * scale;
        ctx.drawImage(
          postImg,
          mediaX + (mediaW - dw) / 2,
          innerY + (mediaH - dh) / 2,
          dw,
          dh
        );
        ctx.restore();
        innerY += mediaH + 24;
      }

      // 8. Footer Bar inside Card (Engagement Stats + Brand Callout)
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
      ctx.font = "700 26px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      if (showPostStats) {
        ctx.fillText(
          `♥ ${postItem.likeCount || 0} beğeni   ·   💬 ${postItem.commentCount || 0} yorum`,
          cardX + 48,
          cardY + cardH - 36
        );
      } else {
        ctx.fillText("Genç Sosyal Gönderisi", cardX + 48, cardY + cardH - 36);
      }

      ctx.fillStyle = "#38bdf8";
      ctx.textAlign = "right";
      ctx.fillText("Gönderiyi İncele →", cardX + cardW - 48, cardY + cardH - 36);
      ctx.restore();

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Gönderi hikâyesi oluşturulamadı."));
        },
        "image/jpeg",
        0.93
      );
    });
  };

  const handlePublish = async () => {
    if (isSubmitting) return;

    if (kind === "photo" || kind === "video") {
      if (!selectedFile) {
        toast.error("Lütfen paylaşmak için bir fotoğraf veya video seçin.");
        return;
      }
    } else if (kind === "text") {
      if (!textContent.trim()) {
        toast.error("Lütfen hikâyeniz için bir metin yazın.");
        return;
      }
    } else if (kind === "post") {
      if (!sharedPost) {
        toast.error("Lütfen hikâyede paylaşmak için bir gönderi seçin.");
        return;
      }
    }

    setIsSubmitting(true);
    setUploadPercent(0);
    setValidationError(null);
    setPublishError(null);

    try {
      let finalFile: File | Blob;
      let finalFileName = "story.jpg";
      let finalType: "image" | "video" = "image";
      let storyCaption = "";
      let sharedPostIdToSave: number | undefined;

      if ((kind === "photo" || kind === "video") && selectedFile) {
        finalType = mediaType;
        storyCaption = mediaCaption.trim();

        if (mediaType === "image" && previewUrl) {
          setPublishStep("Görsel hazırlanıyor ve EXIF bilgileri temizleniyor...");
          const needsCanvasBake =
            photoFitMode === "contain" ||
            selectedFilter.id !== "none" ||
            storyCaption.length > 0;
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
      } else if (kind === "post" && sharedPost) {
        setPublishStep("Gönderi kartı hikâyesi hazırlanıyor...");
        finalFile = await generatePostStoryBlob(sharedPost);
        finalFileName = `story-post-${sharedPost.id}.jpg`;
        finalType = "image";
        storyCaption = postComment.trim() || `@${sharedPost.user.username} gönderisi`;
        sharedPostIdToSave = sharedPost.id;
      } else {
        setPublishStep("Metin hikâyesi oluşturuluyor...");
        finalFile = await generateTextStoryBlob();
        finalFileName = "story-text.png";
        finalType = "image";
        storyCaption = textContent.trim();
      }

      setPublishStep(
        finalType === "video"
          ? "Video yükleniyor ve işleniyor..."
          : "Hikâye medyası güvenli biçimde yükleniyor..."
      );

      const formData = new FormData();
      formData.append("file", finalFile, finalFileName);

      const { url } = await uploadStoryMediaWithProgress(formData, (pct) => {
        setUploadPercent(pct);
      });

      setPublishStep("Hikâyen yayınlanıyor...");
      const storyRes = await fetchApi("/stories", {
        method: "POST",
        data: {
          mediaUrl: url,
          mediaType: finalType,
          ...(storyCaption ? { caption: storyCaption } : {}),
          ...(sharedPostIdToSave ? { sharedPostId: sharedPostIdToSave } : {}),
        },
      });
      const storyJson = await storyRes.json();

      if (!storyRes.ok || !storyJson.success) {
        throw new Error(storyJson?.error?.message || "Hikâye kaydedilemedi.");
      }

      toast.success("Hikâyen başarıyla paylaşıldı!");
      window.dispatchEvent(new CustomEvent("stories_updated"));
      closeStoryCreate();
    } catch (err: any) {
      console.error("Story publish error:", err);
      const msg = err?.message || "Hikâye paylaşılırken bir hata oluştu.";
      setPublishError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
      setPublishStep("");
    }
  };

  const toggleVideoPlay = () => {
    const vid = videoPreviewRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  if (!isOpen) return null;

  const captionPosClass =
    captionPos === "top"
      ? "top-14"
      : captionPos === "center"
      ? "top-1/2 -translate-y-1/2"
      : "bottom-6";

  const textPosClass =
    textPos === "top"
      ? "mb-auto mt-14"
      : textPos === "bottom"
      ? "mt-auto mb-10"
      : "my-auto";

  const captionThemeClass =
    captionTheme === "glass"
      ? "bg-white/25 backdrop-blur-md border border-white/40 text-white shadow-lg"
      : captionTheme === "dark"
      ? "bg-black/80 border border-white/15 text-white shadow-lg"
      : "bg-transparent text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] font-bold";

  const canProceedToPreview =
    kind === "text"
      ? textContent.trim().length > 0
      : kind === "post"
      ? Boolean(sharedPost)
      : Boolean(selectedFile && previewUrl);

  const currentStepIndex = STUDIO_STEPS.findIndex((s) => s.id === step);

  return typeof document !== "undefined"
    ? createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center select-none p-0 sm:p-4 overflow-hidden">
            <motion.div
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={handleClose}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            />

            <motion.div
              variants={modalVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              role="dialog"
              aria-modal="true"
              aria-label="Hikâye Stüdyosu"
              className="relative z-10 w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] sm:max-w-4xl liquid-glass-strong text-[var(--md-sys-color-on-surface)] sm:rounded-[32px] flex flex-col overflow-hidden will-change-transform"
            >
              {/* Hidden File Inputs */}
              <input
                type="file"
                ref={photoInputRef}
                className="hidden"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    handleFileSelect(e.target.files[0], "image");
                  }
                  e.target.value = "";
                }}
              />
              <input
                type="file"
                ref={videoInputRef}
                className="hidden"
                accept="video/mp4,video/quicktime,video/webm"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    handleFileSelect(e.target.files[0], "video");
                  }
                  e.target.value = "";
                }}
              />
              <input
                type="file"
                ref={anyMediaInputRef}
                className="hidden"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    handleFileSelect(e.target.files[0]);
                  }
                  e.target.value = "";
                }}
              />

              {/* =================================================================
                  1. SEQUENTIAL TOP HEADER WITH STEP PROGRESS STEPPER
                  ================================================================= */}
              <div className="px-4 sm:px-6 pt-3 pb-2.5 border-b border-[var(--lg-border)] shrink-0 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {step !== "select" ? (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setStep(step === "preview" ? "design" : "select")}
                        aria-label="Önceki adıma dön"
                        className="w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0 active:scale-95"
                      >
                        <ArrowLeft className="w-4.5 h-4.5" />
                      </button>
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                        <Sparkles className="w-4.5 h-4.5 stroke-[2]" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight truncate">
                        {step === "select"
                          ? "Hikâye Oluştur"
                          : step === "design"
                          ? kind === "photo"
                            ? "Fotoğrafı Düzenle"
                            : kind === "video"
                            ? "Videoyu Düzenle"
                            : kind === "post"
                            ? "Gönderiyi Hikâyeye Uyarla"
                            : "Metin Hikâyesi Tasarla"
                          : "Önizle ve Paylaş"}
                      </h2>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        Adım {currentStepIndex + 1}/3 ·{" "}
                        {step === "select"
                          ? "Paylaşım türünü seç"
                          : step === "design"
                          ? kind === "post"
                            ? "Kart stilini, yorumunu ve arka planı özelleştir"
                            : "Görünümü özelleştir"
                          : "Paylaşmadan önce son kontrol"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {step === "design" && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={handleResetEdits}
                        title="Düzenlemeleri Sıfırla"
                        className="h-9 px-3 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Sıfırla</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={isSubmitting}
                      aria-label="Kapat"
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Sequential 3-Step Indicator Bar */}
                <div
                  aria-label="Hikâye oluşturma adımları"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {STUDIO_STEPS.map((s, idx) => {
                    const isCompleted = idx < currentStepIndex;
                    const isCurrent = idx === currentStepIndex;
                    const isClickable =
                      !isSubmitting &&
                      ((idx === 0 && step !== "select") ||
                        (idx === 1 && (step === "preview" || canProceedToPreview)) ||
                        (idx === 2 && canProceedToPreview));

                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={!isClickable}
                        onClick={() => {
                          if (isClickable) setStep(s.id);
                        }}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-left transition-all border ${
                          isCurrent
                            ? "bg-[var(--md-sys-color-primary-container)]/50 border-[var(--md-sys-color-primary)]/45 text-[var(--md-sys-color-on-surface)]"
                            : isCompleted
                            ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                            : "bg-[var(--md-sys-color-surface-container-low)] border-transparent text-[var(--md-sys-color-on-surface-variant)] opacity-60"
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                              : isCompleted
                              ? "bg-emerald-500 text-white"
                              : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
                          }`}
                        >
                          {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : s.number}
                        </span>
                        <span className="text-[11.5px] font-semibold truncate">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* =================================================================
                  2. MAIN SEQUENTIAL WORKSPACE
                  ================================================================= */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
                {/* Validation or Publish Error Banner */}
                {(validationError || publishError) && (
                  <div className="mb-3.5 p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="text-xs font-medium leading-relaxed">
                        {publishError || validationError}
                      </div>
                    </div>
                    {publishError && !isSubmitting && (
                      <button
                        type="button"
                        onClick={handlePublish}
                        className="h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Tekrar Dene</span>
                      </button>
                    )}
                  </div>
                )}

                {step === "select" ? (
                  /* =============================================================
                     STEP 1: SOCIAL MEDIA CREATION MODE SELECTOR (4 OPTIONS)
                     ============================================================= */
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className="max-w-2xl mx-auto space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* 1. Photo Story */}
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="group relative overflow-hidden rounded-[22px] p-4 bg-gradient-to-br from-blue-500/12 via-sky-500/5 to-transparent hover:from-blue-500/20 border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/50 text-left flex items-center gap-3.5 transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-blue-500/15 text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <ImageIcon className="w-5.5 h-5.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              Fotoğraf Hikâyesi
                            </h3>
                            <ArrowRight className="w-4 h-4 text-[var(--md-sys-color-primary)] opacity-70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                            Oran koruyucu fotoğraf, filtre ve yazı katmanı
                          </p>
                        </div>
                      </button>

                      {/* 2. Video Story */}
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="group relative overflow-hidden rounded-[22px] p-4 bg-gradient-to-br from-indigo-500/12 via-purple-500/5 to-transparent hover:from-indigo-500/20 border border-[var(--lg-border)] hover:border-indigo-500/50 text-left flex items-center gap-3.5 transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Film className="w-5.5 h-5.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              Video Hikâyesi
                            </h3>
                            <ArrowRight className="w-4 h-4 text-indigo-500 opacity-70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                            Ses ve oynatma önizlemeli video (Maks. 60 sn)
                          </p>
                        </div>
                      </button>

                      {/* 3. Text Story */}
                      <button
                        type="button"
                        onClick={() => {
                          setKind("text");
                          setTextEditTab("content");
                          setValidationError(null);
                          setStep("design");
                        }}
                        className="group relative overflow-hidden rounded-[22px] p-4 bg-gradient-to-br from-emerald-500/12 via-teal-500/5 to-transparent hover:from-emerald-500/20 border border-[var(--lg-border)] hover:border-emerald-500/50 text-left flex items-center gap-3.5 transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Type className="w-5.5 h-5.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              Metin Hikâyesi
                            </h3>
                            <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 opacity-70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                            Canlı arka plan degradeleri ve özel yazı tipleri
                          </p>
                        </div>
                      </button>

                      {/* 4. Share a Post to Story */}
                      <button
                        type="button"
                        onClick={() => {
                          setShowPostPicker((v) => {
                            const next = !v;
                            if (next && recentPosts.length === 0) {
                              loadRecentCommunityPosts();
                            }
                            return next;
                          });
                        }}
                        className="group relative overflow-hidden rounded-[22px] p-4 bg-gradient-to-br from-amber-500/12 via-rose-500/5 to-transparent hover:from-amber-500/20 border border-[var(--lg-border)] hover:border-amber-500/50 text-left flex items-center gap-3.5 transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Share2 className="w-5.5 h-5.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              Gönderiyi Hikâyeye Taşı
                            </h3>
                            <ArrowRight className="w-4 h-4 text-amber-600 dark:text-amber-400 opacity-70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                            Akıştaki bir gönderiyi etkileşimli kartla paylaş
                          </p>
                        </div>
                      </button>
                    </div>

                    {/* Inline Community Post Picker when "Gönderiyi Hikâyeye Taşı" is clicked */}
                    <AnimatePresence>
                      {showPostPicker && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                              Hikâyede Paylaşılacak Gönderiyi Seç
                            </span>
                            <button
                              type="button"
                              onClick={loadRecentCommunityPosts}
                              className="text-[11px] font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                            >
                              Yenile
                            </button>
                          </div>

                          {loadingRecentPosts ? (
                            <div className="py-6 flex items-center justify-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                              <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
                              <span>Gönderiler yükleniyor...</span>
                            </div>
                          ) : recentPosts.length === 0 ? (
                            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] py-3 text-center">
                              Henüz paylaşılabilir herkese açık gönderi bulunamadı.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                              {recentPosts.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    setSharedPost(p);
                                    setKind("post");
                                    setPostEditTab("template");
                                    setStep("design");
                                  }}
                                  className="p-2.5 rounded-xl bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                                >
                                  <Avatar
                                    url={p.user.avatarUrl || undefined}
                                    name={p.user.displayName || p.user.username}
                                    size="xs"
                                    className="w-7 h-7 shrink-0 mt-0.5"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                        {p.user.displayName}
                                      </span>
                                      <span className="text-[10.5px] text-[var(--md-sys-color-primary)] font-semibold shrink-0">
                                        Seç &rarr;
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-0.5 leading-snug">
                                      {p.content || "Medya paylaşımı"}
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Unified Quick Drop / File Picker Strip */}
                    <div
                      onClick={() => anyMediaInputRef.current?.click()}
                      className={`p-4 rounded-[22px] border-2 border-dashed text-center transition-colors cursor-pointer ${
                        isDragging
                          ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10"
                          : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60 hover:border-[var(--md-sys-color-primary)]/40"
                      }`}
                    >
                      <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)] mb-1">
                        <Upload className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                        Cihazından fotoğraf veya video seçmek için dokun ya da sürükle bırak
                      </p>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Otomatik format doğrulaması ve güvenli EXIF temizleme aktif
                      </p>
                    </div>

                    {/* Resume Draft Banner */}
                    {canProceedToPreview && (
                      <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)]/35 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            Hazırlanan hikâye taslağın hazır
                          </p>
                          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {kind === "text"
                              ? `"${textContent.slice(0, 45)}${textContent.length > 45 ? "..." : ""}"`
                              : kind === "post" && sharedPost
                              ? `@${sharedPost.user.username} gönderisi`
                              : selectedFile?.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep("design")}
                          className="h-9 px-3.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <span>Düzenlemeye Devam Et</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Compact Privacy Footer Pill */}
                    <div className="px-3.5 py-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-between gap-2 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Konum (EXIF) verileri otomatik temizlenir</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-on-surface)] shrink-0">
                        <Clock className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        <span>24 Saat</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  /* =============================================================
                     STEP 2 (DESIGN) & STEP 3 (PREVIEW)
                     ============================================================= */
                  <div className="flex flex-col lg:flex-row items-center lg:items-start justify-center gap-4 sm:gap-6">
                    {/* 9:16 Live Social Media Story Canvas */}
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <div
                        className={`relative ${
                          step === "preview"
                            ? "w-[236px] sm:w-[290px]"
                            : "w-[210px] sm:w-[272px]"
                        } aspect-[9/16] rounded-[26px] overflow-hidden shadow-2xl border border-white/20 dark:border-white/10 flex flex-col bg-slate-950 transition-all`}
                      >
                        {/* Simulated Story Progress Bar in Preview Mode */}
                        {step === "preview" && (
                          <div className="absolute top-2.5 inset-x-3 z-30 flex gap-1 pointer-events-none">
                            <div className="h-1 flex-1 bg-white/35 rounded-full overflow-hidden">
                              <div className="h-full w-2/3 bg-white rounded-full" />
                            </div>
                          </div>
                        )}

                        {kind === "photo" || kind === "video" ? (
                          previewUrl ? (
                            <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
                              {mediaType === "image" && photoFitMode === "contain" && (
                                <img
                                  src={previewUrl}
                                  alt=""
                                  aria-hidden="true"
                                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 pointer-events-none"
                                />
                              )}

                              {mediaType === "video" ? (
                                <video
                                  ref={videoPreviewRef}
                                  src={previewUrl}
                                  className="relative z-10 w-full h-full object-contain"
                                  autoPlay
                                  loop
                                  muted={previewMuted}
                                  playsInline
                                  onPlay={() => setVideoPlaying(true)}
                                  onPause={() => setVideoPlaying(false)}
                                />
                              ) : (
                                <img
                                  src={previewUrl}
                                  alt="Hikâye önizleme"
                                  style={{ filter: selectedFilter.css }}
                                  className={`relative z-10 w-full h-full transition-[filter] duration-200 ${
                                    photoFitMode === "contain" ? "object-contain" : "object-cover"
                                  }`}
                                />
                              )}

                              <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-black/75 to-transparent z-20 pointer-events-none" />
                              <div
                                className={`absolute ${
                                  step === "preview" ? "top-5" : "top-3"
                                } left-3 right-20 flex items-center gap-2 z-20 pointer-events-none`}
                              >
                                <Avatar
                                  url={user?.avatarUrl}
                                  name={user?.displayName || user?.username || "Sen"}
                                  size="xs"
                                  className="ring-1 ring-white/75"
                                />
                                <div className="min-w-0">
                                  <span className="block text-white text-[11px] font-bold tracking-tight truncate drop-shadow">
                                    {user?.displayName || user?.username}
                                  </span>
                                  <span className="block text-white/75 text-[9.5px] font-medium truncate">
                                    {step === "preview"
                                      ? "Şimdi · Önizleme"
                                      : fileMeta
                                      ? `${fileMeta.sizeLabel}${
                                          fileMeta.durationSec ? ` · ${fileMeta.durationSec} sn` : ""
                                        }`
                                      : "Hazırlanıyor"}
                                  </span>
                                </div>
                              </div>

                              <div
                                className={`absolute ${
                                  step === "preview" ? "top-5" : "top-3"
                                } right-3 flex items-center gap-1.5 z-30`}
                              >
                                {mediaType === "video" && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={toggleVideoPlay}
                                      aria-label={videoPlaying ? "Videoyu Duraklat" : "Videoyu Oynat"}
                                      className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                      {videoPlaying ? (
                                        <Pause className="w-3.5 h-3.5" />
                                      ) : (
                                        <Play className="w-3.5 h-3.5 fill-white" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewMuted((m) => !m)}
                                      aria-label={previewMuted ? "Sesi Aç" : "Sesi Kapat"}
                                      className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                      {previewMuted ? (
                                        <VolumeX className="w-3.5 h-3.5" />
                                      ) : (
                                        <Volume2 className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </>
                                )}
                                {mediaType === "image" && step === "design" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPhotoFitMode((m) => (m === "contain" ? "cover" : "contain"))
                                    }
                                    title={
                                      photoFitMode === "contain"
                                        ? "Tam Ekran Doldur"
                                        : "Orijinal Oranı Koru"
                                    }
                                    aria-label={
                                      photoFitMode === "contain"
                                        ? "Tam Ekran Doldur"
                                        : "Orijinal Oranı Koru"
                                    }
                                    className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    {photoFitMode === "contain" ? (
                                      <Maximize2 className="w-3.5 h-3.5" />
                                    ) : (
                                      <Minimize2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>

                              {mediaType === "image" && mediaCaption.trim() && (
                                <div
                                  className={`absolute ${captionPosClass} inset-x-3 z-20 pointer-events-none ${
                                    captionAlign === "left"
                                      ? "text-left"
                                      : captionAlign === "right"
                                      ? "text-right"
                                      : "text-center"
                                  }`}
                                >
                                  <span
                                    className={`inline-block px-3.5 py-2 rounded-2xl font-semibold max-w-full break-words whitespace-pre-wrap transition-all ${captionScale.previewClass} ${captionThemeClass}`}
                                  >
                                    {mediaCaption}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div
                              onClick={() =>
                                (kind === "video" ? videoInputRef : photoInputRef).current?.click()
                              }
                              className="w-full h-full flex flex-col items-center justify-center p-5 text-center cursor-pointer bg-slate-900 text-white"
                            >
                              <Upload className="w-7 h-7 text-sky-400 mb-2" />
                              <p className="text-xs font-bold">
                                {kind === "video" ? "Video Seç" : "Fotoğraf Seç"}
                              </p>
                            </div>
                          )
                        ) : kind === "post" && sharedPost ? (
                          /* ===================================================
                             POST-TO-STORY LIVE 9:16 INTERACTIVE STAGE
                             =================================================== */
                          <div
                            className={`relative w-full h-full flex flex-col justify-between p-3.5 bg-gradient-to-br ${selectedGradient.css} transition-all duration-300 overflow-hidden`}
                          >
                            {/* Top Story Author Identity */}
                            <div
                              className={`flex items-center gap-2 z-10 ${
                                step === "preview" ? "mt-2" : ""
                              }`}
                            >
                              <Avatar
                                url={user?.avatarUrl}
                                name={user?.displayName || user?.username || "Sen"}
                                size="xs"
                                className="ring-1 ring-white/75"
                              />
                              <div className="min-w-0">
                                <span className="block text-white text-[11px] font-bold tracking-tight leading-none truncate drop-shadow-sm">
                                  {user?.displayName || user?.username}
                                </span>
                                <span className="block text-white/75 text-[9px] drop-shadow-sm mt-0.5 truncate">
                                  @{sharedPost.user.username} gönderisini paylaştı
                                </span>
                              </div>
                            </div>

                            {/* Center Sticker Stack: Reaction Pill + User Comment + Styled Post Card */}
                            <div className="my-auto flex flex-col items-center gap-2 z-10 w-full">
                              {postReactionBadge && (
                                <span className="px-2.5 py-1 rounded-full bg-white/25 backdrop-blur-md border border-white/40 text-white text-[10px] font-extrabold shadow-md">
                                  {postReactionBadge}
                                </span>
                              )}

                              {postComment.trim() && (
                                <div className="px-3 py-1.5 rounded-2xl bg-slate-950/85 border border-white/20 text-white text-[11px] font-semibold text-center max-w-full break-words shadow-lg">
                                  {postComment}
                                </div>
                              )}

                              {/* Styled Post Card Preview */}
                              <div
                                className={`w-full rounded-[20px] p-3 transition-all shadow-2xl border ${
                                  postCardStyle === "developer"
                                    ? "bg-slate-950/95 border-sky-400/45 text-white font-mono"
                                    : postCardStyle === "spotlight"
                                    ? "bg-slate-900/90 border-white/25 text-white"
                                    : postCardStyle === "quote"
                                    ? "bg-slate-900/85 border-white/30 text-white font-serif"
                                    : "bg-white/20 backdrop-blur-xl border-white/40 text-white"
                                }`}
                              >
                                {postCardStyle === "developer" && (
                                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                                    <div className="flex items-center gap-1">
                                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                    </div>
                                    <span className="text-[8.5px] text-slate-400">
                                      post/#{sharedPost.id}
                                    </span>
                                  </div>
                                )}

                                {/* Post Author Header */}
                                <div className="flex items-center gap-2 mb-2">
                                  <Avatar
                                    url={sharedPost.user.avatarUrl || undefined}
                                    name={
                                      sharedPost.user.displayName || sharedPost.user.username
                                    }
                                    size="xs"
                                    className="w-6 h-6 ring-1 ring-white/50 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1 font-sans">
                                    <div className="text-[11px] font-bold text-white truncate leading-tight">
                                      {sharedPost.user.displayName || sharedPost.user.username}
                                    </div>
                                    <div className="text-[9px] text-white/75 truncate leading-tight">
                                      @{sharedPost.user.username}
                                      {sharedPost.communityName
                                        ? ` · ${sharedPost.communityName}`
                                        : sharedPost.projectTitle
                                        ? ` · ${sharedPost.projectTitle}`
                                        : ""}
                                    </div>
                                  </div>
                                </div>

                                {/* Post Content Snippet */}
                                <p
                                  className={`text-[11px] leading-snug text-white line-clamp-4 break-words ${
                                    postCardStyle === "quote" ? "italic" : ""
                                  }`}
                                >
                                  {sharedPost.content ||
                                    (sharedPost.mediaType === "video"
                                      ? "🎬 Video Paylaşımı"
                                      : "📸 Medya Paylaşımı")}
                                </p>

                                {/* Post Media Preview */}
                                {sharedPost.mediaUrl && sharedPost.mediaType === "image" && (
                                  <div className="mt-2 h-24 w-full rounded-xl overflow-hidden bg-black/30 border border-white/15">
                                    <img
                                      src={sharedPost.mediaUrl}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}

                                {/* Card Footer */}
                                <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-between text-[9px] font-sans font-semibold">
                                  {showPostStats ? (
                                    <span className="text-white/80 tabular-nums">
                                      ♥ {sharedPost.likeCount || 0} · 💬{" "}
                                      {sharedPost.commentCount || 0}
                                    </span>
                                  ) : (
                                    <span className="text-white/75">Genç Sosyal</span>
                                  )}
                                  <span className="text-sky-300 font-bold">
                                    Gönderiyi İncele &rarr;
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Bottom Interactive Sticker Preview Hint */}
                            <div className="text-center z-10">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 text-white/90 text-[9px] font-semibold border border-white/15">
                                <ExternalLink className="w-2.5 h-2.5 text-sky-400" />
                                <span>İzleyiciler dokunarak gönderiye gidebilir</span>
                              </span>
                            </div>
                          </div>
                        ) : (
                          /* Text Story Live 9:16 Stage */
                          <div
                            className={`relative w-full h-full flex flex-col justify-between p-4 bg-gradient-to-br ${selectedGradient.css} transition-all duration-300`}
                          >
                            <div
                              className={`flex items-center gap-2 ${
                                step === "preview" ? "mt-2" : ""
                              }`}
                            >
                              <Avatar
                                url={user?.avatarUrl}
                                name={user?.displayName || user?.username || "Sen"}
                                size="xs"
                                className="ring-1 ring-white/70"
                              />
                              <div className="min-w-0">
                                <span className="block text-white text-[11px] font-bold tracking-tight leading-none truncate drop-shadow-sm">
                                  {user?.displayName || user?.username}
                                </span>
                                <span className="block text-white/75 text-[9.5px] drop-shadow-sm mt-0.5">
                                  @{user?.username}
                                </span>
                              </div>
                            </div>

                            <div
                              className={`${textPosClass} text-white drop-shadow-md break-words whitespace-pre-wrap px-1 ${
                                selectedFont.fontClass
                              } ${textScale.previewClass} ${
                                textAlign === "center"
                                  ? "text-center"
                                  : textAlign === "left"
                                  ? "text-left"
                                  : "text-right"
                              }`}
                            >
                              {textContent || (
                                <span className="opacity-60 italic font-normal text-sm">
                                  Hikâye metnini yazmaya başla...
                                </span>
                              )}
                            </div>

                            <div className="text-center opacity-50 text-[10px] font-bold tracking-wider text-white">
                              Genç Sosyal
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right / Bottom Sequential Controls Panel */}
                    {step === "preview" ? (
                      /* =========================================================
                         STEP 3: PRE-PUBLISH FINAL CHECK & UPLOAD PROGRESS
                         ========================================================= */
                      <div className="flex-1 w-full max-w-md space-y-3.5">
                        <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] space-y-3">
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Hikâyen Paylaşıma Hazır</span>
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                            {kind === "post" && sharedPost
                              ? `@${sharedPost.user.username} kullanıcısının gönderisi etkileşimli bağlantı düğmesiyle birlikte hikâyende yayınlanacak.`
                              : "Hikâyen önizlemede göründüğü 9:16 oranıyla takipçilerinle paylaşılacak."}
                          </p>

                          <div className="pt-2.5 border-t border-[var(--lg-border)] space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                Hikâye Türü
                              </span>
                              <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                                {kind === "photo"
                                  ? `Fotoğraf (${selectedFilter.label})`
                                  : kind === "video"
                                  ? "Video Hikâyesi"
                                  : kind === "post"
                                  ? `Gönderi Kartı (${
                                      POST_CARD_STYLES.find((s) => s.id === postCardStyle)?.label
                                    })`
                                  : `Metin (${selectedGradient.name})`}
                              </span>
                            </div>
                            {kind === "post" && sharedPost && (
                              <div className="flex items-center justify-between">
                                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                  Etkileşimli Gönderi Bağlantısı
                                </span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  Aktif (@{sharedPost.user.username})
                                </span>
                              </div>
                            )}
                            {fileMeta && (
                              <div className="flex items-center justify-between">
                                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                  Medya Boyutu & Kalite
                                </span>
                                <span className="font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                                  {fileMeta.sizeLabel}
                                  {fileMeta.dimensions ? ` · ${fileMeta.dimensions}` : ""}
                                  {fileMeta.durationSec ? ` · ${fileMeta.durationSec} sn` : ""}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center justify-between">
                              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                Görünürlük & Süre
                              </span>
                              <span className="font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                                <span>Takipçiler · 24 Saat</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        {isSubmitting && (
                          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-primary-container)]/35 border border-[var(--md-sys-color-primary)]/30 space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                              <span className="flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
                                <span>{publishStep || "Yükleniyor..."}</span>
                              </span>
                              <span className="tabular-nums">{uploadPercent}%</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--md-sys-color-primary)] rounded-full transition-all duration-150"
                                style={{ width: `${uploadPercent}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      /* =========================================================
                         STEP 2: TABBED SOCIAL MEDIA STUDIO TOOLS
                         ========================================================= */
                      <div className="flex-1 w-full max-w-md flex flex-col gap-3">
                        {kind === "photo" ? (
                          <>
                            <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]">
                              <div className="flex items-center gap-1 flex-1">
                                <button
                                  type="button"
                                  onClick={() => setPhotoEditTab("visual")}
                                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                    photoEditTab === "visual"
                                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                                  }`}
                                >
                                  <Wand2 className="w-3.5 h-3.5" />
                                  <span>Oran & Filtre</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPhotoEditTab("text")}
                                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                    photoEditTab === "text"
                                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                                  }`}
                                >
                                  <Type className="w-3.5 h-3.5" />
                                  <span>Metin Ekle</span>
                                  {mediaCaption.trim() && (
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                  )}
                                </button>
                              </div>

                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => photoInputRef.current?.click()}
                                className="h-8 px-2.5 rounded-xl text-[11.5px] font-bold bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)] shrink-0 cursor-pointer"
                              >
                                Değiştir
                              </button>
                            </div>

                            {photoEditTab === "visual" ? (
                              <div className="space-y-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]">
                                <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                    1. Görsel Oranı ve Yerleşim
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                    <button
                                      type="button"
                                      onClick={() => setPhotoFitMode("contain")}
                                      className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                        photoFitMode === "contain"
                                          ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                          : "text-[var(--md-sys-color-on-surface-variant)]"
                                      }`}
                                    >
                                      <Minimize2 className="w-3.5 h-3.5" />
                                      <span>Oranı Koru (Sığdır)</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPhotoFitMode("cover")}
                                      className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                        photoFitMode === "cover"
                                          ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                          : "text-[var(--md-sys-color-on-surface-variant)]"
                                      }`}
                                    >
                                      <Maximize2 className="w-3.5 h-3.5" />
                                      <span>Tam Ekran Doldur</span>
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                                    <span>2. Renk Filtresi Seç</span>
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
                                              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                                              : "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)] hover:text-[var(--md-sys-color-on-surface)]"
                                          }`}
                                        >
                                          {f.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]">
                                <div>
                                  <div className="flex items-center justify-between mb-1.5">
                                    <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                      Fotoğraf Üzeri Yazı
                                    </label>
                                    <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                                      {mediaCaption.length}/140
                                    </span>
                                  </div>
                                  <textarea
                                    rows={2}
                                    value={mediaCaption}
                                    onChange={(e) => setMediaCaption(e.target.value)}
                                    placeholder="Fotoğrafın üzerine eklenecek metni yaz..."
                                    maxLength={140}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 resize-none"
                                  />
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <span className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                      Konum
                                    </span>
                                    <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                      {(
                                        [
                                          { id: "top", label: "Üst" },
                                          { id: "center", label: "Orta" },
                                          { id: "bottom", label: "Alt" },
                                        ] as const
                                      ).map((pos) => (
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
                                  </div>

                                  <div>
                                    <span className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                      Arka Plan Stili
                                    </span>
                                    <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                      {(
                                        [
                                          { id: "glass", label: "Cam" },
                                          { id: "dark", label: "Koyu" },
                                          { id: "clean", label: "Sade" },
                                        ] as const
                                      ).map((th) => (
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
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <span className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                      Yazı Boyutu
                                    </span>
                                    <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                      {TEXT_SCALES.map((sc) => (
                                        <button
                                          key={sc.id}
                                          type="button"
                                          onClick={() => setCaptionScale(sc)}
                                          className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                            captionScale.id === sc.id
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
                                    <span className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                      Hizalama
                                    </span>
                                    <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                      {(
                                        [
                                          {
                                            id: "left",
                                            icon: <AlignLeft className="w-3.5 h-3.5" />,
                                            label: "Sola",
                                          },
                                          {
                                            id: "center",
                                            icon: <AlignCenter className="w-3.5 h-3.5" />,
                                            label: "Ortala",
                                          },
                                          {
                                            id: "right",
                                            icon: <AlignRight className="w-3.5 h-3.5" />,
                                            label: "Sağa",
                                          },
                                        ] as const
                                      ).map((al) => (
                                        <button
                                          key={al.id}
                                          type="button"
                                          onClick={() => setCaptionAlign(al.id)}
                                          aria-label={al.label}
                                          className={`flex-1 py-1 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                                            captionAlign === al.id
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
                          </>
                        ) : kind === "video" ? (
                          <div className="space-y-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]">
                            {selectedFile && fileMeta && (
                              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--lg-border)]">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                                    <Film className="w-4.5 h-4.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                      {selectedFile.name}
                                    </p>
                                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                                      {fileMeta.sizeLabel}
                                      {fileMeta.dimensions ? ` · ${fileMeta.dimensions}` : ""}
                                      {fileMeta.durationSec ? ` · ${fileMeta.durationSec} sn` : ""}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => videoInputRef.current?.click()}
                                  className="h-8 px-3 rounded-xl text-xs font-bold bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)] shrink-0 cursor-pointer"
                                >
                                  Değiştir
                                </button>
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={toggleVideoPlay}
                                className="py-2.5 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center justify-center gap-2 cursor-pointer"
                              >
                                {videoPlaying ? (
                                  <>
                                    <Pause className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                                    <span>Duraklat</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                                    <span>Oynat</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewMuted((m) => !m)}
                                className="py-2.5 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center justify-center gap-2 cursor-pointer"
                              >
                                {previewMuted ? (
                                  <>
                                    <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Önizleme Sessiz</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Önizleme Sesli</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                  Video Açıklaması (İsteğe Bağlı)
                                </label>
                                <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                                  {mediaCaption.length}/140
                                </span>
                              </div>
                              <textarea
                                rows={2}
                                value={mediaCaption}
                                onChange={(e) => setMediaCaption(e.target.value)}
                                placeholder="Videonun altında görünecek kısa bir not ekle..."
                                maxLength={140}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 resize-none"
                              />
                            </div>
                          </div>
                        ) : kind === "post" ? (
                          /* ===================================================
                             POST-TO-STORY SEQUENTIAL 3-TAB STUDIO TOOLS
                             =================================================== */
                          <>
                            <div className="grid grid-cols-3 gap-1 p-1.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]">
                              <button
                                type="button"
                                onClick={() => setPostEditTab("template")}
                                className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  postEditTab === "template"
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                <Layout className="w-3.5 h-3.5" />
                                <span>1. Kart Stili</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPostEditTab("comment")}
                                className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  postEditTab === "comment"
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>2. Yorumun</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPostEditTab("background")}
                                className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  postEditTab === "background"
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                <Palette className="w-3.5 h-3.5" />
                                <span>3. Arka Plan</span>
                              </button>
                            </div>

                            <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] space-y-3">
                              {postEditTab === "template" && (
                                <div className="space-y-3">
                                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                    Genç Sosyal Gönderi Kartı Tasarımı
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    {POST_CARD_STYLES.map((st) => {
                                      const active = postCardStyle === st.id;
                                      return (
                                        <button
                                          key={st.id}
                                          type="button"
                                          onClick={() => setPostCardStyle(st.id)}
                                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                            active
                                              ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/40"
                                              : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container)]"
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                              {st.label}
                                            </span>
                                            {st.id === "developer" ? (
                                              <Terminal className="w-3.5 h-3.5 text-sky-500" />
                                            ) : st.id === "quote" ? (
                                              <Quote className="w-3.5 h-3.5 text-amber-500" />
                                            ) : (
                                              <Sparkles className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                                            )}
                                          </div>
                                          <p className="text-[10.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                                            {st.desc}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  <div className="pt-2 border-t border-[var(--lg-border)] flex items-center justify-between">
                                    <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                                      Beğeni ve Yorum Sayılarını Göster
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setShowPostStats((v) => !v)}
                                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                                        showPostStats
                                          ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                          : "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--lg-border)]"
                                      }`}
                                    >
                                      {showPostStats ? "Açık" : "Gizli"}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {postEditTab === "comment" && (
                                <div className="space-y-3">
                                  <div>
                                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                                      Hızlı Tepki Etiketi
                                    </label>
                                    <div className="flex flex-wrap gap-1.5">
                                      {POST_REACTION_BADGES.map((badge) => {
                                        const active = postReactionBadge === badge;
                                        return (
                                          <button
                                            key={badge || "none"}
                                            type="button"
                                            onClick={() => setPostReactionBadge(badge)}
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                                              active
                                                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                                                : "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)]"
                                            }`}
                                          >
                                            {badge || "Etiketsiz"}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="flex items-center justify-between mb-1">
                                      <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                        Kendi Yorumunu Ekle (İsteğe Bağlı)
                                      </label>
                                      <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                                        {postComment.length}/120
                                      </span>
                                    </div>
                                    <textarea
                                      rows={2}
                                      value={postComment}
                                      onChange={(e) => setPostComment(e.target.value)}
                                      placeholder="Gönderinin üstünde görünecek kendi düşünceni yaz..."
                                      maxLength={120}
                                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 resize-none"
                                    />
                                  </div>
                                </div>
                              )}

                              {postEditTab === "background" && (
                                <div>
                                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-2.5">
                                    Hikâye Arka Plan Teması ({selectedGradient.name})
                                  </label>
                                  <div className="grid grid-cols-4 gap-2">
                                    {GRADIENTS.map((grad) => (
                                      <button
                                        key={grad.id}
                                        type="button"
                                        onClick={() => setSelectedGradient(grad)}
                                        className={`p-2 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                                          selectedGradient.id === grad.id
                                            ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/35"
                                            : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface)]"
                                        }`}
                                      >
                                        <span
                                          className={`w-6 h-6 rounded-full bg-gradient-to-br ${grad.css} shrink-0 flex items-center justify-center`}
                                        >
                                          {selectedGradient.id === grad.id && (
                                            <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                                          )}
                                        </span>
                                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                                          {grad.name}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          /* Text Story Sequential Tabbed Tools */
                          <>
                            <div className="grid grid-cols-3 gap-1 p-1.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]">
                              <button
                                type="button"
                                onClick={() => setTextEditTab("content")}
                                className={`py-2 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  textEditTab === "content"
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                <Type className="w-3.5 h-3.5" />
                                <span>1. Metin</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setTextEditTab("background")}
                                className={`py-2 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  textEditTab === "background"
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                <Palette className="w-3.5 h-3.5" />
                                <span>2. Arka Plan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setTextEditTab("style")}
                                className={`py-2 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  textEditTab === "style"
                                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                }`}
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>3. Stil</span>
                              </button>
                            </div>

                            <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] space-y-3">
                              {textEditTab === "content" && (
                                <div>
                                  <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                      Hikâye Metni
                                    </label>
                                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                                      {textContent.length}/280
                                    </span>
                                  </div>
                                  <textarea
                                    rows={3}
                                    value={textContent}
                                    onChange={(e) => setTextContent(e.target.value)}
                                    placeholder="Düşünceni, sorunu veya duyurunu buraya yaz..."
                                    maxLength={280}
                                    autoFocus
                                    className="w-full p-3.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 resize-none"
                                  />
                                </div>
                              )}

                              {textEditTab === "background" && (
                                <div>
                                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-2.5">
                                    Arka Plan Teması ({selectedGradient.name})
                                  </label>
                                  <div className="grid grid-cols-4 gap-2">
                                    {GRADIENTS.map((grad) => (
                                      <button
                                        key={grad.id}
                                        type="button"
                                        onClick={() => setSelectedGradient(grad)}
                                        className={`p-2 rounded-xl border flex items-center gap-2 transition-all cursor-pointer ${
                                          selectedGradient.id === grad.id
                                            ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/35"
                                            : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface)]"
                                        }`}
                                      >
                                        <span
                                          className={`w-6 h-6 rounded-full bg-gradient-to-br ${grad.css} shrink-0 flex items-center justify-center`}
                                        >
                                          {selectedGradient.id === grad.id && (
                                            <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                                          )}
                                        </span>
                                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                                          {grad.name}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {textEditTab === "style" && (
                                <div className="space-y-3">
                                  <div>
                                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                                      Yazı Tipi
                                    </label>
                                    <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                      {FONT_STYLES.map((f) => (
                                        <button
                                          key={f.id}
                                          type="button"
                                          onClick={() => setSelectedFont(f)}
                                          className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                            selectedFont.id === f.id
                                              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                              : "text-[var(--md-sys-color-on-surface-variant)]"
                                          }`}
                                        >
                                          {f.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-3 gap-2">
                                    <div>
                                      <label className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                        Boyut
                                      </label>
                                      <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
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
                                      <label className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                        Hizalama
                                      </label>
                                      <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                        {(
                                          [
                                            {
                                              id: "left",
                                              icon: <AlignLeft className="w-3.5 h-3.5" />,
                                              label: "Sola",
                                            },
                                            {
                                              id: "center",
                                              icon: <AlignCenter className="w-3.5 h-3.5" />,
                                              label: "Ortala",
                                            },
                                            {
                                              id: "right",
                                              icon: <AlignRight className="w-3.5 h-3.5" />,
                                              label: "Sağa",
                                            },
                                          ] as const
                                        ).map((al) => (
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

                                    <div>
                                      <label className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                                        Konum
                                      </label>
                                      <div className="flex p-1 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                                        {(
                                          [
                                            { id: "top", label: "Üst" },
                                            { id: "center", label: "Orta" },
                                            { id: "bottom", label: "Alt" },
                                          ] as const
                                        ).map((pos) => (
                                          <button
                                            key={pos.id}
                                            type="button"
                                            onClick={() => setTextPos(pos.id)}
                                            className={`flex-1 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                                              textPos === pos.id
                                                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                                : "text-[var(--md-sys-color-on-surface-variant)]"
                                            }`}
                                          >
                                            {pos.label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {isSubmitting && (
                          <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)]/35 border border-[var(--md-sys-color-primary)]/30 space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                              <span className="flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
                                <span>{publishStep || "Yükleniyor..."}</span>
                              </span>
                              <span className="tabular-nums">{uploadPercent}%</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--md-sys-color-primary)] rounded-full transition-all duration-150"
                                style={{ width: `${uploadPercent}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* =================================================================
                  3. SEQUENTIAL BOTTOM NAVIGATION FOOTER
                  ================================================================= */}
              <div className="flex items-center justify-between gap-2.5 px-4 sm:px-6 py-3 border-t border-[var(--lg-border)] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (step === "preview") setStep("design");
                    else if (step === "design") setStep("select");
                    else handleClose();
                  }}
                  disabled={isSubmitting}
                  className="h-11 px-4 rounded-full text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {step === "select" ? (
                    <span>Vazgeç</span>
                  ) : (
                    <>
                      <ArrowLeft className="w-4 h-4" />
                      <span>{step === "preview" ? "Düzenlemeye Dön" : "Tür Seçimi"}</span>
                    </>
                  )}
                </button>

                {step === "design" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStep("preview")}
                      disabled={isSubmitting || !canProceedToPreview}
                      className="h-11 px-4 sm:px-5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                    >
                      <Eye className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                      <span>İleri: Önizle</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handlePublish}
                      disabled={isSubmitting || !canProceedToPreview}
                      className="h-11 flex items-center gap-2 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold shadow-md active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>
                            {uploadPercent > 0 && uploadPercent < 100
                              ? `%${uploadPercent}`
                              : "Paylaşılıyor..."}
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Paylaş</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {step === "preview" && (
                  <button
                    type="button"
                    onClick={handlePublish}
                    disabled={isSubmitting || !canProceedToPreview}
                    className="h-11 flex items-center gap-2 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold shadow-md active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {uploadPercent > 0 && uploadPercent < 100
                            ? `Yükleniyor (%${uploadPercent})`
                            : publishStep || "Paylaşılıyor..."}
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Hikâyede Paylaş</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )
    : null;
}
