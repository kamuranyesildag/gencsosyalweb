import React, { useState, useEffect } from "react";
import {
  Mail,
  Trash2,
  LogOut,
  Save,
  Loader2,
  ShieldAlert,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { confirmDialog } from "../ui/ConfirmDialog";

interface SettingsAccountProps {
  showMsg: (text: string, type?: "success" | "error") => void;
  email: string;
  is2FAEnabled?: boolean;
  onEmailChange?: (newEmail: string) => void;
}

export function SettingsAccount({
  showMsg,
  email: initialEmail,
  is2FAEnabled: propIs2FAEnabled,
  onEmailChange,
}: SettingsAccountProps) {
  const { user, setUser, logout } = useAuthStore();
  const [email, setEmail] = useState(initialEmail || user?.email || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [delete2FACode, setDelete2FACode] = useState("");
  const [requires2FA, setRequires2FA] = useState<boolean>(() =>
    Boolean(propIs2FAEnabled ?? user?.twoFactorEnabled)
  );
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (propIs2FAEnabled !== undefined) {
      setRequires2FA(Boolean(propIs2FAEnabled));
    } else if (user?.twoFactorEnabled !== undefined) {
      setRequires2FA(Boolean(user.twoFactorEnabled));
    }
  }, [propIs2FAEnabled, user?.twoFactorEnabled]);

  useEffect(() => {
    let active = true;
    fetchApi("/auth/2fa/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && json.data?.twoFactorEnabled !== undefined) {
          setRequires2FA(Boolean(json.data.twoFactorEnabled));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      return showMsg(
        "E-posta adresinizi güncellemek için lütfen mevcut şifrenizi girin.",
        "error"
      );
    }
    setLoading(true);
    try {
      const res = await fetchApi("/users/me/email", {
        method: "PUT",
        data: { email: email.trim(), password: currentPassword },
      });
      const json = await res.json();
      if (json.success) {
        showMsg("E-posta adresiniz başarıyla güncellendi.");
        setCurrentPassword("");
        onEmailChange?.(email.trim());
        if (user) {
          setUser({ ...user, email: email.trim() });
        }
      } else {
        showMsg(json.error?.message || "E-posta güncellenemedi.", "error");
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      return showMsg(
        "Hesabınızı silmek için mevcut şifrenizi girmelisiniz.",
        "error"
      );
    }
    if (requires2FA && !delete2FACode.trim()) {
      return showMsg(
        "Hesabınızda İki Faktörlü Doğrulama (2FA) aktif. Lütfen 6 haneli doğrulama kodunu veya kurtarma kodunu girin.",
        "error"
      );
    }
    const confirmed = await confirmDialog(
      "Hesabı Kalıcı Olarak Sil",
      "Hesabınızı silmek istediğinize emin misiniz? Tüm projeleriniz, gönderileriniz ve verileriniz kalıcı olarak kaldırılacaktır. Bu işlem geri alınamaz."
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetchApi("/users/me/delete", {
        method: "POST",
        data: {
          password: deletePassword,
          ...(requires2FA || delete2FACode.trim()
            ? { code: delete2FACode.trim() }
            : {}),
        },
      });
      const json = await res.json();
      if (json.success) {
        logout();
      } else {
        if (json.error?.code === "TWO_FACTOR_REQUIRED") {
          setRequires2FA(true);
        }
        showMsg(json.error?.message || "Hesap silinemedi.", "error");
      }
    } catch (e) {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    const confirmed = await confirmDialog(
      "Oturumu Kapat",
      "Hesabınızdan çıkış yapmak istediğinize emin misiniz?"
    );
    if (confirmed) {
      logout();
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. EMAIL & CONTACT MANAGEMENT */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            E-posta ve İletişim Bilgileri
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Giriş yapmak, güvenlik bildirimleri almak ve hesabınızı kurtarmak
            için kullandığınız birincil e-posta adresi.
          </p>
        </div>

        <form onSubmit={handleChangeEmail} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="account-email"
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                E-posta Adresi
              </label>
              <input
                id="account-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@gencsosyal.com"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="account-current-password"
                className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                Mevcut Şifreniz (Doğrulama)
              </label>
              <input
                id="account-current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-[var(--lg-border)]">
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
              E-postayı Güncelle
            </button>
          </div>
        </form>
      </section>

      {/* 2. CURRENT SESSION LOGOUT */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center shrink-0">
            <LogOut className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Mevcut Oturumu Sonlandır
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Bu cihazdaki aktif Genç Sosyal oturumunuzdan güvenli şekilde çıkış
              yapın.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-rose-500/10 text-[var(--md-sys-color-on-surface)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--lg-border)] text-xs sm:text-sm font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Çıkış Yap
        </button>
      </section>

      {/* 3. DANGER ZONE — PERMANENT ACCOUNT DELETION */}
      <section className="rounded-[24px] p-5 sm:p-6 bg-rose-500/[0.06] dark:bg-rose-500/[0.08] border border-rose-500/30 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
          </div>
          <div>
            <h3 className="text-base font-bold text-rose-800 dark:text-rose-300">
              Tehlikeli Bölge — Hesabı Kalıcı Olarak Sil
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
              Hesabınızı sildiğinizde tüm gönderileriniz, projeleriniz,
              yorumlarınız ve takipçi bağlantılarınız kalıcı olarak kaldırılır.
              Bu işlem geri alınamaz.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 items-end">
          <div className={requires2FA ? "sm:col-span-4 space-y-1.5" : "sm:col-span-8 space-y-1.5"}>
            <label
              htmlFor="delete-account-password"
              className="block text-xs font-bold text-rose-800 dark:text-rose-300"
            >
              Onaylamak İçin Mevcut Şifreniz
            </label>
            <input
              id="delete-account-password"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Mevcut şifreniz"
              className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] border-rose-500/30 focus:border-rose-500"
            />
          </div>

          {requires2FA && (
            <div className="sm:col-span-4 space-y-1.5">
              <label
                htmlFor="delete-account-2fa"
                className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                2FA Kodu veya Kurtarma Kodu
              </label>
              <input
                id="delete-account-2fa"
                type="text"
                maxLength={12}
                value={delete2FACode}
                onChange={(e) => setDelete2FACode(e.target.value.toUpperCase())}
                placeholder="6 haneli kod / Kurtarma"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tracking-wider text-[var(--md-sys-color-on-surface)] border-rose-500/30 focus:border-rose-500"
              />
            </div>
          )}

          <div className="sm:col-span-4">
            <button
              type="button"
              disabled={
                deleting ||
                !deletePassword ||
                (requires2FA && !delete2FACode.trim())
              }
              onClick={handleDeleteAccount}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed shadow-sm cursor-pointer"
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Hesabımı Kalıcı Olarak Sil
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
