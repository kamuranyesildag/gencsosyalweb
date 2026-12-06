import type { NextFunction, Request, RequestHandler, Response } from "express";

export type TurnstileAction = "login" | "register";

interface TurnstileSiteVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
  challenge_ts?: string;
  hostname?: string;
  action?: string;
  cdata?: string;
}

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_TIMEOUT_MS = 5000;
const ALLOWED_PRODUCTION_HOSTNAMES: ReadonlySet<string> = new Set([
  "gencsosyal.com",
  "www.gencsosyal.com",
]);

const TURNSTILE_FAILURE_MESSAGE = "Güvenlik doğrulaması başarısız oldu, lütfen tekrar deneyin.";

function extractRemoteIp(req: Request): string {
  const cfHeader = req.headers["cf-connecting-ip"];
  const rawCfIp = Array.isArray(cfHeader) ? cfHeader[0] : cfHeader;
  const candidate = (typeof rawCfIp === "string" && rawCfIp.trim()) || req.ip || "";
  return candidate.split(",")[0].trim().replace(/^::ffff:/, "");
}

export function verifyTurnstile(expectedAction: TurnstileAction): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const rawToken =
      req.body && typeof req.body === "object" && "turnstileToken" in req.body
        ? (req.body as { turnstileToken?: unknown }).turnstileToken
        : undefined;

    const turnstileToken = typeof rawToken === "string" ? rawToken.trim() : "";

    if (!turnstileToken) {
      res.status(400).json({
        success: false,
        error: {
          code: "TURNSTILE_TOKEN_MISSING",
          message: "Güvenlik doğrulaması eksik. Lütfen robot doğrulamasını tamamlayın.",
        },
      });
      return;
    }

    const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
    if (!secretKey) {
      console.error("[Turnstile] TURNSTILE_SECRET_KEY is not configured on the server.");
      res.status(403).json({
        success: false,
        error: {
          code: "TURNSTILE_FAILED",
          message: TURNSTILE_FAILURE_MESSAGE,
        },
      });
      return;
    }

    const remoteIp = extractRemoteIp(req);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, TURNSTILE_TIMEOUT_MS);

    try {
      const formBody = new URLSearchParams();
      formBody.set("secret", secretKey);
      formBody.set("response", turnstileToken);
      if (remoteIp) {
        formBody.set("remoteip", remoteIp);
      }

      const verifyResponse = await fetch(TURNSTILE_VERIFY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formBody.toString(),
        signal: controller.signal,
      });

      if (!verifyResponse.ok) {
        console.error("[Turnstile] Cloudflare siteverify HTTP error:", {
          status: verifyResponse.status,
          expectedAction,
        });
        res.status(403).json({
          success: false,
          error: {
            code: "TURNSTILE_FAILED",
            message: TURNSTILE_FAILURE_MESSAGE,
          },
        });
        return;
      }

      const data = (await verifyResponse.json()) as TurnstileSiteVerifyResponse;
      const isActionValid = data.action === expectedAction;
      const isProd = process.env.NODE_ENV === "production";
      const normalizedHostname = typeof data.hostname === "string" ? data.hostname.toLowerCase() : "";
      const isHostnameValid = !isProd || ALLOWED_PRODUCTION_HOSTNAMES.has(normalizedHostname);

      if (!data.success || !isActionValid || !isHostnameValid) {
        console.error("[Turnstile] Verification rejected:", {
          success: data.success,
          expectedAction,
          receivedAction: data.action ?? null,
          hostname: data.hostname ?? null,
          isProd,
          errorCodes: data["error-codes"] ?? [],
        });

        res.status(403).json({
          success: false,
          error: {
            code: "TURNSTILE_FAILED",
            message: TURNSTILE_FAILURE_MESSAGE,
          },
        });
        return;
      }

      next();
    } catch (error: unknown) {
      const isAbortError = error instanceof Error && error.name === "AbortError";
      console.error(
        isAbortError
          ? "[Turnstile] Cloudflare siteverify timed out after 5000ms"
          : "[Turnstile] Unexpected error verifying token:",
        isAbortError ? undefined : error
      );

      res.status(403).json({
        success: false,
        error: {
          code: "TURNSTILE_FAILED",
          message: TURNSTILE_FAILURE_MESSAGE,
        },
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };
}
