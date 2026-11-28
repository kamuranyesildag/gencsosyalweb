import React from 'react';
import { Link } from 'react-router';
import { Compass, ArrowLeft } from 'lucide-react';
import { useSEO } from '../hooks/useSEO';

const NotFound = () => {
  useSEO({
    allowIndexing: false,
    title: "Sayfa Bulunamadı | Genç Sosyal",
    description: "Aradığınız sayfa silinmiş veya geçici olarak ulaşılamıyor olabilir."
  });

  return (
    <div className="min-h-[80vh] bg-[var(--md-sys-color-surface)] flex items-center justify-center px-4 py-12 text-center transition-colors">
      <div className="m3-card rounded-[28px] w-full max-w-md p-8 sm:p-10 space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
          <Compass className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
            Hata 404
          </span>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tight text-[var(--md-sys-color-primary)]">
            404
          </h1>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--md-sys-color-on-surface)]">
            Sayfa Bulunamadı
          </h2>
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed pt-1">
            Aradığınız sayfa silinmiş, adı değiştirilmiş veya geçici olarak ulaşılamıyor olabilir.
          </p>
        </div>

        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Sayfaya Dön</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
