import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  ImagePlus,
  Layers,
  Loader2,
  Menu,
  MessageSquarePlus,
  Moon,
  PanelLeftOpen,
  PenTool,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  ThumbsDown,
  ThumbsUp,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { useAuthStore } from "../context/useAuth";
import { useThemeStore } from "../context/useTheme";
import { toast } from "../components/ui/Toast";
import { Avatar } from "../components/ui/Avatar";
import { cn } from "../lib/utils";
import {
  activateMessageVersion,
  createGenAiChat,
  deleteGenAiChat,
  getGenAiChat,
  getGenAiConfig,
  getGenAiOnboarding,
  getGenAiUsage,
  getHuwenModelMeta,
  listGenAiChats,
  streamGenAiMessage,
  streamGenAiRegenerate,
  submitMessageFeedback,
  updateGenAiChat,
  updateGenAiOnboarding,
  type GenAiChat,
  type GenAiChatMode,
  type GenAiMessage,
  type GenAiOnboardingState,
  type GenAiProfile,
  type GenAiPublicConfig,
  type GenAiUsageSummary,
} from "../lib/genaiApi";
import { GencAiBrandMark } from "../components/genai/GencAiBrandMark";
import { GencAiWelcome } from "../components/genai/GencAiWelcome";
import { GencAiSpotlightTour } from "../components/genai/GencAiSpotlightTour";
import { GencAiSidebar } from "../components/genai/GencAiSidebar";
import { SafeMarkdown } from "../components/genai/SafeMarkdown";
import { getSocialHomeHref } from "../layouts/GencAiStandaloneLayout";

const CHAT_MODE_OPTIONS: Array<{
  id: GenAiChatMode;
  label: string;
  shortLabel: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "general",
    label: "Genel",
    shortLabel: "Genel",
    placeholder: "Genç AI'a bir soru sor, fikir geliştir veya metin yaz...",
    icon: Sparkles,
  },
  {
    id: "creative",
    label: "Yaratıcı Yazar",
    shortLabel: "Yazar",
    placeholder: "Gönderi fikri, hikâye kurgusu veya yaratıcı metin iste...",
    icon: PenTool,
  },
  {
    id: "code",
    label: "Kod & Teknoloji",
    shortLabel: "Kod",
    placeholder: "Kodunu yapıştır, hata ayıkla veya mimari tasarla...",
    icon: Code2,
  },
  {
    id: "study",
    label: "Ders & Özet",
    shortLabel: "Ders",
    placeholder: "Anlamadığın konuyu veya özetlemek istediğin notu yaz...",
    icon: BookOpen,
  },
];

const EMPTY_SUGGESTIONS = [
  {
    title: "Proje Fikri",
    text: "Bir proje fikrini birlikte geliştirelim.",
  },
  {
    title: "Konu Anlatımı",
    text: "Anlamadığım konuyu basitçe açıkla.",
  },
  {
    title: "Metin Düzenleme",
    text: "Bu metni daha anlaşılır hâle getir.",
  },
  {
    title: "Kod İnceleme",
    text: "Kodumda nerede hata olduğunu anlamama yardım et.",
  },
  {
    title: "Sunum Taslağı",
    text: "Bir sunum taslağı oluşturalım.",
  },
];

function formatResetTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

const MAX_VISION_DATA_URL_CHARS = 165_000;

async function prepareImageDataUrl(file: File): Promise<{
  dataUrl: string;
  name: string;
}> {
  const mime = (file.type || "").toLowerCase();
  const allowedTypes = [
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "image/gif",
    "image/bmp",
  ];
  const looksLikeImageByName = /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name || "");
  if (mime && !allowedTypes.includes(mime) && !mime.startsWith("image/")) {
    throw new Error("Yalnızca PNG, JPG, WEBP ve ekran görüntüsü görselleri desteklenir.");
  }
  if (!mime && !looksLikeImageByName) {
    throw new Error("Yalnızca PNG, JPG, WEBP ve ekran görüntüsü görselleri desteklenir.");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Görsel boyutu en fazla 15 MB olabilir.");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Görsel okunamadı."));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawDataUrl) {
        reject(new Error("Görsel okunamadı."));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("Görsel yüklenemedi."));
      img.onload = () => {
        const dimensionSteps = [1120, 960, 800, 640, 512];
        const qualitySteps = [0.84, 0.72, 0.6, 0.48, 0.36];
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, name: file.name || "ekran-goruntusu.jpg" });
          return;
        }

        let bestDataUrl = "";

        for (const maxDim of dimensionSteps) {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.max(1, Math.round((height * maxDim) / width));
              width = maxDim;
            } else {
              width = Math.max(1, Math.round((width * maxDim) / height));
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          // Fill white background so transparent PNG screenshots never turn black in JPEG
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          for (const quality of qualitySteps) {
            const candidate = canvas.toDataURL("image/jpeg", quality);
            bestDataUrl = candidate;
            if (candidate.length <= MAX_VISION_DATA_URL_CHARS) {
              resolve({
                dataUrl: candidate,
                name: file.name || "ekran-goruntusu.jpg",
              });
              return;
            }
          }
        }

        resolve({
          dataUrl: bestDataUrl || rawDataUrl,
          name: file.name || "ekran-goruntusu.jpg",
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function GencAiPage() {
  useSEO({
    title: "Genç AI (Huwen) — Yapay Zeka Asistanı | Genç Sosyal",
    description:
      "Huwen 1.1 ve Huwen 1.9 modelleriyle güçlendirilen Genç AI; kodlama, ders özeti, yaratıcı yazarlık ve Genç Sosyal gönderi yazımı için tam ekran yapay zekâ asistanı.",
    canonicalPath: "/ai",
    allowIndexing: true,
  });

  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();
  const { actualTheme, toggleTheme } = useThemeStore();
  const userDisplayName = user?.displayName || user?.username || "Üye";
  const socialHome = useMemo(() => getSocialHomeHref(), []);

  // Boot & configuration state
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [config, setConfig] = useState<GenAiPublicConfig | null>(null);
  const [onboarding, setOnboarding] = useState<GenAiOnboardingState | null>(null);
  const [usage, setUsage] = useState<GenAiUsageSummary | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  // Welcome & interactive spotlight tour state
  const [showWelcome, setShowWelcome] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  // Layout state
  const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Chat list & pagination state
  const [chats, setChats] = useState<GenAiChat[]>([]);
  const [chatsLoading, setChatsLoading] = useState(false);
  const [chatsPage, setChatsPage] = useState(1);
  const [chatsHasMore, setChatsHasMore] = useState(false);
  const [loadingMoreChats, setLoadingMoreChats] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  // Active conversation state
  const [activeChat, setActiveChat] = useState<GenAiChat | null>(null);
  const [messages, setMessages] = useState<GenAiMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<GenAiProfile>("fast");
  const [selectedMode, setSelectedMode] = useState<GenAiChatMode>("general");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Composer & streaming state
  const [draft, setDraft] = useState("");
  const [attachedImage, setAttachedImage] = useState<{
    dataUrl: string;
    name: string;
  } | null>(null);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [previewLightboxUrl, setPreviewLightboxUrl] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<number | null>(null);
  const [activeErrorBanner, setActiveErrorBanner] = useState<{
    code: string;
    message: string;
    retryPrompt?: string;
    retryImageDataUrl?: string | null;
    retryEditMessageId?: number;
    resetAt?: string;
  } | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);
  const [liveStatusAnnouncement, setLiveStatusAnnouncement] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const sendLockRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Track online/offline status honestly
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Cancel in-flight stream cleanly on page unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Debounce sidebar search
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 240);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draft]);

  const refreshUsage = useCallback(async () => {
    try {
      const u = await getGenAiUsage();
      setUsage(u);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadChatList = useCallback(
    async (pageNum = 1, append = false) => {
      if (append) setLoadingMoreChats(true);
      else setChatsLoading(true);
      try {
        const res = await listGenAiChats({
          page: pageNum,
          limit: 25,
          q: debouncedQuery || undefined,
          archived: showArchived,
        });
        setChats((prev) => (append ? [...prev, ...res.items] : res.items));
        setChatsPage(res.pagination.page);
        setChatsHasMore(res.pagination.hasMore);
      } catch {
        // Non-fatal
      } finally {
        setChatsLoading(false);
        setLoadingMoreChats(false);
      }
    },
    [debouncedQuery, showArchived]
  );

  // Initial load: config, onboarding, usage
  const loadBootData = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const [cfg, onb, usg] = await Promise.all([
        getGenAiConfig(),
        getGenAiOnboarding(),
        getGenAiUsage().catch(() => null),
      ]);
      setConfig(cfg);
      setOnboarding(onb);
      if (usg) setUsage(usg);
      setSelectedProfile(cfg.effectiveDefaultProfile || cfg.defaultProfile || "fast");
      setShowWelcome(onb.shouldShowWelcome);
    } catch (err: any) {
      setBootError(err?.message || "Genç AI yüklenirken bir hata oluştu.");
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setBootLoading(false);
      return;
    }
    loadBootData();
  }, [authLoading, isAuthenticated, loadBootData]);

  useEffect(() => {
    if (isAuthenticated && !bootLoading && !bootError) {
      loadChatList(1, false);
    }
  }, [isAuthenticated, bootLoading, bootError, loadChatList]);

  const scrollToBottom = useCallback((instant = false) => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    messagesEndRef.current?.scrollIntoView({
      behavior: instant || reducedMotion ? "auto" : "smooth",
      block: "end",
    });
  }, []);

  const handleSelectChat = useCallback(async (chatId: number) => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setIsStreaming(false);
      setStreamingMessageId(null);
    }

    setMobileDrawerOpen(false);
    setChatLoading(true);
    setActiveErrorBanner(null);
    setEditingMessageId(null);
    try {
      const data = await getGenAiChat(chatId);
      setActiveChat(data.chat);
      setMessages(data.messages);
      setSelectedProfile(data.chat.profile);
      window.setTimeout(() => scrollToBottom(true), 60);
    } catch (err: any) {
      toast.error(err?.message || "Sohbet yüklenemedi.");
    } finally {
      setChatLoading(false);
    }
  }, [scrollToBottom]);

  const handleNewChat = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setIsStreaming(false);
      setStreamingMessageId(null);
    }
    setActiveChat(null);
    setMessages([]);
    setActiveErrorBanner(null);
    setEditingMessageId(null);
    setMobileDrawerOpen(false);
    if (config) {
      setSelectedProfile(config.effectiveDefaultProfile || config.defaultProfile || "fast");
    }
    window.setTimeout(() => textareaRef.current?.focus(), 60);
  }, [config]);

  const handleProfileChange = async (nextProfile: GenAiProfile) => {
    setProfileMenuOpen(false);
    // Preserve draft text strictly when changing profile!
    setSelectedProfile(nextProfile);
    if (activeChat && activeChat.profile !== nextProfile) {
      try {
        const updated = await updateGenAiChat(activeChat.id, { profile: nextProfile });
        setActiveChat(updated);
        setChats((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      } catch {
        // Local profile still applies to next message
      }
    }
  };

  // Group assistant versions for clean rendering with version switcher
  const visibleTimeline = useMemo(() => {
    const groupsById = new Map<string, GenAiMessage[]>();
    for (const msg of messages) {
      if (msg.role === "assistant" && msg.versionGroupId) {
        const list = groupsById.get(msg.versionGroupId) || [];
        list.push(msg);
        groupsById.set(msg.versionGroupId, list);
      }
    }

    const seenGroups = new Set<string>();
    const items: Array<{ message: GenAiMessage; versions: GenAiMessage[] }> = [];

    for (const msg of messages) {
      if (msg.role === "assistant" && msg.versionGroupId) {
        if (seenGroups.has(msg.versionGroupId)) continue;
        seenGroups.add(msg.versionGroupId);
        const versions = (groupsById.get(msg.versionGroupId) || [msg]).sort(
          (a, b) => a.versionIndex - b.versionIndex
        );
        const active = versions.find((v) => v.isActiveVersion) || versions[versions.length - 1];
        items.push({ message: active, versions });
      } else {
        items.push({ message: msg, versions: [msg] });
      }
    }
    return items;
  }, [messages]);

  const handleSwitchVersion = async (chatId: number, targetMessage: GenAiMessage) => {
    if (!targetMessage.versionGroupId) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.versionGroupId === targetMessage.versionGroupId
          ? { ...m, isActiveVersion: m.id === targetMessage.id }
          : m
      )
    );
    try {
      await activateMessageVersion(chatId, targetMessage.id);
    } catch {
      // Revert only if reload needed
    }
  };

  const handleStopStreaming = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const handleSelectImageFile = useCallback(async (file: File | null | undefined) => {
    if (!file) return;
    setImageProcessing(true);
    try {
      const prepared = await prepareImageDataUrl(file);
      setAttachedImage(prepared);
      toast.success("Görsel eklendi — sorunu yazıp gönderebilirsin.");
      window.setTimeout(() => textareaRef.current?.focus(), 40);
    } catch (err: any) {
      toast.error(err?.message || "Görsel eklenemedi.");
    } finally {
      setImageProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, []);

  // Allow pasting screenshots with Ctrl+V / Cmd+V anywhere on the Genç AI workspace
  useEffect(() => {
    if (!isAuthenticated || showWelcome) return;
    const onWindowPaste = (e: ClipboardEvent) => {
      if (isStreaming) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleSelectImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, [isAuthenticated, showWelcome, isStreaming, handleSelectImageFile]);

  const executeSend = async (
    contentToSend: string,
    editId?: number,
    imageOverride?: string | null
  ) => {
    const rawTrimmed = contentToSend.trim();
    const imageToSend =
      imageOverride !== undefined ? imageOverride : attachedImage?.dataUrl || null;
    const trimmed =
      rawTrimmed || (imageToSend ? "Bu görseli inceleyip detaylıca açıklar mısın?" : "");

    if ((!trimmed && !imageToSend) || sendLockRef.current || isStreaming) return;

    if (!isOnline) {
      setActiveErrorBanner({
        code: "OFFLINE",
        message: "İnternet bağlantın kesildi. Bağlantın geri geldiğinde tekrar gönderebilirsin.",
        retryPrompt: trimmed,
        retryImageDataUrl: imageToSend,
        retryEditMessageId: editId,
      });
      return;
    }

    if (config && trimmed.length > config.limits.maxInputChars) {
      toast.error(`Mesajın en fazla ${config.limits.maxInputChars} karakter olabilir.`);
      return;
    }

    sendLockRef.current = true;
    setActiveErrorBanner(null);

    const savedDraft = draft;
    const savedAttachedImage = attachedImage;
    const savedEditId = editingMessageId;

    try {
      let targetChat = activeChat;
      if (!targetChat) {
        targetChat = await createGenAiChat({ profile: selectedProfile });
        setActiveChat(targetChat);
        setChats((prev) => [targetChat!, ...prev]);
      }

      const tempUserId = -Date.now();
      const tempAssistantId = tempUserId - 1;
      const nowIso = new Date().toISOString();

      if (editId) {
        const idx = messages.findIndex((m) => m.id === editId);
        const kept = idx >= 0 ? messages.slice(0, idx) : messages;
        const previousImg = idx >= 0 ? messages[idx].imageDataUrl : null;
        setMessages([
          ...kept,
          {
            id: editId,
            chatId: targetChat.id,
            role: "user",
            content: trimmed,
            imageDataUrl: imageToSend ?? previousImg ?? null,
            status: "completed",
            profile: selectedProfile,
            parentMessageId: null,
            versionGroupId: null,
            versionIndex: 1,
            totalVersions: 1,
            isActiveVersion: true,
            errorCode: null,
            feedback: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          {
            id: tempAssistantId,
            chatId: targetChat.id,
            role: "assistant",
            content: "",
            status: "streaming",
            profile: selectedProfile,
            parentMessageId: editId,
            versionGroupId: `temp-${tempAssistantId}`,
            versionIndex: 1,
            totalVersions: 1,
            isActiveVersion: true,
            errorCode: null,
            feedback: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: tempUserId,
            chatId: targetChat!.id,
            role: "user",
            content: trimmed,
            imageDataUrl: imageToSend,
            status: "completed",
            profile: selectedProfile,
            parentMessageId: null,
            versionGroupId: null,
            versionIndex: 1,
            totalVersions: 1,
            isActiveVersion: true,
            errorCode: null,
            feedback: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          {
            id: tempAssistantId,
            chatId: targetChat!.id,
            role: "assistant",
            content: "",
            status: "streaming",
            profile: selectedProfile,
            parentMessageId: tempUserId,
            versionGroupId: `temp-${tempAssistantId}`,
            versionIndex: 1,
            totalVersions: 1,
            isActiveVersion: true,
            errorCode: null,
            feedback: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ]);
      }

      setDraft("");
      setAttachedImage(null);
      setEditingMessageId(null);
      setIsStreaming(true);
      setStreamingMessageId(tempAssistantId);
      setLiveStatusAnnouncement("Genç AI yanıt hazırlıyor...");
      window.setTimeout(() => scrollToBottom(), 40);

      const controller = new AbortController();
      abortRef.current = controller;

      let resolvedAssistantId = tempAssistantId;
      let streamSucceeded = false;

      await streamGenAiMessage(
        targetChat.id,
        {
          content: trimmed,
          imageDataUrl: imageToSend,
          profile: selectedProfile,
          mode: selectedMode,
          editMessageId: editId,
        },
        {
          onMeta: (meta) => {
            resolvedAssistantId = meta.assistantMessageId;
            setStreamingMessageId(meta.assistantMessageId);
            if (meta.title && targetChat) {
              const updatedTitle = meta.title;
              setActiveChat((prev) => (prev ? { ...prev, title: updatedTitle } : prev));
              setChats((prev) =>
                prev.map((c) => (c.id === targetChat!.id ? { ...c, title: updatedTitle } : c))
              );
            }
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id === tempUserId && meta.userMessage) {
                  return meta.userMessage;
                }
                if (m.id === tempAssistantId) {
                  return {
                    ...m,
                    id: meta.assistantMessageId,
                    parentMessageId: meta.userMessage?.id ?? m.parentMessageId,
                    versionGroupId: meta.versionGroupId,
                    versionIndex: meta.versionIndex,
                  };
                }
                return m;
              })
            );
          },
          onDelta: (delta, msgId) => {
            const targetId = msgId || resolvedAssistantId;
            setMessages((prev) =>
              prev.map((m) => (m.id === targetId ? { ...m, content: m.content + delta } : m))
            );
          },
          onDone: (payload) => {
            streamSucceeded = true;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === payload.message.id || m.id === tempAssistantId ? payload.message : m
              )
            );
            setLiveStatusAnnouncement("Genç AI yanıtı tamamlandı.");
            loadChatList(1, false);
            refreshUsage();
          },
          onCancelled: (payload) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === payload.messageId || m.id === tempAssistantId
                  ? {
                      ...m,
                      content: payload.partialContent || m.content,
                      status: "cancelled",
                      errorCode: payload.code,
                    }
                  : m
              )
            );
            setLiveStatusAnnouncement("Yanıt üretimi durduruldu.");
            refreshUsage();
          },
          onError: (payload) => {
            // Preserve user's input text and attached image on failure so nothing is lost!
            setDraft((currentDraft) => (currentDraft.trim() ? currentDraft : rawTrimmed));
            if (savedAttachedImage) {
              setAttachedImage((curr) => curr || savedAttachedImage);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === payload.messageId || m.id === resolvedAssistantId || m.id === tempAssistantId
                  ? {
                      ...m,
                      content: payload.partialContent || m.content,
                      status: "failed",
                      errorCode: payload.code,
                    }
                  : m
              )
            );
            setActiveErrorBanner({
              code: payload.code,
              message: payload.message,
              retryPrompt: trimmed,
              retryImageDataUrl: imageToSend,
              retryEditMessageId: editId,
              resetAt: payload.resetAt,
            });
            setLiveStatusAnnouncement(payload.message);
            refreshUsage();
          },
        },
        controller.signal
      );

      if (!streamSucceeded && controller.signal.aborted) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === resolvedAssistantId || m.id === tempAssistantId
              ? { ...m, status: "cancelled" }
              : m
          )
        );
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) => (m.status === "streaming" ? { ...m, status: "cancelled" } : m))
        );
        setLiveStatusAnnouncement("Yanıt üretimi durduruldu.");
      } else {
        setDraft(savedDraft || rawTrimmed);
        if (savedAttachedImage) setAttachedImage(savedAttachedImage);
        setEditingMessageId(savedEditId);
        setActiveErrorBanner({
          code: err?.code || "SEND_ERROR",
          message: err?.message || "Mesaj gönderilemedi. Bağlantını kontrol edip tekrar dene.",
          retryPrompt: trimmed,
          retryImageDataUrl: imageToSend,
          retryEditMessageId: editId,
        });
      }
    } finally {
      abortRef.current = null;
      sendLockRef.current = false;
      setIsStreaming(false);
      setStreamingMessageId(null);
    }
  };

  const handleRegenerate = async (assistantMessage: GenAiMessage) => {
    if (!activeChat || isStreaming || sendLockRef.current) return;
    sendLockRef.current = true;
    setActiveErrorBanner(null);

    const tempNewId = -Date.now();
    const versionGroupId = assistantMessage.versionGroupId || `vg-${assistantMessage.id}`;
    const existingCount = messages.filter((m) => m.versionGroupId === versionGroupId).length || 1;
    const nextIdx = existingCount + 1;

    setMessages((prev) => [
      ...prev.map((m) =>
        m.versionGroupId === versionGroupId ? { ...m, isActiveVersion: false } : m
      ),
      {
        id: tempNewId,
        chatId: activeChat.id,
        role: "assistant",
        content: "",
        status: "streaming",
        profile: selectedProfile,
        parentMessageId: assistantMessage.parentMessageId,
        versionGroupId,
        versionIndex: nextIdx,
        totalVersions: nextIdx,
        isActiveVersion: true,
        errorCode: null,
        feedback: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    setIsStreaming(true);
    setStreamingMessageId(tempNewId);
    const controller = new AbortController();
    abortRef.current = controller;

    let resolvedId = tempNewId;

    try {
      await streamGenAiRegenerate(
        activeChat.id,
        assistantMessage.id,
        { profile: selectedProfile },
        {
          onMeta: (meta) => {
            resolvedId = meta.assistantMessageId;
            setStreamingMessageId(meta.assistantMessageId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempNewId
                  ? {
                      ...m,
                      id: meta.assistantMessageId,
                      versionGroupId: meta.versionGroupId,
                      versionIndex: meta.versionIndex,
                      totalVersions: meta.totalVersions || m.totalVersions,
                    }
                  : m
              )
            );
          },
          onDelta: (delta, msgId) => {
            const targetId = msgId || resolvedId;
            setMessages((prev) =>
              prev.map((m) => (m.id === targetId ? { ...m, content: m.content + delta } : m))
            );
          },
          onDone: (payload) => {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id === payload.message.id || m.id === tempNewId) return payload.message;
                if (m.versionGroupId === payload.message.versionGroupId) {
                  return { ...m, totalVersions: payload.message.totalVersions, isActiveVersion: false };
                }
                return m;
              })
            );
            setLiveStatusAnnouncement("Yeni yanıt oluşturuldu.");
            refreshUsage();
          },
          onCancelled: (payload) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === payload.messageId || m.id === tempNewId
                  ? { ...m, content: payload.partialContent || m.content, status: "cancelled" }
                  : m
              )
            );
          },
          onError: (payload) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === payload.messageId || m.id === resolvedId || m.id === tempNewId
                  ? {
                      ...m,
                      content: payload.partialContent || m.content,
                      status: "failed",
                      errorCode: payload.code,
                    }
                  : m
              )
            );
            setActiveErrorBanner({
              code: payload.code,
              message: payload.message,
              resetAt: payload.resetAt,
            });
          },
        },
        controller.signal
      );
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setActiveErrorBanner({
          code: "REGEN_ERROR",
          message: err?.message || "Yanıt yeniden oluşturulamadı.",
        });
      }
    } finally {
      abortRef.current = null;
      sendLockRef.current = false;
      setIsStreaming(false);
      setStreamingMessageId(null);
    }
  };

  const handleCopyMessage = async (msg: GenAiMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMessageId(msg.id);
      toast.success("Yanıt kopyalandı.");
      window.setTimeout(() => setCopiedMessageId(null), 1600);
    } catch {
      toast.error("Kopyalama başarısız oldu.");
    }
  };

  const handleFeedback = async (msg: GenAiMessage, rating: "like" | "dislike") => {
    const next = msg.feedback === rating ? null : rating;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, feedback: next } : m)));
    try {
      await submitMessageFeedback(msg.id, next);
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, feedback: msg.feedback } : m))
      );
      toast.error("Geri bildirim kaydedilemedi.");
    }
  };

  // Welcome & Tour actions persisted on server
  const handleWelcomeStartNow = async () => {
    setShowWelcome(false);
    // On true first visit, launch interactive spotlight tour immediately inside workspace
    if (onboarding?.status === "not_started") {
      window.setTimeout(() => setTourOpen(true), 160);
    }
  };

  const handleWelcomeStartTour = () => {
    setShowWelcome(false);
    window.setTimeout(() => setTourOpen(true), 160);
  };

  const handleWelcomePickPrompt = (prompt: string) => {
    setShowWelcome(false);
    setDraft(prompt);
    if (onboarding?.status === "not_started") {
      // Mark skipped rather than completed so user knows tour wasn't completed yet
      updateGenAiOnboarding({ status: "skipped" })
        .then(setOnboarding)
        .catch(() => {});
    }
    window.setTimeout(() => textareaRef.current?.focus(), 80);
  };

  const handleTourComplete = async (opts: { hideTourForever: boolean }) => {
    setTourOpen(false);
    try {
      const updated = await updateGenAiOnboarding({
        status: "completed",
        tourVersion: config?.tourVersion || 1,
        hideTourForever: opts.hideTourForever,
      });
      setOnboarding(updated);
    } catch {
      // Non-fatal
    }
  };

  const handleTourSkip = async (opts: { hideTourForever: boolean }) => {
    setTourOpen(false);
    try {
      const updated = await updateGenAiOnboarding({
        status: "skipped",
        hideTourForever: opts.hideTourForever,
      });
      setOnboarding(updated);
    } catch {
      // Non-fatal
    }
  };

  const handleRestartTour = () => {
    setMobileDrawerOpen(false);
    setShowWelcome(false);
    setTourOpen(true);
  };

  // Sidebar CRUD callbacks
  const handleRenameChat = async (chatId: number, title: string) => {
    try {
      const updated = await updateGenAiChat(chatId, { title });
      setChats((prev) => prev.map((c) => (c.id === chatId ? updated : c)));
      if (activeChat?.id === chatId) setActiveChat(updated);
      toast.success("Sohbet adı güncellendi.");
    } catch (err: any) {
      toast.error(err?.message || "Başlık güncellenemedi.");
    }
  };

  const handleTogglePin = async (chat: GenAiChat) => {
    try {
      const updated = await updateGenAiChat(chat.id, { isPinned: !chat.isPinned });
      setChats((prev) =>
        prev
          .map((c) => (c.id === chat.id ? updated : c))
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
      );
      if (activeChat?.id === chat.id) setActiveChat(updated);
    } catch (err: any) {
      toast.error(err?.message || "Sabitleme güncellenemedi.");
    }
  };

  const handleToggleArchive = async (chat: GenAiChat) => {
    try {
      await updateGenAiChat(chat.id, { isArchived: !chat.isArchived });
      setChats((prev) => prev.filter((c) => c.id !== chat.id));
      if (activeChat?.id === chat.id) {
        setActiveChat(null);
        setMessages([]);
      }
      toast.success(chat.isArchived ? "Sohbet arşivden çıkarıldı." : "Sohbet arşivlendi.");
    } catch (err: any) {
      toast.error(err?.message || "Arşiv durumu güncellenemedi.");
    }
  };

  const handleDeleteChat = async (chatId: number) => {
    try {
      await deleteGenAiChat(chatId);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChat?.id === chatId) {
        setActiveChat(null);
        setMessages([]);
      }
      toast.success("Sohbet kalıcı olarak silindi.");
    } catch (err: any) {
      toast.error(err?.message || "Sohbet silinemedi.");
    }
  };

  const currentProfileInfo = useMemo(() => {
    const huwen = getHuwenModelMeta(selectedProfile);
    return (
      config?.profiles.find((p) => p.id === selectedProfile) || {
        id: selectedProfile,
        modelProfile: huwen.modelProfile,
        label: huwen.name,
        subtitle: huwen.subtitle,
        shortDescription: "",
        description: "",
        available: false,
        enabledByAdmin: true,
        configured: false,
        costWeight: 1,
      }
    );
  }, [config, selectedProfile]);

  const activeModeMeta = useMemo(
    () => CHAT_MODE_OPTIONS.find((m) => m.id === selectedMode) || CHAT_MODE_OPTIONS[0],
    [selectedMode]
  );

  // Public SEO-friendly Genç AI showcase when visitor is not logged in
  if (!authLoading && !isAuthenticated) {
    return (
      <div className="min-h-[100dvh] w-full bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] flex flex-col">
        <header className="h-14 px-4 sm:px-6 border-b border-[var(--md-sys-color-outline-variant)]/45 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <GencAiBrandMark size="sm" />
            <span className="font-bold text-[15px] tracking-tight">Genç AI</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)]">
              Huwen 1.1 &amp; 1.9
            </span>
          </div>
          <div className="flex items-center gap-2">
            {socialHome.external ? (
              <a
                href={socialHome.href}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
              >
                Genç Sosyal&apos;e Dön
              </a>
            ) : (
              <Link
                to={socialHome.href}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
              >
                Genç Sosyal&apos;e Dön
              </Link>
            )}
            <Link
              to="/login"
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-105 transition-all"
            >
              Giriş Yap
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16 flex flex-col justify-center gap-8">
          <div className="space-y-4 max-w-2xl">
            <GencAiBrandMark size="lg" />
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              Genç AI (Huwen) — Yapay Zeka Asistanı
            </h1>
            <p className="text-base text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Huwen 1.1 (Hızlı Yanıt) ve Huwen 1.9 (Derin Yanıt) modelleriyle kodlama, ders özeti,
              yaratıcı yazarlık ve Genç Sosyal gönderi taslaklarını tek yerden üret.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/login"
                className="min-h-[44px] px-6 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-sm inline-flex items-center justify-center hover:brightness-105 transition-all"
              >
                Giriş Yap ve Sohbete Başla
              </Link>
              <Link
                to="/register"
                className="min-h-[44px] px-6 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] font-semibold text-sm inline-flex items-center justify-center hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
              >
                Ücretsiz Hesap Oluştur
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/55 bg-[var(--md-sys-color-surface-container-low)] p-5 space-y-1.5">
              <h2 className="text-sm font-bold">Huwen 1.1 · Hızlı Yanıt</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Günlük sorular, hızlı özetler, hikâye sözleri ve sosyal medya metinleri için saniyeler içinde yanıt.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/55 bg-[var(--md-sys-color-surface-container-low)] p-5 space-y-1.5">
              <h2 className="text-sm font-bold">Huwen 1.9 · Derin Yanıt</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Algoritma, yazılım geliştirme, TEKNOFEST proje planlama ve kapsamlı ders analizleri için derin muhakeme.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/55 bg-[var(--md-sys-color-surface-container-low)] p-5 space-y-1.5">
              <h2 className="text-sm font-bold">Platform İçi Yazım Asistanı</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Gönderi oluştururken, hikâye düzenlerken veya biyografini yazarken sohbet geçmişini kirletmeden tek tıkla destek.
              </p>
            </div>
          </div>
        </main>

        <footer className="px-4 sm:px-6 py-4 border-t border-[var(--md-sys-color-outline-variant)]/40 text-xs text-[var(--md-sys-color-on-surface-variant)]">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link to="/explore" className="hover:text-[var(--md-sys-color-primary)]">Keşfet</Link>
            <Link to="/communities" className="hover:text-[var(--md-sys-color-primary)]">Topluluklar</Link>
            <Link to="/projects" className="hover:text-[var(--md-sys-color-primary)]">Projeler</Link>
            <Link to="/quiz" className="hover:text-[var(--md-sys-color-primary)]">Genç Quiz</Link>
            <Link to="/profile/gencsosyal" className="hover:text-[var(--md-sys-color-primary)]">@gencsosyal</Link>
            <Link to="/privacy" className="hover:text-[var(--md-sys-color-primary)]">Gizlilik Politikası</Link>
            <Link to="/kvkk" className="hover:text-[var(--md-sys-color-primary)]">KVKK Aydınlatma Metni</Link>
          </div>
        </footer>
      </div>
    );
  }

  // Boot skeleton
  if (bootLoading || authLoading) {
    return (
      <div className="h-[100dvh] w-full bg-[var(--md-sys-color-surface)] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <GencAiBrandMark size="lg" />
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
            <span>Genç AI hazırlanıyor...</span>
          </div>
        </div>
      </div>
    );
  }

  // Boot error state
  if (bootError) {
    return (
      <div className="h-[100dvh] w-full bg-[var(--md-sys-color-surface)] flex items-center justify-center p-6">
        <div className="max-w-md w-full m3-card rounded-2xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Genç AI başlatılamadı
            </h1>
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
              {bootError}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={loadBootData}
              className="px-4 h-10 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tekrar Dene</span>
            </button>
            <Link
              to="/"
              className="px-4 h-10 rounded-xl border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Genç Sosyal&apos;e Dön</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // First-visit welcome screen
  if (showWelcome) {
    return (
      <GencAiWelcome
        userName={userDisplayName}
        isConfigured={Boolean(config?.isConfigured)}
        maintenanceMessage={config?.maintenanceMessage || null}
        onStartNow={handleWelcomeStartNow}
        onStartTour={handleWelcomeStartTour}
        onPickPrompt={handleWelcomePickPrompt}
      />
    );
  }

  const maxChars = config?.limits.maxInputChars || 6000;
  const charRemaining = maxChars - draft.length;
  const isServiceUnavailable = Boolean(
    config && (config.status !== "enabled" || !config.isConfigured || !currentProfileInfo.available)
  );

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]">
      {/* Screen reader polite status announcements (never token-by-token spam) */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveStatusAnnouncement}
      </div>

      {/* Desktop Collapsible Sidebar */}
      {sidebarOpenDesktop && (
        <div className="hidden lg:block w-[290px] xl:w-[308px] h-full shrink-0">
          <GencAiSidebar
            chats={chats}
            activeChatId={activeChat?.id ?? null}
            loading={chatsLoading}
            hasMore={chatsHasMore}
            loadingMore={loadingMoreChats}
            searchQuery={searchQuery}
            showArchived={showArchived}
            userDisplayName={userDisplayName}
            userAvatarUrl={user?.avatarUrl}
            userHandle={user?.username}
            onSearchChange={setSearchQuery}
            onToggleArchived={setShowArchived}
            onSelectChat={handleSelectChat}
            onNewChat={handleNewChat}
            onRenameChat={handleRenameChat}
            onTogglePin={handleTogglePin}
            onToggleArchive={handleToggleArchive}
            onDeleteChat={handleDeleteChat}
            onLoadMore={() => loadChatList(chatsPage + 1, true)}
            onCollapseOrClose={() => setSidebarOpenDesktop(false)}
            onRestartTour={handleRestartTour}
          />
        </div>
      )}

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Genç AI sohbet menüsü"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-[86vw] max-w-[320px] h-full shadow-2xl">
            <GencAiSidebar
              chats={chats}
              activeChatId={activeChat?.id ?? null}
              loading={chatsLoading}
              hasMore={chatsHasMore}
              loadingMore={loadingMoreChats}
              searchQuery={searchQuery}
              showArchived={showArchived}
              userDisplayName={userDisplayName}
              userAvatarUrl={user?.avatarUrl}
              userHandle={user?.username}
              isMobileDrawer
              onSearchChange={setSearchQuery}
              onToggleArchived={setShowArchived}
              onSelectChat={handleSelectChat}
              onNewChat={handleNewChat}
              onRenameChat={handleRenameChat}
              onTogglePin={handleTogglePin}
              onToggleArchive={handleToggleArchive}
              onDeleteChat={handleDeleteChat}
              onLoadMore={() => loadChatList(chatsPage + 1, true)}
              onCollapseOrClose={() => setMobileDrawerOpen(false)}
              onRestartTour={handleRestartTour}
            />
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Minimal Standalone Top Workspace Bar */}
        <header className="border-b border-[var(--lg-border)] bg-[var(--md-sys-color-surface)]/92 backdrop-blur-md shrink-0 z-20">
          <div className="h-14 sm:h-15 px-3 sm:px-5 flex items-center justify-between gap-2">
            {/* Left: Sidebar Toggle + Genç AI Logo & Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                data-tour={!sidebarOpenDesktop ? "genai-history" : undefined}
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Sohbet geçmişini aç"
                className="lg:hidden min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>

              {!sidebarOpenDesktop && (
                <button
                  type="button"
                  data-tour="genai-history"
                  onClick={() => setSidebarOpenDesktop(true)}
                  aria-label="Sohbet geçmişi panelini aç"
                  className="hidden lg:inline-flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                >
                  <PanelLeftOpen className="w-5 h-5" />
                </button>
              )}

              <div
                data-tour={sidebarOpenDesktop ? undefined : "genai-brand"}
                className="flex items-center gap-2 min-w-0"
              >
                <GencAiBrandMark size="xs" />
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm sm:text-[15px] font-bold tracking-tight truncate">
                    Genç AI
                  </span>
                  <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] text-[10px] font-bold tracking-wide">
                    {getHuwenModelMeta(selectedProfile).name}
                  </span>
                </div>
              </div>

              {/* Desktop Mode Selector */}
              <div
                role="tablist"
                aria-label="Genç AI çalışma modu"
                className="hidden xl:flex items-center gap-1 ml-3 p-1 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]"
              >
                {CHAT_MODE_OPTIONS.map((mode) => {
                  const Icon = mode.icon;
                  const active = selectedMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedMode(mode.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 h-7 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                        active
                          ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-primary)] shadow-2xs border border-[var(--lg-border)]"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Controls: Huwen Model Selector + Return to Genç Sosyal + Theme + Avatar */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Huwen 1.1 / Huwen 1.9 Model Selector */}
              <div className="relative" data-tour="genai-profile">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={profileMenuOpen}
                  aria-label="Huwen model profilini seç"
                  className="h-9 px-2.5 sm:px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                >
                  {selectedProfile === "advanced" ? (
                    <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  ) : (
                    <Zap className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                  )}
                  <span className="truncate max-w-[92px] sm:max-w-none">
                    {getHuwenModelMeta(selectedProfile).name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                </button>

                {profileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setProfileMenuOpen(false)}
                    />
                    <div
                      role="listbox"
                      aria-label="Genç AI Huwen modelleri"
                      className="absolute right-0 top-11 z-40 w-[290px] sm:w-[320px] rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xl p-2 space-y-1.5"
                    >
                      <div className="px-2.5 pt-1 pb-0.5 flex items-center justify-between text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        <span>Huwen Model Serisi</span>
                        {usage && (
                          <span className="tabular-nums">
                            Kalan: {usage.remainingUnits}/{usage.dailyLimit}
                          </span>
                        )}
                      </div>
                      {(config?.profiles || []).map((prof) => {
                        const isSelected = prof.id === selectedProfile;
                        const huwen = getHuwenModelMeta(prof.id);
                        return (
                          <button
                            key={prof.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleProfileChange(prof.id)}
                            className={cn(
                              "w-full text-left p-3 rounded-xl border transition-all cursor-pointer",
                              isSelected
                                ? "bg-[var(--md-sys-color-primary-container)]/55 border-[var(--md-sys-color-primary)]/45"
                                : "border-transparent hover:bg-[var(--md-sys-color-surface-container)]",
                              !prof.available && "opacity-70"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {prof.id === "advanced" ? (
                                  <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
                                ) : (
                                  <Zap className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                                )}
                                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                                  {huwen.name}
                                </span>
                                <span className="text-[10.5px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                                  · {prof.subtitle || huwen.subtitle}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {!prof.available && (
                                  <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                    {!prof.enabledByAdmin ? "Kapalı" : "Yapılandırılmamış"}
                                  </span>
                                )}
                                {isSelected && (
                                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                                )}
                              </div>
                            </div>
                            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-snug">
                              {prof.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Compact Return to Genç Sosyal Button */}
              {socialHome.external ? (
                <a
                  href={socialHome.href}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  <span className="hidden md:inline">Genç Sosyal&apos;e Dön</span>
                  <span className="md:hidden">Sosyal</span>
                </a>
              ) : (
                <Link
                  to={socialHome.href}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  <span className="hidden md:inline">Genç Sosyal&apos;e Dön</span>
                  <span className="md:hidden">Sosyal</span>
                </Link>
              )}

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
                title={actualTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer shrink-0"
              >
                {actualTheme === "dark" ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              {/* Tour Helper (desktop) */}
              <button
                type="button"
                onClick={handleRestartTour}
                title="Nasıl çalışır?"
                aria-label="İlk kullanım rehberini başlat"
                className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer shrink-0"
              >
                <Compass className="w-4 h-4" />
              </button>

              {/* Mobile New Chat */}
              <button
                type="button"
                onClick={handleNewChat}
                aria-label="Yeni sohbet"
                className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer shrink-0"
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>

              {/* User Avatar */}
              {user && (
                <Link
                  to={`/profile/${user.username}`}
                  title={`${userDisplayName} (@${user.username})`}
                  aria-label="Profiline git"
                  className="hidden sm:inline-flex items-center justify-center rounded-full ring-1 ring-[var(--lg-border)] hover:ring-[var(--md-sys-color-primary)] transition-all shrink-0"
                >
                  <Avatar
                    url={user.avatarUrl}
                    name={userDisplayName}
                    size="xs"
                    className="w-8 h-8"
                  />
                </Link>
              )}
            </div>
          </div>

          {/* Compact Mode Bar for Tablet & Mobile (< xl) */}
          <div className="xl:hidden px-3 sm:px-5 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {CHAT_MODE_OPTIONS.map((mode) => {
              const Icon = mode.icon;
              const active = selectedMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSelectedMode(mode.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 h-8 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0",
                    active
                      ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]/40"
                      : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Honest Status Banners (Offline / Maintenance / Unconfigured) */}
        {!isOnline && (
          <div className="px-4 py-2.5 bg-rose-500/12 border-b border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>İnternet bağlantısı yok. Bağlantın döndüğünde sohbete devam edebilirsin.</span>
          </div>
        )}

        {config && config.status !== "enabled" && (
          <div className="px-4 py-2.5 bg-amber-500/12 border-b border-amber-500/25 text-amber-800 dark:text-amber-200 text-xs font-medium flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {config.maintenanceMessage ||
                "Genç AI şu anda geçici olarak kullanılamıyor."}
            </span>
          </div>
        )}

        {config && config.status === "enabled" && !config.isConfigured && (
          <div className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/25 text-amber-800 dark:text-amber-200 text-xs font-medium flex items-center justify-center gap-2 text-center">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Genç AI şu anda kullanılamıyor; yönetici sunucu yapılandırmasını kontrol etmeli.
            </span>
          </div>
        )}

        {/* Messages Scroll Area */}
        <main className="flex-1 overflow-y-auto px-3 sm:px-6">
          {chatLoading ? (
            <div className="max-w-3xl mx-auto py-8 space-y-5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-2.5 animate-pulse">
                  <div className="h-10 w-2/3 ml-auto rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
                  <div className="h-24 w-5/6 rounded-2xl bg-[var(--md-sys-color-surface-container-low)]" />
                </div>
              ))}
            </div>
          ) : visibleTimeline.length === 0 ? (
            /* Empty Workspace State */
            <div className="max-w-3xl mx-auto min-h-full py-8 sm:py-12 flex flex-col items-center justify-center">
              <div className="text-center space-y-3 max-w-xl">
                <div className="flex justify-center">
                  <GencAiBrandMark size="lg" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Bugün ne üzerinde çalışıyoruz?
                </h1>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Fikirlerini geliştir, öğren, üret ve keşfet. Aşağıdan bir başlangıç seçebilir ya da doğrudan sorunu yazabilirsin.
                </p>
              </div>

              {/* 5 Prompt Cards — fills composer, never sends without user action */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-7">
                {EMPTY_SUGGESTIONS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      setDraft(item.text);
                      textareaRef.current?.focus();
                    }}
                    className="text-left p-3.5 rounded-2xl m3-card border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/45 transition-all cursor-pointer group"
                  >
                    <div className="text-xs font-bold text-[var(--md-sys-color-primary)]">
                      {item.title}
                    </div>
                    <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface)] mt-1 leading-snug group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {item.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Conversation Thread */
            <div className="max-w-3xl mx-auto py-6 space-y-6">
              {visibleTimeline.map(({ message, versions }) => {
                const isUser = message.role === "user";
                const isThisStreaming =
                  isStreaming && (message.id === streamingMessageId || message.status === "streaming");
                const currentVersionIdx = versions.findIndex((v) => v.id === message.id);

                if (isUser) {
                  return (
                    <div key={message.id} className="flex justify-end group">
                      <div className="max-w-[88%] sm:max-w-[78%] space-y-1.5">
                        {message.imageDataUrl && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setPreviewLightboxUrl(message.imageDataUrl || null)}
                              aria-label="Görseli büyüt"
                              className="overflow-hidden rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] shadow-xs hover:brightness-105 transition-all cursor-pointer"
                            >
                              <img
                                src={message.imageDataUrl}
                                alt="Paylaşılan görsel"
                                className="max-h-[260px] max-w-[280px] sm:max-w-[340px] object-contain"
                              />
                            </button>
                          </div>
                        )}
                        <div className="px-4 py-3 rounded-2xl rounded-tr-sm bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[14.5px] leading-relaxed whitespace-pre-wrap break-words shadow-xs">
                          {message.content}
                        </div>
                        <div className="flex items-center justify-end gap-1.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          {!isStreaming && message.id > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft(message.content);
                                setEditingMessageId(message.id);
                                textareaRef.current?.focus();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Düzenle</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={message.id} className="flex items-start gap-3">
                    <GencAiBrandMark size="xs" className="mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                          Genç AI
                        </span>
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {getHuwenModelMeta(message.profile).name} · {getHuwenModelMeta(message.profile).subtitle}
                        </span>
                        {isThisStreaming && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-sys-color-primary)]">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Yanıt akıyor</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[14.5px] text-[var(--md-sys-color-on-surface)] break-words">
                        {message.content ? (
                          <SafeMarkdown content={message.content} />
                        ) : isThisStreaming ? (
                          <div className="flex items-center gap-2 py-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--md-sys-color-primary)]" />
                            <span>Bağlantı kuruldu, yanıt bekleniyor...</span>
                          </div>
                        ) : message.status === "failed" ? (
                          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs">
                            Bu yanıt oluşturulamadı. Aşağıdan tekrar deneyebilirsin.
                          </div>
                        ) : message.status === "cancelled" ? (
                          <div className="text-xs italic text-[var(--md-sys-color-on-surface-variant)]">
                            Yanıt üretimi durduruldu.
                          </div>
                        ) : null}
                      </div>

                      {/* Assistant Action Row */}
                      {!isThisStreaming && message.id > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {/* Version Switcher when regenerated */}
                          {versions.length > 1 && activeChat && (
                            <div className="inline-flex items-center gap-0.5 mr-1 px-1.5 h-7 rounded-lg bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[11px] font-semibold tabular-nums">
                              <button
                                type="button"
                                disabled={currentVersionIdx <= 0}
                                onClick={() =>
                                  handleSwitchVersion(activeChat.id, versions[currentVersionIdx - 1])
                                }
                                aria-label="Önceki yanıt sürümü"
                                className="p-0.5 disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <span>
                                {currentVersionIdx + 1} / {versions.length}
                              </span>
                              <button
                                type="button"
                                disabled={currentVersionIdx >= versions.length - 1}
                                onClick={() =>
                                  handleSwitchVersion(activeChat.id, versions[currentVersionIdx + 1])
                                }
                                aria-label="Sonraki yanıt sürümü"
                                className="p-0.5 disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {message.content && (
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(message)}
                              aria-label="Yanıtı kopyala"
                              className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-xs text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                            >
                              {copiedMessageId === message.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  <span>Kopyalandı</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Kopyala</span>
                                </>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleFeedback(message, "like")}
                            aria-label="Yanıtı beğen"
                            aria-pressed={message.feedback === "like"}
                            className={cn(
                              "p-1.5 rounded-lg transition-colors cursor-pointer",
                              message.feedback === "like"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]"
                            )}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleFeedback(message, "dislike")}
                            aria-label="Yanıtı beğenme"
                            aria-pressed={message.feedback === "dislike"}
                            className={cn(
                              "p-1.5 rounded-lg transition-colors cursor-pointer",
                              message.feedback === "dislike"
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]"
                            )}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isStreaming}
                            onClick={() => handleRegenerate(message)}
                            aria-label="Yanıtı yeniden oluştur"
                            className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-xs text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Yeniden Oluştur</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Inline Error & Retry Banner */}
              {activeErrorBanner && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs sm:text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">{activeErrorBanner.message}</p>
                      {activeErrorBanner.resetAt && (
                        <p className="text-[11.5px] opacity-85">
                          Tahmini yenilenme: {formatResetTime(activeErrorBanner.resetAt)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(activeErrorBanner.retryPrompt || activeErrorBanner.retryImageDataUrl) && (
                      <button
                        type="button"
                        onClick={() =>
                          executeSend(
                            activeErrorBanner.retryPrompt || "",
                            activeErrorBanner.retryEditMessageId,
                            activeErrorBanner.retryImageDataUrl
                          )
                        }
                        className="px-3 h-8 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Tekrar Dene</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveErrorBanner(null)}
                      aria-label="Hata bildirimini kapat"
                      className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </main>

        {/* Bottom Composer Area (Keyboard & Safe-Area Aware) */}
        <div className="px-3 sm:px-6 pt-2 pb-3 pb-safe bg-[var(--md-sys-color-surface)] border-t border-[var(--lg-border)]/70 shrink-0">
          <div className="max-w-3xl mx-auto space-y-2">
            {editingMessageId && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-blue-500/10 border border-blue-500/25 text-xs text-[var(--md-sys-color-primary)]">
                <span className="font-medium">
                  Önceki mesajını düzenliyorsun — gönderdiğinde bu noktadan yeni yanıt üretilir.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMessageId(null);
                    setDraft("");
                  }}
                  className="font-semibold hover:underline cursor-pointer shrink-0"
                >
                  İptal
                </button>
              </div>
            )}

            <div
              data-tour="genai-composer"
              onDragOver={(e) => {
                if (e.dataTransfer?.types?.includes("Files")) {
                  e.preventDefault();
                  if (!isDraggingImage) setIsDraggingImage(true);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsDraggingImage(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingImage(false);
                if (isStreaming) return;
                const file = Array.from(e.dataTransfer?.files || []).find((f) =>
                  f.type.startsWith("image/")
                );
                if (file) {
                  void handleSelectImageFile(file);
                }
              }}
              className={cn(
                "relative rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border focus-within:border-[var(--md-sys-color-primary)]/60 focus-within:ring-2 focus-within:ring-[var(--md-sys-color-primary)]/15 transition-all p-2 sm:p-2.5",
                isDraggingImage
                  ? "border-[var(--md-sys-color-primary)] ring-2 ring-[var(--md-sys-color-primary)]/25"
                  : "border-[var(--lg-border)]"
              )}
            >
              {/* Hidden Image Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleSelectImageFile(e.target.files?.[0])}
              />

              {/* Attached Image Thumbnail Preview */}
              {attachedImage && (
                <div className="mb-2 px-2 pt-1 flex items-center gap-3">
                  <div className="relative group inline-flex items-center gap-2.5 p-1.5 pr-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xs">
                    <img
                      src={attachedImage.dataUrl}
                      alt={attachedImage.name}
                      onClick={() => setPreviewLightboxUrl(attachedImage.dataUrl)}
                      className="w-12 h-12 rounded-lg object-cover cursor-pointer border border-[var(--lg-border)]"
                    />
                    <div className="min-w-0 max-w-[180px] sm:max-w-[240px]">
                      <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                        {attachedImage.name}
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-primary)] font-medium">
                        Görsel analizi için hazır
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachedImage(null)}
                      aria-label="Görseli kaldır"
                      className="w-6 h-6 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-rose-500/15 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
                  if (e.key === "Enter" && !e.shiftKey && !isTouchDevice) {
                    e.preventDefault();
                    if (!isStreaming && (draft.trim() || attachedImage)) {
                      executeSend(draft, editingMessageId ?? undefined);
                    }
                  }
                }}
                placeholder={
                  isServiceUnavailable
                    ? "Genç AI şu anda yanıt üretemiyor..."
                    : attachedImage
                    ? "Bu görsel hakkında ne sormak veya analiz ettirmek istiyorsun?"
                    : activeModeMeta.placeholder
                }
                aria-label="Genç AI mesaj yazma alanı"
                className="w-full resize-none bg-transparent px-2 py-1.5 text-[14.5px] leading-relaxed text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none max-h-[180px]"
              />

              <div className="flex items-center justify-between gap-2 pt-1.5 px-1">
                <div className="flex items-center gap-1.5 relative">
                  {/* Multimodal Image Upload Button */}
                  <button
                    type="button"
                    data-tour="genai-attachments"
                    disabled={imageProcessing || isStreaming}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Analiz için görsel yükle"
                    title="PNG, JPG veya WEBP görsel yükle (veya panodan Ctrl+V ile yapıştır)"
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50",
                      attachedImage
                        ? "bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/35"
                        : "bg-transparent text-[var(--md-sys-color-on-surface-variant)] border-transparent hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]"
                    )}
                  >
                    {imageProcessing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>Resim Ekle</span>
                  </button>

                  <span
                    title="18+ ve Genç Güvenlik Kalkanı Aktif"
                    className="hidden md:inline-flex items-center gap-1 px-2 h-7 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Güvenli Mod</span>
                  </span>

                  {draft.length > maxChars * 0.75 && (
                    <span
                      className={cn(
                        "text-[11px] tabular-nums font-medium",
                        charRemaining < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-[var(--md-sys-color-on-surface-variant)]"
                      )}
                    >
                      {charRemaining < 0
                        ? `${Math.abs(charRemaining)} karakter fazla`
                        : `${charRemaining} karakter kaldı`}
                    </span>
                  )}
                </div>

                {/* Send / Stop Control */}
                <div data-tour="genai-send">
                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      aria-label="Yanıt üretimini durdur"
                      className="h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Durdur</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={(!draft.trim() && !attachedImage) || charRemaining < 0 || !isOnline}
                      onClick={() => executeSend(draft, editingMessageId ?? undefined)}
                      aria-label="Mesajı gönder"
                      className="h-9 px-3.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                    >
                      <span className="hidden sm:inline">Gönder</span>
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-center text-[var(--md-sys-color-on-surface-variant)]">
              Genç AI hata yapabilir; önemli bilgileri doğrula. Kişisel şifrelerini ve hassas verilerini paylaşma.
            </p>
          </div>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {previewLightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewLightboxUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[88dvh]">
            <button
              type="button"
              onClick={() => setPreviewLightboxUrl(null)}
              aria-label="Görsel önizlemesini kapat"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-black/75 text-white border border-white/20 flex items-center justify-center hover:bg-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewLightboxUrl}
              alt="Görsel önizleme"
              className="max-w-full max-h-[85dvh] rounded-2xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Interactive First-Use Spotlight Tour */}
      <GencAiSpotlightTour
        open={tourOpen}
        onComplete={handleTourComplete}
        onSkip={handleTourSkip}
      />
    </div>
  );
}

export default GencAiPage;
