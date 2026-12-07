import React from "react";
import { Building2, Mail, Globe, ShieldCheck, Clock, Headphones } from "lucide-react";

interface DataControllerCardProps {
  compact?: boolean;
}

export function DataControllerCard({ compact = false }: DataControllerCardProps) {
  return (
    <div
      className={`rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] ${
        compact ? "p-4 sm:p-5" : "p-5 sm:p-6"
      } space-y-4`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--md-sys-color-outline-variant)] pb-3.5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
              6698 Sayılı KVKK Uyarınca Resmî Künye
            </p>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
              Veri Sorumlusu ve Platform İşleticisi Bilgileri
            </h3>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs sm:text-sm">
        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] opacity-80 mb-1">
            Veri Sorumlusu / Unvan
          </span>
          <span className="font-bold text-[var(--md-sys-color-on-surface)]">
            Genç Sosyal Platformu Yönetimi (Bitlis / Türkiye)
          </span>
          <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            5651 sayılı Kanun kapsamında Yer Sağlayıcı &amp; 6698 KVKK Veri Sorumlusu
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] opacity-80 mb-1">
            Veri Koruma İrtibat Birimi
          </span>
          <span className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
            Genç Sosyal Veri Koruma ve Gizlilik Birimi
          </span>
          <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            KVKK m.10–13 uyum ve ilgili kişi başvuru koordinasyonu
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] opacity-80 mb-1">
            KVKK ve Gizlilik Başvuru E-Postası
          </span>
          <a
            href="mailto:gencsosyall@gmail.com"
            className="font-bold text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>gencsosyall@gmail.com</span>
          </a>
          <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Veri sahibi bilgi, düzeltme, silme ve itiraz talepleri
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] opacity-80 mb-1">
            Genel Destek, Telif ve Güvenlik
          </span>
          <a
            href="mailto:gencsosyall@gmail.com"
            className="font-bold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors inline-flex items-center gap-1.5"
          >
            <Headphones className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>gencsosyall@gmail.com</span>
          </a>
          <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Platform içi kanal: Ayarlar &gt; Yardım &amp; Destek
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] opacity-80 mb-1">
            Resmî İnternet Adresi &amp; Yetki Alanı
          </span>
          <span className="font-bold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
            <span>https://gencsosyal.com</span>
          </span>
          <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Türkiye Cumhuriyeti Mevzuatına Tabi
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] opacity-80 mb-1">
            Yasal Başvuru Yanıt Süresi
          </span>
          <span className="font-bold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>En Geç 30 Gün (Ücretsiz)</span>
          </span>
          <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            KVKK m.13 ve Başvuru Tebliği esasları uyarınca
          </span>
        </div>
      </div>
    </div>
  );
}
