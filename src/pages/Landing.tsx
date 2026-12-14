import React, { useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  Menu,
  Moon,
  Sun,
  X,
  Check,
  ShieldCheck,
  Clock,
  Copy,
  Terminal,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { useThemeStore } from "../context/useTheme";
import { useAuthStore } from "../context/useAuth";
import {
  ANDROID_APK_URL,
  LINUX_DEB_URL,
  LINUX_TAR_URL,
  LINUX_PACKAGES,
  type LinuxPackageOption,
} from "../constants/appDownloads";

function AndroidLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.523 15.341a1.003 1.003 0 0 1-1.002-1.002c0-.553.45-1.002 1.002-1.002.553 0 1.002.45 1.002 1.002a1.003 1.003 0 0 1-1.002 1.002m-11.046 0a1.003 1.003 0 0 1-1.002-1.002c0-.553.45-1.002 1.002-1.002.553 0 1.002.45 1.002 1.002a1.003 1.003 0 0 1-1.002 1.002m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152L17.136 8.95C15.612 8.255 13.868 7.868 12 7.868s-3.612.387-5.136 1.082L4.841 5.446a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.185.344 14.659 0 18.76h24c-.344-4.101-2.688-7.575-6.118-9.439" />
    </svg>
  );
}

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.33c.67-.81 1.12-1.94 1-3.07-.96.04-2.13.64-2.82 1.45-.61.7-.115 1.85-.99 2.96 1.07.08 2.15-.53 2.81-1.34" />
    </svg>
  );
}

function WindowsLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M3 5.557 10.354 4.5v7.078H3V5.557Zm0 12.886 7.354 1.057v-7.022H3v5.965Zm8.163 1.174L21 21v-8.522h-9.837v7.139Zm0-15.234v7.195H21V3l-9.837 1.383Z" />
    </svg>
  );
}

function LinuxLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="m7 15 3-3-3-3" />
      <path d="M13 15h4" />
    </svg>
  );
}

interface ImageFrameProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  fallbackCaption: string;
  className?: string;
}

function EditorialImageFrame({
  src,
  alt,
  fallbackTitle,
  fallbackCaption,
  className = "",
}: ImageFrameProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full flex flex-col justify-end p-8 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white ${className}`}
      >
        <p className="text-lg font-semibold tracking-tight">{fallbackTitle}</p>
        <p className="text-sm text-slate-300 mt-1">{fallbackCaption}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

export function Landing() {
  useSEO({
    title: "Genç Sosyal — Genç Üretici, Proje ve Topluluk Ağı",
    description:
      "Genç yazılımcıların, tasarımcıların ve TEKNOFEST takımlarının projelerini sergilediği, ekip kurduğu ve birlikte ürettiği ücretsiz yerli sosyal ağ. Android APK uygulamasını hemen indir.",
    canonicalPath: "/",
    allowIndexing: true,
  });

  const { actualTheme, toggleTheme } = useThemeStore();
  const { isAuthenticated } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedUpcoming, setSelectedUpcoming] = useState<string | null>(null);
  const [apkDownloadStarted, setApkDownloadStarted] = useState(false);
  const [selectedLinuxPkg, setSelectedLinuxPkg] =
    useState<LinuxPackageOption["id"]>("deb");
  const [linuxDownloadStarted, setLinuxDownloadStarted] = useState<string | null>(
    null
  );
  const [copiedLinuxCmd, setCopiedLinuxCmd] = useState<string | null>(null);

  const activeLinuxPackage =
    LINUX_PACKAGES.find((p) => p.id === selectedLinuxPkg) || LINUX_PACKAGES[0];

  const handleCopyLinuxCommand = async (pkg: LinuxPackageOption) => {
    try {
      await navigator.clipboard.writeText(pkg.installCommand);
      setCopiedLinuxCmd(pkg.id);
      window.setTimeout(() => {
        setCopiedLinuxCmd((prev) => (prev === pkg.id ? null : prev));
      }, 2200);
    } catch {}
  };

  const faqs = [
    {
      q: "Genç Sosyal kimler için tasarlandı?",
      a: "Lise ve üniversite öğrencileri, genç yazılımcılar, donanım geliştiricileri, tasarımcılar ve TEKNOFEST yarışma ekipleri için kuruldu. 15 yaş ve üzeri üretmeye meraklı herkes ücretsiz katılabilir.",
    },
    {
      q: "Android uygulamasını nasıl kurabilirim?",
      a: "Sayfadaki 'Android APK İndir' butonuna tıklayarak resmi genc-sosyal.apk paketini cihazına indir. İndirme tamamlandığında dosyayı açıp Android'in 'Bilinmeyen kaynaklardan uygulama yükleme' iznini onaylayarak kurulumu birkaç saniyede tamamlayabilirsin.",
    },
    {
      q: "Linux, App Store ve Windows sürümleri nasıl kurulur?",
      a: "Linux masaüstü uygulamamız yayında: Ubuntu, Debian, Linux Mint, Pop!_OS ve Pardus için .deb (8.7 MB), Arch, Fedora, openSUSE ve diğer tüm dağıtımlar için .tar.gz (11 MB) paketini tek komutla kurabilirsin. iOS App Store ve Windows sürümlerimiz ise çok yakında indirmeye açılacak.",
    },
    {
      q: "Platform tamamen ücretsiz ve güvenli mi?",
      a: "Evet. Genç Sosyal tamamen ücretsizdir, ödeme duvarı veya reklam takibi içermez. Tüm veriler 6698 sayılı KVKK standartlarına uygun biçimde korunur ve üçüncü taraflarla paylaşılmaz.",
    },
    {
      q: "Okul kulübüm veya TEKNOFEST takımım için alan açabilir miyim?",
      a: "Evet. Takımlar bölümünden yazılım, elektronik, mekanik ve sunum rollerinde ücretsiz ilan açabilir; Topluluklar alanında okul kulübünü veya yarışma grubunu organize edebilirsin.",
    },
  ];

  const upcomingPlatforms = [
    {
      id: "ios",
      name: "App Store",
      status: "Çok yakında",
      detail: "iPhone ve iPad uygulaması mağaza incelemesine hazırlanıyor.",
      icon: AppleLogo,
    },
    {
      id: "windows",
      name: "Windows",
      status: "Yakında",
      detail: "Windows 10 ve 11 için yerel masaüstü kurulum paketi hazırlanıyor.",
      icon: WindowsLogo,
    },
  ];

  return (
    <div className="min-h-screen w-full bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] selection:bg-[var(--md-sys-color-primary)] selection:text-[var(--md-sys-color-on-primary)] transition-colors overflow-x-clip">
      {/* 1. TOP BAR — STRICT 3-ZONE CONTRACT */}
      <header className="sticky top-0 z-50 w-full bg-[var(--md-sys-color-surface)]/92 backdrop-blur-md border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <Link
            to={isAuthenticated ? "/feed" : "/"}
            className="text-lg font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] rounded-md"
          >
            Genç Sosyal
          </Link>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav
            aria-label="Ana gezinme"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]"
          >
            <a
              href="#uygulama"
              className="hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Uygulamayı İndir
            </a>
            <a
              href="#ozellikler"
              className="hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Özellikler
            </a>
            <Link
              to="/projects"
              className="hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Projeler
            </Link>
            <Link
              to="/teknofest"
              className="hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              TEKNOFEST
            </Link>
            <Link
              to="/ai"
              className="hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Genç AI
            </Link>
          </nav>

          {/* Zone 3: Single primary action (+ mobile menu trigger on small screens) */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={isAuthenticated ? "/feed" : "/register"}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-92 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--md-sys-color-primary)]"
            >
              {isAuthenticated ? "Akışa Dön" : "Ücretsiz Katıl"}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Menüyü kapat" : "Menüyü aç"}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-11 h-11 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] px-4 py-4 space-y-2">
            <nav className="flex flex-col space-y-1 text-sm font-medium">
              <a
                href="#uygulama"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                Uygulamayı İndir
              </a>
              <a
                href="#ozellikler"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                Özellikler
              </a>
              <Link
                to="/feed"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                Canlı Akış
              </Link>
              <Link
                to="/projects"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                Projeler
              </Link>
              <Link
                to="/teknofest"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                TEKNOFEST
              </Link>
              <Link
                to="/ai"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                Genç AI
              </Link>
            </nav>

            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex items-center gap-2.5">
              <Link
                to={isAuthenticated ? "/feed" : "/register"}
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center px-4 py-3 rounded-xl text-sm font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] whitespace-nowrap"
              >
                {isAuthenticated ? "Akışa Dön" : "Ücretsiz Katıl"}
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 rounded-xl text-sm font-semibold border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] whitespace-nowrap"
                >
                  Giriş Yap
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* 2. HERO SECTION — SPLIT EDITORIAL PROPOSITION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 lg:pt-20 pb-12 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Proposition Column */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                Türkiye&apos;nin Genç Üretici Ağı
                <span className="mx-2" aria-hidden="true">·</span>
                Tamamen Ücretsiz
                <span className="mx-2" aria-hidden="true">·</span>
                KVKK Uyumlu
              </p>

              <h1
                className="font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)] leading-[1.06]"
                style={{ fontSize: "clamp(2.25rem, 4.2vw, 3.75rem)" }}
              >
                Üreten gençlerin ortak buluşma noktası.
              </h1>

              <p className="text-[15.5px] sm:text-base lg:text-[17px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-xl">
                Yazılım ve donanım projelerini vitrine çıkar, TEKNOFEST ve okul kulübü
                ekiplerine katıl, Genç AI ile araştırmalarını hızlandır ve reklamsız bir
                akışta fikirlerini paylaş.
              </p>

              {/* Action Row — 1 Primary CTA + Clean Secondary Paths */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={isAuthenticated ? "/feed" : "/register"}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm sm:text-[15px] font-semibold hover:opacity-92 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--md-sys-color-primary)]"
                >
                  <span>{isAuthenticated ? "Akışa Geç" : "Ücretsiz Hesap Oluştur"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <a
                  href={ANDROID_APK_URL}
                  download="genc-sosyal.apk"
                  onClick={() => setApkDownloadStarted(true)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-sm sm:text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <AndroidLogo className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Android APK İndir</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                  >
                    Zaten hesabın var mı? Giriş Yap
                  </Link>
                )}
                <Link
                  to="/feed"
                  className="font-medium hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Canlı Akışa Göz At</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Dominant Focal Visual (16:9 Editorial Photograph) */}
            <div className="lg:col-span-6">
              <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)]">
                <EditorialImageFrame
                  src="/images/landing/hero.jpg"
                  alt="Genç yazılımcılar ve öğrenciler bir tasarım masasında ortak proje geliştiriyor"
                  fallbackTitle="Genç Sosyal Üretici Ağı"
                  fallbackCaption="Projeler, takımlar ve topluluklar tek platformda."
                />
              </div>
            </div>
          </div>

          {/* 4-COLUMN PLATFORM FACTS STRIP (FULL-WIDTH ROW BELOW HERO SPLIT) */}
          <div className="mt-12 lg:mt-16 pt-8 border-t border-[var(--md-sys-color-outline-variant)] grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--md-sys-color-on-surface)]">
                0 TL
              </p>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Kalıcı ücretsiz üyelik ve proje vitrini
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--md-sys-color-on-surface)]">
                81 İl
              </p>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Türkiye genelinde lise ve üniversite toplulukları
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--md-sys-color-on-surface)]">
                15+ Yaş
              </p>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
                KVKK uyumlu, güvenli ve reklamsız sosyal alan
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--md-sys-color-on-surface)]">
                Android + Web
              </p>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Resmi Android APK yayında, masaüstü ve iOS yolda
              </p>
            </div>
          </div>
        </section>

        {/* 3. APPLICATION DOWNLOAD HUB (#uygulama) */}
        <section
          id="uygulama"
          aria-labelledby="download-heading"
          className="border-y border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Visual Column */}
              <div className="lg:col-span-5">
                <div className="w-full aspect-[4/3] lg:aspect-auto lg:h-full min-h-[260px] rounded-2xl overflow-hidden border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)]">
                  <EditorialImageFrame
                    src="/images/landing/app-studio.jpg"
                    alt="Genç Sosyal mobil ve masaüstü deneyimini temsil eden çalışma masası"
                    fallbackTitle="Her Cihazda Genç Sosyal"
                    fallbackCaption="Android APK ve Linux (.deb / .tar.gz) yayında · App Store ve Windows hazırlanıyor"
                  />
                </div>
              </div>

              {/* Right Download Matrix */}
              <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
                <div className="space-y-3">
                  <p className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    Uygulama Merkezi
                    <span className="mx-2" aria-hidden="true">·</span>
                    Android ve Linux İndirme Paketleri
                  </p>
                  <h2
                    id="download-heading"
                    className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]"
                  >
                    Genç Sosyal&apos;i cihazına indir.
                  </h2>
                  <p className="text-[15px] sm:text-base leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-2xl">
                    Android mobil uygulaması ve Linux masaüstü (.deb ve .tar.gz) kurulum
                    paketlerini resmi sunucumuzdan doğrudan indirebilirsin. iOS ve Windows
                    sürümleri için çalışmalarımız hızla sürüyor.
                  </p>
                </div>

                {/* Primary Active Download: Android APK */}
                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <AndroidLogo className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                            Android Uygulaması
                          </h3>
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            İndirmeye Hazır
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                          genc-sosyal.apk
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          Doğrudan Resmi Kurulum
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          Android 8.0+
                        </p>
                      </div>
                    </div>

                    <a
                      href={ANDROID_APK_URL}
                      download="genc-sosyal.apk"
                      onClick={() => setApkDownloadStarted(true)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold hover:opacity-92 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--md-sys-color-primary)]"
                    >
                      <Download className="w-4 h-4" />
                      <span>APK İndir</span>
                    </a>
                  </div>

                  <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {apkDownloadStarted
                          ? "İndirme başlatıldı. Dosyayı açarak kurulumu tamamlayabilirsin."
                          : "Resmi gencsosyal.com sunucusundan güvenli doğrudan indirme."}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] opacity-80 truncate">
                      gencsosyal.com/genc-sosyal.apk
                    </span>
                  </div>
                </div>

                {/* Active Download: Linux Desktop (.deb & .tar.gz) */}
                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
                        <LinuxLogo className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                            Linux Masaüstü Uygulaması
                          </h3>
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            İndirmeye Hazır
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                          {activeLinuxPackage.distros}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="tabular-nums font-medium">
                            {activeLinuxPackage.sizeLabel}
                          </span>
                        </p>
                      </div>
                    </div>

                    <a
                      href={activeLinuxPackage.url}
                      download={activeLinuxPackage.filename}
                      onClick={() =>
                        setLinuxDownloadStarted(activeLinuxPackage.filename)
                      }
                      className="lg-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{activeLinuxPackage.shortLabel} İndir</span>
                    </a>
                  </div>

                  {/* Distro Package Switcher */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                    {LINUX_PACKAGES.map((pkg) => {
                      const isActive = pkg.id === selectedLinuxPkg;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          data-plain-btn="true"
                          onClick={() => setSelectedLinuxPkg(pkg.id)}
                          className={`text-left px-3.5 py-2.5 rounded-lg transition-all cursor-pointer ${
                            isActive
                              ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] shadow-xs border border-[var(--md-sys-color-outline-variant)]"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span>{pkg.label}</span>
                            <span className="font-mono text-[11px] tabular-nums opacity-80">
                              {pkg.id === "deb" ? ".deb" : ".tar.gz"} · {pkg.sizeLabel}
                            </span>
                          </div>
                          <div className="text-[11px] opacity-75 truncate mt-0.5">
                            {pkg.distros}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* One-Line Terminal Install Command */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Terminal className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        <span>Terminal ile hızlı kurulum</span>
                      </span>
                      {linuxDownloadStarted === activeLinuxPackage.filename && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {activeLinuxPackage.filename} indiriliyor...
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5">
                      <code className="flex-1 min-w-0 font-mono text-[11.5px] sm:text-xs text-[var(--md-sys-color-on-surface)] overflow-x-auto whitespace-nowrap no-scrollbar">
                        {activeLinuxPackage.installCommand}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyLinuxCommand(activeLinuxPackage)}
                        className="lg-btn-outline h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        {copiedLinuxCmd === activeLinuxPackage.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Kopyalandı</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Kopyala</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Upcoming Platforms: App Store (Çok Yakında) & Windows (Yakında) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {upcomingPlatforms.map((platform) => {
                    const Icon = platform.icon;
                    const isSelected = selectedUpcoming === platform.id;
                    return (
                      <button
                        key={platform.id}
                        type="button"
                        onClick={() =>
                          setSelectedUpcoming((prev) =>
                            prev === platform.id ? null : platform.id
                          )
                        }
                        aria-expanded={isSelected}
                        className={`text-left rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface)]"
                            : "border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)]/70 hover:bg-[var(--md-sys-color-surface)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{platform.status}</span>
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] mt-4">
                          {platform.name}
                        </h3>
                        <p className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)] mt-1">
                          {platform.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedUpcoming && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
                    <span className="inline-flex items-center gap-2">
                      <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      <span>
                        {selectedUpcoming === "ios"
                          ? "App Store sürümü çok yakında yayında olacak. Şimdilik Safari üzerinden ana ekrana ekleyerek uygulama gibi kullanabilirsin."
                          : "Windows uygulaması yakında yayınlanacak. Şimdilik tarayıcıdan tam ekran web sürümüne erişebilirsin."}
                      </span>
                    </span>
                    <Link
                      to={isAuthenticated ? "/feed" : "/register"}
                      className="font-semibold text-[var(--md-sys-color-primary)] hover:underline whitespace-nowrap"
                    >
                      Web Sürümüyle Devam Et →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 4. CORE CAPABILITIES — ASYMMETRIC BENTO GRID */}
        <section
          id="ozellikler"
          aria-labelledby="features-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
        >
          <div className="max-w-2xl space-y-3 mb-10 lg:mb-14">
            <p className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Platform Yetenekleri
            </p>
            <h2
              id="features-heading"
              className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]"
            >
              Sosyal ağdan fazlası: üretim ve ekip çalışması için tek çatı.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {/* 01. Wide Marquee Card */}
            <Link
              to="/projects"
              className="lg:col-span-2 group rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/45 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  01. Proje Vitrini ve Portföy
                </p>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Projelerini yaşayan bir portföy olarak sergile.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-2xl">
                  GitHub deponu, canlı demo bağlantını, ekran görüntülerini ve teknik mimari
                  notlarını tek kartta topla. Diğer geliştiricilerden geri bildirim al,
                  staj ve yarışma başvurularında doğrudan paylaş.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--md-sys-color-outline-variant)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Projeleri İncele</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 02. Genç AI */}
            <Link
              to="/ai"
              className="group rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/45 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  02. Genç AI
                </p>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Kod, görsel ve teknik rapor asistanı.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  Hata ayıklama, ekran görüntüsü analizi, algoritma soruları ve TEKNOFEST
                  rapor taslakları için 15+ güvenli yapay zekâ çalışma alanı.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--md-sys-color-outline-variant)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Genç AI&apos;ı Aç</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 03. Takımlar & Topluluklar */}
            <Link
              to="/teams"
              className="group rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/45 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  03. Takımlar ve Topluluklar
                </p>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Eksik ekip arkadaşını rol bazlı bul.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  Yazılım, mekanik, elektronik veya tasarım rolleri için takım ilanı aç;
                  okul kulübün için özel topluluk alanı kur.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--md-sys-color-outline-variant)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Takımlara Göz At</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 04. Scroll, Hikâyeler ve Akış */}
            <Link
              to="/feed"
              className="group rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/45 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  04. Akış, Hikâyeler ve Scroll
                </p>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Sade ve reklamsız paylaşım akışı.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  Fotoğraf, 100 MB&apos;a kadar kısa video, müzikli hikâyeler ve proje
                  güncellemeleriyle gününü üretici topluluğuyla paylaş.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--md-sys-color-outline-variant)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Canlı Akışa Git</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 05. Genç Quiz & 19 Mayıs Ligi */}
            <Link
              to="/quiz"
              className="group rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/45 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
            >
              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  05. Genç Quiz ve Gençlik Ligi
                </p>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Bilgiyle yarış, kalıcı rozetler kazan.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  1v1 sezonluk lig düellolarına katıl, arkadaşlarınla canlı bilgi yarışması
                  odaları kur ve profilinde özel başarı rozetleri sergile.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--md-sys-color-outline-variant)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Yarışmaları Keşfet</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          </div>
        </section>

        {/* 5. TEKNOFEST & MAKER PROOF SECTION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24">
          <div className="rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 min-h-[260px] sm:min-h-[340px]">
              <EditorialImageFrame
                src="/images/landing/teknofest-makers.jpg"
                alt="TEKNOFEST yarışması için insansız hava aracı prototipi hazırlayan genç mühendisler"
                fallbackTitle="TEKNOFEST 2026 Köşesi"
                fallbackCaption="30 Eylül – 4 Ekim 2026 · Şanlıurfa GAP Havalimanı"
              />
            </div>

            <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-center space-y-5">
              <p className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                TEKNOFEST 2026
                <span className="mx-2" aria-hidden="true">·</span>
                30 Eylül – 4 Ekim
                <span className="mx-2" aria-hidden="true">·</span>
                Şanlıurfa
              </p>

              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]">
                Yarışma hazırlığından sahaya kadar aynı ekipte.
              </h2>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                İHA, Roket, Savaşan İHA, Yapay Zekâ ve Eğitim Teknolojileri kategorilerindeki
                öğrenci ekipleri atölye notlarını, saha testlerini ve festival anılarını
                TEKNOFEST Köşesi&apos;nde arşivliyor.
              </p>

              <ul className="space-y-2 text-sm text-[var(--md-sys-color-on-surface)]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
                  <span>Ön Tasarım ve Kritik Tasarım rehberleriyle planlı hazırlık</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
                  <span>81 ilden öğrenci ve danışmanlarla ücretsiz ekip kurma</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
                  <span>Fotoğraf, video ve proje arşiviyle kalıcı takım hafızası</span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/teknofest"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>TEKNOFEST Köşesini Gör</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/rehber"
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>Hazırlık Rehberleri</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 6. FAQ SECTION */}
        <section
          aria-labelledby="faq-heading"
          className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24"
        >
          <div className="space-y-2 mb-8">
            <p className="text-xs sm:text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Sıkça Sorulan Sorular
            </p>
            <h2
              id="faq-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]"
            >
              Merak edilenler
            </h2>
          </div>

          <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border-y border-[var(--md-sys-color-outline-variant)]">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] rounded-lg"
                  >
                    <span className="text-[15px] sm:text-base font-semibold text-[var(--md-sys-color-on-surface)]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-5 pr-8 text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. FINAL CONVERSION BAND */}
        <section className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2.5 max-w-xl">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]">
                Projelerini paylaşmaya bugün başla.
              </h2>
              <p className="text-sm sm:text-base text-[var(--md-sys-color-on-surface-variant)]">
                Web üzerinden saniyeler içinde hesabını oluştur veya Android uygulamasını
                indirerek Genç Sosyal&apos;i cebinde taşı.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to={isAuthenticated ? "/feed" : "/register"}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm sm:text-[15px] font-semibold hover:opacity-92 transition-opacity whitespace-nowrap shrink-0"
              >
                <span>{isAuthenticated ? "Akışa Git" : "Ücretsiz Hesap Oluştur"}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={ANDROID_APK_URL}
                download="genc-sosyal.apk"
                onClick={() => setApkDownloadStarted(true)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-sm sm:text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Android APK İndir</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* 8. QUIET FOOTER */}
      <footer className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="col-span-2 md:col-span-1 space-y-3">
              <Link
                to="/"
                className="text-base font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]"
              >
                Genç Sosyal
              </Link>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-xs">
                Genç üreticilerin, yazılımcıların ve öğrenci takımlarının ücretsiz yerli
                sosyal ağı.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">Platform</p>
              <ul className="space-y-2 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  <Link to="/feed" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Canlı Akış
                  </Link>
                </li>
                <li>
                  <Link to="/projects" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Proje Vitrini
                  </Link>
                </li>
                <li>
                  <Link to="/teams" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Takımlar
                  </Link>
                </li>
                <li>
                  <Link to="/communities" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Topluluklar
                  </Link>
                </li>
                <li>
                  <Link to="/teknofest" className="hover:text-[var(--md-sys-color-on-surface)]">
                    TEKNOFEST
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">Uygulamalar</p>
              <ul className="space-y-2 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  <a
                    href={ANDROID_APK_URL}
                    download="genc-sosyal.apk"
                    className="text-[var(--md-sys-color-primary)] font-medium hover:underline"
                  >
                    Android (APK İndir)
                  </a>
                </li>
                <li>
                  <a
                    href={LINUX_DEB_URL}
                    download="genc-sosyal-linux-x64.deb"
                    className="text-[var(--md-sys-color-primary)] font-medium hover:underline"
                  >
                    Linux (.deb · 8.7 MB)
                  </a>
                </li>
                <li>
                  <a
                    href={LINUX_TAR_URL}
                    download="genc-sosyal-linux-x64.tar.gz"
                    className="text-[var(--md-sys-color-primary)] font-medium hover:underline"
                  >
                    Linux (.tar.gz · 11 MB)
                  </a>
                </li>
                <li>App Store · Çok yakında</li>
                <li>Windows · Yakında</li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">Yasal ve Bilgi</p>
              <ul className="space-y-2 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  <Link to="/rehber" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Rehberler
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Gizlilik Politikası
                  </Link>
                </li>
                <li>
                  <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)]">
                    KVKK Aydınlatma Metni
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Kullanım Koşulları
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <p>© {new Date().getFullYear()} Genç Sosyal. Tüm hakları saklıdır.</p>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              {actualTheme === "dark" ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Açık Temaya Geç</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Koyu Temaya Geç</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
