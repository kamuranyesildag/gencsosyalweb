import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimiter.js";
import {
  findInviterByReferralCode,
  getUserReferralDashboard,
  normalizeReferralCode,
} from "../services/referralService.js";

export const referralsRouter = Router();

/**
 * GET /api/v1/referrals/me
 * Returns the authenticated user's unique invite code, share path,
 * verified referral count, milestone profile badge progress, invited friends,
 * and community ambassador leaderboard.
 */
referralsRouter.get("/me", requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const dashboard = await getUserReferralDashboard(userId);
    return res.json({
      success: true,
      data: {
        ...dashboard,
        invitePath: `/register?ref=${encodeURIComponent(dashboard.referralCode)}`,
      },
    });
  } catch (err) {
    console.error("[Referrals] Failed to load referral dashboard:", err);
    return res.status(500).json({
      success: false,
      error: {
        code: "REFERRAL_DASHBOARD_ERROR",
        message: "Davet bilgileri yüklenirken bir hata oluştu.",
      },
    });
  }
});

/**
 * GET /api/v1/referrals/validate/:code
 * Public, rate-limited endpoint used by /register?ref=CODE to show who invited
 * the visitor. Never exposes email, internal user ID, or private data.
 */
referralsRouter.get("/validate/:code", authRateLimiter, async (req: Request, res: Response) => {
  try {
    const rawCode = Array.isArray(req.params.code) ? req.params.code[0] : req.params.code;
    const normalized = normalizeReferralCode(rawCode);
    if (!normalized) {
      return res.status(404).json({
        success: false,
        error: {
          code: "INVALID_REFERRAL_CODE",
          message: "Davet kodu geçersiz.",
        },
      });
    }

    const inviter = await findInviterByReferralCode(normalized);
    if (!inviter) {
      return res.status(404).json({
        success: false,
        error: {
          code: "REFERRAL_NOT_FOUND",
          message: "Davet kodu bulunamadı.",
        },
      });
    }

    return res.json({
      success: true,
      data: {
        valid: true,
        referralCode: inviter.referralCode,
        inviter: {
          username: inviter.username,
          displayName: inviter.displayName || inviter.username,
          avatarUrl: inviter.avatarUrl,
          isVerified: inviter.isVerified,
        },
      },
    });
  } catch (err) {
    console.error("[Referrals] Failed to validate referral code:", err);
    return res.status(500).json({
      success: false,
      error: {
        code: "REFERRAL_VALIDATE_ERROR",
        message: "Davet kodu doğrulanamadı.",
      },
    });
  }
});
