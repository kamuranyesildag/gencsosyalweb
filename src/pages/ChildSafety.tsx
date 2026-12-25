import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  Flag,
  Lock,
  Mail,
  CheckCircle2,
  Scale,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";

export function ChildSafety() {
  const navigate = useNavigate();

  useSEO({
    title: "Çocuk Güvenliği Standartları (Child Safety & CSAE Policy) | Genç Sosyal",
    description:
      "Genç Sosyal (com.gencsosyal.app) Çocuk Cinsel İstismarı ve Sömürüsüne (CSAE / CSAM) karşı sıfır tolerans standartları, uygulama içi bildirim mekanizmaları ve yasal iş birliği ilkeleri.",
    canonicalPath: "/child-safety",
    allowIndexing: true,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
              to="/terms"
              className="px-3 py-1.5 rounded-full border border-[var(--lg-border)] hover:bg-[var(--glass-tint-hover)]"
            >
              Kullanım Şartları
            </Link>
            <Link
              to="/delete-account"
              className="px-3 py-1.5 rounded-full border border-[var(--lg-border)] hover:bg-[var(--glass-tint-hover)]"
            >
              Hesap Silme
            </Link>
          </div>
        </div>

        {/* Hero Statement */}
        <div className="m3-card rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Genç Sosyal · Çocuk Güvenliği Standartları (CSAE / CSAM)</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Çocuk Güvenliği ve İstismarla Mücadele Standartları
          </h1>

          <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
            <strong>Genç Sosyal</strong> (<code className="font-mono text-xs">com.gencsosyal.app</code>),
            çocukların ve gençlerin güvenliğini en yüksek öncelik olarak kabul eder. Platformumuzda
            çocukların cinsel istismarı ve sömürüsüne (<strong>CSAE</strong>) veya çocuk cinsel
            istismar materyaline (<strong>CSAM</strong>) karşı <strong>kesin sıfır tolerans</strong>{" "}
            politikası uygulanır.
          </p>
        </div>

        {/* Core Policy Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="m3-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center">
                <ShieldAlert className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                1. CSAE ve CSAM&apos;a Karşı Sıfır Tolerans
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
              Çocuklara yönelik her türlü cinsel istismar, sömürü, grooming (çevrim içi tuzaklama),
              müstehcen yönlendirme, şantaj veya zararlı materyal paylaşımı kesinlikle yasaktır.
              Tespit edilen içerikler derhâl kaldırılır, ilgili hesaplar kalıcı olarak kapatılır ve
              cihaz/IP düzeyinde engellenir.
            </p>
          </div>

          <div className="m3-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                2. Yaş Sınırı ve Genç Koruma Varsayılanları
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
              Genç Sosyal <strong>15 yaş ve üzeri</strong> kullanıcılar içindir. 15 yaş altı
              hesap açılmasına izin verilmez. 15–18 yaş arası genç hesaplarda gizli profil,
              arama motoru indeksleme koruması, takip onayları ve yabancı kullanıcılardan gelen
              mesaj kısıtlamaları varsayılan olarak etkinleştirilir.
            </p>
          </div>

          <div className="m3-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Flag className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                3. Uygulama İçi Bildirim ve Engelleme
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
              Kullanıcılar uygulama ve web üzerinde her gönderiyi, yorumu ve kullanıcı profilini
              tek dokunuşla <strong>&ldquo;Bildir (Şikayet Et)&rdquo;</strong> menüsünden çocuk
              güvenliği (CSAE/CSAM) kategorisiyle moderasyon ekibine iletebilir ve şüpheli
              hesapları anında <strong>&ldquo;Engelle&rdquo;</strong> seçeneğiyle tamamen
              engelleyebilir.
            </p>
          </div>

          <div className="m3-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                4. Yasal Bildirim ve Yetkili Makamlarla İş Birliği
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
              CSAM veya çocuk istismarı şüphesi içeren tüm vakalar, ilgili kanıt kayıtları
              korunarak derhâl <strong>BTK İhbar Web</strong>, <strong>Emniyet Genel Müdürlüğü
              Siber Suçlarla Mücadele Daire Başkanlığı</strong> ve uluslararası bildirim ağları
              (<strong>NCMEC</strong>) ile paylaşılır.
            </p>
          </div>
        </div>

        {/* English Summary for International & Play Review Crawlers */}
        <div className="m3-card rounded-2xl p-6 sm:p-8 space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)]">
            Child Safety Standards Summary (English)
          </h2>
          <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
            <strong>Genç Sosyal</strong> (<code className="font-mono text-xs">com.gencsosyal.app</code>)
            maintains a strict <strong>zero-tolerance policy against Child Sexual Abuse and
            Exploitation (CSAE) and Child Sexual Abuse Material (CSAM)</strong>. Users under 15
            are not permitted; accounts aged 15–18 receive privacy-first minor defaults including
            private profiles, search-engine opt-out, and messaging restrictions. Every post,
            comment, and profile provides in-app reporting (including CSAE reporting) and instant
            user blocking. Confirmed violations result in immediate content removal, permanent
            account termination, and reporting to regional and international law enforcement
            authorities (including BTK / Turkish Cybercrime Division and NCMEC).
          </p>
        </div>

        {/* Designated Child Safety Point of Contact */}
        <div className="m3-card rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Çocuk Güvenliği İletişim Noktası (Point of Contact)
            </h2>
          </div>

          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            Çocuk güvenliği, CSAE/CSAM şüphesi veya acil moderasyon bildirimleri için güvenlik
            ekibimize 7/24 doğrudan ulaşabilirsiniz:
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="mailto:guvenlik@gencsosyal.com?subject=Child%20Safety%20%2F%20CSAE%20Report"
              className="lg-btn-primary inline-flex items-center gap-2 px-5 h-10 rounded-full text-sm font-semibold"
            >
              <Mail className="w-4 h-4" />
              <span>guvenlik@gencsosyal.com</span>
            </a>
            <a
              href="mailto:destek@gencsosyal.com"
              className="lg-btn-outline inline-flex items-center gap-2 px-5 h-10 rounded-full text-sm font-semibold"
            >
              <Mail className="w-4 h-4" />
              <span>destek@gencsosyal.com</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
