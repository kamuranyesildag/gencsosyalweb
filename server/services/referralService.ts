import crypto from "crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import type { DbTransaction } from "../../src/db/index.js";
import {
  badges,
  notifications,
  profiles,
  userBadges,
  userReferrals,
  users,
} from "../../src/db/schema.js";

export interface ReferralBadgeMilestone {
  key: string;
  name: string;
  description: string;
  iconUrl: string;
  requiredInvites: number;
  tierLabel: string;
}

export const REFERRAL_BADGE_MILESTONES: readonly ReferralBadgeMilestone[] = [
  {
    key: "REFERRAL_SPARK",
    name: "İlk Kıvılcım",
    description: "İlk arkadaşını Genç Sosyal'e davet ederek topluluğu büyütmeye başladı.",
    iconUrl: "ReferralSpark",
    requiredInvites: 1,
    tierLabel: "1 Davet",
  },
  {
    key: "REFERRAL_CONNECTOR",
    name: "Bağlantı Kurucu",
    description: "3 arkadaşını Genç Sosyal'e kazandırdı.",
    iconUrl: "ReferralConnector",
    requiredInvites: 3,
    tierLabel: "3 Davet",
  },
  {
    key: "REFERRAL_AMBASSADOR",
    name: "Topluluk Elçisi",
    description: "5 arkadaşını Genç Sosyal'e davet ederek Topluluk Elçisi rozetini kazandı.",
    iconUrl: "ReferralAmbassador",
    requiredInvites: 5,
    tierLabel: "5 Davet",
  },
  {
    key: "REFERRAL_FOUNDER",
    name: "Kurucu Elçi",
    description: "15 arkadaşını Genç Sosyal'e kazandırarak öncü elçiler arasına girdi.",
    iconUrl: "ReferralFounder",
    requiredInvites: 15,
    tierLabel: "15 Davet",
  },
] as const;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{4,24}$/.test(cleaned)) return null;
  return cleaned;
}

function generateRandomReferralCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Ensures all referral milestone badges exist in the badges table (idempotent).
 */
export async function ensureReferralBadges(executor: typeof db | DbTransaction = db): Promise<void> {
  for (const milestone of REFERRAL_BADGE_MILESTONES) {
    await executor
      .insert(badges)
      .values({
        key: milestone.key,
        name: milestone.name,
        description: milestone.description,
        iconUrl: milestone.iconUrl,
      })
      .onConflictDoNothing({ target: badges.key });
  }
}

/**
 * Returns a user's persistent referral code, generating and saving one if missing.
 */
export async function ensureUserReferralCode(userId: number): Promise<string> {
  const existing = await db
    .select({ referralCode: users.referralCode })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (existing.length === 0) {
    throw new Error("USER_NOT_FOUND");
  }

  if (existing[0].referralCode) {
    return existing[0].referralCode;
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateRandomReferralCode(8);
    try {
      const updated = await db
        .update(users)
        .set({ referralCode: candidate, updatedAt: new Date() })
        .where(and(eq(users.id, userId), sql`${users.referralCode} IS NULL`))
        .returning({ referralCode: users.referralCode });

      if (updated.length > 0 && updated[0].referralCode) {
        return updated[0].referralCode;
      }

      // Concurrent request may have set the code already
      const recheck = await db
        .select({ referralCode: users.referralCode })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (recheck[0]?.referralCode) {
        return recheck[0].referralCode;
      }
    } catch {
      // Unique collision on candidate; retry with fresh entropy
    }
  }

  throw new Error("REFERRAL_CODE_GENERATION_FAILED");
}

/**
 * Publicly resolves an invite code to safe inviter profile summary (no private fields).
 */
export async function findInviterByReferralCode(rawCode: string): Promise<{
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  referralCode: string;
} | null> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;

  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      isActive: users.isActive,
      bannedAt: users.bannedAt,
      isVerified: users.isVerified,
      referralCode: users.referralCode,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(sql`UPPER(${users.referralCode}) = ${code}`)
    .limit(1);

  if (rows.length === 0) return null;
  const row = rows[0];
  if (!row.isActive || row.bannedAt || !row.referralCode) return null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName ?? null,
    avatarUrl: row.avatarUrl ?? null,
    isVerified: row.isVerified,
    referralCode: row.referralCode,
  };
}

/**
 * Syncs referral milestone badges for an inviter based on verified referral count.
 * Idempotent: never duplicates an already-awarded badge.
 */
export async function syncReferralBadgesForUser(
  userId: number,
  executor: typeof db | DbTransaction = db
): Promise<ReferralBadgeMilestone[]> {
  await ensureReferralBadges(executor);

  const countRows = await executor
    .select({ total: sql<number>`count(*)::int` })
    .from(userReferrals)
    .where(and(eq(userReferrals.inviterId, userId), eq(userReferrals.status, "verified")));

  const verifiedCount = Number(countRows[0]?.total || 0);
  const eligible = REFERRAL_BADGE_MILESTONES.filter(
    (m) => verifiedCount >= m.requiredInvites
  );
  if (eligible.length === 0) return [];

  const eligibleKeys = eligible.map((m) => m.key);
  const badgeRows = await executor
    .select({ id: badges.id, key: badges.key })
    .from(badges)
    .where(inArray(badges.key, eligibleKeys));

  const badgeIdByKey = new Map<string, number>();
  for (const row of badgeRows) {
    badgeIdByKey.set(row.key, row.id);
  }

  const badgeIds = Array.from(badgeIdByKey.values());
  if (badgeIds.length === 0) return [];

  const ownedRows = await executor
    .select({ badgeId: userBadges.badgeId })
    .from(userBadges)
    .where(and(eq(userBadges.userId, userId), inArray(userBadges.badgeId, badgeIds)));
  const ownedIds = new Set(ownedRows.map((r: { badgeId: number }) => r.badgeId));

  const newlyAwarded: ReferralBadgeMilestone[] = [];
  for (const milestone of eligible) {
    const badgeId = badgeIdByKey.get(milestone.key);
    if (!badgeId || ownedIds.has(badgeId)) continue;

    await executor.insert(userBadges).values({
      userId,
      badgeId,
      metadata: {
        source: "referral",
        requiredInvites: milestone.requiredInvites,
        verifiedInvitesAtAward: verifiedCount,
      },
    });
    newlyAwarded.push(milestone);
  }

  return newlyAwarded;
}

/**
 * Records a verified referral after OTP email verification completes and awards
 * any newly unlocked profile badges to the inviter.
 */
export async function recordVerifiedReferralAndAwardBadges(
  params: {
    rawReferralCode: string | null | undefined;
    inviteeId: number;
    inviteeDisplayName: string;
  },
  executor: typeof db | DbTransaction = db
): Promise<{
  recorded: boolean;
  inviterId: number | null;
  newlyAwardedBadges: ReferralBadgeMilestone[];
}> {
  const normalizedCode = normalizeReferralCode(params.rawReferralCode);
  if (!normalizedCode) {
    return { recorded: false, inviterId: null, newlyAwardedBadges: [] };
  }

  const inviterRows = await executor
    .select({
      id: users.id,
      isActive: users.isActive,
      bannedAt: users.bannedAt,
      referralCode: users.referralCode,
    })
    .from(users)
    .where(sql`UPPER(${users.referralCode}) = ${normalizedCode}`)
    .limit(1);

  if (inviterRows.length === 0) {
    return { recorded: false, inviterId: null, newlyAwardedBadges: [] };
  }

  const inviter = inviterRows[0];
  if (!inviter.isActive || inviter.bannedAt || inviter.id === params.inviteeId) {
    return { recorded: false, inviterId: null, newlyAwardedBadges: [] };
  }

  const inserted = await executor
    .insert(userReferrals)
    .values({
      inviterId: inviter.id,
      inviteeId: params.inviteeId,
      referralCode: inviter.referralCode || normalizedCode,
      status: "verified",
    })
    .onConflictDoNothing({ target: userReferrals.inviteeId })
    .returning({ id: userReferrals.id });

  if (inserted.length === 0) {
    return { recorded: false, inviterId: inviter.id, newlyAwardedBadges: [] };
  }

  const newlyAwardedBadges = await syncReferralBadgesForUser(inviter.id, executor);

  // Send a concise in-app notification to the inviter
  const unlockedNames = newlyAwardedBadges.map((b) => `"${b.name}"`).join(", ");
  const notificationText = unlockedNames
    ? `${params.inviteeDisplayName} davetinle Genç Sosyal'e katıldı! Yeni profil rozeti kazandın: ${unlockedNames}.`
    : `${params.inviteeDisplayName} davetinle Genç Sosyal'e katıldı!`;

  await executor.insert(notifications).values({
    recipientId: inviter.id,
    actorId: params.inviteeId,
    type: "system",
    content: notificationText,
    isRead: false,
  });

  return {
    recorded: true,
    inviterId: inviter.id,
    newlyAwardedBadges,
  };
}

/**
 * Returns full invite dashboard data for the authenticated user:
 * invite code, verified count, milestone badge progress, invited friends list,
 * and top community ambassadors leaderboard.
 */
export async function getUserReferralDashboard(userId: number) {
  await ensureReferralBadges();
  const referralCode = await ensureUserReferralCode(userId);
  await syncReferralBadgesForUser(userId);

  const [invitedRows, badgeRows, topRows] = await Promise.all([
    db
      .select({
        id: userReferrals.id,
        createdAt: userReferrals.createdAt,
        status: userReferrals.status,
        username: users.username,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(userReferrals)
      .innerJoin(users, eq(userReferrals.inviteeId, users.id))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(eq(userReferrals.inviterId, userId), eq(userReferrals.status, "verified")))
      .orderBy(desc(userReferrals.createdAt))
      .limit(50),

    db
      .select({
        key: badges.key,
        awardedAt: userBadges.awardedAt,
      })
      .from(userBadges)
      .innerJoin(badges, eq(userBadges.badgeId, badges.id))
      .where(
        and(
          eq(userBadges.userId, userId),
          inArray(
            badges.key,
            REFERRAL_BADGE_MILESTONES.map((m) => m.key)
          )
        )
      ),

    db
      .select({
        inviterId: userReferrals.inviterId,
        inviteCount: sql<number>`count(*)::int`,
        username: users.username,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(userReferrals)
      .innerJoin(users, eq(userReferrals.inviterId, users.id))
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(eq(userReferrals.status, "verified"), eq(users.isActive, true)))
      .groupBy(
        userReferrals.inviterId,
        users.username,
        users.isVerified,
        profiles.displayName,
        profiles.avatarUrl
      )
      .orderBy(desc(sql`count(*)`))
      .limit(10),
  ]);

  const countRes = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(userReferrals)
    .where(and(eq(userReferrals.inviterId, userId), eq(userReferrals.status, "verified")));

  const verifiedInviteCount = Number(countRes[0]?.total || 0);
  const awardedMap = new Map<string, string>();
  for (const row of badgeRows) {
    awardedMap.set(row.key, row.awardedAt.toISOString());
  }

  const milestones = REFERRAL_BADGE_MILESTONES.map((m) => ({
    key: m.key,
    name: m.name,
    description: m.description,
    iconUrl: m.iconUrl,
    requiredInvites: m.requiredInvites,
    tierLabel: m.tierLabel,
    unlocked: awardedMap.has(m.key) || verifiedInviteCount >= m.requiredInvites,
    awardedAt: awardedMap.get(m.key) ?? null,
    remaining: Math.max(0, m.requiredInvites - verifiedInviteCount),
  }));

  const nextMilestone = milestones.find((m) => !m.unlocked) ?? null;

  return {
    referralCode,
    verifiedInviteCount,
    unlockedBadgeCount: milestones.filter((m) => m.unlocked).length,
    totalBadgeCount: milestones.length,
    nextMilestone,
    milestones,
    invitedFriends: invitedRows.map(
      (row: {
        id: number;
        username: string;
        displayName: string | null;
        avatarUrl: string | null;
        isVerified: boolean;
        createdAt: Date;
      }) => ({
        id: row.id,
        username: row.username,
        displayName: row.displayName || row.username,
        avatarUrl: row.avatarUrl ?? null,
        isVerified: row.isVerified,
        joinedAt: row.createdAt.toISOString(),
      })
    ),
    leaderboard: topRows.map(
      (
        row: {
          inviterId: number;
          inviteCount: number;
          username: string;
          displayName: string | null;
          avatarUrl: string | null;
          isVerified: boolean;
        },
        idx: number
      ) => ({
        rank: idx + 1,
        username: row.username,
        displayName: row.displayName || row.username,
        avatarUrl: row.avatarUrl ?? null,
        isVerified: row.isVerified,
        inviteCount: Number(row.inviteCount || 0),
        isCurrentUser: row.inviterId === userId,
      })
    ),
  };
}
