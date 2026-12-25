import React, { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Compass,
  Loader2,
  MessageSquarePlus,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import type { GenAiChat, GenAiUsageSummary } from "../../lib/genaiApi";
import { getSocialHomeHref } from "../../layouts/GencAiStandaloneLayout";
import { GencAiBrandMark } from "./GencAiBrandMark";
import { Avatar } from "../ui/Avatar";
import { cn } from "../../lib/utils";

interface GencAiSidebarProps {
  chats: GenAiChat[];
  activeChatId: number | null;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  searchQuery: string;
  showArchived: boolean;
  userDisplayName: string;
  userAvatarUrl?: string | null;
  userHandle?: string;
  usage?: GenAiUsageSummary | null;
  isMobileDrawer?: boolean;
  onSearchChange: (q: string) => void;
  onToggleArchived: (archived: boolean) => void;
  onSelectChat: (chatId: number) => void;
  onNewChat: () => void;
  onRenameChat: (chatId: number, title: string) => Promise<void>;
  onTogglePin: (chat: GenAiChat) => Promise<void>;
  onToggleArchive: (chat: GenAiChat) => Promise<void>;
  onDeleteChat: (chatId: number) => Promise<void>;
  onLoadMore: () => void;
  onCollapseOrClose: () => void;
  onRestartTour: () => void;
}

function formatChatTime(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    if (sameDay) {
      return date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    }
    return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

function getDateBucket(iso: string): "Bugün" | "Dün" | "Son 7 gün" | "Daha eski" {
  const date = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 24 * 60 * 60 * 1000;
  const startWeek = startToday - 7 * 24 * 60 * 60 * 1000;
  const ts = date.getTime();

  if (ts >= startToday) return "Bugün";
  if (ts >= startYesterday) return "Dün";
  if (ts >= startWeek) return "Son 7 gün";
  return "Daha eski";
}

export function GencAiSidebar({
  chats,
  activeChatId,
  loading,
  hasMore,
  loadingMore,
  searchQuery,
  showArchived,
  userDisplayName,
  userAvatarUrl,
  userHandle,
  usage,
  isMobileDrawer = false,
  onSearchChange,
  onToggleArchived,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onTogglePin,
  onToggleArchive,
  onDeleteChat,
  onLoadMore,
  onCollapseOrClose,
  onRestartTour,
}: GencAiSidebarProps) {
  const [menuOpenId, setMenuOpenId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<GenAiChat | null>(null);
  const [deleting, setDeleting] = useState(false);

  const grouped = useMemo(() => {
    const pinned: GenAiChat[] = [];
    const buckets: Record<"Bugün" | "Dün" | "Son 7 gün" | "Daha eski", GenAiChat[]> = {
      Bugün: [],
      Dün: [],
      "Son 7 gün": [],
      "Daha eski": [],
    };

    for (const chat of chats) {
      if (chat.isPinned && !showArchived) {
        pinned.push(chat);
      } else {
        buckets[getDateBucket(chat.lastMessageAt)].push(chat);
      }
    }

    const sections: Array<{ label: string; items: GenAiChat[] }> = [];
    if (pinned.length > 0) sections.push({ label: "Sabitlenenler", items: pinned });
    (["Bugün", "Dün", "Son 7 gün", "Daha eski"] as const).forEach((bucket) => {
      if (buckets[bucket].length > 0) {
        sections.push({ label: bucket, items: buckets[bucket] });
      }
    });
    return sections;
  }, [chats, showArchived]);

  const handleSaveRename = async (chatId: number) => {
    const trimmed = editDraft.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    await onRenameChat(chatId, trimmed);
    setEditingId(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteChat(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <aside
      className="flex flex-col h-full w-full bg-[var(--md-sys-color-surface-container-low)] border-r border-[var(--lg-border)] select-none"
      aria-label="Genç AI sohbet geçmişi"
    >
      {/* Top Brand & Collapse */}
      <div className="px-3.5 pt-3.5 pb-2.5 flex items-center justify-between gap-2 shrink-0">
        <div
          data-tour={isMobileDrawer ? undefined : "genai-brand"}
          className="flex items-center gap-2.5 min-w-0"
        >
          <GencAiBrandMark size="sm" />
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
              Genç AI
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
              Genç Sosyal Asistanı
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCollapseOrClose}
          aria-label={isMobileDrawer ? "Menüyü kapat" : "Kenar çubuğunu daralt"}
          className="p-2 rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
        >
          {isMobileDrawer ? <X className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* New Chat + Search + Archive Switch */}
      <div
        data-tour={isMobileDrawer ? undefined : "genai-history"}
        className="px-3 pb-2.5 space-y-2 shrink-0"
      >
        <button
          type="button"
          onClick={onNewChat}
          className="lg-btn-primary w-full h-10 px-3.5 rounded-full font-bold text-xs sm:text-[13px] flex items-center justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 stroke-[2.2]" />
            <span>Yeni Sohbet</span>
          </span>
          <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md bg-black/15 text-[10px] font-mono font-semibold opacity-80">
            ⇧⌘O
          </kbd>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Sohbetlerde ara..."
            aria-label="Sohbet geçmişinde ara"
            className="w-full h-9 pl-9 pr-8 rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]/60 focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/20 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Aramayı temizle"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]/80">
          <button
            type="button"
            onClick={() => onToggleArchived(false)}
            className={cn(
              "h-7 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer",
              !showArchived
                ? "bg-[var(--lg-pill-active-bg)] text-[var(--md-sys-color-primary)] ring-1 ring-[var(--lg-pill-active-border)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            Sohbetler
          </button>
          <button
            type="button"
            onClick={() => onToggleArchived(true)}
            className={cn(
              "h-7 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer",
              showArchived
                ? "bg-[var(--lg-pill-active-bg)] text-[var(--md-sys-color-primary)] ring-1 ring-[var(--lg-pill-active-border)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            )}
          >
            Arşiv
          </button>
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {loading ? (
          <div className="space-y-2 px-1 pt-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-12 rounded-xl bg-[var(--md-sys-color-surface-container)] animate-pulse"
              />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="px-3 py-8 text-center space-y-1.5">
            <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              {searchQuery
                ? "Aramanla eşleşen sohbet bulunamadı"
                : showArchived
                ? "Arşivlenmiş sohbetin yok"
                : "Henüz sohbet geçmişin yok"}
            </p>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {searchQuery
                ? "Farklı bir kelimeyle tekrar aramayı dene."
                : showArchived
                ? "Arşivlediğin konuşmalar burada saklanır."
                : "Yeni Sohbet başlatarak ilk sorunu Genç AI'a sorabilirsin."}
            </p>
          </div>
        ) : (
          grouped.map((section) => (
            <div key={section.label} className="space-y-1">
              <div className="px-2.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] tracking-wide">
                {section.label}
              </div>
              <div className="space-y-0.5">
                {section.items.map((chat) => {
                  const isActive = chat.id === activeChatId;
                  const isEditing = editingId === chat.id;
                  const isMenuOpen = menuOpenId === chat.id;

                  return (
                    <div
                      key={chat.id}
                      className={cn(
                        "relative group rounded-xl transition-colors",
                        isActive
                          ? "bg-[var(--md-sys-color-primary-container)]/65 text-[var(--md-sys-color-on-surface)]"
                          : "hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)]"
                      )}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 p-2">
                          <input
                            type="text"
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveRename(chat.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            autoFocus
                            maxLength={160}
                            aria-label="Sohbet başlığını düzenle"
                            className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-primary)] text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(chat.id)}
                            aria-label="Kaydet"
                            className="p-1 rounded-lg bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="İptal"
                            className="p-1 rounded-lg hover:bg-[var(--md-sys-color-surface-container-high)] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 pr-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onSelectChat(chat.id);
                            }}
                            className="flex-1 min-w-0 text-left px-2.5 py-2 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  "text-[13px] truncate",
                                  isActive
                                    ? "font-semibold text-[var(--md-sys-color-on-surface)]"
                                    : "font-medium text-[var(--md-sys-color-on-surface)]"
                                )}
                              >
                                {chat.title}
                              </span>
                              <span className="text-[10.5px] text-[var(--md-sys-color-on-surface-variant)] shrink-0 tabular-nums">
                                {formatChatTime(chat.lastMessageAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              {chat.isPinned && (
                                <Pin className="w-2.5 h-2.5 text-[var(--md-sys-color-primary)] shrink-0" />
                              )}
                              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate flex-1">
                                {chat.lastMessagePreview ||
                                  (chat.profile === "advanced" ? "Derin Yanıt" : "Hızlı Yanıt")}
                              </span>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpenId(isMenuOpen ? null : chat.id);
                            }}
                            aria-label="Sohbet işlemleri"
                            className={cn(
                              "p-1.5 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface)]/80 transition-opacity cursor-pointer shrink-0",
                              isMenuOpen ? "opacity-100" : "opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                            )}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* Action dropdown */}
                      {isMenuOpen && !isEditing && (
                        <div className="absolute right-2 top-10 z-30 w-44 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-xl py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              setEditDraft(chat.title);
                              setEditingId(chat.id);
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Adını Değiştir</span>
                          </button>

                          {!chat.isArchived && (
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpenId(null);
                                onTogglePin(chat);
                              }}
                              className="w-full px-3 py-2 flex items-center gap-2 text-left text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer"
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
                              setMenuOpenId(null);
                              onToggleArchive(chat);
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2 text-left text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer"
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

                          <div className="my-1 border-t border-[var(--lg-border)]" />

                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              setDeleteTarget(chat);
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer font-medium"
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
            </div>
          ))
        )}

        {hasMore && !loading && (
          <div className="px-2 pt-1">
            <button
              type="button"
              disabled={loadingMore}
              onClick={onLoadMore}
              className="w-full h-9 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Daha fazla yükle</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Daily Quota + Utilities + Back to Genç Sosyal */}
      <div className="p-3 border-t border-[var(--lg-border)] space-y-2 shrink-0">
        {usage && usage.dailyLimit > 0 && (
          <div className="px-3 py-2.5 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Günlük Huwen Hakkı
              </span>
              <span className="font-bold tabular-nums text-[var(--md-sys-color-primary)]">
                {usage.remainingUnits} / {usage.dailyLimit}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, Math.round((usage.remainingUnits / usage.dailyLimit) * 100))
                  )}%`,
                  background: "var(--gs-accent-gradient)",
                }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onRestartTour}
            className="h-9 px-2.5 rounded-xl bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>Rehber</span>
          </button>
          <Link
            to="/settings?tab=genc-ai"
            className="h-9 px-2.5 rounded-xl bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1.5 transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
            <span>Ayarlar</span>
          </Link>
        </div>

        {(() => {
          const socialHome = getSocialHomeHref();
          return socialHome.external ? (
            <a
              href={socialHome.href}
              className="w-full h-9 px-3 rounded-xl hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Genç Sosyal&apos;e Dön</span>
            </a>
          ) : (
            <Link
              to={socialHome.href}
              className="w-full h-9 px-3 rounded-xl hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Genç Sosyal&apos;e Dön</span>
            </Link>
          );
        })()}

        <div className="flex items-center gap-2.5 px-2 pt-0.5">
          <Avatar
            url={userAvatarUrl || undefined}
            name={userDisplayName}
            size="xs"
            className="w-7 h-7 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
              {userDisplayName}
            </div>
            {userHandle && (
              <div className="text-[10.5px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                @{userHandle}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="genai-delete-chat-title"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xl p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <h3
                id="genai-delete-chat-title"
                className="text-base font-bold text-[var(--md-sys-color-on-surface)]"
              >
                Sohbeti kalıcı olarak sil?
              </h3>
              <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                <strong className="text-[var(--md-sys-color-on-surface)]">
                  {deleteTarget.title}
                </strong>{" "}
                ve içindeki tüm mesajlar kalıcı olarak silinecek. Bu işlem geri alınamaz.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 h-9 rounded-xl border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 h-9 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Kalıcı Olarak Sil</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
