import { db } from "../../src/db/index.js";
import { badges, userBadges } from "../../src/db/schema.js";
import { and, desc, eq, inArray } from "drizzle-orm";

export interface CoffeeTierBackendSpec {
  productId: "coffee_small" | "coffee_medium" | "coffee_vip";
  badgeKey: string;
  badgeName: string;
  description: string;
  iconUrl: string;
  durationDays: number | null;
  isPermanent: boolean;
  priority: number;
}

export const COFFEE_SUPPORT_TIERS: Record<string, CoffeeTierBackendSpec> = {
  coffee_small: {
    productId: "coffee_small",
    badgeKey: "COFFEE_SMALL",
    badgeName: "7 Günlük Kahve Rozeti",
    description:
      "Bir Bardak Türk Kahvesi ikram ederek Genç Sosyal'in reklamsız altyapısına 7 gün boyunca gönüllü destek veren topluluk üyesi.",
    iconUrl: "CoffeeSmall",
    durationDays: 7,
    isPermanent: false,
    priority: 1,
  },
  coffee_medium: {
    productId: "coffee_medium",
    badgeKey: "COFFEE_MEDIUM",
    badgeName: "30 Günlük Geliştirici Dostu Rozeti",
    description:
      "Büyük Boy Filtre Kahve ikram ederek Genç Sosyal'in sunucu ve yeni özellik geliştirme sürecine 30 gün boyunca güç katan destekçi.",
    iconUrl: "CoffeeMedium",
    durationDays: 30,
    isPermanent: false,
    priority: 2,
  },
  coffee_vip: {
    productId: "coffee_vip",
    badgeKey: "COFFEE_VIP",
    badgeName: "Kalıcı Altın Kahve Rozeti",
    description:
      "Kodlama Maratonu Termosu ikram ederek Genç Sosyal'in bağımsız ve ücretsiz geleceğine kalıcı destek veren seçkin topluluk destekçisi.",
    iconUrl: "CoffeeVip",
    durationDays: null,
    isPermanent: true,
    priority: 3,
  },
};

const COFFEE_BADGE_KEYS = Object.values(COFFEE_SUPPORT_TIERS).map((t) => t.badgeKey);

export interface ActiveSupportBadgeDTO {
  productId: "coffee_small" | "coffee_medium" | "coffee_vip";
  badgeKey: string;
  badgeTitle: string;
  description: string;
  iconUrl: string;
  isPermanent: boolean;
  grantedAt: string;
  expiresAt: string | null;
}

/**
 * Ensures the 3 coffee badge definitions exist in `badges` and awards/updates
 * the corresponding `user_badges` row for `userId`.
 */
export async function awardCoffeeSupportBadge(
  userId: number,
  productId: string,
  extraMeta: Record<string, any> = {}
): Promise<ActiveSupportBadgeDTO | null> {
  const spec = COFFEE_SUPPORT_TIERS[productId];
  if (!spec) return null;

  // Ensure badge catalog record exists
  let [badgeRow] = await db
    .select()
    .from(badges)
    .where(eq(badges.key, spec.badgeKey))
    .limit(1);

  if (!badgeRow) {
    const inserted = await db
      .insert(badges)
      .values({
        key: spec.badgeKey,
        name: spec.badgeName,
        description: spec.description,
        iconUrl: spec.iconUrl,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted.length > 0) {
      badgeRow = inserted[0];
    } else {
      [badgeRow] = await db
        .select()
        .from(badges)
        .where(eq(badges.key, spec.badgeKey))
        .limit(1);
    }
  }

  if (!badgeRow) return null;

  const now = new Date();
  const expiresAt = spec.durationDays
    ? new Date(now.getTime() + spec.durationDays * 24 * 60 * 60 * 1000)
    : null;

  const metadata: Record<string, any> = {
    productId: spec.productId,
    isPermanent: spec.isPermanent,
    durationDays: spec.durationDays,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    source: extraMeta.source || "google_play",
    purchaseId: extraMeta.purchaseId || null,
  };

  // Upsert for this user + badgeId so repeated coffees refresh expiry cleanly
  const existing = await db
    .select()
    .from(userBadges)
    .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeRow.id)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(userBadges)
      .set({
        awardedAt: now,
        metadata,
      })
      .where(eq(userBadges.id, existing[0].id));
  } else {
    await db.insert(userBadges).values({
      userId,
      badgeId: badgeRow.id,
      awardedAt: now,
      metadata,
    });
  }

  return {
    productId: spec.productId,
    badgeKey: spec.badgeKey,
    badgeTitle: spec.badgeName,
    description: spec.description,
    iconUrl: spec.iconUrl,
    isPermanent: spec.isPermanent,
    grantedAt: now.toISOString(),
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  };
}

/**
 * Batch-fetches the highest-priority active (non-expired) Coffee Support Badge
 * for a list of userIds in a single query.
 */
export async function getActiveSupportBadgesMap(
  userIds: number[]
): Promise<Map<number, ActiveSupportBadgeDTO>> {
  const result = new Map<number, ActiveSupportBadgeDTO>();
  const cleanIds = Array.from(new Set(userIds.filter((id) => Number.isFinite(id) && id > 0)));
  if (cleanIds.length === 0) return result;

  const rows = await db
    .select({
      userId: userBadges.userId,
      awardedAt: userBadges.awardedAt,
      metadata: userBadges.metadata,
      badgeKey: badges.key,
      badgeName: badges.name,
      description: badges.description,
      iconUrl: badges.iconUrl,
    })
    .from(userBadges)
    .innerJoin(badges, eq(userBadges.badgeId, badges.id))
    .where(
      and(
        inArray(userBadges.userId, cleanIds),
        inArray(badges.key, COFFEE_BADGE_KEYS)
      )
    )
    .orderBy(desc(userBadges.awardedAt));

  const nowMs = Date.now();
  const bestPriority = new Map<number, number>();

  for (const row of rows) {
    const uid = Number(row.userId);
    const meta = (row.metadata || {}) as Record<string, any>;
    const tier = Object.values(COFFEE_SUPPORT_TIERS).find((t) => t.badgeKey === row.badgeKey);
    if (!tier) continue;

    const isPermanent = Boolean(meta.isPermanent ?? tier.isPermanent);
    const expiresIso: string | null =
      typeof meta.expiresAt === "string"
        ? meta.expiresAt
        : tier.durationDays
        ? new Date(new Date(row.awardedAt).getTime() + tier.durationDays * 86400000).toISOString()
        : null;

    if (!isPermanent && expiresIso) {
      const expMs = new Date(expiresIso).getTime();
      if (!Number.isNaN(expMs) && expMs < nowMs) {
        continue; // expired
      }
    }

    const prevPriority = bestPriority.get(uid) ?? 0;
    if (tier.priority >= prevPriority) {
      bestPriority.set(uid, tier.priority);
      result.set(uid, {
        productId: tier.productId,
        badgeKey: tier.badgeKey,
        badgeTitle: row.badgeName || tier.badgeName,
        description: row.description || tier.description,
        iconUrl: row.iconUrl || tier.iconUrl,
        isPermanent,
        grantedAt: new Date(row.awardedAt).toISOString(),
        expiresAt: isPermanent ? null : expiresIso,
      });
    }
  }

  return result;
}
