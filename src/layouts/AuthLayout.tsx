import React from "react";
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
import { ThemeStudioModal } from "../components/ui/ThemeStudioModal";

export function AuthLayout() {
  const { actualTheme, toggleTheme, openThemeStudio } = useThemeStore();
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
      {/* LEFT: Sculptural Editorial Poster Showcase (Desktop 1024px+) */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] p-3.5 shrink-0">
        <div className="relative w-full h-full min-h-[calc(100vh-28px)] rounded-[32px] overflow-hidden bg-[#060911] text-white flex flex-col justify-between p-10 xl:p-12 ring-1 ring-white/10 shadow-2xl">
          {/* Bespoke Sculptural Glass Backdrop Artwork */}
          <img
            src="/assets/auth-editorial-glass.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85 scale-[1.03] select-none pointer-events-none"
          />
          {/* Atmospheric Vignette & Editorial Contrast Layer */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#050811]/75 via-[#050811]/35 to-[#050811]/95 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_srgb,var(--md-sys-color-primary)_26%,transparent),transparent_58%)] pointer-events-none"
          />

          {/* Top Brand Lockup */}
          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-2xl"
              aria-label="Genç Sosyal Ana Sayfa"
            >
              <div className="w-10 h-10 rounded-2xl bg-white/12 backdrop-blur-xl border border-white/20 text-white flex items-center justify-center font-black text-lg tracking-tight shadow-lg group-hover:scale-105 transition-transform">
                G
              </div>
              <div className="flex flex-col">
                <span className="font-black text-[19px] tracking-[-0.03em] text-white leading-none">
                  Genç <span className="text-sky-300">Sosyal</span>
                </span>
                <span className="text-[10.5px] font-medium tracking-[0.14em] uppercase text-white/60 mt-1">
                  Üretici Platformu
                </span>
              </div>
            </Link>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white/85">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Genç One Koruması</span>
            </span>
          </div>

          {/* Bottom-Weighted Editorial Typography & Liquid Glass Pillars */}
          <div className="relative z-10 mt-auto pt-16 space-y-7 max-w-lg">
            <div className="space-y-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-sky-300/90">
                {editorialCopy.eyebrow}
              </p>
              <h2 className="text-3xl xl:text-[38px] font-extrabold text-white tracking-[-0.035em] leading-[1.12]">
                {editorialCopy.title}
              </h2>
              <p className="text-white/70 text-[14.5px] leading-relaxed">
                {editorialCopy.subtitle}
              </p>
            </div>

            {/* Frosted Liquid Glass 3-Pillar Strip */}
            <div className="grid grid-cols-3 divide-x divide-white/12 rounded-[22px] bg-white/[0.07] backdrop-blur-2xl border border-white/15 overflow-hidden shadow-xl">
              <div className="p-3.5 space-y-1">
                <Rocket className="w-4 h-4 text-sky-300 mb-1.5" />
                <div className="text-xs font-bold text-white">Projeler</div>
                <div className="text-[11px] text-white/60 leading-snug">
                  Portfolyonu sergile
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <Users className="w-4 h-4 text-emerald-300 mb-1.5" />
                <div className="text-xs font-bold text-white">Takımlar</div>
                <div className="text-[11px] text-white/60 leading-snug">
                  Birlikte üret
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <Sparkles className="w-4 h-4 text-amber-300 mb-1.5" />
                <div className="text-xs font-bold text-white">Genç AI</div>
                <div className="text-[11px] text-white/60 leading-snug">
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
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[var(--md-sys-color-surface-container)]/85 hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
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
          <div className="flex items-center gap-0.5 p-1 rounded-full bg-[var(--md-sys-color-surface-container)]/85 border border-[var(--lg-border)]">
            <button
              type="button"
              onClick={openThemeStudio}
              aria-label="Tema Stüdyosunu aç"
              title="Temalar"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
              title={actualTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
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

      <ThemeStudioModal />
    </div>
  );
}
