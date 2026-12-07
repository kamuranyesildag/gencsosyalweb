import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

export function extractClientIp(req: Request): string {
  const cfHeader = req.headers["cf-connecting-ip"];
  const rawCfIp = Array.isArray(cfHeader) ? cfHeader[0] : cfHeader;

  if (typeof rawCfIp === "string" && rawCfIp.trim().length > 0) {
    const cleanCfIp = rawCfIp.split(",")[0].trim().replace(/^::ffff:/, "");
    if (cleanCfIp) {
      return cleanCfIp.slice(0, 64);
    }
  }

  const forwardedHeader = req.headers["x-forwarded-for"];
  const rawForwarded = Array.isArray(forwardedHeader) ? forwardedHeader[0] : forwardedHeader;
  if (typeof rawForwarded === "string" && rawForwarded.trim().length > 0) {
    const firstIp = rawForwarded.split(",")[0].trim().replace(/^::ffff:/, "");
    if (firstIp) {
      return firstIp.slice(0, 64);
    }
  }

  const fallbackIp = (req.ip || req.socket?.remoteAddress || "127.0.0.1")
    .split(",")[0]
    .trim()
    .replace(/^::ffff:/, "");

  return (fallbackIp || "127.0.0.1").slice(0, 64);
}

function getCloudflareAwareClientIp(req: Request): string {
  return ipKeyGenerator(extractClientIp(req));
}

export const standardLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // Limit each IP to 60 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: { success: false, error: { code: "TOO_MANY_REQUESTS", message: "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyin." } }
});

export const strictLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 15, // Uploads and post creations should be limited to 15 per minute
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: { success: false, error: { code: "TOO_MANY_REQUESTS", message: "İşlem sınırına ulaştınız. Biraz bekleyip tekrar deneyin." } }
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Çok fazla istek gönderdiniz. Lütfen daha sonra tekrar deneyin."
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Çok fazla giriş denemesi yaptınız. Lütfen 15 dakika sonra tekrar deneyin."
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 registrations per hour per IP
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Aynı IP adresinden çok fazla hesap açma denemesi yapıldı. Lütfen daha sonra tekrar deneyin."
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const otpSendRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 6, // max 6 OTP requests per 15 minutes per IP
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Çok fazla doğrulama kodu talep ettiniz. Lütfen 15 dakika sonra tekrar deneyin."
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const otpVerifyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // max 15 attempts
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Çok fazla kod doğrulama denemesi yaptınız. Lütfen daha sonra tekrar deneyin."
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const adminRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 120,
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Yönetim paneli istek sınırına ulaşıldı. Lütfen kısa süre sonra tekrar deneyin.",
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const adminMutationRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 45,
  keyGenerator: getCloudflareAwareClientIp,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: "Kritik yönetim işlemi hız sınırına ulaşıldı. Lütfen bir dakika bekleyin.",
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

