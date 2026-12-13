import React, { useState } from "react";
import { useSearchParams, Link } from "react-router";
import {
  Lock,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Check,
} from "lucide-react";
import { motion } from "motion/react";
import { useSEO } from "../hooks/useSEO";

const INPUT_CLASS =
  "w-full h-12 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-outline)]/60 focus:border-[var(--md-sys-color-primary)] focus:bg-[var(--md-sys-color-surface)] focus:ring-4 focus:ring-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/75 text-sm font-medium focus:outline-none transition-all";

export function ResetPassword() {
  useSEO({
    allowIndexing: false,
    title: "Şifre Sıfırlama | Genç Sosyal",
    description: "Hesabınız için yeni bir şifre belirleyin.",
    canonicalPath: "/reset-password",
  });

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const userIdStr = searchParams.get("id");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const getPasswordStrength = () => {
    if (!password) return { level: 0, text: "", textClass: "", barClass: "" };
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    if (score <= 1)
      return {
        level: 1,
        text: "Zayıf",
        textClass: "text-amber-600 dark:text-amber-400",
        barClass: "bg-amber-500",
      };
    if (score <= 3)
      return {
        level: 2,
        text: "Orta",
        textClass: "text-[var(--md-sys-color-primary)]",
        barClass: "bg-[var(--md-sys-color-primary)]",
      };
    return {
      level: 3,
      text: "Güçlü",
      textClass: "text-emerald-600 dark:text-emerald-400",
      barClass: "bg-emerald-500",
    };
  };

  const strength = getPasswordStrength();
  const passwordsMatch = Boolean(confirmPassword && password === confirmPassword);

  if (!token) {
    return (
      <div className="w-full liquid-glass-strong rounded-[28px] p-6 sm:p-8 text-center space-y-6">
        <div className="mx-auto flex items-center justify-center w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/25 text-rose-600 dark:text-rose-400">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
            Geçersiz Bağlantı
          </h1>
          <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            Şifre sıfırlama bağlantısı eksik veya süresi dolmuş olabilir. Lütfen
            yeni bir bağlantı talep edin.
          </p>
        </div>
        <div className="pt-1">
          <Link
            to="/forgot-password"
            className="w-full h-12 px-6 rounded-2xl liquid-glass-orb font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
          >
            <span>Yeniden Bağlantı İste</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (password !== confirmPassword) {
      setStatus("error");
      setMessage("Şifreler birbiriyle eşleşmiyor.");
      return;
    }
    if (password.length < 8) {
      setStatus("error");
      setMessage("Şifre en az 8 karakter olmalıdır.");
      return;
    }
    if (
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setStatus("error");
      setMessage(
        "Şifre en az bir büyük harf, bir küçük harf ve bir rakam içermelidir."
      );
      return;
    }

    setLoading(true);
    setStatus("idle");
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          newPassword: password,
          userId: userIdStr ? parseInt(userIdStr, 10) : undefined,
        }),
      });
      const json = await res.json();

      if (json.success) {
        setStatus("success");
        setMessage(json.data?.message || "Şifreniz başarıyla güncellendi.");
      } else {
        setStatus("error");
        setMessage(
          json.error?.message ||
            "Şifre sıfırlama işlemi tamamlanamadı. Bağlantının süresi dolmuş olabilir."
        );
      }
    } catch {
      setStatus("error");
      setMessage("Bağlantı hatası oluştu. Lütfen tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      {status === "success" ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="liquid-glass-strong rounded-[28px] p-6 sm:p-8 space-y-6 text-center"
        >
          <div className="mx-auto flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Şifren Güncellendi
            </h1>
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Yeni şifren başarıyla kaydedildi. Artık hesabına güvenle giriş
              yapabilirsin.
            </p>
          </div>

          <div className="pt-1">
            <Link
              to="/login"
              className="group w-full h-12 px-6 rounded-2xl liquid-glass-orb font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
            >
              <span>Giriş Yap</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </motion.div>
      ) : (
        <div className="space-y-5">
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
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--md-sys-color-primary)]">
                  Adım 2 / 2 · Yeni Şifre
                </span>
                <h1 className="text-2xl sm:text-[28px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-[-0.03em] leading-tight">
                  Yeni şifreni belirle
                </h1>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Hesabın için güçlü ve güvenli yeni bir şifre oluştur.
                </p>
              </div>
            </div>
          </div>

          {status === "error" && message && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs sm:text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{message}</span>
            </div>
          )}

          <div className="liquid-glass-strong rounded-[28px] p-5 sm:p-7 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="reset-password"
                    className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                  >
                    Yeni Şifre
                  </label>
                  {password && (
                    <span className={`text-[11px] font-bold ${strength.textClass}`}>
                      {strength.text}
                    </span>
                  )}
                </div>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="reset-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (status === "error") setStatus("idle");
                    }}
                    placeholder="En az 8 karakter (A-z, 0-9)"
                    className={`${INPUT_CLASS} pl-10 pr-11`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {password && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`h-1 rounded-full transition-all duration-200 ${
                          strength.level >= idx
                            ? strength.barClass
                            : "bg-[var(--md-sys-color-surface-container-highest)]"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  Yeni Şifre Tekrar
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="reset-confirm-password"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (status === "error") setStatus("idle");
                    }}
                    placeholder="Şifrenizi tekrar yazın"
                    className={`${INPUT_CLASS} pl-10 pr-10 ${
                      passwordsMatch
                        ? "!border-emerald-500/70"
                        : confirmPassword && !passwordsMatch
                        ? "!border-rose-500/70"
                        : ""
                    }`}
                    required
                  />
                  {passwordsMatch && (
                    <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-emerald-500">
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !password || !confirmPassword}
                className="group w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 disabled:pointer-events-none font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Güncelleniyor...</span>
                  </>
                ) : (
                  <>
                    <span>Şifremi Güncelle</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
