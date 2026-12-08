import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Check,
  Loader2,
  MapPin,
  Link as LinkIcon,
  Settings,
  Plus,
  Trash2,
} from "lucide-react";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { toast } from "./ui/Toast";
import { cn } from "../lib/utils";
import {
  GencAiInlineAssistant,
  GencAiTriggerButton,
} from "./genai/GencAiInlineAssistant";
import {
  ACCOUNT_TYPE_OPTIONS,
  AccountTypeKey,
  getAccountTypeMeta,
} from "../constants/accountTypes";
import { AccountTypeIcon } from "./ProfileAnalyticsTab";

const INTEREST_OPTIONS = [
  "Yazılım",
  "Yapay Zeka",
  "Tasarım & UI/UX",
  "Teknoloji",
  "Robotik",
  "Girişimcilik",
  "Oyun Geliştirme",
  "Siber Güvenlik",
  "Açık Kaynak",
  "Bilim & Uzay",
  "Müzik & Sanat",
  "Edebiyat",
  "Havacılık",
  "Fotoğrafçılık",
];

type SocialPlatform =
  | "github"
  | "linkedin"
  | "instagram"
  | "x"
  | "youtube"
  | "behance"
  | "website";

interface SocialLinkItem {
  platform: SocialPlatform;
  url: string;
  label?: string;
}

const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  x: "X / Twitter",
  youtube: "YouTube",
  behance: "Behance",
  website: "Portfolyo / Web",
};

interface ProfileQuickEditSheetProps {
  isOpen: boolean;
  onClose: () => void;
  profile: any;
  onUpdated: (patch: Record<string, any>) => void;
}

function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function ProfileQuickEditSheet({
  isOpen,
  onClose,
  profile,
  onUpdated,
}: ProfileQuickEditSheetProps) {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();

  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [statusText, setStatusText] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [highlightTitle, setHighlightTitle] = useState("");
  const [highlightSubtitle, setHighlightSubtitle] = useState("");
  const [highlightUrl, setHighlightUrl] = useState("");
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>([]);
  const [accountType, setAccountType] = useState<AccountTypeKey>("PERSONAL");
  const [accountCategory, setAccountCategory] = useState("");
  const [publicAnalyticsEnabled, setPublicAnalyticsEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAiBio, setShowAiBio] = useState(false);

  useEffect(() => {
    if (!isOpen || !profile) return;
    const custom = (profile.profileCustomization || {}) as Record<string, any>;
    setDisplayName(profile.displayName || profile.username || "");
    setBio(profile.bio || "");
    setLocation(profile.location || "");
    setWebsite(profile.website || "");
    setStatusText(typeof custom.statusText === "string" ? custom.statusText : "");
    setInterests(Array.isArray(profile.interests) ? profile.interests : []);
    setHighlightTitle(custom.featuredHighlight?.title || "");
    setHighlightSubtitle(custom.featuredHighlight?.subtitle || "");
    setHighlightUrl(custom.featuredHighlight?.url || "");
    setAccountType(
      (String(profile.accountType || "PERSONAL").toUpperCase() as AccountTypeKey) || "PERSONAL"
    );
    setAccountCategory(profile.accountCategory || "");
    setPublicAnalyticsEnabled(Boolean(profile.publicAnalyticsEnabled && !profile.isMinor));
    setSocialLinks(
      Array.isArray(custom.socialLinks)
        ? custom.socialLinks.slice(0, 4).map((l: any) => ({
            platform: l.platform || "website",
            url: l.url || "",
            label: l.label || "",
          }))
        : []
    );
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, saving, onClose]);

  const toggleInterest = (topic: string) => {
    setInterests((prev) => {
      if (prev.includes(topic)) {
        return prev.filter((item) => item !== topic);
      }
      if (prev.length >= 8) {
        toast.info("En fazla 8 ilgi alanı seçebilirsiniz.");
        return prev;
      }
      return [...prev, topic];
    });
  };

  const addSocialRow = () => {
    if (socialLinks.length >= 4) {
      toast.info("En fazla 4 sosyal bağlantı ekleyebilirsiniz.");
      return;
    }
    setSocialLinks((prev) => [...prev, { platform: "github", url: "", label: "" }]);
  };

  const updateSocialRow = (idx: number, patch: Partial<SocialLinkItem>) => {
    setSocialLinks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeSocialRow = (idx: number) => {
    setSocialLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = displayName.trim();
    if (trimmedName.length < 2) {
      toast.error("Görünen ad en az 2 karakter olmalıdır.");
      return;
    }
    if (bio.length > 500) {
      toast.error("Biyografi en fazla 500 karakter olabilir.");
      return;
    }

    const normalizedWebsite = normalizeHttpUrl(website);
    const normalizedHighlightUrl = normalizeHttpUrl(highlightUrl);
    const cleanedSocialLinks = socialLinks
      .map((s) => ({
        platform: s.platform,
        url: normalizeHttpUrl(s.url),
        label: (s.label || "").trim().slice(0, 30),
      }))
      .filter((s) => s.url.length > 0);

    setSaving(true);
    try {
      const existingCustom =
        profile?.profileCustomization && typeof profile.profileCustomization === "object"
          ? profile.profileCustomization
          : {};

      const nextCustomization = {
        ...existingCustom,
        statusText: statusText.trim().slice(0, 60),
        featuredHighlight: {
          title: highlightTitle.trim().slice(0, 60),
          subtitle: highlightSubtitle.trim().slice(0, 140),
          url: normalizedHighlightUrl,
        },
        socialLinks: cleanedSocialLinks,
      };

      const cleanAccountCategory = accountCategory.trim().slice(0, 60) || null;
      const isMinorUser = Boolean(profile?.isMinor || user?.isMinor);

      const [profileRes, customRes] = await Promise.all([
        fetchApi("/users/me", {
          method: "PATCH",
          data: {
            displayName: trimmedName,
            bio: bio.trim(),
            location: location.trim(),
            website: normalizedWebsite,
            interests,
            accountType,
            accountCategory: cleanAccountCategory,
            publicAnalyticsEnabled: isMinorUser ? false : Boolean(publicAnalyticsEnabled),
          },
        }),
        fetchApi("/users/me/customization", {
          method: "PUT",
          data: nextCustomization,
        }),
      ]);

      const profileJson = await profileRes.json().catch(() => null);
      const customJson = await customRes.json().catch(() => null);

      if (!profileRes.ok || !profileJson?.success) {
        throw new Error(profileJson?.error?.message || "Profil bilgileri kaydedilemedi.");
      }
      if (!customRes.ok || !customJson?.success) {
        throw new Error(customJson?.error?.message || "Profil vitrin bilgileri kaydedilemedi.");
      }

      const savedCustom = customJson.data?.profileCustomization || nextCustomization;

      onUpdated({
        displayName: trimmedName,
        bio: bio.trim(),
        location: location.trim(),
        website: normalizedWebsite,
        interests,
        accountType,
        accountCategory: cleanAccountCategory,
        publicAnalyticsEnabled: isMinorUser ? false : Boolean(publicAnalyticsEnabled),
        profileCustomization: savedCustom,
      });

      if (user) {
        setUser({
          ...user,
          displayName: trimmedName,
          bio: bio.trim(),
          location: location.trim(),
          website: normalizedWebsite,
          accountType,
          accountCategory: cleanAccountCategory,
          publicAnalyticsEnabled: isMinorUser ? false : Boolean(publicAnalyticsEnabled),
        } as any);
      }

      toast.success("Profilin güncellendi.");
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Profil güncellenirken bir hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <>
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Profili Hızlı Düzenle"
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !saving && onClose()}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: "100%", opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.6 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="relative z-10 w-full sm:max-w-xl max-h-[92dvh] bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile Sheet Handle */}
            <div className="pt-2.5 pb-1 flex justify-center sm:hidden shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-outline)]/35" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--lg-border)] shrink-0">
              <div>
                <h2 className="text-base font-bold tracking-tight">Profili Düzenle</h2>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Bilgilerini, ilgi alanlarını ve öne çıkan bağlantını güncelle
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                aria-label="Kapat"
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Name & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    Görünen Ad
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={100}
                    required
                    placeholder="Adın veya unvanın"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    Anlık Durum Notu
                  </span>
                  <input
                    type="text"
                    value={statusText}
                    onChange={(e) => setStatusText(e.target.value)}
                    maxLength={60}
                    placeholder="Örn. Yeni proje geliştiriyor"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                </label>
              </div>

              {/* Bio */}
              <div className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor="quick-edit-bio"
                    className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]"
                  >
                    Biyografi
                  </label>
                  <div className="flex items-center gap-2">
                    <GencAiTriggerButton
                      onClick={() => setShowAiBio(true)}
                      label="AI ile Biyo Yaz"
                      variant="compact"
                    />
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        bio.length > 470
                          ? "text-rose-500 font-semibold"
                          : "text-[var(--md-sys-color-on-surface-variant)]"
                      )}
                    >
                      {bio.length}/500
                    </span>
                  </div>
                </div>
                <textarea
                  id="quick-edit-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Kendinden, çalışmalarından ve toplulukta neler paylaştığından bahset..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                />
              </div>

              {/* Location & Website */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Konum
                  </span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    maxLength={100}
                    placeholder="Örn. İstanbul, Türkiye"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] inline-flex items-center gap-1.5">
                    <LinkIcon className="w-3.5 h-3.5" /> Web Sitesi
                  </span>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    maxLength={255}
                    placeholder="gencsosyal.com"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                </label>
              </div>

              {/* Interests */}
              <div className="space-y-2 pt-1 border-t border-[var(--lg-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    İlgi Alanları ({interests.length}/8)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((topic) => {
                    const selected = interests.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => toggleInterest(topic)}
                        className={cn(
                          "min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap",
                          selected
                            ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                            : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                        )}
                      >
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Featured Highlight Card */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--lg-border)]">
                <div>
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    Öne Çıkan Kart (Profil Vitrini)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={highlightTitle}
                    onChange={(e) => setHighlightTitle(e.target.value)}
                    maxLength={60}
                    placeholder="Öne çıkan başlık (Örn. TEKNOFEST 2026)"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="text"
                    value={highlightUrl}
                    onChange={(e) => setHighlightUrl(e.target.value)}
                    maxLength={255}
                    placeholder="Bağlantı (opsiyonel)"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                </div>
                <input
                  type="text"
                  value={highlightSubtitle}
                  onChange={(e) => setHighlightSubtitle(e.target.value)}
                  maxLength={140}
                  placeholder="Kısa açıklama (Örn. Takım başvuruları veya son projem)"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                />
              </div>

              {/* Account Type & Analytics Visibility */}
              <div className="space-y-3 pt-2 border-t border-[var(--lg-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    Hesap Türü & Uzmanlık Kimliği
                  </span>
                  {Boolean(profile?.isMinor || user?.isMinor) && (
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      15–18 Genç Koruması Aktif
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ACCOUNT_TYPE_OPTIONS.map((opt) => {
                    const isMinorUser = Boolean(profile?.isMinor || user?.isMinor);
                    const disabled = isMinorUser && !opt.allowMinor;
                    const active = accountType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setAccountType(opt.id);
                          if (!accountCategory) {
                            setAccountCategory(opt.defaultCategories[0] || "");
                          }
                        }}
                        className={cn(
                          "text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5",
                          active
                            ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10"
                            : disabled
                              ? "border-[var(--lg-border)] opacity-50 cursor-not-allowed"
                              : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:border-[var(--md-sys-color-primary)]/50 cursor-pointer"
                        )}
                      >
                        <AccountTypeIcon
                          type={opt.id}
                          className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                            {opt.label}
                          </div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {opt.tagline}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <input
                      type="text"
                      value={accountCategory}
                      onChange={(e) => setAccountCategory(e.target.value)}
                      maxLength={60}
                      placeholder="Uzmanlık etiketi (Örn. Full-Stack Geliştirici)"
                      className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                    />
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {getAccountTypeMeta(accountType)
                        .defaultCategories.slice(0, 3)
                        .map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setAccountCategory(cat)}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                          >
                            {cat}
                          </button>
                        ))}
                    </div>
                  </div>

                  <label className="flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                    <div className="text-[11px]">
                      <div className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        Üretici Etki Özeti Göster
                      </div>
                      <div className="text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {Boolean(profile?.isMinor || user?.isMinor)
                          ? "Genç hesaplarında analizler yalnızca size özeldir."
                          : "Profil ziyaretçilerine toplam görüntülenme ve beğeni özetini göster."}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={Boolean(profile?.isMinor || user?.isMinor)}
                      checked={!Boolean(profile?.isMinor || user?.isMinor) && publicAnalyticsEnabled}
                      onChange={(e) => setPublicAnalyticsEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[var(--md-sys-color-primary)] mt-0.5 shrink-0"
                    />
                  </label>
                </div>
              </div>

              {/* Social Links */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--lg-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    Sosyal Bağlantılar ({socialLinks.length}/4)
                  </span>
                  {socialLinks.length < 4 && (
                    <button
                      type="button"
                      onClick={addSocialRow}
                      className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Bağlantı Ekle
                    </button>
                  )}
                </div>
                {socialLinks.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={row.platform}
                      onChange={(e) =>
                        updateSocialRow(idx, { platform: e.target.value as SocialPlatform })
                      }
                      aria-label="Platform"
                      className="h-10 px-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs font-medium shrink-0"
                    >
                      {(Object.keys(SOCIAL_PLATFORM_LABELS) as SocialPlatform[]).map((p) => (
                        <option key={p} value={p}>
                          {SOCIAL_PLATFORM_LABELS[p]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={row.url}
                      onChange={(e) => updateSocialRow(idx, { url: e.target.value })}
                      placeholder="https://..."
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => removeSocialRow(idx)}
                      aria-label="Bağlantıyı kaldır"
                      className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[var(--lg-border)] flex flex-wrap items-center justify-between gap-2.5 sticky bottom-0 bg-[var(--md-sys-color-surface)] pb-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate("/settings?tab=profile");
                  }}
                  className="min-h-[44px] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Gelişmiş Ayarlar</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--lg-border)] text-xs font-semibold hover:bg-[var(--glass-tint-hover)] cursor-pointer"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Kaydediliyor...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Kaydet</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    <GencAiInlineAssistant
      open={showAiBio}
      onClose={() => setShowAiBio(false)}
      context="bio"
      currentText={bio}
      maxLength={500}
      initialPromptHint={interests.join(", ")}
      onApplyText={(next) => setBio(next.slice(0, 500))}
    />
    </>,
    document.body
  );
}
