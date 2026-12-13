import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { motion } from "motion/react";
import {
  User,
  Mail,
  Lock,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
  X,
  RotateCw,
  KeyRound,
  Calendar,
  Shield,
  Check,
} from "lucide-react";
import { useAuthStore } from "../context/useAuth";
import { useThemeStore } from "../context/useTheme";
import { useSEO } from "../hooks/useSEO";
import {
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from "../components/auth/TurnstileWidget";
import { Avatar } from "../components/ui/Avatar";

const INPUT_CLASS =
  "w-full h-11 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-outline)]/60 focus:border-[var(--md-sys-color-primary)] focus:bg-[var(--md-sys-color-surface)] focus:ring-4 focus:ring-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/75 text-sm font-medium focus:outline-none transition-all";

export function Register() {
  useSEO({
    allowIndexing: false,
    title: "Kayıt Ol | Genç Sosyal",
    description:
      "Genç Sosyal'e katılın, projelerinizi paylaşın, topluluklara katılın ve üretmeye devam edin.",
    canonicalPath: "/register",
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Mode: "form" or "otp"
  const [mode, setMode] = useState<"form" | "otp">("form");

  // Referral code captured from ?ref=CODE
  const [referralCode, setReferralCode] = useState<string>(() => {
    const paramRef = searchParams.get("ref")?.trim().toUpperCase() || "";
    if (paramRef) {
      try {
        sessionStorage.setItem("gencsosyal_ref_code", paramRef);
      } catch {}
      return paramRef;
    }
    try {
      return sessionStorage.getItem("gencsosyal_ref_code") || "";
    } catch {
      return "";
    }
  });
  const [inviterPreview, setInviterPreview] = useState<{
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null>(null);

  // Form Fields
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Age calculation and regulation compliance (10 Ekim 2026 Yönetmeliği)
  const getAgeInfo = () => {
    if (!birthDate) return null;
    const bDate = new Date(birthDate);
    if (isNaN(bDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - bDate.getFullYear();
    const m = today.getMonth() - bDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bDate.getDate())) {
      age--;
    }
    return {
      age,
      isUnder15: age < 15,
      isMinor: age >= 15 && age < 18,
      isAdult: age >= 18,
    };
  };
  const ageInfo = getAgeInfo();

  // Username validation state
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken" | "invalid"
  >("idle");
  const [usernameMessage, setUsernameMessage] = useState("");
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // OTP Verification state
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Submission state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileWidgetHandle | null>(null);
  const actualTheme = useThemeStore((state) => state.actualTheme);

  // Validate invite code from URL when present
  useEffect(() => {
    const cleanRef = referralCode.trim().toUpperCase();
    if (!cleanRef || !/^[A-Z0-9_-]{4,24}$/.test(cleanRef)) {
      setInviterPreview(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/v1/referrals/validate/${encodeURIComponent(cleanRef)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.data?.inviter) {
          setInviterPreview(json.data.inviter);
        } else if (!cancelled) {
          setInviterPreview(null);
        }
      })
      .catch(() => {
        if (!cancelled) setInviterPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [referralCode]);

  // Cooldown countdown timer for OTP resend
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Focus first OTP input when switching to OTP mode
  useEffect(() => {
    if (mode === "otp") {
      setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
    }
  }, [mode]);

  // Username debounce validation
  useEffect(() => {
    const cleanUser = username.trim();
    if (!cleanUser) {
      setUsernameStatus("idle");
      setUsernameMessage("");
      return;
    }

    if (cleanUser.length < 3) {
      setUsernameStatus("invalid");
      setUsernameMessage("En az 3 karakter olmalı.");
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(cleanUser)) {
      setUsernameStatus("invalid");
      setUsernameMessage("Yalnızca harf, rakam ve alt çizgi (_) kullanılabilir.");
      return;
    }

    setUsernameStatus("checking");
    setUsernameMessage("Kontrol ediliyor...");

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/auth/check-username?username=${encodeURIComponent(cleanUser)}`
        );
        const json = await res.json();
        if (json.success) {
          if (json.data.available) {
            setUsernameStatus("available");
            setUsernameMessage("Bu kullanıcı adı kullanılabilir.");
          } else {
            setUsernameStatus("taken");
            setUsernameMessage(
              json.data.reason || "Bu kullanıcı adı zaten alınmış."
            );
          }
        } else {
          setUsernameStatus("invalid");
          setUsernameMessage(json.error?.message || "Geçersiz format.");
        }
      } catch {
        setUsernameStatus("idle");
        setUsernameMessage("");
      }
    }, 350);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [username]);

  // Calculate clean password strength
  const getPasswordStrength = () => {
    if (!password)
      return { level: 0, text: "", textClass: "", barClass: "" };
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

  // Step 1: Send registration OTP
  const handleInitiateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");

    if (!displayName.trim() || displayName.trim().length < 2) {
      setError("Lütfen adınızı ve soyadınızı eksiksiz girin.");
      return;
    }

    if (usernameStatus === "taken" || usernameStatus === "invalid") {
      setError("Lütfen geçerli ve boşta olan bir kullanıcı adı seçin.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setError("Lütfen geçerli bir e-posta adresi girin.");
      return;
    }

    if (password.length < 8) {
      setError("Şifre en az 8 karakter olmalıdır.");
      return;
    }

    if (
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError(
        "Şifre en az bir büyük harf, bir küçük harf ve bir rakam içermelidir."
      );
      return;
    }

    if (password !== passwordConfirm) {
      setError("Şifreler birbiriyle eşleşmiyor.");
      return;
    }

    if (!termsAccepted) {
      setError(
        "Devam etmek için kullanım koşullarını ve gizlilik politikasını kabul etmelisiniz."
      );
      return;
    }

    if (!turnstileToken) {
      setError("Lütfen güvenlik doğrulamasını tamamlayın.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          birthDate,
          referralCode: referralCode.trim() || undefined,
          turnstileToken,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || "Kayıt işlemi başlatılamadı.");
      }

      setCooldown(data?.data?.cooldownSeconds || 60);
      setOtpDigits(["", "", "", "", "", ""]);
      setMode("otp");
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Kayıt talebi gönderilirken bir sorun oluştu.";
      setError(message || "Kayıt talebi gönderilirken bir sorun oluştu.");
    } finally {
      setTurnstileToken("");
      turnstileRef.current?.reset();
      setLoading(false);
    }
  };

  // Step 2: Verify OTP and finalize registration
  const handleVerifyOtp = async (codeToVerify?: string) => {
    if (loading) return;
    const finalCode = codeToVerify || otpDigits.join("");

    if (finalCode.length !== 6) {
      setError("Lütfen 6 haneli doğrulama kodunu eksiksiz girin.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/register/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          birthDate,
          referralCode: referralCode.trim() || undefined,
          otp: finalCode,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.error?.message || "Doğrulama kodu hatalı veya süresi dolmuş."
        );
      }

      try {
        sessionStorage.removeItem("gencsosyal_ref_code");
      } catch {}

      if (data?.data?.accessToken) {
        useAuthStore
          .getState()
          .setAuth(
            data.data.user,
            data.data.accessToken,
            data.data.refreshToken
          );
        navigate("/onboarding", {
          state: { fromRegister: true },
          replace: true,
        });
      } else {
        navigate("/login", { state: { fromRegister: true } });
      }
    } catch (err: any) {
      setError(err.message || "Hesap oluşturulurken bir hata oluştu.");
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setError("");
    setResending(true);

    try {
      const res = await fetch("/api/v1/auth/register/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          displayName: displayName.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.error?.message || "Doğrulama kodu yeniden gönderilemedi."
        );
      }

      setCooldown(data?.data?.cooldownSeconds || 60);
      setOtpDigits(["", "", "", "", "", ""]);
      otpInputRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || "Kod yeniden gönderilemedi.");
    } finally {
      setResending(false);
    }
  };

  const handleDigitChange = (index: number, val: string) => {
    const char = val.slice(-1);
    if (char && !/^\d$/.test(char)) return;

    const next = [...otpDigits];
    next[index] = char;
    setOtpDigits(next);
    setError("");

    if (char && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
    if (next.every((d) => d !== "") && next.length === 6) {
      setTimeout(() => handleVerifyOtp(next.join("")), 50);
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handlePasteDigits = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(paste)) {
      const split = paste.split("");
      setOtpDigits(split);
      otpInputRefs.current[5]?.focus();
      setTimeout(() => handleVerifyOtp(paste), 50);
    }
  };

  const passwordsMatch = Boolean(passwordConfirm && password === passwordConfirm);

  return (
    <div className="w-full">
      {mode === "otp" ? (
        /* OTP Verification Step */
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="liquid-glass-strong rounded-[28px] p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setMode("form");
                setError("");
                setTurnstileToken("");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Bilgileri düzenle</span>
            </button>

            <div className="flex items-center gap-3.5 pt-1">
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  E-postanı Doğrula
                </h1>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                  <strong className="text-[var(--md-sys-color-on-surface)] font-semibold">
                    {email}
                  </strong>{" "}
                  adresine 6 haneli kod gönderdik.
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

          <div className="space-y-5">
            <div
              className="grid grid-cols-6 gap-2 sm:gap-2.5"
              onPaste={handlePasteDigits}
            >
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpInputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="w-full h-14 text-center text-xl font-mono font-bold rounded-2xl border border-[var(--lg-border)] focus:border-[var(--md-sys-color-primary)] focus:ring-4 focus:ring-[var(--md-sys-color-primary)]/15 bg-[var(--md-sys-color-surface-container-low)] focus:bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] focus:outline-none transition-all"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleVerifyOtp()}
              disabled={loading || otpDigits.some((d) => !d)}
              className="group w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Hesap Oluşturuluyor...</span>
                </>
              ) : (
                <>
                  <span>Doğrula ve Başla</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span>Kod ulaşmadı mı?</span>
              {cooldown > 0 ? (
                <span className="font-mono font-semibold tabular-nums">
                  {cooldown}s bekle
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="font-bold text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {resending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCw className="w-3.5 h-3.5" />
                  )}
                  <span>Kodu Yeniden Gönder</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      ) : (
        /* Primary V90 Registration Surface */
        <div className="space-y-4">
          {/* Segmented Auth Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
            <Link
              to="/login"
              className="py-2.5 text-center rounded-xl text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              Giriş Yap
            </Link>
            <div className="relative py-2.5 text-center rounded-xl text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-xs border border-[var(--lg-border)]">
              Kayıt Ol
            </div>
          </div>

          {/* Editorial Title Block */}
          <div className="space-y-1 px-0.5">
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-[-0.03em] leading-tight">
              Hesabını oluştur
            </h1>
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Bir dakikadan kısa sürede katıl, üretmeye başla.
            </p>
          </div>

          {inviterPreview && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/30">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  url={inviterPreview.avatarUrl}
                  name={inviterPreview.displayName}
                  size="sm"
                  className="w-9 h-9 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    {inviterPreview.displayName} seni davet etti
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    @{inviterPreview.username} · Kod: {referralCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReferralCode("");
                  setInviterPreview(null);
                  try {
                    sessionStorage.removeItem("gencsosyal_ref_code");
                  } catch {}
                }}
                aria-label="Davet kodunu kaldır"
                className="p-1.5 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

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
          <div className="liquid-glass-strong rounded-[28px] p-5 sm:p-6">
            <form
              onSubmit={handleInitiateRegister}
              className="space-y-3.5"
              noValidate
            >
              {/* 2-Col Identity Row (Ad Soyad + Kullanıcı Adı) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Ad Soyad */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="register-displayname"
                    className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                  >
                    Ad Soyad
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      id="register-displayname"
                      type="text"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="Deniz Yılmaz"
                      className={`${INPUT_CLASS} pl-10 pr-3.5`}
                      required
                    />
                  </div>
                </div>

                {/* Kullanıcı Adı */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <label
                      htmlFor="register-username"
                      className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                    >
                      Kullanıcı Adı
                    </label>
                    {usernameStatus === "checking" && (
                      <Loader2 className="w-3 h-3 animate-spin text-[var(--md-sys-color-on-surface-variant)]" />
                    )}
                    {usernameStatus === "available" && (
                      <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3" /> Uygun
                      </span>
                    )}
                    {usernameStatus === "taken" && (
                      <span className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-0.5">
                        <X className="w-3 h-3" /> Alınmış
                      </span>
                    )}
                  </div>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] font-bold text-sm transition-colors">
                      @
                    </div>
                    <input
                      id="register-username"
                      type="text"
                      autoCapitalize="none"
                      spellCheck="false"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (error) setError("");
                      }}
                      placeholder="kullaniciadi"
                      className={`${INPUT_CLASS} pl-8.5 pr-3.5 ${
                        usernameStatus === "available"
                          ? "!border-emerald-500/70"
                          : usernameStatus === "taken" ||
                            usernameStatus === "invalid"
                          ? "!border-rose-500/70"
                          : ""
                      }`}
                      required
                    />
                  </div>
                </div>
              </div>

              {usernameMessage &&
                usernameStatus !== "available" &&
                usernameStatus !== "checking" && (
                  <p className="text-[11px] text-rose-500 -mt-1.5 font-medium">
                    {usernameMessage}
                  </p>
                )}

              {/* E-posta */}
              <div className="space-y-1.5">
                <label
                  htmlFor="register-email"
                  className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  E-posta Adresi
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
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

              {/* Doğum Tarihi */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="register-birthdate"
                    className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                  >
                    Doğum Tarihi{" "}
                    <span className="font-normal text-[var(--md-sys-color-on-surface-variant)]">
                      (isteğe bağlı)
                    </span>
                  </label>
                  {ageInfo && (
                    <span
                      className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                        ageInfo.isUnder15
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : ageInfo.isMinor
                          ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {ageInfo.age} Yaş ·{" "}
                      {ageInfo.isUnder15
                        ? "Korumalı"
                        : ageInfo.isMinor
                        ? "Genç"
                        : "Yetişkin"}
                    </span>
                  )}
                </div>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <input
                    id="register-birthdate"
                    type="date"
                    max={new Date().toISOString().split("T")[0]}
                    value={birthDate}
                    onChange={(e) => {
                      setBirthDate(e.target.value);
                      if (error) setError("");
                    }}
                    className={`${INPUT_CLASS} pl-10 pr-3.5`}
                  />
                </div>

                {ageInfo?.isUnder15 && (
                  <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2 text-[11.5px] text-amber-800 dark:text-amber-300">
                    <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                    <span>
                      <strong>Korumalı Genç Modu:</strong> Gizlilik korumaları,
                      mesaj güvenliği ve içerik kalkanı otomatik aktif olur.
                    </span>
                  </div>
                )}

                {ageInfo?.isMinor && (
                  <div className="p-2.5 rounded-2xl bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/25 flex items-start gap-2 text-[11.5px] text-[var(--md-sys-color-on-surface)]">
                    <Shield className="w-4 h-4 shrink-0 mt-0.5 text-[var(--md-sys-color-primary)]" />
                    <span>
                      <strong>Genç Hesabı Koruması:</strong> Varsayılan gizli
                      profil ve güvenli mesajlaşma ayarlarıyla açılır.
                    </span>
                  </div>
                )}
              </div>

              {/* Şifre + Görsel Güç Çubuğu */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="register-password"
                    className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                  >
                    Şifre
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
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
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

                {/* 3-Segment Password Strength Meter */}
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

              {/* Şifre Tekrar */}
              <div className="space-y-1.5">
                <label
                  htmlFor="register-password-confirm"
                  className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  Şifre Tekrar
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="register-password-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={passwordConfirm}
                    onChange={(e) => {
                      setPasswordConfirm(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Şifrenizi tekrar yazın"
                    className={`${INPUT_CLASS} pl-10 pr-10 ${
                      passwordsMatch
                        ? "!border-emerald-500/70"
                        : passwordConfirm && !passwordsMatch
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

              {/* Koşullar ve KVKK */}
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    if (error) setError("");
                  }}
                  className="mt-0.5 w-4 h-4 rounded-md accent-[var(--md-sys-color-primary)] cursor-pointer shrink-0"
                />
                <span className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  <Link
                    to="/terms"
                    target="_blank"
                    className="text-[var(--md-sys-color-primary)] font-semibold hover:underline"
                  >
                    Kullanım Şartları
                  </Link>
                  &apos;nı,{" "}
                  <Link
                    to="/privacy"
                    target="_blank"
                    className="text-[var(--md-sys-color-primary)] font-semibold hover:underline"
                  >
                    Gizlilik Politikası
                  </Link>
                  &apos;nı ve{" "}
                  <Link
                    to="/kvkk"
                    target="_blank"
                    className="text-[var(--md-sys-color-primary)] font-semibold hover:underline"
                  >
                    KVKK Aydınlatma Metni
                  </Link>
                  &apos;ni kabul ediyorum.
                </span>
              </label>

              {/* Cloudflare Turnstile */}
              <div className="pt-0.5">
                <TurnstileWidget
                  ref={turnstileRef}
                  action="register"
                  theme={actualTheme}
                  language="tr"
                  onVerify={(token) => {
                    setTurnstileToken(token);
                    if (error) setError("");
                  }}
                  onExpire={() => setTurnstileToken("")}
                  onError={() => setTurnstileToken("")}
                />
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={
                  loading ||
                  !termsAccepted ||
                  usernameStatus === "taken" ||
                  usernameStatus === "invalid" ||
                  !turnstileToken
                }
                className="group w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 disabled:pointer-events-none font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Doğrulama Kodu Gönderiliyor...</span>
                  </>
                ) : (
                  <>
                    <span>Hesap Oluştur</span>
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
