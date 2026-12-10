import { Router, Request, Response } from "express";
import { db } from "../../src/db/index.js";
import {
  profiles,
  users,
  posts,
  communities,
  projects,
  hashtags,
  teams,
} from "../../src/db/schema.js";
import { eq, and, isNull, desc, gt, sql } from "drizzle-orm";
import { GUIDES, PLATFORM_MODIFIED_DATE } from "../../src/data/guides.js";

export const sitemapRouter = Router();

const OFFICIAL_HANDLES = new Set(["gencsosyal"]);

function escapeXml(str: string): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getDomain(): string {
  return (process.env.CANONICAL_DOMAIN || "https://gencsosyal.com").replace(/\/+$/, "");
}

function formatDate(value?: Date | string | null, fallback?: string): string {
  const fb = fallback || new Date().toISOString().split("T")[0];
  if (!value) return fb;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? fb : d.toISOString().split("T")[0];
}

function sendXml(res: Response, xml: string, maxAgeSeconds = 1800) {
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    `public, max-age=${maxAgeSeconds}, s-maxage=${maxAgeSeconds * 2}`
  );
  res.setHeader("X-Robots-Tag", "noindex, follow");
  return res.status(200).send(xml);
}

/**
 * 1. Main Sitemap Index (/sitemap.xml)
 * Links strictly to redirect-free, 200 OK, indexable sub-sitemaps:
 *  - /sitemap-pages.xml    (Core hubs, Genç AI, legal pages, communities, teams, projects, hashtags)
 *  - /sitemap-posts.xml    (Public approved posts)
 *  - /sitemap-profiles.xml (Public indexable user profiles, prioritizing @gencsosyal)
 */
sitemapRouter.get("/sitemap.xml", async (_req: Request, res: Response) => {
  const domain = getDomain();
  const today = new Date().toISOString().split("T")[0];

  let latestPostDate = today;
  let latestProfileDate = today;
  let latestPageDate = today;

  try {
    const [postRes, profileRes, projectRes, communityRes, teamRes] = await Promise.all([
      db
        .select({ maxDate: sql<Date | null>`max(${posts.updatedAt})` })
        .from(posts)
        .where(and(eq(posts.visibility, "PUBLIC"), eq(posts.moderationStatus, "APPROVED")))
        .catch(() => []),
      db
        .select({ maxDate: sql<Date | null>`max(${users.updatedAt})` })
        .from(users)
        .innerJoin(profiles, eq(profiles.userId, users.id))
        .where(
          and(
            eq(users.isActive, true),
            eq(profiles.allowSearchEngineIndexing, true),
            eq(profiles.isPrivate, false)
          )
        )
        .catch(() => []),
      db
        .select({ maxDate: sql<Date | null>`max(${projects.updatedAt})` })
        .from(projects)
        .catch(() => []),
      db
        .select({ maxDate: sql<Date | null>`max(${communities.updatedAt})` })
        .from(communities)
        .where(and(isNull(communities.deletedAt), eq(communities.isPrivate, false)))
        .catch(() => []),
      db
        .select({ maxDate: sql<Date | null>`max(${teams.updatedAt})` })
        .from(teams)
        .where(and(isNull(teams.deletedAt), eq(teams.visibility, "PUBLIC")))
        .catch(() => []),
    ]);

    if (postRes[0]?.maxDate) latestPostDate = formatDate(postRes[0].maxDate, today);
    if (profileRes[0]?.maxDate) latestProfileDate = formatDate(profileRes[0].maxDate, today);

    const pageDates = [
      projectRes[0]?.maxDate,
      communityRes[0]?.maxDate,
      teamRes[0]?.maxDate,
    ]
      .filter(Boolean)
      .map((d) => new Date(d as Date).getTime())
      .filter((t) => !Number.isNaN(t));

    if (pageDates.length > 0) {
      latestPageDate = formatDate(new Date(Math.max(...pageDates)), today);
    }
  } catch (err) {
    console.warn("[Sitemap Index] Falling back to today's date:", err);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${escapeXml(`${domain}/sitemap-pages.xml`)}</loc>
    <lastmod>${latestPageDate}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${domain}/sitemap-posts.xml`)}</loc>
    <lastmod>${latestPostDate}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${domain}/sitemap-profiles.xml`)}</loc>
    <lastmod>${latestProfileDate}</lastmod>
  </sitemap>
</sitemapindex>
`;

  return sendXml(res, xml, 1800);
});

/**
 * 2. Pages Sitemap (/sitemap-pages.xml)
 * Strategic priority hierarchy:
 *  - / -> 1.0
 *  - Core hubs (/explore, /communities, /projects, /ai, /quiz, /teams, /teknofest) -> 0.9
 *  - Dynamic public communities, teams, projects -> 0.7
 *  - Legal & index pages (/privacy, /kvkk, /terms, /sitemap, /welcome) -> 0.5
 */
sitemapRouter.get("/sitemap-pages.xml", async (_req: Request, res: Response) => {
  const domain = getDomain();
  const today = new Date().toISOString().split("T")[0];

  let publicCommunities: Array<{ slug: string; updatedAt: Date | null }> = [];
  let publicTeams: Array<{ slug: string; updatedAt: Date | null }> = [];
  let publicProjects: Array<{ id: number; updatedAt: Date | null }> = [];
  let publicHashtags: Array<{ name: string; createdAt: Date | null }> = [];

  try {
    publicCommunities = await db
      .select({
        slug: communities.slug,
        updatedAt: communities.updatedAt,
      })
      .from(communities)
      .where(and(isNull(communities.deletedAt), eq(communities.isPrivate, false)))
      .orderBy(desc(communities.updatedAt))
      .limit(2000);
  } catch (err) {
    console.warn("[Sitemap Pages] Communities query skipped:", err);
  }

  try {
    publicTeams = await db
      .select({
        slug: teams.slug,
        updatedAt: teams.updatedAt,
      })
      .from(teams)
      .where(and(isNull(teams.deletedAt), eq(teams.visibility, "PUBLIC")))
      .orderBy(desc(teams.updatedAt))
      .limit(2000);
  } catch (err) {
    console.warn("[Sitemap Pages] Teams query skipped:", err);
  }

  try {
    publicProjects = await db
      .select({
        id: projects.id,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .innerJoin(users, eq(projects.userId, users.id))
      .innerJoin(profiles, eq(users.id, profiles.userId))
      .where(
        and(
          eq(users.isActive, true),
          eq(profiles.allowSearchEngineIndexing, true),
          eq(profiles.isPrivate, false)
        )
      )
      .orderBy(desc(projects.createdAt))
      .limit(2000);
  } catch (err) {
    console.warn("[Sitemap Pages] Projects query skipped:", err);
  }

  try {
    publicHashtags = await db
      .select({
        name: hashtags.name,
        createdAt: hashtags.createdAt,
      })
      .from(hashtags)
      .where(gt(hashtags.usageCount, 0))
      .orderBy(desc(hashtags.usageCount))
      .limit(1000);
  } catch (err) {
    console.warn("[Sitemap Pages] Hashtags query skipped:", err);
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  const statics = [
    { path: "/", priority: "1.0", changefreq: "daily" },
    { path: "/explore", priority: "0.9", changefreq: "hourly" },
    { path: "/communities", priority: "0.9", changefreq: "daily" },
    { path: "/projects", priority: "0.9", changefreq: "daily" },
    { path: "/ai", priority: "0.9", changefreq: "weekly" },
    { path: "/quiz", priority: "0.9", changefreq: "daily" },
    { path: "/teams", priority: "0.9", changefreq: "daily" },
    { path: "/teknofest", priority: "0.9", changefreq: "daily" },
    { path: "/rehber", priority: "0.85", changefreq: "weekly", lastmod: PLATFORM_MODIFIED_DATE },
    { path: "/scroll", priority: "0.7", changefreq: "daily" },
    { path: "/youth-league", priority: "0.7", changefreq: "daily" },
    { path: "/youth-league/leaderboard", priority: "0.7", changefreq: "daily" },
    { path: "/youth-league/archive", priority: "0.5", changefreq: "weekly" },
    { path: "/login", priority: "0.6", changefreq: "monthly" },
    { path: "/welcome", priority: "0.5", changefreq: "weekly" },
    { path: "/privacy", priority: "0.5", changefreq: "monthly" },
    { path: "/kvkk", priority: "0.5", changefreq: "monthly" },
    { path: "/terms", priority: "0.5", changefreq: "monthly" },
    { path: "/sitemap", priority: "0.5", changefreq: "weekly" },
  ];

  statics.forEach((s) => {
    const loc = s.path === "/" ? `${domain}/` : `${domain}${s.path}`;
    const lm = s.lastmod || today;
    xml += `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${lm}</lastmod>\n    <changefreq>${s.changefreq}</changefreq>\n    <priority>${s.priority}</priority>\n  </url>\n`;
  });

  GUIDES.forEach((guide) => {
    const url = `${domain}/rehber/${encodeURIComponent(guide.slug)}`;
    const lastmod = formatDate(guide.dateModified, PLATFORM_MODIFIED_DATE);
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.85</priority>\n  </url>\n`;
  });

  publicCommunities.forEach((c) => {
    if (!c.slug) return;
    const lastmod = formatDate(c.updatedAt, today);
    const url = `${domain}/communities/${encodeURIComponent(c.slug)}`;
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
  });

  publicTeams.forEach((t) => {
    if (!t.slug) return;
    const lastmod = formatDate(t.updatedAt, today);
    const url = `${domain}/teams/${encodeURIComponent(t.slug)}`;
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
  });

  publicProjects.forEach((p) => {
    const lastmod = formatDate(p.updatedAt, today);
    const url = `${domain}/projects/${p.id}`;
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
  });

  publicHashtags.forEach((h) => {
    if (!h.name) return;
    const lastmod = formatDate(h.createdAt, today);
    const url = `${domain}/hashtags/${encodeURIComponent(h.name)}`;
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.6</priority>\n  </url>\n`;
  });

  xml += `</urlset>\n`;
  return sendXml(res, xml, 1800);
});

/**
 * 3. Posts Sitemap (/sitemap-posts.xml)
 * Strictly public, moderation-approved posts from active, public, indexable accounts
 */
sitemapRouter.get("/sitemap-posts.xml", async (_req: Request, res: Response) => {
  const domain = getDomain();
  const today = new Date().toISOString().split("T")[0];

  let publicPosts: Array<{ id: number; publicId: string; updatedAt: Date | null }> = [];

  try {
    publicPosts = await db
      .select({
        id: posts.id,
        publicId: posts.publicId,
        updatedAt: posts.updatedAt,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.id))
      .innerJoin(profiles, eq(users.id, profiles.userId))
      .where(
        and(
          eq(posts.visibility, "PUBLIC"),
          eq(posts.moderationStatus, "APPROVED"),
          isNull(posts.communityId),
          eq(users.isActive, true),
          eq(profiles.allowSearchEngineIndexing, true),
          eq(profiles.isPrivate, false)
        )
      )
      .orderBy(desc(posts.createdAt))
      .limit(10000);
  } catch (err) {
    console.warn("[Sitemap Posts] Posts query skipped:", err);
  }

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  publicPosts.forEach((p) => {
    const lastmod = formatDate(p.updatedAt, today);
    const url = `${domain}/post/${p.publicId || p.id}`;
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
  });

  xml += `</urlset>\n`;
  return sendXml(res, xml, 1800);
});

/**
 * 4. Profiles Sitemap (/sitemap-profiles.xml)
 * Active, public, search-engine-indexable user profiles.
 * Official @gencsosyal profile is prioritized at 0.9; other public profiles at 0.7.
 */
sitemapRouter.get("/sitemap-profiles.xml", async (_req: Request, res: Response) => {
  const domain = getDomain();
  const today = new Date().toISOString().split("T")[0];

  let publicProfiles: Array<{ username: string; updatedAt: Date | null }> = [];

  try {
    publicProfiles = await db
      .select({
        username: users.username,
        updatedAt: users.updatedAt,
      })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(
        and(
          eq(users.isActive, true),
          eq(profiles.allowSearchEngineIndexing, true),
          eq(profiles.isPrivate, false)
        )
      )
      .orderBy(desc(users.updatedAt))
      .limit(10000);
  } catch (err) {
    console.warn("[Sitemap Profiles] Profiles query skipped:", err);
  }

  // Place official @gencsosyal profile first when present
  const sortedProfiles = [...publicProfiles].sort((a, b) => {
    const aOfficial = OFFICIAL_HANDLES.has(a.username.toLowerCase()) ? 1 : 0;
    const bOfficial = OFFICIAL_HANDLES.has(b.username.toLowerCase()) ? 1 : 0;
    return bOfficial - aOfficial;
  });

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

  sortedProfiles.forEach((p) => {
    if (!p.username) return;
    const isOfficial = OFFICIAL_HANDLES.has(p.username.toLowerCase());
    const lastmod = formatDate(p.updatedAt, today);
    const url = `${domain}/profile/${encodeURIComponent(p.username)}`;
    xml += `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${isOfficial ? "0.9" : "0.7"}</priority>\n  </url>\n`;
  });

  xml += `</urlset>\n`;
  return sendXml(res, xml, 1800);
});
