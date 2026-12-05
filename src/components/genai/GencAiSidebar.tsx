import React, { useState, useMemo } from "react";
import { Link } from "react-router";
import {
  Plus,
  Search,
  Pin,
  PinOff,
  Archive,
  ArchiveRestore,
  Trash2,
  Pencil,
  Check,
  X,
  MessageSquare,
  ArrowLeft,
  HelpCircle,
  PanelLeftClose,
  MoreHorizontal,
  Moon,
  Sun,
  Loader2,
} from "lucide-react";
import { GencAiBrandMark } from "./GencAiBrandMark";
import type { GenAiChat, GenAiUsage } from "../../lib/genaiApi";
import { useThemeStore } from "../../context/useTheme";
import { cn } from "../../lib/utils";

interface GencAiSidebarProps {
  chats: GenAiChat[];
  activeChatId: number | null;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  searchQuery: string;
  showArchived: boolean;
  usage: GenAiUsage | null;
  onSearchChange: (q: string) => void;
  onToggleArchived: (show: boolean) => void;
  onNewChat: () => void;
  onSelectChat: (chatId: number) => void;
  onRenameChat: (chatId: number, title: string) => Promise<void>;
  onPinChat: (chatId: number, isPinned: boolean) => Promise<void>;
  onArchiveChat: (chatId: number, isArchived: boolean) => Promise<void>;
  onDeleteChat: (chatId: number) => Promise<void>;
  onLoadMore: () => void;
  onRestartTour: () => void;
  onCollapseDesktop?: () => void;
  onCloseMobile?: () => void;
  isMobile?: boolean;
}

function getDateGroupLabel(isoDate: string): string {
  const d = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000);

  if (d >= startOfToday) return "Bugün";
  if (d >= startOfYesterday) return "Dün";
  if (d >= sevenDaysAgo) return "Son 7 gün";
  return "Daha eski";
}

function formatLocalTime(isoDate: string): string {
  try {
    const d = new Date(isoDate);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (isSameDay) {
      return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export function GencAiSidebar({
  chats,
  activeChatId,
  loading,
  hasMore,
  loadingMore,
  searchQuery,
  showArchived,
  usage,
  onSearchChange,
  onToggleArchived,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onPinChat,
  onArchiveChat,
  onDeleteChat,
  onLoadMore,
  onRestartTour,
  onCollapseDesktop,
  onCloseMobile,
  isMobile = false,
}: GencAiSidebarProps) {
  const { actualTheme, toggleTheme } = useThemeStore();
  const [editingChatId, setEditingChatId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [menuOpenChatId, setMenuOpenChatId] = useState<number | null>(null);

  const groupedChats = useMemo(() => {
    const pinned: GenAiChat[] = [];
    const groups: Record<string, GenAiChat[]> = {
      Bugün: [],
      Dün: [],
      "Son 7 gün": [],
      "Daha eski": [],
    };

    for (const chat of chats) {
      if (chat.isPinned && !showArchived) {
        pinned.push(chat);
      } else {
        const label = getDateGroupLabel(chat.lastMessageAt || chat.updatedAt || chat.createdAt);
        groups[label].push(chat);
      }
    }

    const result: Array<{ label: string; items: GenAiChat[] }> = [];
    if (pinned.length > 0) result.push({ label: "Sabitlenenler", items: pinned });
    for (const key of ["Bugün", "Dün", "Son 7 gün", "Daha eski"]) {
      if (groups[key].length > 0) result.push({ label: key, items: groups[key] });
    }
    return result;
  }, [chats, showArchived]);

  const startRename = (chat: GenAiChat) => {
    setEditingChatId(chat.id);
    setEditTitle(chat.title);
    setMenuOpenChatId(null);
  };

  const commitRename = async () => {
    if (editingChatId === null) return;
    const trimmed = editTitle.trim();
    if (trimmed) {
      await onRenameChat(editingChatId, trimmed);
    }
    setEditingChatId(null);
  };

  const usagePercent =
    usage && usage.dailyLimitPoints > 0
      ? Math.min(100, Math.round((usage.dailyUsedPoints / usage.dailyLimitPoints) * 100))
      : 0;

  return (
    <aside
      data-tour={isMobile ? undefined : "genai-history"}
      aria-label="Genç AI Sohbet Geçmişi"
      className="flex flex-col h-full w-full bg-[var(--md-sys-color-surface-container-lowest)] border-r border-[var(--md-sys-color-outline-variant)] select-none"
    >
      {/* Top Brand + Collapse */}
      <div className="px-3.5 pt-3.5 pb-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <GencAiBrandMark size="sm" />
          <div className="min-w-0">
            <div className="text-[15px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-none">
              Genç AI
            </div>
            <div className="text-[10.5px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">
              Genç Sosyal Asistanı
            </div>
          </div>
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Geçmiş panelini kapat"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          onCollapseDesktop && (
            <button
              type="button"
              onClick={onCollapseDesktop}
              aria-label="Kenar çubuğunu daralt"
              title="Kenar çubuğunu daralt"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {/* New Chat Button */}
      <div className="px-3 pb-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile?.();
          }}
          className="w-full h-10 px-3.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs sm:text-[13px] font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4 stroke-[2.4]" />
          <span>Yeni Sohbet</span>
        </button>
      </div>

      {/* Search + Active/Archived Filter */}
      <div className="px-3 pb-2.5 space-y-2 shrink-0 border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Sohbetlerde ara..."
            aria-label="Sohbetlerde ara"
            className="w-full h-9 pl-8 pr-7 rounded-xl text-xs bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Aramayı temizle"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[var(--md-sys-color-surface-container)]">
          <button
            type="button"
            onClick={() => onToggleArchived(false)}
            className={cn(
              "h-7 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer",
              !showArchived
                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            Sohbetler
          </button>
          <button
            type="button"
            onClick={() => onToggleArchived(true)}
            className={cn(
              "h-7 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer",
              showArchived
                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            Arşiv
          </button>
        </div>
      </div>

      {/* Scrollable Chat History List */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
        {loading ? (
          <div className="space-y-2 px-1.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-12 rounded-xl bg-[var(--md-sys-color-surface-container)] animate-pulse"
              />
            ))}
          </div>
        ) : groupedChats.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mx-auto mb-2.5">
              <MessageSquare className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              {searchQuery
                ? "Aramanla eşleşen sohbet bulunamadı"
                : showArchived
                ? "Arşivlenmiş sohbetin yok"
                : "Henüz sohbet geçmişin yok"}
            </p>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
              {searchQuery
                ? "Farklı bir anahtar kelime deneyebilirsin."
                : showArchived
                ? "Arşivlediğin konuşmalar burada listelenir."
                : "Yeni Sohbet başlatarak ilk sorunu sorabilirsin."}
            </p>
          </div>
        ) : (
          groupedChats.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 pb-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                {group.label}
              </div>
              {group.items.map((chat) => {
                const isActive = chat.id === activeChatId;
                const isEditing = editingChatId === chat.id;
                const isMenuOpen = menuOpenChatId === chat.id;

                return (
                  <div key={chat.id} className="relative group">
                    {isEditing ? (
                      <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-primary)]/40">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRename();
                            if (e.key === "Escape") setEditingChatId(null);
                          }}
                          maxLength={120}
                          autoFocus
                          className="flex-1 min-w-0 bg-transparent text-xs font-medium text-[var(--md-sys-color-on-surface)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={commitRename}
                          aria-label="Başlığı kaydet"
                          className="p-1 text-emerald-600 hover:bg-emerald-500/10 rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingChatId(null)}
                          aria-label="İptal"
                          className="p-1 text-[var(--md-sys-color-on-surface-variant)] hover:bg-black/5 rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div
                        className={cn(
                          "flex items-start gap-2 px-2.5 py-2 rounded-xl transition-colors cursor-pointer",
                          isActive
                            ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                            : "hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)]"
                        )}
                        onClick={() => {
                          onSelectChat(chat.id);
                          onCloseMobile?.();
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {chat.isPinned && (
                              <Pin className="w-3 h-3 text-[var(--md-sys-color-primary)] shrink-0" />
                            )}
                            <span className="text-[12.5px] font-semibold truncate flex-1">
                              {chat.title}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 mt-0.5">
                            <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                              {chat.lastMessagePreview ||
                                (chat.profile === "advanced" ? "Derin Yanıt" : "Hızlı Yanıt")}
                            </span>
                            <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] shrink-0 tabular-nums">
                              {formatLocalTime(chat.lastMessageAt || chat.updatedAt)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenChatId(isMenuOpen ? null : chat.id);
                          }}
                          aria-label="Sohbet seçenekleri"
                          className={cn(
                            "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-opacity cursor-pointer",
                            isMenuOpen
                              ? "opacity-100 bg-black/10 dark:bg-white/10"
                              : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10"
                          )}
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Context action menu */}
                    {isMenuOpen && !isEditing && (
                      <div
                        className="absolute right-2 top-10 z-30 w-44 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-elevation-3)] py-1 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => startRename(chat)}
                          className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--glass-tint-hover)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Yeniden Adlandır</span>
                        </button>
                        {!chat.isArchived && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenChatId(null);
                              onPinChat(chat.id, !chat.isPinned);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--glass-tint-hover)] cursor-pointer"
                          >
                            {chat.isPinned ? (
                              <>
                                <PinOff className="w-3.5 h-3.5" />
                                <span>Sabitlemeyi Kaldır</span>
                              </>
                            ) : (
                              <>
                                <Pin className="w-3.5 h-3.5" />
                                <span>Sabitle</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenChatId(null);
                            onArchiveChat(chat.id, !chat.isArchived);
                          }}
                          className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-[var(--glass-tint-hover)] cursor-pointer"
                        >
                          {chat.isArchived ? (
                            <>
                              <ArchiveRestore className="w-3.5 h-3.5" />
                              <span>Arşivden Çıkar</span>
                            </>
                          ) : (
                            <>
                              <Archive className="w-3.5 h-3.5" />
                              <span>Arşivle</span>
                            </>
                          )}
                        </button>
                        <div className="my-1 border-t border-[var(--md-sys-color-outline-variant)]" />
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenChatId(null);
                            onDeleteChat(chat.id);
                          }}
                          className="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Kalıcı Olarak Sil</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}

        {hasMore && (
          <div className="px-2 pt-1">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="w-full h-8 rounded-xl text-xs font-semibold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] hover:opacity-90 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Daha Fazla Yükle</span>
            </button>
          </div>
        )}
      </div>

      {/* Footer: Quota Meter + Tour Restart + Theme + Back to Genç Sosyal */}
      <div className="p-3 border-t border-[var(--md-sys-color-outline-variant)] space-y-2 shrink-0 pb-safe">
        {usage && (
          <div className="px-2.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)]/80 border border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-[var(--md-sys-color-on-surface-variant)]">Günlük Kullanım</span>
              <span className="tabular-nums text-[var(--md-sys-color-on-surface)]">
                {usage.dailyUsedPoints} / {usage.dailyLimitPoints}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  usagePercent >= 90 ? "bg-rose-500" : "bg-[var(--md-sys-color-primary)]"
                )}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onRestartTour();
            }}
            className="flex-1 h-8 px-2.5 rounded-xl text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Tanıtımı Göster</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
            className="w-8 h-8 rounded-xl border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] cursor-pointer transition-colors"
          >
            {actualTheme === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        <Link
          to="/"
          className="w-full h-9 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] flex items-center justify-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Genç Sosyal&apos;e Dön</span>
        </Link>
      </div>
    </aside>
  );
}
