import { Router } from "express";

export const robotsRouter = Router();

const PRIVATE_DISALLOW_RULES = [
  "Disallow: /api/",
  "Disallow: /admin",
  "Disallow: /settings",
  "Disallow: /messages",
  "Disallow: /notifications",
  "Disallow: /bookmarks",
  "Disallow: /onboarding",
  "Disallow: /create",
  "Disallow: /profile/customize",
  "Disallow: /register",
  "Disallow: /forgot-password",
  "Disallow: /reset-password",
  "Disallow: /verify-email",
  "Disallow: /account-suspended",
  "Disallow: /support/",
  "Disallow: /quiz/room/",
  "Disallow: /youth-league/match/",
  "Disallow: /*?q=",
].join("\n");

const PUBLIC_ALLOW_RULES = [
  "Allow: /",
  "Allow: /explore",
  "Allow: /communities",
  "Allow: /projects",
  "Allow: /teams",
  "Allow: /teknofest",
  "Allow: /ai",
  "Allow: /genai",
  "Allow: /quiz",
  "Allow: /scroll",
  "Allow: /youth-league",
  "Allow: /rehber",
  "Allow: /rehber/",
  "Allow: /hashtags/",
  "Allow: /profile/",
  "Allow: /@",
  "Allow: /post/",
  "Allow: /login",
  "Allow: /welcome",
  "Allow: /sitemap",
  "Allow: /privacy",
  "Allow: /terms",
  "Allow: /kvkk",
  "Allow: /llms.txt",
].join("\n");

const EXPLICIT_BOTS = [
  "Googlebot",
  "Google-Extended",
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Bingbot",
  "YandexBot",
  "Applebot",
];

robotsRouter.get("/robots.txt", (_req, res) => {
  const domain = (process.env.CANONICAL_DOMAIN || "https://gencsosyal.com").replace(/\/+$/, "");

  const botBlocks = EXPLICIT_BOTS.map(
    (bot) => `User-agent: ${bot}\nAllow: /\nAllow: /rehber\nAllow: /rehber/\nAllow: /login\n${PRIVATE_DISALLOW_RULES}`
  ).join("\n\n");

  const content = `# Robots.txt for Genç Sosyal (${domain})
# Search engines and AI answer engines are explicitly permitted on all public pages.

${botBlocks}

User-agent: *
${PUBLIC_ALLOW_RULES}

# Private, authenticated, and dynamic query endpoints
${PRIVATE_DISALLOW_RULES}

Sitemap: ${domain}/sitemap.xml
`;

  res.header("Content-Type", "text/plain; charset=utf-8");
  res.header("Cache-Control", "public, max-age=86400, s-maxage=86400");
  res.status(200).send(content);
});
