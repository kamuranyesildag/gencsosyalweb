import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import { motion } from "motion/react";
import { useAuthStore } from "../context/useAuth";
import { useThemeStore } from "../context/useTheme";
import { useSEO } from "../hooks/useSEO";
import { toast } from "../components/ui/Toast";
import {
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from "../components/auth/TurnstileWidget";

const INPUT_CLASS =
  "w-full h-12 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-outline)]/60 focus:border-[var(--md-sys-color-primary)] focus:bg-[var(--md-sys-color-surface)] focus:ring-4 focus:ring-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/75 text-sm font-medium focus:outline-none transition-all";

export function Login() {
  useSEO({
    allowIndexing: true,
    title: "Genç Sosyal Giriş — Hesabına Bağlan",
    description:
      "Genç Sosyal hesabına Genç One tek oturum, Argon2id parola koruması, TOTP 2FA ve Cloudflare Turnstile güvenliğiyle giriş yap.",
    canonicalPath: "/login",
  });

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // 2FA state
  const [twoFactorToken, setTwoFactorToken] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [recoveryCode, setRecoveryCode] = useState("");
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileWidgetHandle | null>(null);
  const actualTheme = useThemeStore((state) => state.actualTheme);

  const navigate = useNavigate();
  const location = useLocation();
  const isFromRegister = location.state?.fromRegister;
  const setAccessToken = useAuthStore((state) => state.setAccessToken);

  useEffect(() => {
    if (step === 2) {
      setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
    }
  }, [step]);

  const handleFetchMe = async (
    token: string,
    refreshToken?: string,
    fallbackUser?: any
  ) => {
    const meRes = await fetch("/api/v1/auth/me", {
      credentials: "include",
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
    const meData = await meRes.json();

    if (meRes.ok && meData.success) {
      useAuthStore.getState().setAuth(
        {
          ...meData.data,
          twoFactorEnabled: Boolean(
            meData.data?.twoFactorEnabled ?? fallbackUser?.twoFactorEnabled
          ),
        },
        token,
        refreshToken
      );
      if (isFromRegister || !meData.data.onboardingCompleted) {
        navigate("/onboarding", { replace: true });
      } else {
        navigate("/home", { replace: true });
      }
    } else {
      throw new Error("Kullanıcı bilgileri doğrulanamadı.");
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");

    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      setError("Lütfen e-posta/kullanıcı adı ve şifrenizi girin.");
      return;
    }

    if (!turnstileToken) {
      setError("Lütfen güvenlik doğrulamasını tamamlayın.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: cleanId,
          password,
          rememberMe,
          turnstileToken,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data?.error?.code === "ACCOUNT_SUSPENDED") {
          const { setSuspension } = useAuthStore.getState();
          setSuspension(
            data.error.suspension || {
              userId: 0,
              username: cleanId,
              isPermanent: true,
              banReason: data.error.message || "Topluluk kurallarının ihlali",
            }
          );
          navigate("/account-suspended", { replace: true });
          return;
        }
        throw new Error(
          data?.error?.message ||
            "Bilgiler eşleşmedi. E-posta/kullanıcı adı ve şifreni kontrol et."
        );
      }

      if (data.data.requiresTwoFactor) {
        setTwoFactorToken(data.data.twoFactorToken);
        setStep(2);
        setLoading(false);
        return;
      }

      setAccessToken(data.data.accessToken, data.data.refreshToken);
      await handleFetchMe(
        data.data.accessToken,
        data.data.refreshToken,
        data.data.user
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Giriş yapılırken bir sorun oluştu.";
      setError(message || "Giriş yapılırken bir sorun oluştu.");
      setLoading(false);
    } finally {
      setTurnstileToken("");
      turnstileRef.current?.reset();
    }
  };

  const handle2FASubmit = async (e?: React.FormEvent, overrideCode?: string) => {
    if (e) e.preventDefault();
    if (loading) return;

    const code = step === 2 ? overrideCode ?? otpDigits.join("") : undefined;
    const rCode = step === 3 ? recoveryCode.trim() : undefined;

    if (step === 2 && code?.length !== 6) {
      return setError("Lütfen 6 haneli doğrulama kodunu eksiksiz girin.");
    }
    if (step === 3 && !rCode) {
      return setError("Lütfen kurtarma kodunuzu girin.");
    }

    setError("");
    setLoading(true);
    try {
      const payload: any = { token: twoFactorToken };
      if (step === 2) payload.code = code;
      if (step === 3) payload.recoveryCode = rCode;

      const res = await fetch("/api/v1/auth/login/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.error?.message || "İki faktörlü doğrulama kodu doğrulanamadı."
        );
      }

      setAccessToken(data.data.accessToken, data.data.refreshToken);
      await handleFetchMe(data.data.accessToken, data.data.refreshToken, {
        ...data.data.user,
        twoFactorEnabled: true,
      });
    } catch (err: any) {
      setError(err.message || "Doğrulama işlemi başarısız.");
      setLoading(false);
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
      const fullCode = next.join("");
      setTimeout(() => handle2FASubmit(undefined, fullCode), 50);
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
      setTimeout(() => handle2FASubmit(undefined, paste), 50);
    }
  };

  return (
    <div className="w-full">
      {step > 1 ? (
        /* 2FA & Recovery Verification Surface */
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
                setStep(1);
                setError("");
                setTurnstileToken("");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Girişe geri dön</span>
            </button>

            <div className="flex items-center gap-3.5 pt-1">
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  {step === 2 ? "İki Faktörlü Doğrulama" : "Kurtarma Kodu"}
                </h1>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  {step === 2
                    ? "Doğrulayıcı uygulamanızdaki 6 haneli kodu girin."
                    : "Sakladığınız acil durum kurtarma kodunu girin."}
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
              <span>{error}</span>
            </div>
          )}

          {step === 2 ? (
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
                onClick={() => handle2FASubmit()}
                disabled={loading || otpDigits.some((d) => !d)}
                className="w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Doğrula ve Giriş Yap</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep(3);
                    setError("");
                  }}
                  className="text-xs text-[var(--md-sys-color-primary)] hover:underline font-semibold cursor-pointer"
                >
                  Koda erişemiyor musun? Kurtarma kodu kullan
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handle2FASubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  Kurtarma Kodu
                </label>
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => {
                    setRecoveryCode(e.target.value);
                    setError("");
                  }}
                  placeholder="Örn: 8X4B-91ZA"
                  className={`${INPUT_CLASS} px-4 font-mono text-center tracking-widest uppercase`}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !recoveryCode.trim()}
                className="w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Kurtarma Kodu ile Giriş</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep(2);
                    setError("");
                  }}
                  className="text-xs text-[var(--md-sys-color-primary)] hover:underline font-semibold cursor-pointer"
                >
                  Geri dön: 6 haneli doğrulama kodunu kullan
                </button>
              </div>
            </form>
          )}
        </motion.div>
      ) : (
        /* Primary V90 Login Surface */
        <div className="space-y-5">
          {/* Segmented Auth Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
            <div className="relative py-2.5 text-center rounded-xl text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-xs border border-[var(--lg-border)]">
              Giriş Yap
            </div>
            <Link
              to="/register"
              className="py-2.5 text-center rounded-xl text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              Kayıt Ol
            </Link>
          </div>

          {/* Editorial Title Block */}
          <div className="space-y-1 px-0.5">
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-[-0.03em] leading-tight">
              Tekrar hoş geldin
            </h1>
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Genç Sosyal hesabına erişmek için bilgilerini gir.
            </p>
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
            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              {/* E-posta veya Kullanıcı Adı */}
              <div className="space-y-1.5">
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  E-posta veya kullanıcı adı
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="ornek@gencsosyal.com veya @kullanici"
                    className={`${INPUT_CLASS} pl-10 pr-4`}
                    required
                  />
                </div>
              </div>

              {/* Şifre */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                  >
                    Şifre
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline transition-colors"
                  >
                    Şifremi unuttum?
                  </Link>
                </div>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="••••••••••••"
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
              </div>

              {/* Beni Hatırla */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded-md accent-[var(--md-sys-color-primary)] cursor-pointer"
                  />
                  <span>Bu cihazda oturumumu açık tut</span>
                </label>
              </div>

              {/* Cloudflare Turnstile */}
              <div className="pt-0.5">
                <TurnstileWidget
                  ref={turnstileRef}
                  action="login"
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

              {/* Primary CTA */}
              <button
                type="submit"
                disabled={
                  loading || !identifier.trim() || !password || !turnstileToken
                }
                className="group w-full h-12 px-6 rounded-2xl liquid-glass-orb disabled:opacity-45 disabled:pointer-events-none font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.985]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Giriş Yapılıyor...</span>
                  </>
                ) : (
                  <>
                    <span>Giriş Yap</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            {/* Hairline Divider */}
            <div className="relative flex items-center py-0.5">
              <div className="grow border-t border-[var(--lg-border)]" />
              <span className="shrink mx-3 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                veya hızlı bağlantı
              </span>
              <div className="grow border-t border-[var(--lg-border)]" />
            </div>

            {/* Secondary Social Options */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  toast.info(
                    "Kurumsal e-posta veya kullanıcı adınızla doğrudan giriş yapabilirsiniz."
                  )
                }
                className="h-11 px-4 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span className="font-black text-sm text-rose-500">G</span>
                <span>Google</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  toast.info(
                    "GitHub hesabınızı giriş yaptıktan sonra Ayarlar bölümünden bağlayabilirsiniz."
                  )
                }
                className="h-11 px-4 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
                <span>GitHub</span>
              </button>
            </div>
          </div>

          {/* Subtle Understated Security Footnote */}
          <div className="flex items-center justify-center gap-2 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] px-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>
              Devam ederek{" "}
              <Link
                to="/terms"
                className="font-semibold text-[var(--md-sys-color-on-surface)] hover:underline"
              >
                Koşulları
              </Link>{" "}
              ve{" "}
              <Link
                to="/privacy"
                className="font-semibold text-[var(--md-sys-color-on-surface)] hover:underline"
              >
                Gizlilik Politikasını
              </Link>{" "}
              kabul edersin.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
