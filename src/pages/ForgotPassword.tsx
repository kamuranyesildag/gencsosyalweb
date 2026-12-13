import React, { useState } from "react";
import { Link } from "react-router";
import {
  Mail,
  ArrowRight,
  ArrowLeft,
  MailCheck,
  AlertCircle,
  Loader2,
  KeyRound,
  RotateCw,
} from "lucide-react";
import { motion } from "motion/react";
import { useSEO } from "../hooks/useSEO";

const INPUT_CLASS =
  "w-full h-12 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-outline)]/60 focus:border-[var(--md-sys-color-primary)] focus:bg-[var(--md-sys-color-surface)] focus:ring-4 focus:ring-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/75 text-sm font-medium focus:outline-none transition-all";

export function ForgotPassword() {
  useSEO({
    allowIndexing: false,
    title: "Şifremi Unuttum | Genç Sosyal",
    description: "Şifrenizi sıfırlamak için kayıtlı e-posta adresinizi girin.",
    canonicalPath: "/forgot-password",
  });

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Lütfen geçerli bir e-posta adresi girin.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || "İşlem gerçekleştirilemedi.");
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Şifre sıfırlama talebi iletilemedi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      {success ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="liquid-glass-strong rounded-[28px] p-6 sm:p-8 space-y-6 text-center"
        >
          <div className="mx-auto flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">
            <MailCheck className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Bağlantı Gönderildi
            </h1>
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              <strong className="text-[var(--md-sys-color-on-surface)] font-semibold">
                {email}
              </strong>{" "}
              adresine bağlı bir hesap varsa şifre sıfırlama talimatlarını
              gönderdik. Gelen kutunu ve spam klasörünü kontrol etmeyi unutma.
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <Link
              to="/login"
              className="w-full h-12 px-6 rounded-2xl liquid-glass-orb font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Giriş Ekranına Dön</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setSuccess(false);
                setError("");
              }}
              className="w-full h-11 px-4 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Farklı bir e-posta dene</span>
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="space-y-5">
          {/* Step Indicator & Editorial Heading */}
          <div className="space-y-3 px-0.5">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Giriş ekranına dön</span>
            </Link>

            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0 mt-0.5">
                <KeyRound className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--md-sys-color-primary)]">
                  Adım 1 / 2 · Hesap Kurtarma
                </span>
                <h1 className="text-2xl sm:text-[28px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-[-0.03em] leading-tight">
                  Şifreni mi unuttun?
                </h1>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Kayıtlı e-posta adresini yaz, sıfırlama bağlantısını hemen
                  iletiyelim.
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs sm:text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          {/* Main Elevated Glass Form Card */}
          <div className="liquid-glass-strong rounded-[28px] p-5 sm:p-7 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  Kayıtlı E-posta Adresi
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="ornek@gencsosyal.com"
                    className={`${INPUT_CLASS} pl-10 pr-4`}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !email.trim()}
                className="group w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 disabled:pointer-events-none font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Bağlantı Gönderiliyor...</span>
                  </>
                ) : (
                  <>
                    <span>Sıfırlama Bağlantısı Gönder</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-[var(--lg-border)] flex items-center justify-between text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span>Şifreni hatırladın mı?</span>
              <Link
                to="/login"
                className="font-bold text-[var(--md-sys-color-primary)] hover:underline"
              >
                Giriş Yap
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
