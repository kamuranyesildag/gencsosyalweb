import React from "react";
import { Link } from "react-router";
import { Hexagon } from "lucide-react";
import { BilhostSponsor } from "./BilhostSponsor";

export function Footer() {
  return (
    <footer className="liquid-glass-header border-t border-[var(--lg-border)] mt-auto py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div className="col-span-1 md:col-span-2">
            <Link to="/" className="flex items-center gap-2.5 group mb-3">
              <div className="w-8 h-8 rounded-full liquid-glass-orb flex items-center justify-center">
                <Hexagon className="w-4 h-4 fill-current" />
              </div>
              <span className="text-xl font-black tracking-tight text-[var(--md-sys-color-on-surface)]">
                Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
              </span>
            </Link>
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm leading-relaxed">
              Gençlerin ürettiği, projelerini paylaştığı ve topluluklar kurduğu modern sosyal platform.
            </p>
          </div>
          <div>
            <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-sm mb-3">Platform</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] font-medium">
              <li>
                <Link to="/explore" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                  Keşfet
                </Link>
              </li>
              <li>
                <Link to="/projects" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                  Projeler
                </Link>
              </li>
              <li>
                <Link to="/communities" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                  Topluluklar
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-sm mb-3">Yasal &amp; Kurumsal</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] font-medium">
              <li>
                <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                  Gizlilik Politikası
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                  Kullanım Şartları
                </Link>
              </li>
              <li>
                <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
                  KVKK Aydınlatma Metni
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="pt-6 border-t border-[var(--lg-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
          <p>&copy; {new Date().getFullYear()} Genç Sosyal. Tüm hakları saklıdır.</p>
          <BilhostSponsor variant="inline" />
        </div>
      </div>
    </footer>
  );
}
