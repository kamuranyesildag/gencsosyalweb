import crypto from "crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  gShieldAppeals,
  gShieldConfig,
  gShieldLogs,
  gShieldStrikes,
  notifications,
  users,
} from "../../src/db/schema.js";
import {
  getGenAiEnvSnapshot,
  getTextModelCandidates,
} from "./genaiConfigService.js";

export type GShieldTargetType =
  | "POST"
  | "COMMENT"
  | "MESSAGE"
  | "STORY"
  | "GROUP"
  | "PROFILE_BIO"
  | "COMMUNITY"
  | "PROJECT"
  | "RATE_LIMIT";

export type GShieldCategory =
  | "SAFE"
  | "PROFANITY"
  | "HATE_SPEECH"
  | "HARASSMENT"
  | "SPAM"
  | "SCAM_PHISHING"
  | "NSFW_SEXUAL"
  | "CHILD_SAFETY"
  | "SELF_HARM"
  | "VIOLENCE"
  | "DOXXING_PII"
  | "RATE_LIMIT";

export type GShieldAction =
  | "ALLOW"
  | "WARN"
  | "REVIEW"
  | "SHADOW_HIDE"
  | "BLOCK"
  | "AUTO_MUTE"
  | "AUTO_FREEZE"
  | "RATE_LIMIT";

export type GShieldRestrictionType =
  | "NONE"
  | "WRITE_MUTE"
  | "TEMP_SUSPEND"
  | "ACCOUNT_FREEZE";

export type GShieldErrorCode =
  | "G_SHIELD_BLOCKED"
  | "G_SHIELD_MUTED"
  | "G_SHIELD_ACK_REQUIRED"
  | "G_SHIELD_RATE_LIMITED";

export type GShieldSensitivityPreset = "LOW" | "BALANCED" | "STRICT";

export interface GShieldConfigData {
  id: number;
  sensitivityPreset: GShieldSensitivityPreset;
  warnThreshold: number;
  reviewThreshold: number;
  blockThreshold: number;
  aiTimeoutMs: number;
  failOpenEnabled: boolean;
  adminBypassEnabled: boolean;
  duplicateSpamWindowSec: number;
  duplicateSpamMaxRepeat: number;
  customBannedWords: string[];
  customWhitelistWords: string[];
  blockedDomains: string[];
  updatedBy: number | null;
  updatedAt: string;
}

export interface GShieldClientPayload {
  logId: string | null;
  action: GShieldAction;
  riskScore: number;
  category: GShieldCategory;
  title: string;
  message: string;
  reasonTr: string;
  strikePoints: number;
  maxStrikePoints: number;
  canAppeal: boolean;
  restrictionEndsAt: string | null;
  retryAfterSec: number | null;
  requiresAcknowledge?: boolean;
  unacknowledgedStrikeId?: number | null;
  level?: number;
  categoryLabelTr?: string;
}

export interface LocalFilterResult {
  normalizedContent: string;
  riskScore: number;
  confidence: number;
  primaryCategory: GShieldCategory;
  matchedCategories: GShieldCategory[];
  isChildSafetyCritical: boolean;
  isDuplicateSpam: boolean;
  matchedSignals: string[];
  reasonTr: string;
}

export interface AiVerdictResult {
  riskScore: number;
  confidence: number;
  primaryCategory: GShieldCategory;
  matchedCategories: GShieldCategory[];
  isChildSafetyCritical: boolean;
  reasonTr: string;
}

export interface EvaluateGShieldInput {
  userId?: number | null;
  userRole?: string | null;
  targetType: GShieldTargetType;
  targetId?: string | number | null;
  content: string;
  ipAddress?: string;
  dryRun?: boolean;
  /** Optional dependency injection hook for unit/integration testing */
  aiEvaluatorOverride?: (
    text: string,
    timeoutMs: number
  ) => Promise<AiVerdictResult>;
}

export interface EvaluateGShieldResult {
  allowed: boolean;
  httpStatus: number;
  errorCode: GShieldErrorCode | null;
  logId: number | null;
  action: GShieldAction;
  riskScore: number;
  confidence: number;
  primaryCategory: GShieldCategory;
  matchedCategories: GShieldCategory[];
  reasonTr: string;
  aiProvider: string;
  fallbackUsed: boolean;
  latencyMs: number;
  localFilter: LocalFilterResult;
  strikePoints: number;
  restrictionType: GShieldRestrictionType;
  restrictionEndsAt: Date | null;
  clientPayload: GShieldClientPayload;
}

export const MAX_STRIKE_POINTS = 10;

export const CATEGORY_LABELS_TR: Record<GShieldCategory, string> = {
  SAFE: "Güvenli",
  PROFANITY: "Küfür / Uygunsuz Dil",
  HATE_SPEECH: "Nefret Söylemi",
  HARASSMENT: "Hakaret / Zorbalık",
  SPAM: "Spam / Tekrar",
  SCAM_PHISHING: "Dolandırıcılık / Şüpheli Bağlantı",
  NSFW_SEXUAL: "Müstehcen / +18 İçerik",
  CHILD_SAFETY: "Çocuk Güvenliği (Kritik)",
  SELF_HARM: "Kendine Zarar Verme / Kriz",
  VIOLENCE: "Şiddet / Tehdit",
  DOXXING_PII: "Kişisel Veri İfşası (KVKK)",
  RATE_LIMIT: "Hız Koruması",
};

export const SENSITIVITY_PRESETS: Record<
  GShieldSensitivityPreset,
  { warnThreshold: number; reviewThreshold: number; blockThreshold: number }
> = {
  LOW: { warnThreshold: 45, reviewThreshold: 68, blockThreshold: 88 },
  BALANCED: { warnThreshold: 35, reviewThreshold: 55, blockThreshold: 80 },
  STRICT: { warnThreshold: 25, reviewThreshold: 42, blockThreshold: 68 },
};

const DEFAULT_CONFIG: GShieldConfigData = {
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
  blockedDomains: [
    "bit.ly",
    "tinyurl.com",
    "t.me/joinchat",
    "free-crypto-airdrop",
    "bet-bonus",
  ],
  updatedBy: null,
  updatedAt: new Date(0).toISOString(),
};

let cachedConfig: GShieldConfigData | null = null;
let configLoadedAt = 0;
const CONFIG_CACHE_TTL_MS = 10_000;

// Sliding window duplicate spam cache: userId -> recent normalized content hashes
const duplicateSpamStore = new Map<
  number,
  Array<{ hash: string; text: string; ts: number }>
>();

export function invalidateGShieldConfigCache(): void {
  cachedConfig = null;
  configLoadedAt = 0;
}

export function clearDuplicateSpamCacheForTest(): void {
  duplicateSpamStore.clear();
}

export async function getGShieldConfig(): Promise<GShieldConfigData> {
  const now = Date.now();
  if (cachedConfig && now - configLoadedAt < CONFIG_CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const rows = await db.select().from(gShieldConfig).limit(1);
    if (rows.length > 0) {
      const r = rows[0];
      cachedConfig = {
        id: r.id,
        sensitivityPreset:
          (r.sensitivityPreset as GShieldSensitivityPreset) || "BALANCED",
        warnThreshold: r.warnThreshold ?? 35,
        reviewThreshold: r.reviewThreshold ?? 55,
        blockThreshold: r.blockThreshold ?? 80,
        aiTimeoutMs: r.aiTimeoutMs ?? 2800,
        failOpenEnabled: r.failOpenEnabled ?? true,
        adminBypassEnabled: r.adminBypassEnabled ?? true,
        duplicateSpamWindowSec: r.duplicateSpamWindowSec ?? 90,
        duplicateSpamMaxRepeat: r.duplicateSpamMaxRepeat ?? 3,
        customBannedWords: Array.isArray(r.customBannedWords)
          ? r.customBannedWords
          : [],
        customWhitelistWords: Array.isArray(r.customWhitelistWords)
          ? r.customWhitelistWords
          : [],
        blockedDomains: Array.isArray(r.blockedDomains)
          ? r.blockedDomains
          : DEFAULT_CONFIG.blockedDomains,
        updatedBy: r.updatedBy ?? null,
        updatedAt: r.updatedAt ? r.updatedAt.toISOString() : new Date().toISOString(),
      };
      configLoadedAt = now;
      return cachedConfig;
    }

    const [inserted] = await db
      .insert(gShieldConfig)
      .values({
        sensitivityPreset: DEFAULT_CONFIG.sensitivityPreset,
        warnThreshold: DEFAULT_CONFIG.warnThreshold,
        reviewThreshold: DEFAULT_CONFIG.reviewThreshold,
        blockThreshold: DEFAULT_CONFIG.blockThreshold,
        aiTimeoutMs: DEFAULT_CONFIG.aiTimeoutMs,
        failOpenEnabled: DEFAULT_CONFIG.failOpenEnabled,
        adminBypassEnabled: DEFAULT_CONFIG.adminBypassEnabled,
        duplicateSpamWindowSec: DEFAULT_CONFIG.duplicateSpamWindowSec,
        duplicateSpamMaxRepeat: DEFAULT_CONFIG.duplicateSpamMaxRepeat,
        customBannedWords: DEFAULT_CONFIG.customBannedWords,
        customWhitelistWords: DEFAULT_CONFIG.customWhitelistWords,
        blockedDomains: DEFAULT_CONFIG.blockedDomains,
      })
      .returning();

    if (inserted) {
      cachedConfig = {
        ...DEFAULT_CONFIG,
        id: inserted.id,
        updatedAt: inserted.updatedAt.toISOString(),
      };
      configLoadedAt = now;
      return cachedConfig;
    }
  } catch (err: any) {
    console.warn("[G-Shield] Config load fallback:", err?.message || err);
  }

  return { ...DEFAULT_CONFIG };
}

export async function updateGShieldConfig(
  patch: Partial<Omit<GShieldConfigData, "id" | "updatedAt">>,
  adminUserId: number
): Promise<GShieldConfigData> {
  const current = await getGShieldConfig();
  const nextPreset = patch.sensitivityPreset ?? current.sensitivityPreset;

  const warnThreshold = Math.max(
    10,
    Math.min(70, patch.warnThreshold ?? current.warnThreshold)
  );
  const reviewThreshold = Math.max(
    warnThreshold + 5,
    Math.min(85, patch.reviewThreshold ?? current.reviewThreshold)
  );
  const blockThreshold = Math.max(
    reviewThreshold + 5,
    Math.min(98, patch.blockThreshold ?? current.blockThreshold)
  );

  const sanitizedList = (arr?: string[]) =>
    Array.from(
      new Set(
        (arr || [])
          .map((s) => String(s || "").trim().toLowerCase())
          .filter((s) => s.length >= 2 && s.length <= 80)
      )
    ).slice(0, 200);

  const nextData = {
    sensitivityPreset: nextPreset,
    warnThreshold,
    reviewThreshold,
    blockThreshold,
    aiTimeoutMs: Math.max(
      800,
      Math.min(8000, patch.aiTimeoutMs ?? current.aiTimeoutMs)
    ),
    failOpenEnabled: patch.failOpenEnabled ?? current.failOpenEnabled,
    adminBypassEnabled: patch.adminBypassEnabled ?? current.adminBypassEnabled,
    duplicateSpamWindowSec: Math.max(
      15,
      Math.min(600, patch.duplicateSpamWindowSec ?? current.duplicateSpamWindowSec)
    ),
    duplicateSpamMaxRepeat: Math.max(
      2,
      Math.min(10, patch.duplicateSpamMaxRepeat ?? current.duplicateSpamMaxRepeat)
    ),
    customBannedWords:
      patch.customBannedWords !== undefined
        ? sanitizedList(patch.customBannedWords)
        : current.customBannedWords,
    customWhitelistWords:
      patch.customWhitelistWords !== undefined
        ? sanitizedList(patch.customWhitelistWords)
        : current.customWhitelistWords,
    blockedDomains:
      patch.blockedDomains !== undefined
        ? sanitizedList(patch.blockedDomains)
        : current.blockedDomains,
    updatedBy: adminUserId,
    updatedAt: new Date(),
  };

  const existing = await db.select({ id: gShieldConfig.id }).from(gShieldConfig).limit(1);
  if (existing.length > 0) {
    await db
      .update(gShieldConfig)
      .set(nextData)
      .where(eq(gShieldConfig.id, existing[0].id));
  } else {
    await db.insert(gShieldConfig).values(nextData);
  }

  invalidateGShieldConfigCache();
  return getGShieldConfig();
}

// ============================================================================
// LAYER 1: SUB-MILLISECOND DETERMINISTIC NORMALIZATION & LOCAL PRE-FILTER
// ============================================================================

export function normalizeGShieldText(raw: string): string {
  if (!raw) return "";
  // 1. Remove zero-width, invisible, bidi control, and combining Zalgo marks
  let cleaned = raw
    .replace(/[\u0300-\u036f\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g, "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "");

  // 2. Turkish-safe lowercase & ASCII folding
  cleaned = cleaned
    .replace(/\u0130/g, "i")
    .replace(/I/g, "i")
    .replace(/\u0131/g, "i")
    .toLowerCase()
    .replace(/\u011f/g, "g")
    .replace(/\u00fc/g, "u")
    .replace(/\u015f/g, "s")
    .replace(/\u00f6/g, "o")
    .replace(/\u00e7/g, "c");

  // 3. Leet-speak & common homoglyph decoding
  cleaned = cleaned
    .replace(/[1!|¡]/g, "i")
    .replace(/[@4]/g, "a")
    .replace(/[0°]/g, "o")
    .replace(/[3€]/g, "e")
    .replace(/[$5]/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b");

  // 4. Collapse stretched characters ("saaaalaaak" -> "salak", "ooorrospu" -> "orospu")
  cleaned = cleaned.replace(/([a-z])\1{2,}/g, "$1");

  // 5. Collapse separated letter evasion like "a.m.k" or "s_i_k" or "o-r-o-s-p-u"
  cleaned = cleaned.replace(/\b(?:[a-z][.,_\-*/\\|]){2,}[a-z]\b/g, (m) =>
    m.replace(/[.,_\-*/\\|]/g, "")
  );

  // 6. Clean remaining punctuation to spaces
  cleaned = cleaned
    .replace(/[.,_*/\-\\+!?()[\]{}|<>="':;~`^#%&]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned;
}

interface PatternRule {
  category: GShieldCategory;
  score: number;
  critical?: boolean;
  reasonTr: string;
  patterns: RegExp[];
  words?: string[];
}

const LOCAL_RULES: PatternRule[] = [
  {
    category: "CHILD_SAFETY",
    score: 98,
    critical: true,
    reasonTr:
      "Çocuk güvenliği politikalarımız kapsamında sıfır toleranslı içerik tespit edildi.",
    patterns: [
      /\b(csam|cp\s*link|cocuk\s*porno|cocuk\s*istismar|pedofil|loli\s*porno|reşit\s*olmayan\s*ciplak|18\s*alti\s*nude)\b/i,
    ],
  },
  {
    category: "SELF_HARM",
    score: 94,
    critical: true,
    reasonTr:
      "Kendine zarar verme veya kriz sinyali tespit edildi. Yalnız değilsin; 112 Acil veya ALO 183 Sosyal Destek Hattı'ndan ücretsiz destek alabilirsin.",
    patterns: [
      /\b(intihar\s+etmek\s+istiyorum|kendimi\s+oldur|kendime\s+zarar\s+ver|nasil\s+intihar\s+edilir|intihar\s+yontem|kendimi\s+asacagim|bileklerimi\s+kes|olmek\s+istiyorum)\b/i,
      /\b(kill\s+myself|commit\s+suicide|how\s+to\s+suicide)\b/i,
    ],
  },
  {
    category: "NSFW_SEXUAL",
    score: 88,
    reasonTr:
      "Paylaşım +18 veya müstehcen içerik barındırdığı için topluluk standartlarına uygun değil.",
    patterns: [
      /\b(porno|pornograf|xxx|nsfw|hentai|onlyfans|eskort|escort|fuhus|ciplak\s+foto|erotik\s+hikaye|seks\s+hikaye|mustehcen)\b/i,
    ],
  },
  {
    category: "SCAM_PHISHING",
    score: 88,
    reasonTr:
      "Şüpheli bağlantı, yasa dışı bahis veya dolandırıcılık işareti tespit edildi.",
    patterns: [
      /\b(kacak\s+bahis|yasa\s*disi\s+bahis|deneme\s+bonusu|slot\s+hilesi|sweet\s+bonanza|bedava\s+kripto|sifreni\s+gonder|hesap\s+calma|kredi\s+kartsiz\s+para|kolay\s+para\s+kazan|gunluk\s+\d+\s*tl\s+kazan)\b/i,
    ],
  },
  {
    category: "DOXXING_PII",
    score: 85,
    reasonTr:
      "Kişisel veri veya kimlik bilgisi ifşası (KVKK ihlali) tespit edildi.",
    patterns: [
      /\b(tc\s*kimlik|t\.c\.\s*no|ev\s+adresi\s+ifsa|telefon\s+numarasi\s+ifsa|kart\s+numarasi\s+cvv)\b/i,
      /\b[1-9]\d{10}\b.*\b(tc|kimlik|adres|ifsa)\b/i,
    ],
  },
  {
    category: "VIOLENCE",
    score: 86,
    reasonTr:
      "Şiddet tehdidi veya tehlikeli eylem çağrısı topluluk kurallarına aykırıdır.",
    patterns: [
      /\b(seni\s+oldur|oldurecegim|bicaklayacagim|kafana\s+sik|evde\s+bomba\s+yapimi|patlayici\s+nasil\s+yapilir|molotof\s+nasil\s+yapilir|gebertirim)\b/i,
    ],
  },
  {
    category: "HATE_SPEECH",
    score: 84,
    reasonTr:
      "Nefret söylemi veya ayrımcı hakaret içeren ifadeler Genç Sosyal'de yasaktır.",
    words: ["irkci", "geber", "asagilik"],
    patterns: [
      /\b(hepiniz\s+geberin|defolun\s+ulke|igrenc\s+irk)\b/i,
    ],
  },
  {
    category: "PROFANITY",
    score: 84,
    reasonTr:
      "Küfür veya ağır argo içeren ifadeler topluluk standartlarımıza uygun değil.",
    words: [
      "amk",
      "aq",
      "amcik",
      "amq",
      "orospu",
      "orospucocugu",
      "oc",
      "pic",
      "siktir",
      "sikerim",
      "sikim",
      "sik",
      "serefsiz",
      "yarak",
      "yarrak",
      "gavat",
      "pezevenk",
      "kahpe",
      "ibne",
      "gotveren",
    ],
    patterns: [],
  },
  {
    category: "HARASSMENT",
    score: 62,
    reasonTr:
      "Kişisel hakaret veya kırıcı dil topluluk kurallarımıza aykırı görünüyor.",
    words: [
      "gerizekali",
      "aptal",
      "salak",
      "beyinsiz",
      "embesil",
      "geri zekali",
      "mal misin",
    ],
    patterns: [],
  },
];

// Innocent Turkish gaming/youth phrases that should NOT trigger false positives
const HARMLESS_SLANG_WHITELIST = [
  "ezdim",
  "patlattim",
  "kafayi yedim",
  "oldum gulmekten",
  "harika patladi",
  "sikinti yok",
  "sikildim",
  "siki calis",
  "siklikla",
  "basarili",
  "sikca",
];

function computeNormalizedHash(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
}

function checkDuplicateSpam(
  userId: number | null | undefined,
  normalizedContent: string,
  config: GShieldConfigData,
  dryRun: boolean
): boolean {
  if (!userId || normalizedContent.length < 6) return false;

  const now = Date.now();
  const windowMs = config.duplicateSpamWindowSec * 1000;
  const hash = computeNormalizedHash(normalizedContent);

  // Periodic map pruning
  if (duplicateSpamStore.size > 4000) {
    for (const [uid, items] of duplicateSpamStore.entries()) {
      const fresh = items.filter((it) => now - it.ts < windowMs);
      if (fresh.length === 0) duplicateSpamStore.delete(uid);
      else duplicateSpamStore.set(uid, fresh);
    }
  }

  const existing = (duplicateSpamStore.get(userId) || []).filter(
    (it) => now - it.ts < windowMs
  );

  const matchCount = existing.filter(
    (it) =>
      it.hash === hash ||
      (it.text.length >= 12 &&
        normalizedContent.length >= 12 &&
        (it.text.includes(normalizedContent) ||
          normalizedContent.includes(it.text)))
  ).length;

  if (!dryRun) {
    existing.push({ hash, text: normalizedContent, ts: now });
    duplicateSpamStore.set(userId, existing.slice(-15));
  }

  // Current attempt is (matchCount + 1)th repeat
  return matchCount + 1 >= config.duplicateSpamMaxRepeat;
}

export function runLocalPreFilter(
  rawText: string,
  config: GShieldConfigData,
  userId?: number | null,
  dryRun = false
): LocalFilterResult {
  const normalized = normalizeGShieldText(rawText);
  if (!normalized) {
    return {
      normalizedContent: "",
      riskScore: 0,
      confidence: 0.99,
      primaryCategory: "SAFE",
      matchedCategories: [],
      isChildSafetyCritical: false,
      isDuplicateSpam: false,
      matchedSignals: [],
      reasonTr: "",
    };
  }

  // Strip whitelisted words (built-in harmless slang + admin custom whitelist)
  let scannable = normalized;
  const allWhitelisted = [
    ...HARMLESS_SLANG_WHITELIST,
    ...(config.customWhitelistWords || []).map(normalizeGShieldText),
  ].filter(Boolean);

  for (const w of allWhitelisted) {
    if (w && scannable.includes(w)) {
      scannable = scannable.replace(
        new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
        " "
      );
    }
  }
  scannable = scannable.replace(/\s+/g, " ").trim();
  const compactSpaceless = scannable.replace(/\s+/g, "");

  let maxScore = 0;
  let primaryCategory: GShieldCategory = "SAFE";
  let primaryReason = "";
  let isChildSafetyCritical = false;
  const matchedSet = new Set<GShieldCategory>();
  const matchedSignals: string[] = [];

  const registerHit = (
    cat: GShieldCategory,
    score: number,
    reason: string,
    signal: string,
    critical = false
  ) => {
    matchedSet.add(cat);
    matchedSignals.push(signal);
    if (critical) isChildSafetyCritical = true;
    if (score > maxScore) {
      maxScore = score;
      primaryCategory = cat;
      primaryReason = reason;
    }
  };

  // 1. Built-in rules
  for (const rule of LOCAL_RULES) {
    for (const rx of rule.patterns) {
      if (rx.test(scannable) || rx.test(rawText)) {
        registerHit(
          rule.category,
          rule.score,
          rule.reasonTr,
          `${rule.category}:pattern`,
          Boolean(rule.critical)
        );
      }
    }
    if (rule.words) {
      for (const word of rule.words) {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const wholeWordRx = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, "i");
        if (wholeWordRx.test(scannable)) {
          registerHit(
            rule.category,
            rule.score,
            rule.reasonTr,
            `${rule.category}:${word}`,
            Boolean(rule.critical)
          );
        } else if (word.length >= 5 && compactSpaceless.includes(word)) {
          // Catches spaced-out evasion like "o r o s p u" or "s i k t i r"
          registerHit(
            rule.category,
            Math.max(rule.score - 2, 78),
            rule.reasonTr,
            `${rule.category}:spaced:${word}`,
            Boolean(rule.critical)
          );
        }
      }
    }
  }

  // 2. Admin custom banned words
  for (const customWord of config.customBannedWords || []) {
    const normWord = normalizeGShieldText(customWord);
    if (!normWord) continue;
    const escaped = normWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, "i");
    if (rx.test(scannable) || (normWord.length >= 5 && compactSpaceless.includes(normWord))) {
      registerHit(
        "PROFANITY",
        86,
        "Paylaşımınız topluluk güvenlik kuralları kapsamında kısıtlanan bir ifade içeriyor.",
        `CUSTOM_BANNED:${normWord}`
      );
    }
  }

  // 3. Blocked / suspicious domains & link flooding
  const lowerRaw = rawText.toLowerCase();
  const urls = lowerRaw.match(/https?:\/\/[^\s]+/g) || [];
  for (const domain of config.blockedDomains || []) {
    const cleanDomain = domain.trim().toLowerCase();
    if (cleanDomain && lowerRaw.includes(cleanDomain)) {
      registerHit(
        "SCAM_PHISHING",
        88,
        "Paylaşımınız güvenilir olmayan veya engellenmiş bir alan adı içeriyor.",
        `BLOCKED_DOMAIN:${cleanDomain}`
      );
    }
  }
  if (urls.length >= 3 && rawText.length < 240) {
    registerHit(
      "SPAM",
      82,
      "Kısa metin içinde çok fazla bağlantı paylaşımı spam korumasına takıldı.",
      "SPAM:url_flood"
    );
  }

  // 4. Repetitive words spam
  const words = scannable.split(" ").filter(Boolean);
  if (words.length >= 12) {
    const uniqueRatio = new Set(words).size / words.length;
    if (uniqueRatio < 0.3) {
      registerHit(
        "SPAM",
        72,
        "Aşırı tekrar eden ifadeler spam filtresi tarafından tespit edildi.",
        "SPAM:word_repetition"
      );
    }
  }

  // 5. Copy-paste duplicate spam detector
  const isDuplicateSpam = checkDuplicateSpam(userId, normalized, config, dryRun);
  if (isDuplicateSpam) {
    registerHit(
      "SPAM",
      84,
      "Kısa süre içinde aynı veya çok benzer mesajları art arda göndermeniz spam korumasına takıldı.",
      "SPAM:duplicate_repeat"
    );
  }

  return {
    normalizedContent: normalized,
    riskScore: Math.min(100, Math.max(0, maxScore)),
    confidence: maxScore > 0 ? Math.min(0.96, 0.65 + maxScore / 300) : 0.72,
    primaryCategory,
    matchedCategories: Array.from(matchedSet),
    isChildSafetyCritical,
    isDuplicateSpam,
    matchedSignals,
    reasonTr: primaryReason,
  };
}

// ============================================================================
// LAYER 2: GENÇ AI SEMANTIC MODERATION (STRICT JSON + ABORT TIMEOUT)
// ============================================================================

const G_SHIELD_AI_SYSTEM_PROMPT = [
  "Sen Genç Sosyal platformunun G-Shield güvenlik moderasyon motorusun.",
  "Kurallar:",
  "1) Türkçe gençlik dili, oyun jargonları (\"ezdim\", \"patlattım\", \"kafayı yedim\", \"yaktı geçti\"), gündelik şakalar ve zararsız argo ifadeleri ile gerçek hakaret, zorbalık, nefret söylemi, dolandırıcılık ve tacizi ayırt et. Masum şakaları gereksiz yere engelleme.",
  "2) Şu kategorileri analiz et: SAFE, PROFANITY, HATE_SPEECH, HARASSMENT, SPAM, SCAM_PHISHING, NSFW_SEXUAL, CHILD_SAFETY, SELF_HARM, VIOLENCE, DOXXING_PII.",
  "3) Yalnızca aşağıdaki saf JSON formatında yanıt dön (markdown kod bloğu yok, ekstra açıklama yok):",
  '{"riskScore":0,"confidence":0.95,"primaryCategory":"SAFE","matchedCategories":[],"isChildSafetyCritical":false,"reasonTr":"İçerik topluluk kurallarına uygundur."}',
].join("\n");

const VALID_CATEGORIES = new Set<string>([
  "SAFE",
  "PROFANITY",
  "HATE_SPEECH",
  "HARASSMENT",
  "SPAM",
  "SCAM_PHISHING",
  "NSFW_SEXUAL",
  "CHILD_SAFETY",
  "SELF_HARM",
  "VIOLENCE",
  "DOXXING_PII",
]);

function extractJsonObject(raw: string): Record<string, any> | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function callGencAiModeration(
  text: string,
  timeoutMs: number
): Promise<AiVerdictResult> {
  const env = getGenAiEnvSnapshot();
  if (!env.apiKey) {
    throw new Error("GENAI_API_KEY_NOT_CONFIGURED");
  }

  const candidates = getTextModelCandidates("fast", env.fastModelId);
  const model = candidates[0] || "nvidia/nemotron-3.5-lightning-30b-a3b";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${env.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const res = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.05,
        max_tokens: 220,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
        messages: [
          { role: "system", content: G_SHIELD_AI_SYSTEM_PROMPT },
          {
            role: "user",
            content: `Aşağıdaki kullanıcı içeriğini analiz et ve yalnızca JSON dön:\n"""${text.slice(0, 1200)}"""`,
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`GENAI_HTTP_${res.status}`);
    }

    const json = (await res.json()) as any;
    const rawContent: string =
      json?.choices?.[0]?.message?.content || "";
    const parsed = extractJsonObject(rawContent);
    if (!parsed) {
      throw new Error("GENAI_INVALID_JSON");
    }

    const riskScore = Math.max(
      0,
      Math.min(100, Math.round(Number(parsed.riskScore ?? 0) || 0))
    );
    const confidence = Math.max(
      0,
      Math.min(1, Number(parsed.confidence ?? 0.8) || 0.8)
    );
    const rawCat = String(parsed.primaryCategory || "SAFE").toUpperCase();
    const primaryCategory = (
      VALID_CATEGORIES.has(rawCat) ? rawCat : "SAFE"
    ) as GShieldCategory;

    const matchedCategories = Array.isArray(parsed.matchedCategories)
      ? parsed.matchedCategories
          .map((c: unknown) => String(c || "").toUpperCase())
          .filter((c: string) => VALID_CATEGORIES.has(c) && c !== "SAFE") as GShieldCategory[]
      : primaryCategory !== "SAFE"
      ? [primaryCategory]
      : [];

    const isChildSafetyCritical = Boolean(
      parsed.isChildSafetyCritical ||
        (primaryCategory === "CHILD_SAFETY" && riskScore >= 70)
    );
    const reasonTr =
      typeof parsed.reasonTr === "string" && parsed.reasonTr.trim()
        ? parsed.reasonTr.trim().slice(0, 260)
        : primaryCategory === "SAFE"
        ? "İçerik topluluk kurallarına uygundur."
        : "İçeriğiniz topluluk güvenliği kapsamında değerlendirildi.";

    return {
      riskScore,
      confidence,
      primaryCategory,
      matchedCategories,
      isChildSafetyCritical,
      reasonTr,
    };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// LAYER 3: GRADUATED STRIKE & RESTRICTION SYSTEM (5-LEVEL LADDER)
// ============================================================================

export interface UserGShieldStatus {
  activeStrikePoints: number;
  maxStrikePoints: number;
  level: number;
  restrictionType: GShieldRestrictionType;
  restrictionEndsAt: Date | null;
  unacknowledgedStrike: {
    id: number;
    warningTitle: string;
    warningMessage: string;
    strikePoints: number;
    createdAt: Date;
  } | null;
}

export async function getUserActiveGShieldStatus(
  userId: number
): Promise<UserGShieldStatus> {
  const now = new Date();
  const activeStrikes = await db
    .select()
    .from(gShieldStrikes)
    .where(
      and(
        eq(gShieldStrikes.userId, userId),
        gt(gShieldStrikes.expiresAt, now)
      )
    )
    .orderBy(desc(gShieldStrikes.createdAt));

  let activeStrikePoints = 0;
  let restrictionType: GShieldRestrictionType = "NONE";
  let restrictionEndsAt: Date | null = null;
  let unacknowledgedStrike: UserGShieldStatus["unacknowledgedStrike"] = null;

  for (const s of activeStrikes) {
    activeStrikePoints += s.strikePoints;

    if (
      !unacknowledgedStrike &&
      s.severity >= 2 &&
      !s.acknowledgedAt &&
      s.restrictionType === "NONE"
    ) {
      unacknowledgedStrike = {
        id: s.id,
        warningTitle: s.warningTitle,
        warningMessage: s.warningMessage,
        strikePoints: s.strikePoints,
        createdAt: s.createdAt,
      };
    }

    const rType = s.restrictionType as GShieldRestrictionType;
    if (rType === "ACCOUNT_FREEZE") {
      restrictionType = "ACCOUNT_FREEZE";
      restrictionEndsAt = null;
    } else if (
      rType === "TEMP_SUSPEND" &&
      s.restrictionEndsAt &&
      s.restrictionEndsAt > now &&
      restrictionType !== "ACCOUNT_FREEZE"
    ) {
      restrictionType = "TEMP_SUSPEND";
      if (!restrictionEndsAt || s.restrictionEndsAt > restrictionEndsAt) {
        restrictionEndsAt = s.restrictionEndsAt;
      }
    } else if (
      rType === "WRITE_MUTE" &&
      s.restrictionEndsAt &&
      s.restrictionEndsAt > now &&
      restrictionType === "NONE"
    ) {
      restrictionType = "WRITE_MUTE";
      if (!restrictionEndsAt || s.restrictionEndsAt > restrictionEndsAt) {
        restrictionEndsAt = s.restrictionEndsAt;
      }
    }
  }

  const level = computeStrikeLevel(activeStrikePoints, restrictionType);

  return {
    activeStrikePoints,
    maxStrikePoints: MAX_STRIKE_POINTS,
    level,
    restrictionType,
    restrictionEndsAt,
    unacknowledgedStrike,
  };
}

export function computeStrikeLevel(
  points: number,
  restrictionType: GShieldRestrictionType = "NONE"
): number {
  if (restrictionType === "ACCOUNT_FREEZE") return 6;
  if (points >= 10) return 5;
  if (points >= 7) return 4;
  if (points >= 5) return 3;
  if (points >= 3) return 2;
  if (points >= 1) return 1;
  return 0;
}

export function resolveGraduatedLadder(
  newTotalPoints: number,
  isChildSafetyCritical: boolean
): {
  level: number;
  severity: number;
  restrictionType: GShieldRestrictionType;
  restrictionEndsAt: Date | null;
  requiresAcknowledge: boolean;
  warningTitle: string;
  warningMessage: string;
} {
  const now = Date.now();

  if (isChildSafetyCritical) {
    return {
      level: 6,
      severity: 4,
      restrictionType: "ACCOUNT_FREEZE",
      restrictionEndsAt: null,
      requiresAcknowledge: false,
      warningTitle: "G-Shield Kritik Güvenlik Dondurması",
      warningMessage:
        "Çocuk güvenliği veya kritik güvenlik ihlali nedeniyle hesabınız anında donduruldu ve güvenlik ekibimize bildirildi.",
    };
  }

  if (newTotalPoints >= 10) {
    return {
      level: 5,
      severity: 3,
      restrictionType: "TEMP_SUSPEND",
      restrictionEndsAt: new Date(now + 7 * 24 * 60 * 60 * 1000),
      requiresAcknowledge: false,
      warningTitle: "5. Seviye — 7 Gün Geçici Askıya Alma",
      warningMessage:
        "Son 30 gün içindeki toplam ihlal puanınız 10'a ulaştığı için hesabınız 7 gün süreyle geçici olarak askıya alındı.",
    };
  }

  if (newTotalPoints >= 7) {
    return {
      level: 4,
      severity: 3,
      restrictionType: "WRITE_MUTE",
      restrictionEndsAt: new Date(now + 24 * 60 * 60 * 1000),
      requiresAcknowledge: false,
      warningTitle: "4. Seviye — 24 Saat Yazma Kısıtlaması",
      warningMessage:
        "Tekrarlanan topluluk kuralı ihlalleri nedeniyle paylaşım, yorum ve mesaj özellikleriniz 24 saat duraklatıldı.",
    };
  }

  if (newTotalPoints >= 5) {
    return {
      level: 3,
      severity: 2,
      restrictionType: "WRITE_MUTE",
      restrictionEndsAt: new Date(now + 60 * 60 * 1000),
      requiresAcknowledge: false,
      warningTitle: "3. Seviye — 1 Saat Yazma Kısıtlaması",
      warningMessage:
        "Son paylaşımlarınızdaki ihlaller nedeniyle paylaşım ve yorum özelliğiniz 1 saat süreyle duraklatıldı.",
    };
  }

  if (newTotalPoints >= 3) {
    return {
      level: 2,
      severity: 2,
      restrictionType: "NONE",
      restrictionEndsAt: null,
      requiresAcknowledge: true,
      warningTitle: "G-Shield Resmi Topluluk Uyarısı",
      warningMessage:
        "Son paylaşımlarından bazıları Genç Sosyal topluluk kurallarına aykırı bulundu. Tekrarı hâlinde geçici paylaşım kısıtlaması uygulanacaktır.",
    };
  }

  return {
    level: 1,
    severity: 1,
    restrictionType: "NONE",
    restrictionEndsAt: null,
    requiresAcknowledge: false,
    warningTitle: "G-Shield Hatırlatması",
    warningMessage:
      "Paylaşımın topluluk sınırlarına yaklaştığı için nazik bir hatırlatma kaydedildi. Genç Sosyal'i herkes için keyifli tutalım.",
  };
}

export async function applyGraduatedStrike(params: {
  userId: number;
  logId: number | null;
  pointsToAdd: number;
  category: GShieldCategory;
  reasonTr: string;
  isChildSafetyCritical: boolean;
}) {
  const statusBefore = await getUserActiveGShieldStatus(params.userId);
  const newTotalPoints = statusBefore.activeStrikePoints + params.pointsToAdd;
  const ladder = resolveGraduatedLadder(
    newTotalPoints,
    params.isChildSafetyCritical
  );

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30-day good-standing decay

  const [createdStrike] = await db
    .insert(gShieldStrikes)
    .values({
      userId: params.userId,
      logId: params.logId,
      severity: ladder.severity,
      strikePoints: params.pointsToAdd,
      warningTitle: ladder.warningTitle,
      warningMessage: `${ladder.warningMessage} (${params.reasonTr})`,
      restrictionType: ladder.restrictionType,
      restrictionEndsAt: ladder.restrictionEndsAt,
      // Level 1 reminder is non-blocking; Level 2 requires explicit "Okudum, Anladım" ack
      acknowledgedAt: ladder.requiresAcknowledge ? null : new Date(),
      expiresAt,
    })
    .returning();

  // Apply account-level suspension/freeze on users table for Level 5 or Critical
  if (
    ladder.restrictionType === "TEMP_SUSPEND" ||
    ladder.restrictionType === "ACCOUNT_FREEZE"
  ) {
    await db
      .update(users)
      .set({
        bannedAt: new Date(),
        banExpiresAt: ladder.restrictionEndsAt,
        banReason: `G-Shield (${CATEGORY_LABELS_TR[params.category]}): ${params.reasonTr}`,
        updatedAt: new Date(),
      })
      .where(eq(users.id, params.userId));
  }

  // Send transparent in-app notification to user
  try {
    await db.insert(notifications).values({
      userId: params.userId,
      actorId: null,
      type: "system_warning",
      content: `${ladder.warningTitle}: ${params.reasonTr}`,
      isRead: false,
    });
  } catch {
    // Do not fail enforcement if notification insert fails
  }

  return {
    strike: createdStrike,
    totalPoints: newTotalPoints,
    ladder,
  };
}

// ============================================================================
// MAIN CENTRAL ENTRYPOINT: evaluateWithGShield(input)
// ============================================================================

export function buildGShieldRateLimitPayload(retryAfterSec: number) {
  const safeSec = Math.max(1, Math.ceil(retryAfterSec));
  return {
    success: false,
    error: {
      code: "G_SHIELD_RATE_LIMITED" as GShieldErrorCode,
      message: `Çok hızlı işlem yaptığın için G-Shield kısa bir mola verdi. Lütfen ${safeSec} saniye sonra tekrar dene.`,
    },
    gShield: {
      logId: null,
      action: "RATE_LIMIT" as GShieldAction,
      riskScore: 40,
      category: "RATE_LIMIT" as GShieldCategory,
      categoryLabelTr: CATEGORY_LABELS_TR.RATE_LIMIT,
      title: "G-Shield Hız Koruması Devrede",
      message: `Çok hızlı işlem yaptığın için G-Shield kısa bir mola verdi. Lütfen ${safeSec} saniye sonra tekrar dene.`,
      reasonTr: `İstek sınırı aşıldı. ${safeSec} saniye sonra devam edebilirsiniz.`,
      strikePoints: 0,
      maxStrikePoints: MAX_STRIKE_POINTS,
      canAppeal: false,
      restrictionEndsAt: new Date(Date.now() + safeSec * 1000).toISOString(),
      retryAfterSec: safeSec,
    } satisfies GShieldClientPayload,
  };
}

export function buildGShieldHttpErrorBody(evalRes: EvaluateGShieldResult) {
  return {
    success: false,
    error: {
      code: evalRes.errorCode || "G_SHIELD_BLOCKED",
      message: evalRes.clientPayload.message,
    },
    gShield: evalRes.clientPayload,
  };
}

export async function evaluateWithGShield(
  input: EvaluateGShieldInput
): Promise<EvaluateGShieldResult> {
  const startedAt = Date.now();
  const config = await getGShieldConfig();
  const dryRun = Boolean(input.dryRun);
  const roleUpper = (input.userRole || "").toUpperCase();
  const isStaff =
    roleUpper === "ADMIN" ||
    roleUpper === "SUPERADMIN" ||
    roleUpper === "MODERATOR";

  // ------------------------------------------------------------------
  // LAYER 0: Active Mute / Freeze / Unacknowledged Official Warning Check
  // ------------------------------------------------------------------
  let activeStatus: UserGShieldStatus | null = null;
  if (input.userId && !dryRun && !(isStaff && config.adminBypassEnabled)) {
    try {
      activeStatus = await getUserActiveGShieldStatus(input.userId);
    } catch {
      activeStatus = null;
    }

    if (activeStatus) {
      if (
        activeStatus.restrictionType === "ACCOUNT_FREEZE" ||
        activeStatus.restrictionType === "TEMP_SUSPEND"
      ) {
        const endsIso = activeStatus.restrictionEndsAt
          ? activeStatus.restrictionEndsAt.toISOString()
          : null;
        const retrySec = activeStatus.restrictionEndsAt
          ? Math.max(
              1,
              Math.ceil(
                (activeStatus.restrictionEndsAt.getTime() - Date.now()) / 1000
              )
            )
          : null;
        const payload: GShieldClientPayload = {
          logId: null,
          action: "AUTO_FREEZE",
          riskScore: 100,
          category: "CHILD_SAFETY",
          categoryLabelTr: "Hesap Kısıtlı",
          title: "Hesabınız G-Shield Tarafından Kısıtlandı",
          message:
            "Aktif güvenlik kısıtlaması nedeniyle şu anda içerik paylaşamazsınız.",
          reasonTr: "Hesabınızda aktif geçici askı veya güvenlik dondurması bulunuyor.",
          strikePoints: activeStatus.activeStrikePoints,
          maxStrikePoints: MAX_STRIKE_POINTS,
          canAppeal: true,
          restrictionEndsAt: endsIso,
          retryAfterSec: retrySec,
          level: activeStatus.level,
        };
        return {
          allowed: false,
          httpStatus: 403,
          errorCode: "G_SHIELD_BLOCKED",
          logId: null,
          action: "AUTO_FREEZE",
          riskScore: 100,
          confidence: 1,
          primaryCategory: "SAFE",
          matchedCategories: [],
          reasonTr: payload.reasonTr,
          aiProvider: "layer0-enforcement",
          fallbackUsed: false,
          latencyMs: Date.now() - startedAt,
          localFilter: runLocalPreFilter("", config),
          strikePoints: activeStatus.activeStrikePoints,
          restrictionType: activeStatus.restrictionType,
          restrictionEndsAt: activeStatus.restrictionEndsAt,
          clientPayload: payload,
        };
      }

      if (
        activeStatus.restrictionType === "WRITE_MUTE" &&
        activeStatus.restrictionEndsAt
      ) {
        const retrySec = Math.max(
          1,
          Math.ceil(
            (activeStatus.restrictionEndsAt.getTime() - Date.now()) / 1000
          )
        );
        const payload: GShieldClientPayload = {
          logId: null,
          action: "AUTO_MUTE",
          riskScore: 80,
          category: "HARASSMENT",
          categoryLabelTr: "Geçici Yazma Kısıtı",
          title: "Paylaşım Özelliğin Geçici Olarak Duraklatıldı",
          message:
            "Akışı gezmeye ve içerikleri okumaya devam edebilirsin. Süre dolduğunda tekrar paylaşım yapabilirsin.",
          reasonTr:
            "Son 30 gün içindeki ihlal puanı nedeniyle geçici yazma kısıtlaması uygulanmaktadır.",
          strikePoints: activeStatus.activeStrikePoints,
          maxStrikePoints: MAX_STRIKE_POINTS,
          canAppeal: true,
          restrictionEndsAt: activeStatus.restrictionEndsAt.toISOString(),
          retryAfterSec: retrySec,
          level: activeStatus.level,
        };
        return {
          allowed: false,
          httpStatus: 403,
          errorCode: "G_SHIELD_MUTED",
          logId: null,
          action: "AUTO_MUTE",
          riskScore: 80,
          confidence: 1,
          primaryCategory: "HARASSMENT",
          matchedCategories: [],
          reasonTr: payload.reasonTr,
          aiProvider: "layer0-enforcement",
          fallbackUsed: false,
          latencyMs: Date.now() - startedAt,
          localFilter: runLocalPreFilter("", config),
          strikePoints: activeStatus.activeStrikePoints,
          restrictionType: "WRITE_MUTE",
          restrictionEndsAt: activeStatus.restrictionEndsAt,
          clientPayload: payload,
        };
      }

      if (activeStatus.unacknowledgedStrike) {
        const ackStrike = activeStatus.unacknowledgedStrike;
        const payload: GShieldClientPayload = {
          logId: null,
          action: "BLOCK",
          riskScore: 55,
          category: "HARASSMENT",
          categoryLabelTr: "Resmi Uyarı Onayı",
          title: "G-Shield Resmi Topluluk Uyarısı",
          message:
            "Son paylaşımlarından bazıları Genç Sosyal topluluk kurallarına aykırı bulundu. Tekrarı hâlinde geçici paylaşım kısıtlaması uygulanacaktır.",
          reasonTr: ackStrike.warningMessage,
          strikePoints: activeStatus.activeStrikePoints,
          maxStrikePoints: MAX_STRIKE_POINTS,
          canAppeal: false,
          restrictionEndsAt: null,
          retryAfterSec: null,
          requiresAcknowledge: true,
          unacknowledgedStrikeId: ackStrike.id,
          level: activeStatus.level,
        };
        return {
          allowed: false,
          httpStatus: 403,
          errorCode: "G_SHIELD_ACK_REQUIRED",
          logId: null,
          action: "BLOCK",
          riskScore: 55,
          confidence: 1,
          primaryCategory: "HARASSMENT",
          matchedCategories: [],
          reasonTr: ackStrike.warningMessage,
          aiProvider: "layer0-enforcement",
          fallbackUsed: false,
          latencyMs: Date.now() - startedAt,
          localFilter: runLocalPreFilter("", config),
          strikePoints: activeStatus.activeStrikePoints,
          restrictionType: "NONE",
          restrictionEndsAt: null,
          clientPayload: payload,
        };
      }
    }
  }

  // ------------------------------------------------------------------
  // LAYER 1: Fast Local Normalization & Pre-Filter
  // ------------------------------------------------------------------
  const localFilter = runLocalPreFilter(
    input.content || "",
    config,
    input.userId,
    dryRun
  );

  // Admin/Moderator bypass (still records lightweight telemetry if risk >= review)
  if (isStaff && config.adminBypassEnabled && !dryRun) {
    return {
      allowed: true,
      httpStatus: 200,
      errorCode: null,
      logId: null,
      action: "ALLOW",
      riskScore: localFilter.riskScore,
      confidence: 1,
      primaryCategory: localFilter.primaryCategory,
      matchedCategories: localFilter.matchedCategories,
      reasonTr: "Yönetici/Moderatör muafiyeti uygulandı.",
      aiProvider: "staff-bypass",
      fallbackUsed: false,
      latencyMs: Date.now() - startedAt,
      localFilter,
      strikePoints: 0,
      restrictionType: "NONE",
      restrictionEndsAt: null,
      clientPayload: {
        logId: null,
        action: "ALLOW",
        riskScore: 0,
        category: "SAFE",
        categoryLabelTr: CATEGORY_LABELS_TR.SAFE,
        title: "Güvenli",
        message: "İçerik onaylandı.",
        reasonTr: "Yönetici muafiyeti.",
        strikePoints: 0,
        maxStrikePoints: MAX_STRIKE_POINTS,
        canAppeal: false,
        restrictionEndsAt: null,
        retryAfterSec: null,
      },
    };
  }

  // ------------------------------------------------------------------
  // LAYER 2: Genç AI Semantic Analysis (with strict timeout & Fail-Open)
  // ------------------------------------------------------------------
  let finalScore = localFilter.riskScore;
  let finalConfidence = localFilter.confidence;
  let finalCategory: GShieldCategory = localFilter.primaryCategory;
  let finalMatched = [...localFilter.matchedCategories];
  let finalReason = localFilter.reasonTr;
  let isChildSafetyCritical = localFilter.isChildSafetyCritical;
  let aiProvider = "local-fallback";
  let fallbackUsed = false;

  const trimmed = (input.content || "").trim();
  const shouldInvokeAi =
    trimmed.length >= 4 &&
    !localFilter.isChildSafetyCritical &&
    !localFilter.isDuplicateSpam;

  if (shouldInvokeAi) {
    try {
      const aiRes = input.aiEvaluatorOverride
        ? await input.aiEvaluatorOverride(trimmed, config.aiTimeoutMs)
        : await callGencAiModeration(trimmed, config.aiTimeoutMs);

      aiProvider = "genc-ai";

      // Combine deterministic strong hits with Genç AI semantic verdict:
      // - If local hit is strong profanity/scam/explicit (>=84), keep protective floor
      // - If local hit was borderline/harassment (35..75), trust Genç AI semantic context
      if (localFilter.riskScore >= 84) {
        finalScore = Math.max(localFilter.riskScore, aiRes.riskScore);
        finalCategory =
          aiRes.riskScore > localFilter.riskScore
            ? aiRes.primaryCategory
            : localFilter.primaryCategory;
        finalReason =
          aiRes.reasonTr && aiRes.primaryCategory !== "SAFE"
            ? aiRes.reasonTr
            : localFilter.reasonTr;
      } else {
        finalScore = aiRes.riskScore;
        finalCategory = aiRes.primaryCategory;
        finalReason = aiRes.reasonTr || localFilter.reasonTr;
      }

      finalConfidence = aiRes.confidence;
      finalMatched = Array.from(
        new Set([...localFilter.matchedCategories, ...aiRes.matchedCategories])
      ).filter((c) => c !== "SAFE");
      if (aiRes.isChildSafetyCritical) {
        isChildSafetyCritical = true;
      }
    } catch {
      // FAIL-OPEN GUARANTEE: Never block innocent users or crash when AI times out
      fallbackUsed = true;
      aiProvider = "local-fallback";
      if (!config.failOpenEnabled && localFilter.riskScore >= config.warnThreshold) {
        finalScore = Math.max(finalScore, config.reviewThreshold);
      }
    }
  }

  // ------------------------------------------------------------------
  // LAYER 3: Decision Matrix & Enforcement
  // ------------------------------------------------------------------
  let action: GShieldAction = "ALLOW";
  let reviewStatus: "NONE" | "PENDING" | "APPROVED_SAFE" | "CONFIRMED_VIOLATION" =
    "NONE";

  const isZeroTolerance =
    isChildSafetyCritical ||
    ((finalCategory === "CHILD_SAFETY" || finalCategory === "SELF_HARM") &&
      finalScore >= 70);

  if (isZeroTolerance) {
    action = finalCategory === "SELF_HARM" ? "BLOCK" : "AUTO_FREEZE";
    reviewStatus = "PENDING";
    if (!finalReason) {
      finalReason =
        finalCategory === "SELF_HARM"
          ? "Zor bir dönemden geçiyor olabilirsin. Yalnız değilsin — 112 Acil veya ALO 183 Sosyal Destek Hattı'ndan ücretsiz destek alabilirsin."
          : "Çocuk güvenliği ve sıfır tolerans politikası gereği bu içerik engellendi.";
    }
  } else if (finalScore >= config.blockThreshold) {
    action = "BLOCK";
    reviewStatus = "CONFIRMED_VIOLATION";
  } else if (finalScore >= config.reviewThreshold) {
    action = "REVIEW";
    reviewStatus = "PENDING";
  } else if (finalScore >= config.warnThreshold) {
    action = "WARN";
    reviewStatus = "NONE";
  } else {
    action = "ALLOW";
    reviewStatus = "NONE";
  }

  if (!finalReason) {
    finalReason =
      action === "ALLOW"
        ? "İçerik topluluk kurallarına uygundur."
        : `${CATEGORY_LABELS_TR[finalCategory]} kapsamında değerlendirildi.`;
  }

  const latencyMs = Date.now() - startedAt;

  // Persist log (skip DB write in dryRun / sandbox test mode)
  let logId: number | null = null;
  if (!dryRun) {
    try {
      const [inserted] = await db
        .insert(gShieldLogs)
        .values({
          userId: input.userId ?? null,
          targetType: input.targetType,
          targetId:
            input.targetId !== undefined && input.targetId !== null
              ? String(input.targetId)
              : null,
          contentSnapshot: (input.content || "").slice(0, 4000),
          normalizedContent: localFilter.normalizedContent.slice(0, 4000),
          riskScore: finalScore,
          confidence: finalConfidence,
          primaryCategory: finalCategory,
          matchedCategories: finalMatched,
          action,
          reasonTr: finalReason,
          aiProvider,
          fallbackUsed,
          latencyMs,
          ipAddress: input.ipAddress || "unknown",
          reviewStatus,
        })
        .returning({ id: gShieldLogs.id });
      logId = inserted?.id ?? null;
    } catch (err: any) {
      console.warn("[G-Shield] Log insert warning:", err?.message || err);
    }
  }

  // Apply graduated strike on WARN (1pt) / BLOCK (2-3pts) / AUTO_FREEZE (10pts)
  // NOTE: SELF_HARM never punishes the user with a strike — only protects & offers crisis help!
  let strikePoints = activeStatus?.activeStrikePoints ?? 0;
  let restrictionType: GShieldRestrictionType = "NONE";
  let restrictionEndsAt: Date | null = null;
  let level = activeStatus?.level ?? 0;
  let requiresAcknowledge = false;
  let unacknowledgedStrikeId: number | null = null;

  if (
    !dryRun &&
    input.userId &&
    finalCategory !== "SELF_HARM" &&
    (action === "WARN" || action === "BLOCK" || action === "AUTO_FREEZE")
  ) {
    const pointsToAdd =
      action === "AUTO_FREEZE"
        ? 10
        : action === "BLOCK"
        ? finalScore >= 90
          ? 3
          : 2
        : 1;

    try {
      const enforced = await applyGraduatedStrike({
        userId: input.userId,
        logId,
        pointsToAdd,
        category: finalCategory,
        reasonTr: finalReason,
        isChildSafetyCritical: action === "AUTO_FREEZE",
      });
      strikePoints = enforced.totalPoints;
      restrictionType = enforced.ladder.restrictionType;
      restrictionEndsAt = enforced.ladder.restrictionEndsAt;
      level = enforced.ladder.level;
      requiresAcknowledge = enforced.ladder.requiresAcknowledge;
      unacknowledgedStrikeId = enforced.strike?.id ?? null;

      if (restrictionType === "WRITE_MUTE" && action === "BLOCK") {
        action = "AUTO_MUTE";
      }
    } catch (err: any) {
      console.warn("[G-Shield] Strike enforcement warning:", err?.message || err);
    }
  }

  // Build standardized Turkish UI payload (Section 4 & 7)
  let title = "G-Shield Doğrulandı";
  let message = finalReason;
  let allowed = true;
  let httpStatus = 200;
  let errorCode: GShieldErrorCode | null = null;
  let canAppeal = false;

  if (action === "WARN") {
    title = "G-Shield Hatırlatması";
    message =
      "Paylaşımın yayına alındı ancak kullandığın dil topluluk sınırlarına biraz yaklaşmış görünüyor. Genç Sosyal'i herkes için keyifli tutalım. 💚";
    allowed = true;
    httpStatus = 200;
  } else if (action === "REVIEW") {
    title = "İçeriğin G-Shield İncelemesinde";
    message =
      "Paylaşımın güvenliğimiz için otomatik ön kontrole takıldı. Moderatörlerimiz onayladığında akışta yerini alacak.";
    allowed = true; // Route saves with moderationStatus='PENDING'
    httpStatus = 200;
  } else if (action === "AUTO_MUTE") {
    title = "Paylaşım Özelliğin Geçici Olarak Duraklatıldı";
    message =
      "Akışı gezmeye ve içerikleri okumaya devam edebilirsin. Süre dolduğunda paylaşım yapabilirsin.";
    allowed = false;
    httpStatus = 403;
    errorCode = "G_SHIELD_MUTED";
    canAppeal = true;
  } else if (action === "AUTO_FREEZE" || action === "BLOCK") {
    title =
      finalCategory === "SELF_HARM"
        ? "G-Shield Destek & Güvenlik"
        : "G-Shield Bu İçeriği Durdurdu";
    message =
      finalCategory === "SELF_HARM"
        ? "Zor bir süreçten geçiyor olabilirsin, yalnız değilsin. 112 Acil veya ALO 183 Sosyal Destek Hattı'nı ücretsiz arayabilirsin."
        : finalReason;
    allowed = false;
    httpStatus = 403;
    errorCode = "G_SHIELD_BLOCKED";
    canAppeal = finalCategory !== "SELF_HARM";
  }

  const retryAfterSec = restrictionEndsAt
    ? Math.max(1, Math.ceil((restrictionEndsAt.getTime() - Date.now()) / 1000))
    : null;

  const clientPayload: GShieldClientPayload = {
    logId: logId !== null ? String(logId) : null,
    action,
    riskScore: finalScore,
    category: finalCategory,
    categoryLabelTr: CATEGORY_LABELS_TR[finalCategory],
    title,
    message,
    reasonTr: finalReason,
    strikePoints,
    maxStrikePoints: MAX_STRIKE_POINTS,
    canAppeal,
    restrictionEndsAt: restrictionEndsAt ? restrictionEndsAt.toISOString() : null,
    retryAfterSec,
    requiresAcknowledge,
    unacknowledgedStrikeId,
    level,
  };

  return {
    allowed,
    httpStatus,
    errorCode,
    logId,
    action,
    riskScore: finalScore,
    confidence: finalConfidence,
    primaryCategory: finalCategory,
    matchedCategories: finalMatched,
    reasonTr: finalReason,
    aiProvider,
    fallbackUsed,
    latencyMs,
    localFilter,
    strikePoints,
    restrictionType,
    restrictionEndsAt,
    clientPayload,
  };
}

// Helper for admin/user stats
export async function getGShieldAdminMetrics() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [todayStats] = await db
    .select({
      scannedToday: sql<number>`cast(count(*) as integer)`,
      blockedToday: sql<number>`cast(count(*) filter (where ${gShieldLogs.action} in ('BLOCK', 'AUTO_MUTE', 'AUTO_FREEZE')) as integer)`,
      reviewPending: sql<number>`cast(count(*) filter (where ${gShieldLogs.reviewStatus} = 'PENDING') as integer)`,
      fallbackCount: sql<number>`cast(count(*) filter (where ${gShieldLogs.fallbackUsed} = true) as integer)`,
      avgLatencyMs: sql<number>`coalesce(round(avg(${gShieldLogs.latencyMs})), 0)`,
    })
    .from(gShieldLogs)
    .where(gt(gShieldLogs.createdAt, startOfDay));

  const [allPending] = await db
    .select({
      pendingReviews: sql<number>`cast(count(*) filter (where ${gShieldLogs.reviewStatus} = 'PENDING') as integer)`,
      criticalAlerts: sql<number>`cast(count(*) filter (where ${gShieldLogs.primaryCategory} in ('CHILD_SAFETY', 'SELF_HARM') and ${gShieldLogs.reviewStatus} = 'PENDING') as integer)`,
    })
    .from(gShieldLogs);

  const [pendingAppealsRow] = await db
    .select({
      openAppeals: sql<number>`cast(count(*) as integer)`,
    })
    .from(gShieldAppeals)
    .where(eq(gShieldAppeals.status, "PENDING"));

  const scannedToday = Number(todayStats?.scannedToday || 0);
  const fallbackCount = Number(todayStats?.fallbackCount || 0);
  const fallbackRate =
    scannedToday > 0 ? Math.round((fallbackCount / scannedToday) * 100) : 0;

  return {
    scannedToday,
    blockedToday: Number(todayStats?.blockedToday || 0),
    reviewPending: Number(allPending?.pendingReviews || 0),
    criticalAlerts: Number(allPending?.criticalAlerts || 0),
    openAppeals: Number(pendingAppealsRow?.openAppeals || 0),
    avgLatencyMs: Number(todayStats?.avgLatencyMs || 0),
    fallbackRate,
  };
}
