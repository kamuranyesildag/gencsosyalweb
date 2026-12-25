import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Mail,
  Lock,
  Smartphone,
  Globe,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { useAuthStore } from "../context/useAuth";
import { fetchApi } from "../lib/api";

export function DeleteAccount() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletedSuccess, setDeletedSuccess] = useState(false);

  useSEO({
    title: "Hesap ve Veri Silme (Account Deletion) | Genç Sosyal",
    description:
      "Genç Sosyal (com.gencsosyal.app) hesabınızı ve ilişkili kişisel verilerinizi Android uygulaması veya web üzerinden kalıcı olarak nasıl sileceğinizi öğrenin.",
    canonicalPath: "/delete-account",
    allowIndexing: true,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!confirmed) {
      setError("Devam etmek için kalıcı silme onay kutusunu işaretlemelisiniz.");
      return;
    }
    if (!password.trim()) {
      setError("Kimliğinizi doğrulamak için mevcut şifrenizi girin.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetchApi("/users/me/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || "Hesap silme işlemi tamamlanamadı.");
        setSubmitting(false);
        return;
      }
      setDeletedSuccess(true);
      await Promise.resolve(logout()).catch(() => {});
    } catch {
      setError("Sunucuya bağlanırken bir hata oluştu. Lütfen tekrar deneyin.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-[var(--md-sys-color-on-surface)] py-8 sm:py-12 px-4 transition-colors">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="m3-card rounded-2xl p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Geri Dön</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <Link
              to="/privacy"
              className="px-3 py-1.5 rounded-full border border-[var(--lg-border)] hover:bg-[var(--glass-tint-hover)]"
            >
              Gizlilik Politikası
            </Link>
            <Link
              to="/child-safety"
              className="px-3 py-1.5 rounded-full border border-[var(--lg-border)] hover:bg-[var(--glass-tint-hover)]"
            >
              Çocuk Güvenliği
            </Link>
            <Link
              to="/kvkk"
              className="px-3 py-1.5 rounded-full border border-[var(--lg-border)] hover:bg-[var(--glass-tint-hover)]"
            >
              KVKK
            </Link>
          </div>
        </div>

        {/* Hero Card */}
        <div className="m3-card rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-semibold">
            <Trash2 className="w-3.5 h-3.5" />
            <span>Genç Sosyal · Hesap ve Veri Silme Talebi</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Genç Sosyal Hesabını ve Verilerini Kalıcı Olarak Sil
          </h1>

          <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
            Genç Sosyal (<code className="font-mono text-xs">com.gencsosyal.app</code>)
            kullanıcıları hesaplarını ve kişisel verilerini diledikleri zaman hem Android/Linux
            uygulaması içinden hem de bu web sayfası üzerinden doğrudan kalıcı olarak
            silebilirler.
          </p>
        </div>

        {/* Direct Self-Service Deletion Box */}
        <div className="m3-card rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)]">
              Web Üzerinden Doğrudan Hesap Silme
            </h2>
          </div>

          {deletedSuccess ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-start gap-3 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Hesabınız kalıcı olarak silindi.</p>
                <p className="mt-1 opacity-90">
                  Profiliniz, paylaşımlarınız ve tüm aktif oturumlarınız sistemden kaldırıldı.
                </p>
              </div>
            </div>
          ) : isAuthenticated && user ? (
            <form onSubmit={handleDeleteAccount} className="space-y-4 max-w-lg">
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                Şu anda <strong className="text-[var(--md-sys-color-on-surface)]">@{user.username}</strong>{" "}
                hesabıyla oturum açtınız. Onayladığınızda hesabınız kalıcı olarak silinir ve bu
                işlem geri alınamaz.
              </p>

              <div className="space-y-1.5">
                <label
                  htmlFor="delete-account-password"
                  className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  Mevcut Şifreniz
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="delete-account-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mevcut şifrenizi girin"
                    autoComplete="current-password"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-red-500/40"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-1 rounded border-[var(--lg-border)]"
                />
                <span>
                  Hesabımın, profil bilgilerimin, gönderilerimin, yorumlarımın ve mesajlarımın
                  kalıcı olarak silineceğini anlıyorum ve onaylıyorum.
                </span>
              </label>

              {error && (
                <p className="text-xs sm:text-sm font-medium text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{submitting ? "Siliniyor..." : "Hesabımı Kalıcı Olarak Sil"}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                Web üzerinden anında hesap silmek için önce hesabınıza giriş yapın, ardından
                bu sayfadan veya <strong>Ayarlar &gt; Güvenlik &gt; Hesabı Sil</strong>{" "}
                bölümünden işleminizi tek adımda tamamlayın.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="lg-btn-primary inline-flex items-center justify-center gap-2 px-5 h-10 rounded-full text-sm font-semibold"
                >
                  <span>Giriş Yap ve Hesabı Sil</span>
                </Link>
                <a
                  href="mailto:destek@gencsosyal.com?subject=Gen%C3%A7%20Sosyal%20Hesap%20Silme%20Talebi"
                  className="lg-btn-outline inline-flex items-center justify-center gap-2 px-5 h-10 rounded-full text-sm font-semibold"
                >
                  <Mail className="w-4 h-4" />
                  <span>destek@gencsosyal.com</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Step-by-Step Guide (Mobile & Web) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="m3-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center">
                <Smartphone className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Android / Mobil Uygulama İçinden Silme
              </h2>
            </div>
            <ol className="list-decimal list-inside space-y-2 text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              <li>Genç Sosyal uygulamasını açın ve hesabınıza giriş yapın.</li>
              <li>Sağ alttan <strong>Profil</strong> sekmesine, ardından üstteki <strong>Ayarlar</strong> simgesine dokunun.</li>
              <li><strong>Güvenlik</strong> sekmesine geçin ve en alttaki <strong>Hesabımı Kalıcı Olarak Sil</strong> butonuna dokunun.</li>
              <li>Mevcut şifrenizi girip onayladığınızda hesabınız derhâl silinir.</li>
            </ol>
          </div>

          <div className="m3-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Globe className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Erişiminiz Yoksa E-posta ile Talep
              </h2>
            </div>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Hesabınıza giriş yapamıyorsanız, hesabınıza kayıtlı e-posta adresinden{" "}
              <a
                href="mailto:destek@gencsosyal.com"
                className="font-semibold text-[var(--md-sys-color-primary)] hover:underline"
              >
                destek@gencsosyal.com
              </a>{" "}
              adresine kullanıcı adınızla birlikte <strong>&ldquo;Hesap Silme Talebi&rdquo;</strong>{" "}
              gönderin. Kimlik doğrulamasının ardından talebiniz en geç 7 iş günü içinde
              (KVKK yasal süresi en fazla 30 gün) sonuçlandırılır.
            </p>
          </div>
        </div>

        {/* Data Deletion vs Legal Retention Table */}
        <div className="m3-card rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0" />
            <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Silinen ve Yasal Olarak Saklanan Veri Kategorileri
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-2">
              <p className="font-bold text-[var(--md-sys-color-on-surface)]">
                Derhâl ve Kalıcı Olarak Silinen Veriler
              </p>
              <ul className="list-disc list-inside space-y-1 text-[var(--md-sys-color-on-surface-variant)]">
                <li>Hesap kimlik bilgileri, e-posta adresi, parola özeti ve 2FA anahtarları</li>
                <li>Profil bilgileri, biyografi, avatar ve kapak görselleri</li>
                <li>Gönderiler, hikâyeler, yorumlar, beğeniler, yer imleri ve projeler</li>
                <li>Direkt mesajlar, grup sohbet üyelikleri ve bildirim kayıtları</li>
                <li>Aktif oturum belirteçleri (refresh token) ve bildirim (FCM) jetonları</li>
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-2">
              <p className="font-bold text-[var(--md-sys-color-on-surface)]">
                Yasal Yükümlülük Kapsamında Saklanan Kayıtlar
              </p>
              <ul className="list-disc list-inside space-y-1 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  5651 sayılı Kanun ve 6698 sayılı KVKK gereğince yalnızca yasal olarak
                  zorunlu güvenlik/erişim denetim kayıtları (anonimleştirilmiş veya salt
                  denetim amaçlı) mevzuatta öngörülen azami süre boyunca saklanır ve süre
                  dolduğunda otomatik imha edilir.
                </li>
                <li>
                  Ödeme/abonelik verisi işlenmez (Genç Sosyal tamamen ücretsizdir).
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
