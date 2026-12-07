import React, { useState } from "react";
import {
  User,
  Camera,
  Loader2,
  Save,
  Globe,
  MapPin,
  Image as ImageIcon,
  AtSign,
  Copy,
  Check,
  Sparkles,
} from "lucide-react";
import { useAuthStore } from "../../context/useAuth";
import { fetchApi } from "../../lib/api";
import { VerifiedBadge } from "../VerifiedBadge";
import {
  GencAiInlineAssistant,
  GencAiTriggerButton,
} from "../genai/GencAiInlineAssistant";

interface SettingsProfileProps {
  profileData: any;
  setProfileData: React.Dispatch<React.SetStateAction<any>>;
  showMsg: (text: string, type?: "success" | "error") => void;
  loadProfile: () => Promise<void>;
  username?: string;
  onUsernameChange?: (newUsername: string) => void;
}

export function SettingsProfile({
  profileData,
  setProfileData,
  showMsg,
  username,
  onUsernameChange,
}: SettingsProfileProps) {
  const { user, setUser } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showAiBio, setShowAiBio] = useState(false);

  const safeProfile = profileData || {};
  const effectiveUsername = username || user?.username || "";
  const [usernameInput, setUsernameInput] = useState(effectiveUsername);

  React.useEffect(() => {
    setUsernameInput(effectiveUsername);
  }, [effectiveUsername]);

  const currentDisplayName =
    safeProfile?.displayName !== undefined &&
    safeProfile?.displayName !== null &&
    safeProfile.displayName !== ""
      ? safeProfile.displayName
      : user?.displayName || "";
  const currentAvatar = safeProfile?.avatarUrl || user?.avatarUrl || "";
  const currentCover = safeProfile?.coverUrl || user?.coverUrl || "";
  const bioLength = (safeProfile?.bio || "").length;

  const handleCopyProfileLink = () => {
    if (!effectiveUsername) return;
    const url = `${window.location.origin}/profile/${effectiveUsername}`;
    navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    showMsg("Profil bağlantınız panoya kopyalandı.");
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "avatar" | "cover"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      showMsg(
        "Sadece JPEG, PNG, GIF veya WEBP formatları desteklenir.",
        "error"
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showMsg("Dosya boyutu 10MB'dan küçük olmalıdır.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    const isAvatar = type === "avatar";
    if (isAvatar) setUploadingAvatar(true);
    else setUploadingCover(true);

    try {
      const res = await fetchApi("/media/upload", {
        method: "POST",
        data: formData,
      });
      const json = await res.json();
      if (json.success && json.data?.url) {
        const uploadedUrl = json.data.url;
        setProfileData((prev: any) => ({
          ...prev,
          [isAvatar ? "avatarUrl" : "coverUrl"]: uploadedUrl,
        }));

        const updateRes = await fetchApi("/users/me", {
          method: "PATCH",
          data: {
            [isAvatar ? "avatarUrl" : "coverUrl"]: uploadedUrl,
          },
        });

        if (updateRes.ok) {
          if (user) {
            setUser({
              ...user,
              [isAvatar ? "avatarUrl" : "coverUrl"]: uploadedUrl,
            });
          }
          showMsg(
            isAvatar
              ? "Profil fotoğrafı başarıyla güncellendi."
              : "Kapak görseli başarıyla güncellendi."
          );
        } else {
          showMsg("Görsel yüklendi ancak profile kaydedilemedi.", "error");
        }
      } else {
        showMsg(json.error?.message || "Dosya yüklenemedi.", "error");
      }
    } catch (err) {
      showMsg("Yükleme sırasında bir hata oluştu.", "error");
    } finally {
      if (isAvatar) setUploadingAvatar(false);
      else setUploadingCover(false);
      e.target.value = "";
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUsername = usernameInput.trim().toLowerCase();
    if (cleanedUsername.length < 3 || cleanedUsername.length > 30 || !/^[a-z0-9_]+$/.test(cleanedUsername)) {
      showMsg("Kullanıcı adı 3-30 karakter olmalı; yalnızca İngilizce harf, rakam ve alt çizgi (_) içerebilir.", "error");
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, any> = {
        displayName: currentDisplayName,
        bio: safeProfile?.bio ?? "",
        location: safeProfile?.location ?? "",
        website: safeProfile?.website ?? "",
        avatarUrl: safeProfile?.avatarUrl || user?.avatarUrl || "",
        coverUrl: safeProfile?.coverUrl || user?.coverUrl || "",
      };
      if (cleanedUsername !== effectiveUsername.toLowerCase()) {
        payload.username = cleanedUsername;
      }

      const res = await fetchApi("/users/me", {
        method: "PATCH",
        data: payload,
      });
      const json = await res.json();
      if (json.success) {
        const updatedUsername = json.data?.username || cleanedUsername;
        onUsernameChange?.(updatedUsername);
        if (user) {
          setUser({
            ...user,
            username: updatedUsername,
            displayName: payload.displayName,
            avatarUrl: payload.avatarUrl || user.avatarUrl,
            coverUrl: payload.coverUrl || user.coverUrl,
            bio: payload.bio,
            location: payload.location,
            website: payload.website,
          });
        }
        showMsg("Profil bilgileriniz başarıyla güncellendi.");
      } else {
        showMsg(json.error?.message || "Güncelleme başarısız.", "error");
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleUpdateProfile} className="space-y-5">
      {/* 1. INTEGRATED COVER + AVATAR VISUAL IDENTITY CARD */}
      <section className="m3-card rounded-[24px] overflow-hidden">
        {/* Cover Banner */}
        <div className="relative w-full h-36 sm:h-48 bg-[var(--md-sys-color-surface-container-high)] border-b border-[var(--lg-border)] group">
          {currentCover ? (
            <img
              src={currentCover}
              alt="Kapak Fotoğrafı"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-blue-600/15 via-blue-500/5 to-transparent flex flex-col items-center justify-center text-[var(--md-sys-color-on-surface-variant)] gap-1.5">
              <ImageIcon className="w-7 h-7 opacity-40" />
              <span className="text-xs font-semibold opacity-75">
                Kapak görseli henüz eklenmedi
              </span>
            </div>
          )}

          {/* Top-right action button on cover */}
          <label className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/55 hover:bg-black/75 text-white text-xs font-semibold backdrop-blur-md border border-white/15 transition-all cursor-pointer shadow-sm">
            {uploadingCover ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5" />
            )}
            <span>{uploadingCover ? "Yükleniyor..." : "Kapağı Değiştir"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="hidden"
              onChange={(e) => handleFileUpload(e, "cover")}
              disabled={uploadingCover}
            />
          </label>
        </div>

        {/* Avatar & Live Identity Preview Strip */}
        <div className="px-5 sm:px-6 pb-5 pt-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12">
            <div className="flex items-end gap-4">
              {/* Avatar Upload Circle */}
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[var(--md-sys-color-surface-container-high)] ring-4 ring-[var(--md-sys-color-surface-container-low)] overflow-hidden shrink-0 group shadow-md">
                {currentAvatar ? (
                  <img
                    src={currentAvatar}
                    alt="Profil Fotoğrafı"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                    <User className="w-9 h-9" />
                  </div>
                )}

                <label
                  title="Profil Fotoğrafını Değiştir"
                  className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  ) : (
                    <>
                      <Camera className="w-5 h-5 text-white mb-0.5" />
                      <span className="text-[10px] text-white font-bold">
                        Değiştir
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, "avatar")}
                    disabled={uploadingAvatar}
                  />
                </label>
              </div>

              <div className="pb-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] truncate">
                    {currentDisplayName || effectiveUsername || "İsimsiz Profil"}
                  </h3>
                  {user?.isVerified && (
                    <VerifiedBadge
                      iconClassName="w-4 h-4"
                      withModal={false}
                      targetUser={{
                        username: effectiveUsername,
                        isVerified: true,
                        verificationCategory:
                          (user as any)?.verificationCategory || null,
                      }}
                    />
                  )}
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                  @{effectiveUsername}
                </p>
              </div>
            </div>

            {/* Secondary Avatar upload trigger + Copy link button */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] text-xs font-semibold transition-colors cursor-pointer">
                {uploadingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--md-sys-color-primary)]" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                )}
                <span>Fotoğraf Yükle</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, "avatar")}
                  disabled={uploadingAvatar}
                />
              </label>

              {effectiveUsername && (
                <button
                  type="button"
                  onClick={handleCopyProfileLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedUrl ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedUrl ? "Kopyalandı" : "Bağlantıyı Kopyala"}</span>
                </button>
              )}
            </div>
          </div>

          <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-3 pt-3 border-t border-[var(--lg-border)]">
            En fazla 10 MB boyutunda JPEG, PNG, WEBP veya GIF görselleri
            desteklenir. Yüklediğiniz görseller otomatik olarak kaydedilir.
          </p>
        </div>
      </section>

      {/* 2. BASIC IDENTITY & BIO DETAILS */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--lg-border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Kimlik ve Biyografi Bilgileri
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Profil sayfanızda, gönderilerinizde ve arama sonuçlarında görünen
              temel bilgileriniz.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Display Name & Username Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-display-name"
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                Görünen Ad <span className="text-rose-500">*</span>
              </label>
              <input
                id="profile-display-name"
                type="text"
                required
                maxLength={60}
                value={currentDisplayName}
                onChange={(e) =>
                  setProfileData({ ...profileData, displayName: e.target.value })
                }
                placeholder="Ad Soyad veya Proje/Takım Adı"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="profile-username"
                  className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1"
                >
                  <AtSign className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  Kullanıcı Adı
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-500/10 text-[var(--md-sys-color-primary)] border border-blue-500/20">
                  Düzenlenebilir
                </span>
              </div>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-[var(--md-sys-color-on-surface-variant)] font-bold text-sm select-none">
                  @
                </span>
                <input
                  id="profile-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  value={usernameInput}
                  onChange={(e) =>
                    setUsernameInput(e.target.value.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase())
                  }
                  placeholder="kullanici_adi"
                  className="liquid-glass-input w-full pl-8 pr-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center gap-2 flex-wrap">
              <label
                htmlFor="profile-bio"
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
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
                  className={`text-[11px] font-semibold tabular-nums ${
                    bioLength >= 150
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-[var(--md-sys-color-on-surface-variant)]"
                  }`}
                >
                  {bioLength} / 160
                </span>
              </div>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={160}
              value={profileData?.bio ?? ""}
              onChange={(e) =>
                setProfileData({ ...profileData, bio: e.target.value })
              }
              placeholder="Kendiniz, uzmanlık alanlarınız, topluluğunuz veya üzerinde çalıştığınız projeler hakkında kısa bir özet..."
              className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 resize-none leading-relaxed"
            />
          </div>

          {/* Location & Website Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-location"
                className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                Konum / Üniversite / Şehir
              </label>
              <input
                id="profile-location"
                type="text"
                maxLength={80}
                value={profileData?.location ?? ""}
                onChange={(e) =>
                  setProfileData({ ...profileData, location: e.target.value })
                }
                placeholder="Örn: İstanbul, Türkiye"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-website"
                className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                Web Sitesi veya Portföy Bağlantısı
              </label>
              <input
                id="profile-website"
                type="url"
                value={profileData?.website ?? ""}
                onChange={(e) =>
                  setProfileData({ ...profileData, website: e.target.value })
                }
                placeholder="https://github.com/kullanici"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60"
              />
            </div>
          </div>
        </div>

        {/* Footer Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[var(--lg-border)]">
          <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)]">
            Eksiksiz doldurulmuş bir profil, Mavi Tik doğrulama kriterlerini
            doğrudan destekler.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-50 shadow-sm shadow-blue-600/15 cursor-pointer shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Değişiklikleri Kaydet
          </button>
        </div>
      </section>

      <GencAiInlineAssistant
        open={showAiBio}
        onClose={() => setShowAiBio(false)}
        context="bio"
        currentText={profileData?.bio ?? ""}
        maxLength={160}
        onApplyText={(next) =>
          setProfileData((prev: any) => ({ ...(prev || {}), bio: next.slice(0, 160) }))
        }
      />
    </form>
  );
}
