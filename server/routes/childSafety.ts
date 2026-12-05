import { Router, Request, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { db } from "../../src/db/index.js";
import { users, profiles, parentalControls, ageVerificationLogs, appeals } from "../../src/db/schema.js";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth, optionalAuth, requireAuthContext, optionalAuthContext } from "../middleware/auth.js";
import { 
  classifyAge, 
  generateAgeVerificationToken, 
  isDigitalWellbeingNightHours, 
  hashIpForAudit 
} from "../utils/childSafety.js";
import { generateSuspensionToken, verifySuspensionToken, verifyAccessToken } from "../utils/jwt.js";
import rateLimit from "express-rate-limit";

export const childSafetyRouter = Router();

const safetyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, error: { code: "TOO_MANY_REQUESTS", message: "Çok fazla istek yapıldı. Lütfen biraz bekleyin." } }
});

// GET /api/v1/child-safety/status
childSafetyRouter.get("/status", requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = requireAuthContext(req);

    const userRec = await db.select({
      id: users.id,
      username: users.username,
      isMinor: users.isMinor,
      ageVerificationStatus: users.ageVerificationStatus,
      ageVerificationToken: users.ageVerificationToken,
      ageVerifiedAt: users.ageVerifiedAt,
      ageVerificationMethod: users.ageVerificationMethod,
      birthDate: profiles.birthDate,
      isPrivate: profiles.isPrivate,
      isScreenshotProtected: profiles.isScreenshotProtected,
      dailyScreenTimeLimitMinutes: profiles.dailyScreenTimeLimitMinutes,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.id, userId))
    .limit(1);

    if (userRec.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." } });
      return;
    }

    const u = userRec[0];
    const isNight = isDigitalWellbeingNightHours();

    // Check parental control pairing
    const [pc] = await db.select().from(parentalControls).where(eq(parentalControls.childUserId, userId)).limit(1);

    // Check latest appeal status
    const [latestAppeal] = await db
      .select({
        id: appeals.id,
        appealType: appeals.appealType,
        reason: appeals.reason,
        status: appeals.status,
        adminResponse: appeals.adminResponse,
        createdAt: appeals.createdAt,
        updatedAt: appeals.updatedAt,
      })
      .from(appeals)
      .where(eq(appeals.userId, userId))
      .orderBy(desc(appeals.createdAt))
      .limit(1);

    res.json({
      success: true,
      data: {
        isMinor: u.isMinor,
        ageVerificationStatus: u.ageVerificationStatus,
        ageVerifiedAt: u.ageVerifiedAt,
        ageVerificationMethod: u.ageVerificationMethod,
        hasVerificationToken: Boolean(u.ageVerificationToken),
        birthDate: u.birthDate,
        isPrivate: u.isPrivate,
        isScreenshotProtected: u.isScreenshotProtected,
        dailyScreenTimeLimitMinutes: u.dailyScreenTimeLimitMinutes,
        latestAppeal: latestAppeal || null,
        digitalWellbeing: {
          isNightTime: isNight,
          recommendedSleepWindow: "22:00 - 06:00",
          nightWarning: isNight 
            ? "Gece saatlerinde ekran kullanımını sınırlandırmanız ve dinlenmeniz sağlığınız için önemlidir." 
            : null
        },
        parentalControl: pc ? {
          status: pc.status,
          parentEmailMasked: pc.parentEmail.replace(/(.{2})(.*)(@.*)/, "$1***$3"),
          dailyScreenTimeMinutes: pc.dailyScreenTimeMinutes,
          messagingRestricted: pc.messagingRestricted,
          nightModeEnforced: pc.nightModeEnforced,
          pairedAt: pc.pairedAt,
        } : null,
        regulationInfo: {
          title: "Sosyal Ağ Sağlayıcı Tarafından Çocuklara Özgü Ayrıştırılmış Hizmet Sunulması ve Yaş Doğrulama Yönetmeliği",
          publicationDate: "10 Ekim 2026",
          mandate: "15 yaş altı hesap açılamaz; 15-18 yaş arası çocuk kullanıcılar için yüksek korumalı ayrıştırılmış hizmet zorunludur."
        }
      }
    });
  } catch (error) {
    console.error("Child safety status error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Durum bilgisi alınamadı." } });
  }
});

const verifyAgeSchema = z.object({
  birthDate: z.string().min(1, "Doğum tarihi seçilmelidir."),
  verificationMethod: z.enum(['DECLARATION', 'NV_KPS', 'E_DEVLET']).default('DECLARATION'),
  documentNo: z.string().optional() // Simulated TC Kimlik / Belge No - never saved in plain text
});

// POST /api/v1/child-safety/verify-age
childSafetyRouter.post("/verify-age", requireAuth, safetyRateLimiter, async (req: Request, res: Response) => {
  try {
    const userId = requireAuthContext(req);
    const parsed = verifyAgeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
      return;
    }

    const { birthDate, verificationMethod } = parsed.data;

    // RULE 1: OFFICIAL GOVERNMENT VERIFICATION DEPENDENCY (AŞAMA K & 10 EKİM 2026 YÖNETMELİĞİ GEÇİCİ MD. 1)
    if (verificationMethod === 'E_DEVLET' || verificationMethod === 'NV_KPS') {
      return res.status(503).json({
        success: false,
        error: {
          code: "BLOCKED_EXTERNAL_DEPENDENCY",
          message: "Resmî e-Devlet Kapısı / NV-KPS Yaş Doğrulama entegrasyonu kamu teknik altyapısı ve kurumsal gateway yetkilendirmesi beklenmektedir. Servis sağlayıcısı henüz kamuya açık canlı doğrulama protokolü sunmadığından işlem harici bağımlılık nedeniyle gerçekleştirilememektedir.",
          dependency: "e-Devlet Kapısı Yaş Doğrulama Gateway (BTK & T.C. Cumhurbaşkanlığı Dijital Dönüşüm Ofisi)",
          status: "BLOCKED_EXTERNAL_DEPENDENCY"
        }
      });
    }

    // RULE 2: DECLARATION HANDLING
    const classification = classifyAge(birthDate);

    const rawIp = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").toString().split(",")[0].trim();
    const ipHash = hashIpForAudit(rawIp);

    // CASE 1: UNDER 15 - RELAXED & PROTECTED MODE (ALLOW ACCESS WITH SAFEGUARDS)
    if (classification.category === 'UNDER_15') {
      await db.update(users).set({
        isActive: true,
        isMinor: true,
        ageVerificationStatus: 'UNVERIFIED',
        updatedAt: new Date()
      }).where(eq(users.id, userId));

      await db.update(profiles).set({
        birthDate: new Date(birthDate),
        isPrivate: true,
        messagePreference: 'FOLLOWERS',
        defaultPostVisibility: 'FOLLOWERS',
        isScreenshotProtected: true,
        dailyScreenTimeLimitMinutes: 120,
        updatedAt: new Date()
      }).where(eq(profiles.userId, userId));

      await db.insert(ageVerificationLogs).values({
        userId,
        action: 'VERIFIED_SAFE_MINOR',
        calculatedAge: classification.age,
        verificationMethod,
        ipHash,
        notes: "Kullanıcı güvenli korumalı genç moduna alındı, hesap askıya alınmadı."
      });

      res.json({
        success: true,
        data: {
          category: 'UNDER_15',
          isMinor: true,
          age: classification.age,
          message: "Hesabınız korumalı güvenli genç moduna alındı. İyi eğlenceler!",
          protectionsEnabled: true
        }
      });
      return;
    }

    // CASE 2: MINOR 15-18 YEARS (SELF-DECLARATION ENFORCES PROTECTION, BUT REMAINS UNVERIFIED REGARDING OFFICIAL STATUS)
    if (classification.category === 'MINOR_15_18') {
      await db.update(users).set({
        isMinor: true,
        ageVerificationStatus: 'UNVERIFIED', // Beyan resmi doğrulama sayılmaz!
        ageVerificationToken: null,
        ageVerifiedAt: null,
        ageVerificationMethod: 'DECLARATION',
        updatedAt: new Date()
      }).where(eq(users.id, userId));

      await db.update(profiles).set({
        birthDate: new Date(birthDate),
        isPrivate: true, // Default private for minors
        allowSearchEngineIndexing: false, // Default unindexed
        messagePreference: 'FOLLOWERS', // Stranger adult contact blocked
        defaultPostVisibility: 'FOLLOWERS',
        isScreenshotProtected: true,
        dailyScreenTimeLimitMinutes: 120,
        updatedAt: new Date()
      }).where(eq(profiles.userId, userId));

      await db.insert(ageVerificationLogs).values({
        userId,
        action: 'DECLARED_MINOR_AGE',
        calculatedAge: classification.age,
        verificationMethod: 'DECLARATION',
        tokenHash: null,
        ipHash,
        notes: `Kullanıcı 15-18 yaş çocuk beyanında bulundu (${classification.age} yaş). Ayrıştırılmış çocuk koruma tedbirleri uygulandı, hesap statüsü UNVERIFIED olarak kaydedildi.`
      });

      res.json({
        success: true,
        data: {
          isMinor: true,
          ageVerificationStatus: 'UNVERIFIED',
          declaredAge: classification.age,
          message: "Yaş beyanınız kaydedildi. 10 Ekim 2026 Yönetmeliği gereği hesabınız çocuklara özgü ayrıştırılmış koruma moduna geçirilmiştir.",
          legalExplanation: classification.legalExplanation,
          protectionsEnabled: [
            "Varsayılan gizli hesap",
            "Arama motoru indeksleme engeli",
            "Yetişkinlerden gelen tek taraflı doğrudan mesaj kısıtlaması",
            "Takipçi listesi gizliliği",
            "Ekran görüntüsü ve içerik koruması",
            "Gece dijital esenlik uyarısı"
          ]
        }
      });
      return;
    }

    // CASE 3: ADULT 18+ YEARS (SELF-DECLARATION DOES NOT GRANT OFFICIAL VERIFIED BADGE)
    await db.update(users).set({
      isMinor: false,
      ageVerificationStatus: 'UNVERIFIED', // Beyan resmi doğrulama sayılmaz!
      ageVerificationToken: null,
      ageVerifiedAt: null,
      ageVerificationMethod: 'DECLARATION',
      updatedAt: new Date()
    }).where(eq(users.id, userId));

    await db.update(profiles).set({
      birthDate: new Date(birthDate),
      updatedAt: new Date()
    }).where(eq(profiles.userId, userId));

    await db.insert(ageVerificationLogs).values({
      userId,
      action: 'DECLARED_ADULT_AGE',
      calculatedAge: classification.age,
      verificationMethod: 'DECLARATION',
      tokenHash: null,
      ipHash,
      notes: `Kullanıcı 18+ yetişkin beyanında bulundu (${classification.age} yaş). Resmî doğrulama yapılmadığı için hesap UNVERIFIED olarak kaydedildi.`
    });

    res.json({
      success: true,
      data: {
        isMinor: false,
        ageVerificationStatus: 'UNVERIFIED',
        declaredAge: classification.age,
        message: "Yaş beyanınız kaydedildi. Resmî e-Devlet doğrulaması kamu teknik altyapısı hazır olduğunda sunulacaktır."
      }
    });
  } catch (error) {
    console.error("Age verification error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Yaş doğrulaması sırasında bir hata oluştu." } });
  }
});

// POST /api/v1/child-safety/parental-control/request
const parentalRequestSchema = z.object({
  parentEmail: z.string().email("Geçerli bir veli e-posta adresi giriniz.").toLowerCase(),
  dailyScreenTimeMinutes: z.number().int().min(30).max(480).default(120)
});

childSafetyRouter.post("/parental-control/request", requireAuth, safetyRateLimiter, async (req: Request, res: Response) => {
  try {
    const userId = requireAuthContext(req);
    const parsed = parentalRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
      return;
    }

    const { parentEmail, dailyScreenTimeMinutes } = parsed.data;

    // High entropy cryptographically secure pairing code (GS-XXXX-XXXX, e.g. GS-B4E9-21F7)
    const part1 = crypto.randomBytes(2).toString("hex").toUpperCase();
    const part2 = crypto.randomBytes(2).toString("hex").toUpperCase();
    const pairingCode = `GS-${part1}-${part2}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const existing = await db.select().from(parentalControls).where(eq(parentalControls.childUserId, userId)).limit(1);

    if (existing.length > 0) {
      await db.update(parentalControls).set({
        parentEmail,
        pairingCode,
        status: 'PENDING',
        attempts: 0,
        expiresAt,
        dailyScreenTimeMinutes,
        updatedAt: new Date()
      }).where(eq(parentalControls.id, existing[0].id));
    } else {
      await db.insert(parentalControls).values({
        childUserId: userId,
        parentEmail,
        pairingCode,
        status: 'PENDING',
        attempts: 0,
        expiresAt,
        dailyScreenTimeMinutes,
        messagingRestricted: true,
        nightModeEnforced: true,
      });
    }

    res.json({
      success: true,
      data: {
        pairingCode,
        parentEmail,
        status: 'PENDING',
        expiresAt,
        message: `Veli eşleştirme talebi oluşturuldu. Yüksek güvenlikli eşleşme kodunu (${pairingCode}) velinizle paylaşarak 24 saat içinde onaylamasını isteyiniz.`
      }
    });
  } catch (error) {
    console.error("Parental request error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Veli eşleştirme talebi oluşturulamadı." } });
  }
});

// POST /api/v1/child-safety/parental-control/verify
const parentalVerifySchema = z.object({
  pairingCode: z.string().min(4, "Eşleştirme kodu zorunludur."),
  parentConfirmationEmail: z.string().email("Doğrulayan veli e-posta adresi gereklidir.").toLowerCase(),
  dailyScreenTimeMinutes: z.number().int().min(30).max(480).optional(),
});

childSafetyRouter.post("/parental-control/verify", requireAuth, safetyRateLimiter, async (req: Request, res: Response) => {
  try {
    const userId = requireAuthContext(req);
    const parsed = parentalVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
      return;
    }

    const { pairingCode, parentConfirmationEmail, dailyScreenTimeMinutes } = parsed.data;

    const [record] = await db.select().from(parentalControls)
      .where(eq(parentalControls.childUserId, userId))
      .limit(1);

    if (!record) {
      res.status(404).json({
        success: false,
        error: { code: "RECORD_NOT_FOUND", message: "Aktif bir eşleştirme talebi bulunamadı." }
      });
      return;
    }

    // 1. Check maximum attempt lock
    if (record.attempts >= 5) {
      return res.status(429).json({
        success: false,
        error: { code: "TOO_MANY_FAILED_ATTEMPTS", message: "Çok fazla hatalı eşleştirme denemesi yapıldı. Lütfen yeni bir eşleştirme kodu talep edin." }
      });
    }

    // 2. Check expiration
    if (record.expiresAt && new Date() > new Date(record.expiresAt)) {
      return res.status(400).json({
        success: false,
        error: { code: "CODE_EXPIRED", message: "Eşleştirme kodunun süresi (24 saat) dolmuştur. Lütfen yeni kod oluşturun." }
      });
    }

    // 3. Verify matching parent email and pairing code
    const isCodeMatch = record.pairingCode.toUpperCase().replace(/\s/g, '') === pairingCode.trim().toUpperCase().replace(/\s/g, '');
    const isEmailMatch = record.parentEmail.toLowerCase().trim() === parentConfirmationEmail.toLowerCase().trim();

    if (!isCodeMatch || !isEmailMatch) {
      await db.update(parentalControls).set({
        attempts: sql`${parentalControls.attempts} + 1`,
        updatedAt: new Date()
      }).where(eq(parentalControls.id, record.id));

      const remainingAttempts = Math.max(0, 4 - record.attempts);
      return res.status(400).json({
        success: false,
        error: { 
          code: "INVALID_PAIRING_CREDENTIALS", 
          message: `Eşleştirme kodu veya veli e-posta adresi uyuşmuyor. Kalan deneme hakkı: ${remainingAttempts}` 
        }
      });
    }

    const finalScreenTime = dailyScreenTimeMinutes || record.dailyScreenTimeMinutes;

    await db.update(parentalControls).set({
      status: 'ACTIVE',
      pairedAt: new Date(),
      attempts: 0,
      dailyScreenTimeMinutes: finalScreenTime,
      updatedAt: new Date()
    }).where(eq(parentalControls.id, record.id));

    await db.update(profiles).set({
      dailyScreenTimeLimitMinutes: finalScreenTime,
      updatedAt: new Date()
    }).where(eq(profiles.userId, userId));

    res.json({
      success: true,
      data: {
        status: 'ACTIVE',
        dailyScreenTimeMinutes: finalScreenTime,
        message: "Ebeveyn kontrolü başarıyla etkinleştirildi."
      }
    });
  } catch (error) {
    console.error("Parental verify error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Onay işlemi tamamlanamadı." } });
  }
});

// POST /api/v1/child-safety/appeal
const childAppealSchema = z.object({
  reason: z.string().min(15, "İtiraz gerekçeniz en az 15 karakter olmalıdır.").max(2000),
  declaredBirthDate: z.string().optional(),
  contactEmail: z.string().email().optional(),
  suspensionToken: z.string().optional()
});

childSafetyRouter.post("/appeal", optionalAuth, safetyRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = childAppealSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0].message } });
      return;
    }

    let targetUserId: number | null = optionalAuthContext(req);

    if (!targetUserId) {
      const authHeader = req.headers.authorization;
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
      if (bearerToken) {
        const accessDecoded = verifyAccessToken(bearerToken);
        if (accessDecoded?.userId) {
          targetUserId = accessDecoded.userId;
        } else {
          const suspDecoded = verifySuspensionToken(bearerToken);
          if (suspDecoded?.userId) {
            targetUserId = suspDecoded.userId;
          }
        }
      }
    }

    if (!targetUserId && parsed.data.suspensionToken) {
      const decoded = verifySuspensionToken(parsed.data.suspensionToken);
      if (decoded?.userId) {
        targetUserId = decoded.userId;
      }
    }

    if (!targetUserId) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "İtiraz için geçerli bir kullanıcı oturumu veya askıya alma belirteci gereklidir. Lütfen hesabınıza yeniden giriş yapın." }
      });
      return;
    }

    const banReasonStr = "10 Ekim 2026 Sosyal Ağ Çocuk Güvenliği ve Yaş Doğrulama İtirazı";
    const fullReason = parsed.data.declaredBirthDate 
      ? `[Beyan Edilen Doğum Tarihi: ${parsed.data.declaredBirthDate}] ${parsed.data.reason}`
      : parsed.data.reason;

    const existingAppeal = await db.select().from(appeals)
      .where(and(eq(appeals.userId, targetUserId), eq(appeals.status, 'PENDING')))
      .limit(1);

    if (existingAppeal.length > 0) {
      const [updatedAppeal] = await db.update(appeals)
        .set({
          appealType: 'AGE_VERIFICATION_DISPUTE',
          banReason: banReasonStr,
          reason: fullReason,
          updatedAt: new Date()
        })
        .where(eq(appeals.id, existingAppeal[0].id))
        .returning();

      res.json({
        success: true,
        data: {
          appealId: updatedAppeal.id,
          status: 'PENDING',
          message: "Mevcut itirazınız yeni bilgilerinizle güncellendi ve insan moderatör incelemesine iletildi."
        }
      });
      return;
    }

    const [createdAppeal] = await db.insert(appeals).values({
      userId: targetUserId,
      appealType: 'AGE_VERIFICATION_DISPUTE',
      banReason: banReasonStr,
      reason: fullReason,
      status: 'PENDING'
    }).returning();

    res.json({
      success: true,
      data: {
        appealId: createdAppeal.id,
        status: 'PENDING',
        message: "İtirazınız insan moderatör incelemesine başarıyla iletildi. Mevzuat gereğince itirazlar yetkili inceleme uzmanları tarafından değerlendirilecektir."
      }
    });
  } catch (error) {
    console.error("Child safety appeal error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "İtiraz kaydedilemedi." } });
  }
});
