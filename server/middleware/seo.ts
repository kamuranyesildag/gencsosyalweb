import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { db } from "../../src/db/index.js";
import {
  users,
  profiles,
  posts,
  communities,
  projects,
  hashtags,
  postMedia,
  postHashtags,
  teams,
} from "../../src/db/schema.js";
import { eq, and, desc, gt, isNull } from "drizzle-orm";
import type { ViteDevServer } from "vite";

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

function buildSemanticShell(
  domain: string,
  heading: string,
  lead: string,
  extraSectionsHtml = ""
): string {
  return `
<div id="gs-ssr-shell">
  <style>
    #gs-ssr-shell{min-height:100vh;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#ffffff;color:#0f172a;line-height:1.6;}
    html.dark #gs-ssr-shell{background:#0b0d12;color:#f1f5f9;}
    #gs-ssr-shell header{border-bottom:1px solid rgba(148,163,184,0.22);padding:14px 20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;max-width:960px;margin:0 auto;}
    #gs-ssr-shell nav{display:flex;flex-wrap:wrap;gap:12px;font-size:14px;}
    #gs-ssr-shell a{color:#2563eb;text-decoration:none;font-weight:600;}
    html.dark #gs-ssr-shell a{color:#60a5fa;}
    #gs-ssr-shell main{max-width:860px;margin:0 auto;padding:28px 20px;}
    #gs-ssr-shell h1{font-size:28px;font-weight:800;letter-spacing:-0.02em;margin:0 0 10px 0;}
    #gs-ssr-shell h2{font-size:18px;font-weight:700;margin:24px 0 10px 0;}
    #gs-ssr-shell p{margin:0 0 12px 0;color:#475569;}
    html.dark #gs-ssr-shell p{color:#94a3b8;}
    #gs-ssr-shell ul{list-style:none;padding:0;margin:0;}
    #gs-ssr-shell li{padding:8px 0;border-bottom:1px solid rgba(148,163,184,0.16);}
    #gs-ssr-shell footer{max-width:860px;margin:24px auto 0 auto;padding:18px 20px 36px 20px;border-top:1px solid rgba(148,163,184,0.22);display:flex;flex-wrap:wrap;gap:14px;font-size:13px;}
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
      <a href="/profile/gencsosyal">@gencsosyal</a>
      <a href="/privacy">Gizlilik Politikası</a>
      <a href="/kvkk">KVKK Aydınlatma Metni</a>
    </nav>
  </header>
  <main>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(lead)}</p>
    ${extraSectionsHtml}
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
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${domain}/#organization`,
    name: "Genç Sosyal",
    alternateName: ["Genc Sosyal", "Genç Sosyal Platformu"],
    url: domain,
    logo: {
      "@type": "ImageObject",
      url: `${domain}/icon-512.png`,
      width: 512,
      height: 512,
    },
    image: `${domain}/icon-512.png`,
    description:
      "Türkiye'nin gençlik sosyal ağı; projeler, TEKNOFEST takımları, topluluklar, Genç Quiz ve Genç AI (Huwen).",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "gencsosyall@gmail.com",
      availableLanguage: ["Turkish"],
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
        description: "İlgi alanına göre öğrenci kulüpleri, yazılım ve teknoloji grupları.",
        url: `${domain}/communities`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 3,
        name: "Projeler",
        description: "Genç geliştiricilerin açık kaynak ve TEKNOFEST proje vitrini.",
        url: `${domain}/projects`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 4,
        name: "Genç AI",
        description: "Huwen 1.1 ve Huwen 1.9 destekli yerli yapay zekâ asistanı.",
        url: `${domain}/ai`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 5,
        name: "Genç Quiz",
        description: "Canlı çok oyunculu bilgi yarışması odaları ve düellolar.",
        url: `${domain}/quiz`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 6,
        name: "Gizlilik ve KVKK",
        description: "Gizlilik Politikası ve 6698 sayılı KVKK Aydınlatma Metni.",
        url: `${domain}/kvkk`,
      },
      {
        "@type": "SiteNavigationElement",
        position: 7,
        name: "Resmî @gencsosyal Profili",
        description: "Genç Sosyal platformunun resmî duyuru ve güncelleme hesabı.",
        url: `${domain}/profile/gencsosyal`,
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
      "Genç Sosyal; gençlerin, öğrencilerin ve geliştiricilerin paylaşımlar yaptığı, topluluklar ve TEKNOFEST projeleri kurduğu, Genç AI (Huwen) ve canlı quiz sunduğu sosyal ağ.";
    const keywords =
      "genç sosyal, gençlik sosyal ağı, sosyal medya, genç ai, huwen, yazılımcı gençlik, açık kaynak projeler, teknoloji topluluğu, teknofest takımları, genç quiz";
    let imageUrl = `${domain}/icon-512.png`;
    let ogType = "website";
    let shouldNoIndex = false;
    let isNotFound = false;
    let routeMatched = false;
    let semanticBody = "";

    const { organizationSchema, websiteSchema, siteNavigationSchema } = buildCoreJsonLd(domain);
    const extraJsonLd: Record<string, unknown>[] = [];

    try {
      const postMatch = cleanPath.match(/^\/post\/(\d+)$/);
      const profileMatch = cleanPath.match(/^\/(?:profile\/|@)([a-zA-Z0-9_]{2,40})$/);
      const communityMatch = cleanPath.match(/^\/communities\/([a-zA-Z0-9_-]+)$/);
      const teamMatch = cleanPath.match(/^\/teams\/([a-zA-Z0-9_-]+)$/);
      const projectMatch = cleanPath.match(/^\/projects\/(\d+)$/);
      const hashtagMatch = cleanPath.match(/^\/hashtags\/([a-zA-Z0-9_%.\-\u00C0-\u017F]+)$/);

      // Strictly private/authenticated routes -> always noindex, nofollow
      const privatePrefixes = [
        "/messages",
        "/settings",
        "/admin",
        "/notifications",
        "/bookmarks",
        "/onboarding",
        "/create",
        "/login",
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
        if (cleanPath.startsWith("/login")) {
          title = "Giriş Yap | Genç Sosyal";
          description = "Genç Sosyal hesabınıza güvenle giriş yapın.";
        } else if (cleanPath.startsWith("/register")) {
          title = "Kayıt Ol | Genç Sosyal";
          description = "Genç Sosyal topluluğuna ücretsiz katılın.";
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
      } else if (postMatch) {
        routeMatched = true;
        const postId = parseSafePgInt(postMatch[1]);
        const postRecord = postId
          ? await db
              .select({
                id: posts.id,
                content: posts.content,
                postType: posts.postType,
                visibility: posts.visibility,
                moderationStatus: posts.moderationStatus,
                createdAt: posts.createdAt,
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
          canonicalUrl = `${domain}/post/${p.id}`;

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

          const mediaRows = await db
            .select({ url: postMedia.mediaUrl })
            .from(postMedia)
            .where(eq(postMedia.postId, p.id))
            .limit(1);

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
              { name: "Gönderi", url: `/post/${p.id}` },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "SocialMediaPosting",
              headline: title,
              articleBody: p.content || "",
              datePublished: p.createdAt?.toISOString(),
              url: canonicalUrl,
              image: imageUrl,
              author: {
                "@type": "Person",
                name: authorName,
                url: `${domain}/profile/${encodeURIComponent(p.username)}`,
              },
              publisher: { "@id": `${domain}/#organization` },
            }
          );

          semanticBody = buildSemanticShell(
            domain,
            `${authorName} (@${p.username})`,
            description,
            `<article><p style="white-space:pre-wrap;font-size:16px;">${linkifyHashtags(p.content || "", domain)}</p><p><a href="/profile/${encodeURIComponent(p.username)}">@${escapeHtml(p.username)} profilini görüntüle</a></p></article>`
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
              { name: `${name} (@${u.username})`, url: `/profile/${encodeURIComponent(u.username)}` },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "ProfilePage",
              url: canonicalUrl,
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
              .select({ id: posts.id, content: posts.content, createdAt: posts.createdAt })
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
                  (post: { id: number; content: string | null }) =>
                    `<li><a href="/post/${post.id}">${escapeHtml((post.content || "Gönderi").slice(0, 140))}</a></li>`
                )
                .join("")}</ul></section>`
            );
          }

          semanticBody = buildSemanticShell(
            domain,
            `${name} (@${u.username})`,
            u.bio || "Genç Sosyal üyesi ve genç üretici profili.",
            sections.join("")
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
                imageUrl: projects.imageUrl,
                createdAt: projects.createdAt,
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
          if (prj.allowSearchEngineIndexing === false || prj.userIsPrivate) {
            shouldNoIndex = true;
          }

          title = `${prj.title} — Proje | Genç Sosyal`;
          description = prj.description
            ? prj.description.slice(0, 155) + (prj.description.length > 155 ? "..." : "")
            : "Genç Sosyal'de geliştirilen yenilikçi projeyi inceleyin.";
          imageUrl = toAbsoluteUrl(prj.imageUrl, domain);

          extraJsonLd.push(
            makeBreadcrumb(domain, [
              { name: "Ana Sayfa", url: "/" },
              { name: "Projeler", url: "/projects" },
              { name: prj.title, url: `/projects/${prj.id}` },
            ]),
            {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: prj.title,
              description,
              applicationCategory: prj.category || "DeveloperApplication",
              operatingSystem: "All",
              url: canonicalUrl,
              image: imageUrl,
              author: {
                "@type": "Person",
                name: creatorName,
                url: `${domain}/profile/${encodeURIComponent(prj.authorUsername)}`,
              },
              offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
            }
          );

          semanticBody = buildSemanticShell(
            domain,
            prj.title,
            prj.description || description,
            `<p>Geliştirici: <a href="/profile/${encodeURIComponent(prj.authorUsername)}">${escapeHtml(creatorName)}</a> · Kategori: <strong>${escapeHtml(prj.category)}</strong></p>${
              prj.detailedDescription
                ? `<section><p style="white-space:pre-wrap;">${escapeHtml(prj.detailedDescription.slice(0, 800))}</p></section>`
                : ""
            }`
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
        title = `#${tagName} Paylaşımları | Genç Sosyal`;
        description = `#${tagName} etiketi altındaki en güncel gönderileri, projeleri ve genç geliştirici tartışmalarını keşfedin.`;

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Keşfet", url: "/explore" },
            { name: `#${tagName}`, url: `/hashtags/${encodeURIComponent(tagName)}` },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: canonicalUrl,
          }
        );

        let tagPosts: Array<{ id: number; content: string | null; username: string }> = [];
        try {
          const [tagRow] = await db
            .select({ id: hashtags.id })
            .from(hashtags)
            .where(eq(hashtags.name, tagName.toLowerCase()))
            .limit(1);

          if (tagRow) {
            tagPosts = await db
              .select({
                id: posts.id,
                content: posts.content,
                username: users.username,
              })
              .from(postHashtags)
              .innerJoin(posts, eq(postHashtags.postId, posts.id))
              .innerJoin(users, eq(posts.userId, users.id))
              .where(
                and(
                  eq(postHashtags.hashtagId, tagRow.id),
                  eq(posts.visibility, "PUBLIC"),
                  eq(posts.moderationStatus, "APPROVED"),
                  eq(users.isActive, true)
                )
              )
              .orderBy(desc(posts.createdAt))
              .limit(10);
          }
        } catch {
          // Non-fatal
        }

        const listHtml =
          tagPosts.length > 0
            ? `<section><h2>Etiketli Gönderiler</h2><ul>${tagPosts
                .map(
                  (p) =>
                    `<li><a href="/post/${p.id}">${escapeHtml((p.content || "Gönderi").slice(0, 150))}</a> — @${escapeHtml(p.username)}</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(domain, `#${tagName}`, description, listHtml);
      } else if (cleanPath === "/") {
        routeMatched = true;
        canonicalUrl = `${domain}/`;
        title = "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı";
        description =
          "Türkiye'nin gençlik sosyal ağı Genç Sosyal'de gündemi keşfet, topluluklara ve TEKNOFEST takımlarına katıl, projelerini sergile ve Genç AI (Huwen) ile üret.";

        const [homeProjects, homeCommunities, homeTeams, homePosts] = await Promise.all([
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
            .select({ id: posts.id, content: posts.content, username: users.username })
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
        ]);

        const sections: string[] = [];
        if (homePosts.length > 0) {
          sections.push(
            `<section><h2>Güncel Paylaşımlar</h2><ul>${homePosts
              .map(
                (p: { id: number; content: string | null; username: string }) =>
                  `<li><a href="/post/${p.id}">${escapeHtml((p.content || "Gönderi").slice(0, 140))}</a> — <a href="/profile/${encodeURIComponent(p.username)}">@${escapeHtml(p.username)}</a></li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeProjects.length > 0) {
          sections.push(
            `<section><h2>Öne Çıkan Projeler</h2><ul>${homeProjects
              .map(
                (hp: { id: number; title: string; category: string }) =>
                  `<li><a href="/projects/${hp.id}">${escapeHtml(hp.title)}</a> (${escapeHtml(hp.category)})</li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeTeams.length > 0) {
          sections.push(
            `<section><h2>Aktif Takımlar</h2><ul>${homeTeams
              .map(
                (ht: { slug: string; name: string; category: string }) =>
                  `<li><a href="/teams/${encodeURIComponent(ht.slug)}">${escapeHtml(ht.name)}</a> (${escapeHtml(ht.category)})</li>`
              )
              .join("")}</ul></section>`
          );
        }
        if (homeCommunities.length > 0) {
          sections.push(
            `<section><h2>Popüler Topluluklar</h2><ul>${homeCommunities
              .map(
                (hc: { slug: string; name: string }) =>
                  `<li><a href="/communities/${encodeURIComponent(hc.slug)}">${escapeHtml(hc.name)}</a></li>`
              )
              .join("")}</ul></section>`
          );
        }

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı",
          description,
          sections.join("")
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
            .select({ id: posts.id, content: posts.content, username: users.username })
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
          ])
        );

        const sections: string[] = [];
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
                (p: { id: number; content: string | null; username: string }) =>
                  `<li><a href="/post/${p.id}">${escapeHtml((p.content || "Gönderi").slice(0, 150))}</a> — @${escapeHtml(p.username)}</li>`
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
        title = "Topluluklar — İlgi Alanına Göre Gruplar | Genç Sosyal";
        description =
          "Yazılım, yapay zekâ, tasarım, robotik, üniversite kulüpleri ve girişimcilik topluluklarına katıl; etkinlikler düzenle ve birlikte üret.";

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

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Topluluklar", url: "/communities" },
          ])
        );

        const listHtml =
          list.length > 0
            ? `<section><h2>Aktif Topluluklar</h2><ul>${list
                .map(
                  (c: { slug: string; name: string; description: string | null }) =>
                    `<li><a href="/communities/${encodeURIComponent(c.slug)}">${escapeHtml(c.name)}</a> — ${escapeHtml((c.description || "").slice(0, 160))}</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(
          domain,
          "Topluluklar — İlgi Alanına Göre Gruplar",
          description,
          listHtml
        );
      } else if (cleanPath === "/projects") {
        routeMatched = true;
        canonicalUrl = `${domain}/projects`;
        title = "Projeler ve TEKNOFEST — Genç Geliştirici Vitrini | Genç Sosyal";
        description =
          "Genç yazılımcı, mühendis ve tasarımcıların açık kaynak, yapay zekâ, mobil ve TEKNOFEST projelerini incele, geri bildirim ver ve ortaklık kur.";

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

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Projeler", url: "/projects" },
          ])
        );

        const listHtml =
          list.length > 0
            ? `<section><h2>Öne Çıkan Genç Projeleri</h2><ul>${list
                .map(
                  (p: { id: number; title: string; description: string | null; category: string }) =>
                    `<li><a href="/projects/${p.id}">${escapeHtml(p.title)}</a> (${escapeHtml(p.category)}) — ${escapeHtml((p.description || "").slice(0, 160))}</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(
          domain,
          "Projeler ve TEKNOFEST — Genç Geliştirici Vitrini",
          description,
          listHtml
        );
      } else if (cleanPath === "/ai" || cleanPath === "/genai") {
        routeMatched = true;
        canonicalUrl = `${domain}/ai`;
        title = "Genç AI (Huwen) — Yapay Zeka Asistanı | Genç Sosyal";
        description =
          "Huwen 1.1 ve Huwen 1.9 modelleriyle güçlendirilen Genç AI; kodlama, ders özeti, yaratıcı yazarlık ve Genç Sosyal gönderi yazımı için tam ekran yapay zekâ asistanı.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Genç AI (Huwen)", url: "/ai" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Genç AI (Huwen)",
            applicationCategory: "UtilitiesApplication",
            operatingSystem: "All",
            url: `${domain}/ai`,
            description,
            offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
          }
        );

        semanticBody = buildSemanticShell(
          domain,
          "Genç AI (Huwen) — Yapay Zeka Asistanı",
          description,
          `<section><h2>Öne Çıkan Özellikler</h2><ul><li><strong>Huwen 1.1 (Hızlı Yanıt):</strong> Günlük sorular, özetler ve hızlı gönderi taslakları.</li><li><strong>Huwen 1.9 (Derin Yanıt):</strong> Kodlama, algoritma, proje planlama ve yaratıcı yazarlık.</li><li><strong>Platform İçi Asistan:</strong> Gönderi, hikâye ve biyografi ekranlarında tek tıkla yazım desteği.</li></ul></section>`
        );
      } else if (cleanPath === "/quiz") {
        routeMatched = true;
        canonicalUrl = `${domain}/quiz`;
        title = "Genç Quiz — Canlı Bilgi Yarışması | Genç Sosyal";
        description =
          "Arkadaşlarınla veya toplulukla canlı bilgi yarışması odaları kur, oda kodunu paylaş, düellolara katıl ve bilgini gerçek zamanlı test et.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Genç Quiz", url: "/quiz" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "VideoGame",
            name: "Genç Quiz",
            description,
            url: `${domain}/quiz`,
            genre: ["Trivia", "Quiz", "Educational", "Multiplayer"],
            gamePlatform: ["Web Browser", "Mobile Web"],
          }
        );

        semanticBody = buildSemanticShell(
          domain,
          "Genç Quiz — Canlı Bilgi Yarışması",
          description
        );
      } else if (cleanPath === "/teams") {
        routeMatched = true;
        canonicalUrl = `${domain}/teams`;
        title = "Takımlar — TEKNOFEST ve Proje Takımı Kur | Genç Sosyal";
        description =
          "TEKNOFEST, yazılım, yapay zekâ, robotik ve yarışmalar için kendi güvenli takımını kur veya açık takımlara katılıp ekip arkadaşları bul.";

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

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Takımlar", url: "/teams" },
          ])
        );

        const listHtml =
          list.length > 0
            ? `<section><h2>Açık Takımlar</h2><ul>${list
                .map(
                  (t: { slug: string; name: string; category: string; memberCount: number }) =>
                    `<li><a href="/teams/${encodeURIComponent(t.slug)}">${escapeHtml(t.name)}</a> (${escapeHtml(t.category)} · ${t.memberCount} üye)</li>`
                )
                .join("")}</ul></section>`
            : "";

        semanticBody = buildSemanticShell(domain, "Genç Sosyal Takımları", description, listHtml);
      } else if (cleanPath === "/teknofest" || cleanPath.startsWith("/teknofest/")) {
        routeMatched = true;
        const teknofestSlug =
          cleanPath === "/teknofest" ? "2026" : cleanPath.replace("/teknofest/", "");
        title = `TEKNOFEST ${teknofestSlug} Köşesi — Fotoğraf ve Proje Arşivi | Genç Sosyal`;
        description = `TEKNOFEST ${teknofestSlug} festival fotoğrafları, genç üreticilerin yarışma projeleri, anıları ve zaman tüneli.`;

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "TEKNOFEST Köşesi", url: "/teknofest" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Event",
            name: `TEKNOFEST ${teknofestSlug}`,
            description,
            startDate: "2026-09-30T09:00:00+03:00",
            endDate: "2026-10-04T19:00:00+03:00",
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            location: {
              "@type": "Place",
              name: "Şanlıurfa GAP Havalimanı",
              address: {
                "@type": "PostalAddress",
                addressLocality: "Şanlıurfa",
                addressCountry: "TR",
              },
            },
            organizer: { "@id": `${domain}/#organization` },
          }
        );

        semanticBody = buildSemanticShell(
          domain,
          `TEKNOFEST ${teknofestSlug} Köşesi`,
          description
        );
      } else if (cleanPath === "/scroll") {
        routeMatched = true;
        canonicalUrl = `${domain}/scroll`;
        title = "Scroll — Gençlerin Kısa Video Akışı | Genç Sosyal";
        description =
          "Genç Sosyal Scroll ile kısa dikey teknoloji, proje, kampüs ve topluluk videolarını keşfet.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Scroll", url: "/scroll" },
          ])
        );

        semanticBody = buildSemanticShell(domain, "Scroll — Kısa Video Akışı", description);
      } else if (cleanPath === "/youth-league") {
        routeMatched = true;
        title = "19 Mayıs Gençlik Ligi — 1v1 Bilgi Arenası | Genç Sosyal";
        description =
          "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı özel 1v1 düelloları, dinamik liderlik sıralaması ve rozet ödüllü bilgi ligi.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "19 Mayıs Gençlik Ligi", url: "/youth-league" },
          ])
        );

        semanticBody = buildSemanticShell(
          domain,
          "19 Mayıs Gençlik Ligi",
          description,
          `<p><a href="/youth-league/leaderboard">Liderlik Tablosu</a> · <a href="/youth-league/archive">Sezon Arşivi</a></p>`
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
          ])
        );

        semanticBody = buildSemanticShell(
          domain,
          "19 Mayıs Gençlik Ligi Liderlik Tablosu",
          description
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
          ])
        );

        semanticBody = buildSemanticShell(
          domain,
          "19 Mayıs Gençlik Ligi Sezon Arşivi",
          description
        );
      } else if (cleanPath === "/welcome") {
        routeMatched = true;
        canonicalUrl = `${domain}/welcome`;
        title = "Genç Sosyal'e Hoş Geldiniz — Türkiye'nin Gençlik Sosyal Ağı";
        description =
          "Genç Sosyal ile projelerini paylaş, topluluklara ve TEKNOFEST takımlarına katıl, Genç AI (Huwen) ve canlı bilgi yarışmalarını deneyimle.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Tanıtım", url: "/welcome" },
          ])
        );

        semanticBody = buildSemanticShell(
          domain,
          "Genç Sosyal — Türkiye'nin Gençlik Sosyal Ağı",
          description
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
          ])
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
          ])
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
          ])
        );

        semanticBody = buildSemanticShell(domain, "Kullanım Şartları", description);
      } else if (cleanPath === "/sitemap") {
        routeMatched = true;
        canonicalUrl = `${domain}/sitemap`;
        title = "Site Haritası | Genç Sosyal";
        description =
          "Genç Sosyal platformundaki tüm açık sayfalar, topluluklar, projeler, Genç AI, Genç Quiz ve yasal metinlere hızlı erişim dizini.";

        extraJsonLd.push(
          makeBreadcrumb(domain, [
            { name: "Ana Sayfa", url: "/" },
            { name: "Site Haritası", url: "/sitemap" },
          ])
        );

        semanticBody = buildSemanticShell(domain, "Genç Sosyal Site Haritası", description);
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
      finalHtml = finalHtml.replace(/<meta\s+(?:property|name)="twitter:[^"]*"[^>]*\/?>/gi, "");
      finalHtml = finalHtml.replace(
        /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi,
        ""
      );

      finalHtml = finalHtml.replace("</head>", `${headMetadata}\n  </head>`);

      // Inject lightweight semantic initial HTML directly inside <div id="root"> for all public routes.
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
