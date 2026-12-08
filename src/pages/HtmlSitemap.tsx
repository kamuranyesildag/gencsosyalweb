import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { Compass, FolderKanban, Users, Tag, Shield, FileText, ArrowRight, ExternalLink } from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { fetchApi } from "../lib/api";
import { BilhostSponsor } from "../components/BilhostSponsor";

export function HtmlSitemap() {
  useSEO({
    title: "Site Haritası — Tüm Sayfalar ve Dizin | Genç Sosyal",
    description: "Genç Sosyal platformundaki tüm açık projelere, topluluklara, quiz odalarına ve bilgi sayfalarına hızlı ve kolay erişim dizini.",
    canonicalPath: "/sitemap",
    allowIndexing: true,
  });

  const [communities, setCommunities] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [hashtags, setHashtags] = useState<any[]>([]);

  useEffect(() => {
    fetchApi("/communities?limit=8").then(r => r.json()).then(j => {
      if (j.success && Array.isArray(j.data)) setCommunities(j.data);
    }).catch(() => {});

    fetchApi("/projects?limit=8").then(r => r.json()).then(j => {
      if (j.success && Array.isArray(j.data)) setProjects(j.data);
    }).catch(() => {});

    fetchApi("/hashtags?limit=12").then(r => r.json()).then(j => {
      if (j.success && Array.isArray(j.data)) setHashtags(j.data);
    }).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] transition-colors">
      <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
        <header className="m3-card rounded-[28px] p-6 sm:p-8 mb-8 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold tracking-wide uppercase mb-4">
            <Compass className="w-3.5 h-3.5" />
            <span>Platform Dizini</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight mb-2.5">
            Genç Sosyal Site Haritası
          </h1>
          <p className="text-[var(--md-sys-color-on-surface-variant)] max-w-2xl text-sm sm:text-base leading-relaxed">
            Arama motorları ve kullanıcılar için Genç Sosyal üzerindeki tüm açık, indekslenebilir sayfalar, üretici projeleri ve topluluk dizini.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Main Hubs */}
          <section className="m3-card rounded-[28px] p-6">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Ana Sayfalar</h2>
            </div>
            <ul className="space-y-1">
              {[
                { to: "/", label: "Ana Sayfa" },
                { to: "/explore", label: "Keşfet" },
                { to: "/projects", label: "Tüm Projeler" },
                { to: "/communities", label: "Topluluklar" },
                { to: "/teams", label: "Takımlar" },
                { to: "/teknofest", label: "TEKNOFEST Köşesi" },
                { to: "/ai", label: "Genç AI (Huwen)" },
                { to: "/quiz", label: "Genç Quiz" },
                { to: "/youth-league", label: "19 Mayıs Gençlik Ligi" },
                { to: "/rehber", label: "Rehber Merkezi" },
                { to: "/login", label: "Giriş Yap" },
              ].map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* Legal & Engine */}
          <section className="m3-card rounded-[28px] p-6">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Dizin & Yasal</h2>
            </div>
            <ul className="space-y-1">
              <li>
                <Link
                  to="/privacy"
                  className="group flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                >
                  <span>Gizlilik Politikası</span>
                  <FileText className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="group flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                >
                  <span>Kullanım Şartları</span>
                  <FileText className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/kvkk"
                  className="group flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                >
                  <span>KVKK Aydınlatma Metni</span>
                  <FileText className="w-4 h-4 opacity-50 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              {[
                { href: "/sitemap.xml", label: "XML Site Haritası İndeksi (sitemap.xml)" },
                { href: "/sitemap-pages.xml", label: "Sayfalar Site Haritası (sitemap-pages.xml)" },
                { href: "/sitemap-posts.xml", label: "Gönderiler Site Haritası (sitemap-posts.xml)" },
                { href: "/sitemap-profiles.xml", label: "Profiller Site Haritası (sitemap-profiles.xml)" },
                { href: "/robots.txt", label: "Robots.txt Protokolü" },
              ].map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                  >
                    <span className="truncate pr-2">{item.label}</span>
                    <ExternalLink className="w-4 h-4 opacity-50 group-hover:opacity-100 shrink-0 transition-opacity" />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* Communities */}
          {communities.length > 0 && (
            <section className="m3-card rounded-[28px] p-6">
              <div className="flex items-center gap-3.5 mb-5">
                <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Açık Topluluklar</h2>
              </div>
              <ul className="space-y-1">
                {communities.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`/communities/${c.slug}`}
                      className="group flex items-center justify-between px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                    >
                      <span className="truncate pr-2">{c.name}</span>
                      <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 shrink-0 transition-opacity" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Projects */}
          {projects.length > 0 && (
            <section className="m3-card rounded-[28px] p-6">
              <div className="flex items-center gap-3.5 mb-5">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <FolderKanban className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Üretici Projeleri</h2>
              </div>
              <ul className="space-y-1">
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/projects/${p.id}`}
                      className="group flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-sm font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] transition-colors"
                    >
                      <span className="truncate">{p.title}</span>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                        {p.category}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Hashtags */}
          {hashtags.length > 0 && (
            <section className="m3-card rounded-[28px] p-6 md:col-span-2">
              <div className="flex items-center gap-3.5 mb-5">
                <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                  <Tag className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Popüler Etiketler</h2>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {hashtags.map((h) => (
                  <Link
                    key={h.id || h.name}
                    to={`/hashtags/${encodeURIComponent(h.name)}`}
                    className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-on-secondary-container)] text-sm font-medium transition-colors"
                  >
                    #{h.name}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
            &copy; {new Date().getFullYear()} Genç Sosyal
          </p>
          <BilhostSponsor variant="inline" />
        </div>
      </div>
    </div>
  );
}
