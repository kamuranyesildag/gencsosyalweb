import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import cookieParser from "cookie-parser";
import { eq, inArray } from "drizzle-orm";

import { ensureDatabaseReady, db } from "../src/db/index.js";
import { badges, notifications, userBadges, userReferrals, users } from "../src/db/schema.js";
import { runMigration } from "../server/migrate.js";
import { generateAccessToken } from "../server/utils/jwt.js";
import { referralsRouter } from "../server/routes/referrals.js";
import {
  ensureReferralBadges,
  recordVerifiedReferralAndAwardBadges,
} from "../server/services/referralService.js";

async function runTests() {
  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void> | void) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ✗ ${name}\n    ${err?.stack || err?.message || err}`);
      failed++;
    }
  }

  console.log("Initializing database and migrations for Referral & Badges test suite...");
  await ensureDatabaseReady();
  await runMigration(false);
  await ensureReferralBadges();

  const suffix = Date.now().toString(36);
  const createdUserIds: number[] = [];

  const insertUser = async (prefix: string) => {
    const [row] = await db
      .insert(users)
      .values({
        username: `${prefix}_${suffix}`,
        email: `${prefix}_${suffix}@example.test`,
        passwordHash: "test_hash_not_used",
        role: "USER",
        isActive: true,
        emailVerified: true,
      })
      .returning({ id: users.id, username: users.username });
    createdUserIds.push(row.id);
    return row;
  };

  const inviter = await insertUser("ref_inv");
  const invitee1 = await insertUser("ref_u1");
  const invitee2 = await insertUser("ref_u2");
  const invitee3 = await insertUser("ref_u3");

  const inviterToken = generateAccessToken(inviter.id, "USER");

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/v1/referrals", referralsRouter);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}/api/v1/referrals`;

  let inviterCode = "";

  try {
    console.log("\nRunning Referral System & Profile Badges Tests:");

    await test("1. GET /api/v1/referrals/me requires authentication (401)", async () => {
      const res = await fetch(`${baseUrl}/me`);
      assert.equal(res.status, 401);
    });

    await test("2. GET /api/v1/referrals/me generates personal referral code and returns 4 milestones", async () => {
      const res = await fetch(`${baseUrl}/me`, {
        headers: { Authorization: `Bearer ${inviterToken}` },
      });
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(typeof json.data.referralCode === "string" && json.data.referralCode.length >= 6);
      assert.equal(json.data.verifiedInviteCount, 0);
      assert.equal(json.data.milestones.length, 4);
      assert.equal(json.data.unlockedBadgeCount, 0);
      inviterCode = json.data.referralCode;
    });

    await test("3. GET /api/v1/referrals/validate/:code returns safe public inviter info without email/PII", async () => {
      const res = await fetch(`${baseUrl}/validate/${encodeURIComponent(inviterCode)}`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.data.valid, true);
      assert.equal(json.data.inviter.username, inviter.username);
      assert.equal("email" in json.data.inviter, false);
      assert.equal("passwordHash" in json.data.inviter, false);

      const invalidRes = await fetch(`${baseUrl}/validate/NONEXISTENT99`);
      assert.equal(invalidRes.status, 404);
    });

    await test("4. Self-referral is rejected cleanly", async () => {
      const result = await recordVerifiedReferralAndAwardBadges({
        rawReferralCode: inviterCode,
        inviteeId: inviter.id,
        inviteeDisplayName: inviter.username,
      });
      assert.equal(result.recorded, false);
      assert.equal(result.newlyAwardedBadges.length, 0);
    });

    await test("5. First verified referral unlocks REFERRAL_SPARK profile badge and blocks duplicate invitee", async () => {
      const first = await recordVerifiedReferralAndAwardBadges({
        rawReferralCode: inviterCode,
        inviteeId: invitee1.id,
        inviteeDisplayName: invitee1.username,
      });
      assert.equal(first.recorded, true);
      assert.deepEqual(
        first.newlyAwardedBadges.map((b) => b.key),
        ["REFERRAL_SPARK"]
      );

      // Duplicate invitee attempt must be blocked
      const dup = await recordVerifiedReferralAndAwardBadges({
        rawReferralCode: inviterCode,
        inviteeId: invitee1.id,
        inviteeDisplayName: invitee1.username,
      });
      assert.equal(dup.recorded, false);
    });

    await test("6. Reaching 3 verified referrals unlocks REFERRAL_CONNECTOR profile badge with no duplicate rows", async () => {
      const second = await recordVerifiedReferralAndAwardBadges({
        rawReferralCode: inviterCode,
        inviteeId: invitee2.id,
        inviteeDisplayName: invitee2.username,
      });
      assert.equal(second.recorded, true);
      assert.equal(second.newlyAwardedBadges.length, 0);

      const third = await recordVerifiedReferralAndAwardBadges({
        rawReferralCode: inviterCode,
        inviteeId: invitee3.id,
        inviteeDisplayName: invitee3.username,
      });
      assert.equal(third.recorded, true);
      assert.deepEqual(
        third.newlyAwardedBadges.map((b) => b.key),
        ["REFERRAL_CONNECTOR"]
      );

      const earnedRows = await db
        .select({ key: badges.key })
        .from(userBadges)
        .innerJoin(badges, eq(userBadges.badgeId, badges.id))
        .where(eq(userBadges.userId, inviter.id));
      const earnedKeys = earnedRows.map((r: { key: string }) => r.key).sort();
      assert.deepEqual(earnedKeys, ["REFERRAL_CONNECTOR", "REFERRAL_SPARK"]);

      const dashRes = await fetch(`${baseUrl}/me`, {
        headers: { Authorization: `Bearer ${inviterToken}` },
      });
      assert.equal(dashRes.status, 200);
      const dashJson = await dashRes.json();
      assert.equal(dashJson.data.verifiedInviteCount, 3);
      assert.equal(dashJson.data.unlockedBadgeCount, 2);
      assert.equal(dashJson.data.invitedFriends.length, 3);
      assert.equal(dashJson.data.nextMilestone.key, "REFERRAL_AMBASSADOR");
    });
  } finally {
    if (createdUserIds.length > 0) {
      await db.delete(userReferrals).where(inArray(userReferrals.inviterId, createdUserIds)).catch(() => {});
      await db.delete(notifications).where(inArray(notifications.recipientId, createdUserIds)).catch(() => {});
      await db.delete(userBadges).where(inArray(userBadges.userId, createdUserIds)).catch(() => {});
      await db.delete(users).where(inArray(users.id, createdUserIds)).catch(() => {});
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log(`\nReferral & Badges Test Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Fatal test runner error:", err);
  process.exit(1);
});
