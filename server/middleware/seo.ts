import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { db } from "../../src/db/index.js";
import {
  users,
  profiles,
  posts,
  comments,
  likes,
  communities,
  projects,
  projectLikes,
  projectComments,
  hashtags,
  postMedia,
  postHashtags,
  teams,
  teknofestEvents,
} from "../../src/db/schema.js";
import { eq, and, desc, asc, gt, isNull, sql } from "drizzle-orm";
import type { ViteDevServer } from "vite";
import {
  GUIDES,
  HOME_FAQS,
  PLATFORM_FACTS,
  PLATFORM_MODIFIED_DATE,
  PLATFORM_MODIFIED_ISO,
  PLATFORM_PUBLISHED_ISO,
  getGuideBySlug,
  type GuideFaqItem,
} from "../../src/data/guides.js";
import { resolvePostInternalId } from "../utils/publicId.js";

const MAX_PG_INT = 2147483647;
let indexHtmlCache = "";
let indexHtmlCacheMtime = 0;

function getIndexHtml(isProd: boolean): string {
  const distPath = path.join(process.cwd(), "dist", "index.html");
  const rootPath = path.join(process.cwd(), "index.html");

  try {
    if (isProd && fs.existsSync(distPath)) {
      const mtime = fs.statSync(distPath).mtimeMs;
      if (indexHtmlCache && indexHtmlCacheMtime === mtime) {
        return indexHtmlCache;
      }
      indexHtmlCache = fs.readFileSync(distPath, "utf-8");
      indexHtmlCacheMtime = mtime;
      return indexHtmlCache;
    } else if (fs.existsSync(rootPath)) {
      return fs.readFileSync(rootPath, "utf-8");
    }
  } catch (err) {
    console.error("Error reading index.html template:", err);
  }
  return "";
}

function escapeHtml(unsafe: string): string {
  if (!unsafe) return "";
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function parseSafePgInt(raw: string): number | null {
  if (!/^\d{1,10}$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0 || num > MAX_PG_INT) return null;
  return num;
}

function toAbsoluteUrl(url: string | null | undefined, domain: string): string {
  if (!url) return `${domain}/icon-512.png`;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) return trimmed;
  if (trimmed.startsWith("/")) return `${domain}${trimmed}`;
  return `${domain}/icon-512.png`;
}

function linkifyHashtags(text: string, domain: string): string {
  if (!text) return "";
  const escaped = escapeHtml(text);
  return escaped.replace(/#([a-zA-Z0-9_\u00C0-\u017F]+)/g, (_match, tag) => {
    return `<a href="${domain}/hashtags/${encodeURIComponent(tag)}">#${tag}</a>`;
  });
}

function formatDateTr(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return PLATFORM_MODIFIED_DATE;
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return PLATFORM_MODIFIED_DATE;
  return d.toISOString().slice(0, 10);
}

function getOfficialSameAsUrls(domain: string): string[] {
  const defaults = [
    "https://github.com/gencsosyal",
    "https://www.instagram.com/gencsosyal",
    "https://x.com/gencsosyal",
    "https://www.youtube.com/@gencsosyal",
    `${domain}/profile/gencsosyal`,
  ];
  const rawEnv = process.env.OFFICIAL_SAME_AS_URLS;
  if (!rawEnv || !rawEnv.trim()) {
    return defaults;
  }
  const parsed = rawEnv
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\/.+/i.test(u));
  if (parsed.length >= 3) {
    return Array.from(new Set(parsed));
  }
  return Array.from(new Set([...parsed, ...defaults]));
}

function renderFaqSectionHtml(
  faqs: GuideFaqItem[],
  heading = "Sıkça Sorulan Sorular"
): string {
  if (!faqs || faqs.length === 0) return "";
  return `<section aria-label="${escapeHtml(heading)}"><h2>${escapeHtml(heading)}</h2><dl>${faqs
    .map(
      (item) =>
        `<div style="padding:10px 0;border-bottom:1px solid rgba(148,163,184,0.16);"><dt style="font-weight:700;margin-bottom:4px;">${escapeHtml(item.question)}</dt><dd style="margin:0;color:inherit;opacity:0.86;">${escapeHtml(item.answer)}</dd></div>`
    )
    .join("")}</dl></section>`;
}

function makeFaqJsonLd(faqs: GuideFaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

function makeWebPageJsonLd(
  domain: string,
  url: string,
  name: string,
  description: string,
  datePublished: string,
  dateModified: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: "tr-TR",
    isPartOf: { "@id": `${domain}/#website` },
    author: { "@id": `${domain}/#organization` },
    publisher: { "@id": `${domain}/#organization` },
    datePublished,
    dateModified,
  };
}

function makeServiceAndWebAppSchemas(
  domain: string,
  opts: {
    idSuffix: string;
    name: string;
    url: string;
    description: string;
    applicationCategory?: string;
    serviceType?: string;
  }
) {
  const webApp = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${domain}/#webapp-${opts.idSuffix}`,
    name: opts.name,
    url: opts.url,
    description: opts.description,
    applicationCategory: opts.applicationCategory || "SocialNetworkingApplication",
    operatingSystem: "Web, Android",
    inLanguage: "tr-TR",
    browserRequirements: "Modern HTML5 web tarayıcısı",
    provider: { "@id": `${domain}/#organization` },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "TRY",
      availability: "https://schema.org/InStock",
    },
  };

  const service = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${domain}/#service-${opts.idSuffix}`,
    name: opts.name,
    serviceType: opts.serviceType || "Türkiye Gençlik Sosyal Ağı ve Üretim Platformu",
    description: opts.description,
    url: opts.url,
    provider: { "@id": `${domain}/#organization` },
    areaServed: {
      "@type": "Country",
      name: "Türkiye",
    },
    availableLanguage: ["tr-TR"],
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "TRY",
    },
  };

  return [webApp, service];
}

function buildSemanticShell(
  domain: string,
  heading: string,
  lead: string,
  extraSectionsHtml = "",
  options?: {
    modifiedDate?: string;
    authorLabel?: string;
  }
): string {
  const modifiedLabel = options?.modifiedDate || PLATFORM_MODIFIED_DATE;
  const authorLabel =
    options?.authorLabel || "Genç Sosyal Editör ve Geliştirme Ekibi · Bitlis, Türkiye";

  return `
<div id="gs-ssr-shell">
  <style>
    #gs-ssr-shell{min-height:100vh;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#ffffff;color:#0f172a;line-height:1.65;}
    html.dark #gs-ssr-shell{background:#0b0d12;color:#f1f5f9;}
    #gs-ssr-shell header{border-bottom:1px solid rgba(148,163,184,0.22);padding:14px 20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;max-width:960px;margin:0 auto;}
    #gs-ssr-shell nav{display:flex;flex-wrap:wrap;gap:12px;font-size:14px;}
    #gs-ssr-shell a{color:#2563eb;text-decoration:none;font-weight:600;}
    html.dark #gs-ssr-shell a{color:#60a5fa;}
    #gs-ssr-shell main{max-width:880px;margin:0 auto;padding:28px 20px;}
    #gs-ssr-shell h1{font-size:28px;font-weight:800;letter-spacing:-0.02em;margin:0 0 12px 0;line-height:1.25;}
    #gs-ssr-shell h2{font-size:20px;font-weight:700;margin:26px 0 10px 0;}
    #gs-ssr-shell h3{font-size:16px;font-weight:700;margin:18px 0 6px 0;}
    #gs-ssr-shell p{margin:0 0 12px 0;color:#334155;}
    html.dark #gs-ssr-shell p{color:#cbd5e1;}
    #gs-ssr-shell ul,#gs-ssr-shell ol{padding-left:20px;margin:0 0 14px 0;}
    #gs-ssr-shell li{padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);}
    #gs-ssr-shell table{width:100%;border-collapse:collapse;margin:12px 0 18px 0;font-size:14px;}
    #gs-ssr-shell th,#gs-ssr-shell td{text-align:left;padding:9px 10px;border-bottom:1px solid rgba(148,163,184,0.22);vertical-align:top;}
    #gs-ssr-shell th{font-weight:700;}
    #gs-ssr-shell .gs-meta-bar{margin-top:28px;padding-top:14px;border-top:1px solid rgba(148,163,184,0.22);font-size:13px;color:#64748b;}
    html.dark #gs-ssr-shell .gs-meta-bar{color:#94a3b8;}
    #gs-ssr-shell footer{max-width:880px;margin:20px auto 0 auto;padding:18px 20px 36px 20px;border-top:1px solid rgba(148,163,184,0.22);display:flex;flex-wrap:wrap;gap:14px;font-size:13px;}
  </style>
  <header>
    <a href="${domain}/" style="font-size:17px;font-weight:900;letter-spacing:-0.02em;">Genç Sosyal</a>
    <nav aria-label="Ana Gezinme">
      <a href="/explore">Keşfet</a>
      <a href="/communities">Topluluklar</a>
      <a href="/projects">Projeler</a>
      <a href="/teams">Takımlar</a>
      <a href="/ai">Genç AI</a>
      <a href="/quiz">Genç Quiz</a>
      <a href="/rehber">Rehberler</a>
      <a href="/teknofest">TEKNOFEST</a>
      <a href="/login">Giriş Yap</a>
    </nav>
  </header>
  <main>
    <h1>${escapeHtml(heading)}</h1>
    <p style="font-size:16px;font-weight:500;">${escapeHtml(lead)}</p>
    ${extraSectionsHtml}
    <p class="gs-meta-bar">Yayınlayan: <strong>${escapeHtml(authorLabel)}</strong> · Son güncelleme: <time datetime="${escapeHtml(modifiedLabel)}">${escapeHtml(modifiedLabel)}</time></p>
  </main>
  <footer>
    <a href="/">Ana Sayfa</a>
    <a href="/explore">Keşfet</a>
    <a href="/communities">Topluluklar</a>
    <a href="/projects">Projeler</a>
    <a href="/teams">Takımlar</a>
    <a href="/teknofest">TEKNOFEST</a>
    <a href="/ai">Genç AI</a>
    <a href="/quiz">Genç Quiz</a>
    <a href="/youth-league">19 Mayıs Gençlik Ligi</a>
    <a href="/rehber">Rehber Merkezi</a>
    <a href="/profile/gencsosyal">Resmî @gencsosyal</a>
    <a href="/privacy">Gizlilik Politikası</a>
    <a href="/kvkk">KVKK Aydınlatma Metni</a>
    <a href="/terms">Kullanım Şartları</a>
    <a href="/sitemap">Site Haritası</a>
  </footer>
</div>`.trim();
}

function makeBreadcrumb(domain: string, items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${domain}${item.url}`,
    })),
  };
}

function buildCoreJsonLd(domain: string) {
  const sameAs = getOfficialSameAsUrls(domain);

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${domain}/#organization`,
    name: "Genç Sosyal",
    alternateName: ["Genc Sosyal", "Genç Sosyal Platformu"],
    url: domain,
    foundingDate: "2026",
    foundingLocation: {
      "@type": "Place",
      name: "Bitlis, Türkiye",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Bitlis",
        addressCountry: "TR",
      },
    },
    areaServed: {
      "@type": "Country",
      name: "Türkiye",
    },
    founder: {
      "@type": "Person",
      name: "Genç Sosyal Kurucu ve Geliştirme Ekibi",
      url: `${domain}/profile/gencsosyal`,
    },
    sameAs,
    publishingPrinciples: `${domain}/terms`,
    privacyPolicy: `${domain}/privacy`,
    logo: {
      "@type": "ImageObject",
      url: `${domain}/icon-512.png`,
      width: 512,
      height: 512,
    },
    image: `${domain}/icon-512.png`,
    description:
      "Türkiye'nin 81 ilindeki 15 yaş ve üzeri öğrenciler, yazılımcılar ve genç üreticiler için 0 TL ücretsiz sosyal ağ; proje vitrini, topluluklar, TEKNOFEST takımları, Genç Quiz ve Genç AI (Huwen 1.1 & 1.9).",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "gencsosyall@gmail.com",
      availableLanguage: ["Turkish"],
      areaServed: "TR",
    },
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${domain}/#website`,
    name: "Genç Sosyal",
    alternateName: ["Genc Sosyal", "Genç Sosyal Platformu"],
    url: domain,
    inLanguage: "tr-TR",
    publisher: { "@id": `${domain}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${domain}/explore?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const siteNavigationSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${domain}/#site-navigation`,
    name: "Genç Sosyal Ana Bölümleri",
    itemListElement: [
      {
        "@type": "SiteNavigationElement",
        position: 1,
        name: "Keşfet",
        description: "Gündem, popüler etiketler, paylaşımlar ve gençlik akışı.",
        url: `${domain}/explore`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 2,
        name: "Topluluklar",
        description: "Yazılım geliştirme toplulukları, öğrenci kulüpleri ve teknoloji grupları.",
        url: `${domain}/communities`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 3,
        name: "Projeler",
        description: "Genç yazılımcı ve mühendislik portföyü ile açık kaynak proje vitrini.",
        url: `${domain}/projects`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 4,
        name: "Takımlar",
        description: "TEKNOFEST ve hackathon yarışma takımları kurma ve üye bulma merkezi.",
        url: `${domain}/teams`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 5,
        name: "Genç AI (Huwen)",
        description: "Huwen 1.1 ve Huwen 1.9 destekli Türkçe yapay zekâ üretim araçları.",
        url: `${domain}/ai`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 6,
        name: "Genç Quiz",
        description: "2–50 oyunculu canlı bilgi yarışması odaları ve 19 Mayıs Gençlik Ligi.",
        url: `${domain}/quiz`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 7,
        name: "Rehber Merkezi",
        description: "TEKNOFEST, yazılım toplulukları, öğrenci portföyü ve Genç AI Türkçe rehberleri.",
        url: `${domain}/rehber`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 8,
        name: "KVKK ve Gizlilik",
        description: "Gizlilik Politikası ve 6698 sayılı KVKK Aydınlatma Metni.",
        url: `${domain}/kvkk`,
      },
    ],
  };

  return { organizationSchema, websiteSchema, siteNavigationSchema };
}

export function createSeoMiddleware(vite?: ViteDevServer) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api/")) return next();
    if (
      req.path.match(
        /\.(js|css|png|jpg|jpeg|webp|gif|ico|svg|json|woff2?|ttf|map|txt|xml|webmanifest|mp4|webm)$/i
      )
    ) {
      return next();
    }

    const isProd = process.env.NODE_ENV === "production";
    const template = getIndexHtml(isProd);
    if (!template) {
      return next();
    }

    const domain = (process.env.CANONICAL_DOMAIN || "https://gencsosyal.com").replace(/\/+$/, "");
    const cleanPath =
      req.path.length > 1 && req.path.endsWith("/") ? req.path.slice(0, -1) : req.path;

    let canonicalUrl = cleanPath === "/" ? `${domain}/` : `${domain}${cleanPath}`;
    let title = "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı";
    let description =
      "Genç Sosyal; Türkiye'nin 81 ilindeki gençlerin, öğrencilerin ve geliştiricilerin paylaşımlar yaptığı, topluluklar ve TEKNOFEST takımları kurduğu, projelerini sergilediği, Genç AI (Huwen 1.1 & 1.9) ve canlı quiz sunduğu ücretsiz sosyal ağ.";
    let keywords =
      "genç sosyal, türkiye gençlik sosyal ağı, yazılım geliştirme topluluğu, proje sergileme platformu, teknofest takımları, genç ai, huwen, türkçe yapay zeka üretim araçları, genç quiz";
    let imageUrl = `${domain}/icon-512.png`;
    let ogType = "website";
    let shouldNoIndex = false;
    let isNotFound = false;
    let routeMatched = false;
    let semanticBody = "";
    let datePublishedIso = PLATFORM_PUBLISHED_ISO;
    let dateModifiedIso = PLATFORM_MODIFIED_ISO;

    const { organizationSchema, websiteSchema, siteNavigationSchema } = buildCoreJsonLd(domain);
    const extraJsonLd: Record<string, unknown>[] = [];

    try {
      const postMatch = cleanPath.match(/^\/post\/([a-zA-Z0-9_-]{1,64})$/);
      const profileMatch = cleanPath.match(/^\/(?:profile\/|@)([a-zA-Z0-9_]{2,40})$/);
      const communityMatch = cleanPath.match(/^\/communities\/([a-zA-Z0-9_-]+)$/);
      const teamMatch = cleanPath.match(/^\/teams\/([a-zA-Z0-9_-]+)$/);
      const projectMatch = cleanPath.match(/^\/projects\/(\d+)$/);
      const hashtagMatch = cleanPath.match(/^\/hashtags\/([a-zA-Z0-9_%.\-\u00C0-\u017F]+)$/);
      const guideMatch = cleanPath.match(/^\/rehber\/([a-z0-9-]+)$/);

      // Strictly private/authenticated routes -> always noindex, nofollow
      // Note: /login is intentionally indexable as the official sign-in landing entry.
      const privatePrefixes = [
        "/messages",
        "/settings",
        "/admin",
        "/notifications",
        "/bookmarks",
        "/onboarding",
        "/create",
        "/register",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
        "/account-suspended",
        "/support",
        "/profile/customize",
        "/quiz/room/",
        "/youth-league/match/",
      ];

      const isPrivateRoute = privatePrefixes.some(
        (prefix) =>
          cleanPath === prefix ||
          cleanPath.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
      );

      if (isPrivateRoute) {
        routeMatched = true;
        shouldNoIndex = true;
        if (cleanPath.startsWith("/register")) {
          title = "Kayıt Ol | Genç Sosyal";
          description = "Genç Sosyal topluluğuna 0 TL ücretle katılın.";
        } else if (cleanPath.startsWith("/messages")) {
          title = "Mesajlar | Genç Sosyal";
          description = "Genç Sosyal doğrudan mesajlaşma kutusu.";
        } else if (cleanPath.startsWith("/settings")) {
          title = "Ayarlar | Genç Sosyal";
          description = "Hesap, gizlilik ve bildirim ayarlarınızı yönetin.";
        } else if (cleanPath.startsWith("/notifications")) {
          title = "Bildirimler | Genç Sosyal";
          description = "Genç Sosyal etkileşim ve topluluk bildirimleriniz.";
        } else if (cleanPath.startsWith("/bookmarks")) {
          title = "Kaydedilenler | Genç Sosyal";
          description = "Kaydettiğiniz gönderiler ve projeler.";
        } else if (cleanPath.startsWith("/create")) {
          title = "Yeni Gönderi Oluştur | Genç Sosyal";
          description = "Genç Sosyal topluluğuyla yeni bir gönderi paylaşın.";
        } else if (cleanPath.startsWith("/admin")) {
          title = "Yönetim Paneli | Genç Sosyal";
          description = "Yetkili yönetim alanı.";
        }
      } else if (cleanPath === "/login") {
        routeMatched = true;
        shouldNoIndex = false;
        canonicalUrl = `${domain}/login`;
        title = "Genç Sosyal Giriş — Hesabına Bağlan";
        description =
          "Genç Sosyal hesabına Genç One tek oturum, Argon2id parola koruması, TOTP 2FA ve Cloudflare Turnstile güvenliğiyle giriş yap; akış, projeler, takımlar ve Genç AI'a eriş.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Giriş Yap", url: "/login" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal Giriş — Hesabına Bağlan",
          "Genç One tek oturum altyapısıyla Genç Sosyal hesabınıza güvenle bağlanın; akış, Scroll kısa videoları, proje vitrini, topluluklar, TEKNOFEST takımları, Genç Quiz ve Genç AI (Huwen 1.1 & 1.9) modüllerini tek hesaptan yönetin.",
          `<section><h2>Güvenli Oturum Standartları</h2><ul><li><strong>Argon2id &amp; AES-256-GCM:</strong> Parolalar modern Argon2id algoritmasıyla özetlenir, hassas oturum kayıtları şifrelenir.</li><li><strong>TOTP İki Aşamalı Doğrulama (2FA):</strong> Hesap ayarlarından tek kullanımlık doğrulama kodu koruması etkinleştirilebilir.</li><li><strong>Cloudflare Turnstile &amp; 15+ Yaş Güvenliği:</strong> Bot koruması ve 10 Ekim 2026 çocuk güvenliği politikası standart olarak uygulanır.</li><li><strong>0 TL Ücretsiz Erişim:</strong> Üyelik, proje vitrini, takım kurma ve Genç AI kullanımı tamamen ücretsizdir.</li></ul><p>Henüz hesabınız yok mu? <a href="/register">Ücretsiz Genç Sosyal hesabı oluşturun</a> veya giriş yapmadan <a href="/explore">Keşfet</a>, <a href="/projects">Projeler</a> ve <a href="/rehber">Rehber Merkezi</a> sayfalarını inceleyin.</p></section>`
        );
      } else if (cleanPath === "/rehber") {
        routeMatched = true;
        canonicalUrl = `${domain}/rehber`;
        title = "Genç Sosyal Rehber Merkezi — TEKNOFEST, Yazılım, Portföy ve Genç AI";
        description =
          "Türkiye'nin genç üreticileri için hazırlanmış kapsamlı Türkçe rehberler: Genç Sosyal kullanımı, TEKNOFEST 2026 takımı kurma, yazılım geliştirme toplulukları, öğrenci portföyü ve Genç AI (Huwen 1.1 & 1.9).";
        keywords =
          "genç sosyal rehber, teknofest takımı nasıl kurulur, yazılım geliştirme topluluğu türkiye, öğrenci portföyü, türkçe yapay zeka araçları, genç ai rehberi";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Rehber Merkezi", url: "/rehber" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: canonicalUrl,
            inLanguage: "tr-TR",
            dateModified: dateModifiedIso,
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: GUIDES.length,
              itemListElement: GUIDES.map((g, idx) => ({
                "@type": "ListItem",
                position: idx + 1,
                url: `${domain}/rehber/${g.slug}`,
                name: g.title,
              })),
            },
          }
        );

        const guideListHtml = `<section><h2>Yayımlanan Türkçe Rehberler (${GUIDES.length} Kılavuz)</h2><ul>${GUIDES.map(
          (g) =>
            `<li><h3><a href="/rehber/${encodeURIComponent(g.slug)}">${escapeHtml(g.title)}</a></h3><p>${escapeHtml(g.directAnswer)}</p><p style="font-size:13px;">Kategori: <strong>${escapeHtml(g.category)}</strong> · Okuma süresi: ~${g.readTimeMinutes} dk · Güncelleme: ${escapeHtml(g.dateModified)}</p></li>`
        ).join("")}</ul></section><section><h2>İlgili Platform Modülleri</h2><ul><li><a href="/teams">TEKNOFEST ve Yarışma Takımları (/teams)</a></li><li><a href="/communities">Yazılım Geliştirme Toplulukları (/communities)</a></li><li><a href="/projects">Proje Sergileme ve Öğrenci Portföyü (/projects)</a></li><li><a href="/ai">Genç AI — Huwen 1.1 &amp; 1.9 (/ai)</a></li></ul></section>`;

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal Rehber Merkezi",
          "Türkiye'deki lise ve üniversite öğrencileri, genç yazılımcılar ve TEKNOFEST takımları için hazırlanan adım adım, güncel ve doğrulanabilir Türkçe rehber arşivi.",
          guideListHtml
        );
      } else if (guideMatch) {
        routeMatched = true;
        const guide = getGuideBySlug(guideMatch[1]);
        if (!guide) {
          isNotFound = true;
          shouldNoIndex = true;
          title = "Rehber Bulunamadı | Genç Sosyal";
          description = "Aradığınız rehber yazısı bulunamadı veya taşınmış olabilir.";
          semanticBody = buildSemanticShell(
            domain,
            "Rehber Bulunamadı",
            "Aradığınız rehber mevcut değil. Tüm rehberleri Rehber Merkezi üzerinden inceleyebilirsiniz.",
            `<p><a href="/rehber">Tüm Genç Sosyal Rehberlerine Dön</a></p>`
          );
        } else {
          canonicalUrl = `${domain}/rehber/${guide.slug}`;
          title = guide.seoTitle;
          description = guide.metaDescription;
          keywords = guide.keywords;
          ogType = "article";
          datePublishedIso = `${guide.datePublished}T09:00:00+03:00`;
          dateModifiedIso = `${guide.dateModified}T12:00:00+03:00`;

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              { name: "Rehber Merkezi", url: "/rehber" },
              { name: guide.title, url: `/rehber/${guide.slug}` },
            ]),
            makeWebPageJsonLd(
              domain,
              canonicalUrl,
              guide.title,
              guide.metaDescription,
              datePublishedIso,
              dateModifiedIso
            ),
            {
              "@context": "https://schema.org",
              "@type": "Article",
              headline: guide.title,
              description: guide.metaDescription,
              keywords: guide.keywords,
              articleSection: guide.category,
              inLanguage: "tr-TR",
              url: canonicalUrl,
              mainEntityOfPage: canonicalUrl,
              image: imageUrl,
              datePublished: datePublishedIso,
              dateModified: dateModifiedIso,
              author: {
                "@type": "Person",
                name: guide.authorName,
                url: `${domain}/profile/gencsosyal`,
              },
              publisher: { "@id": `${domain}/#organization` },
            },
            makeFaqJsonLd(guide.faqs)
          );

          const factsHtml = `<section><h2>Öne Çıkan Somut Veriler</h2><ul>${guide.keyFacts
            .map((f) => `<li>${escapeHtml(f)}</li>`)
            .join("")}</ul></section>`;

          const sectionsHtml = guide.sections
            .map((sec) => {
              const paras = sec.paragraphs
                .map((p) => `<p>${escapeHtml(p)}</p>`)
                .join("");
              const steps =
                sec.steps && sec.steps.length > 0
                  ? `<ol>${sec.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>`
                  : "";
              return `<section><h2>${escapeHtml(sec.heading)}</h2>${paras}${steps}</section>`;
            })
            .join("");

          const linksHtml = `<section><h2>Hemen Uygula — İlgili Genç Sosyal Sayfaları</h2><ul>${guide.internalLinks
            .map(
              (l) =>
                `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a> — ${escapeHtml(l.description)}</li>`
            )
            .join("")}</ul></section>`;

          const otherGuidesHtml = `<section><h2>Diğer Rehberler</h2><ul>${GUIDES.filter(
            (g) => g.slug !== guide.slug
          )
            .map(
              (g) =>
                `<li><a href="/rehber/${encodeURIComponent(g.slug)}">${escapeHtml(g.title)}</a> (${escapeHtml(g.category)})</li>`
            )
            .join("")}</ul></section>`;

          const faqHtml = renderFaqSectionHtml(guide.faqs, "Sıkça Sorulan Sorular");

          semanticBody = buildSemanticShell(
            domain,
            guide.title,
            guide.directAnswer,
            `<p style="font-size:13px;">Kategori: <strong>${escapeHtml(guide.category)}</strong> · Yazar: <strong>${escapeHtml(guide.authorName)}</strong> · Okuma süresi: ~${guide.readTimeMinutes} dk · Yayın: ${escapeHtml(guide.datePublished)} · Güncelleme: ${escapeHtml(guide.dateModified)}</p><article>${factsHtml}${sectionsHtml}${linksHtml}${faqHtml}${otherGuidesHtml}</article>`,
            {
              modifiedDate: guide.dateModified,
              authorLabel: `${guide.authorName} (${guide.authorRole})`,
            }
          );
        }
      } else if (postMatch) {
        routeMatched = true;
        const postId = await resolvePostInternalId(postMatch[1]);
        const postRecord = postId
          ? await db
              .select({
                id: posts.id,
                publicId: posts.publicId,
                content: posts.content,
                postType: posts.postType,
                visibility: posts.visibility,
                moderationStatus: posts.moderationStatus,
                viewCount: posts.viewCount,
                createdAt: posts.createdAt,
                updatedAt: posts.updatedAt,
                displayName: profiles.displayName,
                username: users.username,
                avatarUrl: profiles.avatarUrl,
                userIsActive: users.isActive,
                allowSearchEngineIndexing: profiles.allowSearchEngineIndexing,
                userIsPrivate: profiles.isPrivate,
              })
              .from(posts)
              .innerJoin(users, eq(posts.userId, users.id))
              .leftJoin(profiles, eq(users.id, profiles.userId))
              .where(eq(posts.id, postId))
              .limit(1)
          : [];

        if (
          postRecord.length === 0 ||
          postRecord[0].visibility !== "PUBLIC" ||
          postRecord[0].moderationStatus !== "APPROVED" ||
          !postRecord[0].userIsActive
        ) {
          isNotFound = true;
          shouldNoIndex = true;
          title = "Gönderi Bulunamadı | Genç Sosyal";
          description =
            "Görüntülemek istediğiniz gönderi mevcut değil, silinmiş veya gizli olabilir.";
          semanticBody = buildSemanticShell(
            domain,
            "Gönderi Bulunamadı",
            "Aradığınız gönderi silinmiş, gizlenmiş veya henüz onaylanmamış olabilir."
          );
        } else {
          const p = postRecord[0];
          const authorName = p.displayName || p.username;
          const cleanContent = (p.content || "").replace(/\s+/g, " ").trim();
          canonicalUrl = `${domain}/post/${p.publicId || p.id}`;
          datePublishedIso = p.createdAt?.toISOString() || PLATFORM_PUBLISHED_ISO;
          dateModifiedIso =
            p.updatedAt?.toISOString() || p.createdAt?.toISOString() || PLATFORM_MODIFIED_ISO;

          if (p.allowSearchEngineIndexing === false || p.userIsPrivate) {
            shouldNoIndex = true;
          }

          const snippetTitle =
            cleanContent.length > 0
              ? `${cleanContent.slice(0, 52)}${cleanContent.length > 52 ? "…" : ""}`
              : `${authorName} (@${p.username}) Gönderisi`;
          title = `${snippetTitle} — ${authorName} | Genç Sosyal`;
          description = cleanContent
            ? `${cleanContent.slice(0, 155)}${cleanContent.length > 155 ? "..." : ""}`
            : `${authorName} (@${p.username}) tarafından Genç Sosyal'de paylaşılan gönderiyi inceleyin.`;

          const [mediaRows, likeCountRows, commentCountRows, postCommentRows] =
            await Promise.all([
              db
                .select({ url: postMedia.mediaUrl })
                .from(postMedia)
                .where(eq(postMedia.postId, p.id))
                .limit(1)
                .catch(() => []),
              db
                .select({ count: sql<number>`count(*)` })
                .from(likes)
                .where(eq(likes.postId, p.id))
                .catch(() => [{ count: 0 }]),
              db
                .select({ count: sql<number>`count(*)` })
                .from(comments)
                .where(
                  and(eq(comments.postId, p.id), eq(comments.moderationStatus, "APPROVED"))
                )
                .catch(() => [{ count: 0 }]),
              db
                .select({
                  id: comments.id,
                  content: comments.content,
                  createdAt: comments.createdAt,
                  username: users.username,
                  displayName: profiles.displayName,
                })
                .from(comments)
                .innerJoin(users, eq(comments.userId, users.id))
                .leftJoin(profiles, eq(users.id, profiles.userId))
                .where(
                  and(
                    eq(comments.postId, p.id),
                    eq(comments.moderationStatus, "APPROVED"),
                    eq(users.isActive, true)
                  )
                )
                .orderBy(asc(comments.createdAt))
                .limit(5)
                .catch(() => []),
            ]);

          const likeCount = Number(likeCountRows[0]?.count || 0);
          const commentCount = Number(commentCountRows[0]?.count || 0);
          const viewCount = Number(p.viewCount || 0);

          if (mediaRows.length > 0 && mediaRows[0].url) {
            imageUrl = toAbsoluteUrl(mediaRows[0].url, domain);
          } else if (p.avatarUrl) {
            imageUrl = toAbsoluteUrl(p.avatarUrl, domain);
          }
          ogType = "article";

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              { name: authorName, url: `/profile/${encodeURIComponent(p.username)}` },
              { name: "Gönderi", url: `/post/${p.publicId || p.id}` },
            ]),
            makeWebPageJsonLd(
              domain,
              canonicalUrl,
              title,
              description,
              datePublishedIso,
              dateModifiedIso
            ),
            {
              "@context": "https://schema.org",
              "@type": "SocialMediaPosting",
              headline: title,
              articleBody: p.content || "",
              datePublished: datePublishedIso,
              dateModified: dateModifiedIso,
              url: canonicalUrl,
              image: imageUrl,
              inLanguage: "tr-TR",
              author: {
                "@type": "Person",
                name: authorName,
                url: `${domain}/profile/${encodeURIComponent(p.username)}`,
              },
              publisher: { "@id": `${domain}/#organization` },
              interactionStatistic: [
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/LikeAction",
                  userInteractionCount: likeCount,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/CommentAction",
                  userInteractionCount: commentCount,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/ViewAction",
                  userInteractionCount: viewCount,
                },
              ],
              commentCount,
              comment: postCommentRows.map((c: { content: string; createdAt: Date | null; username: string; displayName: string | null }) => ({
                "@type": "Comment",
                text: c.content,
                dateCreated: c.createdAt?.toISOString(),
                author: {
                  "@type": "Person",
                  name: c.displayName || c.username,
                  url: `${domain}/profile/${encodeURIComponent(c.username)}`,
                },
              })),
            }
          );

          const commentsHtml =
            postCommentRows.length > 0
              ? `<section><h2>Yorumlar (${commentCount})</h2><ul>${postCommentRows
                  .map(
                    (c: { content: string; username: string; displayName: string | null }) =>
                      `<li><strong><a href="/profile/${encodeURIComponent(c.username)}">${escapeHtml(c.displayName || c.username)}</a></strong>: ${escapeHtml(c.content.slice(0, 320))}</li>`
                  )
                  .join("")}</ul></section>`
              : "";

          semanticBody = buildSemanticShell(
            domain,
            `${authorName} (@${p.username})`,
            description,
            `<article><p style="white-space:pre-wrap;font-size:16px;">${linkifyHashtags(p.content || "", domain)}</p><p style="font-size:13px;">Yayın: ${formatDateTr(p.createdAt)} · Beğeni: ${likeCount} · Yorum: ${commentCount} · Görüntülenme: ${viewCount}</p><p><a href="/profile/${encodeURIComponent(p.username)}">@${escapeHtml(p.username)} profilini görüntüle</a></p></article>${commentsHtml}`,
            {
              modifiedDate: formatDateTr(p.updatedAt || p.createdAt),
              authorLabel: `${authorName} (@${p.username})`,
            }
          );
        }
      } else if (profileMatch) {
        routeMatched = true;
        const username = profileMatch[1];
        const userRecord = await db
          .select({
            id: users.id,
            username: users.username,
            isActive: users.isActive,
            displayName: profiles.displayName,
            bio: profiles.bio,
            avatarUrl: profiles.avatarUrl,
            isPrivate: profiles.isPrivate,
            allowSearchEngineIndexing: profiles.allowSearchEngineIndexing,
          })
          .from(users)
          .leftJoin(profiles, eq(users.id, profiles.userId))
          .where(eq(users.username, username))
          .limit(1);

        if (userRecord.length === 0 || !userRecord[0].isActive) {
          isNotFound = true;
          shouldNoIndex = true;
          title = "Kullanıcı Bulunamadı | Genç Sosyal";
          description = "Aradığınız kullanıcı profili mevcut değil veya silinmiş.";
          semanticBody = buildSemanticShell(
            domain,
            "Kullanıcı Bulunamadı",
            "Aradığınız kullanıcı profili mevcut değil veya silinmiş olabilir."
          );
        } else {
          const u = userRecord[0];
          const name = u.displayName || u.username;
          canonicalUrl = `${domain}/profile/${encodeURIComponent(u.username)}`;
          if (u.allowSearchEngineIndexing === false || u.isPrivate) {
            shouldNoIndex = true;
          }

          title = `${name} (@${u.username}) | Genç Sosyal`;
          description = u.bio
            ? u.bio.slice(0, 155) + (u.bio.length > 155 ? "..." : "")
            : `${name} (@${u.username}) profilini Genç Sosyal'de inceleyin. Paylaşımları, projeleri ve topluluk etkinliklerini keşfedin.`;

          imageUrl = toAbsoluteUrl(u.avatarUrl, domain);
          ogType = "profile";

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              {
                name: `${name} (@${u.username})`,
                url: `/profile/${encodeURIComponent(u.username)}`,
              },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "ProfilePage",
              url: canonicalUrl,
              dateModified: dateModifiedIso,
              mainEntity: {
                "@type": "Person",
                name,
                alternateName: `@${u.username}`,
                description,
                image: imageUrl,
                url: canonicalUrl,
              },
            }
          );

          const [userPosts, userProjects] = await Promise.all([
            db
              .select({ id: posts.id, publicId: posts.publicId, content: posts.content, createdAt: posts.createdAt })
              .from(posts)
              .where(
                and(
                  eq(posts.userId, u.id),
                  eq(posts.visibility, "PUBLIC"),
                  eq(posts.moderationStatus, "APPROVED"),
                  isNull(posts.communityId)
                )
              )
              .orderBy(desc(posts.createdAt))
              .limit(6)
              .catch(() => []),
            db
              .select({ id: projects.id, title: projects.title, category: projects.category })
              .from(projects)
              .where(eq(projects.userId, u.id))
              .orderBy(desc(projects.createdAt))
              .limit(6)
              .catch(() => []),
          ]);

          const sections: string[] = [];
          if (userProjects.length > 0) {
            sections.push(
              `<section><h2>Projeler</h2><ul>${userProjects
                .map(
                  (proj: { id: number; title: string; category: string }) =>
                    `<li><a href="/projects/${proj.id}">${escapeHtml(proj.title)}</a> (${escapeHtml(proj.category)})</li>`
                )
                .join("")}</ul></section>`
            );
          }
          if (userPosts.length > 0) {
            sections.push(
              `<section><h2>Son Gönderiler</h2><ul>${userPosts
                .map(
                  (post: { id: number; publicId?: string; content: string | null }) =>
                    `<li><a href="/post/${post.publicId || post.id}">${escapeHtml((post.content || "Gönderi").slice(0, 140))}</a></li>`
                )
                .join("")}</ul></section>`
            );
          }

          semanticBody = buildSemanticShell(
            domain,
            `${name} (@${u.username})`,
            u.bio || "Genç Sosyal üyesi ve genç üretici profili.",
            sections.join(""),
            { authorLabel: `${name} (@${u.username})` }
          );
        }
      } else if (projectMatch) {
        routeMatched = true;
        const projectId = parseSafePgInt(projectMatch[1]);
        const projectRecord = projectId
          ? await db
              .select({
                id: projects.id,
                title: projects.title,
                description: projects.description,
                detailedDescription: projects.detailedDescription,
                category: projects.category,
                status: projects.status,
                projectUrl: projects.projectUrl,
                githubUrl: projects.githubUrl,
                imageUrl: projects.imageUrl,
                createdAt: projects.createdAt,
                updatedAt: projects.updatedAt,
                authorUsername: users.username,
                authorDisplayName: profiles.displayName,
                authorIsActive: users.isActive,
                allowSearchEngineIndexing: profiles.allowSearchEngineIndexing,
                userIsPrivate: profiles.isPrivate,
              })
              .from(projects)
              .innerJoin(users, eq(projects.userId, users.id))
              .leftJoin(profiles, eq(users.id, profiles.userId))
              .where(eq(projects.id, projectId))
              .limit(1)
          : [];

        if (projectRecord.length === 0 || !projectRecord[0].authorIsActive) {
          isNotFound = true;
          shouldNoIndex = true;
          title = "Proje Bulunamadı | Genç Sosyal";
          description = "Aradığınız proje yayından kaldırılmış veya silinmiş olabilir.";
          semanticBody = buildSemanticShell(
            domain,
            "Proje Bulunamadı",
            "Aradığınız proje mevcut değil veya silinmiş olabilir."
          );
        } else {
          const prj = projectRecord[0];
          const creatorName = prj.authorDisplayName || prj.authorUsername;
          canonicalUrl = `${domain}/projects/${prj.id}`;
          datePublishedIso = prj.createdAt?.toISOString() || PLATFORM_PUBLISHED_ISO;
          dateModifiedIso =
            prj.updatedAt?.toISOString() ||
            prj.createdAt?.toISOString() ||
            PLATFORM_MODIFIED_ISO;

          if (prj.allowSearchEngineIndexing === false || prj.userIsPrivate) {
            shouldNoIndex = true;
          }

          title = `${prj.title} — Proje | Genç Sosyal`;
          description = prj.description
            ? prj.description.slice(0, 155) + (prj.description.length > 155 ? "..." : "")
            : "Genç Sosyal'de geliştirilen yenilikçi projeyi inceleyin.";
          imageUrl = toAbsoluteUrl(prj.imageUrl, domain);

          const [pLikeRows, pCommentCountRows, pCommentRows] = await Promise.all([
            db
              .select({ count: sql<number>`count(*)` })
              .from(projectLikes)
              .where(eq(projectLikes.projectId, prj.id))
              .catch(() => [{ count: 0 }]),
            db
              .select({ count: sql<number>`count(*)` })
              .from(projectComments)
              .where(
                and(
                  eq(projectComments.projectId, prj.id),
                  eq(projectComments.moderationStatus, "APPROVED")
                )
              )
              .catch(() => [{ count: 0 }]),
            db
              .select({
                id: projectComments.id,
                content: projectComments.content,
                createdAt: projectComments.createdAt,
                username: users.username,
                displayName: profiles.displayName,
              })
              .from(projectComments)
              .innerJoin(users, eq(projectComments.userId, users.id))
              .leftJoin(profiles, eq(users.id, profiles.userId))
              .where(
                and(
                  eq(projectComments.projectId, prj.id),
                  eq(projectComments.moderationStatus, "APPROVED"),
                  eq(users.isActive, true)
                )
              )
              .orderBy(asc(projectComments.createdAt))
              .limit(5)
              .catch(() => []),
          ]);

          const pLikes = Number(pLikeRows[0]?.count || 0);
          const pComments = Number(pCommentCountRows[0]?.count || 0);

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              { name: "Projeler", url: "/projects" },
              { name: prj.title, url: `/projects/${prj.id}` },
            ]),
            makeWebPageJsonLd(
              domain,
              canonicalUrl,
              title,
              description,
              datePublishedIso,
              dateModifiedIso
            ),
            {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: prj.title,
              description,
              applicationCategory: prj.category || "DeveloperApplication",
              operatingSystem: "All",
              url: canonicalUrl,
              image: imageUrl,
              datePublished: datePublishedIso,
              dateModified: dateModifiedIso,
              author: {
                "@type": "Person",
                name: creatorName,
                url: `${domain}/profile/${encodeURIComponent(prj.authorUsername)}`,
              },
              publisher: { "@id": `${domain}/#organization` },
              offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
              interactionStatistic: [
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/LikeAction",
                  userInteractionCount: pLikes,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: "https://schema.org/CommentAction",
                  userInteractionCount: pComments,
                },
              ],
            }
          );

          const pCommentsHtml =
            pCommentRows.length > 0
              ? `<section><h2>Proje Yorumları (${pComments})</h2><ul>${pCommentRows
                  .map(
                    (c: { content: string; username: string; displayName: string | null }) =>
                      `<li><strong><a href="/profile/${encodeURIComponent(c.username)}">${escapeHtml(c.displayName || c.username)}</a></strong>: ${escapeHtml(c.content.slice(0, 320))}</li>`
                  )
                  .join("")}</ul></section>`
              : "";

          semanticBody = buildSemanticShell(
            domain,
            prj.title,
            prj.description || description,
            `<p>Geliştirici: <a href="/profile/${encodeURIComponent(prj.authorUsername)}">${escapeHtml(creatorName)}</a> · Kategori: <strong>${escapeHtml(prj.category)}</strong> · Durum: <strong>${escapeHtml(prj.status || "Aktif")}</strong> · Beğeni: ${pLikes} · Yorum: ${pComments}</p>${
              prj.detailedDescription
                ? `<section><h2>Proje Detayları</h2><p style="white-space:pre-wrap;">${escapeHtml(prj.detailedDescription.slice(0, 1200))}</p></section>`
                : ""
            }${pCommentsHtml}`,
            {
              modifiedDate: formatDateTr(prj.updatedAt || prj.createdAt),
              authorLabel: `${creatorName} (@${prj.authorUsername})`,
            }
          );
        }
      } else if (communityMatch) {
        routeMatched = true;
        const communitySlug = communityMatch[1];
        const commRecord = await db
          .select({
            id: communities.id,
            name: communities.name,
            slug: communities.slug,
            description: communities.description,
            avatarUrl: communities.avatarUrl,
            isPrivate: communities.isPrivate,
            ownerUsername: users.username,
          })
          .from(communities)
          .innerJoin(users, eq(communities.ownerId, users.id))
          .where(and(eq(communities.slug, communitySlug), isNull(communities.deletedAt)))
          .limit(1);

        if (commRecord.length === 0) {
          isNotFound = true;
          shouldNoIndex = true;
          title = "Topluluk Bulunamadı | Genç Sosyal";
          description = "Aradığınız topluluk mevcut değil veya silinmiş.";
          semanticBody = buildSemanticShell(
            domain,
            "Topluluk Bulunamadı",
            "Aradığınız topluluk kaldırılmış olabilir."
          );
        } else {
          const c = commRecord[0];
          if (c.isPrivate) shouldNoIndex = true;
          canonicalUrl = `${domain}/communities/${encodeURIComponent(c.slug)}`;
          title = `${c.name} — Topluluk | Genç Sosyal`;
          description = c.description
            ? c.description.slice(0, 155) + (c.description.length > 155 ? "..." : "")
            : `${c.name} topluluğuna katılın, tartışmalara dahil olun ve genç üreticilerle iş birliği yapın.`;
          imageUrl = toAbsoluteUrl(c.avatarUrl, domain);

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              { name: "Topluluklar", url: "/communities" },
              { name: c.name, url: `/communities/${encodeURIComponent(c.slug)}` },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              name: c.name,
              description,
              url: canonicalUrl,
              image: imageUrl,
            }
          );

          semanticBody = buildSemanticShell(
            domain,
            c.name,
            c.description || description,
            `<p>Kurucu: <a href="/profile/${encodeURIComponent(c.ownerUsername)}">@${escapeHtml(c.ownerUsername)}</a></p>`
          );
        }
      } else if (teamMatch) {
        routeMatched = true;
        const teamSlug = teamMatch[1];
        const teamRecord = await db
          .select({
            id: teams.id,
            name: teams.name,
            slug: teams.slug,
            description: teams.description,
            category: teams.category,
            visibility: teams.visibility,
            memberCount: teams.memberCount,
            maxMembers: teams.maxMembers,
            avatarUrl: teams.avatarUrl,
            ownerUsername: users.username,
          })
          .from(teams)
          .innerJoin(users, eq(teams.ownerId, users.id))
          .where(and(eq(teams.slug, teamSlug), isNull(teams.deletedAt)))
          .limit(1);

        if (teamRecord.length === 0) {
          isNotFound = true;
          shouldNoIndex = true;
          title = "Takım Bulunamadı | Genç Sosyal";
          description = "Aradığınız takım mevcut değil veya kaldırılmış olabilir.";
          semanticBody = buildSemanticShell(
            domain,
            "Takım Bulunamadı",
            "Aradığınız takım mevcut değil veya silinmiş olabilir."
          );
        } else {
          const t = teamRecord[0];
          if (t.visibility !== "PUBLIC") shouldNoIndex = true;
          canonicalUrl = `${domain}/teams/${encodeURIComponent(t.slug)}`;
          title = `${t.name} — Takım | Genç Sosyal`;
          description = t.description
            ? t.description.slice(0, 155) + (t.description.length > 155 ? "..." : "")
            : `${t.name} takımını inceleyin, ekip arkadaşlarıyla tanışın ve birlikte proje geliştirin.`;
          imageUrl = toAbsoluteUrl(t.avatarUrl, domain);

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              { name: "Takımlar", url: "/teams" },
              { name: t.name, url: `/teams/${encodeURIComponent(t.slug)}` },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              name: t.name,
              description,
              url: canonicalUrl,
              image: imageUrl,
            }
          );

          semanticBody = buildSemanticShell(
            domain,
            t.name,
            t.description || description,
            `<p>Kategori: <strong>${escapeHtml(t.category)}</strong> · ${t.memberCount}/${t.maxMembers} Üye · Kaptan: <a href="/profile/${encodeURIComponent(t.ownerUsername)}">@${escapeHtml(t.ownerUsername)}</a></p>`
          );
        }
      } else if (hashtagMatch) {
        routeMatched = true;
        const tagName = decodeURIComponent(hashtagMatch[1]);
        canonicalUrl = `${domain}/hashtags/${encodeURIComponent(tagName)}`;
        title = `#${tagName} Paylaşımları ve Gündem Akışı | Genç Sosyal`;
        description = `Genç Sosyal #${tagName} etiketi altındaki en güncel gönderiler, öğrenci projeleri, kod tartışmaları, ilgili etiketler ve topluluk paylaşımları.`;

        let tagPosts: Array<{
          id: number;
          publicId: string;
          content: string | null;
          username: string;
          createdAt: Date;
        }> = [];
        let totalTagUsage = 0;
        let relatedTags: Array<{ name: string; usageCount: number }> = [];

        try {
          const [tagRowList, popTags] = await Promise.all([
            db
              .select({ id: hashtags.id, usageCount: hashtags.usageCount })
              .from(hashtags)
              .where(eq(hashtags.name, tagName.toLowerCase()))
              .limit(1),
            db
              .select({ name: hashtags.name, usageCount: hashtags.usageCount })
              .from(hashtags)
              .where(gt(hashtags.usageCount, 0))
              .orderBy(desc(hashtags.usageCount))
              .limit(12),
          ]);

          relatedTags = popTags.filter(
            (t: { name: string; usageCount: number }) =>
              t.name.toLowerCase() !== tagName.toLowerCase()
          );

          if (tagRowList.length > 0) {
            totalTagUsage = tagRowList[0].usageCount || 0;
            tagPosts = await db
              .select({
                id: posts.id,
                publicId: posts.publicId,
                content: posts.content,
                username: users.username,
                createdAt: posts.createdAt,
              })
              .from(postHashtags)
              .innerJoin(posts, eq(postHashtags.postId, posts.id))
              .innerJoin(users, eq(posts.userId, users.id))
              .where(
                and(
                  eq(postHashtags.hashtagId, tagRowList[0].id),
                  eq(posts.visibility, "PUBLIC"),
                  eq(posts.moderationStatus, "APPROVED"),
                  eq(users.isActive, true)
                )
              )
              .orderBy(desc(posts.createdAt))
              .limit(15);
          }
        } catch {
          // Non-fatal
        }

        const effectiveCount = Math.max(totalTagUsage, tagPosts.length);
        const latestPostDateIso =
          tagPosts.length > 0 && tagPosts[0].createdAt
            ? tagPosts[0].createdAt.toISOString()
            : PLATFORM_MODIFIED_ISO;
        dateModifiedIso = latestPostDateIso;

        const tagFaqs: GuideFaqItem[] = [
          {
            question: `Genç Sosyal'de #${tagName} etiketiyle nasıl paylaşım yapılır?`,
            answer: `Ücretsiz (0 TL) Genç Sosyal hesabınızla gönderi oluşturma ekranını açın, metninize #${tagName} etiketini ekleyin ve dilerseniz 15 MB'a kadar görsel veya 100 MB'a kadar video yükleyerek paylaşın. Gönderiniz anında #${tagName} gündem akışında listelenir.`,
          },
          {
            question: `#${tagName} etiketi altındaki içerikleri görmek için giriş yapmak zorunlu mu?`,
            answer: `Hayır. Herkese açık olarak paylaşılan #${tagName} gönderilerini, ilgili projeleri ve topluluk tartışmalarını hesap açmadan okuyabilir; beğenmek, yorum yapmak veya yeni gönderi eklemek istediğinizde ücretsiz giriş yapabilirsiniz.`,
          },
          {
            question: `#${tagName} için Genç AI etiket ve metin desteği nasıl kullanılır?`,
            answer: `Gönderi oluşturma ekranındaki satır içi Genç AI (Huwen 1.1 & 1.9) aracını kullanarak #${tagName} konulu taslağınızı düzenleyebilir, teknik açıklamanızı netleştirebilir ve konuya uygun ek Türkçe etiket önerileri alabilirsiniz.`,
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Keşfet", url: "/explore" },
            { name: `#${tagName}`, url: `/hashtags/${encodeURIComponent(tagName)}` },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: canonicalUrl,
            inLanguage: "tr-TR",
            dateModified: dateModifiedIso,
            numberOfItems: effectiveCount,
          },
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "hashtags",
            name: `Genç Sosyal #${tagName} Etiket Akışı`,
            url: canonicalUrl,
            description,
            serviceType: "Etiket Bazlı Topluluk İçerik Akışı",
          }),
          makeFaqJsonLd(tagFaqs)
        );

        const overviewHtml = `<section><h2>#${escapeHtml(tagName)} Hakkında Özet ve İstatistikler</h2><p><strong>#${escapeHtml(tagName)}</strong> etiketi, Türkiye'nin 81 ilindeki genç üreticilerin, lise ve üniversite öğrencilerinin Genç Sosyal üzerinde bu başlık altında paylaştığı gönderileri, proje güncellemelerini ve topluluk tartışmalarını tek sayfada bir araya getirir. Bu etiket altında şu ana kadar <strong>${effectiveCount}</strong> kayıtlı kullanım ve en son <strong>${formatDateTr(latestPostDateIso)}</strong> tarihli güncelleme yer almaktadır.</p><p>Genç Sosyal'de tüm etiket sayfaları %100 Türkçe ve 0 TL erişimlidir. Gönderilerinize 15 MB'a kadar görsel, 100 MB'a kadar video ve 5–30 saniye Apple Music / iTunes müzik önizlemesi ekleyebilir; dilerseniz gönderi oluşturucudaki satır içi <a href="/ai">Genç AI (Huwen 1.1 &amp; 1.9)</a> yardımcısıyla metninizi ve etiketlerinizi saniyeler içinde iyileştirebilirsiniz.</p></section>`;

        const howToContributeHtml = `<section><h2>#${escapeHtml(tagName)} Etiketine Nasıl Katkı Sunabilirsiniz?</h2><ol><li><strong>Gönderi veya Proje Paylaşın:</strong> Metninizin içine <code>#${escapeHtml(tagName)}</code> yazarak deneyiminizi, kod parçanızı, ekran görüntünüzü veya sorunuzu yayınlayın.</li><li><strong>Topluluk ve Takımlarla Bağlantı Kurun:</strong> Aynı alandaki kulüplere <a href="/communities">Topluluklar</a> üzerinden katılın veya <a href="/teams">Takımlar</a> sayfasında ekip arkadaşı arayın.</li><li><strong>Portföyünüzü Büyütün:</strong> Çalışan demo veya GitHub deponuz varsa <a href="/projects">Proje Vitrini</a> altında kalıcı bir proje kartı oluşturun ve #${escapeHtml(tagName)} etiketiyle duyurun.</li></ol></section>`;

        const listHtml =
          tagPosts.length > 0
            ? `<section><h2>#${escapeHtml(tagName)} Etiketli Son Gönderiler (${tagPosts.length})</h2><ul>${tagPosts
                .map(
                  (p) =>
                    `<li><a href="/post/${p.publicId || p.id}">${escapeHtml((p.content || "Gönderi").slice(0, 180))}</a> — <a href="/profile/${encodeURIComponent(p.username)}">@${escapeHtml(p.username)}</a> (${formatDateTr(p.createdAt)})</li>`
                )
                .join("")}</ul></section>`
            : `<section><h2>#${escapeHtml(tagName)} Etiketindeki İlk Paylaşımı Sen Yap</h2><p>Bu etiket altında henüz herkese açık bir gönderi listelenmiyor. <a href="/register">Ücretsiz Genç Sosyal hesabını açarak</a> veya <a href="/login">giriş yaparak</a> #${escapeHtml(tagName)} konusundaki ilk tartışmayı, projeyi ya da kaynağı toplulukla paylaşabilirsin.</p></section>`;

        const relatedTagsHtml =
          relatedTags.length > 0
            ? `<section><h2>İlgili Popüler Etiketler</h2><p>${relatedTags
                .slice(0, 10)
                .map(
                  (t) =>
                    `<a href="/hashtags/${encodeURIComponent(t.name)}" style="margin-right:12px;">#${escapeHtml(t.name)} (${t.usageCount})</a>`
                )
                .join("")}</p></section>`
            : `<section><h2>İlgili Keşif Alanları</h2><p><a href="/explore">Keşfet Akışı</a> · <a href="/projects">Proje Vitrini</a> · <a href="/communities">Yazılım Toplulukları</a> · <a href="/teams">TEKNOFEST Takımları</a> · <a href="/rehber">Rehber Merkezi</a></p></section>`;

        semanticBody = buildSemanticShell(
          domain,
          `#${tagName} — Genç Sosyal Etiket Akışı`,
          description,
          `${overviewHtml}${listHtml}${howToContributeHtml}${relatedTagsHtml}${renderFaqSectionHtml(tagFaqs, `#${tagName} Hakkında Sıkça Sorulan Sorular`)}`,
          { modifiedDate: formatDateTr(latestPostDateIso) }
        );
      } else if (cleanPath === "/" || cleanPath === "/feed") {
        routeMatched = true;
        canonicalUrl = cleanPath === "/feed" ? `${domain}/feed` : `${domain}/`;
        title = "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı";
        description =
          "Türkiye'nin 81 ilindeki genç üreticiler için 0 TL ücretsiz sosyal ağ: akış, Scroll kısa videoları, proje vitrini, yazılım toplulukları, TEKNOFEST takımları, Genç Quiz ve Genç AI (Huwen 1.1 & 1.9).";

        const [
          homeProjects,
          homeCommunities,
          homeTeams,
          homePosts,
          homeTags,
          postCountRes,
          projectCountRes,
          commCountRes,
          teamCountRes,
          tagCountRes,
        ] = await Promise.all([
          db
            .select({ id: projects.id, title: projects.title, category: projects.category })
            .from(projects)
            .orderBy(desc(projects.createdAt))
            .limit(6)
            .catch(() => []),
          db
            .select({ slug: communities.slug, name: communities.name })
            .from(communities)
            .where(and(isNull(communities.deletedAt), eq(communities.isPrivate, false)))
            .limit(6)
            .catch(() => []),
          db
            .select({ slug: teams.slug, name: teams.name, category: teams.category })
            .from(teams)
            .where(and(isNull(teams.deletedAt), eq(teams.visibility, "PUBLIC")))
            .orderBy(desc(teams.updatedAt))
            .limit(6)
            .catch(() => []),
          db
            .select({ id: posts.id, publicId: posts.publicId, content: posts.content, username: users.username })
            .from(posts)
            .innerJoin(users, eq(posts.userId, users.id))
            .where(
              and(
                eq(posts.visibility, "PUBLIC"),
                eq(posts.moderationStatus, "APPROVED"),
                isNull(posts.communityId),
                eq(users.isActive, true)
              )
            )
            .orderBy(desc(posts.createdAt))
            .limit(6)
            .catch(() => []),
          db
            .select({ name: hashtags.name, usageCount: hashtags.usageCount })
            .from(hashtags)
            .where(gt(hashtags.usageCount, 0))
            .orderBy(desc(hashtags.usageCount))
            .limit(8)
            .catch(() => []),
          db
            .select({ count: sql<number>`count(*)` })
            .from(posts)
            .where(and(eq(posts.visibility, "PUBLIC"), eq(posts.moderationStatus, "APPROVED")))
            .catch(() => [{ count: 0 }]),
          db
            .select({ count: sql<number>`count(*)` })
            .from(projects)
            .catch(() => [{ count: 0 }]),
          db
            .select({ count: sql<number>`count(*)` })
            .from(communities)
            .where(and(isNull(communities.deletedAt), eq(communities.isPrivate, false)))
            .catch(() => [{ count: 0 }]),
          db
            .select({ count: sql<number>`count(*)` })
            .from(teams)
            .where(and(isNull(teams.deletedAt), eq(teams.visibility, "PUBLIC")))
            .catch(() => [{ count: 0 }]),
          db
            .select({ count: sql<number>`count(*)` })
            .from(hashtags)
            .where(gt(hashtags.usageCount, 0))
            .catch(() => [{ count: 0 }]),
        ]);

        const livePostCount = Number(postCountRes[0]?.count || 0);
        const liveProjectCount = Number(projectCountRes[0]?.count || 0);
        const liveCommCount = Number(commCountRes[0]?.count || 0);
        const liveTeamCount = Number(teamCountRes[0]?.count || 0);
        const liveTagCount = Number(tagCountRes[0]?.count || 0);

        extraJsonLd.push(
          makeBreadcrumb(domain, [{ name: "Ana Sayfa", url: "/" }]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "home",
            name: "Genç Sosyal Platformu",
            url: canonicalUrl,
            description,
            applicationCategory: "SocialNetworkingApplication",
            serviceType: "Türkiye Gençlik Sosyal Ağı, Proje Vitrini, Takımlar ve Genç AI",
          }),
          makeFaqJsonLd(HOME_FAQS)
        );

        const factsTableHtml = `<section><h2>Ölçülebilir Platform Özellikleri ve Teknik Veriler</h2><p>Genç Sosyal platformunun güncel canlı dizininde <strong>${livePostCount}</strong> herkese açık gönderi, <strong>${liveProjectCount}</strong> proje kartı, <strong>${liveCommCount}</strong> açık topluluk, <strong>${liveTeamCount}</strong> aktif takım ve <strong>${liveTagCount}</strong> gündem etiketi yer almaktadır. Aşağıdaki tabloda platformun temel teknik limitleri ve güvenlik standartları özetlenmiştir:</p><table><thead><tr><th>Özellik / Politika</th><th>Somut Değer</th><th>Açıklama</th></tr></thead><tbody>${PLATFORM_FACTS.map(
          (f) =>
            `<tr><td><strong>${escapeHtml(f.label)}</strong></td><td>${escapeHtml(f.value)}</td><td>${escapeHtml(f.detail)}</td></tr>`
        ).join("")}</tbody></table></section>`;

        const modulesOverviewHtml = `<section><h2>Genç Sosyal Ekosisteminin Çekirdek Modülleri</h2><ul><li><strong><a href="/explore">Sosyal Akış ve Keşfet</a>:</strong> Türkiye'nin 81 ilinden öğrenci ve geliştirici paylaşımları, anketler, etiket gündemi ve 5–30 saniyelik Apple Music / iTunes önizleme entegrasyonu.</li><li><strong><a href="/scroll">Scroll Kısa Videolar</a>:</strong> 100 MB'a kadar desteklenen dikey ve yatay teknoloji, proje demosu ve kampüs videoları için odaklanmış izleme deneyimi.</li><li><strong><a href="/projects">Proje Sergileme Vitrini</a>:</strong> GitHub deposu, canlı demo bağlantısı, kapak görseli ve kategori etiketleriyle Google'da indekslenen kalıcı öğrenci portföyü.</li><li><strong><a href="/communities">Yazılım ve Öğrenci Toplulukları</a>:</strong> Web, mobil, yapay zekâ, siber güvenlik, tasarım ve üniversite kulüpleri için 0 TL ücretli moderasyonlu gruplar.</li><li><strong><a href="/teams">TEKNOFEST ve Yarışma Takımları</a>:</strong> 30 Eylül – 4 Ekim 2026 Şanlıurfa GAP Havalimanı TEKNOFEST dönemi ve tüm teknoloji yarışmaları için 2–10 kişilik ekip kurma ve rol bazlı üye bulma sistemi.</li><li><strong><a href="/ai">Genç AI (Huwen 1.1 &amp; 1.9)</a>:</strong> Hızlı sorular için Huwen 1.1, derin kodlama ve teknik analiz için Huwen 1.9; 4 uzman mod (Genel, Yaratıcı Yazar, Kod &amp; Teknoloji, Ders &amp; Özet) ve gönderi ekranında satır içi yazım desteği.</li><li><strong><a href="/quiz">Genç Quiz</a> ve <a href="/youth-league">19 Mayıs Gençlik Ligi</a>:</strong> 2–50 oyunculu, 10–60 saniye/soru tempolu canlı WebSocket bilgi yarışması odaları ve sezonluk 1v1 bilgi düelloları.</li></ul></section>`;

        const liveSections: string[] = [];
        if (homePosts.length > 0) {
          liveSections.push(
            `<section><h2>Güncel Paylaşımlar</h2><ul>${homePosts
              .map(
                (p: { id: number; publicId?: string; content: string | null; username: string }) =>
                  `<li><a href="/post/${p.publicId || p.id}">${escapeHtml((p.content || "Gönderi").slice(0, 140))}</a> — <a href="/profile/${encodeURIComponent(p.username)}">@${escapeHtml(p.username)}</a></li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeProjects.length > 0) {
          liveSections.push(
            `<section><h2>Öne Çıkan Projeler</h2><ul>${homeProjects
              .map(
                (hp: { id: number; title: string; category: string }) =>
                  `<li><a href="/projects/${hp.id}">${escapeHtml(hp.title)}</a> (${escapeHtml(hp.category)})</li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeTeams.length > 0) {
          liveSections.push(
            `<section><h2>Aktif Takımlar</h2><ul>${homeTeams
              .map(
                (ht: { slug: string; name: string; category: string }) =>
                  `<li><a href="/teams/${encodeURIComponent(ht.slug)}">${escapeHtml(ht.name)}</a> (${escapeHtml(ht.category)})</li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeCommunities.length > 0) {
          liveSections.push(
            `<section><h2>Popüler Topluluklar</h2><ul>${homeCommunities
              .map(
                (hc: { slug: string; name: string }) =>
                  `<li><a href="/communities/${encodeURIComponent(hc.slug)}">${escapeHtml(hc.name)}</a></li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeTags.length > 0) {
          liveSections.push(
            `<section><h2>Popüler Etiketler</h2><p>${homeTags
              .map(
                (t: { name: string; usageCount: number }) =>
                  `<a href="/hashtags/${encodeURIComponent(t.name)}" style="margin-right:12px;">#${escapeHtml(t.name)}</a>`
              )
              .join("")}</p></section>`
          );
        }

        const guidesSectionHtml = `<section><h2>Türkçe Rehber Merkezi (/rehber)</h2><p>Genç Sosyal'de üretmeye, TEKNOFEST takımı kurmaya ve öğrenci portföyü oluşturmaya yönelik adım adım kılavuzlarımız:</p><ul>${GUIDES.map(
          (g) =>
            `<li><a href="/rehber/${encodeURIComponent(g.slug)}">${escapeHtml(g.title)}</a> — ${escapeHtml(g.metaDescription)}</li>`
        ).join("")}</ul></section>`;

        const faqHtml = renderFaqSectionHtml(HOME_FAQS, "Genç Sosyal Hakkında Sıkça Sorulan Sorular");

        const directAnswerLead =
          "Genç Sosyal, Türkiye'nin 81 ilindeki 15 yaş ve üzeri lise öğrencileri, üniversiteliler, yazılımcılar ve genç üreticiler için Bitlis / Türkiye merkezli ekip tarafından geliştirilen 0 TL ücretsiz ve %100 Türkçe sosyal ağ platformudur. Tek Genç One hesabıyla sosyal akış, Scroll kısa videoları, proje vitrini, topluluklar, TEKNOFEST takımları, Genç Quiz ve Genç AI (Huwen 1.1 & 1.9) araçlarını güvenli biçimde sunar.";

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı",
          directAnswerLead,
          `${factsTableHtml}${modulesOverviewHtml}${liveSections.join("")}${guidesSectionHtml}${faqHtml}`
        );
      } else if (cleanPath === "/explore") {
        routeMatched = true;
        canonicalUrl = `${domain}/explore`;
        title = "Keşfet — Gündem, Etiketler ve Topluluk | Genç Sosyal";
        description =
          "Genç Sosyal Keşfet ile güncel paylaşımları, popüler etiketleri, teknoloji projelerini, aktif toplulukları ve genç geliştiricileri keşfet.";

        if (req.query.q) {
          shouldNoIndex = true;
          title = `"${String(req.query.q).slice(0, 60)}" Arama Sonuçları | Genç Sosyal`;
        }

        const [topTags, recentPosts] = await Promise.all([
          db
            .select({ name: hashtags.name, usageCount: hashtags.usageCount })
            .from(hashtags)
            .where(gt(hashtags.usageCount, 0))
            .orderBy(desc(hashtags.usageCount))
            .limit(12)
            .catch(() => []),
          db
            .select({ id: posts.id, publicId: posts.publicId, content: posts.content, username: users.username })
            .from(posts)
            .innerJoin(users, eq(posts.userId, users.id))
            .where(
              and(
                eq(posts.visibility, "PUBLIC"),
                eq(posts.moderationStatus, "APPROVED"),
                eq(users.isActive, true)
              )
            )
            .orderBy(desc(posts.createdAt))
            .limit(10)
            .catch(() => []),
        ]);

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Keşfet", url: "/explore" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        const sections: string[] = [];
        sections.push(
          `<section><h2>Genç Sosyal Keşfet Akışında Neler Var?</h2><p>Keşfet sayfası, Türkiye'nin 81 ilinden gençlerin yazılım, yapay zekâ, TEKNOFEST, üniversite yaşamı, tasarım ve girişimcilik alanlarında paylaştığı güncel gönderileri, anketleri ve etiketleri tek ekranda toplar. Tüm içerikler 0 TL ücretle ve giriş yapma zorunluluğu olmadan incelenebilir.</p></section>`
        );
        if (topTags.length > 0) {
          sections.push(
            `<section><h2>Popüler Etiketler</h2><p>${topTags
              .map(
                (t: { name: string; usageCount: number }) =>
                  `<a href="/hashtags/${encodeURIComponent(t.name)}" style="margin-right:10px;">#${escapeHtml(t.name)}</a>`
              )
              .join("")}</p></section>`
          );
        }
        if (recentPosts.length > 0) {
          sections.push(
            `<section><h2>Öne Çıkan Gönderiler</h2><ul>${recentPosts
              .map(
                (p: { id: number; publicId?: string; content: string | null; username: string }) =>
                  `<li><a href="/post/${p.publicId || p.id}">${escapeHtml((p.content || "Gönderi").slice(0, 150))}</a> — @${escapeHtml(p.username)}</li>`
              )
              .join("")}</ul></section>`
          );
        }

        semanticBody = buildSemanticShell(
          domain,
          "Keşfet — Gündem, Etiketler ve Topluluk",
          description,
          sections.join("")
        );
      } else if (cleanPath === "/communities") {
        routeMatched = true;
        canonicalUrl = `${domain}/communities`;
        title = "Genç Sosyal Topluluklar — Yazılım Geliştirme ve Öğrenci Kulüpleri";
        description =
          "Türkiye'nin 81 ilindeki yazılım geliştirme topluluklarına, üniversite öğrenci kulüplerine, yapay zekâ, tasarım, robotik ve girişimcilik gruplarına 0 TL ücretle katıl veya kendi kulübünü kur.";

        const list = await db
          .select({
            slug: communities.slug,
            name: communities.name,
            description: communities.description,
          })
          .from(communities)
          .where(and(isNull(communities.deletedAt), eq(communities.isPrivate, false)))
          .orderBy(desc(communities.createdAt))
          .limit(20)
          .catch(() => []);

        const commFaqs: GuideFaqItem[] = [
          {
            question: "Genç Sosyal'de yazılım veya öğrenci topluluğu kurmak ücretli mi?",
            answer:
              "Hayır, Genç Sosyal Topluluklar modülünde hem açık hem de üyelik onaylı öğrenci kulüpleri ve yazılım toplulukları kurmak tamamen 0 TL'dir.",
          },
          {
            question: "Topluluk içinde hangi etkinlik ve paylaşımlar yapılabilir?",
            answer:
              "Üyeler teknik tartışmalar, proje duyuruları, 15 MB görsel ve 100 MB video paylaşımları yapabilir; ayrıca 2–50 oyunculu canlı Genç Quiz odaları açarak bilgi yarışmaları düzenleyebilir.",
          },
          {
            question: "Üniversite kulübü liderleri Mavi Tik alabilir mi?",
            answer:
              "Evet. Genç Sosyal'in 5 ücretsiz doğrulama kategorisinden biri olan Topluluk Lideri kapsamında 7 kriteri karşılayan kulüp yöneticileri 0 TL ücretle Mavi Tik başvurusu yapabilir.",
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Topluluklar", url: "/communities" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "communities",
            name: "Genç Sosyal Topluluklar",
            url: canonicalUrl,
            description,
            serviceType: "Yazılım Geliştirme Topluluğu ve Öğrenci Kulüpleri Platformu",
          }),
          makeFaqJsonLd(commFaqs)
        );

        const editorialHtml = `<section><h2>Türkiye'de Yazılım Geliştirme Toplulukları ve Öğrenci Kulüpleri</h2><p>Genç Sosyal Topluluklar dizini, Türkiye'nin 81 ilindeki lise ve üniversite öğrencilerini yazılım geliştirme, yapay zekâ, siber güvenlik, robotik, mobil uygulama, UI/UX tasarım ve girişimcilik ekseninde bir araya getirir. Dağınık sohbet gruplarında kaybolan teknik bilgi yerine aranabilir, moderasyonlu ve kalıcı bir kulüp arşivi sunar.</p><p>Her topluluk kendine özel kalıcı bağlantıya (<code>/communities/topluluk-adi</code>), kurucu ve moderatör rollerine, açık veya onaylı üyelik politikasına sahiptir. Topluluk içi tartışmalarınızı <a href="/projects">Proje Vitrini</a> kartlarıyla birleştirebilir, hafta sonu <a href="/quiz">Genç Quiz</a> üzerinden 2–50 kişilik canlı bilgi yarışmaları düzenleyebilir ve <a href="/rehber/yazilim-gelistirme-toplulugu-turkiye">Türkiye Yazılım Topluluğu Rehberi</a> yazımızdan kulüp büyütme adımlarını inceleyebilirsiniz.</p></section><section><h2>Öne Çıkan Topluluk Kategorileri</h2><ul><li><strong>Web &amp; Full-Stack Yazılım:</strong> TypeScript, React, Node.js, PostgreSQL, API mimarisi ve açık kaynak katkıları.</li><li><strong>Yapay Zekâ &amp; Veri Bilimi:</strong> Python, makine öğrenmesi, LLM uygulama geliştirme ve Genç AI prompt paylaşımı.</li><li><strong>Üniversite &amp; Lise Teknoloji Kulüpleri:</strong> Kampüs duyuruları, hackathon ekipleri ve TEKNOFEST hazırlık grupları.</li><li><strong>Siber Güvenlik, Oyun &amp; Tasarım:</strong> CTF çalışma odaları, Unity/Godot projeleri ve ürün tasarımı geri bildirimleri.</li></ul></section>`;

        const listHtml =
          list.length > 0
            ? `<section><h2>Aktif Açık Topluluklar (${list.length})</h2><ul>${list
                .map(
                  (c: { slug: string; name: string; description: string | null }) =>
                    `<li><a href="/communities/${encodeURIComponent(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml((c.description || "").slice(0, 160))}</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal Topluluklar — Yazılım Geliştirme ve Öğrenci Kulüpleri",
          description,
          `${editorialHtml}${listHtml}${renderFaqSectionHtml(commFaqs)}`
        );
      } else if (cleanPath === "/projects") {
        routeMatched = true;
        canonicalUrl = `${domain}/projects`;
        title = "Proje Sergileme Platformu — Genç Yazılımcı ve Mühendislik Portföyü | Genç Sosyal";
        description =
          "Genç yazılımcı, mühendis ve tasarımcıların açık kaynak, yapay zekâ, mobil ve TEKNOFEST projelerini 0 TL ücretle sergilediği, Google'da indekslenen öğrenci portföyü ve proje vitrini.";

        const list = await db
          .select({
            id: projects.id,
            title: projects.title,
            description: projects.description,
            category: projects.category,
          })
          .from(projects)
          .orderBy(desc(projects.createdAt))
          .limit(20)
          .catch(() => []);

        const projectFaqs: GuideFaqItem[] = [
          {
            question: "Genç Sosyal Proje Vitrini'ne kimler proje ekleyebilir?",
            answer:
              "15 yaş ve üzeri tüm lise öğrencileri, üniversiteliler, bağımsız yazılımcılar, tasarımcılar ve mühendislik takımları 0 TL ücretle sınırsız proje kartı yayınlayabilir.",
          },
          {
            question: "Bir proje kartında hangi teknik bilgiler paylaşılır?",
            answer:
              "Proje başlığı, kısa ve detaylı teknik açıklama, kategori, teknoloji etiketleri, 15 MB'a kadar kapak görseli, GitHub kaynak kodu linki ve canlı demo URL'i eklenebilir.",
          },
          {
            question: "Paylaştığım projeler arama motorlarında ve özgeçmişimde görünür mü?",
            answer:
              "Evet. Herkese açık profildeki tüm projeler SoftwareApplication yapılandırılmış verisiyle Google'da indekslenir ve benzersiz /projects/id adresleri doğrudan CV veya staj başvurularına eklenebilir.",
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Projeler", url: "/projects" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "projects",
            name: "Genç Sosyal Proje Sergileme Platformu",
            url: canonicalUrl,
            description,
            applicationCategory: "DeveloperApplication",
            serviceType: "Öğrenci Portföyü ve Açık Kaynak Proje Vitrini",
          }),
          makeFaqJsonLd(projectFaqs)
        );

        const editorialHtml = `<section><h2>Genç Yazılımcı ve Mühendislik Portföyünüzü Tek Vitrin Altında Toplayın</h2><p>Genç Sosyal Proje Vitrini, lise ve üniversite öğrencilerinin geliştirdiği web uygulamalarını, mobil ürünleri, yapay zekâ modellerini, gömülü sistem prototiplerini ve TEKNOFEST mühendislik çözümlerini kalıcı bir dijital portföye dönüştürür. Üyelik ve proje yayınlama <strong>0 TL</strong>'dir.</p><p>Her proje sayfası; teknik mimari özetini, kullanılan teknoloji yığınını, GitHub deposunu, çalışan demo linkini, 15 MB'a kadar kapak görselini, beğeni ve teknik geri bildirim yorumlarını bir arada barındırır. Etkili bir öğrenci portföyü oluşturma ipuçları için <a href="/rehber/proje-sergileme-ve-ogrenci-portfoyu">Proje Sergileme ve Öğrenci Portföyü Rehberi</a> yazımızı inceleyebilir, açıklamanızı <a href="/ai">Genç AI (Huwen 1.9)</a> ile profesyonelleştirebilir ve projenize ortak bulmak için <a href="/teams">Takımlar</a> sayfasını kullanabilirsiniz.</p></section><section><h2>Dikkat Çeken Bir Öğrenci Projesi Nasıl Hazırlanır?</h2><ul><li><strong>Problem ve Ölçülebilir Sonuç:</strong> Projenin hangi sorunu çözdüğünü ve elde edilen somut çıktıları (hız, doğruluk, tasarruf) ilk paragrafta netleştirin.</li><li><strong>Kaynak Kodu ve Canlı Demo:</strong> Düzenli belgelenmiş GitHub deposunu ve erişilebilir önizleme bağlantısını kartınıza ekleyin.</li><li><strong>Görsel Anlatım ve Scroll Desteği:</strong> Temiz arayüz ekran görüntüleri ve 100 MB'a kadar <a href="/scroll">Scroll</a> demo videolarıyla geri bildirim oranını artırın.</li><li><strong>Arama Motoru Görünürlüğü:</strong> Her proje kartı <code>SoftwareApplication</code> yapılandırılmış verisiyle Google'da indekslenir ve özgeçmişinize (CV) doğrudan eklenebilir.</li></ul></section>`;

        const listHtml =
          list.length > 0
            ? `<section><h2>Öne Çıkan Genç Projeleri (${list.length})</h2><ul>${list
                .map(
                  (p: { id: number; title: string; description: string | null; category: string }) =>
                    `<li><a href="/projects/${p.id}">${escapeHtml(p.title)}</a> (${escapeHtml(p.category)}) — ${escapeHtml((p.description || "").slice(0, 160))}</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(
          domain,
          "Proje Sergileme Platformu — Genç Yazılımcı ve Mühendislik Portföyü",
          description,
          `${editorialHtml}${listHtml}${renderFaqSectionHtml(projectFaqs)}`
        );
      } else if (cleanPath === "/ai" || cleanPath === "/genai") {
        routeMatched = true;
        canonicalUrl = `${domain}/ai`;
        title = "Genç AI (Huwen 1.1 & 1.9) — Türkçe Yapay Zekâ Üretim Araçları | Genç Sosyal";
        description =
          "Huwen 1.1 (Hızlı) ve Huwen 1.9 (Derin) modelleriyle güçlendirilen Genç AI; 4 uzman modda kodlama, ders özeti, yaratıcı yazarlık ve satır içi gönderi yazımı sunan 0 TL Türkçe yapay zekâ asistanı.";

        const aiFaqs: GuideFaqItem[] = [
          {
            question: "Genç AI (Huwen 1.1 ve Huwen 1.9) nedir, aralarındaki fark nedir?",
            answer:
              "Huwen 1.1 günlük sorular, hızlı özetler ve sosyal medya taslakları için düşük gecikmeli hızlı model profilidir. Huwen 1.9 ise kodlama, algoritma hata ayıklama, TEKNOFEST rapor planlama ve derin teknik analiz için yüksek muhakeme profilidir.",
          },
          {
            question: "Genç AI'da hangi 4 uzman çalışma modu bulunur?",
            answer:
              "Genç AI üst çubuğunda Genel, Yaratıcı Yazar, Kod & Teknoloji ve Ders & Özet olmak üzere 4 ayrı uzman modu arasında tek tıkla geçiş yapılabilir.",
          },
          {
            question: "Genç AI kullanmak ücretli mi veya kendi API anahtarım gerekir mi?",
            answer:
              "Hayır. Genç Sosyal hesabınızla 0 TL ücretle ve sunucu tarafında güvenli olarak barındırılan altyapı üzerinden doğrudan kullanabilirsiniz.",
          },
          {
            question: "Satır içi (inline) Genç AI gönderi araçları ne işe yarar?",
            answer:
              "Gönderi oluşturma ekranından ayrılmadan taslak metin oluşturmanızı, imla ve anlatım akıcılığını düzenlemenizi ve içeriğinize en uygun Türkçe etiket (#hashtag) önerilerini eklemenizi sağlar.",
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Genç AI (Huwen)", url: "/ai" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "genai",
            name: "Genç AI (Huwen 1.1 & 1.9)",
            url: canonicalUrl,
            description,
            applicationCategory: "UtilitiesApplication",
            serviceType: "Türkçe Yapay Zekâ Asistanı ve Üretim Araçları",
          }),
          makeFaqJsonLd(aiFaqs)
        );

        const aiBodyHtml = `<section><h2>İki Katmanlı Türkçe Yapay Zekâ Mimarisi</h2><p>Genç AI, Türkiye'deki öğrenci ve genç geliştiricilerin günlük üretim süreçlerini hızlandırmak için iki katmanlı bir ürün mimarisiyle tasarlanmıştır. Birinci katman, sosyal medya dikkat dağıtıcılarından tamamen arındırılmış tam ekran (<code>100dvh</code>) bağımsız çalışma alanıdır (<code>/ai</code> ve <code>/genai</code>). İkinci katman ise Genç Sosyal gönderi oluşturma ekranının içine gömülü satır içi yazım, düzenleme ve etiket önerme araçlarıdır.</p><p>Genç One ortak oturumu sayesinde sohbet geçmişiniz güvenle saklanır, kod blokları tek tıkla kopyalanabilir Markdown biçiminde sunulur ve tüm veri işleme süreçleri 6698 sayılı KVKK standartlarına uygun yürütülür. Detaylı prompt stratejileri için <a href="/rehber/turkce-yapay-zeka-uretim-araclari-genc-ai">Genç AI (Huwen 1.1 &amp; 1.9) Kullanım Rehberi</a> yazımızı okuyabilirsiniz.</p></section><section><h2>2 Model Profili ve 4 Uzman Çalışma Modu</h2><ul><li><strong>Huwen 1.1 (Hızlı Yanıt Profili):</strong> Günlük sorular, hızlı ders tekrarları, kısa çeviriler ve sosyal medya taslakları.</li><li><strong>Huwen 1.9 (Derin Analiz Profili):</strong> TypeScript, Python, SQL, C++ kod yazımı, algoritma çözümleme, proje mimarisi ve TEKNOFEST rapor yapılandırma.</li><li><strong>Genel Mod:</strong> Dengeli bilgi sorguları, karşılaştırma tabloları ve planlama.</li><li><strong>Yaratıcı Yazar Modu:</strong> Proje tanıtım metinleri, etkinlik duyuruları ve akıcı Türkçe düzenleme.</li><li><strong>Kod &amp; Teknoloji Modu:</strong> Kopyalanabilir kod blokları, hata ayıklama ve test senaryoları.</li><li><strong>Ders &amp; Özet Modu:</strong> Uzun ders notlarını maddelendirme ve sınav tekrar soruları üretme.</li></ul></section>${renderFaqSectionHtml(aiFaqs)}`;

        semanticBody = buildSemanticShell(
          domain,
          "Genç AI (Huwen 1.1 & 1.9) — Türkçe Yapay Zekâ Üretim Araçları",
          description,
          aiBodyHtml
        );
      } else if (cleanPath === "/quiz") {
        routeMatched = true;
        canonicalUrl = `${domain}/quiz`;
        title = "Genç Quiz — Canlı Bilgi Yarışması Odaları ve Düellolar | Genç Sosyal";
        description =
          "2–50 oyunculu, 10–60 saniye/soru tempolu canlı WebSocket bilgi yarışması odaları kur, oda kodunu arkadaşlarınla veya kulübünle paylaş ve gerçek zamanlı liderlik tablosunda yarış.";

        const quizFaqs: GuideFaqItem[] = [
          {
            question: "Genç Quiz odasına kaç kişi aynı anda katılabilir?",
            answer:
              "Canlı WebSocket altyapısıyla tek bir Genç Quiz odasında 2 ile 50 oyuncu eşzamanlı olarak yarışabilir; soru başına süre 10 ile 60 saniye arasında ayarlanır.",
          },
          {
            question: "Genç Quiz odası kurmak ücretli mi?",
            answer:
              "Hayır, öğrenci kulüpleri, sınıf etkinlikleri ve arkadaş grupları için Genç Quiz odası oluşturmak ve katılmak tamamen 0 TL'dir.",
          },
          {
            question: "Genç Quiz ile 19 Mayıs Gençlik Ligi arasındaki fark nedir?",
            answer:
              "Genç Quiz anlık 2–50 kişilik çok oyunculu özel odalar sunar; 19 Mayıs Gençlik Ligi (/youth-league) ise sezonluk 1v1 eşleşmeler, genel liderlik sıralaması ve kalıcı dijital rozetler içerir.",
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Genç Quiz", url: "/quiz" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          {
            "@context": "https://schema.org",
            "@type": "VideoGame",
            name: "Genç Quiz",
            description,
            url: canonicalUrl,
            genre: ["Trivia", "Quiz", "Educational", "Multiplayer"],
            gamePlatform: ["Web Browser", "Mobile Web"],
            numberOfPlayers: {
              "@type": "QuantitativeValue",
              minValue: 2,
              maxValue: 50,
            },
            offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
          },
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "quiz",
            name: "Genç Quiz Canlı Bilgi Yarışması",
            url: canonicalUrl,
            description,
            applicationCategory: "GameApplication",
            serviceType: "Canlı Çok Oyunculu Bilgi Yarışması",
          }),
          makeFaqJsonLd(quizFaqs)
        );

        const quizHtml = `<section><h2>Gerçek Zamanlı Çok Oyunculu Bilgi Yarışması Deneyimi</h2><p>Genç Quiz, lise sınıfları, üniversite teknoloji kulüpleri ve arkadaş grupları için geliştirilmiş 0 TL ücretli, WebSocket destekli canlı bilgi yarışması platformudur. Oda kurucusu kategori, soru sayısı ve <strong>10–60 saniye</strong> arasındaki yanıt süresini belirler; oluşan kısa oda kodunu paylaşarak <strong>2 ile 50 oyuncuyu</strong> saniyeler içinde canlı lobiye davet eder.</p><p>Her soruda hız ve doğruluğa göre anlık puan hesaplanır ve tur sonunda canlı liderlik tablosu güncellenir. Teknoloji, yazılım, tarih, genel kültür ve bilim başlıklarında bilgini test ederken dilersen sezonluk 1v1 rekabet sunan <a href="/youth-league">19 Mayıs Gençlik Ligi</a> arenasına da geçebilir, topluluk etkinliklerini <a href="/communities">Topluluklar</a> üzerinden duyurabilirsin.</p></section><section><h2>Genç Quiz Oda Kurulumu ve Kullanım Senaryoları</h2><ul><li><strong>Üniversite ve Lise Kulüp Etkinlikleri:</strong> Seminer veya atölye sonunda 50 katılımcıya kadar canlı teknoloji ve yazılım testi düzenleyin.</li><li><strong>Sınav ve Ders Tekrarı:</strong> 10–60 saniye arası soru temposuyla arkadaş grubunuzla birlikte hızlı tekrar oturumları yapın; zor konuları <a href="/ai">Genç AI (Ders &amp; Özet)</a> ile pekiştirin.</li><li><strong>Anlık Oda Kodu ile Katılım:</strong> Ek uygulama indirmeden modern mobil veya masaüstü tarayıcıdan saniyeler içinde odaya bağlanın.</li><li><strong>Adil Puanlama ve Şeffaf Sıralama:</strong> Sunucu taraflı zamanlayıcı ile tüm oyuncular aynı anda soruyu görür ve gerçek zamanlı skor tablosu oluşur.</li></ul></section>${renderFaqSectionHtml(quizFaqs)}`;

        semanticBody = buildSemanticShell(
          domain,
          "Genç Quiz — Canlı Bilgi Yarışması Odaları ve Düellolar",
          description,
          quizHtml
        );
      } else if (cleanPath === "/teams") {
        routeMatched = true;
        canonicalUrl = `${domain}/teams`;
        title = "TEKNOFEST Takımları — Yarışma Takımı Kur ve Üye Bul | Genç Sosyal";
        description =
          "TEKNOFEST 2026 (30 Eylül – 4 Ekim 2026 Şanlıurfa), hackathon, yazılım, yapay zekâ ve robotik yarışmaları için 0 TL ücretle takım kur veya 81 ilden açık takımlara katıl.";

        const list = await db
          .select({
            slug: teams.slug,
            name: teams.name,
            description: teams.description,
            category: teams.category,
            memberCount: teams.memberCount,
          })
          .from(teams)
          .where(and(isNull(teams.deletedAt), eq(teams.visibility, "PUBLIC")))
          .orderBy(desc(teams.updatedAt))
          .limit(20)
          .catch(() => []);

        const teamsFaqs: GuideFaqItem[] = [
          {
            question: "Genç Sosyal'de TEKNOFEST takımı nasıl kurulur?",
            answer:
              "Ücretsiz Genç Sosyal hesabınızla /teams sayfasından 2 dakika içinde takım adı, kategori (İHA, Roket, Yapay Zekâ, Yazılım, Robotik vb.), aranan roller ve maksimum üye sayısını girerek takım ilanınızı yayınlayabilirsiniz.",
          },
          {
            question: "Farklı şehirlerden öğrenciler aynı yarışma takımına başvurabilir mi?",
            answer:
              "Evet. Türkiye'nin 81 ilindeki öğrenciler açık takımlara profil portföyleriyle başvurabilir; takım kaptanı adayların /projects çalışmalarını inceleyerek güvenli biçimde onay verebilir.",
          },
          {
            question: "Takım oluşturmak veya başvuru yapmak ücretli mi?",
            answer:
              "Hayır, Genç Sosyal Takımlar modülündeki tüm takım kurma, ilan yayınlama, başvuru yönetimi ve TEKNOFEST Takımı Mavi Tik başvuruları 0 TL'dir.",
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Takımlar", url: "/teams" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "teams",
            name: "Genç Sosyal TEKNOFEST ve Proje Takımları",
            url: canonicalUrl,
            description,
            serviceType: "TEKNOFEST ve Teknoloji Yarışması Takım Kurma Platformu",
          }),
          makeFaqJsonLd(teamsFaqs)
        );

        const teamsEditorialHtml = `<section><h2>TEKNOFEST 2026 ve Hackathonlar İçin Dengeli Ekip Kurun</h2><p>Başarılı bir teknoloji yarışması takımı yalnızca tek bir disiplinden değil; yazılım/yapay zekâ, elektronik/aviyonik, mekanik/CAD, proje yönetimi ve teknik raporlama rollerini üstlenen <strong>2 ile 10 kişilik</strong> uyumlu bir ekipten oluşur. Genç Sosyal Takımlar modülü, Türkiye'nin 81 ilinden aynı hedefe odaklanan lise ve üniversite öğrencilerini 0 TL ücretle güvenli bir başvuru ve yönetim akışında buluşturur.</p><p><strong>30 Eylül – 4 Ekim 2026</strong> tarihlerinde Şanlıurfa GAP Havalimanı'nda gerçekleştirilecek TEKNOFEST 2026 dönemine hazırlanırken adım adım ekip kurma ve ÖTR/KTR rapor ipuçları için <a href="/rehber/teknofest-takimi-nasil-kurulur">TEKNOFEST Takımı Nasıl Kurulur?</a> rehberimizi inceleyebilir, festival arşivine <a href="/teknofest">TEKNOFEST Köşesi</a> üzerinden göz atabilirsiniz.</p></section><section><h2>Takım Kurarken Dikkat Edilmesi Gereken 4 Kritik Adım</h2><ul><li><strong>Net Kategori ve Rol Tanımı:</strong> İHA, Roket, Yapay Zekâ, Biyoteknoloji veya Yazılım kategorisinde aranan somut becerileri (Python, OpenCV, SolidWorks, PCB, raporlama) ilanda belirtin.</li><li><strong>Portföy Odaklı Değerlendirme:</strong> Başvuran adayların <a href="/projects">Proje Vitrini</a> çalışmalarını ve topluluk katkılarını inceleyerek dengeli bir ekip oluşturun.</li><li><strong>Güvenli Kaptan Paneli:</strong> Üye sınırını, başvuru onaylarını ve takım görünürlüğünü tek ekrandan 0 TL ücretle yönetin.</li><li><strong>Ücretsiz Mavi Tik Desteği:</strong> Yarışma takımları 5 doğrulama kategorisinden biri olan TEKNOFEST Takımı kapsamında doğrulanmış rozet başvurusu yapabilir.</li></ul></section>`;

        const listHtml =
          list.length > 0
            ? `<section><h2>Açık Yarışma ve Proje Takımları (${list.length})</h2><ul>${list
                .map(
                  (t: { slug: string; name: string; category: string; memberCount: number }) =>
                    `<li><a href="/teams/${encodeURIComponent(t.slug)}">${escapeHtml(t.name)}</a> (${escapeHtml(t.category)} · ${t.memberCount} üye)</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(
          domain,
          "TEKNOFEST Takımları — Yarışma Takımı Kur ve Üye Bul",
          description,
          `${teamsEditorialHtml}${listHtml}${renderFaqSectionHtml(teamsFaqs)}`
        );
      } else if (cleanPath === "/teknofest" || cleanPath.startsWith("/teknofest/")) {
        routeMatched = true;
        const teknofestSlug =
          cleanPath === "/teknofest" ? "2026" : cleanPath.replace("/teknofest/", "");
        title = `TEKNOFEST ${teknofestSlug} Köşesi — Fotoğraf, Proje Arşivi ve Takımlar | Genç Sosyal`;
        description = `TEKNOFEST ${teknofestSlug} (30 Eylül – 4 Ekim 2026 Şanlıurfa GAP Havalimanı) festival fotoğrafları, genç üreticilerin yarışma projeleri, takım bulma araçları ve zaman tüneli.`;

        const teknoFaqs: GuideFaqItem[] = [
          {
            question: "TEKNOFEST 2026 ne zaman ve nerede düzenleniyor?",
            answer:
              "TEKNOFEST 2026 ana festival takvimi 30 Eylül – 4 Ekim 2026 tarihleri arasında Şanlıurfa GAP Havalimanı'nda planlanmıştır.",
          },
          {
            question: "TEKNOFEST Köşesi'nde neler paylaşabilirim?",
            answer:
              "Takımınızın prototip test fotoğraflarını, atölye anılarını, yarışma standı kesitlerini ve bitmiş proje kartlarınızı tüm genç toplulukla paylaşabilirsiniz.",
          },
          {
            question: "TEKNOFEST için eksik ekip arkadaşımı nasıl bulabilirim?",
            answer:
              "Genç Sosyal Takımlar (/teams) sayfasında ücretsiz takım ilanı açarak 81 ilden yazılım, elektronik, mekanik ve raporlama gönüllülerini ekibinize davet edebilirsiniz.",
          },
        ];

        let dbTeknoEvent: {
          title: string;
          description: string;
          location: string;
          startDate: Date;
          endDate: Date;
          coverImageUrl: string | null;
        } | null = null;
        try {
          const [row] = await db
            .select({
              title: teknofestEvents.title,
              description: teknofestEvents.description,
              location: teknofestEvents.location,
              startDate: teknofestEvents.startDate,
              endDate: teknofestEvents.endDate,
              coverImageUrl: teknofestEvents.coverImageUrl,
            })
            .from(teknofestEvents)
            .where(eq(teknofestEvents.slug, teknofestSlug))
            .limit(1);
          if (row) dbTeknoEvent = row;
        } catch {
          // Fallback to static TEKNOFEST metadata if DB lookup fails
        }

        const eventName = dbTeknoEvent?.title || `TEKNOFEST ${teknofestSlug}`;
        const eventStartIso = dbTeknoEvent?.startDate
          ? new Date(dbTeknoEvent.startDate).toISOString()
          : "2026-09-30T09:00:00+03:00";
        const eventEndIso = dbTeknoEvent?.endDate
          ? new Date(dbTeknoEvent.endDate).toISOString()
          : "2026-10-04T19:00:00+03:00";
        const eventLocationName = dbTeknoEvent?.location || "Şanlıurfa GAP Havalimanı";
        const eventCoverAbsolute = dbTeknoEvent?.coverImageUrl
          ? toAbsoluteUrl(dbTeknoEvent.coverImageUrl, domain)
          : null;
        const eventImages = eventCoverAbsolute
          ? Array.from(new Set([eventCoverAbsolute, `${domain}/icon-512.png`]))
          : [`${domain}/icon-512.png`];

        if (eventCoverAbsolute) {
          imageUrl = eventCoverAbsolute;
        }

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "TEKNOFEST Köşesi", url: "/teknofest" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          {
            "@context": "https://schema.org",
            "@type": "Event",
            name: eventName,
            description,
            url: canonicalUrl,
            image: eventImages,
            startDate: eventStartIso,
            endDate: eventEndIso,
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            location: {
              "@type": "Place",
              name: eventLocationName,
              address: {
                "@type": "PostalAddress",
                streetAddress: eventLocationName,
                addressLocality: "Şanlıurfa",
                addressRegion: "Şanlıurfa",
                addressCountry: "TR",
              },
            },
            performer: {
              "@type": "PerformingGroup",
              name: "TEKNOFEST Teknoloji Yarışması Takımları ve Genç Üreticiler",
            },
            offers: {
              "@type": "Offer",
              url: canonicalUrl,
              price: "0",
              priceCurrency: "TRY",
              availability: "https://schema.org/InStock",
              validFrom: "2026-01-01T00:00:00+03:00",
            },
            organizer: {
              "@type": "Organization",
              "@id": `${domain}/#organization`,
              name: "Genç Sosyal",
              url: domain,
            },
          },
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "teknofest",
            name: `Genç Sosyal TEKNOFEST ${teknofestSlug} Köşesi`,
            url: canonicalUrl,
            description,
            serviceType: "TEKNOFEST Proje ve Topluluk Arşivi",
          }),
          makeFaqJsonLd(teknoFaqs)
        );

        const teknoHtml = `<section><h2>TEKNOFEST ${escapeHtml(teknofestSlug)} Festival Arşivi ve Yarışma Hazırlığı</h2><p>Genç Sosyal TEKNOFEST Köşesi, İHA, Roket, Savaşan İHA, İnsansız Su Altı Sistemleri, Türkçe Doğal Dil İşleme, Sağlıkta Yapay Zekâ ve Eğitim Teknolojileri başta olmak üzere 40'tan fazla kategoride yarışan öğrenci ekiplerinin ortak dijital arşividir. <strong>30 Eylül – 4 Ekim 2026</strong> döneminde Şanlıurfa GAP Havalimanı'nda buluşacak genç üreticiler, hazırlık süreçlerini ve festival anılarını bu alanda belgeler.</p><p>Yeni bir yarışma ekibi kurmak istiyorsanız <a href="/teams">Takımlar (/teams)</a> modülünden 0 TL ücretle rol ilanı açabilir, prototipinizi <a href="/projects">Proje Vitrini (/projects)</a> altında yayınlayabilir ve adım adım hazırlık için <a href="/rehber/teknofest-takimi-nasil-kurulur">TEKNOFEST Takımı Nasıl Kurulur?</a> rehberimizi okuyabilirsiniz. Teknik rapor taslaklarınız için <a href="/ai">Genç AI (Huwen 1.9)</a> her zaman yanınızdadır.</p></section><section><h2>TEKNOFEST Köşesi'nde Öne Çıkan Bölümler</h2><ul><li><strong>Yarışma Zaman Tüneli ve Fotoğraf Arşivi:</strong> Atölye çalışmaları, saha testleri, prototip denemeleri ve festival standı anıları tek kronolojide arşivlenir.</li><li><strong>Ön Tasarım (ÖTR) ve Kritik Tasarım (KTR) Hazırlığı:</strong> Geçmiş yıl finalistlerinin deneyimleri, <a href="/hashtags/teknofest">#teknofest</a> etiket akışı ve ölçülebilir rapor şablonları paylaşılır.</li><li><strong>81 İlden Ekip ve Danışman Etkileşimi:</strong> Farklı şehirlerdeki öğrenciler yazılım, elektronik, mekanik ve sunum rollerinde ortak takımlar kurar.</li><li><strong>Tamamen Ücretsiz ve 15+ Yaş Güvenli Alan:</strong> Tüm paylaşımlar 0 TL üyelik ve 6698 sayılı KVKK güvencesi altında yürütülür.</li></ul></section>${renderFaqSectionHtml(teknoFaqs)}`;

        semanticBody = buildSemanticShell(
          domain,
          `TEKNOFEST ${teknofestSlug} Köşesi`,
          description,
          teknoHtml
        );
      } else if (cleanPath === "/scroll") {
        routeMatched = true;
        canonicalUrl = `${domain}/scroll`;
        title = "Scroll — Gençlerin Kısa Video Akışı | Genç Sosyal";
        description =
          "Genç Sosyal Scroll ile 100 MB'a kadar desteklenen kısa dikey ve yatay teknoloji, proje demosu, kampüs ve topluluk videolarını 0 TL ücretle keşfet.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Scroll", url: "/scroll" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(
          domain,
          "Scroll — Kısa Video Akışı",
          description,
          `<section><h2>Kısa Video ile Projelerini ve Gününü Anlat</h2><p>Scroll, genç geliştiricilerin ve öğrencilerin 100 MB'a kadar yüksek kaliteli kısa videolarla proje demolarını, donanım testlerini, yazılım ipuçlarını ve kampüs anlarını paylaştığı akıcı video alanıdır. Dilerseniz <a href="/projects">Proje Vitrini</a> kartlarınızı Scroll videolarıyla destekleyerek daha fazla geri bildirim alabilirsiniz.</p></section>`
        );
      } else if (cleanPath === "/youth-league") {
        routeMatched = true;
        canonicalUrl = `${domain}/youth-league`;
        title = "19 Mayıs Gençlik Ligi — 1v1 Bilgi Arenası | Genç Sosyal";
        description =
          "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı özel 1v1 bilgi düelloları, sezonluk dinamik liderlik tablosu, arşiv kayıtları ve kalıcı rozet ödüllü gençlik bilgi ligi.";

        const leagueFaqs: GuideFaqItem[] = [
          {
            question: "19 Mayıs Gençlik Ligi nasıl oynanır?",
            answer:
              "Ücretsiz Genç Sosyal hesabınızla 1v1 eşleşme kuyruğuna katılırsınız; rakibinizle aynı soruları zamana karşı yanıtlayarak sezon puanı ve lig sıralaması kazanırsınız.",
          },
          {
            question: "Sezon sonunda başarılı yarışmacılar ne kazanır?",
            answer:
              "Liderlik tablosunda dereceye giren yarışmacılar profillerinde kalıcı olarak sergilenen özel 19 Mayıs Gençlik Ligi dijital rozetleri kazanır ve sezon arşivinde yer alır.",
          },
          {
            question: "Lige katılım için yaş veya ücret koşulu nedir?",
            answer:
              "15 yaş ve üzeri tüm Genç Sosyal üyeleri lige tamamen ücretsiz (0 TL) olarak katılabilir.",
          },
        ];

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "19 Mayıs Gençlik Ligi", url: "/youth-league" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "youth-league",
            name: "19 Mayıs Gençlik Ligi",
            url: canonicalUrl,
            description,
            applicationCategory: "GameApplication",
            serviceType: "1v1 Sezonluk Bilgi Yarışması Ligi",
          }),
          makeFaqJsonLd(leagueFaqs)
        );

        const leagueHtml = `<section><h2>19 Mayıs Gençlik Ligi 1v1 Bilgi Arenası</h2><p>19 Mayıs Gençlik Ligi, Türkiye'nin dört bir yanındaki gençleri bilim, teknoloji, tarih, edebiyat ve genel kültür alanlarında adil 1v1 bilgi düellolarında bir araya getiren sezonluk rekabet modülüdür. Katılım tamamen <strong>0 TL</strong>'dir ve otomatik sezon geçişleriyle her dönem yeni şampiyonlar belirlenir.</p><p>Anlık puan durumunu <a href="/youth-league/leaderboard">Liderlik Tablosu</a> üzerinden takip edebilir, geçmiş dönem şampiyonlarını <a href="/youth-league/archive">Sezon Arşivi</a> sayfasında inceleyebilir ve arkadaşlarınla 2–50 kişilik özel bilgi yarışmaları kurmak için <a href="/quiz">Genç Quiz</a> modülünü kullanabilirsin.</p></section><section><h2>Lig Kuralları, Sezon Takvimi ve Dijital Rozetler</h2><ul><li><strong>Adil 1v1 Eşleşme Sistemi:</strong> Eşleşen iki yarışmacı aynı soruları eşit süre içinde yanıtlar; doğruluk ve yanıt hızı sezon puanını belirler.</li><li><strong>Otomatik Sezon Yönetimi ve Arşiv:</strong> Her sezon tamamlandığında dereceye giren oyuncular <a href="/youth-league/archive">Sezon Arşivi</a> kayıtlarına işlenir.</li><li><strong>Profilde Kalıcı Şampiyonluk Rozetleri:</strong> Sezon sonunda üst sıralarda yer alan gençler Genç Sosyal profillerinde sergilenen özel dijital rozetler kazanır.</li><li><strong>Bilgiye Dayalı Sosyal Rekabet:</strong> 15 yaş ve üzeri tüm öğrenciler 0 TL ücretle, reklam veya ödeme duvarı olmadan yarışmaya katılabilir.</li></ul></section>${renderFaqSectionHtml(leagueFaqs)}`;

        semanticBody = buildSemanticShell(
          domain,
          "19 Mayıs Gençlik Ligi — 1v1 Bilgi Arenası",
          description,
          leagueHtml
        );
      } else if (cleanPath === "/youth-league/leaderboard") {
        routeMatched = true;
        title = "19 Mayıs Gençlik Ligi Liderlik Tablosu | Genç Sosyal";
        description =
          "19 Mayıs Gençlik Ligi en yüksek puanlı yarışmacıları, güncel şampiyonlar sıralaması ve kazanılan rozetler.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "19 Mayıs Gençlik Ligi", url: "/youth-league" },
            { name: "Liderlik Tablosu", url: "/youth-league/leaderboard" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(
          domain,
          "19 Mayıs Gençlik Ligi Liderlik Tablosu",
          description,
          `<p><a href="/youth-league">19 Mayıs Gençlik Ligi Ana Sayfası</a> · <a href="/youth-league/archive">Sezon Arşivi</a></p>`
        );
      } else if (cleanPath === "/youth-league/archive") {
        routeMatched = true;
        title = "19 Mayıs Gençlik Ligi Arşivi | Genç Sosyal";
        description =
          "Geçmiş 19 Mayıs Gençlik Ligi sezonları, şampiyonlar ve 1v1 bilgi düellosu istatistikleri.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "19 Mayıs Gençlik Ligi", url: "/youth-league" },
            { name: "Arşiv", url: "/youth-league/archive" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(
          domain,
          "19 Mayıs Gençlik Ligi Sezon Arşivi",
          description,
          `<p><a href="/youth-league">19 Mayıs Gençlik Ligi Ana Sayfası</a> · <a href="/youth-league/leaderboard">Liderlik Tablosu</a></p>`
        );
      } else if (cleanPath === "/welcome") {
        routeMatched = true;
        canonicalUrl = `${domain}/welcome`;
        title = "Genç Sosyal'e Hoş Geldiniz — Türkiye'nin Gençlik Sosyal Ağı";
        description =
          "Genç Sosyal ile 0 TL ücretle projelerini sergile, yazılım topluluklarına ve TEKNOFEST takımlarına katıl, Genç AI (Huwen 1.1 & 1.9) ve canlı bilgi yarışmalarını deneyimle.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Tanıtım", url: "/welcome" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          ),
          ...makeServiceAndWebAppSchemas(domain, {
            idSuffix: "welcome",
            name: "Genç Sosyal Tanıtım",
            url: canonicalUrl,
            description,
          })
        );

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı",
          description,
          `<section><h2>Neden Genç Sosyal?</h2><ul><li><strong>0 TL Ücretsiz Model:</strong> Üyelik, proje vitrini, topluluk kurma, takım yönetimi, Genç AI ve 5 kategorili Mavi Tik tamamen ücretsizdir.</li><li><strong>Genç AI (Huwen 1.1 &amp; 1.9):</strong> Tam ekran sohbet (/ai) ve satır içi gönderi yazım asistanı bir arada.</li><li><strong>TEKNOFEST &amp; Portföy Odaklı:</strong> <a href="/teams">Takımlar</a>, <a href="/projects">Projeler</a> ve <a href="/communities">Topluluklar</a> tek Genç One oturumunda birleşir.</li><li><strong>15+ Yaş Güvenliği &amp; 6698 KVKK:</strong> Argon2id, AES-256-GCM, TOTP 2FA ve Cloudflare Turnstile standarttır.</li></ul><p><a href="/login">Hesabına Giriş Yap</a> · <a href="/register">Ücretsiz Kayıt Ol</a> · <a href="/rehber">Rehber Merkezini İncele</a></p></section>`
        );
      } else if (cleanPath === "/privacy") {
        routeMatched = true;
        canonicalUrl = `${domain}/privacy`;
        title = "Gizlilik Politikası | Genç Sosyal";
        description =
          "Genç Sosyal Gizlilik Politikası: veri sorumlusu bilgileri, Cloudflare Turnstile, Genç AI (Huwen), iTunes Search API, 15 yaş altı çocuk güvenliği ve veri koruma ilkeleri.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Gizlilik Politikası", url: "/privacy" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(domain, "Gizlilik Politikası", description);
      } else if (cleanPath === "/kvkk") {
        routeMatched = true;
        canonicalUrl = `${domain}/kvkk`;
        title = "KVKK Aydınlatma Metni | Genç Sosyal";
        description =
          "6698 sayılı KVKK uyarınca Genç Sosyal Platformu Yönetimi (Bitlis / Türkiye) veri sorumlusu aydınlatma metni, veri kategorileri ve ilgili kişi hakları.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "KVKK Aydınlatma Metni", url: "/kvkk" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(domain, "KVKK Aydınlatma Metni", description);
      } else if (cleanPath === "/terms") {
        routeMatched = true;
        canonicalUrl = `${domain}/terms`;
        title = "Kullanım Şartları | Genç Sosyal";
        description =
          "Genç Sosyal Kullanım Şartları, üyelik sözleşmesi, fikri mülkiyet, Genç AI (Huwen) kullanım kuralları, 15 yaş altı çocuk güvenliği ve topluluk standartları.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Kullanım Şartları", url: "/terms" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(domain, "Kullanım Şartları", description);
      } else if (cleanPath === "/delete-account") {
        routeMatched = true;
        canonicalUrl = `${domain}/delete-account`;
        title = "Hesap ve Veri Silme (Account Deletion) | Genç Sosyal";
        description =
          "Genç Sosyal (com.gencsosyal.app) hesabınızı ve kişisel verilerinizi Android uygulaması veya web üzerinden kalıcı olarak silme adımları ve veri imha ilkeleri.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Hesap ve Veri Silme", url: "/delete-account" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(
          domain,
          "Hesap ve Veri Silme (Account Deletion)",
          description,
          `<section><h2>Uygulama İçi ve Web Hesap Silme</h2><p>Genç Sosyal (com.gencsosyal.app) hesabınızı uygulama içinde Ayarlar &gt; Güvenlik &gt; Hesabımı Kalıcı Olarak Sil adımından veya https://gencsosyal.com/delete-account sayfasından şifrenizi doğrulayarak anında kalıcı olarak silebilirsiniz. Destek: destek@gencsosyal.com</p></section>`
        );
      } else if (cleanPath === "/child-safety") {
        routeMatched = true;
        canonicalUrl = `${domain}/child-safety`;
        title = "Çocuk Güvenliği Standartları (Child Safety & CSAE Policy) | Genç Sosyal";
        description =
          "Genç Sosyal (com.gencsosyal.app) Çocuk Cinsel İstismarı ve Sömürüsüne (CSAE / CSAM) karşı sıfır tolerans standartları, 15+ yaş koruması ve uygulama içi bildirim politikası.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Çocuk Güvenliği Standartları", url: "/child-safety" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        semanticBody = buildSemanticShell(
          domain,
          "Çocuk Güvenliği Standartları (Child Safety & CSAE Policy)",
          description,
          `<section><h2>Zero Tolerance Against CSAE &amp; CSAM</h2><p>Genç Sosyal (com.gencsosyal.app) maintains strict zero tolerance against Child Sexual Abuse and Exploitation (CSAE) and CSAM. Every post, comment, and user profile supports in-app reporting and blocking. Violations are immediately removed and reported to law enforcement (BTK / NCMEC). Child safety contact: guvenlik@gencsosyal.com</p></section>`
        );
      } else if (cleanPath === "/sitemap") {
        routeMatched = true;
        canonicalUrl = `${domain}/sitemap`;
        title = "Site Haritası | Genç Sosyal";
        description =
          "Genç Sosyal platformundaki tüm açık sayfalar, Türkçe rehberler, topluluklar, projeler, Genç AI, Genç Quiz ve yasal metinlere hızlı erişim dizini.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Site Haritası", url: "/sitemap" },
          ]),
          makeWebPageJsonLd(
            domain,
            canonicalUrl,
            title,
            description,
            datePublishedIso,
            dateModifiedIso
          )
        );

        const sitemapLinksHtml = `<section><h2>Türkçe Rehberler</h2><ul><li><a href="/rehber">Rehber Merkezi</a></li>${GUIDES.map(
          (g) => `<li><a href="/rehber/${encodeURIComponent(g.slug)}">${escapeHtml(g.title)}</a></li>`
        ).join("")}</ul></section>`;

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal Site Haritası",
          description,
          sitemapLinksHtml
        );
      }

      // Unrecognized route -> genuine HTTP 404 + noindex (no soft-404)
      if (!routeMatched) {
        isNotFound = true;
        shouldNoIndex = true;
        title = "Sayfa Bulunamadı (404) | Genç Sosyal";
        description = "Aradığınız sayfa bulunamadı, silinmiş veya taşınmış olabilir.";
        semanticBody = buildSemanticShell(
          domain,
          "404 — Sayfa Bulunamadı",
          "Aradığınız sayfa mevcut değil veya taşınmış olabilir."
        );
      }

      const safeTitle = escapeHtml(title);
      const safeDescription = escapeHtml(description);
      const safeKeywords = escapeHtml(keywords);
      const safeImageUrl = escapeHtml(imageUrl);
      const safeCanonicalUrl = escapeHtml(canonicalUrl);
      const safePublishedIso = escapeHtml(datePublishedIso);
      const safeModifiedIso = escapeHtml(dateModifiedIso);

      const robotsContent = shouldNoIndex
        ? "noindex, nofollow"
        : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

      const allSchemas = [
        organizationSchema,
        websiteSchema,
        siteNavigationSchema,
        ...extraJsonLd,
      ];

      const headMetadata = `
      <title>${safeTitle}</title>
      <meta name="description" content="${safeDescription}" />
      <meta name="keywords" content="${safeKeywords}" />
      <meta name="robots" content="${robotsContent}" />
      <link rel="canonical" href="${safeCanonicalUrl}" />
      <link rel="alternate" hreflang="tr" href="${safeCanonicalUrl}" />
      <link rel="alternate" hreflang="x-default" href="${safeCanonicalUrl}" />
      <meta property="og:type" content="${ogType}" />
      <meta property="og:locale" content="tr_TR" />
      <meta property="og:url" content="${safeCanonicalUrl}" />
      <meta property="og:title" content="${safeTitle}" />
      <meta property="og:description" content="${safeDescription}" />
      <meta property="og:image" content="${safeImageUrl}" />
      <meta property="og:image:alt" content="${safeTitle}" />
      <meta property="og:site_name" content="Genç Sosyal" />
      <meta property="article:published_time" content="${safePublishedIso}" />
      <meta property="article:modified_time" content="${safeModifiedIso}" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content="${safeCanonicalUrl}" />
      <meta name="twitter:title" content="${safeTitle}" />
      <meta name="twitter:description" content="${safeDescription}" />
      <meta name="twitter:image" content="${safeImageUrl}" />
      <script type="application/ld+json">${safeJsonLd(allSchemas)}</script>
      `;

      // Cleanly strip static SEO tags from template before injecting per-route tags
      let finalHtml = template;
      finalHtml = finalHtml.replace(/<title>[\s\S]*?<\/title>/gi, "");
      finalHtml = finalHtml.replace(/<meta\s+name="description"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<meta\s+name="keywords"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<meta\s+name="robots"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<link\s+rel="canonical"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<meta\s+property="og:[^"]*"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<meta\s+property="article:[^"]*"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(/<meta\s+(?:property|name)="twitter:[^"]*"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(
        /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi,
        ""
      );

      finalHtml = finalHtml.replace("</head>", `${headMetadata}\n  </head>`);

      // Inject semantic initial HTML directly inside <div id="root"> for all public routes.
      // React createRoot replaces #root immediately on boot with zero hydration mismatch and zero cloaking.
      if (semanticBody) {
        if (finalHtml.includes("<!--ssr-root-start-->") && finalHtml.includes("<!--ssr-root-end-->")) {
          finalHtml = finalHtml.replace(
            /<!--ssr-root-start-->[\s\S]*?<!--ssr-root-end-->/,
            `<div id="root">${semanticBody}</div>`
          );
        } else {
          finalHtml = finalHtml.replace(
            /<div id="root">[\s\S]*?<\/div>\s*(?=<script\b|<\/body>)/i,
            `<div id="root">${semanticBody}</div>\n    `
          );
        }
      }

      if (vite) {
        try {
          finalHtml = await vite.transformIndexHtml(req.originalUrl, finalHtml);
        } catch (vErr) {
          console.error("Vite transformIndexHtml error:", vErr);
        }
      }

      const statusCode = isNotFound ? 404 : 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("X-Robots-Tag", robotsContent);
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.status(statusCode).send(finalHtml);
    } catch (error) {
      console.error("SEO Middleware error:", error);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.status(200).send(template);
    }
  };
}
