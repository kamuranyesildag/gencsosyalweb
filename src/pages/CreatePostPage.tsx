import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Hash,
  Users,
  Globe,
  Lock,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Plus,
  BookmarkCheck,
  Image as ImageIcon,
  Film,
  Sliders,
  Sparkles,
  MapPin,
  UserPlus,
  ListOrdered,
  ShieldAlert,
  Code2,
  Eye,
  Check,
  Trash2,
  RotateCcw,
  Maximize2,
  Minimize2,
  Send,
  Loader2,
  AtSign,
  Smile,
  Accessibility,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Layers,
  Wand2,
  Search,
  AlertCircle,
} from "lucide-react";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useSEO } from "../hooks/useSEO";
import { fetchApi } from "../lib/api";
import { toast } from "../components/ui/Toast";
import { Avatar } from "../components/ui/Avatar";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { MentionAutocomplete } from "../components/MentionAutocomplete";
import { useMediaUploadPipeline } from "../hooks/useMediaUploadPipeline";
import { cn, formatTimeAgo } from "../lib/utils";
import type { PostType, PostVisibility } from "../components/CreatePost";

type AspectRatioOption = "1:1" | "4:5" | "16:9" | "original";

interface FilterPreset {
  id: string;
  name: string;
  cssFilter: string;
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
}

const FILTER_PRESETS: FilterPreset[] = [
  {
    id: "original",
    name: "Orijinal",
    cssFilter: "none",
    brightness: 100,
    contrast: 100,
    saturate: 100,
    sepia: 0,
  },
  {
    id: "vivid",
    name: "Canlı",
    cssFilter: "brightness(104%) contrast(112%) saturate(130%)",
    brightness: 104,
    contrast: 112,
    saturate: 130,
    sepia: 0,
  },
  {
    id: "cinematic",
    name: "Sinematik",
    cssFilter: "brightness(98%) contrast(118%) saturate(92%) sepia(10%)",
    brightness: 98,
    contrast: 118,
    saturate: 92,
    sepia: 10,
  },
  {
    id: "warm",
    name: "Gün Batımı",
    cssFilter: "brightness(105%) contrast(104%) saturate(118%) sepia(22%)",
    brightness: 105,
    contrast: 104,
    saturate: 118,
    sepia: 22,
  },
  {
    id: "cool",
    name: "Kuzey",
    cssFilter: "brightness(103%) contrast(108%) saturate(88%)",
    brightness: 103,
    contrast: 108,
    saturate: 88,
    sepia: 0,
  },
  {
    id: "dramatic",
    name: "Dramatik",
    cssFilter: "brightness(94%) contrast(132%) saturate(85%)",
    brightness: 94,
    contrast: 132,
    saturate: 85,
    sepia: 0,
  },
  {
    id: "mono",
    name: "Monokrom",
    cssFilter: "brightness(102%) contrast(120%) saturate(0%)",
    brightness: 102,
    contrast: 120,
    saturate: 0,
    sepia: 0,
  },
  {
    id: "soft",
    name: "Yumuşak",
    cssFilter: "brightness(108%) contrast(92%) saturate(95%) sepia(8%)",
    brightness: 108,
    contrast: 92,
    saturate: 95,
    sepia: 8,
  },
];

const VISIBILITY_OPTIONS: {
  id: PostVisibility;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "PUBLIC",
    label: "Herkese Açık",
    desc: "Tüm Genç Sosyal kullanıcıları görebilir ve etkileşime girebilir",
    icon: Globe,
  },
  {
    id: "FOLLOWERS",
    label: "Takipçilerim",
    desc: "Sadece seni takip eden kullanıcılar akışında görebilir",
    icon: Users,
  },
  {
    id: "PRIVATE",
    label: "Yalnızca Ben",
    desc: "Kişisel arşivinde gizli tutulur, sadece sen görebilirsin",
    icon: Lock,
  },
];

const SUGGESTED_TAGS = [
  "teknofest",
  "yazilim",
  "yapayzeka",
  "robotik",
  "tasarim",
  "girisimcilik",
  "acikkaynak",
  "genclikligi",
  "proje",
  "bilim",
];

const QUICK_LOCATIONS = [
  "İstanbul, Türkiye",
  "Ankara, Türkiye",
  "İzmir, Türkiye",
  "Bilişim Vadisi",
  "TEKNOFEST Alanı",
  "İTÜ Ayazağa Kampüsü",
  "ODTÜ Teknokent",
  "Uzaktan / Çevrimiçi",
];

const QUICK_EMOJIS = ["🚀", "🔥", "💡", "✨", "🎯", "💻", "🏆", "⚡", "🤝", "📌", "🇹🇷", "🎉"];

export function CreatePostPage() {
  useSEO({
    allowIndexing: false,
    title: "Gönderi Stüdyosu | Genç Sosyal",
    canonicalPath: "/create",
  });

  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const communityIdParam = searchParams.get("communityId");
  const quoteIdParam = searchParams.get("quoteId");

  // Media Upload Pipeline (up to 4 carousel items)
  const {
    items: mediaItems,
    addFiles: addMediaFiles,
    removeItem: removeMediaItem,
    cancelItem: cancelMediaItem,
    retryItem: retryMediaItem,
    clearAll: clearAllMedia,
    reorderItems,
    isUploading: isMediaUploading,
    completedMedia,
  } = useMediaUploadPipeline(4);

  // Active slide index in visual carousel
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>("4:5");
  const [objectFitMode, setObjectFitMode] = useState<"cover" | "contain">("cover");
  const [stageMode, setStageMode] = useState<"media" | "filter" | "preview">("media");

  // Per-slide or global visual filter settings
  const [selectedPresetId, setSelectedPresetId] = useState<string>("original");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [sepia, setSepia] = useState(0);
  const [bakingFilter, setBakingFilter] = useState(false);

  // Per-slide Alt Text for accessibility
  const [altTexts, setAltTexts] = useState<Record<string, string>>({});

  // Tagged users on visual media
  const [taggedPeople, setTaggedPeople] = useState<
    Array<{ id: number; username: string; displayName?: string; avatarUrl?: string }>
  >([]);
  const [peopleSearchQuery, setPeopleSearchQuery] = useState("");
  const [peopleSearchResults, setPeopleSearchResults] = useState<any[]>([]);
  const [showPeopleTagInput, setShowPeopleTagInput] = useState(false);

  // Post Caption & Metadata States
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState<PostType>("NORMAL");
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [contentWarning, setContentWarning] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);
  const [locationText, setLocationText] = useState("");

  // Optional Project Showcase Card attachment
  const [showProjectCard, setShowProjectCard] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectTechStack, setProjectTechStack] = useState("");
  const [projectLink, setProjectLink] = useState("");

  // Collaborator (Ortak Üretici)
  const [selectedCollaborator, setSelectedCollaborator] = useState<{
    id: number;
    username: string;
    displayName?: string;
    avatarUrl?: string;
    isVerified?: boolean;
  } | null>(null);
  const [collabQuery, setCollabQuery] = useState("");
  const [collabResults, setCollabResults] = useState<any[]>([]);
  const [searchingCollab, setSearchingCollab] = useState(false);

  // Communities
  const [selectedCommunityId, setSelectedCommunityId] = useState<number | undefined>(
    communityIdParam ? parseInt(communityIdParam, 10) : undefined
  );
  const [communities, setCommunities] = useState<any[]>([]);
  const [communitySearch, setCommunitySearch] = useState("");

  // Quoted Post
  const [activeQuoteId, setActiveQuoteId] = useState<number | undefined>(
    quoteIdParam ? parseInt(quoteIdParam, 10) : undefined
  );
  const [quotedPost, setQuotedPost] = useState<any>(null);

  // Accordion Panels in Right Studio Column
  const [openAccordion, setOpenAccordion] = useState<
    "collab" | "location" | "community" | "project" | "alt" | "visibility" | null
  >(communityIdParam ? "community" : null);

  // Submission & Draft State
  const [submitting, setSubmitting] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const captionInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // Keep activeSlideIdx within bounds
  useEffect(() => {
    if (mediaItems.length === 0) {
      setActiveSlideIdx(0);
    } else if (activeSlideIdx >= mediaItems.length) {
      setActiveSlideIdx(mediaItems.length - 1);
    }
  }, [mediaItems.length, activeSlideIdx]);

  // Load communities
  useEffect(() => {
    fetchApi("/communities?limit=50")
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) {
          setCommunities(j.data);
        }
      })
      .catch(() => {});
  }, []);

  // Load quoted post if quoteId is present
  useEffect(() => {
    if (activeQuoteId) {
      fetchApi(`/posts/${activeQuoteId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data) {
            setQuotedPost(data.data);
          }
        })
        .catch(() => {});
    } else {
      setQuotedPost(null);
    }
  }, [activeQuoteId]);

  // Check if draft exists in localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("gencsosyal_studio_post_draft");
      if (saved) setHasSavedDraft(true);
    } catch {}
  }, []);

  // Clipboard image paste support
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files?.length) return;
      const pastedFiles = Array.from(e.clipboardData.files).filter(
        (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
      );
      if (pastedFiles.length > 0) {
        addMediaFiles(pastedFiles);
        toast.success(`${pastedFiles.length} medya panodan stüdyoya eklendi.`);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [addMediaFiles]);

  // Search Collaborator live
  useEffect(() => {
    const q = collabQuery.trim().replace(/^@/, "");
    if (q.length < 2) {
      setCollabResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingCollab(true);
      try {
        const res = await fetchApi(`/search?q=${encodeURIComponent(q)}&limit=5`);
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setCollabResults(
            json.data.filter((u: any) => u.id !== user?.id && u.username)
          );
        }
      } catch {
        setCollabResults([]);
      } finally {
        setSearchingCollab(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [collabQuery, user?.id]);

  // Search Tagged People live
  useEffect(() => {
    const q = peopleSearchQuery.trim().replace(/^@/, "");
    if (q.length < 2) {
      setPeopleSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetchApi(`/search?q=${encodeURIComponent(q)}&limit=5`);
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setPeopleSearchResults(
            json.data.filter(
              (u: any) =>
                u.username && !taggedPeople.some((tp) => tp.id === u.id)
            )
          );
        }
      } catch {
        setPeopleSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [peopleSearchQuery, taggedPeople]);

  const selectedCommunity = useMemo(
    () => communities.find((c) => c.id === selectedCommunityId),
    [communities, selectedCommunityId]
  );

  const filteredCommunities = useMemo(() => {
    const q = communitySearch.trim().toLowerCase();
    if (!q) return communities;
    return communities.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.slug?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q)
    );
  }, [communities, communitySearch]);

  const computedCssFilter = useMemo(() => {
    if (
      brightness === 100 &&
      contrast === 100 &&
      saturate === 100 &&
      sepia === 0
    ) {
      return "none";
    }
    return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) sepia(${sepia}%)`;
  }, [brightness, contrast, saturate, sepia]);

  const handleSelectFilterPreset = (preset: FilterPreset) => {
    setSelectedPresetId(preset.id);
    setBrightness(preset.brightness);
    setContrast(preset.contrast);
    setSaturate(preset.saturate);
    setSepia(preset.sepia);
  };

  const handleResetFilters = () => {
    handleSelectFilterPreset(FILTER_PRESETS[0]);
  };

  // Bake current CSS filter into the active image slide and re-upload so the filter is saved on server
  const handleBakeFilterToActiveImage = useCallback(async () => {
    const activeItem = mediaItems[activeSlideIdx];
    if (!activeItem || activeItem.isVideo || computedCssFilter === "none") return;

    setBakingFilter(true);
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Görsel işlenemedi"));
        img.src = activeItem.previewUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width || 1080;
      canvas.height = img.naturalHeight || img.height || 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas başlatılamadı");

      ctx.filter = computedCssFilter;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Görsel dönüştürülemedi");

      const bakedFile = new File(
        [blob],
        `studio_${Date.now()}.jpg`,
        { type: "image/jpeg" }
      );

      removeMediaItem(activeItem.id);
      await addMediaFiles([bakedFile]);
      handleResetFilters();
      toast.success("Görsel filtresi ve renk ayarları fotoğrafa uygulandı.");
    } catch (err: any) {
      toast.error(err?.message || "Filtre uygulanırken hata oluştu.");
    } finally {
      setBakingFilter(false);
    }
  }, [
    mediaItems,
    activeSlideIdx,
    computedCssFilter,
    removeMediaItem,
    addMediaFiles,
  ]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addMediaFiles(Array.from(e.target.files));
      setStageMode("media");
      e.target.value = "";
    }
  };

  const handleDropFiles = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const validFiles = Array.from(e.dataTransfer.files).filter(
        (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
      );
      if (validFiles.length > 0) {
        addMediaFiles(validFiles);
        setStageMode("media");
      } else {
        toast.error("Lütfen geçerli bir fotoğraf veya video dosyası sürükleyin.");
      }
    }
  };

  const handleAddTag = (rawTag: string) => {
    const cleaned = rawTag
      .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "")
      .toLowerCase();
    if (!cleaned) return;
    if (tags.includes(cleaned)) {
      setTags(tags.filter((t) => t !== cleaned));
      return;
    }
    if (tags.length >= 15) {
      toast.error("En fazla 15 konu etiketi ekleyebilirsiniz.");
      return;
    }
    setTags([...tags, cleaned]);
  };

  const handleTagFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newTagInput.trim()) {
      handleAddTag(newTagInput.trim());
    }
    setNewTagInput("");
    setShowTagInput(false);
  };

  const insertIntoCaption = (snippet: string) => {
    setContent((prev) => {
      const next = prev ? `${prev}${prev.endsWith(" ") || prev.endsWith("\n") ? "" : " "}${snippet}` : snippet;
      return next.slice(0, 2000);
    });
    setTimeout(() => captionInputRef.current?.focus(), 40);
  };

  const handleSaveDraft = () => {
    try {
      const payload = {
        content,
        postType,
        visibility,
        contentWarning,
        pollOptions,
        tags,
        locationText,
        selectedCommunityId,
        projectTitle,
        projectTechStack,
        projectLink,
        showProjectCard,
        aspectRatio,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem("gencsosyal_studio_post_draft", JSON.stringify(payload));
      setHasSavedDraft(true);
      toast.success("Gönderi taslağınız stüdyoya kaydedildi.");
    } catch {
      toast.error("Taslak kaydedilemedi.");
    }
  };

  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem("gencsosyal_studio_post_draft");
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.content !== undefined) setContent(d.content);
      if (d.postType) setPostType(d.postType);
      if (d.visibility) setVisibility(d.visibility);
      if (d.contentWarning !== undefined) setContentWarning(d.contentWarning);
      if (Array.isArray(d.pollOptions)) setPollOptions(d.pollOptions);
      if (Array.isArray(d.tags)) setTags(d.tags);
      if (d.locationText !== undefined) setLocationText(d.locationText);
      if (d.selectedCommunityId !== undefined) setSelectedCommunityId(d.selectedCommunityId);
      if (d.projectTitle !== undefined) setProjectTitle(d.projectTitle);
      if (d.projectTechStack !== undefined) setProjectTechStack(d.projectTechStack);
      if (d.projectLink !== undefined) setProjectLink(d.projectLink);
      if (d.showProjectCard !== undefined) setShowProjectCard(Boolean(d.showProjectCard));
      if (d.aspectRatio) setAspectRatio(d.aspectRatio);
      toast.success("Kayıtlı taslağınız geri yüklendi.");
    } catch {
      toast.error("Taslak yüklenirken bir hata oluştu.");
    }
  };

  // Build final formatted content combining caption, project card metadata, location, tagged people, and hashtags
  const buildFinalPostContent = useCallback(() => {
    const parts: string[] = [];

    if (content.trim()) {
      parts.push(content.trim());
    }

    // Structured Project Card block if enabled
    if (showProjectCard && projectTitle.trim()) {
      const projLines: string[] = [`🚀 Proje: ${projectTitle.trim()}`];
      if (projectTechStack.trim()) {
        projLines.push(`🛠️ Teknolojiler: ${projectTechStack.trim()}`);
      }
      if (projectLink.trim()) {
        projLines.push(`🔗 Bağlantı: ${projectLink.trim()}`);
      }
      parts.push(projLines.join("\n"));
    }

    // Location & Tagged People line
    const metaBadges: string[] = [];
    if (locationText.trim()) {
      metaBadges.push(`📍 ${locationText.trim()}`);
    }
    if (taggedPeople.length > 0) {
      metaBadges.push(
        `👥 ${taggedPeople.map((p) => `@${p.username}`).join(" ")}`
      );
    }
    if (metaBadges.length > 0) {
      parts.push(metaBadges.join(" · "));
    }

    // Ensure selected hashtag chips that aren't already in caption are appended
    const combinedSoFar = parts.join("\n\n");
    const missingTags = tags.filter(
      (t) => !new RegExp(`#${t}\\b`, "i").test(combinedSoFar)
    );
    if (missingTags.length > 0) {
      parts.push(missingTags.map((t) => `#${t}`).join(" "));
    }

    return parts.join("\n\n").slice(0, 2000);
  }, [
    content,
    showProjectCard,
    projectTitle,
    projectTechStack,
    projectLink,
    locationText,
    taggedPeople,
    tags,
  ]);

  const finalCompiledContent = useMemo(
    () => buildFinalPostContent(),
    [buildFinalPostContent]
  );

  const isFormValid = useMemo(() => {
    if (submitting || isMediaUploading) return false;
    if (finalCompiledContent.length > 2000) return false;
    if (mediaItems.length > 0 && completedMedia.length !== mediaItems.length) {
      return false;
    }
    if (postType === "POLL") {
      const validPollOpts = pollOptions.filter((o) => o.trim().length > 0);
      return finalCompiledContent.trim().length > 0 && validPollOpts.length >= 2;
    }
    if (postType === "SENSITIVE") {
      return (
        contentWarning.trim().length > 0 &&
        (finalCompiledContent.trim().length > 0 ||
          completedMedia.length > 0 ||
          Boolean(activeQuoteId))
      );
    }
    return (
      finalCompiledContent.trim().length > 0 ||
      completedMedia.length > 0 ||
      Boolean(activeQuoteId)
    );
  }, [
    submitting,
    isMediaUploading,
    finalCompiledContent,
    mediaItems.length,
    completedMedia.length,
    postType,
    pollOptions,
    contentWarning,
    activeQuoteId,
  ]);

  const handlePublishPost = async () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (!isFormValid) return;

    setSubmitting(true);
    try {
      // If user left an unbaked filter on an image slide, bake it automatically or proceed
      const filteredPollOptions =
        postType === "POLL"
          ? pollOptions.map((o) => o.trim()).filter(Boolean)
          : undefined;

      const res = await fetchApi("/posts", {
        method: "POST",
        data: {
          content: finalCompiledContent,
          visibility,
          media: completedMedia,
          communityId: selectedCommunityId,
          collaboratorId: selectedCollaborator?.id,
          postType,
          contentWarning:
            postType === "SENSITIVE" ? contentWarning.trim() : undefined,
          pollOptions: filteredPollOptions,
          quotedPostId: activeQuoteId,
        },
      });

      const json = await res.json();
      if (json.success) {
        try {
          localStorage.removeItem("gencsosyal_studio_post_draft");
        } catch {}
        window.dispatchEvent(new Event("refreshOnboarding"));
        toast.success("Gönderiniz başarıyla paylaşıldı!");
        if (selectedCommunity?.slug) {
          navigate(`/communities/${selectedCommunity.slug}`);
        } else {
          navigate("/");
        }
      } else {
        toast.error(json.error?.message || "Gönderi paylaşılamadı.");
      }
    } catch (e: any) {
      toast.error(e?.message || "Bağlantı hatası oluştu.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeMediaItem = mediaItems[activeSlideIdx] || null;
  const activeVisibilityMeta =
    VISIBILITY_OPTIONS.find((v) => v.id === visibility) || VISIBILITY_OPTIONS[0];
  const ActiveVisibilityIcon = activeVisibilityMeta.icon;
  const charsRemaining = 2000 - finalCompiledContent.length;

  const aspectContainerClass =
    aspectRatio === "1:1"
      ? "aspect-square max-h-[520px]"
      : aspectRatio === "4:5"
      ? "aspect-[4/5] max-h-[560px]"
      : aspectRatio === "16:9"
      ? "aspect-video max-h-[460px]"
      : "min-h-[380px] max-h-[560px]";

  return (
    <div className="min-h-[calc(100vh-64px)] w-full pb-28">
      <input
        ref={fileInputRef}
        type="file"
        hidden
        multiple
        accept="image/*,video/*"
        onChange={handleFileInputChange}
      />

      {/* =================================================================
          1. STUDIO TOP COMMAND BAR
         ================================================================= */}
      <header className="sticky top-0 md:top-[64px] z-30 bg-[var(--md-sys-color-surface)]/95 backdrop-blur-xl border-b border-[var(--lg-border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Back & Studio Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
              aria-label="Geri dön"
              className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                  Yeni Gönderi Oluştur
                </h1>
                {selectedCommunity && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)]">
                    · c/{selectedCommunity.slug}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate hidden sm:block">
                Görsel karusel, filtre stüdyosu, ortak üretici, konum ve topluluk etiketleme
              </p>
            </div>
          </div>

          {/* Center: Studio Stage Switcher */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
            <button
              type="button"
              onClick={() => setStageMode("media")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                stageMode === "media"
                  ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>1. Medya &amp; Karusel ({mediaItems.length}/4)</span>
            </button>
            <button
              type="button"
              onClick={() => setStageMode("filter")}
              disabled={mediaItems.length === 0}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed",
                stageMode === "filter"
                  ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>2. Filtre &amp; Kadraj</span>
            </button>
            <button
              type="button"
              onClick={() => setStageMode("preview")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                stageMode === "preview"
                  ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>3. Akış Önizlemesi</span>
            </button>
          </div>

          {/* Right: Draft & Primary Share Action */}
          <div className="flex items-center gap-2 shrink-0">
            {hasSavedDraft && !content && (
              <button
                type="button"
                onClick={handleRestoreDraft}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                <span>Taslağı Yükle</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              <BookmarkCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              <span className="hidden sm:inline">Taslak Kaydet</span>
            </button>

            <button
              type="button"
              disabled={!isFormValid}
              onClick={handlePublishPost}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm cursor-pointer"
            >
              {submitting || isMediaUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {isMediaUploading
                  ? "Yükleniyor..."
                  : submitting
                  ? "Paylaşılıyor..."
                  : "Paylaş"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* =================================================================
          2. MAIN 2-COLUMN VISUAL STUDIO WORKSPACE
         ================================================================= */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5">
        {/* Mobile Stage Switcher */}
        <div className="flex md:hidden items-center gap-1 p-1 mb-4 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
          <button
            type="button"
            onClick={() => setStageMode("media")}
            className={cn(
              "flex-1 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
              stageMode === "media"
                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                : "text-[var(--md-sys-color-on-surface-variant)]"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Medya ({mediaItems.length}/4)</span>
          </button>
          <button
            type="button"
            onClick={() => setStageMode("filter")}
            disabled={mediaItems.length === 0}
            className={cn(
              "flex-1 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40",
              stageMode === "filter"
                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                : "text-[var(--md-sys-color-on-surface-variant)]"
            )}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Filtre &amp; Kadraj</span>
          </button>
          <button
            type="button"
            onClick={() => setStageMode("preview")}
            className={cn(
              "flex-1 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
              stageMode === "preview"
                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                : "text-[var(--md-sys-color-on-surface-variant)]"
            )}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Önizleme</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* =============================================================
              LEFT COLUMN (7 COLS): VISUAL CANVAS, CAROUSEL & FILTER STUDIO
             ============================================================= */}
          <div className="lg:col-span-7 space-y-4">
            {/* A. LIVE FEED PREVIEW MODE */}
            {stageMode === "preview" ? (
              <section className="m3-card rounded-[26px] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[var(--lg-border)]">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <h2 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Canlı Gönderi Kartı Önizlemesi
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStageMode("media")}
                    className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                  >
                    Stüdyo Sahnesine Dön
                  </button>
                </div>

                {/* Simulated Feed Post Card */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] overflow-hidden">
                  {/* Card Author Header */}
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        url={user?.avatarUrl}
                        name={user?.displayName || user?.username || "G"}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            {user?.displayName || user?.username}
                          </span>
                          {user?.isVerified && (
                            <VerifiedBadge
                              iconClassName="w-3.5 h-3.5"
                              withModal={false}
                            />
                          )}
                          {selectedCollaborator && (
                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                              ve{" "}
                              <strong className="text-[var(--md-sys-color-on-surface)]">
                                @{selectedCollaborator.username}
                              </strong>{" "}
                              ile
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                          <span>@{user?.username}</span>
                          {selectedCommunity && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-[var(--md-sys-color-primary)]">
                                c/{selectedCommunity.slug}
                              </span>
                            </>
                          )}
                          {locationText && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {locationText}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      Şimdi
                    </span>
                  </div>

                  {/* Sensitive Warning Shield if active */}
                  {postType === "SENSITIVE" && contentWarning && (
                    <div className="mx-4 mb-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>Hassas İçerik Uyarısı: {contentWarning}</span>
                    </div>
                  )}

                  {/* Media Carousel in Preview */}
                  {mediaItems.length > 0 && activeMediaItem && (
                    <div className="relative bg-black flex items-center justify-center overflow-hidden max-h-[440px]">
                      {activeMediaItem.isVideo ? (
                        <video
                          src={activeMediaItem.previewUrl}
                          controls
                          className="w-full max-h-[440px] object-contain"
                        />
                      ) : (
                        <img
                          src={activeMediaItem.previewUrl}
                          alt={
                            altTexts[activeMediaItem.id] ||
                            "Gönderi görseli önizlemesi"
                          }
                          style={{ filter: computedCssFilter }}
                          className={cn(
                            "w-full max-h-[440px] transition-all",
                            objectFitMode === "cover"
                              ? "object-cover"
                              : "object-contain"
                          )}
                        />
                      )}
                      {mediaItems.length > 1 && (
                        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-bold tabular-nums">
                          {activeSlideIdx + 1} / {mediaItems.length}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Caption & Poll Preview */}
                  <div className="p-4 space-y-3">
                    {finalCompiledContent ? (
                      <p className="text-sm text-[var(--md-sys-color-on-surface)] whitespace-pre-wrap leading-relaxed">
                        {finalCompiledContent}
                      </p>
                    ) : (
                      <p className="text-sm italic text-[var(--md-sys-color-on-surface-variant)]">
                        Henüz açıklama metni girilmedi...
                      </p>
                    )}

                    {postType === "POLL" && (
                      <div className="space-y-2 pt-2">
                        {pollOptions
                          .filter((o) => o.trim())
                          .map((opt, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                            >
                              <span>{opt}</span>
                              <span className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                                %0
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              /* B. VISUAL MEDIA & CAROUSEL STAGE */
              <section className="m3-card rounded-[26px] overflow-hidden">
                {/* Stage Top Toolbar: Aspect Ratio, Fit Mode & People Tagging */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] flex flex-wrap items-center justify-between gap-2">
                  {/* Aspect Ratio Selector */}
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mr-1.5 hidden sm:inline">
                      Kadraj:
                    </span>
                    {(
                      [
                        { id: "1:1", label: "1:1 Kare" },
                        { id: "4:5", label: "4:5 Portre" },
                        { id: "16:9", label: "16:9 Geniş" },
                        { id: "original", label: "Serbest" },
                      ] as { id: AspectRatioOption; label: string }[]
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setAspectRatio(r.id)}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                          aspectRatio === r.id
                            ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                            : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)]"
                        )}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>

                  {/* Right Stage Tools */}
                  <div className="flex items-center gap-1.5">
                    {mediaItems.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setObjectFitMode((m) =>
                              m === "cover" ? "contain" : "cover"
                            )
                          }
                          title="Sığdır / Doldur"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
                        >
                          {objectFitMode === "cover" ? (
                            <>
                              <Minimize2 className="w-3.5 h-3.5" />
                              <span>Sığdır</span>
                            </>
                          ) : (
                            <>
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>Doldur</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setShowPeopleTagInput(!showPeopleTagInput)
                          }
                          className={cn(
                            "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors",
                            showPeopleTagInput || taggedPeople.length > 0
                              ? "bg-blue-500/12 text-[var(--md-sys-color-primary)] border-blue-500/30"
                              : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--lg-border)]"
                          )}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>
                            Kişi Etiketle
                            {taggedPeople.length > 0
                              ? ` (${taggedPeople.length})`
                              : ""}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* People Tagging Overlay Drawer */}
                <AnimatePresence>
                  {showPeopleTagInput && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="px-4 py-3 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--lg-border)] space-y-2.5 overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          Görselde Yer Alan Kişileri Etiketle
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPeopleTagInput(false)}
                          className="text-xs text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                        >
                          Kapat
                        </button>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)]" />
                        <input
                          type="text"
                          value={peopleSearchQuery}
                          onChange={(e) => setPeopleSearchQuery(e.target.value)}
                          placeholder="Kullanıcı adı ara (@kullanici)..."
                          className="liquid-glass-input w-full pl-8 pr-3 py-2 rounded-xl text-xs text-[var(--md-sys-color-on-surface)]"
                        />
                      </div>

                      {peopleSearchResults.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {peopleSearchResults.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setTaggedPeople((prev) => [
                                  ...prev,
                                  {
                                    id: u.id,
                                    username: u.username,
                                    displayName: u.displayName,
                                    avatarUrl: u.avatarUrl,
                                  },
                                ]);
                                setPeopleSearchQuery("");
                                setPeopleSearchResults([]);
                              }}
                              className="p-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center gap-2 text-left cursor-pointer"
                            >
                              <Avatar
                                url={u.avatarUrl}
                                name={u.displayName || u.username}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                  {u.displayName || u.username}
                                </div>
                                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                  @{u.username}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {taggedPeople.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {taggedPeople.map((tp) => (
                            <span
                              key={tp.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/12 text-[var(--md-sys-color-primary)] border border-blue-500/25 text-xs font-semibold"
                            >
                              <span>@{tp.username}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setTaggedPeople((prev) =>
                                    prev.filter((p) => p.id !== tp.id)
                                  )
                                }
                                className="hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Main Visual Canvas / Dropzone */}
                {mediaItems.length === 0 ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingOver(true);
                    }}
                    onDragLeave={() => setIsDraggingOver(false)}
                    onDrop={handleDropFiles}
                    className={cn(
                      "p-8 sm:p-12 flex flex-col items-center justify-center text-center transition-all min-h-[420px]",
                      isDraggingOver
                        ? "bg-blue-500/10 border-2 border-dashed border-[var(--md-sys-color-primary)]"
                        : "bg-[var(--md-sys-color-surface-container-low)]"
                    )}
                  >
                    <div className="w-16 h-16 rounded-2xl bg-blue-500/12 border border-blue-500/25 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-4">
                      <ImageIcon className="w-8 h-8" />
                    </div>

                    <h2 className="text-lg sm:text-xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                      Fotoğraf ve Videoları Buraya Sürükleyin
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-md mt-1.5 leading-relaxed">
                      4 adede kadar yüksek çözünürlüklü fotoğraf veya video
                      karuseli oluşturun, kadrajı ayarlayın ve stüdyo filtreleri
                      uygulayın. Panodan{" "}
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        Ctrl+V
                      </strong>{" "}
                      ile doğrudan görsel yapıştırabilirsiniz.
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Bilgisayardan veya Cihazdan Seç</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setStageMode("preview")}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                        <span>Metin / Anket Önizlemesi</span>
                      </button>
                    </div>

                    {/* Quick Studio Mode Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-lg mt-8 pt-6 border-t border-[var(--lg-border)] text-left">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors cursor-pointer"
                      >
                        <Layers className="w-4 h-4 text-[var(--md-sys-color-primary)] mb-1.5" />
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          Çoklu Karusel
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          4 kareye kadar kaydırmalı albüm
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowProjectCard(true);
                          setOpenAccordion("project");
                        }}
                        className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors cursor-pointer"
                      >
                        <Code2 className="w-4 h-4 text-[var(--md-sys-color-primary)] mb-1.5" />
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          Proje &amp; Kod Vitrini
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          GitHub, demo ve teknoloji kartı
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPostType("POLL");
                          captionInputRef.current?.focus();
                        }}
                        className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors cursor-pointer"
                      >
                        <ListOrdered className="w-4 h-4 text-[var(--md-sys-color-primary)] mb-1.5" />
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          Topluluk Anketi
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          6 seçeneğe kadar canlı oylama
                        </p>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Active Slide Stage & Filmstrip */
                  <div className="space-y-0">
                    <div
                      className={cn(
                        "relative w-full bg-neutral-950 flex items-center justify-center overflow-hidden mx-auto",
                        aspectContainerClass
                      )}
                    >
                      {activeMediaItem && (
                        <>
                          {activeMediaItem.isVideo ? (
                            <video
                              src={activeMediaItem.previewUrl}
                              controls
                              className={cn(
                                "w-full h-full",
                                objectFitMode === "cover"
                                  ? "object-cover"
                                  : "object-contain"
                              )}
                            />
                          ) : (
                            <img
                              src={activeMediaItem.previewUrl}
                              alt={
                                altTexts[activeMediaItem.id] ||
                                `Kare ${activeSlideIdx + 1}`
                              }
                              style={{ filter: computedCssFilter }}
                              className={cn(
                                "w-full h-full transition-all duration-200",
                                objectFitMode === "cover"
                                  ? "object-cover"
                                  : "object-contain"
                              )}
                            />
                          )}

                          {/* Upload Progress / Status Overlay */}
                          {activeMediaItem.phase !== "completed" && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-white text-center">
                              {activeMediaItem.phase === "error" ? (
                                <div className="space-y-2">
                                  <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
                                  <p className="text-xs font-bold">
                                    {activeMediaItem.error ||
                                      "Yükleme başarısız oldu"}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      retryMediaItem(activeMediaItem.id)
                                    }
                                    className="px-3.5 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-bold cursor-pointer"
                                  >
                                    Tekrar Dene
                                  </button>
                                </div>
                              ) : (
                                <div className="space-y-2 w-48">
                                  <Loader2 className="w-7 h-7 animate-spin mx-auto text-blue-400" />
                                  <div className="text-xs font-bold">
                                    {activeMediaItem.statusMessage ||
                                      "Yükleniyor..."}{" "}
                                    (%{Math.round(activeMediaItem.progress || 0)})
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                                    <div
                                      className="h-full bg-blue-500 transition-all"
                                      style={{
                                        width: `${Math.round(
                                          activeMediaItem.progress || 0
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Tagged People Badges on Image */}
                          {taggedPeople.length > 0 && (
                            <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5 max-w-[80%]">
                              {taggedPeople.map((tp) => (
                                <span
                                  key={tp.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-semibold backdrop-blur-md"
                                >
                                  <Users className="w-3 h-3 text-blue-400" />
                                  @{tp.username}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Prev / Next Carousel Arrows */}
                          {mediaItems.length > 1 && (
                            <>
                              <button
                                type="button"
                                disabled={activeSlideIdx === 0}
                                onClick={() =>
                                  setActiveSlideIdx((i) => Math.max(0, i - 1))
                                }
                                aria-label="Önceki kare"
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center disabled:opacity-30 transition-opacity cursor-pointer"
                              >
                                <ChevronLeft className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  activeSlideIdx === mediaItems.length - 1
                                }
                                onClick={() =>
                                  setActiveSlideIdx((i) =>
                                    Math.min(mediaItems.length - 1, i + 1)
                                  )
                                }
                                aria-label="Sonraki kare"
                                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center disabled:opacity-30 transition-opacity cursor-pointer"
                              >
                                <ChevronRight className="w-5 h-5" />
                              </button>
                            </>
                          )}

                          {/* Top-Right Slide Badge & Remove Button */}
                          <div className="absolute top-3 right-3 flex items-center gap-2">
                            <span className="px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-bold tabular-nums backdrop-blur-md">
                              {activeSlideIdx + 1} / {mediaItems.length}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeMediaItem(activeMediaItem.id)}
                              aria-label="Bu kareyi kaldır"
                              className="w-8 h-8 rounded-lg bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Carousel Filmstrip Bar (Reorder, Switch & Add More Slides) */}
                    <div className="p-3.5 sm:p-4 bg-[var(--md-sys-color-surface-container)] border-t border-[var(--lg-border)] flex items-center justify-between gap-3 overflow-x-auto">
                      <div className="flex items-center gap-2.5">
                        {mediaItems.map((item, idx) => {
                          const isSelected = idx === activeSlideIdx;
                          return (
                            <div
                              key={item.id}
                              className={cn(
                                "relative group w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer",
                                isSelected
                                  ? "border-[var(--md-sys-color-primary)] ring-2 ring-[var(--md-sys-color-primary)]/30"
                                  : "border-[var(--lg-border)] opacity-75 hover:opacity-100"
                              )}
                              onClick={() => setActiveSlideIdx(idx)}
                            >
                              {item.isVideo ? (
                                <div className="w-full h-full bg-slate-900 flex items-center justify-center text-white">
                                  <Film className="w-5 h-5" />
                                </div>
                              ) : (
                                <img
                                  src={item.previewUrl}
                                  alt={`Kare ${idx + 1}`}
                                  style={{ filter: computedCssFilter }}
                                  className="w-full h-full object-cover"
                                />
                              )}

                              {/* Reorder Left/Right Mini Controls */}
                              {mediaItems.length > 1 && isSelected && (
                                <div className="absolute inset-x-0 bottom-0 bg-black/75 flex items-center justify-between px-1 py-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      reorderItems(idx, idx - 1);
                                      setActiveSlideIdx(idx - 1);
                                    }}
                                    className="text-white disabled:opacity-30 cursor-pointer"
                                    title="Sola taşı"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                  <span className="text-[9px] font-bold text-white tabular-nums">
                                    #{idx + 1}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={idx === mediaItems.length - 1}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      reorderItems(idx, idx + 1);
                                      setActiveSlideIdx(idx + 1);
                                    }}
                                    className="text-white disabled:opacity-30 cursor-pointer"
                                    title="Sağa taşı"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {mediaItems.length < 4 && (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-16 h-16 rounded-xl border-2 border-dashed border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)] flex flex-col items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition-colors shrink-0 cursor-pointer"
                          >
                            <Plus className="w-5 h-5" />
                            <span className="text-[10px] font-bold mt-0.5">
                              Ekle
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setStageMode(
                              stageMode === "filter" ? "media" : "filter"
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer",
                            stageMode === "filter"
                              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                              : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--lg-border)]"
                          )}
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Filtre &amp; Renk</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* C. FILTER & COLOR GRADING STUDIO DRAWER */}
            <AnimatePresence>
              {mediaItems.length > 0 &&
                activeMediaItem &&
                !activeMediaItem.isVideo &&
                (stageMode === "filter" || computedCssFilter !== "none") && (
                  <motion.section
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="m3-card rounded-[24px] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Wand2 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                          Görsel Filtre ve Tonlama Stüdyosu
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        {computedCssFilter !== "none" && (
                          <>
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                            >
                              Sıfırla
                            </button>
                            <button
                              type="button"
                              disabled={bakingFilter}
                              onClick={handleBakeFilterToActiveImage}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {bakingFilter ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Filtreyi Fotoğrafa İşle</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Filter Presets Row */}
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {FILTER_PRESETS.map((preset) => {
                        const active = selectedPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectFilterPreset(preset)}
                            className={cn(
                              "p-1.5 rounded-xl border text-center transition-all cursor-pointer",
                              active
                                ? "border-[var(--md-sys-color-primary)] bg-blue-500/10"
                                : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:border-[var(--md-sys-color-primary)]/40"
                            )}
                          >
                            <div className="w-full aspect-square rounded-lg overflow-hidden bg-slate-900 mb-1">
                              <img
                                src={activeMediaItem.previewUrl}
                                alt={preset.name}
                                style={{ filter: preset.cssFilter }}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <span className="block text-[10.5px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Fine-Tuning Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[var(--lg-border)]">
                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Parlaklık
                          </span>
                          <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            %{brightness}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={60}
                          max={140}
                          value={brightness}
                          onChange={(e) => {
                            setSelectedPresetId("custom");
                            setBrightness(Number(e.target.value));
                          }}
                          className="w-full accent-[var(--md-sys-color-primary)] cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Kontrast
                          </span>
                          <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            %{contrast}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={60}
                          max={150}
                          value={contrast}
                          onChange={(e) => {
                            setSelectedPresetId("custom");
                            setContrast(Number(e.target.value));
                          }}
                          className="w-full accent-[var(--md-sys-color-primary)] cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Doygunluk
                          </span>
                          <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            %{saturate}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={180}
                          value={saturate}
                          onChange={(e) => {
                            setSelectedPresetId("custom");
                            setSaturate(Number(e.target.value));
                          }}
                          className="w-full accent-[var(--md-sys-color-primary)] cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Sıcaklık (Sepya)
                          </span>
                          <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            %{sepia}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={60}
                          value={sepia}
                          onChange={(e) => {
                            setSelectedPresetId("custom");
                            setSepia(Number(e.target.value));
                          }}
                          className="w-full accent-[var(--md-sys-color-primary)] cursor-pointer"
                        />
                      </div>
                    </div>
                  </motion.section>
                )}
            </AnimatePresence>
          </div>

          {/* =============================================================
              RIGHT COLUMN (5 COLS): DETAILS, CAPTION & SETTINGS ACCORDIONS
             ============================================================= */}
          <div className="lg:col-span-5 space-y-4">
            {/* 1. AUTHOR & CAPTION STUDIO CARD */}
            <section className="m3-card rounded-[26px] p-5 space-y-4">
              {/* Author & Format Row */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--lg-border)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    url={user?.avatarUrl}
                    name={user?.displayName || user?.username || "G"}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {user?.displayName || user?.username}
                      </span>
                      {user?.isVerified && (
                        <VerifiedBadge
                          iconClassName="w-3.5 h-3.5"
                          withModal={false}
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                      @{user?.username}
                      {selectedCollaborator
                        ? ` + @${selectedCollaborator.username}`
                        : ""}
                    </div>
                  </div>
                </div>

                {/* Post Format Segmented Switch */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                  <button
                    type="button"
                    onClick={() => setPostType("NORMAL")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                      postType === "NORMAL"
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    Standart
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostType("POLL")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                      postType === "POLL"
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    Anket
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostType("SENSITIVE")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                      postType === "SENSITIVE"
                        ? "bg-amber-600 text-white"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    Spoiler
                  </button>
                </div>
              </div>

              {/* Sensitive Warning Input */}
              {postType === "SENSITIVE" && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Spoiler / Hassas İçerik Kalkanı Başlığı</span>
                  </div>
                  <input
                    type="text"
                    value={contentWarning}
                    onChange={(e) => setContentWarning(e.target.value)}
                    placeholder="Örn: Spoiler, Yarışma Çözümü, Hassas Konu..."
                    maxLength={100}
                    className="liquid-glass-input w-full px-3 py-2 rounded-xl text-xs text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
              )}

              {/* Caption Textarea */}
              <div className="relative">
                <textarea
                  ref={captionInputRef}
                  rows={5}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && isFormValid) {
                      e.preventDefault();
                      handlePublishPost();
                    }
                  }}
                  placeholder={
                    postType === "POLL"
                      ? "Anket sorunuzu ve detaylarını yazın..."
                      : "Açıklama yazın, hikayenizi anlatın, @kişi veya #etiket ekleyin..."
                  }
                  className="w-full bg-transparent resize-none outline-none text-sm sm:text-[15px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] leading-relaxed min-h-[120px]"
                />
                <MentionAutocomplete
                  text={content}
                  onSelect={setContent}
                  inputRef={captionInputRef as any}
                />
              </div>

              {/* Quick Emoji & Snippet Formatting Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--lg-border)]">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => insertIntoCaption(emoji)}
                      className="w-7 h-7 rounded-lg hover:bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-sm transition-transform active:scale-90 cursor-pointer shrink-0"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => insertIntoCaption("@")}
                    className="px-2 py-1 rounded-lg bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                  >
                    @Bahset
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertIntoCaption("\n```kod\n// Kodunuzu buraya yazın\n```\n")
                    }
                    className="px-2 py-1 rounded-lg bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                  >
                    Kod
                  </button>
                  <span
                    className={cn(
                      "text-xs font-mono tabular-nums",
                      charsRemaining < 0
                        ? "text-rose-500 font-bold"
                        : charsRemaining < 150
                        ? "text-amber-500 font-semibold"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    {finalCompiledContent.length}/2000
                  </span>
                </div>
              </div>

              {/* Poll Options Builder if postType === "POLL" */}
              {postType === "POLL" && (
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Anket Seçenekleri ({pollOptions.length}/6)
                    </span>
                  </div>
                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const next = [...pollOptions];
                          next[idx] = e.target.value;
                          setPollOptions(next);
                        }}
                        placeholder={`${idx + 1}. Seçenek`}
                        maxLength={80}
                        className="liquid-glass-input flex-1 px-3 py-2 rounded-xl text-xs text-[var(--md-sys-color-on-surface)]"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptions(
                              pollOptions.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-2 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 6 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions([...pollOptions, ""])}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer pt-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Seçenek Ekle</span>
                    </button>
                  )}
                </div>
              )}

              {/*Quoted Post Preview if quoting */}
              {activeQuoteId && quotedPost && (
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Alıntılanan Gönderi (@{quotedPost.user?.username})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuoteId(undefined);
                        setQuotedPost(null);
                        const next = new URLSearchParams(searchParams);
                        next.delete("quoteId");
                        setSearchParams(next, { replace: true });
                      }}
                      className="text-xs text-rose-500 hover:underline cursor-pointer"
                    >
                      Kaldır
                    </button>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2">
                    {quotedPost.content}
                  </p>
                </div>
              )}

              {/* Topic & Hashtag Builder */}
              <div className="pt-3 border-t border-[var(--lg-border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                    Konu Etiketleri
                  </span>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    {tags.length}/15 seçili
                  </span>
                </div>

                {/* Selected + Suggested Tags */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleAddTag(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer"
                    >
                      <span>#{t}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}

                  {showTagInput ? (
                    <form
                      onSubmit={handleTagFormSubmit}
                      className="inline-flex items-center"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onBlur={() => setShowTagInput(false)}
                        placeholder="etiket..."
                        className="px-2.5 py-1 rounded-lg border border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] outline-none w-28"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowTagInput(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Özel Etiket</span>
                    </button>
                  )}
                </div>

                {/* Quick Suggested Ecosystem Tags */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {SUGGESTED_TAGS.filter((st) => !tags.includes(st)).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleAddTag(st)}
                        className="px-2 py-0.5 rounded-md bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] shrink-0 cursor-pointer"
                      >
                        +#{st}
                      </button>
                    )
                  )}
                </div>
              </div>
            </section>

            {/* 2. STUDIO SETTINGS & METADATA ACCORDION LIST */}
            <section className="m3-card rounded-[26px] divide-y divide-[var(--lg-border)] overflow-hidden">
              {/* Row 1: Community Association (Toplulukta Paylaş) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(
                      openAccordion === "community" ? null : "community"
                    )
                  }
                  className="w-full p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-[var(--md-sys-color-primary)] shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        Toplulukla İlişkilendir
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {selectedCommunity
                          ? `${selectedCommunity.name} (c/${selectedCommunity.slug})`
                          : "Genel Akış (Tüm takipçiler ve keşfet)"}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform shrink-0",
                      openAccordion === "community" && "rotate-180"
                    )}
                  />
                </button>

                {openAccordion === "community" && (
                  <div className="px-4 pb-4 pt-1 bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)]" />
                      <input
                        type="text"
                        value={communitySearch}
                        onChange={(e) => setCommunitySearch(e.target.value)}
                        placeholder="Topluluk ara (c/yazilim, yapay zeka)..."
                        className="liquid-glass-input w-full pl-8 pr-3 py-2 rounded-xl text-xs"
                      />
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCommunityId(undefined);
                          setOpenAccordion(null);
                        }}
                        className={cn(
                          "w-full p-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-semibold cursor-pointer",
                          !selectedCommunityId
                            ? "border-[var(--md-sys-color-primary)] bg-blue-500/10 text-[var(--md-sys-color-primary)]"
                            : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]"
                        )}
                      >
                        <span>Genel Akış (Topluluk Seçilmedi)</span>
                        {!selectedCommunityId && <Check className="w-3.5 h-3.5" />}
                      </button>

                      {filteredCommunities.map((c) => {
                        const active = selectedCommunityId === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedCommunityId(c.id);
                              setOpenAccordion(null);
                            }}
                            className={cn(
                              "w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer",
                              active
                                ? "border-[var(--md-sys-color-primary)] bg-blue-500/10 text-[var(--md-sys-color-primary)] font-bold"
                                : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            <div className="min-w-0">
                              <div className="font-bold truncate">{c.name}</div>
                              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                c/{c.slug} · {c.memberCount || 0} üye
                              </div>
                            </div>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Row 2: Collaborator (Ortak Üretici Davet Et) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(
                      openAccordion === "collab" ? null : "collab"
                    )
                  }
                  className="w-full p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        Ortak Üretici Davet Et (Collab)
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {selectedCollaborator
                          ? `@${selectedCollaborator.username} (${
                              selectedCollaborator.displayName || "Ortak Üretici"
                            })`
                          : "Gönderiyi bir takım arkadaşınla ortak yayınla"}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform shrink-0",
                      openAccordion === "collab" && "rotate-180"
                    )}
                  />
                </button>

                {openAccordion === "collab" && (
                  <div className="px-4 pb-4 pt-1 bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
                    {selectedCollaborator ? (
                      <div className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            url={selectedCollaborator.avatarUrl}
                            name={
                              selectedCollaborator.displayName ||
                              selectedCollaborator.username
                            }
                            size="sm"
                          />
                          <div>
                            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                              {selectedCollaborator.displayName ||
                                selectedCollaborator.username}
                            </div>
                            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                              @{selectedCollaborator.username}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCollaborator(null)}
                          className="text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Kaldır
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)]" />
                          <input
                            type="text"
                            value={collabQuery}
                            onChange={(e) => setCollabQuery(e.target.value)}
                            placeholder="Ortak üretici kullanıcı adı ara..."
                            className="liquid-glass-input w-full pl-8 pr-3 py-2 rounded-xl text-xs"
                          />
                        </div>
                        {searchingCollab && (
                          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Kullanıcılar aranıyor...</span>
                          </div>
                        )}
                        {collabResults.length > 0 && (
                          <div className="space-y-1.5">
                            {collabResults.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCollaborator({
                                    id: u.id,
                                    username: u.username,
                                    displayName: u.displayName,
                                    avatarUrl: u.avatarUrl,
                                    isVerified: u.isVerified,
                                  });
                                  setCollabQuery("");
                                  setCollabResults([]);
                                  setOpenAccordion(null);
                                }}
                                className="w-full p-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-between text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Avatar
                                    url={u.avatarUrl}
                                    name={u.displayName || u.username}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                      {u.displayName || u.username}
                                    </div>
                                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                      @{u.username}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-xs font-bold text-[var(--md-sys-color-primary)]">
                                  Seç
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Row 3: Location (Konum Ekle) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(
                      openAccordion === "location" ? null : "location"
                    )
                  }
                  className="w-full p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        Konum Ekle
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {locationText || "Şehir, kampüs, teknopark veya etkinlik alanı"}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform shrink-0",
                      openAccordion === "location" && "rotate-180"
                    )}
                  />
                </button>

                {openAccordion === "location" && (
                  <div className="px-4 pb-4 pt-1 bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={locationText}
                        onChange={(e) => setLocationText(e.target.value)}
                        placeholder="Örn: Bilişim Vadisi, İstanbul..."
                        maxLength={60}
                        className="liquid-glass-input flex-1 px-3 py-2 rounded-xl text-xs"
                      />
                      {locationText && (
                        <button
                          type="button"
                          onClick={() => setLocationText("")}
                          className="text-xs font-semibold text-rose-500 cursor-pointer"
                        >
                          Temizle
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_LOCATIONS.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => {
                            setLocationText(loc);
                            setOpenAccordion(null);
                          }}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer",
                            locationText === loc
                              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                              : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)]"
                          )}
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Row 4: Project / Code Showcase Card (Proje & Teknoloji Kartı) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(
                      openAccordion === "project" ? null : "project"
                    )
                  }
                  className="w-full p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                      <Code2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        Proje &amp; Teknoloji Vitrini Ekle
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {showProjectCard && projectTitle
                          ? `${projectTitle} (${projectTechStack || "Proje"})`
                          : "GitHub deposu, canlı demo ve kullanılan teknolojiler"}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform shrink-0",
                      openAccordion === "project" && "rotate-180"
                    )}
                  />
                </button>

                {openAccordion === "project" && (
                  <div className="px-4 pb-4 pt-1 bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
                    <label className="flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer">
                      <span>Gönderiye Proje Bilgi Kartı Ekle</span>
                      <input
                        type="checkbox"
                        checked={showProjectCard}
                        onChange={(e) => setShowProjectCard(e.target.checked)}
                        className="accent-[var(--md-sys-color-primary)] w-4 h-4"
                      />
                    </label>
                    {showProjectCard && (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={projectTitle}
                          onChange={(e) => setProjectTitle(e.target.value)}
                          placeholder="Proje veya Takım Adı (Örn: Otonom İHA Görev Sistemi)"
                          className="liquid-glass-input w-full px-3 py-2 rounded-xl text-xs"
                        />
                        <input
                          type="text"
                          value={projectTechStack}
                          onChange={(e) => setProjectTechStack(e.target.value)}
                          placeholder="Teknoloji Yığını (Örn: Python, ROS2, PyTorch, React)"
                          className="liquid-glass-input w-full px-3 py-2 rounded-xl text-xs"
                        />
                        <input
                          type="url"
                          value={projectLink}
                          onChange={(e) => setProjectLink(e.target.value)}
                          placeholder="GitHub veya Canlı Demo URL (https://...)"
                          className="liquid-glass-input w-full px-3 py-2 rounded-xl text-xs"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Row 5: Accessibility / Alt Text (Alternatif Metin) */}
              {mediaItems.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion(openAccordion === "alt" ? null : "alt")
                    }
                    className="w-full p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] shrink-0">
                        <Accessibility className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                          Erişilebilirlik (Alternatif Metin)
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          Ekran okuyucular için görsel açıklaması yazın
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      className={cn(
                        "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform shrink-0",
                        openAccordion === "alt" && "rotate-180"
                      )}
                    />
                  </button>

                  {openAccordion === "alt" && (
                    <div className="px-4 pb-4 pt-1 bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
                      {mediaItems.map((item, idx) => (
                        <div key={item.id} className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-900 shrink-0">
                            {!item.isVideo && (
                              <img
                                src={item.previewUrl}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <input
                            type="text"
                            value={altTexts[item.id] || ""}
                            onChange={(e) =>
                              setAltTexts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder={`${idx + 1}. kare için görsel açıklaması...`}
                            className="liquid-glass-input flex-1 px-3 py-2 rounded-xl text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Row 6: Audience & Visibility (Görünürlük ve Gizlilik) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion(
                      openAccordion === "visibility" ? null : "visibility"
                    )
                  }
                  className="w-full p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] shrink-0">
                      <ActiveVisibilityIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        Hedef Kitle ve Görünürlük
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {activeVisibilityMeta.label} — {activeVisibilityMeta.desc}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform shrink-0",
                      openAccordion === "visibility" && "rotate-180"
                    )}
                  />
                </button>

                {openAccordion === "visibility" && (
                  <div className="px-4 pb-4 pt-1 bg-[var(--md-sys-color-surface-container-low)] space-y-2">
                    {VISIBILITY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = visibility === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setVisibility(opt.id);
                            setOpenAccordion(null);
                          }}
                          className={cn(
                            "w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer",
                            active
                              ? "border-[var(--md-sys-color-primary)] bg-blue-500/10"
                              : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                {opt.label}
                              </div>
                              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                {opt.desc}
                              </div>
                            </div>
                          </div>
                          {active && (
                            <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Primary Bottom Share Button */}
            <button
              type="button"
              disabled={!isFormValid}
              onClick={handlePublishPost}
              className="w-full py-3.5 px-6 rounded-2xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-extrabold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting || isMediaUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {isMediaUploading
                  ? "Medya Yükleniyor..."
                  : submitting
                  ? "Gönderi Paylaşılıyor..."
                  : selectedCommunity
                  ? `c/${selectedCommunity.slug} Topluluğunda Paylaş`
                  : "Gönderiyi Paylaş"}
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
