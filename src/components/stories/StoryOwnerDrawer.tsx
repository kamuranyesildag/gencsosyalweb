import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Eye,
  Heart,
  Clock,
  X,
  RefreshCw,
  AlertCircle,
  Search,
  ExternalLink,
  Trash2,
  Share2,
  Plus,
  Users,
} from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { formatTimeAgo } from "../../lib/utils";

export interface StoryViewerUser {
  id: number;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  viewedAt: string;
  hasLiked?: boolean;
}

interface StoryOwnerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  viewers: StoryViewerUser[];
  likeCount: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  storyCreatedAt: string;
  storyExpiresAt: string;
  onNavigateProfile: (username: string) => void;
  onDeleteStory: () => void;
  onShareStory: () => void;
  onAddStory: () => void;
  isDeleting: boolean;
}

function getRemainingTimeLabel(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Süresi doldu";
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) return `${hours} sa ${mins} dk kaldı`;
  return `${Math.max(1, mins)} dk kaldı`;
}

export function StoryOwnerDrawer({
  isOpen,
  onClose,
  viewers,
  likeCount,
  loading,
  error,
  onRetry,
  storyCreatedAt,
  storyExpiresAt,
  onNavigateProfile,
  onDeleteStory,
  onShareStory,
  onAddStory,
  isDeleting,
}: StoryOwnerDrawerProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Deduplicate viewers by user ID while preserving backend order
  const uniqueViewers = useMemo(() => {
    const seen = new Set<number>();
    const list: StoryViewerUser[] = [];
    for (const v of viewers) {
      if (!v || typeof v.id !== "number" || seen.has(v.id)) continue;
      seen.add(v.id);
      list.push(v);
    }
    return list;
  }, [viewers]);

  const filteredViewers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return uniqueViewers;
    return uniqueViewers.filter(
      (v) =>
        (v.displayName || "").toLowerCase().includes(q) ||
        (v.username || "").toLowerCase().includes(q)
    );
  }, [uniqueViewers, searchQuery]);

  const remainingLabel = getRemainingTimeLabel(storyExpiresAt);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px] z-40"
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Hikâye İstatistikleri ve Görüntüleyenler"
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-0 inset-x-0 z-50 rounded-t-[28px] bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] border-t border-[var(--lg-border)] max-h-[82%] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Drag Handle */}
            <div className="w-10 h-1.5 bg-[var(--md-sys-color-outline-variant)]/60 rounded-full mx-auto mt-3 mb-1 shrink-0" />

            {/* Top Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--lg-border)] shrink-0">
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Hikâye Yönetimi ve İstatistikler
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  Paylaşım: {formatTimeAgo(storyCreatedAt)} · {remainingLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Paneli kapat"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Real Metrics Summary Strip */}
            <div className="grid grid-cols-3 gap-2.5 px-5 py-3.5 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--lg-border)] shrink-0">
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                  <Eye className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="truncate">Görüntüleyen</span>
                </div>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {loading ? "—" : uniqueViewers.length}
                </p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  Benzersiz kullanıcı
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                  <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="truncate">Beğeni</span>
                </div>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {loading ? "—" : likeCount}
                </p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  Hikâye tepkisi
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]">
                <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                  <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">Geçerlilik</span>
                </div>
                <p className="mt-1 text-sm font-bold tabular-nums text-[var(--md-sys-color-on-surface)] truncate">
                  {remainingLabel}
                </p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  24 saatlik süre
                </p>
              </div>
            </div>

            {/* Quick Owner Management Actions */}
            <div className="flex items-center gap-2 px-5 py-2.5 border-b border-[var(--lg-border)] shrink-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={onAddStory}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yeni Hikâye Ekle</span>
              </button>

              <button
                type="button"
                onClick={onShareStory}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bağlantıyı Paylaş</span>
              </button>

              <button
                type="button"
                onClick={onDeleteStory}
                disabled={isDeleting}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ml-auto disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? "Siliniyor..." : "Hikâyeyi Sil"}</span>
              </button>
            </div>

            {/* Search Filter when viewers > 4 */}
            {!loading && !error && uniqueViewers.length > 4 && (
              <div className="px-5 pt-3 pb-1 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Görüntüleyen kullanıcı ara..."
                    aria-label="Görüntüleyen kullanıcı ara"
                    className="w-full h-10 pl-10 pr-4 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/30"
                  />
                </div>
              </div>
            )}

            {/* Viewers List Body */}
            <div className="flex-1 overflow-y-auto px-5 py-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {loading ? (
                <div className="space-y-2.5 py-2" aria-busy="true" aria-label="Görüntüleyenler yükleniyor">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] animate-pulse"
                    >
                      <div className="w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container-high)] shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="w-32 h-3.5 rounded bg-[var(--md-sys-color-surface-container-high)]" />
                        <div className="w-20 h-2.5 rounded bg-[var(--md-sys-color-surface-container)]" />
                      </div>
                      <div className="w-14 h-3 rounded bg-[var(--md-sys-color-surface-container)]" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="py-8 px-4 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Görüntüleyenler listesi alınamadı
                    </p>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-xs mx-auto">
                      {error}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Tekrar Dene</span>
                  </button>
                </div>
              ) : uniqueViewers.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mx-auto">
                    <Users className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    Henüz görüntüleyen yok
                  </p>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-xs mx-auto leading-relaxed">
                    Hikâyeni görüntüleyen kullanıcılar gerçek zamanlı olarak burada listelenir.
                  </p>
                </div>
              ) : filteredViewers.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Aramana eşleşen kullanıcı bulunamadı.
                </div>
              ) : (
                <div className="divide-y divide-[var(--lg-border)]">
                  {filteredViewers.map((viewer) => (
                    <div
                      key={viewer.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigateProfile(viewer.username)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group cursor-pointer min-h-[48px]"
                      >
                        <div className="relative shrink-0">
                          <Avatar
                            url={viewer.avatarUrl || undefined}
                            name={viewer.displayName || viewer.username}
                            size="sm"
                            className="w-10 h-10"
                          />
                          {viewer.hasLiked && (
                            <span
                              title="Hikâyeni beğendi"
                              className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-rose-500 text-white flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface)]"
                            >
                              <Heart className="w-2.5 h-2.5 fill-white" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                            {viewer.displayName || viewer.username}
                          </p>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                            @{viewer.username} · {formatTimeAgo(viewer.viewedAt)}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigateProfile(viewer.username)}
                        aria-label={`@${viewer.username} profiline git`}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                      >
                        <span>Profil</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
