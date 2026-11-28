import React, { useState } from 'react';
import { Link } from 'react-router';
import { Mail, ArrowRight, ArrowLeft, MailCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useSEO } from '../hooks/useSEO';

export function ForgotPassword() {
  useSEO({
    allowIndexing: false,
    title: "Şifremi Unuttum | Genç Sosyal",
    description: "Şifrenizi sıfırlamak için kayıtlı e-posta adresinizi girin.",
    canonicalPath: "/forgot-password"
  });

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || 'İşlem gerçekleştirilemedi.');
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Şifre sıfırlama talebi iletilemedi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      {success ? (
        <div className="m3-card rounded-[28px] p-6 sm:p-8 space-y-6 text-center">
          <div className="mx-auto flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <MailCheck className="w-7 h-7" />
          </div>

          <div>
            <h1 className="text-2xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
              Talimatlar Gönderildi
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-2 leading-relaxed">
              Bu e-posta adresiyle (<strong className="text-[var(--md-sys-color-on-surface)]">{email}</strong>) ilişkili bir hesap varsa, şifre sıfırlama bağlantısı gönderilmiştir. Lütfen gelen kutunuzu ve spam klasörünüzü kontrol edin.
            </p>
          </div>

          <div className="pt-2">
            <Link
              to="/login"
              className="w-full py-3.5 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Giriş Yapmaya Dön</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="m3-card rounded-[28px] p-6 sm:p-8 space-y-6">
          <div className="text-left">
            <h1 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
              Şifreni mi unuttun?
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1.5 leading-relaxed">
              E-posta adresini gir. Hesabına yeniden erişmen için gereken adımları gönderelim.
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

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label 
                htmlFor="forgot-email" 
                className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
              >
                Kayıtlı E-posta Adresi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
                  placeholder="ornek@gencsosyal.com"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl border border-transparent focus:border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] text-sm focus:outline-none transition-all"
                  required
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading || !email.trim()}
                className="w-full py-3.5 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 disabled:opacity-50 text-[var(--md-sys-color-on-primary)] font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gönderiliyor...</span>
                  </>
                ) : (
                  <>
                    <span>Şifre Sıfırlama Bağlantısı Gönder</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-[var(--md-sys-color-outline-variant)] text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--md-sys-color-primary)] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Giriş yapmaya dön</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
