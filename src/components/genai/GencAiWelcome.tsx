import React from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Code2,
  Compass,
  FilePenLine,
  Lightbulb,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { GencAiBrandMark } from "./GencAiBrandMark";

export interface StarterCategory {
  id: string;
  title: string;
  description: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const GENAI_STARTER_CATEGORIES: StarterCategory[] = [
  {
    id: "learn",
    title: "Öğren ve Anla",
    description: "Ders konularını sadeleştir, kavramları gerçek örneklerle kavra.",
    prompt: "Anlamadığım bir konuyu sıfırdan, günlük hayattan örneklerle basitçe anlatır mısın? Konum: ",
    icon: BookOpen,
  },
  {
    id: "project",
    title: "Proje Geliştir",
    description: "Fikir üret, hedef belirle, görev listesi ve sunum taslağı çıkar.",
    prompt: "Yeni bir teknoloji/sosyal etki projesi geliştirmek istiyorum. Fikrimi netleştirip adım adım prototip planı çıkaralım: ",
    icon: Rocket,
  },
  {
    id: "coding",
    title: "Kodlama Yardımı",
    description: "Kodunu açıkla, hata mesajını çöz, güvenli algoritma mantığını öğren.",
    prompt: "Aşağıdaki kod parçasında nerede hata olduğunu ve nasıl daha temiz yazabileceğimi açıklar mısın?\n\n",
    icon: Code2,
  },
  {
    id: "writing",
    title: "Yazı ve İçerik",
    description: "Metin düzenle, duyuru hazırla, etkili başlık ve taslak önerileri al.",
    prompt: "Şu metni daha akıcı, anlaşılır ve etkili hâle getirmeme yardım eder misin?\n\n",
    icon: FilePenLine,
  },
  {
    id: "planning",
    title: "Planlama",
    description: "Çalışma planı kur, hedeflerini parçalara böl, yapılacaklar listesi oluştur.",
    prompt: "Önümüzdeki 2 hafta için gerçekçi ve sürdürülebilir bir çalışma planı hazırlayalım. Hedefim: ",
    icon: CalendarCheck,
  },
  {
    id: "creativity",
    title: "Yaratıcılık",
    description: "Beyin fırtınası yap, proje/takım ismi önerisi ve yaratıcı taslaklar üret.",
    prompt: "Şu konu için yaratıcı fikirler ve özgün isim önerileri üzerine beyin fırtınası yapalım: ",
    icon: Lightbulb,
  },
];

interface GencAiWelcomeProps {
  userName: string;
  isConfigured: boolean;
  maintenanceMessage: string | null;
  onStartNow: () => void;
  onStartTour: () => void;
  onPickPrompt: (prompt: string) => void;
}

export function GencAiWelcome({
  userName,
  isConfigured,
  maintenanceMessage,
  onStartNow,
  onStartTour,
  onPickPrompt,
}: GencAiWelcomeProps) {
  return (
    <div className="min-h-screen w-full relative overflow-x-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] flex flex-col">
      {/* Subtle controlled ambient surface tint — zero GPU-heavy particle animations */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-gradient-to-b from-blue-500/14 via-indigo-500/8 to-transparent blur-3xl dark:from-blue-500/18 dark:via-indigo-500/10" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] border border-transparent hover:border-[var(--lg-border)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Genç Sosyal&apos;e Dön</span>
        </Link>

        <span className="text-xs font-semibold tracking-wide text-[var(--md-sys-color-on-surface-variant)]">
          Genç Sosyal Ekosistemi
        </span>
      </header>

      {/* Hero & Categories */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="text-center max-w-2xl mx-auto space-y-5"
        >
          <div className="flex justify-center">
            <GencAiBrandMark size="xl" />
          </div>

          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-primary)]">
              Hoş geldin, {userName}
            </p>
            <h1 className="text-3xl sm:text-4xl md:text-[44px] font-bold tracking-tight leading-[1.12] text-[var(--md-sys-color-on-surface)]">
              Merhaba! Ben Genç AI.
            </h1>
            <p className="text-sm sm:text-base md:text-[17px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-xl mx-auto">
              Aklındaki soruları birlikte keşfedelim, fikirlerini projelere dönüştürelim.
              Fikirlerini geliştir, öğren, üret ve keşfet.
            </p>
          </div>

          {maintenanceMessage && (
            <div className="mx-auto max-w-lg px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs sm:text-sm font-medium">
              {maintenanceMessage}
            </div>
          )}

          {!maintenanceMessage && !isConfigured && (
            <div className="mx-auto max-w-lg px-4 py-3 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm">
              Genç AI arayüzünü şimdi inceleyebilirsin; canlı yanıtlar sunucu yapılandırması tamamlandığında etkinleşir.
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartNow}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 h-12 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold text-sm hover:opacity-95 active:scale-[0.99] transition-all shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] focus-visible:ring-offset-2"
            >
              <span>Hemen Başla</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onStartTour}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 h-12 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
            >
              <Compass className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Nasıl çalışır?</span>
            </button>
          </div>
        </motion.div>

        {/* 6 Starter Categories */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.08 }}
          aria-label="Başlangıç kategorileri"
          className="mt-10 sm:mt-12"
        >
          <div className="flex items-center justify-between mb-3.5 px-0.5">
            <h2 className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Bir başlangıç seç — mesaj alanına eklensin, sen onaylayınca gönderilsin
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {GENAI_STARTER_CATEGORIES.map((category) => {
              const Icon = category.icon;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onPickPrompt(category.prompt)}
                  className="group text-left p-4 rounded-2xl m3-card border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/45 transition-all cursor-pointer flex items-start gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0 group-hover:scale-[1.04] transition-transform">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {category.title}
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                      {category.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* AI Disclaimer */}
        <footer className="mt-8 pt-4 border-t border-[var(--lg-border)]/70 flex items-center justify-center gap-2 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
          <ShieldCheck className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
          <p>
            Genç AI yapay zekâ destekli bir asistandır ve hata yapabilir; önemli bilgileri her zaman doğrula. Şifre veya hassas kişisel verilerini paylaşma.
          </p>
        </footer>
      </main>
    </div>
  );
}
