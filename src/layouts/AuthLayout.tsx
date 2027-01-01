import React, { Suspense, lazy } from "react";
import { Link, Outlet, useLocation } from "react-router";
import {
  ArrowLeft,
  Moon,
  Sun,
  Palette,
  Rocket,
  Users,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { useThemeStore } from "../context/useTheme";
import { PageTransition } from "../components/ui/PageTransition";
import { BilhostSponsor } from "../components/BilhostSponsor";

const ThemeStudioModal = lazy(() =>
  import("../components/ui/ThemeStudioModal").then((m) => ({
    default: m.ThemeStudioModal,
  }))
);

export function AuthLayout() {
  const { actualTheme, toggleTheme, openThemeStudio, isStudioOpen } = useThemeStore();
  const location = useLocation();

  const isRegister = location.pathname.startsWith("/register");
  const isRecovery =
    location.pathname.startsWith("/forgot-password") ||
    location.pathname.startsWith("/reset-password");

  const editorialCopy = isRecovery
    ? {
        eyebrow: "Hesap Güvenliği",
        title: "Erişimini saniyeler içinde geri kazan.",
        subtitle:
          "Uçtan uca korunan kimlik doğrulama akışıyla şifreni güvenle yenile ve kaldığın yerden devam et.",
      }
    : isRegister
    ? {
        eyebrow: "Yeni Nesil Üretici Ağı",
        title: "Fikrini büyüt, ekibini kur, dünyayla paylaş.",
        subtitle:
          "Projelerini sergileyebileceğin, TEKNOFEST ve yazılım topluluklarıyla buluşabileceğin bağımsız gençlik platformu.",
      }
    : {
        eyebrow: "Genç Sosyal",
        title: "Üretmeye kaldığın yerden devam et.",
        subtitle:
          "Yazılım, tasarım, girişimcilik ve Genç AI araçlarıyla gürültüden uzak, ilham odaklı sosyal deneyim.",
      };

  return (
    <div className="min-h-screen w-full flex bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] relative overflow-x-hidden">
      {/* LEFT: Calm Dark Pine Editorial Panel (Desktop 1024px+) */}
      <aside className="hidden lg:flex lg:w-[45%] xl:w-[46%] border-r border-[var(--lg-border)] bg-[#0C1311] text-[#EEF5F2] shrink-0">
        <div className="relative w-full h-full min-h-screen flex flex-col justify-between p-10 xl:p-14">
          {/* Top Brand Lockup */}
          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ADE80]/60 rounded-lg"
              aria-label="Genç Sosyal Ana Sayfa"
            >
              <div className="w-9 h-9 rounded-xl bg-[#1B2622] border border-white/10 text-[#4ADE80] flex items-center justify-center font-bold text-base tracking-tight">
                G
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-[18px] tracking-tight text-white leading-none">
                  Genç <span className="text-[#4ADE80]">Sosyal</span>
                </span>
                <span className="text-[11px] font-medium text-[#93ABA2] mt-1">
                  Üretici Platformu
                </span>
              </div>
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141D1A] border border-white/[0.08] text-[11px] font-semibold text-[#86EFAC]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Genç One Koruması</span>
            </span>
          </div>

          {/* Bottom-Weighted Editorial Typography & 1px Hairline 3-Pillar Strip */}
          <div className="relative z-10 mt-auto pt-16 space-y-7 max-w-lg">
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                {editorialCopy.eyebrow}
              </p>
              <h2 className="text-3xl xl:text-[36px] font-semibold text-white tracking-tight leading-[1.15]">
                {editorialCopy.title}
              </h2>
              <p className="text-zinc-400 text-[14.5px] leading-relaxed">
                {editorialCopy.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl bg-[#141D1A] border border-white/[0.08] overflow-hidden">
              <div className="p-3.5 space-y-1">
                <Rocket className="w-4 h-4 text-zinc-300 mb-1.5" />
                <div className="text-xs font-semibold text-white">Projeler</div>
                <div className="text-[11px] text-zinc-400 leading-snug">
                  Portfolyonu sergile
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <Users className="w-4 h-4 text-zinc-300 mb-1.5" />
                <div className="text-xs font-semibold text-white">Takımlar</div>
                <div className="text-[11px] text-zinc-400 leading-snug">
                  Birlikte üret
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <Sparkles className="w-4 h-4 text-zinc-300 mb-1.5" />
                <div className="text-xs font-semibold text-white">Genç AI</div>
                <div className="text-[11px] text-zinc-400 leading-snug">
                  Akıllı asistan
                </div>
              </div>
            </div>

            {/* Minimal Legal Footer */}
            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-white/55">
              <div className="flex items-center gap-2.5">
                <span>© {new Date().getFullYear()} Genç Sosyal</span>
                <span aria-hidden="true">·</span>
                <BilhostSponsor variant="dark-inline" />
              </div>
              <div className="flex items-center gap-3.5">
                <Link to="/privacy" className="hover:text-white transition-colors">
                  Gizlilik
                </Link>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Şartlar
                </Link>
                <Link to="/kvkk" className="hover:text-white transition-colors">
                  KVKK
                </Link>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT: Clean V90 Auth Workspace */}
      <main className="w-full lg:w-[54%] xl:w-[52%] flex flex-col justify-between px-4 py-5 sm:px-8 sm:py-7 lg:px-12 xl:px-16 min-h-screen relative">
        {/* Top Navigation & Theme Controls */}
        <header className="w-full max-w-[440px] mx-auto flex items-center justify-between gap-2 pb-4">
          <Link
            to="/"
            className="lg-btn-outline inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ana Sayfa</span>
          </Link>

          {/* Mobile Brand Lockup */}
          <Link
            to="/"
            className="lg:hidden flex items-center gap-1.5 select-none"
            aria-label="Genç Sosyal"
          >
            <span className="font-black text-[17px] tracking-[-0.035em] text-[var(--md-sys-color-on-surface)]">
              Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
            </span>
          </Link>

          {/* Grouped Theme Studio + Light/Dark Capsule */}
          <div className="gs-tabs">
            <button
              type="button"
              onClick={openThemeStudio}
              aria-label="Tema Stüdyosunu aç"
              title="Temalar"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
              title={actualTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
            >
              {actualTheme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Center: Auth View */}
        <div className="w-full max-w-[440px] mx-auto my-auto py-3">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </div>

        {/* Bottom Minimal Footer */}
        <footer className="w-full max-w-[440px] mx-auto pt-6 pb-2 text-center text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              Gizlilik
            </Link>
            <span className="opacity-40">·</span>
            <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              Kullanım Şartları
            </Link>
            <span className="opacity-40">·</span>
            <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              KVKK
            </Link>
            <span className="opacity-40">·</span>
            <Link to="/sitemap" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              Site Haritası
            </Link>
          </div>
          <div className="lg:hidden">
            <BilhostSponsor variant="inline" />
          </div>
        </footer>
      </main>

      {isStudioOpen && (
        <Suspense fallback={null}>
          <ThemeStudioModal />
        </Suspense>
      )}
    </div>
  );
}
