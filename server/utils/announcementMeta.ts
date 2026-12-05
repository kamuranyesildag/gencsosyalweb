import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../src/db/index.js";
import { systemSettings } from "../../src/db/schema.js";
import type { AnnouncementTourMeta } from "../../src/lib/announcementTemplates.js";

const ANNOUNCEMENT_META_KEY = "announcement_rich_meta_v1";

const safeLinkSchema = z
  .string()
  .trim()
  .max(400)
  .refine(
    (val) => {
      if (!val) return true;
      const lower = val.toLowerCase();
      if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
        return false;
      }
      return val.startsWith("/") || lower.startsWith("https://") || lower.startsWith("http://");
    },
    { message: "Geçersiz veya güvensiz bağlantı adresi." }
  );

const animationKeySchema = z.enum([
  "story_studio",
  "story_post_share",
  "close_friends",
  "teknofest",
  "youth_league",
  "support_center",
  "teams_collab",
  "live_chat",
  "spotlight",
]);

const accentColorSchema = z.enum(["sky", "emerald", "violet", "amber", "rose"]);

export const announcementStepSchema = z.object({
  id: z.string().trim().min(1).max(64),
  badgeText: z.string().trim().max(80).optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(700),
  locationPath: z.string().trim().min(1).max(180),
  locationRoute: safeLinkSchema.optional(),
  howToSteps: z.array(z.string().trim().min(1).max(200)).max(6),
  animationKey: animationKeySchema,
  accentColor: accentColorSchema.optional(),
});

export const announcementTourMetaSchema = z.object({
  templateId: z.string().trim().max(80).optional(),
  badgeLabel: z.string().trim().max(60).optional(),
  accentColor: accentColorSchema.optional(),
  locationPath: z.string().trim().max(180).optional(),
  locationRoute: safeLinkSchema.optional(),
  animationKey: animationKeySchema.optional(),
  howToSteps: z.array(z.string().trim().min(1).max(200)).max(6).optional(),
  steps: z.array(announcementStepSchema).max(8).optional(),
});

export type AnnouncementMetaMap = Record<string, AnnouncementTourMeta>;

export async function readAnnouncementMetaMap(): Promise<AnnouncementMetaMap> {
  try {
    const [row] = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, ANNOUNCEMENT_META_KEY))
      .limit(1);
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as AnnouncementMetaMap;
  } catch {
    return {};
  }
}

export async function writeAnnouncementMetaMap(map: AnnouncementMetaMap): Promise<void> {
  try {
    const payload = JSON.stringify(map);
    await db
      .insert(systemSettings)
      .values({
        key: ANNOUNCEMENT_META_KEY,
        value: payload,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: payload,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.error("Announcement rich meta store save error:", err);
  }
}

export async function saveAnnouncementTourMeta(
  announcementId: number,
  rawMeta: unknown
): Promise<AnnouncementTourMeta | null> {
  if (!rawMeta) return null;
  const parsed = announcementTourMetaSchema.safeParse(rawMeta);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Geçersiz tur şablon verisi.");
  }
  const map = await readAnnouncementMetaMap();
  map[String(announcementId)] = parsed.data;
  await writeAnnouncementMetaMap(map);
  return parsed.data;
}

export async function deleteAnnouncementTourMeta(announcementId: number): Promise<void> {
  const map = await readAnnouncementMetaMap();
  if (map[String(announcementId)]) {
    delete map[String(announcementId)];
    await writeAnnouncementMetaMap(map);
  }
}
