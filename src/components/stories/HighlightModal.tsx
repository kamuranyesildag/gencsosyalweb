import React, { useEffect, useState, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Check,
  Plus,
  Image as ImageIcon,
  Camera,
  Loader2,
  Trash2,
  Play,
  Sparkles,
  Upload,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";
import { confirmDialog } from "../ui/ConfirmDialog";
import { useStoryCreateModalStore } from "../../context/useStoryCreateModal";
import { cn } from "../../lib/utils";
import type { Story } from "../StoryViewer";

export interface StoryHighlightItem {
  id: number;
  highlightId: number;
  storyId?: number | null;
  mediaUrl: string;
  mediaType: "image" | "video" | string;
  caption?: string;
  musicTitle?: string;
  musicMeta?: Story["musicMeta"];
  sharedPost?: Story["sharedPost"];
  sortOrder: number;
  createdAt: string;
}

export interface StoryHighlight {
  id: number;
  userId: number;
  title: string;
  coverUrl: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  itemsCount: number;
  user?: Story["user"];
  items: StoryHighlightItem[];
}

interface ArchiveStoryItem {
  id: number;
  mediaUrl: string;
  mediaType: "image" | "video" | string;
  createdAt: string;
  expiresAt: string;
  isActive: boolean;
  caption?: string;
  musicTitle?: string;
}

interface UploadedMediaDraft {
  tempId: string;
  mediaUrl: string;
  mediaType: "image" | "video";
}

interface HighlightModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit" | "quick-add";
  existingHighlight?: StoryHighlight | null;
  initialStoryId?: number | null;
  userId?: number;
  onSaved?: (highlight?: StoryHighlight) => void;
}

export function HighlightModal({
  isOpen,
  onClose,
  mode: initialMode,
  existingHighlight,
  initialStoryId,
  userId,
  onSaved,
}: HighlightModalProps) {
  const [mode, setMode] = useState<"create" | "edit" | "quick-add">(initialMode);
  const [title, setTitle] = useState("");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  // Archive stories & existing highlights (for quick-add)
  const [archive, setArchive] = useState<ArchiveStoryItem[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [userHighlights, setUserHighlights] = useState<StoryHighlight[]>([]);
  const [highlightsLoading, setHighlightsLoading] = useState(false);

  // Selections
  const [selectedStoryIds, setSelectedStoryIds] = useState<number[]>([]);
  const [keptItemIds, setKeptItemIds] = useState<number[]>([]);
  const [uploadedItems, setUploadedItems] = useState<UploadedMediaDraft[]>([]);

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quickAddingId, setQuickAddingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const mediaInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setUploadedItems([]);

    if (initialMode === "edit" && existingHighlight) {
      setTitle(existingHighlight.title || "");
      setCoverUrl(existingHighlight.coverUrl || null);
      setKeptItemIds(existingHighlight.items.map((it) => it.id));
      setSelectedStoryIds([]);
    } else if (initialMode === "create") {
      setTitle("");
      setCoverUrl(null);
      setKeptItemIds([]);
      setSelectedStoryIds(initialStoryId ? [initialStoryId] : []);
    } else {
      setTitle("");
      setCoverUrl(null);
      setKeptItemIds([]);
      setSelectedStoryIds(initialStoryId ? [initialStoryId] : []);
    }
  }, [isOpen, initialMode, existingHighlight, initialStoryId]);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === "quick-add" && userId) {
      setHighlightsLoading(true);
      fetchApi(`/stories/highlights/user/${userId}`)
        .then((r) => r.json())
        .then((json) => {
          if (json.success && Array.isArray(json.data)) {
            setUserHighlights(json.data);
          }
        })
        .catch(() => {})
        .finally(() => setHighlightsLoading(false));
      return;
    }

    setArchiveLoading(true);
    fetchApi("/stories/archive")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setArchive(json.data);
        }
      })
      .catch(() => {})
      .finally(() => setArchiveLoading(false));
  }, [isOpen, mode, userId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !deleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, saving, deleting, onClose]);

  const existingStoryIdsInHighlight = useMemo(() => {
    if (mode !== "edit" || !existingHighlight) return new Set<number>();
    return new Set(
      existingHighlight.items
        .filter((it) => keptItemIds.includes(it.id) && it.storyId)
        .map((it) => it.storyId as number)
    );
  }, [mode, existingHighlight, keptItemIds]);

  const availableArchiveForSelection = useMemo(() => {
    if (mode !== "edit") return archive;
    return archive.filter((s) => !existingStoryIdsInHighlight.has(s.id));
  }, [archive, mode, existingStoryIdsInHighlight]);

  const candidateCovers = useMemo(() => {
    const urls: string[] = [];
    if (coverUrl) urls.push(coverUrl);
    if (mode === "edit" && existingHighlight) {
      for (const it of existingHighlight.items) {
        if (keptItemIds.includes(it.id) && it.mediaType === "image" && !urls.includes(it.mediaUrl)) {
          urls.push(it.mediaUrl);
        }
      }
    }
    for (const sid of selectedStoryIds) {
      const found = archive.find((a) => a.id === sid);
      if (found && found.mediaType === "image" && !urls.includes(found.mediaUrl)) {
        urls.push(found.mediaUrl);
      }
    }
    for (const u of uploadedItems) {
      if (u.mediaType === "image" && !urls.includes(u.mediaUrl)) {
        urls.push(u.mediaUrl);
      }
    }
    return urls;
  }, [coverUrl, mode, existingHighlight, keptItemIds, selectedStoryIds, archive, uploadedItems]);

  const resolvedPreviewCover = useMemo(() => {
    if (coverUrl) return coverUrl;
    if (candidateCovers.length > 0) return candidateCovers[0];
    if (mode === "edit" && existingHighlight) {
      const firstKept = existingHighlight.items.find((it) => keptItemIds.includes(it.id));
      if (firstKept) return firstKept.mediaUrl;
    }
    if (selectedStoryIds.length > 0) {
      const first = archive.find((a) => a.id === selectedStoryIds[0]);
      if (first) return first.mediaUrl;
    }
    if (uploadedItems.length > 0) return uploadedItems[0].mediaUrl;
    return null;
  }, [coverUrl, candidateCovers, mode, existingHighlight, keptItemIds, selectedStoryIds, archive, uploadedItems]);

  const toggleStorySelect = (id: number) => {
    setSelectedStoryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleExistingItem = (itemId: number) => {
    setKeptItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]
    );
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const isImg = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type);
    const isVid = ["video/mp4", "video/quicktime", "video/webm"].includes(file.type);
    if (!isImg && !isVid) {
      toast.error("Desteklenen formatlar: JPG, PNG, WebP, GIF, MP4, MOV veya WebM.");
      return;
    }

    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetchApi("/media/upload?context=story", { method: "POST", data: fd });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data?.url) {
        throw new Error(json?.error?.message || "Medya yüklenemedi.");
      }
      const mediaType: "image" | "video" = json.data.type === "video" ? "video" : "image";
      const draft: UploadedMediaDraft = {
        tempId: `${Date.now()}-${Math.random()}`,
        mediaUrl: json.data.url,
        mediaType,
      };
      setUploadedItems((prev) => [draft, ...prev]);
      if (!coverUrl && mediaType === "image") {
        setCoverUrl(json.data.url);
      }
      toast.success("Medya öne çıkarılan taslağına eklendi.");
    } catch (err: any) {
      toast.error(err?.message || "Medya yüklenirken hata oluştu.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Kapak için yalnızca görsel dosyaları yüklenebilir.");
      return;
    }
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetchApi("/media/upload?context=story", { method: "POST", data: fd });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data?.url) {
        throw new Error(json?.error?.message || "Kapak yüklenemedi.");
      }
      setCoverUrl(json.data.url);
      toast.success("Öne çıkan kapağı seçildi.");
    } catch (err: any) {
      toast.error(err?.message || "Kapak görseli yüklenemedi.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error("Lütfen öne çıkan için kısa bir başlık yazın.");
      return;
    }

    const totalItems =
      (mode === "edit" ? keptItemIds.length : 0) +
      selectedStoryIds.length +
      uploadedItems.length;

    if (totalItems === 0) {
      toast.error("En az bir hikâye veya medya seçmelisiniz.");
      return;
    }

    setSaving(true);
    try {
      const mediaPayload = uploadedItems.map((u) => ({
        mediaUrl: u.mediaUrl,
        mediaType: u.mediaType,
      }));

      if (mode === "edit" && existingHighlight) {
        const res = await fetchApi(`/stories/highlights/${existingHighlight.id}`, {
          method: "PATCH",
          data: {
            title: trimmedTitle,
            coverUrl: coverUrl || null,
            keepItemIds: keptItemIds,
            storyIds: selectedStoryIds,
            mediaItems: mediaPayload,
          },
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Öne çıkan güncellenemedi.");
        }
        toast.success("Öne çıkan güncellendi.");
        onSaved?.(json.data);
        onClose();
      } else {
        const res = await fetchApi("/stories/highlights", {
          method: "POST",
          data: {
            title: trimmedTitle,
            coverUrl: coverUrl || undefined,
            storyIds: selectedStoryIds,
            mediaItems: mediaPayload,
          },
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Öne çıkan oluşturulamadı.");
        }
        toast.success(`"${trimmedTitle}" öne çıkanlara eklendi!`);
        onSaved?.(json.data);
        onClose();
      }
    } catch (err: any) {
      toast.error(err?.message || "İşlem sırasında bir hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHighlight = async () => {
    if (!existingHighlight || deleting) return;
    const confirmed = await confirmDialog({
      title: "Öne Çıkanı Sil",
      message: `"${existingHighlight.title}" öne çıkan koleksiyonunu profilinden kaldırmak istediğine emin misin?`,
      confirmLabel: "Evet, Sil",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetchApi(`/stories/highlights/${existingHighlight.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Öne çıkan silinemedi.");
      }
      toast.success("Öne çıkan kaldırıldı.");
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Silme işlemi başarısız oldu.");
    } finally {
      setDeleting(false);
    }
  };

  const handleQuickAddToExisting = async (highlight: StoryHighlight) => {
    if (!initialStoryId || quickAddingId) return;
    setQuickAddingId(highlight.id);
    try {
      const res = await fetchApi(`/stories/highlights/${highlight.id}/add-story`, {
        method: "POST",
        data: { storyId: initialStoryId },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Hikâye eklenemedi.");
      }
      toast.success(
        json.alreadyExists
          ? `Bu hikâye zaten "${highlight.title}" içinde yer alıyor.`
          : `Hikâye "${highlight.title}" öne çıkanına eklendi!`
      );
      onSaved?.(json.data);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Hikâye öne çıkana eklenemedi.");
    } finally {
      setQuickAddingId(null);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving && !deleting) onClose();
          }}
          className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Hikâye Öne Çıkanları"
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 36, opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Hidden upload inputs */}
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
              onChange={handleUploadMedia}
              className="hidden"
            />
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleUploadCover}
              className="hidden"
            />

            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold truncate">
                    {mode === "quick-add"
                      ? "Öne Çıkanlara Ekle"
                      : mode === "edit"
                      ? "Öne Çıkanı Düzenle"
                      : "Yeni Öne Çıkan"}
                  </h2>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    {mode === "quick-add"
                      ? "Hikâyeni profilinde kalıcı olarak sergile"
                      : "24 saatten sonra da profilinde görünür kalır"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={saving || deleting}
                aria-label="Kapat"
                className="w-9 h-9 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {mode === "quick-add" ? (
              /* QUICK ADD SHEET VIEW */
              <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
                <button
                  type="button"
                  onClick={() => setMode("create")}
                  className="w-full p-3 rounded-2xl border border-dashed border-[var(--md-sys-color-primary)]/45 bg-[var(--md-sys-color-primary-container)]/40 hover:bg-[var(--md-sys-color-primary-container)]/70 flex items-center gap-3 transition-colors cursor-pointer text-left"
                >
                  <div className="w-12 h-12 rounded-full border-2 border-[var(--md-sys-color-primary)]/40 bg-[var(--md-sys-color-surface)] flex items-center justify-center text-[var(--md-sys-color-primary)] shrink-0">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Yeni Öne Çıkan Oluştur
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      Yeni bir başlık ve kapak ile koleksiyon başlat
                    </div>
                  </div>
                </button>

                {highlightsLoading ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Öne çıkanlar yükleniyor...</span>
                  </div>
                ) : userHighlights.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1">
                      Mevcut Öne Çıkanlarına Ekle
                    </p>
                    {userHighlights.map((hl) => {
                      const alreadyIn = hl.items.some((it) => it.storyId === initialStoryId);
                      const isAdding = quickAddingId === hl.id;
                      return (
                        <button
                          key={hl.id}
                          type="button"
                          disabled={Boolean(quickAddingId)}
                          onClick={() => handleQuickAddToExisting(hl)}
                          className="w-full p-2.5 rounded-2xl border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/45 bg-[var(--md-sys-color-surface-container-low)] flex items-center gap-3 transition-colors cursor-pointer text-left disabled:opacity-60"
                        >
                          <div className="w-12 h-12 rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] shrink-0">
                            {hl.coverUrl ? (
                              <img
                                src={hl.coverUrl}
                                alt={hl.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold truncate">{hl.title}</div>
                            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {hl.itemsCount} hikâye
                            </div>
                          </div>
                          {isAdding ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)] shrink-0" />
                          ) : alreadyIn ? (
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
                              <Check className="w-3.5 h-3.5" />
                              Eklendi
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-[var(--md-sys-color-primary)] shrink-0">
                              Ekle
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-center text-[var(--md-sys-color-on-surface-variant)] py-4">
                    Henüz öne çıkan koleksiyonun yok. Yukarıdan ilkini oluşturabilirsin.
                  </p>
                )}
              </div>
            ) : (
              /* CREATE OR EDIT FORM */
              <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
                <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
                  {/* Cover + Title Input Row */}
                  <div className="flex items-center gap-4">
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        disabled={uploadingCover}
                        aria-label="Kapak görselini değiştir"
                        className="group relative w-20 h-20 rounded-full p-[3px] border-2 border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
                      >
                        <div className="w-full h-full rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container)] flex items-center justify-center">
                          {resolvedPreviewCover ? (
                            /\.(mp4|webm|mov)(\?|$)/i.test(resolvedPreviewCover) ? (
                              <video
                                src={resolvedPreviewCover}
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                src={resolvedPreviewCover}
                                alt="Kapak önizleme"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )
                          ) : (
                            <ImageIcon className="w-6 h-6 text-[var(--md-sys-color-on-surface-variant)]" />
                          )}
                        </div>
                        <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-sm flex items-center justify-center text-[var(--md-sys-color-on-surface)]">
                          {uploadingCover ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Camera className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <label
                        htmlFor="highlight-title-input"
                        className="block text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]"
                      >
                        Öne Çıkan Başlığı
                      </label>
                      <input
                        id="highlight-title-input"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        maxLength={40}
                        placeholder="Örn: TEKNOFEST, Projelerim, Anılar"
                        className="w-full h-11 px-3.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                      />
                      <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        <span>Kapak için daireye dokunabilirsin</span>
                        <span className="tabular-nums">{title.length}/40</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Cover Pick from Candidate Images */}
                  {candidateCovers.length > 1 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        Kapak Fotoğrafı Seç
                      </span>
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                        {candidateCovers.map((url) => {
                          const isSelected = resolvedPreviewCover === url;
                          return (
                            <button
                              key={url}
                              type="button"
                              onClick={() => setCoverUrl(url)}
                              className={cn(
                                "w-11 h-11 rounded-full overflow-hidden border-2 shrink-0 transition-transform cursor-pointer",
                                isSelected
                                  ? "border-[var(--md-sys-color-primary)] scale-105"
                                  : "border-transparent opacity-70 hover:opacity-100"
                              )}
                            >
                              <img
                                src={url}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Existing Items in Edit Mode */}
                  {mode === "edit" && existingHighlight && existingHighlight.items.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                          Mevcut Öğeler ({keptItemIds.length}/{existingHighlight.items.length})
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {existingHighlight.items.map((item) => {
                          const isKept = keptItemIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => toggleExistingItem(item.id)}
                              className={cn(
                                "relative aspect-[9/14] rounded-xl overflow-hidden border-2 transition-all cursor-pointer group",
                                isKept
                                  ? "border-[var(--md-sys-color-primary)]"
                                  : "border-[var(--lg-border)] opacity-45"
                              )}
                            >
                              {item.mediaType === "video" ? (
                                <video
                                  src={item.mediaUrl}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={item.mediaUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              )}
                              {item.mediaType === "video" && (
                                <span className="absolute bottom-1.5 left-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center">
                                  <Play className="w-3 h-3 fill-white ml-0.5" />
                                </span>
                              )}
                              <span
                                className={cn(
                                  "absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border shadow-sm",
                                  isKept
                                    ? "bg-[var(--md-sys-color-primary)] border-white text-white"
                                    : "bg-black/45 border-white/60 text-white"
                                )}
                              >
                                {isKept && <Check className="w-3.5 h-3.5" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Newly Uploaded Direct Media Drafts */}
                  {uploadedItems.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        Yeni Yüklenenler ({uploadedItems.length})
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {uploadedItems.map((draft) => (
                          <div
                            key={draft.tempId}
                            className="relative aspect-[9/14] rounded-xl overflow-hidden border-2 border-[var(--md-sys-color-primary)]"
                          >
                            {draft.mediaType === "video" ? (
                              <video
                                src={draft.mediaUrl}
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                src={draft.mediaUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setUploadedItems((prev) =>
                                  prev.filter((d) => d.tempId !== draft.tempId)
                                )
                              }
                              aria-label="Taslağı kaldır"
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Story Archive Picker Grid */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        {mode === "edit" ? "Arşivden Hikâye Ekle" : "Hikâye Arşivinden Seç"}
                      </span>
                      <button
                        type="button"
                        disabled={uploadingMedia}
                        onClick={() => mediaInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--glass-tint-hover)] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        {uploadingMedia ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        )}
                        <span>Cihazdan Yükle</span>
                      </button>
                    </div>

                    {archiveLoading ? (
                      <div className="grid grid-cols-3 gap-2">
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <div
                            key={n}
                            className="aspect-[9/14] rounded-xl bg-[var(--md-sys-color-surface-container)] animate-pulse"
                          />
                        ))}
                      </div>
                    ) : availableArchiveForSelection.length > 0 ? (
                      <div className="grid grid-cols-3 gap-2">
                        {availableArchiveForSelection.map((story) => {
                          const orderIdx = selectedStoryIds.indexOf(story.id);
                          const isSelected = orderIdx !== -1;
                          return (
                            <button
                              key={story.id}
                              type="button"
                              onClick={() => toggleStorySelect(story.id)}
                              className={cn(
                                "relative aspect-[9/14] rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-left",
                                isSelected
                                  ? "border-[var(--md-sys-color-primary)] shadow-sm"
                                  : "border-transparent hover:border-[var(--lg-border)]"
                              )}
                            >
                              {story.mediaType === "video" ? (
                                <video
                                  src={story.mediaUrl}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={story.mediaUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              )}
                              <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/75 to-transparent text-[10px] text-white/90 font-medium flex items-center justify-between gap-1">
                                <span className="truncate">
                                  {new Date(story.createdAt).toLocaleDateString("tr-TR", {
                                    day: "numeric",
                                    month: "short",
                                  })}
                                </span>
                                {story.mediaType === "video" && (
                                  <Play className="w-3 h-3 fill-white shrink-0" />
                                )}
                              </div>

                              <span
                                className={cn(
                                  "absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border shadow-sm tabular-nums",
                                  isSelected
                                    ? "bg-[var(--md-sys-color-primary)] border-white text-white"
                                    : "bg-black/45 border-white/60 text-white"
                                )}
                              >
                                {isSelected ? orderIdx + 1 : ""}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[var(--lg-border)] p-5 text-center space-y-2.5 bg-[var(--md-sys-color-surface-container-low)]">
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          {mode === "edit"
                            ? "Arşivinde eklenebilecek başka hikâye kalmadı. Dilersen cihazından yeni medya yükleyebilirsin."
                            : "Henüz arşivlenmiş hikâyen yok. Cihazından fotoğraf/video yükleyebilir veya yeni bir hikâye paylaşabilirsin."}
                        </p>
                        {mode === "create" && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              useStoryCreateModalStore.getState().openStoryCreate();
                            }}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Hikâye Oluştur</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--lg-border)] flex items-center justify-between gap-2.5 shrink-0 bg-[var(--md-sys-color-surface)]">
                  {mode === "edit" && existingHighlight ? (
                    <button
                      type="button"
                      onClick={handleDeleteHighlight}
                      disabled={deleting || saving}
                      className="h-10 px-3.5 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {deleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Sil</span>
                    </button>
                  ) : (
                    <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {selectedStoryIds.length + uploadedItems.length} seçili
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={saving || deleting}
                      className="h-10 px-4 rounded-full border border-[var(--lg-border)] text-xs font-semibold hover:bg-[var(--glass-tint-hover)] cursor-pointer disabled:opacity-50"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      disabled={saving || deleting}
                      className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
                    >
                      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{mode === "edit" ? "Kaydet" : "Oluştur"}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
