import { Router, Request, Response } from "express";
import { z } from "zod";
import { and, asc, desc, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  featureAnnouncements,
  featureAnnouncementSteps,
  userSeenAnnouncements,
  type FeatureAnnouncementStepRow,
  type FeatureSpotlightAnimationType,
} from "../../src/db/schema.js";
import { optionalAuth } from "../middleware/auth.js";

export const featureAnnouncementsRouter = Router();

const SAFE_SELECTOR_REGEX = /^[a-zA-Z0-9_.\-#\[\]="'\s:-]{1,120}$/;

export function isValidSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
    return false;
  }
  return trimmed.startsWith("/") || lower.startsWith("https://") || lower.startsWith("http://");
}

export const featureAnnouncementStepInputSchema = z.object({
  stepOrder: z.number().int().min(1).max(20).optional(),
  stepTitle: z.string().trim().min(1, "Adım başlığı zorunludur.").max(160),
  description: z.string().trim().min(2, "Adım açıklaması zorunludur.").max(600),
  targetSelector: z
    .string()
    .trim()
    .min(1, "Hedef seçici zorunludur.")
    .max(120)
    .regex(SAFE_SELECTOR_REGEX, "Geçersiz hedef seçici karakteri."),
  animationType: z.enum(["pulse", "bounce", "glow", "slide-up"]).default("glow"),
  mediaUrl: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional()
    .refine((val) => !val || isValidSafeMediaUrl(val), "Geçersiz medya adresi."),
});

export const featureAnnouncementCreateSchema = z.object({
  title: z.string().trim().min(2, "Duyuru başlığı en az 2 karakter olmalıdır.").max(180),
  versionTag: z.string().trim().min(1, "Sürüm etiketi zorunludur.").max(60),
  isActive: z.boolean().optional().default(false),
  steps: z.array(featureAnnouncementStepInputSchema).min(1, "En az 1 rehber adımı eklenmelidir.").max(12),
});

export const featureAnnouncementUpdateSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  versionTag: z.string().trim().min(1).max(60).optional(),
  isActive: z.boolean().optional(),
  steps: z.array(featureAnnouncementStepInputSchema).min(1).max(12).optional(),
});

// GET /api/v1/feature-announcements/active - Fetch active & unseen feature spotlight tours
featureAnnouncementsRouter.get("/active", optionalAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const currentUserId = req.user?.userId;

    let seenIds: number[] = [];
    if (currentUserId) {
      const seenRows = await db
        .select({ announcementId: userSeenAnnouncements.announcementId })
        .from(userSeenAnnouncements)
        .where(eq(userSeenAnnouncements.userId, currentUserId));
      seenIds = seenRows.map((row: { announcementId: number }) => row.announcementId);
    }

    const conditions = [eq(featureAnnouncements.isActive, true)];
    if (seenIds.length > 0) {
      conditions.push(notInArray(featureAnnouncements.id, seenIds));
    }

    const activeRows = await db
      .select()
      .from(featureAnnouncements)
      .where(and(...conditions))
      .orderBy(desc(featureAnnouncements.createdAt))
      .limit(5);

    if (activeRows.length === 0) {
      res.json({ success: true, data: { announcement: null, announcements: [] } });
      return;
    }

    const announcementIds = activeRows.map((a: { id: number }) => a.id);
    const stepRows: FeatureAnnouncementStepRow[] = await db
      .select()
      .from(featureAnnouncementSteps)
      .where(inArray(featureAnnouncementSteps.announcementId, announcementIds))
      .orderBy(asc(featureAnnouncementSteps.stepOrder), asc(featureAnnouncementSteps.id));

    const stepsByAnnouncement = new Map<number, FeatureAnnouncementStepRow[]>();
    for (const step of stepRows) {
      const list = stepsByAnnouncement.get(step.announcementId) || [];
      list.push({
        ...step,
        animationType: (step.animationType || "glow") as FeatureSpotlightAnimationType,
      });
      stepsByAnnouncement.set(step.announcementId, list);
    }

    const enriched = activeRows
      .map((ann: typeof activeRows[number]) => ({
        ...ann,
        steps: stepsByAnnouncement.get(ann.id) || [],
      }))
      .filter((ann: { steps: FeatureAnnouncementStepRow[] }) => ann.steps.length > 0);

    res.json({
      success: true,
      data: {
        announcement: enriched[0] || null,
        announcements: enriched,
      },
    });
  } catch (error) {
    console.error("Fetch active feature announcements error:", error);
    res.status(500).json({
      success: false,
      error: { message: "Özellik duyuruları yüklenemedi." },
    });
  }
});

// POST /api/v1/feature-announcements/:id/seen - Record seen/dismissed announcement cleanly
featureAnnouncementsRouter.post("/:id/seen", optionalAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const announcementId = parseInt(rawId, 10);
    if (isNaN(announcementId) || announcementId <= 0) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru kimliği." } });
      return;
    }

    const exists = await db
      .select({ id: featureAnnouncements.id })
      .from(featureAnnouncements)
      .where(eq(featureAnnouncements.id, announcementId))
      .limit(1);

    if (exists.length === 0) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    const currentUserId = req.user?.userId;
    if (currentUserId) {
      await db
        .insert(userSeenAnnouncements)
        .values({
          userId: currentUserId,
          announcementId,
          seenAt: new Date(),
        })
        .onConflictDoNothing({
          target: [userSeenAnnouncements.userId, userSeenAnnouncements.announcementId],
        });
    }

    res.json({
      success: true,
      data: { announcementId, recordedInDb: Boolean(currentUserId) },
    });
  } catch (error) {
    console.error("Mark feature announcement seen error:", error);
    res.status(500).json({
      success: false,
      error: { message: "Duyuru görüldü durumu kaydedilemedi." },
    });
  }
});
