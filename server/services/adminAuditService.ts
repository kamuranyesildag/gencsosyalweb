import crypto from "crypto";
import type { Request } from "express";
import { db } from "../../src/db/index.js";
import { adminAuditLogs } from "../../src/db/schema.js";
import { extractClientIp } from "../middleware/rateLimiter.js";

const ARCHIVE_ALGO = "aes-256-gcm";
const IV_LEN = 16;
const SALT_LEN = 16;

function getLegalArchiveSecret(): string {
  const key = (process.env.LEGAL_ARCHIVE_KEY || process.env.ENCRYPTION_KEY || "").trim();
  if (key.length >= 16) return key;
  if (process.env.NODE_ENV === "production") {
    throw new Error("LEGAL_ARCHIVE_KEY veya ENCRYPTION_KEY üretim ortamında tanımlı olmalıdır.");
  }
  return "dev_only_legal_archive_fallback_key_not_for_production";
}

export interface EncryptedLegalSnapshotEnvelope {
  version: 1;
  algorithm: "aes-256-gcm";
  archivedAt: string;
  contentType: string;
  targetRef: string;
  sha256: string;
  ciphertext: string;
}

export function computeSha256(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

export function encryptLegalSnapshot(
  contentType: string,
  targetRef: string,
  payload: Record<string, unknown>
): EncryptedLegalSnapshotEnvelope {
  const serialized = JSON.stringify(payload);
  const sha256 = computeSha256(serialized);
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const derivedKey = crypto.scryptSync(getLegalArchiveSecret(), salt, 32);

  const cipher = crypto.createCipheriv(ARCHIVE_ALGO, derivedKey, iv);
  let encrypted = cipher.update(serialized, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();

  return {
    version: 1,
    algorithm: "aes-256-gcm",
    archivedAt: new Date().toISOString(),
    contentType,
    targetRef,
    sha256,
    ciphertext: `${salt.toString("hex")}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`,
  };
}

export function decryptLegalSnapshot(
  envelope: unknown
): { verified: boolean; sha256: string; archivedAt: string; data: Record<string, unknown> } | null {
  if (!envelope || typeof envelope !== "object") return null;
  const env = envelope as Partial<EncryptedLegalSnapshotEnvelope>;
  if (typeof env.ciphertext !== "string") return null;

  const parts = env.ciphertext.split(":");
  if (parts.length !== 4) return null;

  const [saltHex, ivHex, tagHex, encryptedHex] = parts;
  const salt = Buffer.from(saltHex, "hex");
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  const derivedKey = crypto.scryptSync(getLegalArchiveSecret(), salt, 32);

  const decipher = crypto.createDecipheriv(ARCHIVE_ALGO, derivedKey, iv);
  decipher.setAuthTag(authTag);
  let plaintext = decipher.update(encryptedHex, "hex", "utf8");
  plaintext += decipher.final("utf8");

  const calculatedSha = computeSha256(plaintext);
  const parsed = JSON.parse(plaintext) as Record<string, unknown>;

  return {
    verified: env.sha256 === calculatedSha,
    sha256: calculatedSha,
    archivedAt: env.archivedAt || "",
    data: parsed,
  };
}

/**
 * Neutralizes CSV formula injection (Excel/Sheets DDE) and escapes per RFC 4180.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface RecordAdminAuditInput {
  action: string;
  targetType: string;
  targetId: string | number;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only audit log writer for admin actions.
 * Always captures actorId, cf-connecting-ip aware client IP, and User-Agent.
 */
export async function recordAdminAudit(
  req: Request,
  input: RecordAdminAuditInput
): Promise<void> {
  const actorId = req.user?.userId;
  if (!actorId) return;

  const ipAddress = extractClientIp(req);
  const rawUa = req.headers["user-agent"];
  const userAgent = (typeof rawUa === "string" ? rawUa : "").slice(0, 255) || null;
  const targetIdStr = String(input.targetId).slice(0, 64);
  const meta = {
    ...(input.metadata || {}),
    actorRole: req.user?.role || null,
    method: req.method,
    path: req.originalUrl?.slice(0, 200) || null,
  };

  try {
    await db.insert(adminAuditLogs).values({
      adminUserId: actorId,
      actorId,
      action: input.action.slice(0, 100),
      targetType: input.targetType.slice(0, 50),
      targetId: targetIdStr,
      reason: input.reason ? input.reason.trim().slice(0, 1000) : null,
      ipAddress,
      userAgent,
      metadata: meta,
      metadataJson: meta,
    });
  } catch (err) {
    console.error("[AdminAudit] Append-only audit log write failed:", err);
  }
}
