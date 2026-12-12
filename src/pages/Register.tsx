import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Mail, 
  Lock, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Eye, 
  EyeOff, 
  AlertCircle, 
  Loader2, 
  CheckCircle2, 
  X, 
  RotateCw,
  KeyRound,
  Calendar,
  Shield
} from 'lucide-react';
import { useAuthStore } from '../context/useAuth';
import { useThemeStore } from '../context/useTheme';
import { useSEO } from '../hooks/useSEO';
import { TurnstileWidget, type TurnstileWidgetHandle } from '../components/auth/TurnstileWidget';
import { Avatar } from '../components/ui/Avatar';

export function Register() {
  useSEO({
    allowIndexing: false,
    title: "Kayıt Ol | Genç Sosyal",
    description: "Genç Sosyal'e katılın, projelerinizi paylaşın, topluluklara katılın ve üretmeye devam edin.",
    canonicalPath: "/register"
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Mode: "form" or "otp"
  const [mode, setMode] = useState<"form" | "otp">("form");

  // Referral code captured from ?ref=CODE
  const [referralCode, setReferralCode] = useState<string>(() => {
    const paramRef = searchParams.get('ref')?.trim().toUpperCase() || '';
    if (paramRef) {
      try {
        sessionStorage.setItem('gencsosyal_ref_code', paramRef);
      } catch {}
      return paramRef;
    }
    try {
      return sessionStorage.getItem('gencsosyal_ref_code') || '';
    } catch {
      return '';
    }
  });
  const [inviterPreview, setInviterPreview] = useState<{
    username: string;
    displayName: string;
    avatarUrl: string | null;
  } | null>(null);

  // Form Fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [birthDate, setBirthDate] = useState('');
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
      isAdult: age >= 18
    };
  };
  const ageInfo = getAgeInfo();

  // Username validation state
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [usernameMessage, setUsernameMessage] = useState('');
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // OTP Verification state
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Submission state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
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
        const res = await fetch(`/api/v1/auth/check-username?username=${encodeURIComponent(cleanUser)}`);
        const json = await res.json();
        if (json.success) {
          if (json.data.available) {
            setUsernameStatus("available");
            setUsernameMessage("Bu kullanıcı adı kullanılabilir.");
          } else {
            setUsernameStatus("taken");
            setUsernameMessage(json.data.reason || "Bu kullanıcı adı zaten alınmış.");
          }
        } else {
          setUsernameStatus("invalid");
          setUsernameMessage(json.error?.message || "Geçersiz format.");
        }
      } catch (err) {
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
    if (!password) return { level: 0, text: "" };
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    if (score <= 1) return { level: 1, text: "Zayıf", color: "bg-amber-500 text-amber-600" };
    if (score <= 3) return { level: 2, text: "Orta", color: "bg-blue-500 text-blue-600" };
    return { level: 3, text: "Güçlü", color: "bg-emerald-500 text-emerald-600" };
  };

  const strength = getPasswordStrength();

  // Step 1: Send registration OTP
  const handleInitiateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    // Validations
    if (!displayName.trim() || displayName.trim().length < 2) {
      setError('Lütfen adınızı ve soyadınızı eksiksiz girin.');
      return;
    }

    if (usernameStatus === "taken" || usernameStatus === "invalid") {
      setError('Lütfen geçerli ve boşta olan bir kullanıcı adı seçin.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }

    if (password.length < 8) {
      setError('Şifre en az 8 karakter olmalıdır.');
      return;
    }

    if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Şifre en az bir büyük harf, bir küçük harf ve bir rakam içermelidir.');
      return;
    }

    if (password !== passwordConfirm) {
      setError('Şifreler birbiriyle eşleşmiyor.');
      return;
    }

    if (!termsAccepted) {
      setError('Devam etmek için kullanım koşullarını ve gizlilik politikasını kabul etmelisiniz.');
      return;
    }

    if (!turnstileToken) {
      setError('Lütfen güvenlik doğrulamasını tamamlayın.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/register/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        throw new Error(data?.error?.message || 'Kayıt işlemi başlatılamadı.');
      }

      setCooldown(data?.data?.cooldownSeconds || 60);
      setOtpDigits(['', '', '', '', '', '']);
      setMode("otp");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Kayıt talebi gönderilirken bir sorun oluştu.';
      setError(message || 'Kayıt talebi gönderilirken bir sorun oluştu.');
    } finally {
      setTurnstileToken('');
      turnstileRef.current?.reset();
      setLoading(false);
    }
  };

  // Step 2: Verify OTP and finalize registration
  const handleVerifyOtp = async (codeToVerify?: string) => {
    if (loading) return;
    const finalCode = codeToVerify || otpDigits.join('');

    if (finalCode.length !== 6) {
      setError('Lütfen 6 haneli doğrulama kodunu eksiksiz girin.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/v1/auth/register/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          birthDate,
          referralCode: referralCode.trim() || undefined,
          otp: finalCode
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || 'Doğrulama kodu hatalı veya süresi dolmuş.');
      }

      try {
        sessionStorage.removeItem('gencsosyal_ref_code');
      } catch {}

      // Save token and authenticate
      if (data?.data?.accessToken) {
        useAuthStore.getState().setAuth(data.data.user, data.data.accessToken, data.data.refreshToken);
        navigate('/onboarding', { state: { fromRegister: true }, replace: true });
      } else {
        navigate('/login', { state: { fromRegister: true } });
      }
    } catch (err: any) {
      setError(err.message || 'Hesap oluşturulurken bir hata oluştu.');
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setError('');
    setResending(true);

    try {
      const res = await fetch('/api/v1/auth/register/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          displayName: displayName.trim()
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || 'Doğrulama kodu yeniden gönderilemedi.');
      }

      setCooldown(data?.data?.cooldownSeconds || 60);
      setOtpDigits(['', '', '', '', '', '']);
      otpInputRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || 'Kod yeniden gönderilemedi.');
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
    setError('');

    if (char && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
    if (next.every(d => d !== '') && next.length === 6) {
      setTimeout(() => handleVerifyOtp(next.join('')), 50);
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handlePasteDigits = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const paste = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(paste)) {
      const split = paste.split('');
      setOtpDigits(split);
      otpInputRefs.current[5]?.focus();
      setTimeout(() => handleVerifyOtp(paste), 50);
    }
  };

  return (
    <div className="w-full">
      {mode === "otp" ? (
        /* OTP Verification Mode */
        <div className="m3-card rounded-[28px] p-6 sm:p-7 space-y-6">
          <div className="text-left">
            <button
              type="button"
              onClick={() => { setMode("form"); setError(''); setTurnstileToken(''); }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] mb-4 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Bilgileri Düzenle</span>
            </button>
            <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center mb-3">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
              E-postanı Doğrula
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
              <strong className="text-[var(--md-sys-color-on-surface)] font-semibold">{email}</strong> adresine 6 haneli bir güvenlik kodu gönderdik.
            </p>
          </div>

          {error && (
            <div 
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 text-xs sm:text-sm flex items-start gap-2.5 animate-in fade-in duration-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          <div className="space-y-5">
            <div className="flex justify-between gap-2" onPaste={handlePasteDigits}>
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => { otpInputRefs.current[idx] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="w-12 h-14 text-center text-xl font-bold rounded-2xl border border-transparent focus:border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] focus:outline-none transition-all"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleVerifyOtp()}
              disabled={loading || otpDigits.some(d => !d)}
              className="w-full py-3.5 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 disabled:opacity-50 text-[var(--md-sys-color-on-primary)] font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Hesap Oluşturuluyor...</span>
                </>
              ) : (
                <>
                  <span>Doğrula ve Başla</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-between pt-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span>Kod ulaşmadı mı?</span>
              {cooldown > 0 ? (
                <span className="font-semibold">
                  {cooldown} saniye sonra tekrar iste
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="font-bold text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {resending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCw className="w-3.5 h-3.5" />}
                  <span>Kodu Yeniden Gönder</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Primary Registration Form */
        <div className="space-y-5">
          <div className="text-left">
            <h1 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
              Genç Sosyal'e katıl
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1.5">
              Projelerini paylaş, topluluklara katıl ve üretmeye devam et.
            </p>
          </div>

          {inviterPreview && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-primary)]/30">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  url={inviterPreview.avatarUrl}
                  name={inviterPreview.displayName}
                  size="sm"
                  className="w-9 h-9 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    {inviterPreview.displayName} seni Genç Sosyal&apos;e davet etti
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    @{inviterPreview.username} · Davet kodu: {referralCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReferralCode('');
                  setInviterPreview(null);
                  try {
                    sessionStorage.removeItem('gencsosyal_ref_code');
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
              className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 text-xs sm:text-sm flex items-start gap-2.5 animate-in fade-in duration-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          <div className="m3-card rounded-[28px] p-5 sm:p-6">
            <form onSubmit={handleInitiateRegister} className="space-y-4" noValidate>
              {/* Görünen Ad */}
              <div>
                <label 
                  htmlFor="register-displayname" 
                  className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
                >
                  Ad Soyad
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <input
                    id="register-displayname"
                    type="text"
                    value={displayName}
                    onChange={(e) => { setDisplayName(e.target.value); if (error) setError(''); }}
                    placeholder="Örn: Deniz Yılmaz"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-transparent focus:border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] text-sm focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              {/* Kullanıcı Adı */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label 
                    htmlFor="register-username" 
                    className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider"
                  >
                    Kullanıcı Adı
                  </label>
                  {usernameStatus === "checking" && (
                    <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Kontrol ediliyor...
                    </span>
                  )}
                  {usernameStatus === "available" && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Kullanılabilir
                    </span>
                  )}
                  {usernameStatus === "taken" && (
                    <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <X className="w-3 h-3" /> Zaten alınmış
                    </span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] font-bold text-sm">
                    @
                  </div>
                  <input
                    id="register-username"
                    type="text"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); if (error) setError(''); }}
                    placeholder="kullaniciadi"
                    className={`w-full pl-9 pr-4 py-3 rounded-2xl border bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] text-sm focus:outline-none transition-all ${
                      usernameStatus === 'available'
                        ? 'border-emerald-500/70'
                        : usernameStatus === 'taken'
                        ? 'border-rose-500/70'
                        : 'border-transparent focus:border-[var(--md-sys-color-primary)]'
                    }`}
                    required
                  />
                </div>
                {usernameMessage && usernameStatus !== 'available' && usernameStatus !== 'checking' && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{usernameMessage}</p>
                )}
              </div>

              {/* E-posta */}
              <div>
                <label 
                  htmlFor="register-email" 
                  className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
                >
                  E-posta Adresi
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
                    placeholder="ornek@gencsosyal.com"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-transparent focus:border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] text-sm focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              {/* Doğum Tarihi */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label 
                    htmlFor="register-birthdate" 
                    className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider"
                  >
                    Doğum Tarihi <span className="text-[11px] font-normal lowercase opacity-75">(isteğe bağlı)</span>
                  </label>
                  {ageInfo && (
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      ageInfo.isUnder15 
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' 
                        : ageInfo.isMinor 
                        ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]' 
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    }`}>
                      {ageInfo.age} Yaşında {ageInfo.isUnder15 ? '• Korumalı Mod' : ageInfo.isMinor ? '• 15-18 Genç Hesabı' : '• Yetişkin'}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <input
                    id="register-birthdate"
                    type="date"
                    max={new Date().toISOString().split("T")[0]}
                    value={birthDate}
                    onChange={(e) => { setBirthDate(e.target.value); if (error) setError(''); }}
                    className={`w-full pl-10 pr-4 py-3 rounded-2xl border bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] text-sm focus:outline-none transition-all ${
                      ageInfo?.isUnder15
                        ? 'border-amber-400'
                        : ageInfo?.isMinor
                        ? 'border-[var(--md-sys-color-primary)]'
                        : 'border-transparent focus:border-[var(--md-sys-color-primary)]'
                    }`}
                  />
                </div>

                {ageInfo?.isUnder15 && (
                  <div className="mt-2 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                    <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                      <span className="font-bold">Korumalı Genç Modu:</span> Hesabınız gizlilik korumaları, mesaj güvenliği ve içerik kalkanı devrede olarak güvenle açılacaktır.
                    </div>
                  </div>
                )}

                {ageInfo?.isMinor && (
                  <div className="mt-2 p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-outline-variant)] flex items-start gap-2 text-xs text-[var(--md-sys-color-on-surface)]">
                    <Shield className="w-4 h-4 shrink-0 mt-0.5 text-[var(--md-sys-color-primary)]" />
                    <div>
                      <span className="font-bold">Ayrıştırılmış Hizmet Koruması:</span> Hesabınız yönetmelik gereği varsayılan olarak gizli profil, yabancılardan doğrudan mesaj kısıtlaması ve içerik korumasıyla oluşturulacaktır.
                    </div>
                  </div>
                )}
              </div>

              {/* Şifre */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label 
                    htmlFor="register-password" 
                    className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider"
                  >
                    Şifre
                  </label>
                  {password && (
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full bg-transparent ${strength.color}`}>
                      {strength.text}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
                    placeholder="En az 8 karakter"
                    className="w-full pl-10 pr-11 py-3 rounded-2xl border border-transparent focus:border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] text-sm focus:outline-none transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer focus-visible:outline-none"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Şifre Tekrar */}
              <div>
                <label 
                  htmlFor="register-password-confirm" 
                  className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
                >
                  Şifre Tekrar
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="register-password-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={passwordConfirm}
                    onChange={(e) => { setPasswordConfirm(e.target.value); if (error) setError(''); }}
                    placeholder="Şifrenizi tekrar yazın"
                    className={`w-full pl-10 pr-4 py-3 rounded-2xl border bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] text-sm focus:outline-none transition-all ${
                      passwordConfirm && password === passwordConfirm
                        ? 'border-emerald-500/70'
                        : passwordConfirm && password !== passwordConfirm
                        ? 'border-rose-500/70'
                        : 'border-transparent focus:border-[var(--md-sys-color-primary)]'
                    }`}
                    required
                  />
                </div>
              </div>

              {/* Kullanım Şartları ve KVKK Onayı */}
              <div className="pt-1">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => { setTermsAccepted(e.target.checked); if (error) setError(''); }}
                    className="mt-1 w-4 h-4 rounded text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-outline)] focus:ring-[var(--md-sys-color-primary)] focus:ring-offset-0 cursor-pointer"
                  />
                  <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    <Link to="/terms" target="_blank" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                      Kullanım Şartları
                    </Link>
                    &apos;nı,{' '}
                    <Link to="/privacy" target="_blank" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                      Gizlilik Politikası
                    </Link>
                    &apos;nı ve{' '}
                    <Link to="/kvkk" target="_blank" className="text-[var(--md-sys-color-primary)] font-semibold hover:underline">
                      KVKK Aydınlatma Metni
                    </Link>
                    &apos;ni okudum, kabul ediyorum.
                  </span>
                </label>
              </div>

              {/* Cloudflare Turnstile Bot Koruması */}
              <div className="pt-1">
                <TurnstileWidget
                  ref={turnstileRef}
                  action="register"
                  theme={actualTheme}
                  language="tr"
                  onVerify={(token) => {
                    setTurnstileToken(token);
                    if (error) setError('');
                  }}
                  onExpire={() => setTurnstileToken('')}
                  onError={() => setTurnstileToken('')}
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={
                    loading ||
                    !termsAccepted ||
                    usernameStatus === "taken" ||
                    usernameStatus === "invalid" ||
                    !turnstileToken
                  }
                  className="w-full py-3.5 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 disabled:opacity-50 text-[var(--md-sys-color-on-primary)] font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Kod Gönderiliyor...</span>
                    </>
                  ) : (
                    <>
                      <span>Devam Et</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Switch to Login */}
          <div className="pt-2 text-center">
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Zaten bir hesabın var mı?{' '}
              <Link 
                to="/login" 
                className="font-bold text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-1"
              >
                Giriş Yap
              </Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
