import React from "react";
import { Link } from "react-router";
import { ArrowRight, BookOpen, Clock, Calendar, Compass, Sparkles, Users, FolderKanban, Trophy } from "lucide-react";
import { GUIDES, PLATFORM_MODIFIED_DATE } from "../data/guides";
import { useSEO } from "../hooks/useSEO";

export function Guides() {
  useSEO({
    allowIndexing: true,
    title: "Genç Sosyal Rehber Merkezi — TEKNOFEST, Yazılım, Portföy ve Genç AI",
    description:
      "Türkiye'nin genç üreticileri için hazırlanmış kapsamlı Türkçe rehberler: Genç Sosyal kullanımı, TEKNOFEST 2026 takımı kurma, yazılım geliştirme toplulukları, öğrenci portföyü ve Genç AI (Huwen 1.1 & 1.9).",
    keywords:
      "genç sosyal rehber, teknofest takımı nasıl kurulur, yazılım geliştirme topluluğu türkiye, öğrenci portföyü, türkçe yapay zeka araçları, genç ai rehberi",
    canonicalPath: "/rehber",
  });

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav aria-label="Sayfa yolu" className="flex items-center gap-2 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-6">
          <Link to="/" className="hover:text-[var(--md-sys-color-primary)] transition-colors">
            Ana Sayfa
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[var(--md-sys-color-on-surface)] font-semibold">Rehber Merkezi</span>
        </nav>

        {/* Editorial Header */}
        <header className="mb-10 pb-8 border-b border-[var(--md-sys-color-outline-variant)]">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[var(--md-sys-color-primary)] mb-3">
            <BookOpen className="w-4 h-4" />
            <span>Türkçe Üretim ve Kariyer Kılavuzları</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-tight mb-4">
            Genç Sosyal Rehber Merkezi
          </h1>
          <p className="text-base text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-3xl">
            Türkiye&apos;nin 81 ilindeki lise öğrencileri, üniversiteliler, yazılımcılar ve TEKNOFEST yarışmacıları için
            somut veriler ve adım adım uygulama örnekleriyle hazırlanmış açık Türkçe rehber arşivi.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <span>Yayınlayan: Genç Sosyal Editör Ekibi · Bitlis, Türkiye</span>
            <span aria-hidden="true">·</span>
            <span>Son güncelleme: {PLATFORM_MODIFIED_DATE}</span>
            <span aria-hidden="true">·</span>
            <span>{GUIDES.length} kapsamlı rehber</span>
          </div>
        </header>

        {/* Guides List */}
        <section aria-label="Rehber Listesi" className="space-y-5">
          {GUIDES.map((guide, index) => (
            <article
              key={guide.slug}
              className="group rounded-3xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/70 hover:border-[var(--md-sys-color-primary)]/50 p-6 sm:p-7 transition-all"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] mb-3">
                <div className="flex items-center gap-2.5 font-semibold">
                  <span className="text-[var(--md-sys-color-primary)]">{guide.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {guide.readTimeMinutes} dk okuma
                  </span>
                </div>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <time dateTime={guide.dateModified}>{guide.dateModified}</time>
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors mb-3">
                <Link to={`/rehber/${guide.slug}`} className="focus:outline-none">
                  {index + 1}. {guide.title}
                </Link>
              </h2>

              <p className="text-sm sm:text-base text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-5">
                {guide.directAnswer}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--md-sys-color-outline-variant)]/50">
                <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Yazar: <strong className="text-[var(--md-sys-color-on-surface)]">{guide.authorName}</strong> · {guide.faqs.length} SSS
                </span>
                <Link
                  to={`/rehber/${guide.slug}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline"
                >
                  <span>Rehberi Oku</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>

        {/* Quick Platform Hub Links */}
        <section
          aria-label="Hızlı Platform Bağlantıları"
          className="mt-12 rounded-3xl bg-[var(--md-sys-color-surface-container)] p-6 sm:p-8"
        >
          <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-2">
            Öğrendiklerini Hemen Uygula
          </h2>
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mb-5">
            Tüm Genç Sosyal modülleri 0 TL ücretsiz erişim ve tek Genç One oturumuyla çalışır.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { to: "/teams", label: "TEKNOFEST Takımları", icon: Trophy },
              { to: "/communities", label: "Yazılım Toplulukları", icon: Users },
              { to: "/projects", label: "Proje Vitrini", icon: FolderKanban },
              { to: "/ai", label: "Genç AI (Huwen)", icon: Sparkles },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-secondary-container)] text-sm font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-on-secondary-container)] border border-[var(--md-sys-color-outline-variant)]/60 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <Compass className="w-3.5 h-3.5 opacity-60 shrink-0" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
