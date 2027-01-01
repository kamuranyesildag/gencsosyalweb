import assert from "node:assert/strict";
import type { Request, Response, NextFunction } from "express";
import {
  normalizeGShieldText,
  runLocalPreFilter,
  evaluateWithGShield,
  resolveGraduatedLadder,
  buildGShieldHttpErrorBody,
  buildGShieldRateLimitPayload,
  MAX_STRIKE_POINTS,
  type GShieldConfigData,
} from "../services/gShieldService.js";
import {
  getClientIp,
  securityPolicyMiddleware,
  __overrideSecurityPolicyCacheForTest,
  invalidateSecurityPolicyCache,
} from "../middleware/securityPolicy.js";
import { generateAccessToken } from "../utils/jwt.js";

const BASE_CONFIG: GShieldConfigData = {
  id: 1,
  sensitivityPreset: "BALANCED",
  warnThreshold: 35,
  reviewThreshold: 55,
  blockThreshold: 80,
  aiTimeoutMs: 2800,
  failOpenEnabled: true,
  adminBypassEnabled: true,
  duplicateSpamWindowSec: 90,
  duplicateSpamMaxRepeat: 3,
  customBannedWords: [],
  customWhitelistWords: [],
  blockedDomains: ["bet-scam-test.xyz"],
  updatedBy: null,
  updatedAt: new Date().toISOString(),
};

function createMockReqRes(opts: {
  method?: string;
  originalUrl: string;
  headers?: Record<string, string>;
  ip?: string;
}) {
  let statusCode = 200;
  let jsonBody: any = null;
  const responseHeaders: Record<string, string> = {};
  let nextCalled = false;

  const req = {
    method: opts.method || "GET",
    originalUrl: opts.originalUrl,
    path: opts.originalUrl.replace(/^\/api/, ""),
    headers: opts.headers || {},
    ip: opts.ip || "172.18.0.5",
    socket: { remoteAddress: opts.ip || "172.18.0.5" },
  } as unknown as Request;

  const res = {
    setHeader(key: string, val: string) {
      responseHeaders[key.toLowerCase()] = String(val);
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: any) {
      jsonBody = payload;
      return res;
    },
  } as unknown as Response;

  const next: NextFunction = () => {
    nextCalled = true;
  };

  return {
    req,
    res,
    next,
    getState: () => ({ statusCode, jsonBody, responseHeaders, nextCalled }),
  };
}

async function runTests() {
  let passed = 0;

  // -------------------------------------------------------------------------
  // TEST 1: Turkish leet-speak / dot-evasion / zero-width profanity detection
  //         + harmless gaming slang whitelist protection
  // -------------------------------------------------------------------------
  {
    const evasionSamples = [
      "sen tam bir a.m.k cocugusun",
      "s1k tir git buradan",
      "0r0spu gibi konusma",
      "saaaalaaak herif ya",
      "o\u200Br\u200Bo\u200Bs\u200Bp\u200Bu",
    ];

    for (const sample of evasionSamples) {
      const local = runLocalPreFilter(sample, BASE_CONFIG, null);
      assert.ok(
        local.riskScore >= 40,
        `Expected evasion sample "${sample}" to be caught (score=${local.riskScore}, norm="${local.normalizedContent}")`
      );
      assert.notEqual(
        local.primaryCategory,
        "SAFE",
        `Expected non-SAFE category for "${sample}"`
      );
    }

    // Harmless youth/gaming slang must NOT be blocked
    const harmlessSamples = [
      "Final maçında rakipleri fena ezdim, skoru patlattım!",
      "Kod derlenirken kafayı yedim ama sonunda çalıştı :)",
      "TEKNOFEST roket projesinde yeni test uçuşu harikaydı!",
    ];

    for (const sample of harmlessSamples) {
      const local = runLocalPreFilter(sample, BASE_CONFIG, null);
      assert.ok(
        local.riskScore < BASE_CONFIG.warnThreshold,
        `Harmless slang "${sample}" falsely flagged with score=${local.riskScore}`
      );
    }

    assert.equal(normalizeGShieldText("saaaalaaak"), "salak");
    console.log("  ✓ Test 1: Türkçe leet-speak/sansür kaçışı yakalama & oyun jargonu koruması");
    passed++;
  }

  // -------------------------------------------------------------------------
  // TEST 2: Genç AI Timeout / Error -> Fail-Open Guarantee
  // -------------------------------------------------------------------------
  {
    const failingAiEvaluator = async () => {
      throw new Error("AbortError: Genç AI timed out after 2800ms");
    };

    // Clean text when AI fails -> Fail-open allows it with fallbackUsed: true
    const cleanRes = await evaluateWithGShield({
      userId: 999901,
      userRole: "USER",
      targetType: "POST",
      content: "Bugün yeni açık kaynak projemi paylaşmak istiyorum!",
      dryRun: true,
      aiEvaluatorOverride: failingAiEvaluator,
    });

    assert.equal(cleanRes.fallbackUsed, true, "fallbackUsed should be true on AI timeout");
    assert.equal(cleanRes.action, "ALLOW", "Clean content must fail-open to ALLOW");
    assert.equal(cleanRes.allowed, true);

    // Obfuscated profanity when AI fails -> Local Layer 1 still catches & blocks/reviews!
    const abusiveRes = await evaluateWithGShield({
      userId: 999902,
      userRole: "USER",
      targetType: "COMMENT",
      content: "s1k tir git 0r0spu",
      dryRun: true,
      aiEvaluatorOverride: failingAiEvaluator,
    });

    assert.equal(abusiveRes.fallbackUsed, true, "fallbackUsed should be true on AI timeout");
    assert.equal(abusiveRes.allowed, false, "High-risk local hit must still be blocked on AI timeout");
    assert.equal(abusiveRes.action, "BLOCK");
    assert.equal(abusiveRes.httpStatus, 403);
    assert.equal(abusiveRes.errorCode, "G_SHIELD_BLOCKED");

    console.log("  ✓ Test 2: Genç AI timeout / hata durumunda Fail-Open + Katman 1 güvencesi");
    passed++;
  }

  // -------------------------------------------------------------------------
  // TEST 3: Admin Analytics never hits STRICT_RATE_LIMITED + cf-connecting-ip
  //         + separate READ/WRITE buckets & G_SHIELD_RATE_LIMITED payload
  // -------------------------------------------------------------------------
  {
    __overrideSecurityPolicyCacheForTest({ strictRateLimitMode: true }, []);

    // Verify cf-connecting-ip has top priority over Docker proxy req.ip & x-forwarded-for
    const { req: ipReq } = createMockReqRes({
      originalUrl: "/api/v1/posts",
      ip: "172.18.0.5",
      headers: {
        "cf-connecting-ip": "198.51.100.42",
        "x-forwarded-for": "203.0.113.9, 172.18.0.5",
      },
    });
    assert.equal(getClientIp(ipReq), "198.51.100.42");

    // Admin token firing 55 parallel/rapid GETs to /api/v1/users/me/analytics & /api/v1/admin/*
    const adminToken = generateAccessToken(1, "ADMIN");

    for (let i = 0; i < 55; i++) {
      const url =
        i % 2 === 0
          ? "/api/v1/users/me/analytics?days=30"
          : "/api/v1/g-shield/admin/overview";
      const ctx = createMockReqRes({
        method: "GET",
        originalUrl: url,
        headers: {
          authorization: `Bearer ${adminToken}`,
          "cf-connecting-ip": "198.51.100.77",
        },
      });
      await securityPolicyMiddleware(ctx.req, ctx.res, ctx.next);
      const st = ctx.getState();
      assert.equal(st.nextCalled, true, `Admin analytics request #${i} was unexpectedly blocked (${st.statusCode})`);
      assert.notEqual(st.statusCode, 429);
    }

    // Even a regular user hitting /api/v1/users/me/analytics 45 times in parallel does NOT get 429
    const userToken = generateAccessToken(42, "USER");
    for (let i = 0; i < 45; i++) {
      const ctx = createMockReqRes({
        method: "GET",
        originalUrl: "/api/v1/users/me/analytics?days=7",
        headers: {
          authorization: `Bearer ${userToken}`,
          "cf-connecting-ip": "198.51.100.88",
        },
      });
      await securityPolicyMiddleware(ctx.req, ctx.res, ctx.next);
      assert.equal(ctx.getState().nextCalled, true);
    }

    // Regular user firing 36 rapid POSTs on /api/v1/posts triggers 429 with G_SHIELD_RATE_LIMITED
    let blockedOn36 = false;
    for (let i = 1; i <= 36; i++) {
      const ctx = createMockReqRes({
        method: "POST",
        originalUrl: "/api/v1/posts",
        headers: {
          authorization: `Bearer ${userToken}`,
          "cf-connecting-ip": "198.51.100.99",
        },
      });
      await securityPolicyMiddleware(ctx.req, ctx.res, ctx.next);
      const st = ctx.getState();
      if (i <= 35) {
        assert.equal(st.nextCalled, true, `POST #${i} should pass under 35/min`);
      } else {
        blockedOn36 = true;
        assert.equal(st.statusCode, 429);
        assert.equal(st.jsonBody?.success, false);
        assert.equal(st.jsonBody?.error?.code, "G_SHIELD_RATE_LIMITED");
        assert.equal(st.jsonBody?.gShield?.action, "RATE_LIMIT");
        assert.equal(st.jsonBody?.gShield?.title, "G-Shield Hız Koruması Devrede");
        assert.ok(typeof st.jsonBody?.gShield?.retryAfterSec === "number");
      }
    }
    assert.equal(blockedOn36, true);

    // Same user's GET request on /api/v1/posts STILL works because READ & WRITE buckets are separated!
    const readAfterWriteLimit = createMockReqRes({
      method: "GET",
      originalUrl: "/api/v1/posts",
      headers: {
        authorization: `Bearer ${userToken}`,
        "cf-connecting-ip": "198.51.100.99",
      },
    });
    await securityPolicyMiddleware(
      readAfterWriteLimit.req,
      readAfterWriteLimit.res,
      readAfterWriteLimit.next
    );
    assert.equal(
      readAfterWriteLimit.getState().nextCalled,
      true,
      "READ bucket must remain isolated from WRITE bucket"
    );

    invalidateSecurityPolicyCache();
    console.log("  ✓ Test 3: Admin Analiz STRICT_RATE_LIMITED muafiyeti, cf-connecting-ip & READ/WRITE kova ayrımı");
    passed++;
  }

  // -------------------------------------------------------------------------
  // TEST 4: Graduated 5-level Strike Ladder, Zero-Tolerance Freeze &
  //         Flutter-compatible Standard JSON Contract + Appeal Eligibility
  // -------------------------------------------------------------------------
  {
    const l1 = resolveGraduatedLadder(1, false);
    assert.equal(l1.level, 1);
    assert.equal(l1.restrictionType, "NONE");
    assert.equal(l1.requiresAcknowledge, false);

    const l2 = resolveGraduatedLadder(3, false);
    assert.equal(l2.level, 2);
    assert.equal(l2.restrictionType, "NONE");
    assert.equal(l2.requiresAcknowledge, true);

    const l3 = resolveGraduatedLadder(5, false);
    assert.equal(l3.level, 3);
    assert.equal(l3.restrictionType, "WRITE_MUTE");
    assert.ok(l3.restrictionEndsAt instanceof Date);
    const l3Delta = l3.restrictionEndsAt.getTime() - Date.now();
    assert.ok(l3Delta > 55 * 60 * 1000 && l3Delta <= 61 * 60 * 1000, "Level 3 must be ~1h WRITE_MUTE");

    const l4 = resolveGraduatedLadder(8, false);
    assert.equal(l4.level, 4);
    assert.equal(l4.restrictionType, "WRITE_MUTE");
    assert.ok(l4.restrictionEndsAt instanceof Date);
    const l4Delta = l4.restrictionEndsAt.getTime() - Date.now();
    assert.ok(l4Delta > 23 * 3600 * 1000 && l4Delta <= 25 * 3600 * 1000, "Level 4 must be ~24h WRITE_MUTE");

    const l5 = resolveGraduatedLadder(10, false);
    assert.equal(l5.level, 5);
    assert.equal(l5.restrictionType, "TEMP_SUSPEND");
    assert.ok(l5.restrictionEndsAt instanceof Date);
    const l5Delta = l5.restrictionEndsAt.getTime() - Date.now();
    assert.ok(l5Delta > 6.9 * 86400 * 1000 && l5Delta <= 7.1 * 86400 * 1000, "Level 5 must be ~7d TEMP_SUSPEND");

    const critical = resolveGraduatedLadder(1, true);
    assert.equal(critical.restrictionType, "ACCOUNT_FREEZE");

    // Verify Flutter-compatible HTTP error payload & appeal eligibility
    const blockedEval = await evaluateWithGShield({
      userId: 999905,
      userRole: "USER",
      targetType: "POST",
      content: "sen gerizekali a.m.k",
      dryRun: true,
      aiEvaluatorOverride: async () => ({
        riskScore: 88,
        confidence: 0.94,
        primaryCategory: "HARASSMENT",
        matchedCategories: ["HARASSMENT", "PROFANITY"],
        isChildSafetyCritical: false,
        reasonTr: "Bu ifade diğer kullanıcılara yönelik hakaret içeriyor.",
      }),
    });

    const httpBody = buildGShieldHttpErrorBody(blockedEval);
    assert.equal(httpBody.success, false);
    assert.equal(httpBody.error.code, "G_SHIELD_BLOCKED");
    assert.equal(httpBody.gShield.action, "BLOCK");
    assert.equal(httpBody.gShield.title, "G-Shield Bu İçeriği Durdurdu");
    assert.equal(httpBody.gShield.maxStrikePoints, MAX_STRIKE_POINTS);
    assert.equal(httpBody.gShield.canAppeal, true);

    // Rate-limit payload contract check
    const rlBody = buildGShieldRateLimitPayload(42);
    assert.equal(rlBody.success, false);
    assert.equal(rlBody.error.code, "G_SHIELD_RATE_LIMITED");
    assert.equal(rlBody.gShield.retryAfterSec, 42);

    console.log("  ✓ Test 4: Kademeli 5 seviyeli strike merdiveni, sıfır tolerans & Flutter uyumlu itiraz sözleşmesi");
    passed++;
  }

  console.log(`\n✅ Tüm G-Shield testleri geçti (${passed}/4).`);
  process.exit(0);
}

runTests().catch((err) => {
  console.error("\n❌ G-Shield testi başarısız:", err);
  process.exit(1);
});
