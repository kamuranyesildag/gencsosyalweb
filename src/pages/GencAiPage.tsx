import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowLeft,
  ArrowUp,
  Square,
  PanelLeftOpen,
  Menu,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  RefreshCw,
  Pencil,
  AlertTriangle,
  Zap,
  Sparkles,
  Info,
  ChevronLeft,
  ChevronRight,
  Wrench,
  WifiOff,
  Loader2,
  X,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { useAuthStore } from "../context/useAuth";
import {
  genaiApi,
  type GenAiChat,
  type GenAiMessage,
  type GenAiOnboardingState,
  type GenAiProfile,
  type GenAiPublicConfig,
  type GenAiUsage,
} from "../lib/genaiApi";
import { GencAiBrandMark } from "../components/genai/GencAiBrandMark";
import { GencAiWelcome, GENAI_STARTER_CATEGORIES } from "../components/genai/GencAiWelcome";
import { GencAiSpotlightTour } from "../components/genai/GencAiSpotlightTour";
import { GencAiSidebar } from "../components/genai/GencAiSidebar";
import { SafeMarkdown } from "../components/genai/SafeMarkdown";
import { Avatar } from "../components/ui/Avatar";
import { toast } from "../components/ui/Toast";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { cn } from "../lib/utils";

const EMPTY_CHAT_PROMPTS = [
  "Bir proje fikrini birlikte geliştirelim.",
  "Anlamadığım konuyu basitçe açıkla.",
  "Bu metni daha anlaşılır hâle getir.",
  "Kodumda nerede hata olduğunu anlamama yardım et.",
  "Bir sunum taslağı oluşturalım.",
];

export function GencAiPage() {
  useSEO({
    title: "Genç AI | Genç Sosyal",
    description: "Fikirlerini geliştir, öğren, üret ve keşfet.",
    allowIndexing: false,
  });

  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();

  // Boot & configuration state
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [config, setConfig] = useState<GenAiPublicConfig | null>(null);
  const [onboarding, setOnboarding] = useState<GenAiOnboardingState | null>(null);
  const [usage, setUsage] = useState<GenAiUsage | null>(null);

  // Welcome & Tour state
  const [showWelcome, setShowWelcome] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  // Layout state
  const [sidebarOpenDesktop, setSidebarOpenDesktop] = useState(true);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

  // Chats list state
  const [chats, setChats] = useState<GenAiChat[]>([]);
  const [chatsLoading, setChatsLoading] = useState(false);
  const [hasMoreChats, setHasMoreChats] = useState(false);
  const [loadingMoreChats, setLoadingMoreChats] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  // Active chat & messages state
  const [activeChat, setActiveChat] = useState<GenAiChat | null>(null);
  const [messages, setMessages] = useState<GenAiMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  // Profile & Composer state
  const [selectedProfile, setSelectedProfile] = useState<GenAiProfile>("fast");
  const [composerText, setComposerText] = useState("");
  const [editingUserMessageId, setEditingUserMessageId] = useState<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveStatusAnnouncement, setLiveStatusAnnouncement] = useState("");
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);
  const [showProfileInfo, setShowProfileInfo] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isSendingLockRef = useRef(false);

  // Clean up any active stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Auto-resize textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [composerText]);

  const loadChatsList = useCallback(
    async (opts?: { offset?: number; append?: boolean; search?: string; archived?: boolean }) => {
      const offset = opts?.offset ?? 0;
      const append = opts?.append ?? false;
      const search = opts?.search !== undefined ? opts.search : searchQuery;
      const archived = opts?.archived !== undefined ? opts.archived : showArchived;

      if (append) setLoadingMoreChats(true);
      else setChatsLoading(true);

      try {
        const res = await genaiApi.listChats({
          limit: 25,
          offset,
          search: search.trim() || undefined,
          archived: archived ? "true" : "false",
        });
        setChats((prev) => (append ? [...prev, ...res.items] : res.items));
        setHasMoreChats(res.pagination.hasMore);
      } catch (err: any) {
        toast.error(err?.message || "Sohbet geçmişi yüklenemedi.");
      } finally {
        setChatsLoading(false);
        setLoadingMoreChats(false);
      }
    },
    [searchQuery, showArchived]
  );

  const loadInitialData = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const [cfg, onb, usg, chatRes] = await Promise.all([
        genaiApi.getConfig(),
        genaiApi.getOnboarding(),
        genaiApi.getUsage(),
        genaiApi.listChats({ limit: 25, offset: 0, archived: "false" }),
      ]);

      setConfig(cfg);
      setOnboarding(onb);
      setUsage(usg);
      setChats(chatRes.items);
      setHasMoreChats(chatRes.pagination.hasMore);

      // Default profile selection: user pref -> server default -> available fallback
      const initialProfile =
        onb.defaultProfile && cfg.profiles.find((p) => p.id === onb.defaultProfile && p.enabled)
          ? onb.defaultProfile
          : cfg.defaultProfile;
      setSelectedProfile(initialProfile);

      // Query param `?tour=1` allows direct tour restart from Settings
      const forceTour = searchParams.get("tour") === "1";
      if (forceTour) {
        setShowWelcome(false);
        setTourOpen(true);
        searchParams.delete("tour");
        setSearchParams(searchParams, { replace: true });
      } else {
        setShowWelcome(onb.shouldShowWelcome);
      }
    } catch (err: any) {
      setBootError(err?.message || "Genç AI şu anda yüklenemiyor. Lütfen bağlantını kontrol et.");
    } finally {
      setBootLoading(false);
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced search & archive toggle reload
  useEffect(() => {
    if (bootLoading) return;
    const timer = setTimeout(() => {
      loadChatsList({ offset: 0, append: false, search: searchQuery, archived: showArchived });
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, showArchived, bootLoading, loadChatsList]);

  const scrollToBottom = useCallback((instant = false) => {
    messagesEndRef.current?.scrollIntoView({ behavior: instant ? "auto" : "smooth" });
  }, []);

  const openChat = useCallback(async (chatId: number) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setChatLoading(true);
    setEditingUserMessageId(null);
    try {
      const data = await genaiApi.getChat(chatId);
      setActiveChat(data.chat);
      setMessages(data.messages);
      setSelectedProfile(data.chat.profile === "advanced" ? "advanced" : "fast");
      setTimeout(() => scrollToBottom(true), 60);
    } catch (err: any) {
      toast.error(err?.message || "Sohbet açılamadı.");
    } finally {
      setChatLoading(false);
    }
  }, [isStreaming, scrollToBottom]);

  const handleNewChat = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveChat(null);
    setMessages([]);
    setEditingUserMessageId(null);
    if (config) {
      const preferred = onboarding?.defaultProfile || config.defaultProfile;
      setSelectedProfile(preferred);
    }
    setTimeout(() => textareaRef.current?.focus(), 60);
  }, [isStreaming, config, onboarding]);

  const handleProfileChange = async (nextProfile: GenAiProfile) => {
    const profileMeta = config?.profiles.find((p) => p.id === nextProfile);
    if (profileMeta && !profileMeta.enabled) {
      toast.warning(`${profileMeta.label} şu anda yönetici tarafından kapatılmış.`);
      return;
    }
    setSelectedProfile(nextProfile);
    // Keep composerText untouched!
    if (activeChat) {
      try {
        const updated = await genaiApi.updateChat(activeChat.id, { profile: nextProfile });
        setActiveChat(updated);
        setChats((prev) => prev.map((c) => (c.id === updated.id ? { ...c, profile: updated.profile } : c)));
      } catch {
        // Non-blocking sync
      }
    }
  };

  // Welcome screen handlers
  const handleWelcomeStartNow = async () => {
    setShowWelcome(false);
    if (onboarding?.shouldShowTour && !onboarding.hideTourForever) {
      setTimeout(() => setTourOpen(true), 180);
    } else if (onboarding?.onboardingStatus === "not_started") {
      try {
        const updated = await genaiApi.updateOnboarding({ onboardingStatus: "skipped" });
        setOnboarding(updated);
      } catch {}
    }
  };

  const handleWelcomeStartTour = () => {
    setShowWelcome(false);
    setTimeout(() => setTourOpen(true), 180);
  };

  const handleWelcomeSelectStarter = async (promptText: string) => {
    setShowWelcome(false);
    setComposerText(promptText);
    if (onboarding?.onboardingStatus === "not_started") {
      try {
        const updated = await genaiApi.updateOnboarding({ onboardingStatus: "skipped" });
        setOnboarding(updated);
      } catch {}
    }
    setTimeout(() => textareaRef.current?.focus(), 80);
  };

  const handleTourSkip = async () => {
    setTourOpen(false);
    try {
      const updated = await genaiApi.updateOnboarding({ onboardingStatus: "skipped" });
      setOnboarding(updated);
    } catch {}
  };

  const handleTourComplete = async (hideForever: boolean) => {
    setTourOpen(false);
    try {
      const updated = await genaiApi.updateOnboarding({
        onboardingStatus: "completed",
        onboardingTourVersion: config?.currentTourVersion || 1,
        hideTourForever: hideForever,
      });
      setOnboarding(updated);
      toast.success("Genç AI rehberi tamamlandı.");
    } catch {}
  };

  // Chat management handlers
  const handleRenameChat = async (chatId: number, title: string) => {
    try {
      const updated = await genaiApi.updateChat(chatId, { title });
      setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, title: updated.title } : c)));
      if (activeChat?.id === chatId) setActiveChat(updated);
      toast.success("Sohbet başlığı güncellendi.");
    } catch (err: any) {
      toast.error(err?.message || "Başlık güncellenemedi.");
    }
  };

  const handlePinChat = async (chatId: number, isPinned: boolean) => {
    try {
      await genaiApi.updateChat(chatId, { isPinned });
      loadChatsList({ offset: 0, append: false });
      if (activeChat?.id === chatId) {
        setActiveChat((prev) => (prev ? { ...prev, isPinned } : prev));
      }
      toast.success(isPinned ? "Sohbet sabitlendi." : "Sabitleme kaldırıldı.");
    } catch (err: any) {
      toast.error(err?.message || "İşlem tamamlanamadı.");
    }
  };

  const handleArchiveChat = async (chatId: number, isArchived: boolean) => {
    try {
      await genaiApi.updateChat(chatId, { isArchived });
      loadChatsList({ offset: 0, append: false });
      if (activeChat?.id === chatId && isArchived) {
        setActiveChat(null);
        setMessages([]);
      }
      toast.success(isArchived ? "Sohbet arşivlendi." : "Sohbet arşivden çıkarıldı.");
    } catch (err: any) {
      toast.error(err?.message || "İşlem tamamlanamadı.");
    }
  };

  const handleDeleteChat = async (chatId: number) => {
    const confirmed = await confirmDialog({
      title: "Sohbeti kalıcı olarak sil",
      message: "Bu sohbet ve içindeki tüm mesajlar kalıcı olarak silinecek. Bu işlem geri alınamaz.",
      confirmLabel: "Kalıcı Olarak Sil",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await genaiApi.deleteChat(chatId);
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

  const handleStopStream = () => {
    abortControllerRef.current?.abort();
  };

  const sendMessage = async (overrideText?: string, overrideEditId?: number) => {
    const rawText = (overrideText !== undefined ? overrideText : composerText).trim();
    if (!rawText || isStreaming || isSendingLockRef.current) return;

    const maxChars = config?.limits.maxMessageChars || 4000;
    if (rawText.length > maxChars) {
      toast.warning(`Mesajın en fazla ${maxChars} karakter olabilir.`);
      return;
    }

    isSendingLockRef.current = true;
    const savedComposerDraft = rawText;
    const editId = overrideEditId !== undefined ? overrideEditId : editingUserMessageId || undefined;

    try {
      let targetChat = activeChat;
      if (!targetChat) {
        targetChat = await genaiApi.createChat({ profile: selectedProfile });
        setActiveChat(targetChat);
        setChats((prev) => [targetChat!, ...prev]);
      }

      // Clear composer optimistically; restore if request fails before user message persists
      if (overrideText === undefined) {
        setComposerText("");
      }
      setEditingUserMessageId(null);

      const tempUserId = -Date.now();
      const tempAssistantId = tempUserId - 1;
      const nowIso = new Date().toISOString();

      setMessages((prev) => {
        const base = editId
          ? prev.slice(0, Math.max(0, prev.findIndex((m) => m.id === editId)))
          : prev;
        return [
          ...base,
          {
            id: editId || tempUserId,
            chatId: targetChat!.id,
            role: "user",
            content: rawText,
            status: "completed",
            profile: selectedProfile,
            versionIndex: 1,
            createdAt: nowIso,
          },
          {
            id: tempAssistantId,
            chatId: targetChat!.id,
            role: "assistant",
            content: "",
            status: "streaming",
            profile: selectedProfile,
            parentMessageId: editId || tempUserId,
            versionIndex: 1,
            createdAt: nowIso,
          },
        ];
      });

      setIsStreaming(true);
      setLiveStatusAnnouncement("Genç AI yanıt üretiyor...");
      setTimeout(() => scrollToBottom(false), 40);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let realAssistantId = tempAssistantId;
      let userPersisted = false;

      await genaiApi.streamMessage(
        targetChat.id,
        {
          content: rawText,
          profile: selectedProfile,
          editMessageId: editId,
        },
        {
          onMeta: (meta) => {
            userPersisted = true;
            realAssistantId = meta.assistantMessage.id;
            if (meta.chatTitle && targetChat) {
              setActiveChat((prev) => (prev ? { ...prev, title: meta.chatTitle! } : prev));
              setChats((prev) =>
                prev.map((c) =>
                  c.id === meta.chatId
                    ? { ...c, title: meta.chatTitle!, lastMessagePreview: rawText.slice(0, 90), lastMessageAt: new Date().toISOString() }
                    : c
                )
              );
            }
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id === (editId || tempUserId)) return { ...meta.userMessage };
                if (m.id === tempAssistantId) return { ...meta.assistantMessage };
                return m;
              })
            );
          },
          onDelta: (delta, msgId) => {
            const targetId = msgId || realAssistantId;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === targetId || m.id === tempAssistantId
                  ? { ...m, content: m.content + delta, status: "streaming" }
                  : m
              )
            );
          },
          onDone: ({ message, usage: nextUsage }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === message.id || m.id === tempAssistantId ? { ...m, ...message, status: "completed" } : m
              )
            );
            if (nextUsage) setUsage(nextUsage);
            setChats((prev) =>
              prev.map((c) =>
                c.id === targetChat!.id
                  ? {
                      ...c,
                      lastMessagePreview: message.content.replace(/\s+/g, " ").slice(0, 90),
                      lastMessageAt: new Date().toISOString(),
                    }
                  : c
              )
            );
            setLiveStatusAnnouncement("Genç AI yanıtını tamamladı.");
          },
          onCancelled: ({ messageId, partialContent }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === messageId || m.id === realAssistantId || m.id === tempAssistantId
                  ? {
                      ...m,
                      content: partialContent !== undefined ? partialContent : m.content,
                      status: "cancelled",
                      errorCode: "CANCELLED",
                    }
                  : m
              )
            );
            setLiveStatusAnnouncement("Yanıt üretimi durduruldu.");
          },
          onError: ({ code, message, resetAt, messageId }) => {
            let fullErr = message;
            if (resetAt) {
              try {
                const resetTimeStr = new Date(resetAt).toLocaleTimeString("tr-TR", {
                  hour: "2-digit",
                  minute: "2-digit",
                });
                fullErr = `${message} (Yenilenme: ${resetTimeStr})`;
              } catch {}
            }
            if (!userPersisted) {
              // Restore user's text to composer so nothing is lost on pre-flight error!
              setComposerText(savedComposerDraft);
              setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempAssistantId));
              toast.error(fullErr);
            } else {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === messageId || m.id === realAssistantId || m.id === tempAssistantId
                    ? { ...m, status: "failed", errorCode: code, errorMessage: fullErr }
                    : m
                )
              );
            }
            setLiveStatusAnnouncement(`Hata: ${fullErr}`);
          },
        },
        controller.signal
      );
    } catch (err: any) {
      setComposerText(savedComposerDraft);
      toast.error(err?.message || "Mesaj gönderilemedi.");
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
      isSendingLockRef.current = false;
      genaiApi.getUsage().then(setUsage).catch(() => {});
    }
  };

  const handleRegenerate = async (assistantMessage: GenAiMessage) => {
    if (!activeChat || isStreaming || isSendingLockRef.current) return;
    isSendingLockRef.current = true;
    setIsStreaming(true);
    setLiveStatusAnnouncement("Genç AI yanıtı yeniden oluşturuyor...");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const targetId = assistantMessage.id;
    let newMessageId = targetId;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === targetId
          ? { ...m, content: "", status: "streaming", errorCode: null, errorMessage: null }
          : m
      )
    );

    try {
      await genaiApi.streamRegenerate(
        activeChat.id,
        targetId,
        { profile: selectedProfile },
        {
          onMeta: (meta) => {
            newMessageId = meta.assistantMessage.id;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === targetId
                  ? {
                      ...meta.assistantMessage,
                      versionCount: (m.versionCount || 1) + 1,
                    }
                  : m
              )
            );
          },
          onDelta: (delta, msgId) => {
            const idToUpdate = msgId || newMessageId;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === idToUpdate || m.id === targetId
                  ? { ...m, content: m.content + delta, status: "streaming" }
                  : m
              )
            );
          },
          onDone: async ({ usage: nextUsage }) => {
            if (nextUsage) setUsage(nextUsage);
            // Refresh chat to get full version array cleanly
            try {
              const refreshed = await genaiApi.getChat(activeChat.id);
              setMessages(refreshed.messages);
            } catch {}
            setLiveStatusAnnouncement("Yeni yanıt hazır.");
          },
          onCancelled: ({ partialContent }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === newMessageId || m.id === targetId
                  ? {
                      ...m,
                      content: partialContent !== undefined ? partialContent : m.content,
                      status: "cancelled",
                    }
                  : m
              )
            );
          },
          onError: ({ code, message }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === newMessageId || m.id === targetId
                  ? { ...m, status: "failed", errorCode: code, errorMessage: message }
                  : m
              )
            );
            toast.error(message);
          },
        },
        controller.signal
      );
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
      isSendingLockRef.current = false;
    }
  };

  const handleSwitchVersion = async (targetVersionId: number) => {
    if (!activeChat || isStreaming) return;
    try {
      await genaiApi.activateMessageVersion(activeChat.id, targetVersionId);
      const refreshed = await genaiApi.getChat(activeChat.id);
      setMessages(refreshed.messages);
    } catch {
      toast.error("Yanıt sürümü değiştirilemedi.");
    }
  };

  const handleFeedback = async (msg: GenAiMessage, rating: "up" | "down") => {
    const nextRating = msg.feedback === rating ? null : rating;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, feedback: nextRating } : m)));
    try {
      await genaiApi.setFeedback(msg.id, nextRating);
    } catch {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, feedback: msg.feedback } : m)));
      toast.error("Geri bildirim kaydedilemedi.");
    }
  };

  const handleCopyMessage = async (msg: GenAiMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMessageId(msg.id);
      toast.success("Yanıt kopyalandı.");
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      toast.error("Kopyalama başarısız oldu.");
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Desktop: Enter sends, Shift+Enter newline. Touch/narrow devices: let Return add newline.
    const isCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(pointer: coarse)").matches;

    if (e.key === "Enter" && !e.shiftKey && !isCoarsePointer) {
      e.preventDefault();
      if (!isStreaming && composerText.trim()) {
        sendMessage();
      }
    }
  };

  // --- LOADING SKELETON ---
  if (bootLoading) {
    return (
      <div className="h-[100dvh] w-full bg-[var(--md-sys-color-surface)] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <GencAiBrandMark size="lg" />
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
            <span>Genç AI hazırlanıyor...</span>
          </div>
        </div>
      </div>
    );
  }

  // --- BOOT ERROR STATE ---
  if (bootError || !config) {
    return (
      <div className="h-[100dvh] w-full bg-[var(--md-sys-color-surface)] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-6 text-center space-y-4 shadow-[var(--md-elevation-2)]">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
            <WifiOff className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Bağlantı Kurulamadı
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
              {bootError || "Genç AI servisine şu anda ulaşılamıyor."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Link
              to="/"
              className="px-4 h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] text-xs font-semibold flex items-center gap-1.5 text-[var(--md-sys-color-on-surface)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Genç Sosyal&apos;e Dön</span>
            </Link>
            <button
              type="button"
              onClick={loadInitialData}
              className="px-4 h-10 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- FIRST-ENTRY WELCOME SCREEN ---
  if (showWelcome) {
    return (
      <GencAiWelcome
        userName={user?.displayName?.split(" ")[0] || user?.username}
        onStartNow={handleWelcomeStartNow}
        onStartWithTour={handleWelcomeStartTour}
        onSelectStarter={handleWelcomeSelectStarter}
      />
    );
  }

  const activeProfileMeta = config.profiles.find((p) => p.id === selectedProfile) || config.profiles[0];
  const maxMessageChars = config.limits.maxMessageChars || 4000;
  const isOverLimit = composerText.length > maxMessageChars;
  const isServiceUnavailable =
    config.serviceStatus !== "active" || !config.configured || !activeProfileMeta?.available;

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]">
      {/* Screen-reader polite status region (announces completion/error, never noisy per-token) */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveStatusAnnouncement}
      </div>

      {/* DESKTOP SIDEBAR */}
      {sidebarOpenDesktop && (
        <div className="hidden md:block w-[288px] shrink-0 h-full">
          <GencAiSidebar
            chats={chats}
            activeChatId={activeChat?.id || null}
            loading={chatsLoading}
            hasMore={hasMoreChats}
            loadingMore={loadingMoreChats}
            searchQuery={searchQuery}
            showArchived={showArchived}
            usage={usage}
            onSearchChange={setSearchQuery}
            onToggleArchived={setShowArchived}
            onNewChat={handleNewChat}
            onSelectChat={openChat}
            onRenameChat={handleRenameChat}
            onPinChat={handlePinChat}
            onArchiveChat={handleArchiveChat}
            onDeleteChat={handleDeleteChat}
            onLoadMore={() => loadChatsList({ offset: chats.length, append: true })}
            onRestartTour={() => setTourOpen(true)}
            onCollapseDesktop={() => setSidebarOpenDesktop(false)}
          />
        </div>
      )}

      {/* MOBILE DRAWER SIDEBAR */}
      {sidebarOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label="Sohbet Geçmişi">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpenMobile(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[84vw] max-w-[310px] h-full shadow-2xl">
            <GencAiSidebar
              isMobile
              chats={chats}
              activeChatId={activeChat?.id || null}
              loading={chatsLoading}
              hasMore={hasMoreChats}
              loadingMore={loadingMoreChats}
              searchQuery={searchQuery}
              showArchived={showArchived}
              usage={usage}
              onSearchChange={setSearchQuery}
              onToggleArchived={setShowArchived}
              onNewChat={handleNewChat}
              onSelectChat={openChat}
              onRenameChat={handleRenameChat}
              onPinChat={handlePinChat}
              onArchiveChat={handleArchiveChat}
              onDeleteChat={handleDeleteChat}
              onLoadMore={() => loadChatsList({ offset: chats.length, append: true })}
              onRestartTour={() => setTourOpen(true)}
              onCloseMobile={() => setSidebarOpenMobile(false)}
            />
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col h-full relative">
        {/* TOP HEADER BAR */}
        <header className="h-14 shrink-0 px-3 sm:px-5 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]/90 backdrop-blur-md flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2 min-w-0">
            {/* Mobile history drawer trigger */}
            <button
              type="button"
              data-tour="genai-history-mobile"
              onClick={() => setSidebarOpenMobile(true)}
              aria-label="Sohbet geçmişini aç"
              className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Desktop sidebar expand trigger when collapsed */}
            {!sidebarOpenDesktop && (
              <button
                type="button"
                data-tour="genai-history"
                onClick={() => setSidebarOpenDesktop(true)}
                aria-label="Kenar çubuğunu aç"
                title="Sohbet geçmişini aç"
                className="hidden md:flex w-9 h-9 rounded-xl items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] cursor-pointer shrink-0"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            {/* Brand / Active Chat Title */}
            <div data-tour="genai-brand" className="flex items-center gap-2 min-w-0 px-1 py-0.5 rounded-xl">
              <GencAiBrandMark size="sm" className={sidebarOpenDesktop ? "md:hidden" : ""} />
              <div className="min-w-0">
                <h1 className="text-sm font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
                  {activeChat ? activeChat.title : "Genç AI"}
                </h1>
                {!activeChat && (
                  <p className="hidden sm:block text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    Fikirlerini geliştir, öğren, üret ve keşfet.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right Controls: Profile Selector + Back to Genç Sosyal */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Profile Switcher (Hızlı Yanıt / Derin Yanıt) */}
            <div className="relative flex items-center">
              <div
                data-tour="genai-profile"
                role="radiogroup"
                aria-label="Yanıt modu seçimi"
                className="inline-flex items-center p-0.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
              >
                {config.profiles.map((prof) => {
                  const isSelected = selectedProfile === prof.id;
                  const Icon = prof.id === "fast" ? Zap : Sparkles;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={!prof.enabled}
                      onClick={() => handleProfileChange(prof.id)}
                      title={prof.description}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 rounded-[10px] text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                        isSelected
                          ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-xs ring-1 ring-[var(--md-sys-color-primary)]/20"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">{prof.label}</span>
                      <span className="sm:hidden">{prof.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowProfileInfo((v) => !v)}
                aria-label="Yanıt modları hakkında bilgi"
                className="hidden sm:flex ml-1 w-7 h-7 rounded-lg items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>

              {showProfileInfo && (
                <div className="absolute right-0 top-11 z-30 w-72 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-elevation-3)] p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--md-sys-color-on-surface)]">Yanıt Modları</span>
                    <button
                      type="button"
                      onClick={() => setShowProfileInfo(false)}
                      className="text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {config.profiles.map((p) => (
                    <div key={p.id} className="p-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)]/70">
                      <div className="flex items-center justify-between font-semibold text-[var(--md-sys-color-on-surface)]">
                        <span>{p.label}</span>
                        {!p.available && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400">Kullanılamıyor</span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                        {p.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/"
              title="Genç Sosyal'e Dön"
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              aria-label="Genç Sosyal'e Dön"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        </header>

        {/* HONEST CONFIGURATION / MAINTENANCE BANNER (ZERO FAKE RESPONSES) */}
        {isServiceUnavailable && (
          <div className="shrink-0 px-3 sm:px-5 pt-3">
            <div className="max-w-3xl mx-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl border bg-amber-500/10 border-amber-500/25 text-amber-900 dark:text-amber-200 text-xs sm:text-[13px]">
              {config.serviceStatus === "maintenance" ? (
                <Wrench className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 leading-relaxed">
                {config.serviceStatus === "maintenance" ? (
                  <p>{config.maintenanceMessage}</p>
                ) : config.serviceStatus === "disabled" ? (
                  <p>Genç AI şu anda yönetici tarafından geçici olarak devre dışı bırakılmıştır.</p>
                ) : !config.configured ? (
                  <p>
                    <strong>Genç AI henüz sunucuda yapılandırılmadı.</strong> Yönetici sunucu yapılandırmasını
                    tamamladığında gerçek yapay zekâ yanıtları burada aktif olacaktır.
                  </p>
                ) : (
                  <p>
                    Seçili yanıt modu ({activeProfileMeta?.label}) şu anda kullanılamıyor. Yönetici yapılandırmayı
                    kontrol etmeli veya diğer yanıt modunu seçebilirsin.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MESSAGES AREA / EMPTY STATE */}
        <main className="flex-1 overflow-y-auto px-3 sm:px-5 py-5">
          {chatLoading ? (
            <div className="max-w-3xl mx-auto space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={cn(
                    "h-20 rounded-2xl bg-[var(--md-sys-color-surface-container)] animate-pulse",
                    i % 2 === 1 ? "ml-auto w-2/3" : "mr-auto w-5/6"
                  )}
                />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-3xl mx-auto min-h-full flex flex-col justify-center py-6">
              <div className="text-center mb-8">
                <div className="inline-flex mb-4">
                  <GencAiBrandMark size="lg" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Bugün birlikte ne üretelim?
                </h2>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-2 max-w-lg mx-auto leading-relaxed">
                  {activeProfileMeta?.description}
                </p>
              </div>

              {/* Quick Starter Prompts (Pre-fills composer; never auto-sends) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
                {EMPTY_CHAT_PROMPTS.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setComposerText(promptText);
                      textareaRef.current?.focus();
                    }}
                    className="text-left p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]/45 hover:bg-[var(--md-sys-color-surface-container)]/50 transition-all text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface)] cursor-pointer shadow-xs"
                  >
                    {promptText}
                  </button>
                ))}
              </div>

              {/* Compact Category Chips */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {GENAI_STARTER_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setComposerText(cat.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                    >
                      <Icon className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span>{cat.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5 pb-4">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                const isMsgStreaming = msg.status === "streaming";
                const isMsgFailed = msg.status === "failed";
                const isMsgCancelled = msg.status === "cancelled";

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex items-start justify-end gap-2.5 group">
                      <div className="flex flex-col items-end max-w-[88%] sm:max-w-[78%]">
                        <div className="px-4 py-3 rounded-2xl rounded-tr-md bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[14.5px] leading-[1.6] whitespace-pre-wrap break-words shadow-xs">
                          {msg.content}
                        </div>
                        {msg.id > 0 && !isStreaming && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUserMessageId(msg.id);
                              setComposerText(msg.content);
                              textareaRef.current?.focus();
                            }}
                            aria-label="Mesajı düzenle ve tekrar gönder"
                            className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-all cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Düzenle</span>
                          </button>
                        )}
                      </div>
                      <Avatar
                        url={user?.avatarUrl}
                        name={user?.displayName || user?.username || "Sen"}
                        size="sm"
                        className="w-8 h-8 shrink-0 mt-0.5"
                      />
                    </div>
                  );
                }

                // Assistant message
                const versions = msg.versions || [];
                const activeVersionIdx = versions.findIndex((v) => v.id === msg.id);

                return (
                  <article key={msg.id} className="flex items-start gap-3">
                    <GencAiBrandMark size="sm" className="mt-0.5" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          Genç AI
                        </span>
                        <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)]">
                          {msg.profile === "advanced" ? "Derin Yanıt" : "Hızlı Yanıt"}
                        </span>
                        {isMsgStreaming && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-sys-color-primary)]">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Yanıtlanıyor</span>
                          </span>
                        )}
                      </div>

                      <div className="rounded-2xl rounded-tl-md bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-4 py-3.5 shadow-[var(--md-elevation-1)]">
                        {msg.content ? (
                          <SafeMarkdown content={msg.content} />
                        ) : isMsgStreaming ? (
                          <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] py-1">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--md-sys-color-primary)]" />
                            <span>Yanıt akışı bekleniyor...</span>
                          </div>
                        ) : null}

                        {isMsgCancelled && (
                          <div className="mt-2.5 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                            <span>Yanıt üretimi durduruldu.</span>
                            {msg.id > 0 && !isStreaming && (
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg)}
                                className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Tekrar Oluştur</span>
                              </button>
                            )}
                          </div>
                        )}

                        {isMsgFailed && (
                          <div className="mt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>
                                {msg.errorMessage || "Yanıt üretilirken bir sorun oluştu. Lütfen tekrar dene."}
                              </span>
                            </div>
                            {msg.id > 0 && !isStreaming && (
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg)}
                                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 h-8 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Yeniden Dene</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Assistant Action Bar */}
                      {!isMsgStreaming && msg.id > 0 && msg.content && (
                        <div className="flex flex-wrap items-center gap-1 text-[var(--md-sys-color-on-surface-variant)]">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            aria-label="Yanıtı kopyala"
                            className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11.5px] font-medium hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                          >
                            {copiedMessageId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Kopyalandı</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Kopyala</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleFeedback(msg, "up")}
                            aria-label="Yanıtı beğen"
                            aria-pressed={msg.feedback === "up"}
                            className={cn(
                              "w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                              msg.feedback === "up"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleFeedback(msg, "down")}
                            aria-label="Yanıtı beğenme"
                            aria-pressed={msg.feedback === "down"}
                            className={cn(
                              "w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                              msg.feedback === "down"
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : "hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRegenerate(msg)}
                            disabled={isStreaming}
                            aria-label="Yanıtı yeniden oluştur"
                            className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11.5px] font-medium hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Yeniden Oluştur</span>
                          </button>

                          {versions.length > 1 && activeVersionIdx >= 0 && (
                            <div className="inline-flex items-center gap-0.5 ml-1 px-1.5 h-7 rounded-lg bg-[var(--md-sys-color-surface-container)] text-[11px] font-semibold tabular-nums">
                              <button
                                type="button"
                                disabled={activeVersionIdx === 0}
                                onClick={() => handleSwitchVersion(versions[activeVersionIdx - 1].id)}
                                aria-label="Önceki sürüm"
                                className="p-0.5 disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <span>
                                {activeVersionIdx + 1} / {versions.length}
                              </span>
                              <button
                                type="button"
                                disabled={activeVersionIdx === versions.length - 1}
                                onClick={() => handleSwitchVersion(versions[activeVersionIdx + 1].id)}
                                aria-label="Sonraki sürüm"
                                className="p-0.5 disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* COMPOSER FOOTER (KEYBOARD & SAFE-AREA FRIENDLY) */}
        <div className="shrink-0 px-3 sm:px-5 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] bg-gradient-to-t from-[var(--md-sys-color-surface)] via-[var(--md-sys-color-surface)] to-transparent">
          <div className="max-w-3xl mx-auto">
            {editingUserMessageId && (
              <div className="mb-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-medium flex items-center justify-between">
                <span>Mesajı düzenliyorsun — gönderdiğinde yeni yanıt oluşturulacak.</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingUserMessageId(null);
                    setComposerText("");
                  }}
                  className="font-bold hover:underline cursor-pointer ml-2"
                >
                  İptal
                </button>
              </div>
            )}

            <div
              data-tour="genai-input"
              className={cn(
                "relative flex items-end gap-2 p-2 sm:p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border shadow-[var(--md-elevation-2)] transition-colors",
                isOverLimit
                  ? "border-rose-500 ring-2 ring-rose-500/20"
                  : "border-[var(--md-sys-color-outline-variant)] focus-within:border-[var(--md-sys-color-primary)]/60 focus-within:ring-2 focus-within:ring-[var(--md-sys-color-primary)]/15"
              )}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Genç AI'a bir soru sor veya fikrini yaz..."
                aria-label="Genç AI mesaj yazma alanı"
                className="flex-1 min-w-0 resize-none bg-transparent px-2 py-1.5 text-[14.5px] sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none max-h-[180px]"
              />

              {/* Send or Stop Button */}
              {isStreaming ? (
                <button
                  type="button"
                  data-tour="genai-send"
                  onClick={handleStopStream}
                  aria-label="Yanıt üretimini durdur"
                  title="Durdur"
                  className="shrink-0 w-10 h-10 rounded-xl bg-rose-600 text-white hover:bg-rose-700 flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  data-tour="genai-send"
                  onClick={() => sendMessage()}
                  disabled={!composerText.trim() || isOverLimit}
                  aria-label="Mesaj gönder"
                  title="Gönder"
                  className="shrink-0 w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-all cursor-pointer shadow-sm"
                >
                  <ArrowUp className="w-5 h-5 stroke-[2.4]" />
                </button>
              )}
            </div>

            <div className="mt-1.5 px-1 flex items-center justify-between gap-2 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              <p className="truncate">
                Genç AI hata yapabilir; önemli bilgileri kontrol et. Hassas kişisel verilerini paylaşma.
              </p>
              <span
                className={cn(
                  "shrink-0 tabular-nums",
                  isOverLimit ? "text-rose-500 font-bold" : "opacity-80"
                )}
              >
                {composerText.length > maxMessageChars * 0.75
                  ? `${composerText.length} / ${maxMessageChars}`
                  : activeProfileMeta?.label}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* INTERACTIVE SPOTLIGHT / COACHMARK TOUR */}
      <GencAiSpotlightTour
        isOpen={tourOpen}
        onSkip={handleTourSkip}
        onComplete={handleTourComplete}
      />
    </div>
  );
}

export default GencAiPage;
