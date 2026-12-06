import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  X,
  Check,
  UserPlus,
  Loader2,
  Trash2,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  Layers,
} from "lucide-react";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import { useAuthStore } from "../../context/useAuth";
import { useFollowStore } from "../../context/useFollowStore";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useGencOneSheet } from "../../context/useGencOneSheet";
import { fetchApi } from "../../lib/api";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";
import { toast } from "../ui/Toast";
import { triggerHaptic } from "../../utils/haptics";

export function AccountSwitcherSheet() {
  const {
    isOpen,
    startInAddMode,
    accounts,
    loading,
    switchingId,
    closeSwitcher,
    switchAccount,
    unlinkAccount,
  } = useAccountSwitcherModal();
  const currentUser = useAuthStore((s) => s.user);
  const openGencOneSheet = useGencOneSheet((s) => s.openSheet);

  const [addMode, setAddMode] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [removingId, setRemovingId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAddMode(startInAddMode);
      setFormError(null);
      setTwoFactorToken(null);
      setTwoFactorCode("");
    }
  }, [isOpen, startInAddMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSwitcher();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeSwitcher]);

  const resetForm = () => {
    setIdentifier("");
    setPassword("");
    setShowPassword(false);
    setFormError(null);
    setTwoFactorToken(null);
    setTwoFactorCode("");
  };

  const applyAddedSession = (data: any) => {
    if (!data?.accessToken || !data?.user) return;
    useAuthStore.getState().setAuth(data.user, data.accessToken, data.refreshToken);
    useFollowStore.getState().reset();
    useUnreadStore.getState().fetchUnread();
    window.dispatchEvent(new CustomEvent("account_switched", { detail: { user: data.user } }));
    window.dispatchEvent(new CustomEvent("stories_updated"));
    toast.success(`@${data.user.username} eklendi ve aktif hale getirildi.`);
    resetForm();
    closeSwitcher();
  };

  const handleAddAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setFormError("Lütfen kullanıcı adı/e-posta ve şifre girin.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetchApi("/auth/add-account", {
        method: "POST",
        data: { identifier: identifier.trim(), password },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFormError(json?.error?.message || "Hesap doğrulanamadı.");
        return;
      }

      if (json.data?.requiresTwoFactor && json.data?.twoFactorToken) {
        setTwoFactorToken(json.data.twoFactorToken);
        return;
      }

      applyAddedSession(json.data);
    } catch {
      setFormError("Bağlantı hatası oluştu.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorToken || !twoFactorCode.trim()) {
      setFormError("Lütfen doğrulama kodunu girin.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetchApi("/auth/add-account/verify-2fa", {
        method: "POST",
        data: { token: twoFactorToken, code: twoFactorCode.trim() },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setFormError(json?.error?.message || "Doğrulama kodu geçersiz.");
        return;
      }
      applyAddedSession(json.data);
    } catch {
      setFormError("2FA doğrulaması sırasında bağlantı hatası oluştu.");
    } finally {
      setSubmitting(false);
    }
  };

  const displayAccounts =
    accounts.length > 0
      ? accounts
      : currentUser
        ? [
            {
              id: currentUser.id,
              username: currentUser.username,
              displayName: currentUser.displayName,
              avatarUrl: currentUser.avatarUrl,
              isVerified: Boolean(currentUser.isVerified),
              verificationCategory: (currentUser as any).verificationCategory || null,
              role: currentUser.role,
              isCurrent: true,
            },
          ]
        : [];

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex flex-col justify-end sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-switcher-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={closeSwitcher}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Bottom-Up Animated Sheet */}
          <motion.div
            initial={{ y: "100%", opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.85 }}
            transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.85 }}
            className="relative z-10 w-full sm:max-w-[440px] sm:mb-6 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
          >
            {/* Mobile Drag Indicator */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/25" />
            </div>

            {/* Header */}
            <div className="px-5 pt-3 pb-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {addMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddMode(false);
                      resetForm();
                    }}
                    aria-label="Hesap listesine dön"
                    className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <h2
                    id="account-switcher-title"
                    className="text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate"
                  >
                    {addMode
                      ? twoFactorToken
                        ? "İki Faktörlü Doğrulama"
                        : "Başka Hesap Ekle"
                      : "Hesap Değiştir"}
                  </h2>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                    {addMode
                      ? "Genç One oturumlarına yeni bir hesap bağla"
                      : "Bu cihazdaki aktif Genç Sosyal oturumların"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeSwitcher}
                aria-label="Kapat"
                className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto no-scrollbar pb-[calc(1rem+var(--sab,0px))] space-y-3.5">
              {!addMode ? (
                <>
                  {loading && accounts.length === 0 ? (
                    <div className="space-y-2.5 animate-pulse">
                      {[1, 2].map((i) => (
                        <div
                          key={i}
                          className="h-16 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {displayAccounts.map((acc) => {
                        const isSwitching = switchingId === acc.id;
                        const isRemoving = removingId === acc.id;
                        return (
                          <div
                            key={acc.id}
                            className={`rounded-2xl border transition-all flex items-center gap-3 p-2.5 ${
                              acc.isCurrent
                                ? "bg-[var(--md-sys-color-primary)]/8 border-[var(--md-sys-color-primary)]/30"
                                : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border-[var(--lg-border)]"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={Boolean(switchingId) || isRemoving}
                              onClick={() => {
                                triggerHaptic("light");
                                switchAccount(acc.id);
                              }}
                              className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[44px] px-1 cursor-pointer disabled:opacity-60"
                            >
                              <Avatar
                                url={acc.avatarUrl}
                                name={acc.displayName || acc.username}
                                size="md"
                                className="w-11 h-11 shrink-0 ring-1 ring-[var(--lg-border)]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                    {acc.displayName || acc.username}
                                  </span>
                                  {acc.isVerified && (
                                    <VerifiedBadge
                                      iconClassName="w-3.5 h-3.5"
                                      withModal={false}
                                      targetUser={{
                                        username: acc.username,
                                        isVerified: true,
                                        verificationCategory: acc.verificationCategory,
                                      }}
                                    />
                                  )}
                                </div>
                                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                                  @{acc.username}
                                  {acc.isCurrent ? " · Aktif oturum" : ""}
                                </div>
                              </div>

                              {isSwitching ? (
                                <Loader2 className="w-5 h-5 animate-spin text-[var(--md-sys-color-primary)] shrink-0" />
                              ) : acc.isCurrent ? (
                                <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                                  <Check className="w-4 h-4 stroke-[2.5]" />
                                </span>
                              ) : null}
                            </button>

                            {!acc.isCurrent && (
                              <button
                                type="button"
                                disabled={isRemoving || Boolean(switchingId)}
                                onClick={async () => {
                                  setRemovingId(acc.id);
                                  await unlinkAccount(acc.id);
                                  setRemovingId(null);
                                }}
                                aria-label={`@${acc.username} hesabını cihazdan kaldır`}
                                title="Bu cihazdaki listeden kaldır"
                                className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                              >
                                {isRemoving ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Add Account CTA */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setAddMode(true);
                    }}
                    className="w-full min-h-[48px] px-4 py-3 rounded-2xl border border-dashed border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/50 bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-sm font-semibold text-[var(--md-sys-color-on-surface)] flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </span>
                    <span className="flex-1 text-left">Genç Sosyal Hesabı Ekle</span>
                  </button>

                  {/* Jump to Hesaplar Merkezi */}
                  <button
                    type="button"
                    onClick={() => {
                      closeSwitcher();
                      openGencOneSheet("hub");
                    }}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-transparent hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-primary)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Genç One Hesaplar Merkezi&apos;ne Git</span>
                  </button>
                </>
              ) : twoFactorToken ? (
                <form onSubmit={handleVerifyTwoFactor} className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      Bu hesap iki faktörlü doğrulama ile korunuyor. Doğrulayıcı
                      uygulamanızdaki 6 haneli kodu veya 8 haneli kurtarma kodunu girin.
                    </p>
                  </div>

                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {formError}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="add-account-2fa"
                      className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      Doğrulama Kodu
                    </label>
                    <input
                      id="add-account-2fa"
                      type="text"
                      inputMode="text"
                      autoFocus
                      placeholder="123456"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm tracking-widest font-semibold text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-sm flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : null}
                    <span>Doğrula ve Hesabı Ekle</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleAddAccountSubmit} className="space-y-3.5">
                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {formError}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="add-account-identifier"
                      className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      Kullanıcı Adı veya E-posta
                    </label>
                    <input
                      id="add-account-identifier"
                      type="text"
                      autoFocus
                      autoComplete="username"
                      placeholder="@kullanici veya ornek@posta.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="add-account-password"
                      className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      Şifre
                    </label>
                    <div className="relative">
                      <input
                        id="add-account-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="liquid-glass-input w-full pl-3.5 pr-11 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-sm flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>Giriş Yap ve Hesabı Ekle</span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
