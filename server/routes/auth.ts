import { Router, Request, Response } from "express";
import * as jwt from "jsonwebtoken";
import argon2 from "argon2";
import crypto from "crypto";
import { db } from "../../src/db/index.js";
import type { DbTransaction } from "../../src/db/index.js";
import { users, profiles, refreshTokens, otpVerifications, systemSettings, follows, appeals, ageVerificationLogs } from "../../src/db/schema.js";
import { eq, or, and, sql, desc, isNull, inArray } from "drizzle-orm";
import { classifyAge, generateAgeVerificationToken, hashIpForAudit } from "../utils/childSafety.js";
import { 
  registerSchema, 
  sendOtpSchema, 
  verifyRegisterOtpSchema, 
  resendOtpSchema, 
  loginSchema, 
  forgotPasswordSchema, 
  resetPasswordSchema,
  verifyTwoFactorSchema,
  enableTwoFactorSchema,
  disableTwoFactorSchema
} from "../validators/auth.js";
import { generateAccessToken, generateRefreshToken, verifyRefreshToken, generateEmailToken, verifyEmailToken, generateTwoFactorToken, verifyTwoFactorToken, generateSuspensionToken, verifySuspensionToken, getEmailTokenSecret, hashRefreshToken } from "../utils/jwt.js";
import { encryptString, decryptString } from "../utils/encryption.js";
import { authenticator } from "otplib";
import { sendVerificationEmail, sendPasswordResetEmail, sendSecurityAlertEmail, sendOtpVerificationEmail, sendWelcomeEmail } from "../utils/mailer.js";
import { authRateLimiter, loginRateLimiter, registerRateLimiter, otpSendRateLimiter, otpVerifyRateLimiter } from "../middleware/rateLimiter.js";
import { requireAuth, requireAuthContext, optionalAuthContext } from "../middleware/auth.js";

authenticator.options = { window: 1 };

export const authRouter = Router();

// Helper to determine secure cookie options dynamically based on environment and request protocol
const getRefreshTokenCookieOptions = (req: Request) => {
  const isHttps = Boolean(
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production" ||
    process.env.APP_URL?.startsWith("https")
  );

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? ("none" as const) : ("lax" as const),
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    path: "/"
  };
};

const getClearCookieOptions = (req: Request) => {
  const isHttps = Boolean(
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production" ||
    process.env.APP_URL?.startsWith("https")
  );

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? ("none" as const) : ("lax" as const),
    path: "/"
  };
};

// Helper to extract only the client's first IP from x-forwarded-for / remoteAddress
const extractFirstIp = (rawIp?: string | string[] | null): string | null => {
  if (!rawIp) return null;
  const str = Array.isArray(rawIp) ? rawIp[0] : String(rawIp);
  const first = str.split(",")[0].trim().replace(/^::ffff:/, "");
  return first ? first.slice(0, 45) : null;
};

// Helper to mask IP address for privacy (e.g., "78.173.50.44, 172.71.1.1" -> "78.173.***.***")
const maskIpAddress = (rawIp?: string | null): string | null => {
  const firstIp = extractFirstIp(rawIp);
  if (!firstIp) return null;
  // IPv4 check
  const ipv4Parts = firstIp.split(".");
  if (ipv4Parts.length === 4) {
    return `${ipv4Parts[0]}.${ipv4Parts[1]}.***.***`;
  }
  // IPv6 check
  if (firstIp.includes(":")) {
    const ipv6Parts = firstIp.split(":").filter(Boolean);
    if (ipv6Parts.length >= 2) {
      return `${ipv6Parts[0]}:${ipv6Parts[1]}:****:****`;
    }
    return "****:****";
  }
  return "***.***.***.***";
};

// Helper to parse User-Agent into human-friendly Browser and OS names
const parseUserAgent = (uaString?: string | null): { browser: string; os: string } => {
  const ua = uaString || "";
  let browser = "Tarayıcı";
  if (ua.includes("Edg/") || ua.includes("EdgA/") || ua.includes("EdgiOS/")) {
    browser = "Edge";
  } else if (ua.includes("OPR/") || ua.includes("Opera/")) {
    browser = "Opera";
  } else if (ua.includes("SamsungBrowser/")) {
    browser = "Samsung Internet";
  } else if (ua.includes("Firefox/") || ua.includes("FxiOS/")) {
    browser = "Firefox";
  } else if (ua.includes("Chrome/") || ua.includes("CriOS/")) {
    browser = "Chrome";
  } else if (ua.includes("Safari/")) {
    browser = "Safari";
  }

  let os = "Cihaz";
  if (ua.includes("Android")) {
    os = "Android";
  } else if (ua.includes("iPhone") || ua.includes("iPad") || ua.includes("iPod")) {
    os = "iOS";
  } else if (ua.includes("Windows")) {
    os = "Windows";
  } else if (ua.includes("Mac OS X") || ua.includes("Macintosh")) {
    os = "macOS";
  } else if (ua.includes("CrOS")) {
    os = "ChromeOS";
  } else if (ua.includes("Linux")) {
    os = "Linux";
  }

  return { browser, os };
};



// Helper to handle OTP generation and dispatch
async function handleSendOtp(email: string, displayName: string, username: string, password?: string, birthDate?: string | null) {
  // Child Safety Age Pre-Check - if birthDate is provided, inform or log but allow registration
  if (birthDate) {
    // classified for informational logging
    classifyAge(birthDate);
  }

  // Check if username already exists
  const existingUsername = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (existingUsername.length > 0) {
    return {
      status: 409,
      body: {
        success: false,
        error: { code: "USERNAME_TAKEN", message: "Bu kullanıcı adı zaten kullanımda." }
      }
    };
  }

  // Check if email already exists
  const existingEmail = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existingEmail.length > 0) {
    return {
      status: 409,
      body: {
        success: false,
        error: { code: "EMAIL_TAKEN", message: "Bu e-posta adresi zaten bir hesaba kayıtlı." }
      }
    };
  }

  // Check cooldown per email (60 seconds)
  const existingOtpRecords = await db.select().from(otpVerifications).where(
    and(eq(otpVerifications.email, email), eq(otpVerifications.type, 'REGISTER'))
  ).limit(1);

  if (existingOtpRecords.length > 0) {
    const existingOtp = existingOtpRecords[0];
    const diffMs = Date.now() - new Date(existingOtp.lastSentAt).getTime();
    if (diffMs < 60 * 1000) {
      const remainingSeconds = Math.ceil((60 * 1000 - diffMs) / 1000);
      return {
        status: 429,
        body: {
          success: false,
          error: { 
            code: "COOLDOWN_ACTIVE", 
            message: `Lütfen yeni bir kod talep etmeden önce ${remainingSeconds} saniye bekleyin.`,
            remainingSeconds 
          }
        }
      };
    }
  }

  // Generate cryptographically secure 6-digit OTP
  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const otpHash = await argon2.hash(otpCode);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

  if (existingOtpRecords.length > 0) {
    await db.update(otpVerifications).set({
      otpHash,
      attempts: 0,
      maxAttempts: 5,
      expiresAt,
      lastSentAt: new Date(),
      verifiedAt: null,
    }).where(eq(otpVerifications.id, existingOtpRecords[0].id));
  } else {
    await db.insert(otpVerifications).values({
      email,
      otpHash,
      type: 'REGISTER',
      attempts: 0,
      maxAttempts: 5,
      expiresAt,
      lastSentAt: new Date(),
    });
  }

  let mailResult: { sent: boolean } = { sent: false };
  try {
    mailResult = await sendOtpVerificationEmail(email, displayName, otpCode);
  } catch (err) {
    console.error("Failed to send OTP email:", err);
    mailResult = { sent: false };
  }

  return {
    status: 200,
    body: {
      success: true,
      data: {
        message: mailResult.sent 
          ? "Doğrulama kodu e-posta adresinize gönderildi." 
          : "Doğrulama kodu e-posta adresinize gönderildi. Lütfen gelen kutunuzu kontrol edin.",
        email,
        cooldownSeconds: 60,
        expiresInSeconds: 600,
      }
    }
  };
}

// Check Username Availability
authRouter.get("/check-username", authRateLimiter, async (req, res) => {
  try {
    const rawUsername = String(req.query.username || "").trim();
    if (!rawUsername) {
      return res.status(400).json({
        success: false,
        error: { code: "REQUIRED", message: "Kullanıcı adı boş bırakılamaz." }
      });
    }

    if (rawUsername.length < 3 || rawUsername.length > 30) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_LENGTH", message: "Kullanıcı adı 3 ile 30 karakter arasında olmalıdır." }
      });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(rawUsername)) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_FORMAT", message: "Kullanıcı adı yalnızca harf, rakam ve alt çizgi içerebilir." }
      });
    }

    const reserved = ["admin", "root", "api", "auth", "settings", "explore", "messages", "notifications", "support", "help", "gencsosyal"];
    if (reserved.includes(rawUsername.toLowerCase())) {
      return res.json({
        success: true,
        data: {
          available: false,
          username: rawUsername,
          reason: "Bu kullanıcı adı sistem tarafından ayrılmıştır."
        }
      });
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`LOWER(${users.username}) = LOWER(${rawUsername})`)
      .limit(1);

    return res.json({
      success: true,
      data: {
        available: existing.length === 0,
        username: rawUsername
      }
    });
  } catch (err) {
    console.error("Check username error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Kullanıcı adı kontrol edilemedi." }
    });
  }
});

// 1. Send OTP Endpoint
authRouter.post("/register/send-otp", otpSendRateLimiter, async (req, res) => {
  try {
    const parsed = sendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
      });
      return;
    }

    const { email, displayName, username, password, birthDate } = parsed.data;
    const result = await handleSendOtp(email, displayName, username, password, birthDate);
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error("Send OTP error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Doğrulama kodu gönderilirken bir hata oluştu." }
    });
  }
});

// 2. Resend OTP Endpoint
authRouter.post("/register/resend-otp", otpSendRateLimiter, async (req, res) => {
  try {
    const parsed = resendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
      });
      return;
    }

    const { email, displayName } = parsed.data;

    // Check if user already exists
    const existingUser = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existingUser.length > 0) {
      res.status(409).json({
        success: false,
        error: { code: "EMAIL_TAKEN", message: "Bu e-posta adresi zaten kayıtlı." }
      });
      return;
    }

    // Check cooldown
    const existingOtpRecords = await db.select().from(otpVerifications).where(
      and(eq(otpVerifications.email, email), eq(otpVerifications.type, 'REGISTER'))
    ).limit(1);

    if (existingOtpRecords.length > 0) {
      const existingOtp = existingOtpRecords[0];
      const diffMs = Date.now() - new Date(existingOtp.lastSentAt).getTime();
      if (diffMs < 60 * 1000) {
        const remainingSeconds = Math.ceil((60 * 1000 - diffMs) / 1000);
        res.status(429).json({
          success: false,
          error: {
            code: "COOLDOWN_ACTIVE",
            message: `Lütfen yeni bir kod talep etmeden önce ${remainingSeconds} saniye bekleyin.`,
            remainingSeconds
          }
        });
        return;
      }
    }

    // Generate new OTP
    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await argon2.hash(otpCode);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    if (existingOtpRecords.length > 0) {
      if (existingOtpRecords[0].attempts >= existingOtpRecords[0].maxAttempts) {
        return res.status(400).json({ success: false, error: { code: "MAX_ATTEMPTS_EXCEEDED", message: "Çok fazla hatalı kod denemesi yapıldı. Güvenliğiniz için yeni kayıt işlemi başlatmalısınız." } });
      }
      await db.update(otpVerifications).set({
        otpHash,
        expiresAt,
        lastSentAt: new Date(),
        verifiedAt: null,
      }).where(eq(otpVerifications.id, existingOtpRecords[0].id));
    } else {
      await db.insert(otpVerifications).values({
        email,
        otpHash,
        type: 'REGISTER',
        attempts: 0,
        maxAttempts: 5,
        expiresAt,
        lastSentAt: new Date(),
      });
    }

    let mailResult: { sent: boolean } = { sent: false };
    try {
      mailResult = await sendOtpVerificationEmail(email, displayName || 'Kullanıcı', otpCode);
    } catch (err) {
      console.error("Failed to resend OTP email:", err);
      mailResult = { sent: false };
    }

    res.json({
      success: true,
      data: {
        message: mailResult.sent
          ? "Yeni doğrulama kodu e-posta adresinize gönderildi."
          : "Yeni doğrulama kodu e-posta adresinize gönderildi. Lütfen gelen kutunuzu kontrol edin.",
        cooldownSeconds: 60,
        expiresInSeconds: 600,
      }
    });
  } catch (error) {
    console.error("Resend OTP error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Doğrulama kodu yeniden gönderilemedi." }
    });
  }
});

// Helper to verify OTP and complete registration
async function handleVerifyOtpAndCreateUser(req: Request, res: Response, parsedData: any) {
  const { username, email, password, displayName, otp, birthDate } = parsedData;

  // 0. Optional Age Classification & Child Safety Preferences
  const ageClassification = birthDate ? classifyAge(birthDate) : { category: 'ADULT', age: 20, legalExplanation: '' };
  const isMinor = ageClassification.category === 'MINOR_15_18' || ageClassification.category === 'UNDER_15';
  const ageVerificationStatus = 'UNVERIFIED';

  // 1. Find the active OTP verification record
  const otpRecords = await db.select().from(otpVerifications).where(
    and(eq(otpVerifications.email, email), eq(otpVerifications.type, 'REGISTER'))
  ).limit(1);

  if (otpRecords.length === 0) {
    res.status(400).json({
      success: false,
      error: { 
        code: "OTP_NOT_FOUND", 
        message: "Doğrulama kodu bulunamadı. Lütfen önce kayıt formunu doldurarak kod talep edin." 
      }
    });
    return;
  }

  const otpRecord = otpRecords[0];

  // 2. Check expiration
  if (new Date() > new Date(otpRecord.expiresAt)) {
    res.status(400).json({
      success: false,
      error: { 
        code: "OTP_EXPIRED", 
        message: "Doğrulama kodunun süresi dolmuş (10 dakika). Lütfen yeni bir kod isteyin." 
      }
    });
    return;
  }

  // 3. Increment attempts first and check max attempts to prevent race condition
  const updateResult = await db.update(otpVerifications)
    .set({ attempts: sql`${otpVerifications.attempts} + 1` })
    .where(eq(otpVerifications.id, otpRecord.id))
    .returning({ newAttempts: otpVerifications.attempts });

  const currentAttempts = updateResult[0]?.newAttempts || otpRecord.attempts + 1;

  if (currentAttempts > otpRecord.maxAttempts) {
    res.status(400).json({
      success: false,
      error: { 
        code: "MAX_ATTEMPTS_EXCEEDED", 
        message: "Çok fazla hatalı kod denemesi yapıldı. Güvenliğiniz için lütfen yeni bir kod talep edin." 
      }
    });
    return;
  }

  // 4. Verify OTP with argon2
  const isValid = await argon2.verify(otpRecord.otpHash, otp);
  if (!isValid) {
    const remaining = Math.max(0, otpRecord.maxAttempts - currentAttempts);
    
    res.status(400).json({
      success: false,
      error: { 
        code: "INVALID_OTP", 
        message: remaining > 0 
          ? `Girdiğiniz doğrulama kodu hatalı. Kalan deneme hakkınız: ${remaining}` 
          : "Çok fazla hatalı deneme yapıldı. Lütfen yeni bir doğrulama kodu talep edin.",
        remainingAttempts: remaining
      }
    });
    return;
  }

  // 5. Code is valid! Proceed with creating user in transaction
  const passwordHash = await argon2.hash(password);

  let newUser: any;
  try {
    newUser = await db.transaction(async (tx: DbTransaction) => {
      // Check collision one more time in transaction
      const existingUser = await tx.select().from(users).where(
        or(eq(users.username, username), eq(users.email, email))
      ).limit(1);

      if (existingUser.length > 0) {
        throw new Error("USER_ALREADY_EXISTS");
      }

      const [createdUser] = await tx.insert(users).values({
        username,
        email,
        passwordHash,
        isVerified: false,
        emailVerified: true,
        isActive: true,
        isMinor,
        ageVerificationStatus: 'UNVERIFIED',
        ageVerifiedAt: null,
        ageVerificationMethod: 'NONE',
        ageVerificationToken: null,
      }).returning();

      await tx.insert(profiles).values({
        userId: createdUser.id,
        displayName,
        birthDate: birthDate ? new Date(birthDate) : null,
        isPrivate: isMinor, // 10 Ekim 2026 Yönetmeliği: Çocuk hesapları varsayılan olarak GİZLİ
        allowSearchEngineIndexing: !isMinor, // Çocuk hesapları için arama motoru dizini varsayılan KAPALI
        messagePreference: isMinor ? 'FOLLOWERS' : 'ANYONE',
        defaultPostVisibility: isMinor ? 'FOLLOWERS' : 'PUBLIC',
        isScreenshotProtected: isMinor,
        dailyScreenTimeLimitMinutes: isMinor ? 120 : null,
      });

      // Child Safety & Age Audit Log: Record declaration without marking account verified
      const clientIp = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").toString().split(",")[0].trim();
      await tx.insert(ageVerificationLogs).values({
        userId: createdUser.id,
        action: 'REGISTERED_UNVERIFIED',
        calculatedAge: ageClassification.age,
        verificationMethod: 'REGISTRATION_DECLARATION',
        tokenHash: null,
        ipHash: hashIpForAudit(clientIp),
        notes: `Kayıt aşamasında yaş beyanı alındı (${ageClassification.age} yaş). Resmî yaş doğrulaması henüz yapılmadı (UNVERIFIED).`,
      });

      // Remove OTP record or mark verified
      await tx.delete(otpVerifications).where(eq(otpVerifications.id, otpRecord.id));

      // Auto-follow logic
      try {
        const setting = await tx.select().from(systemSettings).where(eq(systemSettings.key, 'auto_follow_users')).limit(1);
        if (setting.length > 0 && setting[0].value) {
          const parsed = JSON.parse(setting[0].value);
          let userIds: number[] = Array.isArray(parsed)
            ? parsed.map((u: any) => (typeof u === 'number' ? u : u.id)).filter((id: any) => typeof id === 'number' && id !== createdUser.id)
            : [];
          if (userIds.length > 0) {
            const existingUsers = await tx.select({ id: users.id }).from(users).where(inArray(users.id, userIds));
            const validUserIds = existingUsers.map(u => u.id);
            if (validUserIds.length > 0) {
              const followsToInsert = validUserIds.map(id => ({
                followerId: createdUser.id,
                followingId: id,
                notificationPreference: 'standard'
              }));
              await tx.insert(follows).values(followsToInsert).onConflictDoNothing();
            }
          }
        }
      } catch (e) {
        console.error("Auto-follow error on register:", e);
      }

      const accessToken = generateAccessToken(createdUser.id, createdUser.role);
      const refreshToken = generateRefreshToken(createdUser.id, createdUser.role);
      const tokenHash = hashRefreshToken(refreshToken);

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30); // 30 days persistence

      const rawIp = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "";
      const cleanIp = extractFirstIp(rawIp);
      const uaRaw = ((req.headers["user-agent"] as string) || "").slice(0, 500) || null;
      const { browser, os } = parseUserAgent(uaRaw);

      await tx.insert(refreshTokens).values({
        userId: createdUser.id,
        tokenHash,
        expiresAt,
        ipAddress: cleanIp,
        deviceInfo: uaRaw,
        browser,
        os,
        lastActiveAt: new Date(),
      });

      return { createdUser, accessToken, refreshToken };
    });
  } catch (error: unknown) {
    if ((error as Error)?.message === "USER_ALREADY_EXISTS") {
      res.status(409).json({
        success: false,
        error: { code: "CONFLICT", message: "Kullanıcı adı veya e-posta zaten kullanımda." }
      });
      return;
    }
    throw error;
  }

  const { accessToken, refreshToken } = newUser;
  newUser = newUser.createdUser;

  // Send welcome email non-blockingly
  if (newUser?.email) {
    sendWelcomeEmail(newUser.email, displayName || newUser.username, newUser.username).catch((err) =>
      console.warn("[Auth] Hoş geldin e-postası gönderilemedi:", err)
    );
  }

  res.cookie("refreshToken", refreshToken, getRefreshTokenCookieOptions(req));

  res.status(201).json({
    success: true,
    data: {
      message: "Hesabınız başarıyla oluşturuldu ve doğrulandı.",
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        displayName,
        role: newUser.role,
        isVerified: newUser.isVerified
      },
      accessToken,
      refreshToken
    }
  });
}

// 3. Verify OTP Endpoint
authRouter.post("/register/verify-otp", otpVerifyRateLimiter, async (req, res) => {
  try {
    const parsed = verifyRegisterOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
      });
      return;
    }

    await handleVerifyOtpAndCreateUser(req, res, parsed.data);
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Doğrulama işlemi sırasında bir hata oluştu." }
    });
  }
});

// Alias for Verify OTP
authRouter.post("/verify-register-otp", otpVerifyRateLimiter, async (req, res) => {
  try {
    const parsed = verifyRegisterOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
      });
      return;
    }

    await handleVerifyOtpAndCreateUser(req, res, parsed.data);
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Doğrulama işlemi sırasında bir hata oluştu." }
    });
  }
});

// 4. Main /register endpoint — seamlessly handles both flows
authRouter.post("/register", registerRateLimiter, async (req, res) => {
  try {
    if (req.body.otp) {
      // Direct registration with OTP verification
      const parsed = verifyRegisterOtpSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
        });
        return;
      }
      await handleVerifyOtpAndCreateUser(req, res, parsed.data);
    } else {
      // Initiating registration: validate fields and send OTP
      const parsed = sendOtpSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
        });
        return;
      }

      const { email, displayName, username, password } = parsed.data;
      const result = await handleSendOtp(email, displayName, username, password);
      res.status(result.status).json(result.body);
    }
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Kayıt işlemi sırasında bir hata oluştu." }
    });
  }
});


authRouter.post("/login", loginRateLimiter, async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
      });
      return;
    }

    const { identifier, password } = parsed.data;

    const userRecord = await db.select().from(users).where(
      or(eq(users.username, identifier), eq(users.email, identifier))
    ).limit(1);

    const user = userRecord.length > 0 ? userRecord[0] : null;

    // To prevent timing attacks, we always verify a hash.
    // If user is not found, we verify against a dummy hash.
    const dummyHash = "$argon2id$v=19$m=65536,t=3,p=4$R3q+z0x4J4Q4gVvJ8n5Z9g$O5x1/l4zZ3z0x4J4Q4gVvJ8n5Z9gO5x1/l4zZ3z0x4I";
    const hashToVerify = user ? user.passwordHash : dummyHash;

    const isPasswordValid = await argon2.verify(hashToVerify, password).catch(() => false);

    if (!user || !isPasswordValid) {
      try {
        const { recordSecurityEvent, getClientIp } = await import("../middleware/securityPolicy.js");
        recordSecurityEvent({
          type: "FAILED_LOGIN",
          ip: getClientIp(req),
          path: "/api/v1/auth/login",
          method: "POST",
          detail: `Başarısız giriş denemesi (${identifier.slice(0, 32)})`,
        });
      } catch {
        // Non-blocking telemetry
      }
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Geçersiz e-posta/kullanıcı adı veya şifre." }
      });
      return;
    }

    if (!user.isActive) {
      // Check if a temporary ban has expired
      if (user.banExpiresAt && new Date(user.banExpiresAt) <= new Date()) {
        await db.update(users).set({
          isActive: true,
          banReason: null,
          bannedAt: null,
          banExpiresAt: null,
          updatedAt: new Date()
        }).where(eq(users.id, user.id));
        user.isActive = true;
        user.banReason = null;
        user.bannedAt = null;
        user.banExpiresAt = null;
      } else {
        const suspensionToken = generateSuspensionToken(user.id, user.username);
        res.status(403).json({
          success: false,
          error: {
            code: "ACCOUNT_SUSPENDED",
            message: "Hesabınız askıya alınmıştır.",
            suspension: {
              userId: user.id,
              username: user.username,
              email: user.email,
              isPermanent: !user.banExpiresAt,
              banReason: user.banReason || "Topluluk kurallarının ihlali",
              bannedAt: user.bannedAt,
              banExpiresAt: user.banExpiresAt,
              suspensionToken
            }
          }
        });
        return;
      }
    }

    if (user.twoFactorEnabled) {
      // We need generateTwoFactorToken imported at the top!
      const { generateTwoFactorToken } = await import("../utils/jwt.js");
      const twoFactorToken = generateTwoFactorToken(user.id, user.role);
      res.json({
        success: true,
        data: {
          requiresTwoFactor: true,
          twoFactorToken,
          message: "İki faktörlü doğrulama gerekiyor."
        }
      });
      return;
    }

    const accessToken = generateAccessToken(user.id, user.role);
    const refreshToken = generateRefreshToken(user.id, user.role);
    const tokenHash = hashRefreshToken(refreshToken);

    // Detect device info
    const ua = req.headers['user-agent'] || '';
    let browser = "Bilinmeyen Tarayıcı";
    if (ua.includes("Firefox/")) browser = "Firefox";
    else if (ua.includes("Edg/")) browser = "Edge";
    else if (ua.includes("Chrome/") || ua.includes("CriOS/")) browser = "Chrome";
    else if (ua.includes("Safari/")) browser = "Safari";

    let os = "Bilinmeyen OS";
    if (ua.includes("Windows")) os = "Windows";
    else if (ua.includes("Mac OS X")) os = "macOS";
    else if (ua.includes("Linux")) os = "Linux";
    else if (ua.includes("Android")) os = "Android";
    else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";

    const ipAddress = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();

    // Save refresh token hash in DB
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days persistence

    await db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash,
      expiresAt,
      deviceInfo: ua.substring(0, 200),
      browser,
      os,
      ipAddress: ipAddress.substring(0, 45),
      lastActiveAt: new Date()
    });

    // Send refresh token as HttpOnly cookie
    res.cookie("refreshToken", refreshToken, getRefreshTokenCookieOptions(req));

    sendSecurityAlertEmail(user.email, user.username, "Yeni Giriş İşlemi", new Date().toLocaleString('tr-TR'), ua.substring(0,50), os, browser, ipAddress).catch(console.error);
    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          isVerified: Boolean(user.isVerified),
          twoFactorEnabled: Boolean(user.twoFactorEnabled)
        }
      }
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Giriş işlemi sırasında bir hata oluştu." }
    });
  }
});

authRouter.post("/login/verify-2fa", loginRateLimiter, async (req, res) => {
  try {
    const parsed = verifyTwoFactorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message }
      });
      return;
    }

    const { token, code, recoveryCode } = parsed.data;

    let decoded;
    try {
      decoded = verifyTwoFactorToken(token);
    } catch (e) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Geçersiz veya süresi dolmuş 2FA tokeni." }
      });
      return;
    }

    const userRecord = await db.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
    const user = userRecord.length > 0 ? userRecord[0] : null;

    if (!user || !user.isActive || !user.twoFactorEnabled || !user.twoFactorSecret) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Geçersiz işlem." }
      });
      return;
    }

    const { securityAuditLogs, recoveryCodes } = await import("../../src/db/schema.js");
    let verified = false;
    let usedRecoveryCodeId: number | null = null;

    if (recoveryCode) {
      // Check recovery code (normalize hyphens/spaces/case)
      const cleanRecovery = recoveryCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      const codes = await db.select().from(recoveryCodes).where(
        and(eq(recoveryCodes.userId, user.id), eq(recoveryCodes.used, false))
      );
      
      for (const rc of codes) {
        const isValid = await argon2.verify(rc.codeHash, cleanRecovery).catch(() => false);
        if (isValid) {
          verified = true;
          usedRecoveryCodeId = rc.id;
          break;
        }
      }

      if (!verified) {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_CODE", message: "Kurtarma kodu geçersiz veya daha önce kullanılmış." }
        });
        return;
      }
    } else if (code) {
      const cleanCode = code.replace(/\s+/g, "");
      // Check TOTP first
      try {
        const secret = decryptString(user.twoFactorSecret);
        verified = authenticator.verify({ token: cleanCode, secret });
      } catch (e) {
        verified = false;
      }

      // Fallback: if user entered an 8-char recovery code into the code field
      if (!verified) {
        const cleanRecovery = code.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
        if (cleanRecovery.length >= 8) {
          const codes = await db.select().from(recoveryCodes).where(
            and(eq(recoveryCodes.userId, user.id), eq(recoveryCodes.used, false))
          );
          for (const rc of codes) {
            const isValid = await argon2.verify(rc.codeHash, cleanRecovery).catch(() => false);
            if (isValid) {
              verified = true;
              usedRecoveryCodeId = rc.id;
              break;
            }
          }
        }
      }

      if (!verified) {
        res.status(400).json({
          success: false,
          error: { code: "INVALID_CODE", message: "Doğrulama kodu geçersiz." }
        });
        return;
      }
    }

    let accessToken = "";
    let refreshToken = "";
    let tokenHash = "";

    const txResult = await db.transaction(async (tx: DbTransaction) => {
      // Mark recovery code as used if used (Race condition protected)
      if (usedRecoveryCodeId) {
        const updateResult = await tx.update(recoveryCodes)
          .set({ used: true, usedAt: new Date() })
          .where(and(eq(recoveryCodes.id, usedRecoveryCodeId), eq(recoveryCodes.used, false)))
          .returning();
           
        if (updateResult.length === 0) {
          return { error: 'invalid_code' };
        }
         
        // Audit Log
        await tx.insert(securityAuditLogs).values({
          userId: user.id,
          action: "2fa_recovery_used",
          metadata: {
            details: "Kullanıcı hesabına kurtarma kodu ile giriş yaptı."
          }
        });
      }
      
      accessToken = generateAccessToken(user.id, user.role);
      refreshToken = generateRefreshToken(user.id, user.role);
      tokenHash = hashRefreshToken(refreshToken);
      return { success: true };
    });

    if (txResult.error === 'invalid_code') {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_CODE", message: "Kurtarma kodu geçersiz veya daha önce kullanılmış." }
      });
      return;
    }

    const ua = req.headers['user-agent'] || '';
    let browser = "Bilinmeyen Tarayıcı";
    if (ua.includes("Firefox/")) browser = "Firefox";
    else if (ua.includes("Edg/")) browser = "Edge";
    else if (ua.includes("Chrome/") || ua.includes("CriOS/")) browser = "Chrome";
    else if (ua.includes("Safari/")) browser = "Safari";

    let os = "Bilinmeyen OS";
    if (ua.includes("Windows")) os = "Windows";
    else if (ua.includes("Mac OS X")) os = "macOS";
    else if (ua.includes("Linux")) os = "Linux";
    else if (ua.includes("Android")) os = "Android";
    else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";

    const ipAddress = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days persistence

    await db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash,
      expiresAt,
      deviceInfo: ua.substring(0, 200),
      browser,
      os,
      ipAddress: ipAddress.substring(0, 45),
      lastActiveAt: new Date()
    });

    res.cookie("refreshToken", refreshToken, getRefreshTokenCookieOptions(req));

    sendSecurityAlertEmail(user.email, user.username, "Yeni Giriş İşlemi (2FA Onaylı)", new Date().toLocaleString('tr-TR'), ua.substring(0,50), os, browser, ipAddress).catch(console.error);

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          isVerified: Boolean(user.isVerified),
          twoFactorEnabled: Boolean(user.twoFactorEnabled)
        }
      }
    });

  } catch (error) {
    console.error("2FA verify error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Doğrulama işlemi sırasında bir hata oluştu." }
    });
  }
});

authRouter.get("/2fa/status", requireAuth, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const userRecord = await db
      .select({
        id: users.id,
        twoFactorEnabled: users.twoFactorEnabled,
        twoFactorSecret: users.twoFactorSecret,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (userRecord.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." },
      });
      return;
    }

    const { recoveryCodes } = await import("../../src/db/schema.js");
    const [unusedCountRow] = await db
      .select({ count: sql<number>`cast(count(*) as integer)` })
      .from(recoveryCodes)
      .where(and(eq(recoveryCodes.userId, userId), eq(recoveryCodes.used, false)));

    const isEnabled = Boolean(userRecord[0].twoFactorEnabled);

    res.json({
      success: true,
      data: {
        twoFactorEnabled: isEnabled,
        hasSecret: Boolean(userRecord[0].twoFactorSecret),
        recoveryCodesRemaining: isEnabled ? Number(unusedCountRow?.count || 0) : 0,
      },
    });
  } catch (error) {
    console.error("2FA status check error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "2FA durumu alınamadı." },
    });
  }
});

authRouter.post("/2fa/recovery-codes/regenerate", requireAuth, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!password) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Yeni kurtarma kodları oluşturmak için mevcut şifrenizi girin." },
      });
      return;
    }

    const userRecord = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (userRecord.length === 0 || !userRecord[0].twoFactorEnabled) {
      res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "İki faktörlü doğrulama aktif değil." },
      });
      return;
    }

    const isPasswordValid = await argon2.verify(userRecord[0].passwordHash, password).catch(() => false);
    if (!isPasswordValid) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_PASSWORD", message: "Mevcut şifreniz hatalı." },
      });
      return;
    }

    const { securityAuditLogs, recoveryCodes } = await import("../../src/db/schema.js");
    const newCodes: Array<{ userId: number; codeHash: string }> = [];
    const plainCodes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const code = crypto.randomBytes(4).toString("hex").toUpperCase();
      plainCodes.push(code);
      const hash = await argon2.hash(code);
      newCodes.push({ userId, codeHash: hash });
    }

    await db.transaction(async (tx: DbTransaction) => {
      await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
      await tx.insert(recoveryCodes).values(newCodes);
      await tx
        .insert(securityAuditLogs)
        .values({
          userId,
          action: "2fa_recovery_regenerated",
          metadata: {
            details: "2FA yedek kurtarma kodları yenilendi.",
            ipAddress: (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
              .toString()
              .split(",")[0]
              .trim()
              .substring(0, 45),
          },
        })
        .catch(console.error);
    });

    res.json({
      success: true,
      data: {
        message: "Yeni kurtarma kodlarınız oluşturuldu. Eski kodlar geçersiz kılındı.",
        recoveryCodes: plainCodes,
      },
    });
  } catch (error) {
    console.error("2FA regenerate recovery codes error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Kurtarma kodları yenilenirken hata oluştu." },
    });
  }
});

authRouter.post("/2fa/setup", requireAuth, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const userRecord = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    
    if (userRecord.length === 0 || !userRecord[0].isActive) {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Geçersiz işlem." } });
      return;
    }

    if (userRecord[0].twoFactorEnabled) {
      res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "İki faktörlü doğrulama zaten aktif." } });
      return;
    }

    const secret = authenticator.generateSecret();
    const encryptedSecret = encryptString(secret);

    await db.update(users).set({ twoFactorSecret: encryptedSecret }).where(eq(users.id, userId));

    const otpauthUrl = authenticator.keyuri(userRecord[0].username, "Genç Sosyal", secret);

    res.json({
      success: true,
      data: {
        secret, // This is only returned once during setup!
        otpauthUrl
      }
    });
  } catch (error) {
    console.error("2FA setup error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "2FA kurulumu başlatılamadı." }
    });
  }
});

authRouter.post("/2fa/enable", requireAuth, async (req, res) => {
  try {
    const parsed = enableTwoFactorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
      return;
    }

    const userId = requireAuthContext(req);
    const userRecord = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    
    if (userRecord.length === 0 || !userRecord[0].twoFactorSecret || userRecord[0].twoFactorEnabled) {
      res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz işlem veya 2FA zaten aktif." } });
      return;
    }

    let secret;
    try {
      secret = decryptString(userRecord[0].twoFactorSecret);
    } catch (e) {
      res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Güvenlik ayarları okunamadı." } });
      return;
    }

    const isValid = authenticator.verify({ token: parsed.data.code, secret });
    if (!isValid) {
      res.status(400).json({ success: false, error: { code: "INVALID_CODE", message: "Doğrulama kodu hatalı." } });
      return;
    }

    const { securityAuditLogs, recoveryCodes } = await import("../../src/db/schema.js");

    // Generate 10 recovery codes
    const newCodes: Array<{ userId: number; codeHash: string }> = [];
    const plainCodes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const code = crypto.randomBytes(4).toString('hex').toUpperCase();
      plainCodes.push(code);
      const hash = await argon2.hash(code);
      newCodes.push({ userId, codeHash: hash });
    }

    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
      await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId)); // clear any old codes
      await tx.insert(recoveryCodes).values(newCodes);
      
      await tx.insert(securityAuditLogs).values({
        userId: userId,
        action: "2fa_enabled",
                metadata: {
          details: "İki faktörlü doğrulama etkinleştirildi.",
          ipAddress: (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim().substring(0, 45)
        }
      }).catch(console.error);
    });

    res.json({
      success: true,
      data: {
        message: "İki faktörlü doğrulama başarıyla etkinleştirildi.",
        recoveryCodes: plainCodes
      }
    });
  } catch (error) {
    console.error("2FA enable error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "2FA etkinleştirilirken bir hata oluştu." } });
  }
});

authRouter.post("/2fa/disable", requireAuth, async (req, res) => {
  try {
    const parsed = disableTwoFactorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
      return;
    }

    const userId = requireAuthContext(req);
    const userRecord = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    
    if (userRecord.length === 0 || !userRecord[0].twoFactorEnabled) {
      res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "2FA aktif değil." } });
      return;
    }

    const isPasswordValid = await argon2.verify(userRecord[0].passwordHash, parsed.data.password).catch(() => false);
    if (!isPasswordValid) {
      res.status(400).json({ success: false, error: { code: "INVALID_PASSWORD", message: "Şifre hatalı." } });
      return;
    }

    const { securityAuditLogs, recoveryCodes } = await import("../../src/db/schema.js");

    let isCodeValid = false;
    const rawCode = parsed.data.code.trim();
    const cleanDigits = rawCode.replace(/\s+/g, "");

    if (/^\d{6}$/.test(cleanDigits) && userRecord[0].twoFactorSecret) {
      try {
        const secret = decryptString(userRecord[0].twoFactorSecret);
        isCodeValid = authenticator.verify({ token: cleanDigits, secret });
      } catch (e) {
        isCodeValid = false;
      }
    }

    if (!isCodeValid) {
      const cleanRecovery = rawCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      if (cleanRecovery.length >= 6) {
        const unusedCodes = await db
          .select()
          .from(recoveryCodes)
          .where(and(eq(recoveryCodes.userId, userId), eq(recoveryCodes.used, false)));
        for (const rc of unusedCodes) {
          const match = await argon2.verify(rc.codeHash, cleanRecovery).catch(() => false);
          if (match) {
            isCodeValid = true;
            break;
          }
        }
      }
    }

    if (!isCodeValid) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_CODE", message: "Doğrulama kodu veya kurtarma kodu hatalı." }
      });
      return;
    }

    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(users).set({ twoFactorEnabled: false, twoFactorSecret: null }).where(eq(users.id, userId));
      await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
      
      await tx.insert(securityAuditLogs).values({
        userId: userId,
        action: "2fa_disabled",
                metadata: {
          details: "İki faktörlü doğrulama devre dışı bırakıldı.",
          ipAddress: (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim().substring(0, 45)
        }
      }).catch(console.error);
    });

    res.json({
      success: true,
      data: { message: "İki faktörlü doğrulama devre dışı bırakıldı." }
    });
  } catch (error) {
    console.error("2FA disable error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "2FA devre dışı bırakılırken bir hata oluştu." } });
  }
});

authRouter.post("/refresh", async (req, res) => {
  try {
    const candidates = [
      req.body?.refreshToken,
      typeof req.headers["x-refresh-token"] === "string" ? req.headers["x-refresh-token"] : null,
      req.cookies?.refreshToken,
    ].filter((t): t is string => typeof t === "string" && t.trim().length > 10 && t !== "null" && t !== "undefined");

    if (candidates.length === 0) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Oturum süresi dolmuş, lütfen tekrar giriş yapın." }
      });
      return;
    }

    let refreshToken = candidates[0];
    let decoded: any = null;
    for (const candidate of candidates) {
      try {
        decoded = verifyRefreshToken(candidate);
        if (decoded && decoded.userId) {
          refreshToken = candidate;
          break;
        }
      } catch {
        // try next candidate
      }
    }

    if (!decoded || !decoded.userId) {
      res.clearCookie("refreshToken", getClearCookieOptions(req));
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Geçersiz oturum." }
      });
      return;
    }

    // 1. Fast O(1) SHA-256 lookup
    const tokenSha = hashRefreshToken(refreshToken);
    const tokenRecords = await db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.userId, decoded.userId), eq(refreshTokens.tokenHash, tokenSha)))
      .limit(1);

    let matchedRecord = tokenRecords[0] || null;

    // Fallback: Check legacy Argon2 hashes if not found by SHA-256
    if (!matchedRecord) {
      const activeTokens = await db
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.userId, decoded.userId))
        .orderBy(desc(refreshTokens.createdAt))
        .limit(15);

      for (const record of activeTokens) {
        if (record.tokenHash.startsWith("$argon2")) {
          const isValid = await argon2.verify(record.tokenHash, refreshToken).catch(() => false);
          if (isValid) {
            matchedRecord = record;
            break;
          }
        }
      }
    }

    if (!matchedRecord) {
      res.clearCookie("refreshToken", getClearCookieOptions(req));
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Geçersiz oturum." }
      });
      return;
    }

    // Check expiration
    if (new Date() > new Date(matchedRecord.expiresAt)) {
      res.clearCookie("refreshToken", getClearCookieOptions(req));
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Oturum süresi dolmuş, lütfen tekrar giriş yapın." }
      });
      return;
    }

    // Grace Period: If token was rotated within the last 10 minutes (concurrent requests / mobile tab resume)
    const ROTATION_GRACE_PERIOD_MS = 10 * 60 * 1000;
    if (matchedRecord.revokedAt) {
      const revokedAgoMs = Date.now() - new Date(matchedRecord.revokedAt).getTime();
      if (revokedAgoMs <= ROTATION_GRACE_PERIOD_MS) {
        // Parallel in-flight request: issue a brand-new valid token pair so the client continues seamlessly
        const user = await db.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
        if (user.length > 0 && user[0].isActive) {
          const freshAccessToken = generateAccessToken(user[0].id, user[0].role);
          const freshRefreshToken = generateRefreshToken(user[0].id, user[0].role);
          const freshHash = hashRefreshToken(freshRefreshToken);
          const freshExpires = new Date();
          freshExpires.setDate(freshExpires.getDate() + 30);

          const uaRaw = ((req.headers["user-agent"] as string) || "").slice(0, 500) || null;
          const { browser, os } = parseUserAgent(uaRaw);

          await db.insert(refreshTokens).values({
            userId: user[0].id,
            tokenHash: freshHash,
            expiresAt: freshExpires,
            ipAddress: extractFirstIp((req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress),
            deviceInfo: uaRaw,
            browser,
            os,
            lastActiveAt: new Date(),
          });

          res.cookie("refreshToken", freshRefreshToken, getRefreshTokenCookieOptions(req));
          return res.json({
            success: true,
            data: {
              accessToken: freshAccessToken,
              refreshToken: freshRefreshToken,
            }
          });
        }
      }

      // Beyond grace period: return 401 without nuking the user's other sessions
      res.clearCookie("refreshToken", getClearCookieOptions(req));
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Oturum yenileme süresi dolmuş. Lütfen tekrar giriş yapın." }
      });
      return;
    }

    // Active unrevoked token: perform rotation transaction
    const txResult = await db.transaction(async (tx: DbTransaction) => {
      // Mark current token as revoked
      await tx.update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.id, matchedRecord.id));

      const user = await tx.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
      if (user.length === 0) {
        return { error: 'not_found' };
      }

      if (!user[0].isActive) {
        if (user[0].banExpiresAt && new Date(user[0].banExpiresAt) <= new Date()) {
          // Auto unban expired temporary ban
          await tx.update(users).set({
            isActive: true,
            banReason: null,
            bannedAt: null,
            banExpiresAt: null,
            updatedAt: new Date()
          }).where(eq(users.id, user[0].id));
        } else {
          return {
            error: 'inactive',
            suspension: {
              userId: user[0].id,
              username: user[0].username,
              email: user[0].email,
              isPermanent: !user[0].banExpiresAt,
              banReason: user[0].banReason || "Topluluk kurallarının ihlali",
              bannedAt: user[0].bannedAt,
              banExpiresAt: user[0].banExpiresAt
            }
          };
        }
      }

      const newAccessToken = generateAccessToken(user[0].id, user[0].role);
      const newRefreshToken = generateRefreshToken(user[0].id, user[0].role);
      const newTokenHash = hashRefreshToken(newRefreshToken);

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30); // 30 days persistence

      const uaRaw = ((req.headers["user-agent"] as string) || "").slice(0, 500) || null;
      const { browser, os } = parseUserAgent(uaRaw);

      await tx.insert(refreshTokens).values({
        userId: user[0].id,
        tokenHash: newTokenHash,
        expiresAt,
        ipAddress: extractFirstIp((req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress),
        deviceInfo: uaRaw,
        browser,
        os,
        lastActiveAt: new Date(),
      });

      return { newAccessToken, newRefreshToken };
    });

    if (txResult.error === 'inactive') {
      res.clearCookie("refreshToken", getClearCookieOptions(req));
      const suspensionToken = generateSuspensionToken(txResult.suspension.userId, txResult.suspension.username);
      res.status(403).json({
        success: false,
        error: {
          code: "ACCOUNT_SUSPENDED",
          message: "Hesabınız askıya alınmıştır.",
          suspension: {
            ...txResult.suspension,
            suspensionToken
          }
        }
      });
      return;
    }

    if (txResult.error === 'not_found') {
      res.clearCookie("refreshToken", getClearCookieOptions(req));
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Kullanıcı bulunamadı." }
      });
      return;
    }

    const { newAccessToken, newRefreshToken } = txResult;

    res.cookie("refreshToken", newRefreshToken, getRefreshTokenCookieOptions(req));

    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      }
    });

  } catch (error) {
    console.error("Refresh token error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Oturum yenilenirken bir hata oluştu." }
    });
  }
});

authRouter.post("/logout", async (req, res) => {
  try {
    const refreshToken = req.body?.refreshToken || (req.headers["x-refresh-token"] as string) || req.cookies?.refreshToken;
    if (refreshToken) {
      try {
        const decoded = verifyRefreshToken(refreshToken);
        const tokenSha = hashRefreshToken(refreshToken);
        await db.update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(and(eq(refreshTokens.userId, decoded.userId), eq(refreshTokens.tokenHash, tokenSha)));
      } catch (e) {
        // Ignore verify error on logout
      }
    }

    res.clearCookie("refreshToken", getClearCookieOptions(req));
    res.json({ success: true, data: {} });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Çıkış yapılırken bir hata oluştu." }
    });
  }
});

authRouter.get("/me", requireAuth, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const userRecord = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      bannedAt: users.bannedAt,
      banReason: users.banReason,
      banExpiresAt: users.banExpiresAt,
      isVerified: users.isVerified,
      twoFactorEnabled: users.twoFactorEnabled,
      isMinor: users.isMinor,
      ageVerificationStatus: users.ageVerificationStatus,
      ageVerifiedAt: users.ageVerifiedAt,
      ageVerificationMethod: users.ageVerificationMethod,
      createdAt: users.createdAt,
      displayName: profiles.displayName,
      bio: profiles.bio,
      avatarUrl: profiles.avatarUrl,
      coverUrl: profiles.coverUrl,
      location: profiles.location,
      website: profiles.website,
      isPrivate: profiles.isPrivate,
      allowSearchEngineIndexing: profiles.allowSearchEngineIndexing,
      messagePreference: profiles.messagePreference,
      mentionPreference: profiles.mentionPreference,
      defaultPostVisibility: profiles.defaultPostVisibility,
      onboardingCompleted: profiles.onboardingCompleted,
      interests: profiles.interests,
      birthDate: profiles.birthDate,
      isScreenshotProtected: profiles.isScreenshotProtected,
      dailyScreenTimeLimitMinutes: profiles.dailyScreenTimeLimitMinutes,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.id, userId))
    .limit(1);

    if (userRecord.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." }
      });
      return;
    }

    const u = userRecord[0];

    // Check if account is suspended
    if (!u.isActive) {
      if (u.banExpiresAt && new Date(u.banExpiresAt) <= new Date()) {
        // Auto-unban expired temporary ban
        await db.update(users).set({
          isActive: true,
          banReason: null,
          bannedAt: null,
          banExpiresAt: null,
          updatedAt: new Date()
        }).where(eq(users.id, u.id));
        u.isActive = true;
        u.banReason = null;
        u.bannedAt = null;
        u.banExpiresAt = null;
      } else {
        const suspensionToken = generateSuspensionToken(u.id, u.username);
        res.status(403).json({
          success: false,
          error: {
            code: "ACCOUNT_SUSPENDED",
            message: "Hesabınız askıya alınmıştır.",
            suspension: {
              userId: u.id,
              username: u.username,
              email: u.email,
              isPermanent: !u.banExpiresAt,
              banReason: u.banReason || "Topluluk kurallarının ihlali",
              bannedAt: u.bannedAt,
              banExpiresAt: u.banExpiresAt,
              suspensionToken
            }
          }
        });
        return;
      }
    }

    res.json({
      success: true,
      data: {
        ...u,
        isVerified: Boolean(u.isVerified),
        twoFactorEnabled: Boolean(u.twoFactorEnabled),
      }
    });
  } catch (error) {
    console.error("Me error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Bilgiler alınırken hata oluştu." }
    });
  }
});

// GET /api/v1/auth/suspension-status - Check status of suspended account and latest appeal
authRouter.get("/suspension-status", async (req: Request, res: Response): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    let token = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    if (!token && typeof req.query.token === "string") {
      token = req.query.token;
    }

    if (!token && req.cookies?.refreshToken) {
      try {
        const refDecoded = verifyRefreshToken(req.cookies.refreshToken);
        if (refDecoded && refDecoded.userId) {
          token = generateSuspensionToken(refDecoded.userId, "");
        }
      } catch {}
    }

    if (!token) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Yetkilendirme anahtarı bulunamadı." }
      });
      return;
    }

    let decoded: any;
    try {
      decoded = verifySuspensionToken(token);
    } catch {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Geçersiz veya süresi dolmuş anahtar." }
      });
      return;
    }

    const userRec = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      isActive: users.isActive,
      banReason: users.banReason,
      bannedAt: users.bannedAt,
      banExpiresAt: users.banExpiresAt
    }).from(users).where(eq(users.id, decoded.userId)).limit(1);

    if (userRec.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." }
      });
      return;
    }

    const u = userRec[0];

    // Check if temporary ban has expired
    if (!u.isActive && u.banExpiresAt && new Date(u.banExpiresAt) <= new Date()) {
      await db.update(users).set({
        isActive: true,
        banReason: null,
        bannedAt: null,
        banExpiresAt: null,
        updatedAt: new Date()
      }).where(eq(users.id, u.id));
      u.isActive = true;
      u.banReason = null;
      u.bannedAt = null;
      u.banExpiresAt = null;
    }

    // Fetch latest appeal for this user
    const latestAppeal = await db.select().from(appeals)
      .where(eq(appeals.userId, u.id))
      .orderBy(desc(appeals.createdAt))
      .limit(1);

    res.json({
      success: true,
      data: {
        userId: u.id,
        username: u.username,
        email: u.email,
        isActive: u.isActive,
        isPermanent: !u.banExpiresAt,
        banReason: u.banReason || "Topluluk kurallarının ihlali",
        bannedAt: u.bannedAt,
        banExpiresAt: u.banExpiresAt,
        appeal: latestAppeal.length > 0 ? latestAppeal[0] : null
      }
    });
  } catch (err) {
    console.error("Suspension status error:", err);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hesap durumu kontrol edilirken hata oluştu." }
    });
  }
});

authRouter.post("/verify-email", authRateLimiter, async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Token gereklidir." } });
    }

    const decoded = verifyEmailToken(token);
    if (decoded.purpose !== "verify_email") {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz token türü." } });
    }

    const userRecord = await db.select().from(users).where(eq(users.id, decoded.userId)).limit(1);
    if (userRecord.length === 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." } });
    }

    if (userRecord[0].isVerified) {
      return res.json({ success: true, data: { message: "Hesap zaten doğrulanmış." } });
    }

    await db.update(users).set({ isVerified: true, updatedAt: new Date() }).where(eq(users.id, decoded.userId));

    res.json({ success: true, data: { message: "Hesabınız başarıyla doğrulandı." } });
  } catch (error) {
    console.error("Verify email error:", error);
    res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz veya süresi dolmuş token." } });
  }
});

authRouter.post("/forgot-password", authRateLimiter, async (req, res) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
    }

    const { email } = parsed.data;
    const userRecord = await db.select({ id: users.id, username: users.username, displayName: profiles.displayName, passwordHash: users.passwordHash })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.email, email))
      .limit(1);

    if (userRecord.length > 0) {
      const user = userRecord[0];
      // Generate a single-use token by appending passwordHash to the secret
                  const secret = getEmailTokenSecret() + user.passwordHash;
      const resetToken = jwt.sign({ userId: user.id, purpose: "reset_password" }, secret, { expiresIn: "15m" });
      const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
      await sendPasswordResetEmail(email, user.displayName || user.username, `${frontendUrl}/reset-password?token=${resetToken}&id=${user.id}`);
    }

    // Always return success to prevent email enumeration
    res.json({ success: true, data: { message: "Eğer e-posta adresi sistemimizde kayıtlıysa, şifre sıfırlama bağlantısı gönderildi." } });
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." } });
  }
});

authRouter.post("/reset-password", authRateLimiter, async (req, res) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
    }

    const { token, newPassword, userId } = parsed.data;
  
    const userRecord = await db.select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (userRecord.length === 0) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz kullanıcı." } });
    }

    const secret = getEmailTokenSecret() + userRecord[0].passwordHash;
  
    let decoded;
    try {
      decoded = jwt.verify(token, secret) as any;
      if (!decoded || decoded.purpose !== "reset_password" || decoded.userId !== userId) {
        throw new Error("Invalid token claims");
      }
    } catch (e) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz veya kullanılmış token." } });
    }

    const passwordHash = await argon2.hash(newPassword);
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));

    // Optional: Revoke all existing refresh tokens
    await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, decoded.userId));

    res.json({ success: true, data: { message: "Şifreniz başarıyla güncellendi." } });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz veya süresi dolmuş token." } });
  }
});

// --- SESSION MANAGEMENT ---

authRouter.get("/sessions", requireAuth, async (req, res) => {
  try {
    const activeTokens = await db.select().from(refreshTokens).where(
      and(
        eq(refreshTokens.userId, requireAuthContext(req)),
        sql`${refreshTokens.revokedAt} IS NULL`,
        sql`${refreshTokens.expiresAt} > NOW()`
      )
    ).orderBy(desc(refreshTokens.lastActiveAt));

    // Get current session token hash if possible (supports both SHA-256 and legacy Argon2)
    let currentHash = "";
    const currentToken = req.cookies?.refreshToken || (req.headers["x-refresh-token"] as string);
    if (currentToken) {
      const shaCandidate = hashRefreshToken(currentToken);
      for (const t of activeTokens) {
        try {
          const isMatch =
            t.tokenHash === shaCandidate ||
            (t.tokenHash.startsWith("$argon2") && (await argon2.verify(t.tokenHash, currentToken)));
          if (isMatch) {
            currentHash = t.tokenHash;
            await db.update(refreshTokens)
              .set({ lastActiveAt: new Date() })
              .where(eq(refreshTokens.id, t.id));
            t.lastActiveAt = new Date();
            break;
          }
        } catch (e) {}
      }
    }

    const sessions = activeTokens.map((t: any) => {
      const parsedUa = parseUserAgent(t.deviceInfo);
      const cleanBrowser =
        t.browser && t.browser !== "Bilinmeyen Tarayıcı"
          ? t.browser
          : parsedUa.browser;
      const cleanOs =
        t.os && t.os !== "Bilinmeyen OS"
          ? t.os
          : parsedUa.os;

      return {
        id: t.id,
        deviceInfo: t.deviceInfo,
        browser: cleanBrowser,
        os: cleanOs,
        ipAddress: maskIpAddress(t.ipAddress),
        createdAt: t.createdAt,
        lastActiveAt: t.lastActiveAt,
        isCurrent: Boolean(currentHash && t.tokenHash === currentHash),
      };
    });

    res.json({ success: true, data: sessions });
  } catch (error) {
    console.error("Get sessions error:", error);
    res.status(500).json({ success: false, error: { message: "Oturumlar alınamadı." } });
  }
});

authRouter.delete("/sessions/others", requireAuth, async (req, res) => {
  try {
    const currentToken = req.cookies?.refreshToken || (req.headers["x-refresh-token"] as string);
    let currentId: number | null = null;

    if (currentToken) {
      const shaCandidate = hashRefreshToken(currentToken);
      const activeTokens = await db.select().from(refreshTokens).where(
        and(
          eq(refreshTokens.userId, requireAuthContext(req)),
          sql`${refreshTokens.revokedAt} IS NULL`,
          sql`${refreshTokens.expiresAt} > NOW()`
        )
      );

      for (const t of activeTokens) {
        try {
          const isMatch =
            t.tokenHash === shaCandidate ||
            (t.tokenHash.startsWith("$argon2") && (await argon2.verify(t.tokenHash, currentToken)));
          if (isMatch) {
            currentId = t.id;
            break;
          }
        } catch (e) {}
      }
    }

    if (currentId) {
      await db.update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(refreshTokens.userId, requireAuthContext(req)),
            sql`${refreshTokens.id} != ${currentId}`
          )
        );
    } else {
      // if current session not identified, revoke all
      await db.update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.userId, requireAuthContext(req)));
    }

    res.json({ success: true, message: "Diğer oturumlar başarıyla kapatıldı." });
  } catch (error) {
    console.error("Revoke other sessions error:", error);
    res.status(500).json({ success: false, error: { message: "Oturumlar kapatılamadı." } });
  }
});

authRouter.delete("/sessions/:id", requireAuth, async (req, res) => {
  try {
    const sessionId = parseInt(req.params.id as string);
    if (isNaN(sessionId)) return res.status(400).json({ success: false, error: { message: "Geçersiz ID" } });

    // IDOR protection: only update if it belongs to requireAuthContext(req)
    const result = await db.update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.id, sessionId),
          eq(refreshTokens.userId, requireAuthContext(req))
        )
      );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: { message: "Oturum bulunamadı veya yetkiniz yok." } });
    }

    res.json({ success: true, message: "Oturum kapatıldı." });
  } catch (error) {
    console.error("Revoke session error:", error);
    res.status(500).json({ success: false, error: { message: "Oturum kapatılamadı." } });
  }
});
