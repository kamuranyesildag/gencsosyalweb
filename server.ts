import { ensureUploadDir, getUploadDir } from "./server/utils/uploadConfig.js";
import { onboardingRouter } from "./server/routes/onboarding.js";
import express from "express";
import http from "http";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { createServer as createViteServer } from "vite";
import fs from "fs";

// Load environment variables in development
if (process.env.NODE_ENV !== "production") {
  import("dotenv").then((dotenv) => dotenv.config());
}

// Global process error handlers to prevent unhandled crashes
process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception thrown:", error);
});

import { gamificationRouter } from "./server/routes/gamification.js";

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  const app = express();

  // Trust reverse proxy (Nginx/Cloudflare) for rate limiting and IP logging
  // Trust reverse proxies (Nginx / Cloudflare) to get real IPs
  // We set it to trust the loopback / internal docker network IPs, or just 'loopback, linklocal, uniquelocal'
  app.set("trust proxy", 1);
  const PORT = Number(process.env.PORT) || 3000;

  // Security and utilities middlewares
  app.use((req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  if (isProd) {
    app.use((req, res, next) => {
      // By passing the redirect checking entirely since Cloudflare handles HTTPS and we don't want to cause 521s or infinite loops
      // If we ever want to do WWW redirection, we can rely on Cloudflare Page Rules
      next();
    });
  }

  app.use(helmet({
    contentSecurityPolicy: isProd ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'", "https:", "wss:", process.env.FRONTEND_URL || "http://localhost:3000"],
        fontSrc: ["'self'", "data:", "https:", "https://fonts.gstatic.com"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'", "blob:", "https:"],
        frameSrc: ["'self'", "https://challenges.cloudflare.com"],
      },
    } : false,
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    }
  }));
  const allowedOrigins = (process.env.CORS_ORIGIN || process.env.FRONTEND_URL || "http://localhost:3000").split(',');
  app.use(cors({
    origin: (origin, callback) => {
      if (process.env.NODE_ENV !== "production") {
        return callback(null, true);
      }
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true
  }));
  app.use(express.json({ limit: "6mb" }));
  app.use(express.urlencoded({ extended: true, limit: "6mb" }));
  app.use(cookieParser());

  // Structured privacy-safe API request logging
  app.use((req, res, next) => {
    if (req.originalUrl.startsWith("/api")) {
      const start = Date.now();
      res.on("finish", () => {
        const duration = Date.now() - start;
        const rawIp = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").toString().split(",")[0].trim();
        const maskedIp = rawIp.replace(/\.\d+$/, ".xxx");
        console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms) [${maskedIp}]`);
      });
    }
    next();
  });

  // Ensure upload directory exists
  ensureUploadDir();
  // Serve uploads statically with dotfiles denied (returns 403)
  app.use("/uploads", express.static(getUploadDir(), { dotfiles: 'deny' }));

  // Serve Web Push Service Worker cleanly with no-cache & root scope header
  app.get("/sw.js", (_req, res) => {
    const swCandidates = [
      path.join(process.cwd(), "public", "sw.js"),
      path.join(process.cwd(), "dist", "sw.js"),
    ];
    const swPath = swCandidates.find((p) => fs.existsSync(p));
    if (!swPath) {
      return res.status(404).type("text/plain").send("Service worker not found");
    }
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Service-Worker-Allowed", "/");
    return res.sendFile(swPath);
  });

  // Ensure database is ready and migrations are run
  try {
    const { ensureDatabaseReady } = await import("./src/db/index.js");
    await ensureDatabaseReady();
    const { runMigration } = await import("./server/migrate.js");
    await runMigration(false);
    const { seedInitialDataIfNeeded } = await import("./server/seed.js");
    await seedInitialDataIfNeeded();

    // 19 Mayıs Gençlik Ligi (FAZ 67) Automation & Scheduler
    try {
      const { 
        ensureCurrentSeason, 
        checkAndRunSeasonTransitions, 
        seedStarterQuestionsIfNeeded, 
        ensureLeagueBadges 
      } = await import("./server/services/leagueAutomation.js");
      await ensureCurrentSeason();
      await ensureLeagueBadges();
      await seedStarterQuestionsIfNeeded();
      await checkAndRunSeasonTransitions();
      // Automated hourly transition check
      setInterval(() => {
        checkAndRunSeasonTransitions().catch(console.error);
      }, 60 * 60 * 1000);
    } catch (leagueInitErr) {
      console.error("League startup initialization failed:", leagueInitErr);
    }

    // Friend Invite & Referral Profile Badges initialization
    try {
      const { ensureReferralBadges } = await import("./server/services/referralService.js");
      await ensureReferralBadges();
    } catch (refInitErr) {
      console.error("Referral badges initialization failed:", refInitErr);
    }
  } catch (migErr) {
    console.error("Database migration/seed check failed on startup:", migErr);
  }
  
  // --- API Routes Start ---

  // Android Digital Asset Links — MUST be served directly (HTTP 200, NO 301/302 redirect)
  // on ALL hosts (gencsosyal.com, www.gencsosyal.com, ai.gencsosyal.com) per Google App Links spec.
  app.get("/.well-known/assetlinks.json", (_req, res) => {
    const packageName = (process.env.ANDROID_APP_PACKAGE_NAME || "com.gencsosyal.app").trim();
    const defaultUploadSha256 =
      "7A:0E:B4:F8:98:74:54:31:E7:2B:E8:51:6D:E6:6C:F0:46:F8:C8:2E:97:3E:8C:DE:FB:90:C0:51:DC:49:FA:B6";
    const envFingerprints = (process.env.ANDROID_APP_SHA256_FINGERPRINTS || "")
      .split(/[\s,;]+/)
      .map((fp) => fp.trim().toUpperCase())
      .filter((fp) => /^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/.test(fp));
    const fingerprints = Array.from(new Set([...envFingerprints, defaultUploadSha256]));

    const statements = [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ];

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    return res.status(200).json(statements);
  });

  // SEO Canonical Host & URL Normalization
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();

    // Never redirect /.well-known/* paths (Android App Links, Apple AASA, ACME verification)
    if (req.path.startsWith("/.well-known/")) return next();

    // Consolidate www.gencsosyal.com -> https://gencsosyal.com (301)
    if (req.hostname && req.hostname.toLowerCase() === "www.gencsosyal.com") {
      const cleanUrl = req.originalUrl.replace(/^\/+/, "/");
      return res.redirect(301, `https://gencsosyal.com${cleanUrl}`);
    }

    // Redirect trailing slash (except root and /api/) to clean canonical path
    if (req.path.length > 1 && req.path.endsWith("/") && !req.path.startsWith("/api/")) {
      const query = req.url.slice(req.path.length);
      const safePath = req.path.replace(/\/+$/, "").replace(/^\/+/, "/") || "/";
      return res.redirect(301, safePath + query);
    }

    next();
  });

  // SEO 301 Permanent Redirects: consolidate all duplicate/legacy alias URLs to single canonical routes
  const canonicalRedirects: Record<string, string> = {
    "/home": "/",
    "/landing": "/welcome",
    "/aydinlatma-metni": "/kvkk",
    "/takimlar": "/teams",
    "/genc-lig": "/youth-league",
    "/teknofest-kosesi": "/teknofest",
    "/genc-quiz": "/quiz",
    "/genc-ai": "/ai",
    "/davet": "/invite",
  };
  app.use((req, res, next) => {
    if ((req.method === "GET" || req.method === "HEAD") && canonicalRedirects[req.path]) {
      const query = req.url.slice(req.path.length);
      return res.redirect(301, canonicalRedirects[req.path] + query);
    }
    next();
  });

  app.get("/hashtag/:name", (req, res) => {
    return res.redirect(301, `/hashtags/${encodeURIComponent(req.params.name)}`);
  });

  const { securityPolicyMiddleware } = await import("./server/middleware/securityPolicy.js");
  app.use("/api", securityPolicyMiddleware);

  const { healthRouter } = await import("./server/routes/health.js");
  app.use("/api/v1/health", healthRouter);
  app.use("/api/health", healthRouter);

  
    const { robotsRouter } = await import("./server/routes/robots.js");
    app.use("/", robotsRouter);
    const { sitemapRouter } = await import("./server/routes/sitemap.js");
    app.use("/", sitemapRouter);

    const { projectsRouter } = await import("./server/routes/projects.js");
    app.use("/api/v1/projects", projectsRouter);
    
    const { authRouter } = await import("./server/routes/auth.js");
    app.use("/api/v1/auth", authRouter);
    const { usersRouter } = await import("./server/routes/users.js");
    app.use("/api/v1/users", usersRouter);
    // Compatibility alias for mobile Google Play Billing support-badge hook (`/api/users/support-badge`)
    app.use("/api/users", usersRouter);

    const { postsRouter } = await import("./server/routes/posts.js");
    app.use("/api/v1/posts", postsRouter);

    const { feedRouter } = await import("./server/routes/feed.js");
    app.use("/api/v1/feed", feedRouter);

    const { userPostsRouter } = await import("./server/routes/userPosts.js");
    app.use("/api/v1/users", userPostsRouter);

    const { followsRouter } = await import("./server/routes/follows.js");
    app.use("/api/v1/users", followsRouter);

    const { bookmarksRouter } = await import("./server/routes/bookmarks.js");
    app.use("/api/v1/bookmarks", bookmarksRouter);

    const { searchRouter } = await import("./server/routes/search.js");
    app.use("/api/v1/search", searchRouter);

    const { notificationsRouter } = await import("./server/routes/notifications.js");
    app.use("/api/v1/notifications", notificationsRouter);

    const { pushRouter } = await import("./server/routes/push.js");
    app.use("/api/v1/push", pushRouter);

    const { blocksRouter } = await import("./server/routes/blocks.js");
    app.use("/api/v1/users", blocksRouter);
    app.use("/api/v1/blocks", blocksRouter);

    const { mediaRouter } = await import("./server/routes/media.js");
    app.use("/api/v1/media", mediaRouter);

    const { storiesRouter } = await import("./server/routes/stories.js");
    app.use("/api/v1/stories", storiesRouter);

    const { musicRouter } = await import("./server/routes/music.js");
    app.use("/api/v1/music", musicRouter);

    const { announcementsRouter } = await import("./server/routes/announcements.js");
    app.use("/api/v1/announcements", announcementsRouter);

    const { featureAnnouncementsRouter } = await import("./server/routes/featureAnnouncements.js");
    app.use("/api/v1/feature-announcements", featureAnnouncementsRouter);

    const { emergencyAlertsRouter, adminEmergencyAlertsRouter } = await import("./server/routes/emergencyAlerts.js");
    app.use("/api/v1/emergency-alerts", emergencyAlertsRouter);
    app.use("/api/v1/admin/emergency-alerts", adminEmergencyAlertsRouter);

    const { messageNotesRouter } = await import("./server/routes/messageNotes.js");
    app.use("/api/v1/messages/notes", messageNotesRouter);

    const { messagesRouter } = await import("./server/routes/messages.js");
    app.use("/api/v1/messages", messagesRouter);

    const { communitiesRouter } = await import("./server/routes/communities.js");
    app.use("/api/v1/communities", communitiesRouter);
    const { reactionsRouter } = await import("./server/routes/reactions.js");
    app.use("/api/v1/posts", reactionsRouter);
    const { commentsRouter } = await import("./server/routes/comments.js");
    app.use("/api/v1/posts", commentsRouter);
    const { reportsRouter } = await import("./server/routes/reports.js");
    app.use("/api/v1/reports", reportsRouter);
    
    const { adminRouter } = await import("./server/routes/admin.js");
    const { verificationRouter } = await import("./server/routes/verification.js");
    const { hashtagsRouter } = await import("./server/routes/hashtags.js");
    const { collaboratorsRouter } = await import("./server/routes/collaborators.js");
    app.use("/api/v1/admin", adminRouter);
    app.use("/api/v1/verification", verificationRouter);
    app.use("/api/v1/hashtags", hashtagsRouter);
    app.use("/api/v1/collaborators", collaboratorsRouter);
    app.use("/api/v1/onboarding", onboardingRouter);
    app.use("/api/v1/gamification", gamificationRouter);
    
    const { supportRouter } = await import("./server/routes/support.js");
    app.use("/api/v1/support", supportRouter);

    const { feedbacksRouter } = await import("./server/routes/feedbacks.js");
    app.use("/api/v1/feedbacks", feedbacksRouter);

    const { appealsRouter } = await import("./server/routes/appeals.js");
    app.use("/api/v1/appeals", appealsRouter);

    const { leagueRouter } = await import("./server/routes/league.js");
    app.use("/api/v1/league", leagueRouter);

    // Genç Quiz (FAZ 68)
    const { quizRouter } = await import("./server/routes/quiz.js");
    app.use("/api/v1/quiz", quizRouter);

    // TEKNOFEST Köşesi (FAZ 69)
    const { teknofestRouter } = await import("./server/routes/teknofest.js");
    app.use("/api/v1/teknofest", teknofestRouter);

    // Çocuk Güvenliği ve Yaş Doğrulama (FAZ 71 - 10 Ekim 2026 Yönetmeliği)
    const { childSafetyRouter } = await import("./server/routes/childSafety.js");
    app.use("/api/v1/child-safety", childSafetyRouter);

    // Takım Kurma & Güvenli Yönetim
    const { teamsRouter } = await import("./server/routes/teams.js");
    app.use("/api/v1/teams", teamsRouter);

    // Genç AI (Huwen 1.1 & Huwen 1.9 + Hızlı Asistan)
    const { genaiRouter } = await import("./server/routes/genai.js");
    app.use("/api/v1/genai", genaiRouter);

    // G-Shield AI Moderasyon, Kademeli Uyarı ve Güvenlik Komuta Merkezi
    const { gShieldRouter } = await import("./server/routes/gShield.js");
    app.use("/api/v1/g-shield", gShieldRouter);

    // Arkadaşını Davet Et & Profil Rozetleri
    const { referralsRouter } = await import("./server/routes/referrals.js");
    app.use("/api/v1/referrals", referralsRouter);
  
// --- API Routes End ---

  // Global API Error Handler - Catches unhandled exceptions and prevents information leakage
  app.use("/api", (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err);
    if (res.headersSent) {
      return next(err);
    }
    const statusCode = typeof err.status === "number" ? err.status : (err.statusCode || 500);
    res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || "INTERNAL_SERVER_ERROR",
        message: process.env.NODE_ENV === "production" ? "Bir sunucu hatası oluştu." : (err.message || "Sunucu hatası oluştu.")
      }
    });
  });

  // Universal API 404 Handler - prevents unmatched /api calls from returning index.html in dev or prod
  app.use("/api", (req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "İstenen API uç noktası bulunamadı.",
      },
    });
  });

  // Vite middleware for development or static serving for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);
    const { createSeoMiddleware } = await import("./server/middleware/seo.js");
    app.use(createSeoMiddleware(vite));
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    // Long-lived immutable caching for Vite hashed bundles in /assets
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        dotfiles: 'deny',
        maxAge: '1y',
        immutable: true,
      })
    );
    // Serve remaining static files with dotfiles denied and index: false so "/" always passes through dynamic SSR SEO middleware
    app.use(express.static(distPath, { dotfiles: 'deny', index: false }));

    // SPA fallback masking: Prevent sensitive routes and unhandled extensions from returning 200 OK index.html
    // Return 403 Forbidden for security scanning tools and 404 for missing static assets (never serve HTML for missing .js/.css)
    app.use((req, res, next) => {
      if (req.path.match(/\.(env|php|git|map|bak|sql|config|yml|yaml|js\.map|log)$/i) || req.path.match(/^\/(wp-admin|graphql|\.git|admin\.php)/i)) {
        return res.status(403).json({ success: false, error: { message: "403 Forbidden: Access is denied." } });
      }
      if (req.path.startsWith('/assets/') || req.path.match(/\.(js|mjs|css|png|jpg|jpeg|webp|gif|ico|svg|woff2?|ttf|mp4|webm|json|apk)$/i)) {
        return res.status(404).type('text/plain').send('Asset not found');
      }
      next();
    });

    const { createSeoMiddleware } = await import("./server/middleware/seo.js");
    app.use(createSeoMiddleware());

    // SPA fallback (never cache HTML)
    app.get('*all', (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  httpServer.requestTimeout = 300_000;
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 70_000;

  try {
    const { setupQuizWebSocketServer } = await import("./server/services/quizWebSocket.js");
    setupQuizWebSocketServer(httpServer);
  } catch (wsErr) {
    console.error("Failed to initialize Quiz WebSocket Server:", wsErr);
  }

  try {
    const { setupMessagesWebSocketServer } = await import("./server/services/messagesWebSocket.js");
    setupMessagesWebSocketServer(httpServer);
  } catch (wsErr) {
    console.error("Failed to initialize Messages WebSocket Server:", wsErr);
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Genç Sosyal Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
