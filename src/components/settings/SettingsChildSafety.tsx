import React, { useState, useEffect } from "react";
import {
  Shield,
  Lock,
  EyeOff,
  CheckCircle2,
  Users,
  Moon,
  Key,
  Send,
  FileText,
  Loader2,
} from "lucide-react";
import { fetchApi } from "../../lib/api";

interface SettingsChildSafetyProps {
  showMsg: (text: string, type?: "success" | "error") => void;
}

export function SettingsChildSafety({ showMsg }: SettingsChildSafetyProps) {
  const [loading, setLoading] = useState(true);
  const [safetyData, setSafetyData] = useState<any>(null);

  // Parental Control Form
  const [parentEmail, setParentEmail] = useState("");
  const [dailyScreenTime, setDailyScreenTime] = useState(120);
  const [pairingCodeInput, setPairingCodeInput] = useState("");
  const [parentalLoading, setParentalLoading] = useState(false);

  // Appeal Form
  const [appealReason, setAppealReason] = useState("");
  const [appealBirthDate, setAppealBirthDate] = useState("");
  const [appealLoading, setAppealLoading] = useState(false);
  const [appealSubmitted, setAppealSubmitted] = useState(false);

  useEffect(() => {
    loadSafetyStatus();
  }, []);

  const loadSafetyStatus = async () => {
    try {
      setLoading(true);
      const res = await fetchApi("/child-safety/status");
      const json = await res.json();
      if (json.success) {
        setSafetyData(json.data);
        if (json.data?.parentalControl?.dailyScreenTimeMinutes) {
          setDailyScreenTime(json.data.parentalControl.dailyScreenTimeMinutes);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestParental = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentEmail || !parentEmail.includes("@")) {
      showMsg("Lütfen geçerli bir veli e-posta adresi girin.", "error");
      return;
    }
    setParentalLoading(true);
    try {
      const res = await fetchApi("/child-safety/parental-control/request", {
        method: "POST",
        data: {
          parentEmail: parentEmail.trim(),
          dailyScreenTimeMinutes: dailyScreenTime,
        },
      });
      const json = await res.json();
      if (json.success) {
        showMsg(json.data.message || "Veli eşleştirme talebi oluşturuldu.");
        await loadSafetyStatus();
      } else {
        showMsg(json.error?.message || "Talep oluşturulamadı.", "error");
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setParentalLoading(false);
    }
  };

  const handleVerifyParental = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairingCodeInput.trim()) {
      showMsg("Lütfen eşleştirme kodunu girin.", "error");
      return;
    }
    if (!parentEmail.trim() || !parentEmail.includes("@")) {
      showMsg("Lütfen doğrulayan veli e-posta adresini girin.", "error");
      return;
    }
    setParentalLoading(true);
    try {
      const res = await fetchApi("/child-safety/parental-control/verify", {
        method: "POST",
        data: {
          pairingCode: pairingCodeInput.trim().toUpperCase(),
          parentConfirmationEmail: parentEmail.trim().toLowerCase(),
          dailyScreenTimeMinutes: dailyScreenTime,
        },
      });
      const json = await res.json();
      if (json.success) {
        showMsg("Ebeveyn kontrolü başarıyla etkinleştirildi!");
        setPairingCodeInput("");
        await loadSafetyStatus();
      } else {
        showMsg(
          json.error?.message || "Eşleştirme kodu doğrulanamadı.",
          "error"
        );
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setParentalLoading(false);
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appealReason.trim().length < 15) {
      showMsg("İtiraz gerekçeniz en az 15 karakter olmalıdır.", "error");
      return;
    }
    setAppealLoading(true);
    try {
      const res = await fetchApi("/child-safety/appeal", {
        method: "POST",
        data: {
          reason: appealReason.trim(),
          declaredBirthDate: appealBirthDate || undefined,
        },
      });
      const json = await res.json();
      if (json.success) {
        showMsg("İtirazınız insan moderatör incelemesine iletildi.");
        setAppealSubmitted(true);
        setAppealReason("");
      } else {
        showMsg(json.error?.message || "İtiraz kaydedilemedi.", "error");
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setAppealLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="m3-card rounded-[24px] p-6 space-y-4 animate-pulse">
        <div className="h-5 w-52 rounded bg-[var(--md-sys-color-surface-container-high)]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
            />
          ))}
        </div>
      </div>
    );
  }

  const isMinor = safetyData?.isMinor;
  const status = safetyData?.ageVerificationStatus || "UNVERIFIED";

  return (
    <div className="space-y-5">
      {/* 1. AGE VERIFICATION & PROTECTION STANDARDS */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--lg-border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Yaş Doğrulama ve Çocuk Koruma Standartları
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              10 Ekim 2026 Resmî Yönetmeliği kapsamında ayrıştırılmış hizmet ve
              dijital güvenlik kalkanı.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
              status === "VERIFIED_CHILD"
                ? "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/30"
                : status === "VERIFIED_ADULT"
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {status === "VERIFIED_CHILD"
              ? "15-18 Genç Hesabı"
              : status === "VERIFIED_ADULT"
              ? "18+ Yetişkin Hesabı"
              : "Doğrulanmamış"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Varsayılan Gizli Profil</span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {isMinor
                ? "Genç kullanıcıların profilleri mevzuat gereği varsayılan olarak gizlidir ve harici arama motorlarına kapalıdır."
                : "Yetişkin hesaplar için isteğe bağlı gizlilik tercihleri uygulanır."}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <EyeOff className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Doğrudan Mesajlaşma Koruması</span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              15-18 yaş grubundaki kullanıcılar yabancı yetişkinlerden mesaj
              alamaz; yalnızca karşılıklı bağlantılarla iletişim kurabilir.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <Moon className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Dijital Esenlik (22:00 – 06:00)</span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Gece saatlerinde uyku düzeni ve odaklanma sağlığı için otomatik
              ekran molası hatırlatmaları aktiftir.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <Key className="w-4 h-4 text-emerald-500" />
              <span>Kriptografik Yaş Belirteci</span>
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono truncate">
              {safetyData?.hasVerificationToken
                ? "GENC-AGE-V1.VERIFIED"
                : "Belirteç Oluşturulmadı"}
            </p>
          </div>
        </div>
      </section>

      {/* 2. PARENTAL PAIRING & SCREEN TIME */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="pb-3 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Ebeveyn / Veli Eşleştirmesi
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Yönetmeliğin 8. Maddesi uyarınca velinizle eşleşerek günlük ekran
            süresi ve güvenlik sınırlarını yönetebilirsiniz.
          </p>
        </div>

        {safetyData?.parentalControl?.status === "ACTIVE" ? (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>Ebeveyn Eşleşmesi Aktif</span>
            </div>
            <div className="text-xs text-[var(--md-sys-color-on-surface)] space-y-1">
              <p>
                Bağlı Veli E-postası:{" "}
                <strong>{safetyData.parentalControl.parentEmailMasked}</strong>
              </p>
              <p>
                Günlük Ekran Limiti:{" "}
                <strong>
                  {safetyData.parentalControl.dailyScreenTimeMinutes} Dakika
                </strong>
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {safetyData?.parentalControl?.status === "PENDING" && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                <strong className="block mb-0.5">
                  Eşleşme Onayı Bekleniyor
                </strong>
                Velinizle paylaşabileceğiniz eşleşme kodu oluşturuldu. Veliniz
                aşağıdaki alana kodu girerek eşleşmeyi tamamlayabilir.
              </div>
            )}

            <form onSubmit={handleRequestParental} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    Veli E-posta Adresi
                  </label>
                  <input
                    type="email"
                    required
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    placeholder="veli@ornek.com"
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    Günlük Ekran Süresi Limiti
                  </label>
                  <select
                    value={dailyScreenTime}
                    onChange={(e) => setDailyScreenTime(Number(e.target.value))}
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                  >
                    <option value={60}>60 Dakika (1 Saat)</option>
                    <option value={90}>90 Dakika (1.5 Saat)</option>
                    <option value={120}>120 Dakika (2 Saat - Önerilen)</option>
                    <option value={180}>180 Dakika (3 Saat)</option>
                    <option value={240}>240 Dakika (4 Saat)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={parentalLoading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
              >
                {parentalLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Eşleştirme Kodu Gönder
              </button>
            </form>

            <div className="pt-4 border-t border-[var(--lg-border)]">
              <form
                onSubmit={handleVerifyParental}
                className="flex flex-col sm:flex-row sm:items-end gap-3"
              >
                <div className="flex-1 space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    Eşleştirme Kodunu Onayla (Veli Doğrulaması)
                  </label>
                  <input
                    type="text"
                    value={pairingCodeInput}
                    onChange={(e) => setPairingCodeInput(e.target.value)}
                    placeholder="Örn: GS-74921"
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm uppercase font-mono tracking-wider text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={parentalLoading || !pairingCodeInput}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold transition-all disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Kodu Onayla
                </button>
              </form>
            </div>
          </div>
        )}
      </section>

      {/* 3. HUMAN MODERATOR APPEAL */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Yaş Tespiti ve Kısıtlama İtirazı
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Yönetmeliğin 9. Maddesi uyarınca yaş tespiti itirazları otomatik
              algoritmalar yerine yetkili insan moderatörler tarafından incelenir.
            </p>
          </div>
          {safetyData?.latestAppeal && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
                safetyData.latestAppeal.status === "APPROVED"
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : safetyData.latestAppeal.status === "REJECTED"
                  ? "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
              }`}
            >
              {safetyData.latestAppeal.status === "APPROVED"
                ? "İtiraz Onaylandı"
                : safetyData.latestAppeal.status === "REJECTED"
                ? "İtiraz Reddedildi"
                : "İnceleme Bekliyor"}
            </span>
          )}
        </div>

        {safetyData?.latestAppeal && (
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm space-y-2 ${
              safetyData.latestAppeal.status === "APPROVED"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                : safetyData.latestAppeal.status === "REJECTED"
                ? "bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200"
                : "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-bold">
              <span>
                Son İtiraz Talebi (#{safetyData.latestAppeal.id}) —{" "}
                {safetyData.latestAppeal.status === "APPROVED"
                  ? "Onaylandı ve Yaş Kısıtlaması Kaldırıldı"
                  : safetyData.latestAppeal.status === "REJECTED"
                  ? "Reddedildi"
                  : "Moderatör İncelemesinde"}
              </span>
              <span className="text-[11px] opacity-75">
                {new Date(safetyData.latestAppeal.createdAt).toLocaleDateString("tr-TR")}
              </span>
            </div>
            <p className="opacity-90 whitespace-pre-wrap text-xs">
              {safetyData.latestAppeal.reason}
            </p>
            {safetyData.latestAppeal.adminResponse && (
              <div className="pt-2 mt-2 border-t border-current/15 text-xs">
                <strong className="block mb-0.5">Yönetici Yanıtı:</strong>
                {safetyData.latestAppeal.adminResponse}
              </div>
            )}
          </div>
        )}

        {appealSubmitted ? (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                İtirazınız kaydedildi. Uzman incelemesi tamamlandığında bildirim
                merkezi üzerinden bilgilendirileceksiniz.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAppealSubmitted(false);
                loadSafetyStatus();
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-xs font-bold shrink-0 cursor-pointer"
            >
              Durumu Yenile
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitAppeal} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Doğru Doğum Tarihiniz (İsteğe Bağlı)
              </label>
              <input
                type="date"
                value={appealBirthDate}
                onChange={(e) => setAppealBirthDate(e.target.value)}
                className="liquid-glass-input w-full sm:w-64 px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                İtiraz Gerekçesi (En az 15 karakter)
              </label>
              <textarea
                required
                rows={3}
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Yaş bilginizin yanlış tespit edildiğini veya kısıtlamaların hatalı uygulandığını düşünüyorsanız detaylarıyla açıklayın..."
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={appealLoading || appealReason.trim().length < 15}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-45 cursor-pointer"
              >
                {appealLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                {safetyData?.latestAppeal?.status === "PENDING"
                  ? "Mevcut İtirazı Güncelle ve Gönder"
                  : "İtirazı İnsan İncelemesine Gönder"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
