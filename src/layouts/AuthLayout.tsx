import React from "react";
import { Link, Outlet } from "react-router";
import {
  Sparkles,
  ArrowLeft,
  Moon,
  Sun,
  CheckCircle2,
  Heart,
  MessageSquare,
} from "lucide-react";
import { useThemeStore } from "../context/useTheme";
import { PageTransition } from "../components/ui/PageTransition";
import { BilhostSponsor } from "../components/BilhostSponsor";

export function AuthLayout() {
  const { actualTheme, toggleTheme } = useThemeStore();

  return (
    <div className="min-h-screen w-full flex bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]">
      {/* LEFT: Brand Showcase Panel (Desktop only, 1024px+) */}
      <aside className="hidden lg:flex lg:w-1/2 xl:w-[48%] relative bg-gradient-to-br from-[#070d1f] via-[#0d1b3e] to-[#172554] text-white flex-col justify-between p-12 overflow-hidden border-r border-white/10">
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -right-20 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl"
        />

        {/* Brand Top Header */}
        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
            aria-label="Genç Sosyal Ana Sayfa"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-black text-lg tracking-tight shadow-lg shadow-blue-600/30">
              G
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-xl tracking-tight text-white flex items-center gap-1">
                Genç <span className="text-blue-400">Sosyal</span>
              </span>
              <span className="text-[11px] font-medium tracking-wide uppercase text-slate-300/80">
                Genç Üretici Platformu
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Brand Manifesto & Frosted Glass Preview Card */}
        <div className="relative z-10 my-auto py-10 space-y-8 max-w-lg">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Geleceğe Üreten Gençlik</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-extrabold text-white tracking-tight leading-tight mb-4">
              Fikirlerini sadece düşünme. <br />
              <span className="text-blue-200/85">Burada üret, paylaş ve sergile.</span>
            </h1>
            <p className="text-slate-300 text-[15px] leading-relaxed">
              Yazılımcılar, tasarımcılar ve dijital üreticiler için gürültüden uzak, proje ve topluluk odaklı bağımsız sosyal ağ.
            </p>
          </div>

          {/* Frosted Glass Preview Card */}
          <div className="bg-white/[0.07] backdrop-blur-xl border border-white/15 rounded-3xl p-5 space-y-3.5 shadow-2xl shadow-black/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-bold text-xs flex items-center justify-center">
                  BY
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm text-white">Berk Yılmaz</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <span className="text-xs text-slate-300/80">@berkyilmaz · 2 saat önce</span>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-blue-200 bg-blue-500/20 border border-blue-400/25 px-2.5 py-1 rounded-full">
                #açıkkaynak
              </span>
            </div>

            <p className="text-xs sm:text-[13.5px] text-slate-100 leading-relaxed">
              Son 3 aydır geliştirdiğim açık kaynak IoT veri izleme kitini topluluğun kullanımına sundum! Canlı demoyu ve projeyi profilimdeki projeler sekmesinden inceleyebilirsiniz.
            </p>

            <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" /> 38
                </span>
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" /> 12
                </span>
              </div>
              <span className="text-[11px] text-slate-300/75">Proje: IoT-Dashboard v1.2</span>
            </div>
          </div>

          {/* Key Value Propositions */}
          <ul className="space-y-2.5 text-sm text-slate-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Açık kaynak projelerini profilinde kalıcı olarak sergile</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Yazılım, tasarım ve yapay zeka topluluklarıyla iş birliği kur</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Doğrudan genç üretici ve topluluk odaklı sosyal akış</span>
            </li>
          </ul>
        </div>

        {/* Left Bottom Footer */}
        <div className="relative z-10 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300/80">
          <div className="flex items-center gap-3">
            <span>© {new Date().getFullYear()} Genç Sosyal</span>
            <span aria-hidden="true">·</span>
            <BilhostSponsor variant="dark-inline" />
          </div>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-white transition-colors">Gizlilik</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Kullanım Şartları</Link>
            <Link to="/kvkk" className="hover:text-white transition-colors">KVKK</Link>
          </div>
        </div>
      </aside>

      {/* RIGHT: Form & Actions Container */}
      <main className="w-full lg:w-1/2 xl:w-[52%] flex flex-col justify-between p-4 sm:p-8 lg:p-12 xl:p-16 min-h-screen bg-transparent">
        {/* Top Bar for Form View */}
        <div className="w-full max-w-md mx-auto flex items-center justify-between mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors rounded-full px-3 py-1.5 -ml-2 hover:bg-[var(--glass-tint-hover)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Sayfa</span>
          </Link>

          {/* Mobile Center Logo (visible only on <1024px) */}
          <div className="lg:hidden flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl liquid-glass-orb flex items-center justify-center font-black text-xs">
              G
            </div>
            <span className="font-bold text-sm tracking-tight text-[var(--md-sys-color-on-surface)]">
              Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
            </span>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 rounded-full liquid-glass hover:brightness-95 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-all cursor-pointer"
            aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
          >
            {actualTheme === "dark" ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Center: Auth Form Container */}
        <div className="w-full max-w-md mx-auto my-auto py-4">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </div>

        {/* Bottom Helper Links */}
        <footer className="w-full max-w-md mx-auto pt-6 text-center text-xs text-[var(--md-sys-color-on-surface-variant)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to="/privacy" className="hover:underline">
              Gizlilik Politikası
            </Link>
            <span>·</span>
            <Link to="/terms" className="hover:underline">
              Kullanım Şartları
            </Link>
            <span>·</span>
            <Link to="/kvkk" className="hover:underline">
              Aydınlatma Metni
            </Link>
            <span>·</span>
            <Link to="/sitemap" className="hover:underline">
              Site Haritası
            </Link>
          </div>
          <div>
            <BilhostSponsor variant="inline" />
          </div>
        </footer>
      </main>
    </div>
  );
}
