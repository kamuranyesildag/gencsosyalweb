import React from "react";
import { Link } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  Compass,
  FileEdit,
  CalendarCheck2,
  Lightbulb,
  Info,
  HelpCircle,
  Moon,
  Sun,
} from "lucide-react";
import { GencAiBrandMark } from "./GencAiBrandMark";
import { useThemeStore } from "../../context/useTheme";

export interface StarterCategory {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

export const GENAI_STARTER_CATEGORIES: StarterCategory[] = [
  {
    id: "learn",
    title: "Öğren ve Anla",
    subtitle: "Ders konularını sadeleştir, örneklerle öğren",
    prompt: "Anlamadığım bir konuyu basit ve günlük hayattan örneklerle bana adım adım açıklar mısın? Konu: ",
    icon: BookOpen,
    accentClass: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20",
  },
  {
    id: "project",
    title: "Proje Geliştir",
    subtitle: "Fikir üret, hedef belirle, prototip planla",
    prompt: "Bir proje fikrini birlikte geliştirelim. Önce hedefi, temel özellikleri ve ilk prototip adımlarını çıkaralım. Fikrim: ",
    icon: Compass,
    accentClass: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  },
  {
    id: "coding",
    title: "Kodlama Yardımı",
    subtitle: "Kod açıkla, hata yorumla, algoritma kur",
    prompt: "Kodumda nerede hata olduğunu anlamama ve daha temiz yazmama yardım eder misin? İşte kod ve aldığım hata:\n\n",
    icon: Code2,
    accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  {
    id: "writing",
    title: "Yazı ve İçerik",
    subtitle: "Metin düzenle, duyuru ve başlık tasarla",
    prompt: "Bu metni daha anlaşılır, akıcı ve etkileyici hâle getirmeme yardım eder misin?\n\nMetnim: ",
    icon: FileEdit,
    accentClass: "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/20",
  },
  {
    id: "planning",
    title: "Planlama",
    subtitle: "Çalışma takvimi, görev listesi, zaman yönetimi",
    prompt: "Hedefime ulaşmak için gerçekçi bir haftalık çalışma planı ve görev listesi hazırlayalım. Hedefim: ",
    icon: CalendarCheck2,
    accentClass: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  {
    id: "creativity",
    title: "Yaratıcılık",
    subtitle: "Beyin fırtınası, isim önerisi, sunum taslağı",
    prompt: "Bir sunum veya yaratıcı proje için beyin fırtınası yapalım. Bana özgün fikirler ve başlık önerileri sunar mısın? Konu: ",
    icon: Lightbulb,
    accentClass: "text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  },
];

interface GencAiWelcomeProps {
  userName?: string;
  onStartNow: () => void;
  onStartWithTour: () => void;
  onSelectStarter: (promptText: string) => void;
}

export function GencAiWelcome({
  userName,
  onStartNow,
  onStartWithTour,
  onSelectStarter,
}: GencAiWelcomeProps) {
  const shouldReduceMotion = useReducedMotion();
  const { actualTheme, toggleTheme } = useThemeStore();

  const containerMotion = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] flex flex-col">
      {/* Subtle, Controlled Ambient Gradient (Mobile-safe, zero heavy GPU blur loops) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] overflow-hidden"
      >
        <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[780px] max-w-[140vw] h-[340px] rounded-full bg-gradient-to-r from-blue-600/14 via-indigo-500/14 to-teal-500/10 dark:from-blue-500/18 dark:via-indigo-500/16 dark:to-sky-500/10 blur-3xl" />
      </div>

      {/* Top Navigation Strip */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Genç Sosyal&apos;e Dön</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]">
            Genç Sosyal Ekosistemi
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
            className="w-9 h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
          >
            {actualTheme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Welcome Content */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center">
        <motion.div {...containerMotion} className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2.5 mb-6">
            <GencAiBrandMark size="xl" />
          </div>

          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[var(--md-sys-color-primary)] mb-2">
            Genç Sosyal • Genç AI
          </p>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-[1.12]">
            {userName ? `Merhaba ${userName}! Ben Genç AI.` : "Merhaba! Ben Genç AI."}
          </h1>

          <p className="mt-4 text-base sm:text-lg text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-2xl mx-auto">
            Aklındaki soruları birlikte keşfedelim, fikirlerini projelere dönüştürelim.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartNow}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 h-12 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold text-sm sm:text-[15px] shadow-[0_10px_28px_-8px_rgba(29,78,216,0.55)] hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--md-sys-color-primary)]"
            >
              <span>Hemen Başla</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onStartWithTour}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-12 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] font-semibold text-sm sm:text-[15px] hover:bg-[var(--md-sys-color-surface-container)] active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
            >
              <HelpCircle className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Nasıl çalışır?</span>
            </button>
          </div>
        </motion.div>

        {/* 6 Starter Categories Grid */}
        <motion.section
          {...(shouldReduceMotion
            ? {}
            : {
                initial: { opacity: 0, y: 16 },
                animate: { opacity: 1, y: 0 },
                transition: { duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] as const },
              })}
          aria-label="Başlangıç önerileri"
          className="mt-10 sm:mt-12"
        >
          <div className="flex items-center justify-between mb-3.5 px-1">
            <h2 className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Nereden başlamak istersin? Bir konu seç, mesaj kutuna hazırlayalım
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
            {GENAI_STARTER_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectStarter(cat.prompt)}
                  className="group text-left p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]/45 shadow-[var(--md-elevation-1)] hover:shadow-[var(--md-elevation-2)] transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${cat.accentClass}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                          {cat.title}
                        </h3>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                        {cat.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* Honest AI Disclaimer & Privacy Notice */}
        <footer className="mt-8 sm:mt-10 max-w-2xl mx-auto">
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]/75 border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            <Info className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
            <p>
              Genç AI yapay zekâ desteklidir ve zaman zaman hata yapabilir; önemli bilgileri kontrol etmeyi unutma.
              Şifre, doğrulama kodu veya kişisel hassas bilgilerini sohbetlerde paylaşma.
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
