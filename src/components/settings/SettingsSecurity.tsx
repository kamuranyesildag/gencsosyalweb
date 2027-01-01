import React, { useState, useEffect, useRef, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Shield,
  Smartphone,
  LogOut,
  Monitor,
  Save,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { formatDistanceToNow } from "date-fns";
import { tr } from "date-fns/locale/tr";
import { confirmDialog } from "../ui/ConfirmDialog";
import { StateAnimation } from "../ui/StateAnimation";

interface SettingsSecurityProps {
  showMsg: (text: string, type?: "success" | "error") => void;
  is2FAEnabled?: boolean;
  on2FAChange?: (enabled: boolean) => void;
}

export function SettingsSecurity({
  showMsg,
  is2FAEnabled: propIs2FAEnabled,
  on2FAChange,
}: SettingsSecurityProps) {
  const { user, setUser } = useAuthStore();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [sessionsInitialLoading, setSessionsInitialLoading] = useState(true);
  const [sessionsRefreshing, setSessionsRefreshing] = useState(false);

  // Password states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Session state
  const [revokingId, setRevokingId] = useState<number | null>(null);

  // 2FA States — initialized immediately from parent prop or useAuthStore so active users never see "Kapalı"
  const [is2FAEnabled, setIs2FAEnabled] = useState<boolean>(() =>
    Boolean(propIs2FAEnabled ?? user?.twoFactorEnabled)
  );
  const [recoveryCodesRemaining, setRecoveryCodesRemaining] = useState<
    number | null
  >(null);
  const [setupMode, setSetupMode] = useState(false);
  const [setupSecret, setSetupSecret] = useState("");
  const [setupQrUrl, setSetupQrUrl] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Regenerate recovery codes states
  const [regenMode, setRegenMode] = useState(false);
  const [regenPassword, setRegenPassword] = useState("");

  // 2FA Disable states
  const [disableMode, setDisableMode] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");

  // G-Shield Mobile Approval (Evet / Hayır) state
  const [mobileApprovalEnabled, setMobileApprovalEnabled] = useState(false);
  const [mobileApprovalDevices, setMobileApprovalDevices] = useState<number | null>(null);
  const [mobileApprovalBusy, setMobileApprovalBusy] = useState(false);

  const loadMobileApprovalSettings = useCallback(async () => {
    try {
      const res = await fetchApi("/auth/mobile-approval/settings");
      const json = await res.json().catch(() => null);
      if (json?.success && json.data) {
        setMobileApprovalEnabled(Boolean(json.data.enabled));
        setMobileApprovalDevices(Number(json.data.activeMobileDevicesCount ?? 0));
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadMobileApprovalSettings();
  }, [loadMobileApprovalSettings]);

  const handleToggleMobileApproval = async () => {
    if (mobileApprovalBusy) return;
    const next = !mobileApprovalEnabled;
    setMobileApprovalBusy(true);
    setMobileApprovalEnabled(next);
    try {
      const res = await fetchApi("/auth/mobile-approval/settings", {
        method: "PATCH",
        data: { enabled: next },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setMobileApprovalEnabled(Boolean(json.data?.enabled));
        setMobileApprovalDevices(Number(json.data?.activeMobileDevicesCount ?? 0));
        if (json.data?.warning) {
          showMsg(json.data.warning, "success");
        } else {
          showMsg(
            next
              ? "Web girişlerinde G-Shield Mobil Onay (Evet/Hayır) etkinleştirildi."
              : "Web girişlerinde G-Shield Mobil Onay kapatıldı."
          );
        }
      } else {
        setMobileApprovalEnabled(!next);
        showMsg(json?.error?.message || "Ayar güncellenemedi.", "error");
      }
    } catch {
      setMobileApprovalEnabled(!next);
      showMsg("Bağlantı hatası oluştu.", "error");
    } finally {
      setMobileApprovalBusy(false);
    }
  };

  const on2FAChangeRef = useRef(on2FAChange);
  on2FAChangeRef.current = on2FAChange;
  const loadedUserIdRef = useRef<number | null>(null);
  const hasLoadedSessionsOnceRef = useRef(false);

  useEffect(() => {
    if (propIs2FAEnabled !== undefined) {
      setIs2FAEnabled(Boolean(propIs2FAEnabled));
    } else if (user?.twoFactorEnabled !== undefined) {
      setIs2FAEnabled(Boolean(user.twoFactorEnabled));
    }
  }, [propIs2FAEnabled, user?.twoFactorEnabled]);

  const sync2FAState = useCallback(
    (enabled: boolean) => {
      setIs2FAEnabled(enabled);
      on2FAChangeRef.current?.(enabled);
      const currentUser = useAuthStore.getState().user;
      if (currentUser && currentUser.twoFactorEnabled !== enabled) {
        setUser({ ...currentUser, twoFactorEnabled: enabled });
      }
    },
    [setUser]
  );

  const loadSessions = useCallback(async (isManualRefresh = false) => {
    if (!hasLoadedSessionsOnceRef.current && !isManualRefresh) {
      setSessionsInitialLoading(true);
    } else {
      setSessionsRefreshing(true);
    }
    try {
      const res = await fetchApi("/auth/sessions");
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data)) {
        setSessions(json.data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      hasLoadedSessionsOnceRef.current = true;
      setSessionsInitialLoading(false);
      setSessionsRefreshing(false);
    }
  }, []);

  const check2FAStatus = useCallback(async () => {
    try {
      const [statusRes, meRes] = await Promise.all([
        fetchApi("/auth/2fa/status").catch(() => null),
        fetchApi("/auth/me").catch(() => null),
      ]);

      let resolvedEnabled: boolean | undefined;

      if (statusRes && statusRes.ok) {
        const statusJson = await statusRes.json().catch(() => null);
        if (statusJson?.success && statusJson.data) {
          resolvedEnabled = Boolean(statusJson.data.twoFactorEnabled);
          if (typeof statusJson.data.recoveryCodesRemaining === "number") {
            setRecoveryCodesRemaining(statusJson.data.recoveryCodesRemaining);
          }
        }
      }

      if (meRes && meRes.ok) {
        const meJson = await meRes.json().catch(() => null);
        if (meJson?.success && meJson.data?.twoFactorEnabled !== undefined) {
          resolvedEnabled = Boolean(
            resolvedEnabled || meJson.data.twoFactorEnabled
          );
        }
      }

      if (resolvedEnabled !== undefined) {
        sync2FAState(resolvedEnabled);
      }
    } catch (e) {
      console.error(e);
    }
  }, [sync2FAState]);

  useEffect(() => {
    const currentId = user?.id ?? null;
    if (loadedUserIdRef.current === currentId && hasLoadedSessionsOnceRef.current) {
      return;
    }
    loadedUserIdRef.current = currentId;
    loadSessions(false);
    check2FAStatus();
  }, [user?.id, loadSessions, check2FAStatus]);

  const handleStart2FASetup = async () => {
    setLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/setup", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setSetupSecret(json.data.secret);
        setSetupQrUrl(json.data.otpauthUrl);
        setSetupMode(true);
      } else {
        if (
          json.error?.message?.toLowerCase().includes("zaten aktif")
        ) {
          sync2FAState(true);
          setSetupMode(false);
          await check2FAStatus();
          showMsg("İki faktörlü doğrulama hesabınızda zaten aktif.");
          return;
        }
        showMsg(json.error?.message || "2FA kurulumu başlatılamadı.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupCode.length !== 6) {
      return showMsg("Lütfen 6 haneli doğrulama kodunu girin.", "error");
    }
    setLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: setupCode }),
      });
      const json = await res.json();
      if (json.success) {
        sync2FAState(true);
        setSetupMode(false);
        setSetupCode("");
        const codes = json.data.recoveryCodes || [];
        setRecoveryCodes(codes);
        setRecoveryCodesRemaining(codes.length || 10);
        showMsg("İki faktörlü doğrulama başarıyla etkinleştirildi.");
      } else {
        showMsg(json.error?.message || "Kod doğrulanamadı.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateRecoveryCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regenPassword) {
      return showMsg("Lütfen mevcut şifrenizi girin.", "error");
    }
    setLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/recovery-codes/regenerate", {
        method: "POST",
        data: { password: regenPassword },
      });
      const json = await res.json();
      if (json.success) {
        const codes = json.data?.recoveryCodes || [];
        setRecoveryCodes(codes);
        setRecoveryCodesRemaining(codes.length || 10);
        setRegenMode(false);
        setRegenPassword("");
        showMsg("Yeni yedek kurtarma kodlarınız oluşturuldu.");
      } else {
        showMsg(
          json.error?.message || "Kurtarma kodları yenilenemedi.",
          "error"
        );
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  const copyRecoveryCodes = () => {
    navigator.clipboard.writeText(recoveryCodes.join("\n"));
    setCopiedCodes(true);
    showMsg("Kurtarma kodları panoya kopyalandı.");
    setTimeout(() => setCopiedCodes(false), 3000);
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword || disableCode.trim().length < 6) {
      return showMsg(
        "Lütfen mevcut şifrenizi ve 6 haneli doğrulama kodunu (veya kurtarma kodunu) girin.",
        "error"
      );
    }
    setLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: disablePassword,
          code: disableCode.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        sync2FAState(false);
        setRecoveryCodesRemaining(0);
        setRecoveryCodes([]);
        setDisableMode(false);
        setDisablePassword("");
        setDisableCode("");
        showMsg("İki faktörlü doğrulama devre dışı bırakıldı.");
      } else {
        showMsg(json.error?.message || "İşlem başarısız.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      return showMsg("Lütfen mevcut ve yeni şifrenizi girin.", "error");
    }
    if (newPassword !== confirmPassword) {
      return showMsg("Yeni şifreler birbiriyle eşleşmiyor.", "error");
    }
    if (newPassword.length < 8) {
      return showMsg("Yeni şifre en az 8 karakter olmalıdır.", "error");
    }
    if (
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      return showMsg(
        "Yeni şifre en az bir büyük harf, bir küçük harf ve bir rakam içermelidir.",
        "error"
      );
    }

    setLoading(true);
    try {
      const res = await fetchApi("/users/me/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (json.success) {
        showMsg("Şifreniz başarıyla güncellendi.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        showMsg(json.error?.message || "Şifre güncellenemedi.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSession = async (id: number) => {
    const confirmed = await confirmDialog(
      "Oturumu Sonlandır",
      "Bu cihazdaki oturumu kapatmak istediğinize emin misiniz?"
    );
    if (!confirmed) return;
    setRevokingId(id);
    try {
      await fetchApi(`/auth/sessions/${id}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      showMsg("Oturum başarıyla sonlandırıldı.");
    } catch (e: any) {
      showMsg(e.message || "Oturum kapatılamadı.", "error");
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeOthers = async () => {
    const confirmed = await confirmDialog(
      "Diğer Tüm Oturumları Kapat",
      "Bu cihaz haricindeki diğer tüm aktif oturumları sonlandırmak istediğinize emin misiniz?"
    );
    if (!confirmed) return;
    try {
      await fetchApi(`/auth/sessions/others`, { method: "DELETE" });
      await loadSessions(true);
      showMsg("Diğer tüm oturumlar başarıyla sonlandırıldı.");
    } catch (e: any) {
      showMsg(e.message || "Oturumlar kapatılamadı.", "error");
    }
  };

  return (
    <div className="space-y-5">
      {/* 0. G-SHIELD MOBILE LOGIN APPROVAL (EVET / HAYIR) */}
      <div className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#3478F6]" />
              <span>Web Girişlerinde Mobil Onay (Evet / Hayır)</span>
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Web tarayıcısından şifrenizle giriş yapıldığında telefonunuzdaki Genç Sosyal uygulamasına anlık onay bildirimi gönderilir. Siz &ldquo;Evet, Benim&rdquo; demeden oturum açılmaz.
            </p>
            {mobileApprovalDevices !== null && (
              <p className="text-[11.5px] font-medium text-[var(--md-sys-color-on-surface-variant)] pt-0.5">
                Kayıtlı mobil bildirim cihazı:{" "}
                <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                  {mobileApprovalDevices}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={mobileApprovalEnabled}
            disabled={mobileApprovalBusy}
            onClick={handleToggleMobileApproval}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              mobileApprovalEnabled
                ? "bg-[#3478F6] border-[#3478F6]"
                : "bg-[var(--md-sys-color-surface-container-high)] border-[var(--lg-border)]"
            } ${mobileApprovalBusy ? "opacity-60" : ""}`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                mobileApprovalEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* 1. PASSWORD CHANGE */}
      <form
        onSubmit={handleChangePassword}
        className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5"
      >
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Şifre Güncelleme
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            En az 8 karakter uzunluğunda; büyük harf, küçük harf ve rakam içeren
            güçlü bir şifre belirleyin.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="sec-current-password"
              className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
            >
              Mevcut Şifre
            </label>
            <input
              id="sec-current-password"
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
              <label
                htmlFor="sec-new-password"
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                Yeni Şifre
              </label>
              <input
                id="sec-new-password"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="En az 8 karakter (A-z, 0-9)"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sec-confirm-password"
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                Yeni Şifre (Tekrar)
              </label>
              <input
                id="sec-confirm-password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Yeni şifreyi doğrulayın"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-[var(--lg-border)]">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Şifreyi Güncelle
          </button>
        </div>
      </form>

      {/* 2. TWO-FACTOR AUTHENTICATION (2FA) */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                is2FAEnabled
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : "bg-blue-500/10 border-blue-500/20 text-[var(--md-sys-color-primary)]"
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  İki Faktörlü Doğrulama (2FA)
                </h3>
                {is2FAEnabled ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    <Check className="w-3 h-3 stroke-[3]" /> Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--lg-border)]">
                    Kapalı
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                {is2FAEnabled
                  ? "İki faktörlü doğrulama hesabınızda aktif. Giriş yaparken şifrenize ek olarak 6 haneli doğrulama kodu korunması uygulanıyor."
                  : "Giriş yaparken şifrenize ek olarak Authenticator uygulamasından 6 haneli tek kullanımlık doğrulama kodu istenir."}
              </p>
              {is2FAEnabled && recoveryCodesRemaining !== null && (
                <p className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                  Kullanılabilir yedek kurtarma kodu: {recoveryCodesRemaining} / 10
                </p>
              )}
            </div>
          </div>

          {!is2FAEnabled && !setupMode && (
            <button
              type="button"
              disabled={loading}
              onClick={handleStart2FASetup}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 shadow-sm shrink-0 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              2FA&apos;yı Etkinleştir
            </button>
          )}
        </div>

        {/* 2FA Setup Wizard */}
        {setupMode && !is2FAEnabled && (
          <form
            onSubmit={handleEnable2FA}
            className="p-4 sm:p-5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              {setupQrUrl && (
                <div className="md:col-span-4 flex justify-center">
                  <div className="p-3 bg-white rounded-2xl border border-[var(--lg-border)] shadow-xs">
                    <QRCodeSVG value={setupQrUrl} size={140} level="M" />
                  </div>
                </div>
              )}

              <div className="md:col-span-8 space-y-3">
                <div className="flex items-start gap-3">
                  <StateAnimation variant="otp-sent" size="sm" />
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                      Adım 1 — QR Kodu Taratın
                    </span>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      Google Authenticator, Microsoft Authenticator veya Authy
                      uygulamasından QR kodu taratın ya da aşağıdaki kurulum
                      anahtarını manuel girin:
                    </p>
                  </div>
                </div>

                <code className="block px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs sm:text-sm font-mono font-bold text-[var(--md-sys-color-on-surface)] break-all select-all">
                  {setupSecret}
                </code>

                <div className="pt-2 space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                    Adım 2 — 6 Haneli Kodu Doğrulayın
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={setupCode}
                      onChange={(e) =>
                        setSetupCode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="000000"
                      className="liquid-glass-input w-36 px-3.5 py-2.5 rounded-xl text-center text-base tracking-[0.25em] font-mono font-bold text-[var(--md-sys-color-on-surface)]"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      Doğrula ve Etkinleştir
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupMode(false)}
                      className="px-3 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                    >
                      İptal
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Recovery Codes Display */}
        {recoveryCodes.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-4">
            <div className="flex items-start gap-3">
              <StateAnimation variant="success" size="sm" />
              <div>
                <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Yedek Kurtarma Kodlarınızı Saklayın
                </h4>
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5 leading-relaxed">
                  Telefonunuza erişemediğiniz durumlarda bu tek kullanımlık
                  kodlarla hesabınıza giriş yapabilirsiniz. Bu kodlar yalnızca
                  bir kez gösterilir.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {recoveryCodes.map((code, idx) => (
                <div
                  key={idx}
                  className="px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-amber-500/30 text-center font-mono text-xs sm:text-sm font-bold tracking-widest text-[var(--md-sys-color-on-surface)]"
                >
                  {code}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRecoveryCodes([])}
                className="px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                Kaydettim, Kapat
              </button>
              <button
                type="button"
                onClick={copyRecoveryCodes}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedCodes ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedCodes ? "Kopyalandı" : "Tümünü Kopyala"}
              </button>
            </div>
          </div>
        )}

        {/* Active 2FA Actions: Regenerate Recovery Codes & Disable 2FA */}
        {is2FAEnabled &&
          !disableMode &&
          !regenMode &&
          recoveryCodes.length === 0 && (
            <div className="pt-3 border-t border-[var(--lg-border)] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setRegenMode(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Yedek Kurtarma Kodlarını Yenile
              </button>
              <button
                type="button"
                onClick={() => setDisableMode(true)}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                İki Faktörlü Doğrulamayı Devre Dışı Bırak
              </button>
            </div>
          )}

        {/* Regenerate Recovery Codes Form */}
        {is2FAEnabled && regenMode && (
          <form
            onSubmit={handleRegenerateRecoveryCodes}
            className="p-4 sm:p-5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-3.5"
          >
            <div>
              <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Yeni Yedek Kurtarma Kodları Oluştur
              </h4>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Yeni 10 adet kurtarma kodu üretildiğinde önceki yedek kodlarınız
                geçersiz kılınır.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <input
                type="password"
                required
                value={regenPassword}
                onChange={(e) => setRegenPassword(e.target.value)}
                placeholder="Onay için mevcut şifreniz"
                className="liquid-glass-input flex-1 px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setRegenMode(false);
                    setRegenPassword("");
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Kodları Yenile
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Disable 2FA Form */}
        {is2FAEnabled && disableMode && (
          <form
            onSubmit={handleDisable2FA}
            className="p-4 sm:p-5 rounded-2xl bg-rose-500/[0.06] border border-rose-500/30 space-y-4"
          >
            <div>
              <h4 className="text-sm font-bold text-rose-800 dark:text-rose-300">
                2FA Korumasını Devre Dışı Bırak
              </h4>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Güvenlik doğrulaması için mevcut şifrenizi ve Authenticator
                uygulamanızdaki 6 haneli kodu (veya 8 haneli kurtarma kodunu)
                girin.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Mevcut Şifreniz
                </label>
                <input
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  placeholder="••••••••"
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  6 Haneli Kod veya Kurtarma Kodu
                </label>
                <input
                  type="text"
                  required
                  maxLength={12}
                  value={disableCode}
                  onChange={(e) =>
                    setDisableCode(e.target.value.toUpperCase())
                  }
                  placeholder="000000 / 8A4B91FA"
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-center font-mono text-base tracking-widest font-bold text-[var(--md-sys-color-on-surface)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDisableMode(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                2FA&apos;yı Kapat
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 3. ACTIVE SESSIONS & DEVICES */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--lg-border)]">
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Aktif Cihazlar ve Oturumlar
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Hesabınıza şu anda giriş yapılmış olan tüm tarayıcı ve cihazlar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={sessionsRefreshing || sessionsInitialLoading}
              onClick={() => loadSessions(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  sessionsRefreshing ? "animate-spin text-[var(--md-sys-color-primary)]" : ""
                }`}
              />
              <span>Yenile</span>
            </button>

            {sessions.length > 1 && (
              <button
                type="button"
                onClick={handleRevokeOthers}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-xs font-bold transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Diğer Tümünü Kapat
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-[var(--lg-border)]">
          {sessionsInitialLoading && sessions.length === 0 ? (
            <div className="space-y-3 py-2 animate-pulse">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3.5 py-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container-high)] shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-3.5 w-36 rounded bg-[var(--md-sys-color-surface-container-high)]" />
                    <div className="h-3 w-24 rounded bg-[var(--md-sys-color-surface-container)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-6 text-center text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Aktif oturum kaydı bulunamadı.
            </div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0">
                    {s.os === "Android" || s.os === "iOS" ? (
                      <Smartphone className="w-4 h-4" />
                    ) : (
                      <Monitor className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 flex-wrap">
                      <span>
                        {s.browser || "Tarayıcı"} • {s.os || "Cihaz"}
                      </span>
                      {s.isCurrent && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                          Bu Cihaz
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate tabular-nums">
                      {s.ipAddress ? `IP: ${s.ipAddress} • ` : ""}
                      Son etkinlik:{" "}
                      {s.lastActiveAt
                        ? formatDistanceToNow(new Date(s.lastActiveAt), {
                            addSuffix: true,
                            locale: tr,
                          })
                        : "Şimdi"}
                    </div>
                  </div>
                </div>

                {!s.isCurrent && (
                  <button
                    type="button"
                    disabled={revokingId === s.id}
                    onClick={() => handleRevokeSession(s.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-rose-500/10 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--lg-border)] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                  >
                    {revokingId === s.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogOut className="w-3.5 h-3.5" />
                    )}
                    Sonlandır
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
