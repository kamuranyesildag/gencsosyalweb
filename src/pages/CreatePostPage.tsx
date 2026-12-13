import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router";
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
  Sliders,
  MapPin,
  UserPlus,
  ListOrdered,
  ShieldAlert,
  Code2,
  Check,
  Trash2,
  RotateCcw,
  Maximize2,
  Minimize2,
  Send,
  Loader2,
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Wand2,
  Search,
  AlertCircle,
  Sparkles,
  FileText,
  BarChart2,
  Music,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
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
import { MusicPickerSheet, type SelectedMusicTrack } from "../components/stories/MusicPickerSheet";
import { SelectedPostMusicCard } from "../components/posts/SelectedPostMusicCard";
import { toPostMusicPayload } from "../context/useFeedMusicPlayer";
import {
  GencAiInlineAssistant,
  GencAiTriggerButton,
} from "../components/genai/GencAiInlineAssistant";

type AspectRatioOption = "1:1" | "4:5" | "16:9" | "original";
type ComposerStep = 1 | 2;
type StudioToolTab = "filters" | "adjust";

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
  { id: "original", name: "Orijinal", cssFilter: "none", brightness: 100, contrast: 100, saturate: 100, sepia: 0 },
  { id: "vivid", name: "Canlı", cssFilter: "brightness(104%) contrast(112%) saturate(130%)", brightness: 104, contrast: 112, saturate: 130, sepia: 0 },
  { id: "cinematic", name: "Sinematik", cssFilter: "brightness(98%) contrast(118%) saturate(92%) sepia(10%)", brightness: 98, contrast: 118, saturate: 92, sepia: 10 },
  { id: "warm", name: "Gün Batımı", cssFilter: "brightness(105%) contrast(104%) saturate(118%) sepia(22%)", brightness: 105, contrast: 104, saturate: 118, sepia: 22 },
  { id: "cool", name: "Kuzey", cssFilter: "brightness(103%) contrast(108%) saturate(88%)", brightness: 103, contrast: 108, saturate: 88, sepia: 0 },
  { id: "dramatic", name: "Dramatik", cssFilter: "brightness(94%) contrast(132%) saturate(85%)", brightness: 94, contrast: 132, saturate: 85, sepia: 0 },
  { id: "mono", name: "Siyah Beyaz", cssFilter: "brightness(102%) contrast(120%) saturate(0%)", brightness: 102, contrast: 120, saturate: 0, sepia: 0 },
  { id: "soft", name: "Yumuşak", cssFilter: "brightness(108%) contrast(92%) saturate(95%) sepia(8%)", brightness: 108, contrast: 92, saturate: 95, sepia: 8 },
];

const VISIBILITY_OPTIONS: {
  id: PostVisibility;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "PUBLIC", label: "Herkese Açık", desc: "Tüm Genç Sosyal kullanıcıları görebilir", icon: Globe },
  { id: "FOLLOWERS", label: "Takipçilerim", desc: "Sadece seni takip eden kullanıcılar görebilir", icon: Users },
  { id: "PRIVATE", label: "Yalnızca Ben", desc: "Kişisel arşivinde gizli tutulur", icon: Lock },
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

const QUICK_EMOJIS = ["🚀", "🔥", "💡", "✨", "🎯", "💻", "🏆", "⚡", "🤝", "📌", "🎉"];

export function CreatePostPage() {
  useSEO({
    allowIndexing: false,
    title: "Yeni Gönderi | Genç Sosyal",
    canonicalPath: "/create",
  });

  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const [searchParams] = useSearchParams();
  const communityIdParam = searchParams.get("communityId");
  const quoteIdParam = searchParams.get("quoteId");

  const {
    items: mediaItems,
    addFiles: addMediaFiles,
    removeItem: removeMediaItem,
    cancelItem: cancelMediaItem,
    retryItem: retryMediaItem,
    reorderItems,
    isUploading: isMediaUploading,
    completedMedia,
  } = useMediaUploadPipeline(4);

  // 2-Step Flow State (Step 1: Media & Edit, Step 2: Details & Share)
  const [step, setStep] = useState<ComposerStep>(() =>
    quoteIdParam || communityIdParam ? 2 : 1
  );
  const [studioTab, setStudioTab] = useState<StudioToolTab>("filters");
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>("4:5");
  const [objectFitMode, setObjectFitMode] = useState<"cover" | "contain">("cover");

  // Visual Filters
  const [selectedPresetId, setSelectedPresetId] = useState<string>("original");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [sepia, setSepia] = useState(0);
  const [bakingFilter, setBakingFilter] = useState(false);

  // Accessibility Alt Text
  const [altTexts, setAltTexts] = useState<Record<string, string>>({});

  // Tagged People & Collaborator
  const [taggedPeople, setTaggedPeople] = useState<
    Array<{ id: number; username: string; displayName?: string; avatarUrl?: string }>
  >([]);
  const [peopleSearchQuery, setPeopleSearchQuery] = useState("");
  const [peopleSearchResults, setPeopleSearchResults] = useState<any[]>([]);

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

  // Caption & Post Details
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState<PostType>("NORMAL");
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [contentWarning, setContentWarning] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [locationText, setLocationText] = useState("");
  const [selectedMusic, setSelectedMusic] = useState<SelectedMusicTrack | null>(null);
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [showAiAssistant, setShowAiAssistant] = useState(false);

  // Optional Project Card
  const [showProjectCard, setShowProjectCard] = useState(false);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectTechStack, setProjectTechStack] = useState("");
  const [projectLink, setProjectLink] = useState("");

  // Communities & Quote
  const [selectedCommunityId, setSelectedCommunityId] = useState<number | undefined>(
    communityIdParam ? parseInt(communityIdParam, 10) : undefined
  );
  const [communities, setCommunities] = useState<any[]>([]);
  const [communitySearch, setCommunitySearch] = useState("");
  const [activeQuoteId, setActiveQuoteId] = useState<number | undefined>(
    quoteIdParam ? parseInt(quoteIdParam, 10) : undefined
  );
  const [quotedPost, setQuotedPost] = useState<any>(null);

  // Clean Expandable Detail Rows in Step 2
  const [openSection, setOpenSection] = useState<
    "location" | "people" | "community" | "project" | "visibility" | "alt" | "tags" | null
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

  useEffect(() => {
    if (mediaItems.length === 0) {
      setActiveSlideIdx(0);
    } else if (activeSlideIdx >= mediaItems.length) {
      setActiveSlideIdx(mediaItems.length - 1);
    }
  }, [mediaItems.length, activeSlideIdx]);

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

  useEffect(() => {
    try {
      const saved = localStorage.getItem("gencsosyal_studio_post_draft");
      if (saved) setHasSavedDraft(true);
    } catch {}
  }, []);

  const validateAndAddMedia = useCallback(
    (incoming: File[]) => {
      const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
      const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
      const accepted: File[] = [];

      for (const file of incoming) {
        const isImg = file.type.startsWith("image/");
        const isVid = file.type.startsWith("video/");
        if (!isImg && !isVid) {
          toast.error(`Desteklenmeyen dosya türü: ${file.name}`);
          continue;
        }
        if (isImg && file.size > MAX_IMAGE_BYTES) {
          toast.error(`${file.name} 15 MB görsel sınırını aşıyor.`);
          continue;
        }
        if (isVid && file.size > MAX_VIDEO_BYTES) {
          toast.error(`${file.name} 100 MB video sınırını aşıyor.`);
          continue;
        }
        accepted.push(file);
      }

      if (accepted.length > 0) {
        addMediaFiles(accepted);
      }
      return accepted.length;
    },
    [addMediaFiles]
  );

  // Silent auto-draft backup so accidental navigation never loses text
  useEffect(() => {
    const hasMeaningfulDraft =
      content.trim().length > 0 ||
      tags.length > 0 ||
      locationText.trim().length > 0 ||
      Boolean(selectedMusic) ||
      pollOptions.some((o) => o.trim().length > 0);
    if (!hasMeaningfulDraft) return;

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          "gencsosyal_studio_post_draft",
          JSON.stringify({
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
            selectedMusic,
            savedAt: new Date().toISOString(),
          })
        );
        setHasSavedDraft(true);
      } catch {}
    }, 900);

    return () => clearTimeout(timer);
  }, [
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
    selectedMusic,
  ]);

  // Clipboard image paste support
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files?.length) return;
      const pastedFiles = Array.from(e.clipboardData.files).filter(
        (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
      );
      if (pastedFiles.length > 0) {
        const added = validateAndAddMedia(pastedFiles);
        if (added > 0) {
          setStep(1);
          toast.success(`${added} medya panodan eklendi.`);
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [validateAndAddMedia]);

  // Collaborator live search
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
          setCollabResults(json.data.filter((u: any) => u.id !== user?.id && u.username));
        }
      } catch {
        setCollabResults([]);
      } finally {
        setSearchingCollab(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [collabQuery, user?.id]);

  // Tagged people live search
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
              (u: any) => u.username && !taggedPeople.some((tp) => tp.id === u.id)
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
    if (brightness === 100 && contrast === 100 && saturate === 100 && sepia === 0) {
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

      const bakedFile = new File([blob], `gencsosyal_${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      removeMediaItem(activeItem.id);
      await addMediaFiles([bakedFile]);
      handleResetFilters();
      toast.success("Görsel filtresi fotoğrafa uygulandı.");
    } catch (err: any) {
      toast.error(err?.message || "Filtre uygulanırken hata oluştu.");
    } finally {
      setBakingFilter(false);
    }
  }, [mediaItems, activeSlideIdx, computedCssFilter, removeMediaItem, addMediaFiles]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndAddMedia(Array.from(e.target.files));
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
        validateAndAddMedia(validFiles);
      } else {
        toast.error("Lütfen geçerli bir fotoğraf veya video dosyası sürükleyin.");
      }
    }
  };

  const handleAddTag = (rawTag: string) => {
    const cleaned = rawTag.replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "").toLowerCase();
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
  };

  const insertIntoCaption = (snippet: string) => {
    setContent((prev) => {
      const next = prev
        ? `${prev}${prev.endsWith(" ") || prev.endsWith("\n") ? "" : " "}${snippet}`
        : snippet;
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
        selectedMusic,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem("gencsosyal_studio_post_draft", JSON.stringify(payload));
      setHasSavedDraft(true);
      toast.success("Taslak kaydedildi.");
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
      if (d.selectedMusic && d.selectedMusic.title && d.selectedMusic.previewUrl) {
        setSelectedMusic(d.selectedMusic);
      }
      setStep(2);
      toast.success("Kayıtlı taslak yüklendi.");
    } catch {
      toast.error("Taslak yüklenirken hata oluştu.");
    }
  };

  const buildFinalPostContent = useCallback(() => {
    const parts: string[] = [];

    if (content.trim()) {
      parts.push(content.trim());
    }

    if (showProjectCard && projectTitle.trim()) {
      const projLines: string[] = [`Proje: ${projectTitle.trim()}`];
      if (projectTechStack.trim()) {
        projLines.push(`Teknolojiler: ${projectTechStack.trim()}`);
      }
      if (projectLink.trim()) {
        projLines.push(`Bağlantı: ${projectLink.trim()}`);
      }
      parts.push(projLines.join("\n"));
    }

    const metaBadges: string[] = [];
    if (locationText.trim()) metaBadges.push(`Konum: ${locationText.trim()}`);
    if (taggedPeople.length > 0) {
      metaBadges.push(`Etiketlenenler: ${taggedPeople.map((p) => `@${p.username}`).join(" ")}`);
    }
    if (metaBadges.length > 0) {
      parts.push(metaBadges.join(" · "));
    }

    const combinedSoFar = parts.join("\n\n");
    const missingTags = tags.filter((t) => !new RegExp(`#${t}\\b`, "i").test(combinedSoFar));
    if (missingTags.length > 0) {
      parts.push(missingTags.map((t) => `#${t}`).join(" "));
    }

    return parts.join("\n\n").slice(0, 2000);
  }, [content, showProjectCard, projectTitle, projectTechStack, projectLink, locationText, taggedPeople, tags]);

  const finalCompiledContent = useMemo(() => buildFinalPostContent(), [buildFinalPostContent]);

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
          Boolean(activeQuoteId) ||
          Boolean(selectedMusic))
      );
    }
    return (
      finalCompiledContent.trim().length > 0 ||
      completedMedia.length > 0 ||
      Boolean(activeQuoteId) ||
      Boolean(selectedMusic)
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
    selectedMusic,
  ]);

  const handlePublishPost = async () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (!isFormValid) return;

    setSubmitting(true);
    try {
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
          contentWarning: postType === "SENSITIVE" ? contentWarning.trim() : undefined,
          pollOptions: filteredPollOptions,
          quotedPostId: activeQuoteId,
          ...(selectedMusic ? toPostMusicPayload(selectedMusic) : {}),
        },
      });

      const json = await res.json();
      if (json.success) {
        try {
          localStorage.removeItem("gencsosyal_studio_post_draft");
        } catch {}
        window.dispatchEvent(new Event("refreshOnboarding"));
        toast.success("Gönderiniz paylaşıldı!");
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
      : "min-h-[340px] max-h-[560px]";

  return (
    <div className="min-h-screen w-full bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] pb-24 md:pb-12 transition-colors">
      <input
        ref={fileInputRef}
        type="file"
        hidden
        multiple
        accept="image/*,video/*"
        onChange={handleFileInputChange}
      />

      {/* CLEAN LOCAL TOP BAR (Global AppHeader is hidden on /create) */}
      <header className="sticky top-0 z-30 liquid-glass-header h-14 px-3 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (step === 2) {
                setStep(1);
              } else if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate("/");
              }
            }}
            aria-label={step === 2 ? "Medya Düzenlemeye Dön" : "Kapat"}
            className="w-9 h-9 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
          >
            {step === 2 ? <ArrowLeft className="w-5 h-5" /> : <X className="w-5 h-5" />}
          </button>

          <div className="min-w-0">
            <h1 className="text-[15px] sm:text-base font-bold tracking-tight truncate">
              {step === 1 ? "Yeni Gönderi" : "Paylaşım Detayları"}
            </h1>
          </div>
        </div>

        {/* Center Step Indicator */}
        <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={cn(
              "px-2.5 py-1 rounded-full transition-colors cursor-pointer",
              step === 1
                ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-semibold"
                : "hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            1. Medya &amp; Düzenle
          </button>
          <ChevronRight className="w-3.5 h-3.5 opacity-50" />
          <button
            type="button"
            onClick={() => setStep(2)}
            className={cn(
              "px-2.5 py-1 rounded-full transition-colors cursor-pointer",
              step === 2
                ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-semibold"
                : "hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            2. Detaylar &amp; Paylaş
          </button>
        </div>

        {/* Right Primary Step Action */}
        <div className="flex items-center gap-2 shrink-0">
          {step === 1 ? (
            <>
              {hasSavedDraft && (
                <button
                  type="button"
                  onClick={handleRestoreDraft}
                  className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  <span>Taslağı Yükle</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 h-9 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{mediaItems.length > 0 ? "İleri" : "Metinle Devam Et"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!isFormValid}
              onClick={handlePublishPost}
              className="inline-flex items-center gap-2 h-9 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {submitting || isMediaUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>
                {isMediaUploading
                  ? "Yükleniyor..."
                  : submitting
                  ? "Paylaşılıyor..."
                  : "Paylaş"}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* =================================================================
          STEP 1: MEDIA SELECTION & VISUAL FILTER STUDIO (INSTAGRAM FLOW)
         ================================================================= */}
      {step === 1 && (
        <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
          {mediaItems.length === 0 ? (
            <div className="max-w-xl mx-auto space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingOver(true);
                }}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={handleDropFiles}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "rounded-3xl border-2 border-dashed p-10 sm:p-16 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[380px] bg-[var(--md-sys-color-surface-container-low)]",
                  isDraggingOver
                    ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/50 scale-[1.01]"
                    : "border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/60"
                )}
              >
                <div className="w-16 h-16 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center mb-5">
                  <ImageIcon className="w-8 h-8 stroke-[1.7]" />
                </div>

                <h2 className="text-xl font-bold tracking-tight mb-2">
                  Fotoğraf veya video ekle
                </h2>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm leading-relaxed mb-6">
                  Cihazından en fazla 4 fotoğraf veya video seç, sürükle bırak ya da panodan yapıştır.
                </p>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Cihazdan Seç</span>
                </button>
              </div>

              {/* Quick Bypass for Text / Poll / Code Posts */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] px-5 py-4">
                <div className="text-center sm:text-left">
                  <div className="text-sm font-bold">Görsel olmadan paylaşım mı yapacaksın?</div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Metin, anket veya proje bağlantısı oluşturmak için doğrudan 2. adıma geçebilirsin.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Metin / Anket Yaz</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left (7 cols): Interactive Visual Stage + Carousel Thumbnails */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-3xl border border-[var(--lg-border)] bg-black/95 overflow-hidden relative flex items-center justify-center">
                  {activeMediaItem && (
                    <div
                      className={cn(
                        "w-full relative overflow-hidden flex items-center justify-center mx-auto transition-all",
                        aspectContainerClass
                      )}
                    >
                      {activeMediaItem.isVideo ? (
                        <video
                          src={activeMediaItem.previewUrl}
                          controls
                          className={cn(
                            "w-full h-full",
                            objectFitMode === "cover" ? "object-cover" : "object-contain"
                          )}
                        />
                      ) : (
                        <img
                          src={activeMediaItem.previewUrl}
                          alt="Önizleme"
                          style={{
                            filter:
                              computedCssFilter === "none" ? undefined : computedCssFilter,
                          }}
                          className={cn(
                            "w-full h-full transition-all duration-150",
                            objectFitMode === "cover" ? "object-cover" : "object-contain"
                          )}
                        />
                      )}

                      {/* Upload Progress Overlay */}
                      {(activeMediaItem.phase === "uploading" ||
                        activeMediaItem.phase === "processing" ||
                        activeMediaItem.phase === "validating") && (
                        <div className="absolute inset-0 bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2">
                          <Loader2 className="w-7 h-7 animate-spin" />
                          <span className="text-xs font-semibold tabular-nums">
                            {activeMediaItem.statusMessage} %{activeMediaItem.progress}
                          </span>
                        </div>
                      )}

                      {activeMediaItem.phase === "error" && (
                        <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center text-white gap-3 p-4 text-center">
                          <AlertCircle className="w-7 h-7 text-rose-400" />
                          <p className="text-xs text-rose-200 max-w-xs">
                            {activeMediaItem.error || "Medya yüklenemedi"}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => retryMediaItem(activeMediaItem.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-semibold cursor-pointer"
                            >
                              Tekrar Dene
                            </button>
                            <button
                              type="button"
                              onClick={() => removeMediaItem(activeMediaItem.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Kaldır
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Carousel Left / Right Navigation */}
                      {mediaItems.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSlideIdx((prev) =>
                                prev === 0 ? mediaItems.length - 1 : prev - 1
                              )
                            }
                            aria-label="Önceki medya"
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSlideIdx((prev) =>
                                prev === mediaItems.length - 1 ? 0 : prev + 1
                              )
                            }
                            aria-label="Sonraki medya"
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </>
                      )}

                      {/* Top-Left Aspect Fit Toggle */}
                      <button
                        type="button"
                        onClick={() =>
                          setObjectFitMode((m) => (m === "cover" ? "contain" : "cover"))
                        }
                        title={objectFitMode === "cover" ? "Tam Sığdır" : "Kareyi Doldur"}
                        className="absolute bottom-3 left-3 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
                      >
                        {objectFitMode === "cover" ? (
                          <Minimize2 className="w-4 h-4" />
                        ) : (
                          <Maximize2 className="w-4 h-4" />
                        )}
                      </button>

                      {/* Bottom-Right Slide Counter */}
                      {mediaItems.length > 1 && (
                        <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-xs font-mono tabular-nums">
                          {activeSlideIdx + 1} / {mediaItems.length}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Carousel Strip & Reorder Controls */}
                <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {mediaItems.map((item, idx) => (
                    <div
                      key={item.id}
                      onClick={() => setActiveSlideIdx(idx)}
                      className={cn(
                        "relative w-20 h-20 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer transition-all group",
                        activeSlideIdx === idx
                          ? "border-[var(--md-sys-color-primary)] ring-2 ring-[var(--md-sys-color-primary)]/25"
                          : "border-transparent opacity-75 hover:opacity-100"
                      )}
                    >
                      {item.isVideo ? (
                        <video
                          src={item.previewUrl}
                          muted
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={item.previewUrl}
                          alt={`Medya ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}

                      {/* Remove button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          cancelMediaItem(item.id);
                          removeMediaItem(item.id);
                        }}
                        aria-label="Medyayı kaldır"
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600 transition-colors cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>

                      {/* Reorder Left/Right arrows */}
                      {mediaItems.length > 1 && activeSlideIdx === idx && (
                        <div className="absolute bottom-1 inset-x-1 flex items-center justify-between">
                          {idx > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                reorderItems(idx, idx - 1);
                                setActiveSlideIdx(idx - 1);
                              }}
                              className="w-5 h-5 rounded bg-black/70 text-white flex items-center justify-center cursor-pointer"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                          ) : (
                            <span />
                          )}
                          {idx < mediaItems.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                reorderItems(idx, idx + 1);
                                setActiveSlideIdx(idx + 1);
                              }}
                              className="w-5 h-5 rounded bg-black/70 text-white flex items-center justify-center cursor-pointer"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}

                  {mediaItems.length < 4 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-20 h-20 rounded-xl border-2 border-dashed border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)] flex flex-col items-center justify-center gap-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition-colors shrink-0 cursor-pointer"
                    >
                      <Plus className="w-5 h-5" />
                      <span className="text-[10px] font-semibold">Ekle</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right (5 cols): Filter & Aspect Studio */}
              <div className="lg:col-span-5 rounded-3xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] p-5 space-y-5">
                {/* Segmented Studio Tool Tabs */}
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                  <button
                    type="button"
                    onClick={() => setStudioTab("filters")}
                    className={cn(
                      "py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                      studioTab === "filters"
                        ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Filtreler</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioTab("adjust")}
                    className={cn(
                      "py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
                      studioTab === "adjust"
                        ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Kadraj &amp; Renk</span>
                  </button>
                </div>

                {studioTab === "filters" ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-2.5">
                      {FILTER_PRESETS.map((preset) => {
                        const isSelected = selectedPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={!activeMediaItem || activeMediaItem.isVideo}
                            onClick={() => handleSelectFilterPreset(preset)}
                            className="flex flex-col items-center gap-1.5 group cursor-pointer disabled:opacity-45"
                          >
                            <div
                              className={cn(
                                "w-full aspect-square rounded-xl overflow-hidden border-2 transition-all",
                                isSelected
                                  ? "border-[var(--md-sys-color-primary)] ring-2 ring-[var(--md-sys-color-primary)]/25"
                                  : "border-transparent group-hover:border-[var(--lg-border)]"
                              )}
                            >
                              {activeMediaItem && !activeMediaItem.isVideo ? (
                                <img
                                  src={activeMediaItem.previewUrl}
                                  alt={preset.name}
                                  style={{
                                    filter:
                                      preset.cssFilter === "none" ? undefined : preset.cssFilter,
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center">
                                  <Sparkles className="w-4 h-4 opacity-50" />
                                </div>
                              )}
                            </div>
                            <span
                              className={cn(
                                "text-[11px] font-medium truncate w-full text-center",
                                isSelected
                                  ? "text-[var(--md-sys-color-primary)] font-bold"
                                  : "text-[var(--md-sys-color-on-surface-variant)]"
                              )}
                            >
                              {preset.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {computedCssFilter !== "none" && activeMediaItem && !activeMediaItem.isVideo && (
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={handleBakeFilterToActiveImage}
                          disabled={bakingFilter}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                        >
                          {bakingFilter ? "Uygulanıyor..." : "Filtreyi Fotoğrafa Kaydet"}
                        </button>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="py-2.5 px-3.5 rounded-xl border border-[var(--lg-border)] text-xs font-semibold hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer"
                        >
                          Sıfırla
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Aspect Ratio Selector */}
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        Görünüm Oranı
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {(["4:5", "1:1", "16:9", "original"] as AspectRatioOption[]).map(
                          (ratio) => (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() => setAspectRatio(ratio)}
                              className={cn(
                                "py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer",
                                aspectRatio === ratio
                                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]"
                                  : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container)]"
                              )}
                            >
                              {ratio === "original" ? "Orijinal" : ratio}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Fine Tune Sliders */}
                    {activeMediaItem && !activeMediaItem.isVideo && (
                      <div className="space-y-3.5">
                        {[
                          { label: "Parlaklık", val: brightness, set: setBrightness, min: 60, max: 140 },
                          { label: "Kontrast", val: contrast, set: setContrast, min: 60, max: 150 },
                          { label: "Doygunluk", val: saturate, set: setSaturate, min: 0, max: 160 },
                          { label: "Sıcaklık", val: sepia, set: setSepia, min: 0, max: 50 },
                        ].map((ctrl) => (
                          <div key={ctrl.label} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>{ctrl.label}</span>
                              <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                                {ctrl.val}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={ctrl.min}
                              max={ctrl.max}
                              value={ctrl.val}
                              onChange={(e) => {
                                setSelectedPresetId("custom");
                                ctrl.set(Number(e.target.value));
                              }}
                              className="w-full accent-[var(--md-sys-color-primary)] cursor-pointer"
                            />
                          </div>
                        ))}

                        {computedCssFilter !== "none" && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={handleBakeFilterToActiveImage}
                              disabled={bakingFilter}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all cursor-pointer"
                            >
                              {bakingFilter ? "İşleniyor..." : "Ayarları Uygula"}
                            </button>
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="py-2.5 px-3.5 rounded-xl border border-[var(--lg-border)] text-xs font-semibold cursor-pointer"
                            >
                              Sıfırla
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--lg-border)] flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="w-full py-3 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <span>Devam Et: Detayları Ekle</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* =================================================================
          STEP 2: CAPTION & INSTAGRAM-STYLE DETAIL ROWS
         ================================================================= */}
      {step === 2 && (
        <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (4 cols on desktop, compact row on mobile): Media Thumbnail Preview */}
            {mediaItems.length > 0 && (
              <div className="lg:col-span-4 space-y-3">
                <div className="rounded-2xl overflow-hidden border border-[var(--lg-border)] bg-black aspect-square relative">
                  {activeMediaItem?.isVideo ? (
                    <video
                      src={activeMediaItem.previewUrl}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={activeMediaItem?.previewUrl}
                      alt="Seçilen medya"
                      style={{
                        filter: computedCssFilter === "none" ? undefined : computedCssFilter,
                      }}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/80 backdrop-blur-sm text-white text-xs font-semibold cursor-pointer"
                  >
                    Düzenle ({mediaItems.length})
                  </button>
                </div>
              </div>
            )}

            {/* Right Column (8 or 12 cols): Caption + Expandable Detail Rows */}
            <div className={cn("space-y-4", mediaItems.length > 0 ? "lg:col-span-8" : "lg:col-span-12 max-w-2xl mx-auto w-full")}>
              {/* Caption Composer Card */}
              <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] p-4 sm:p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <Avatar
                    url={user?.avatarUrl}
                    name={user?.displayName || user?.username}
                    size="md"
                    className="shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0 relative">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-bold truncate">
                          {user?.displayName || user?.username}
                        </span>
                        {user?.isVerified && <VerifiedBadge iconClassName="w-3.5 h-3.5" />}
                      </div>
                      <GencAiTriggerButton
                        onClick={() => setShowAiAssistant(true)}
                        label="Genç AI ile Yaz"
                        variant="compact"
                        className="shrink-0"
                      />
                    </div>

                    <textarea
                      ref={captionInputRef}
                      rows={5}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Açıklama yaz, #etiket veya @kullanici ekle..."
                      className="w-full bg-transparent text-sm sm:text-[15px] leading-relaxed outline-none resize-none placeholder:text-[var(--md-sys-color-on-surface-variant)]"
                    />
                    <MentionAutocomplete
                      text={content}
                      onSelect={setContent}
                      inputRef={captionInputRef}
                    />
                  </div>
                </div>

                {/* Quick Emojis + Char Counter */}
                <div className="pt-3 border-t border-[var(--lg-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => insertIntoCaption(em)}
                        className="w-8 h-8 rounded-lg hover:bg-[var(--md-sys-color-surface-container)] flex items-center justify-center text-base transition-transform active:scale-90 cursor-pointer shrink-0"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <span
                    className={cn(
                      "text-xs font-mono tabular-nums shrink-0",
                      charsRemaining < 100
                        ? "text-rose-500 font-bold"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    {charsRemaining}
                  </span>
                </div>

                {/* Post Mode Switcher (Standart / Anket / Hassas) */}
                <div className="flex items-center gap-1.5 pt-1">
                  {(
                    [
                      { id: "NORMAL" as PostType, label: "Standart", icon: Sparkles },
                      { id: "POLL" as PostType, label: "Anket", icon: BarChart2 },
                      { id: "SENSITIVE" as PostType, label: "Hassas İçerik", icon: ShieldAlert },
                    ]
                  ).map((mode) => {
                    const Icon = mode.icon;
                    const active = postType === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setPostType(mode.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer",
                          active
                            ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]/30"
                            : "border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                        )}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Poll Editor */}
                {postType === "POLL" && (
                  <div className="pt-2 space-y-2.5 border-t border-[var(--lg-border)]">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5">
                        <ListOrdered className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                        Anket Seçenekleri
                      </span>
                      {pollOptions.length < 4 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions([...pollOptions, ""])}
                          className="text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                        >
                          + Seçenek Ekle
                        </button>
                      )}
                    </div>
                    {pollOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          maxLength={60}
                          onChange={(e) => {
                            const next = [...pollOptions];
                            next[idx] = e.target.value;
                            setPollOptions(next);
                          }}
                          placeholder={`Seçenek ${idx + 1}`}
                          className="flex-1 px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-sm outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPollOptions(pollOptions.filter((_, i) => i !== idx))
                            }
                            className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Sensitive Content Warning Input */}
                {postType === "SENSITIVE" && (
                  <div className="pt-2 space-y-1.5 border-t border-[var(--lg-border)]">
                    <label className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                      İçerik Uyarısı Başlığı
                    </label>
                    <input
                      type="text"
                      value={contentWarning}
                      onChange={(e) => setContentWarning(e.target.value)}
                      placeholder="Örn: Spoiler içerir veya hassas görsel"
                      className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-sm outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                )}

                {/* Quoted Post Preview */}
                {quotedPost && (
                  <div className="p-3 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        @{quotedPost.user?.username} · {formatTimeAgo(quotedPost.createdAt)}
                      </div>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-0.5">
                        {quotedPost.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveQuoteId(undefined)}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </section>

              {/* Selected Music Summary */}
              {selectedMusic && (
                <SelectedPostMusicCard
                  track={selectedMusic}
                  onEdit={() => setShowMusicPicker(true)}
                  onRemove={() => setSelectedMusic(null)}
                />
              )}

              {/* INSTAGRAM-STYLE EXPANDABLE DETAIL LIST */}
              <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] divide-y divide-[var(--lg-border)] overflow-hidden">
                {/* 0. Müzik Ekle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowMusicPicker(true)}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <Music className="w-4 h-4 text-sky-500" />
                      <span>Müzik Ekle</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="max-w-[170px] truncate">
                        {selectedMusic ? selectedMusic.title : "Seç"}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>
                </div>

                {/* 1. Etiketler */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === "tags" ? null : "tags")}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <Hash className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                      <span>Konu Etiketleri</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span>{tags.length > 0 ? `${tags.length} etiket` : "Seç"}</span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 transition-transform",
                          openSection === "tags" && "rotate-180"
                        )}
                      />
                    </span>
                  </button>
                  {openSection === "tags" && (
                    <div className="px-4 pb-4 space-y-3">
                      <form onSubmit={handleTagFormSubmit} className="flex gap-2">
                        <input
                          type="text"
                          value={newTagInput}
                          onChange={(e) => setNewTagInput(e.target.value)}
                          placeholder="Etiket ekle (ör. teknofest)"
                          className="flex-1 px-3 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer"
                        >
                          Ekle
                        </button>
                      </form>
                      <div className="flex flex-wrap gap-1.5">
                        {SUGGESTED_TAGS.map((t) => {
                          const selected = tags.includes(t);
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => handleAddTag(t)}
                              className={cn(
                                "px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer",
                                selected
                                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]"
                                  : "border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                              )}
                            >
                              #{t}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Konum Ekle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === "location" ? null : "location")}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <MapPin className="w-4 h-4 text-rose-500" />
                      <span>Konum Ekle</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="max-w-[160px] truncate">
                        {locationText || "Ekle"}
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 transition-transform",
                          openSection === "location" && "rotate-180"
                        )}
                      />
                    </span>
                  </button>
                  {openSection === "location" && (
                    <div className="px-4 pb-4 space-y-2.5">
                      <input
                        type="text"
                        value={locationText}
                        onChange={(e) => setLocationText(e.target.value)}
                        placeholder="Şehir, kampüs veya etkinlik adı..."
                        className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_LOCATIONS.map((loc) => (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => setLocationText(locationText === loc ? "" : loc)}
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer",
                              locationText === loc
                                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]"
                                : "border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)]"
                            )}
                          >
                            {loc}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Kişi Etiketle & Ortak Üretici */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === "people" ? null : "people")}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <UserPlus className="w-4 h-4 text-emerald-500" />
                      <span>Kişi Etiketle &amp; Ortak Üretici</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span>
                        {selectedCollaborator
                          ? `@${selectedCollaborator.username}`
                          : taggedPeople.length > 0
                          ? `${taggedPeople.length} kişi`
                          : "Seç"}
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 transition-transform",
                          openSection === "people" && "rotate-180"
                        )}
                      />
                    </span>
                  </button>
                  {openSection === "people" && (
                    <div className="px-4 pb-4 space-y-4">
                      {/* Tag people */}
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          Kişi Etiketle
                        </label>
                        <input
                          type="text"
                          value={peopleSearchQuery}
                          onChange={(e) => setPeopleSearchQuery(e.target.value)}
                          placeholder="@kullaniciadi ara..."
                          className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                        />
                        {peopleSearchResults.length > 0 && (
                          <div className="rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] divide-y divide-[var(--lg-border)]">
                            {peopleSearchResults.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => {
                                  setTaggedPeople([...taggedPeople, u]);
                                  setPeopleSearchQuery("");
                                  setPeopleSearchResults([]);
                                }}
                                className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[var(--md-sys-color-surface-container)] text-xs cursor-pointer"
                              >
                                <Avatar url={u.avatarUrl} name={u.username} size="xs" />
                                <span className="font-semibold">@{u.username}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {taggedPeople.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {taggedPeople.map((p) => (
                              <span
                                key={p.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-surface-container)] text-xs font-medium"
                              >
                                @{p.username}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTaggedPeople(taggedPeople.filter((x) => x.id !== p.id))
                                  }
                                  className="hover:text-rose-500 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Collaborator */}
                      <div className="space-y-2 pt-2 border-t border-[var(--lg-border)]">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          Ortak Üretici Davet Et
                        </label>
                        {selectedCollaborator ? (
                          <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)]">
                            <span className="text-xs font-bold">
                              @{selectedCollaborator.username}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedCollaborator(null)}
                              className="text-xs text-rose-500 font-semibold cursor-pointer"
                            >
                              Kaldır
                            </button>
                          </div>
                        ) : (
                          <>
                            <input
                              type="text"
                              value={collabQuery}
                              onChange={(e) => setCollabQuery(e.target.value)}
                              placeholder="Ortak üretici ara (@kullanici)..."
                              className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                            />
                            {searchingCollab && (
                              <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                                Aranıyor...
                              </div>
                            )}
                            {collabResults.length > 0 && (
                              <div className="rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] divide-y divide-[var(--lg-border)]">
                                {collabResults.map((u) => (
                                  <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedCollaborator(u);
                                      setCollabQuery("");
                                      setCollabResults([]);
                                    }}
                                    className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[var(--md-sys-color-surface-container)] text-xs cursor-pointer"
                                  >
                                    <Avatar url={u.avatarUrl} name={u.username} size="xs" />
                                    <span className="font-semibold">@{u.username}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Topluluk Seç */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === "community" ? null : "community")}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <Users className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                      <span>Topluluk Seç</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="max-w-[160px] truncate">
                        {selectedCommunity ? selectedCommunity.name : "Genel Akış"}
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 transition-transform",
                          openSection === "community" && "rotate-180"
                        )}
                      />
                    </span>
                  </button>
                  {openSection === "community" && (
                    <div className="px-4 pb-4 space-y-2.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={communitySearch}
                          onChange={(e) => setCommunitySearch(e.target.value)}
                          placeholder="Topluluk ara..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                        />
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1">
                        <button
                          type="button"
                          onClick={() => setSelectedCommunityId(undefined)}
                          className={cn(
                            "w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between cursor-pointer",
                            !selectedCommunityId
                              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                              : "hover:bg-[var(--md-sys-color-surface-container)]"
                          )}
                        >
                          <span>Genel Akış (Topluluk Yok)</span>
                          {!selectedCommunityId && <Check className="w-3.5 h-3.5" />}
                        </button>
                        {filteredCommunities.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCommunityId(c.id)}
                            className={cn(
                              "w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between cursor-pointer",
                              selectedCommunityId === c.id
                                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                                : "hover:bg-[var(--md-sys-color-surface-container)]"
                            )}
                          >
                            <span className="truncate">{c.name}</span>
                            {selectedCommunityId === c.id && <Check className="w-3.5 h-3.5" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Proje Kartı Ekle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === "project" ? null : "project")}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <Code2 className="w-4 h-4 text-violet-500" />
                      <span>Proje / Kod Bağlantısı Ekle</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span>{showProjectCard && projectTitle ? projectTitle : "İsteğe Bağlı"}</span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 transition-transform",
                          openSection === "project" && "rotate-180"
                        )}
                      />
                    </span>
                  </button>
                  {openSection === "project" && (
                    <div className="px-4 pb-4 space-y-2.5">
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showProjectCard}
                          onChange={(e) => setShowProjectCard(e.target.checked)}
                          className="accent-[var(--md-sys-color-primary)]"
                        />
                        <span>Gönderiye proje bilgisi ekle</span>
                      </label>
                      {showProjectCard && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={projectTitle}
                            onChange={(e) => setProjectTitle(e.target.value)}
                            placeholder="Proje adı"
                            className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                          />
                          <input
                            type="text"
                            value={projectTechStack}
                            onChange={(e) => setProjectTechStack(e.target.value)}
                            placeholder="Kullanılan teknolojiler (React, Python...)"
                            className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                          />
                          <input
                            type="url"
                            value={projectLink}
                            onChange={(e) => setProjectLink(e.target.value)}
                            placeholder="https://github.com/..."
                            className="w-full px-3.5 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 6. Görünürlük */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenSection(openSection === "visibility" ? null : "visibility")}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <ActiveVisibilityIcon className="w-4 h-4 text-sky-500" />
                      <span>Hedef Kitle &amp; Görünürlük</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span>{activeVisibilityMeta.label}</span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 transition-transform",
                          openSection === "visibility" && "rotate-180"
                        )}
                      />
                    </span>
                  </button>
                  {openSection === "visibility" && (
                    <div className="px-4 pb-4 space-y-2">
                      {VISIBILITY_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = visibility === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setVisibility(opt.id)}
                            className={cn(
                              "w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors",
                              active
                                ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/50"
                                : "border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container)]"
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <Icon className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                              <div>
                                <div className="text-xs font-bold">{opt.label}</div>
                                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                                  {opt.desc}
                                </div>
                              </div>
                            </div>
                            {active && <Check className="w-4 h-4 text-[var(--md-sys-color-primary)]" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 7. Erişilebilirlik (Alt Metin) - only if media exists */}
                {mediaItems.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setOpenSection(openSection === "alt" ? null : "alt")}
                      className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 text-sm font-semibold">
                        <Accessibility className="w-4 h-4 text-slate-500" />
                        <span>Erişilebilirlik (Alt Metin)</span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] transition-transform",
                          openSection === "alt" && "rotate-180"
                        )}
                      />
                    </button>
                    {openSection === "alt" && (
                      <div className="px-4 pb-4 space-y-2.5">
                        {mediaItems.map((m, idx) => (
                          <div key={m.id} className="flex items-center gap-2.5">
                            <img
                              src={m.previewUrl}
                              alt=""
                              className="w-10 h-10 rounded-lg object-cover shrink-0"
                            />
                            <input
                              type="text"
                              value={altTexts[m.id] || ""}
                              onChange={(e) =>
                                setAltTexts({ ...altTexts, [m.id]: e.target.value })
                              }
                              placeholder={`Görsel ${idx + 1} için alt metin yaz...`}
                              className="flex-1 px-3 py-2 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-xs outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Bottom Draft & Submit Actions */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Taslağı Kaydet</span>
                </button>

                <button
                  type="button"
                  disabled={!isFormValid}
                  onClick={handlePublishPost}
                  className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting || isMediaUploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{submitting ? "Paylaşılıyor..." : "Şimdi Paylaş"}</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      <AnimatePresence>
        {showMusicPicker && (
          <MusicPickerSheet
            asModal
            hideVideoMuteToggle
            confirmLabel="Gönderiye Ekle"
            subtitleLabel="Gönderin için iTunes kataloğundan parça ve kesit seç"
            selectedMusic={selectedMusic}
            onSelectMusic={(track) => {
              setSelectedMusic(track);
              setShowMusicPicker(false);
            }}
            onRemoveMusic={() => {
              setSelectedMusic(null);
              setShowMusicPicker(false);
            }}
            onClose={() => setShowMusicPicker(false)}
          />
        )}
      </AnimatePresence>

      <GencAiInlineAssistant
        open={showAiAssistant}
        onClose={() => setShowAiAssistant(false)}
        context="post"
        currentText={content}
        maxLength={2000}
        onApplyText={(next) => setContent(next.slice(0, 2000))}
        onAppendText={(next) =>
          setContent((prev) => (prev.trim() ? `${prev.trim()}\n\n${next}` : next).slice(0, 2000))
        }
        onApplyHashtags={(hashtags) => {
          setTags((prev) => {
            const next = [...prev];
            for (const raw of hashtags) {
              const clean = raw
                .replace(/^#+/, "")
                .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "")
                .toLowerCase();
              if (clean && !next.includes(clean) && next.length < 15) {
                next.push(clean);
              }
            }
            return next;
          });
        }}
      />
    </div>
  );
}
export default CreatePostPage;
