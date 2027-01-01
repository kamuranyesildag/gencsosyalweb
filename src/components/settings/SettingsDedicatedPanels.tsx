import React, { useEffect, useState, useCallback } from "react";
import {
  Phone,
  Save,
  Trash2,
  Loader2,
  ShieldCheck,
  Lock,
  KeyRound,
  CheckCircle2,
  MessageSquareLock,
  MessageCircleWarning,
  Users,
  Globe,
  UserX,
  Scale,
  AlertTriangle,
  MessageSquarePlus,
  Send,
  Mail,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { SettingsAccount } from "./SettingsAccount";

type ShowMsgFn = (text: string, type?: "success" | "error") => void;

// ============================================================================
// 1. TELEFON NUMARAM & İLETİŞİM (Dedicated Screen)
// ============================================================================
export function SettingsPhone({
  profileData,
  setProfileData,
  email,
  is2FAEnabled,
  onEmailChange,
  showMsg,
}: {
  profileData: any;
  setProfileData: React.Dispatch<React.SetStateAction<any>>;
  email: string;
  is2FAEnabled: boolean;
  onEmailChange: (e: string) => void;
  showMsg: ShowMsgFn;
}) {
  const [phone, setPhone] = useState<string>(profileData?.phoneNumber || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPhone(profileData?.phoneNumber || "");
  }, [profileData?.phoneNumber]);

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.trim();
    if (cleaned && cleaned.replace(/\D/g, "").length < 10) {
      showMsg("Lütfen geçerli bir telefon numarası girin (örn. +90 5XX XXX XX XX).", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetchApi("/users/me", {
        method: "PATCH",
        data: { phoneNumber: cleaned || null },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setProfileData((prev: any) => ({ ...prev, phoneNumber: cleaned || null }));
        showMsg(cleaned ? "Telefon numaranız kaydedildi." : "Telefon numaranız kaldırıldı.");
      } else {
        showMsg(json?.error?.message || "Telefon numarası güncellenemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleClearPhone = async () => {
    setSaving(true);
    try {
      const res = await fetchApi("/users/me", {
        method: "PATCH",
        data: { phoneNumber: null },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setPhone("");
        setProfileData((prev: any) => ({ ...prev, phoneNumber: null }));
        showMsg("Telefon numaranız hesabınızdan kaldırıldı.");
      } else {
        showMsg(json?.error?.message || "Kaldırılamadı.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSavePhone} className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="pb-4 border-b border-[var(--lg-border)] flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Phone className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Telefon Numaram
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Hesap kurtarma ve güvenlik doğrulamaları için telefon numaranızı ekleyin. Numaranız profilinizde herkese açık gösterilmez.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
            {profileData?.phoneNumber ? "Kayıtlı" : "Eklenmedi"}
          </span>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="settings-phone-input"
            className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
          >
            Cep Telefonu Numarası
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="settings-phone-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+90 5XX XXX XX XX"
              className="liquid-glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
            />
          </div>
          <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
            KVKK kapsamında şifreli saklanır; yalnızca hesap güvenliği için kullanılır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="lg-btn-primary h-10 px-5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Numarayı Kaydet</span>
          </button>
          {profileData?.phoneNumber && (
            <button
              type="button"
              disabled={saving}
              onClick={handleClearPhone}
              className="lg-btn-outline h-10 px-4 rounded-xl text-xs font-semibold text-rose-500 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Numarayı Kaldır</span>
            </button>
          )}
        </div>
      </form>

      {/* Secondary Email & Account Management */}
      <div className="space-y-2">
        <div className="px-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
          <Mail className="w-3.5 h-3.5" />
          E-Posta &amp; Hesap Yönetimi
        </div>
        <SettingsAccount
          email={email}
          showMsg={showMsg}
          is2FAEnabled={is2FAEnabled}
          onEmailChange={onEmailChange}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 2. ŞİFRE DEĞİŞTİR (Focused Dedicated Screen)
// ============================================================================
export function SettingsPassword({
  showMsg,
  onOpenSecurityTab,
}: {
  showMsg: ShowMsgFn;
  onOpenSecurityTab: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const checks = [
    { label: "En az 8 karakter", ok: newPassword.length >= 8 },
    { label: "En az 1 büyük harf", ok: /[A-Z]/.test(newPassword) },
    { label: "En az 1 küçük harf", ok: /[a-z]/.test(newPassword) },
    { label: "En az 1 rakam", ok: /[0-9]/.test(newPassword) },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showMsg("Yeni şifreler eşleşmiyor.", "error");
      return;
    }
    if (checks.some((c) => !c.ok)) {
      showMsg("Lütfen tüm şifre güvenliği koşullarını karşılayın.", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetchApi("/users/me/password", {
        method: "PUT",
        data: { currentPassword, newPassword },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        showMsg("Şifreniz başarıyla güncellendi.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        showMsg(json?.error?.message || "Şifre güncellenemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Şifre Değiştir
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Hesabınızı güvende tutmak için başka sitelerde kullanmadığınız güçlü bir şifre belirleyin.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              Mevcut Şifre
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Yeni Şifre
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="En az 8 karakter"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Yeni Şifre (Tekrar)
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Şifreyi tekrar girin"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            {checks.map((c) => (
              <div
                key={c.label}
                className={`text-[11.5px] flex items-center gap-1.5 ${
                  c.ok ? "text-emerald-500 font-semibold" : "text-[var(--md-sys-color-on-surface-variant)]"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="lg-btn-primary h-10 px-5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            <span>Şifreyi Güncelle</span>
          </button>

          <button
            type="button"
            onClick={onOpenSecurityTab}
            className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
          >
            2FA ve G-Shield Mobil Onay ayarlarına git →
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================================
// 3. MESAJ GİZLİLİĞİ (Dedicated Screen)
// ============================================================================
export function SettingsMessagePrivacy({
  profileData,
  setProfileData,
  showMsg,
}: {
  profileData: any;
  setProfileData: React.Dispatch<React.SetStateAction<any>>;
  showMsg: ShowMsgFn;
}) {
  const [pref, setPref] = useState<string>(profileData?.messagePreference || "ANYONE");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profileData?.messagePreference) {
      setPref(profileData.messagePreference);
    }
  }, [profileData?.messagePreference]);

  const handleSelect = async (next: "ANYONE" | "FOLLOWERS" | "NONE") => {
    if (saving || pref === next) return;
    const prev = pref;
    setPref(next);
    setSaving(true);
    try {
      const res = await fetchApi("/users/me", {
        method: "PATCH",
        data: { messagePreference: next },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setProfileData((p: any) => ({ ...p, messagePreference: next }));
        showMsg("Mesaj gizliliği tercihiniz kaydedildi.");
      } else {
        setPref(prev);
        showMsg(json?.error?.message || "Güncellenemedi.", "error");
      }
    } catch {
      setPref(prev);
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setSaving(false);
    }
  };

  const options: Array<{
    id: "ANYONE" | "FOLLOWERS" | "NONE";
    title: string;
    desc: string;
    icon: React.ElementType;
  }> = [
    {
      id: "ANYONE",
      title: "Herkes",
      desc: "Genç Sosyal'deki tüm kullanıcılar sana yeni sohbet başlatabilir.",
      icon: Globe,
    },
    {
      id: "FOLLOWERS",
      title: "Yalnızca Takipçilerim",
      desc: "Sadece seni takip eden veya karşılıklı takipleştiğin kişiler mesaj gönderebilir.",
      icon: Users,
    },
    {
      id: "NONE",
      title: "Kimse",
      desc: "Yeni direkt mesaj isteklerini tamamen kapat (mevcut sohbetlerin korunur).",
      icon: UserX,
    },
  ];

  return (
    <div className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
      <div className="pb-4 border-b border-[var(--lg-border)]">
        <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
          <MessageSquareLock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
          Mesaj Gizliliği (DM İzinleri)
        </h3>
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
          Sana kimlerin yeni direkt mesaj (DM) gönderebileceğini belirle. Değişiklikler anında kaydedilir.
        </p>
      </div>

      <div className="space-y-2.5">
        {options.map((opt) => {
          const Icon = opt.icon;
          const active = pref === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={saving}
              onClick={() => handleSelect(opt.id)}
              className={`w-full p-4 rounded-2xl border text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--md-sys-color-primary)]/12 border-[var(--md-sys-color-primary)]/50"
                  : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] hover:border-[var(--lg-border-outer)]"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  active
                    ? "bg-[var(--md-sys-color-primary)] text-white"
                    : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)]"
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                  {opt.title}
                </div>
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  {opt.desc}
                </div>
              </div>
              {active && (
                <CheckCircle2 className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 4. YORUM GÜVENLİĞİ (Dedicated Screen)
// ============================================================================
export function SettingsCommentSafety({
  profileData,
  setProfileData,
  showMsg,
}: {
  profileData: any;
  setProfileData: React.Dispatch<React.SetStateAction<any>>;
  showMsg: ShowMsgFn;
}) {
  const [mentionPref, setMentionPref] = useState<string>(
    profileData?.mentionPreference || "ANYONE"
  );
  const [postVis, setPostVis] = useState<string>(
    profileData?.defaultPostVisibility || "PUBLIC"
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profileData?.mentionPreference) setMentionPref(profileData.mentionPreference);
    if (profileData?.defaultPostVisibility) setPostVis(profileData.defaultPostVisibility);
  }, [profileData?.mentionPreference, profileData?.defaultPostVisibility]);

  const updateField = async (patch: Record<string, any>, successText: string) => {
    setSaving(true);
    try {
      const res = await fetchApi("/users/me", { method: "PATCH", data: patch });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setProfileData((p: any) => ({ ...p, ...patch }));
        showMsg(successText);
      } else {
        showMsg(json?.error?.message || "Ayar güncellenemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <MessageCircleWarning className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Yorum &amp; Bahsetme Güvenliği
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Gönderilerinde ve yorumlarda kimlerin senden @bahsedebileceğini ve varsayılan paylaşım görünürlüğünü kontrol et.
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Kimler Yorumlarda Senden @Bahsedebilir?
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: "ANYONE", label: "Herkes" },
                { id: "FOLLOWERS", label: "Takipçilerim" },
                { id: "NONE", label: "Kimse" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={saving}
                onClick={() => {
                  setMentionPref(opt.id);
                  updateField({ mentionPreference: opt.id }, "Bahsetme güvenliği güncellendi.");
                }}
                className={`h-11 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  mentionPref === opt.id
                    ? "bg-[var(--md-sys-color-primary)]/14 border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]"
                    : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Varsayılan Gönderi &amp; Yorum Alanı Görünürlüğü
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: "PUBLIC", label: "Herkese Açık" },
                { id: "FOLLOWERS", label: "Takipçilerim" },
                { id: "PRIVATE", label: "Sadece Ben" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={saving}
                onClick={() => {
                  setPostVis(opt.id);
                  updateField(
                    { defaultPostVisibility: opt.id },
                    "Varsayılan gönderi görünürlüğü güncellendi."
                  );
                }}
                className={`h-11 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  postVis === opt.id
                    ? "bg-[var(--md-sys-color-primary)]/14 border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]"
                    : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            <strong className="text-[var(--md-sys-color-on-surface)]">
              G-Shield Otomatik Yorum Koruması Aktif:
            </strong>{" "}
            Küfür, hakaret, zorbalık ve spam içeren yorumlar yapay zekâ destekli G-Shield filtresiyle otomatik olarak engellenir veya moderasyon kuyruğuna alınır.
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. HESAP İTİRAZLARI & G-SHIELD DURUMU (Dedicated Screen)
// ============================================================================
export function SettingsAppeals({ showMsg }: { showMsg: ShowMsgFn }) {
  const [loading, setLoading] = useState(true);
  const [gShieldStatus, setGShieldStatus] = useState<any>(null);
  const [latestAppeal, setLatestAppeal] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [shieldRes, appealRes] = await Promise.all([
        fetchApi("/g-shield/status").catch(() => null),
        fetchApi("/appeals/my").catch(() => null),
      ]);
      if (shieldRes?.ok) {
        const j = await shieldRes.json().catch(() => null);
        if (j?.success) setGShieldStatus(j.data);
      }
      if (appealRes?.ok) {
        const j = await appealRes.json().catch(() => null);
        if (j?.success) setLatestAppeal(j.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 15) {
      showMsg("Lütfen itiraz gerekçenizi en az 15 karakter olarak açıklayın.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetchApi("/support", {
        method: "POST",
        data: {
          subject: "Hesap / Moderasyon İtirazı",
          category: "APPEAL",
          description: reason.trim(),
        },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setReason("");
        showMsg("İtiraz talebiniz güvenlik ekibine iletildi.");
        loadData();
      } else {
        showMsg(json?.error?.message || "İtiraz gönderilemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const points = Number(gShieldStatus?.activeStrikePoints ?? 0);
  const maxPoints = Number(gShieldStatus?.maxStrikePoints ?? 10);

  return (
    <div className="space-y-4">
      <div className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="pb-4 border-b border-[var(--lg-border)] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Hesap Durumu &amp; G-Shield İtirazları
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Hesabınızın güncel G-Shield güvenlik durumu ve yaptırım itiraz kayıtlarınız.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              points === 0
                ? "bg-emerald-500/15 text-emerald-500"
                : "bg-amber-500/15 text-amber-500"
            }`}
          >
            {points === 0 ? "Temiz Hesap" : `${points} / ${maxPoints} Puan`}
          </span>
        </div>

        {loading ? (
          <div className="py-6 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--md-sys-color-primary)]" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                  G-Shield Güvenlik Puanı (Son 30 Gün)
                </span>
                <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)]">
                  {points} / {maxPoints}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/15 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    points === 0 ? "bg-emerald-500" : points >= 5 ? "bg-rose-500" : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.min(100, (points / maxPoints) * 100)}%` }}
                />
              </div>
            </div>

            {latestAppeal && (
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-4 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-[var(--md-sys-color-on-surface)]">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    Son İtiraz Kaydı
                  </span>
                  <span className="text-[var(--md-sys-color-primary)]">
                    {latestAppeal.status || "İNCELEMEDE"}
                  </span>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  {latestAppeal.reason}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmitAppeal} className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
          Yeni İtiraz Talebi Gönder
        </h4>
        <textarea
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Hatalı olduğunu düşündüğünüz kısıtlama, uyarı veya karar hakkında detaylı açıklama yazın..."
          className="liquid-glass-input w-full p-3.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
        />
        <button
          type="submit"
          disabled={submitting}
          className="lg-btn-primary h-10 px-5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>İtirazı Gönder</span>
        </button>
      </form>
    </div>
  );
}

// ============================================================================
// 6. GERİ BİLDİRİMLER (Dedicated Screen)
// ============================================================================
export function SettingsFeedback({ showMsg }: { showMsg: ShowMsgFn }) {
  const [category, setCategory] = useState("Öneri");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pastItems, setPastItems] = useState<any[]>([]);

  const loadPast = useCallback(async () => {
    try {
      const res = await fetchApi("/support");
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data)) {
        setPastItems(json.data.slice(0, 6));
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadPast();
  }, [loadPast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || message.trim().length < 10) {
      showMsg("Lütfen başlık ve en az 10 karakterlik bir açıklama yazın.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetchApi("/support", {
        method: "POST",
        data: {
          subject: `[${category}] ${subject.trim()}`,
          category: "FEEDBACK",
          description: message.trim(),
        },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSubject("");
        setMessage("");
        showMsg("Geri bildiriminiz için teşekkürler! Ekibimize iletildi.");
        loadPast();
      } else {
        showMsg(json?.error?.message || "Geri bildirim gönderilemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Geri Bildirim Gönder
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Genç Sosyal&apos;i daha hızlı ve kullanışlı hale getirmek için öneri veya hata bildirimini paylaş.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["Öneri", "Hata Bildirimi", "Hız & Performans", "Tasarım / UI"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                category === cat
                  ? "bg-[var(--md-sys-color-primary)]/15 border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]"
                  : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Kısa başlık (örn. Ayarlar ekranı önerisi)"
            className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
          />
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Detayları buraya yazın..."
            className="liquid-glass-input w-full p-3.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="lg-btn-primary h-10 px-5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>Geri Bildirimi Gönder</span>
        </button>
      </form>

      {pastItems.length > 0 && (
        <div className="m3-card rounded-[24px] p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
            Gönderilen Kayıtlar ({pastItems.length})
          </h4>
          <div className="divide-y divide-[var(--lg-border)]">
            {pastItems.map((it) => (
              <div key={it.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                    {it.subject}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    {it.description}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] shrink-0">
                  {it.status || "OPEN"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
