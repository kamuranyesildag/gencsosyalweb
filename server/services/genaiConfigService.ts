import { eq } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import { systemSettings } from "../../src/db/schema.js";

export type GenAiProfile = "fast" | "advanced";
export type GenAiServiceStatus = "enabled" | "maintenance" | "disabled";

export const CURRENT_GENAI_TOUR_VERSION = 1;
export const GENAI_ADMIN_CONFIG_KEY = "genai_admin_config";

export const DEFAULT_NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const DEFAULT_NVIDIA_FAST_MODEL_ID = "meta/llama-4-scout-17b-16e-instruct";
export const DEFAULT_NVIDIA_ADVANCED_MODEL_ID = "meta/llama-4-maverick-17b-128e-instruct";

/**
 * Internal server-only alias registry.
 * Maps public user-facing profile enums ("fast" | "advanced") to internal
 * alias names and server environment variables for NVIDIA NIM API.
 * NEVER expose internal alias names or provider model IDs to clients.
 */
const INTERNAL_PROFILE_ENV_MAP: Record<
  GenAiProfile,
  { internalAlias: string; envVarName: string }
> = {
  fast: {
    internalAlias: "Huwen 1.1",
    envVarName: "GENAI_HUWEN_11_MODEL_ID",
  },
  advanced: {
    internalAlias: "Huwen 1.9",
    envVarName: "GENAI_HUWEN_19_MODEL_ID",
  },
};

const FORBIDDEN_PLACEHOLDER_PATTERNS = [
  /^huwen[\s_-]*1\.?1$/i,
  /^huwen[\s_-]*1\.?9$/i,
  /^<.*>$/,
  /^change_me/i,
  /^placeholder/i,
  /^your[_-]?model/i,
  /^none$/i,
  /^null$/i,
  /^undefined$/i,
];

export interface GenAiAdminRuntimeConfig {
  status: GenAiServiceStatus;
  fastEnabled: boolean;
  advancedEnabled: boolean;
  defaultProfile: GenAiProfile;
  dailyLimit: number;
  perMinuteLimit: number;
  fastCostWeight: number;
  advancedCostWeight: number;
  maxInputChars: number;
  maxOutputTokens: number;
  requestTimeoutMs: number;
  maxConcurrentPerUser: number;
  maintenanceMessage: string;
  customErrorMessage: string;
}

export interface GenAiEnvSnapshot {
  apiKey: string;
  apiKeyConfigured: boolean;
  baseUrl: string;
  fastModelId: string;
  advancedModelId: string;
  fastModelValid: boolean;
  advancedModelValid: boolean;
  fastModelPlaceholderError: boolean;
  advancedModelPlaceholderError: boolean;
  defaultProfile: GenAiProfile;
  requestTimeoutMs: number;
  maxOutputTokens: number;
}

export type GenAiModelProfile = "huwen-1.1" | "huwen-1.9";

export interface PublicProfileInfo {
  id: GenAiProfile;
  modelProfile: GenAiModelProfile;
  label: string;
  subtitle: string;
  shortDescription: string;
  description: string;
  available: boolean;
  enabledByAdmin: boolean;
  configured: boolean;
  costWeight: number;
}

export interface PublicGenAiConfig {
  productName: string;
  tagline: string;
  status: GenAiServiceStatus;
  isConfigured: boolean;
  isOperational: boolean;
  maintenanceMessage: string | null;
  defaultProfile: GenAiProfile;
  profiles: PublicProfileInfo[];
  limits: {
    maxInputChars: number;
    dailyLimit: number;
    perMinuteLimit: number;
    maxOutputTokens: number;
  };
  capabilities: {
    streaming: boolean;
    webSearch: boolean;
    strictSafety: boolean;
    attachments: boolean;
    imageAnalysis: boolean;
    documentParsing: boolean;
    attachmentsNote: string;
  };
  tourVersion: number;
}

function clampInt(raw: string | number | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function isPlaceholderOrAliasModelId(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return FORBIDDEN_PLACEHOLDER_PATTERNS.some((rx) => rx.test(trimmed));
}

export function isValidProviderModelId(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.length < 3 || trimmed.length > 160) return false;
  if (isPlaceholderOrAliasModelId(trimmed)) return false;
  // Valid NVIDIA NIM model identifiers (e.g. meta/llama-4-scout-17b-16e-instruct, google/gemma-3-27b-it)
  return /^[a-zA-Z0-9._:/-]+$/.test(trimmed);
}

export function isVisionCapableNvidiaModel(modelId: string): boolean {
  if (!modelId) return false;
  if (/(?:embed|rerank|guard|shield|safety|reward|parse|ocr|asr|tts|whisper|flux|sdxl|stable-diffusion)/i.test(modelId)) {
    return false;
  }
  return /(?:vision|-vl-|-vl$|_vl_|multimodal|neva|paligemma|kosmos|pixtral|phi-3\.5-vision|phi-4-multimodal|gemma-3|qwen2(?:\.5)?-vl|qwen3(?:\.5)?-.*vl|llama-3\.2-(?:11b|90b)-vision|llama-4-(?:scout|maverick))/i.test(
    modelId
  );
}

export function isLlama32VisionModel(modelId: string): boolean {
  return /llama-3\.2-(?:11b|90b)-vision/i.test(modelId);
}

/**
 * Returns the ordered list of NVIDIA NIM vision-capable model IDs to use when a
 * user sends an image. Active multimodal models (Llama 4 Scout/Maverick, Gemma 3,
 * Nemotron VL, Qwen VL) are prioritized ahead of legacy endpoints so retired
 * models never break screenshot analysis.
 */
export function getVisionModelCandidates(
  profile: GenAiProfile,
  configuredModelId: string
): string[] {
  const envVisionOverride = (process.env.GENAI_VISION_MODEL_ID || "").trim();
  const preferredDefault =
    profile === "advanced"
      ? DEFAULT_NVIDIA_ADVANCED_MODEL_ID
      : DEFAULT_NVIDIA_FAST_MODEL_ID;
  const secondaryDefault =
    profile === "advanced"
      ? DEFAULT_NVIDIA_FAST_MODEL_ID
      : DEFAULT_NVIDIA_ADVANCED_MODEL_ID;

  const candidates: string[] = [];
  const pushUnique = (id: string) => {
    const clean = id.trim();
    if (clean && isValidProviderModelId(clean) && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };

  if (isVisionCapableNvidiaModel(configuredModelId)) {
    pushUnique(configuredModelId);
  }
  if (envVisionOverride && isVisionCapableNvidiaModel(envVisionOverride)) {
    pushUnique(envVisionOverride);
  }
  pushUnique(preferredDefault);
  pushUnique(secondaryDefault);
  pushUnique("google/gemma-3-27b-it");
  pushUnique("nvidia/llama-3.1-nemotron-nano-vl-8b-v1");
  pushUnique("qwen/qwen2.5-vl-7b-instruct");
  pushUnique("microsoft/phi-3.5-vision-instruct");
  pushUnique("meta/llama-3.2-11b-vision-instruct");
  pushUnique("meta/llama-3.2-90b-vision-instruct");

  return candidates;
}

/**
 * Returns the ordered list of NVIDIA NIM chat model IDs to use for text-only
 * requests, starting with the configured profile model and falling back to
 * active NVIDIA NIM models if a legacy endpoint returns 404/410.
 */
export function getTextModelCandidates(
  profile: GenAiProfile,
  configuredModelId: string
): string[] {
  const preferredDefault =
    profile === "advanced"
      ? DEFAULT_NVIDIA_ADVANCED_MODEL_ID
      : DEFAULT_NVIDIA_FAST_MODEL_ID;
  const secondaryDefault =
    profile === "advanced"
      ? DEFAULT_NVIDIA_FAST_MODEL_ID
      : DEFAULT_NVIDIA_ADVANCED_MODEL_ID;

  const candidates: string[] = [];
  const pushUnique = (id: string) => {
    const clean = id.trim();
    if (clean && isValidProviderModelId(clean) && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };

  pushUnique(configuredModelId);
  pushUnique(preferredDefault);
  pushUnique(secondaryDefault);
  pushUnique("google/gemma-3-27b-it");
  pushUnique("meta/llama-3.3-70b-instruct");
  pushUnique("meta/llama-3.1-8b-instruct");

  return candidates;
}

export function getGenAiEnvSnapshot(): GenAiEnvSnapshot {
  const apiKey = (process.env.NVIDIA_API_KEY || "").trim();
  const apiKeyConfigured =
    apiKey.length >= 8 && !/^change_me|^placeholder|^<.*>$/i.test(apiKey);

  const rawBaseUrl = (process.env.NVIDIA_BASE_URL || DEFAULT_NVIDIA_BASE_URL).trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");

  const rawFastEnv = process.env[INTERNAL_PROFILE_ENV_MAP.fast.envVarName];
  const rawAdvancedEnv = process.env[INTERNAL_PROFILE_ENV_MAP.advanced.envVarName];

  const fastModelId =
    rawFastEnv !== undefined && rawFastEnv.trim().length > 0
      ? rawFastEnv.trim()
      : apiKeyConfigured
      ? DEFAULT_NVIDIA_FAST_MODEL_ID
      : "";

  const advancedModelId =
    rawAdvancedEnv !== undefined && rawAdvancedEnv.trim().length > 0
      ? rawAdvancedEnv.trim()
      : apiKeyConfigured
      ? DEFAULT_NVIDIA_ADVANCED_MODEL_ID
      : "";

  const fastModelPlaceholderError = Boolean(fastModelId) && isPlaceholderOrAliasModelId(fastModelId);
  const advancedModelPlaceholderError =
    Boolean(advancedModelId) && isPlaceholderOrAliasModelId(advancedModelId);

  const fastModelValid = isValidProviderModelId(fastModelId);
  const advancedModelValid = isValidProviderModelId(advancedModelId);

  const defaultProfile: GenAiProfile =
    (process.env.GENAI_DEFAULT_PROFILE || "").trim().toLowerCase() === "advanced"
      ? "advanced"
      : "fast";

  const requestTimeoutMs = clampInt(process.env.GENAI_REQUEST_TIMEOUT_MS, 45000, 5000, 120000);
  const maxOutputTokens = clampInt(process.env.GENAI_MAX_OUTPUT_TOKENS, 2048, 128, 8192);

  return {
    apiKey,
    apiKeyConfigured,
    baseUrl,
    fastModelId: fastModelValid ? fastModelId : "",
    advancedModelId: advancedModelValid ? advancedModelId : "",
    fastModelValid,
    advancedModelValid,
    fastModelPlaceholderError,
    advancedModelPlaceholderError,
    defaultProfile,
    requestTimeoutMs,
    maxOutputTokens,
  };
}

function buildDefaultAdminConfig(env: GenAiEnvSnapshot): GenAiAdminRuntimeConfig {
  return {
    status: "enabled",
    fastEnabled: true,
    advancedEnabled: true,
    defaultProfile: env.defaultProfile,
    dailyLimit: 60,
    perMinuteLimit: 12,
    fastCostWeight: 1,
    advancedCostWeight: 2,
    maxInputChars: 6000,
    maxOutputTokens: env.maxOutputTokens,
    requestTimeoutMs: env.requestTimeoutMs,
    maxConcurrentPerUser: 2,
    maintenanceMessage:
      "Genç AI şu anda bakım çalışması nedeniyle geçici olarak kullanılamıyor. Kısa süre içinde tekrar dene.",
    customErrorMessage: "",
  };
}

let cachedAdminConfig: { value: GenAiAdminRuntimeConfig; loadedAt: number } | null = null;
const CACHE_TTL_MS = 10_000;

export function invalidateGenAiAdminConfigCache(): void {
  cachedAdminConfig = null;
}

export async function getGenAiAdminRuntimeConfig(): Promise<GenAiAdminRuntimeConfig> {
  const env = getGenAiEnvSnapshot();
  const defaults = buildDefaultAdminConfig(env);

  if (cachedAdminConfig && Date.now() - cachedAdminConfig.loadedAt < CACHE_TTL_MS) {
    return cachedAdminConfig.value;
  }

  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, GENAI_ADMIN_CONFIG_KEY))
      .limit(1);

    if (rows.length === 0) {
      cachedAdminConfig = { value: defaults, loadedAt: Date.now() };
      return defaults;
    }

    const parsed = JSON.parse(rows[0].value) as Partial<GenAiAdminRuntimeConfig>;
    const merged: GenAiAdminRuntimeConfig = {
      status:
        parsed.status === "maintenance" || parsed.status === "disabled"
          ? parsed.status
          : "enabled",
      fastEnabled: typeof parsed.fastEnabled === "boolean" ? parsed.fastEnabled : defaults.fastEnabled,
      advancedEnabled:
        typeof parsed.advancedEnabled === "boolean" ? parsed.advancedEnabled : defaults.advancedEnabled,
      defaultProfile:
        parsed.defaultProfile === "advanced" || parsed.defaultProfile === "fast"
          ? parsed.defaultProfile
          : defaults.defaultProfile,
      dailyLimit: clampInt(parsed.dailyLimit, defaults.dailyLimit, 1, 5000),
      perMinuteLimit: clampInt(parsed.perMinuteLimit, defaults.perMinuteLimit, 1, 120),
      fastCostWeight: clampInt(parsed.fastCostWeight, defaults.fastCostWeight, 1, 10),
      advancedCostWeight: clampInt(parsed.advancedCostWeight, defaults.advancedCostWeight, 1, 10),
      maxInputChars: clampInt(parsed.maxInputChars, defaults.maxInputChars, 200, 20000),
      maxOutputTokens: clampInt(parsed.maxOutputTokens, defaults.maxOutputTokens, 128, 8192),
      requestTimeoutMs: clampInt(parsed.requestTimeoutMs, defaults.requestTimeoutMs, 5000, 120000),
      maxConcurrentPerUser: clampInt(parsed.maxConcurrentPerUser, defaults.maxConcurrentPerUser, 1, 10),
      maintenanceMessage:
        typeof parsed.maintenanceMessage === "string" && parsed.maintenanceMessage.trim().length > 0
          ? parsed.maintenanceMessage.trim().slice(0, 400)
          : defaults.maintenanceMessage,
      customErrorMessage:
        typeof parsed.customErrorMessage === "string"
          ? parsed.customErrorMessage.trim().slice(0, 400)
          : "",
    };

    cachedAdminConfig = { value: merged, loadedAt: Date.now() };
    return merged;
  } catch {
    return defaults;
  }
}

export async function saveGenAiAdminRuntimeConfig(
  patch: Partial<GenAiAdminRuntimeConfig>,
  adminUserId: number
): Promise<GenAiAdminRuntimeConfig> {
  const current = await getGenAiAdminRuntimeConfig();
  const next: GenAiAdminRuntimeConfig = {
    status:
      patch.status === "enabled" || patch.status === "maintenance" || patch.status === "disabled"
        ? patch.status
        : current.status,
    fastEnabled: typeof patch.fastEnabled === "boolean" ? patch.fastEnabled : current.fastEnabled,
    advancedEnabled:
      typeof patch.advancedEnabled === "boolean" ? patch.advancedEnabled : current.advancedEnabled,
    defaultProfile:
      patch.defaultProfile === "fast" || patch.defaultProfile === "advanced"
        ? patch.defaultProfile
        : current.defaultProfile,
    dailyLimit: clampInt(patch.dailyLimit, current.dailyLimit, 1, 5000),
    perMinuteLimit: clampInt(patch.perMinuteLimit, current.perMinuteLimit, 1, 120),
    fastCostWeight: clampInt(patch.fastCostWeight, current.fastCostWeight, 1, 10),
    advancedCostWeight: clampInt(patch.advancedCostWeight, current.advancedCostWeight, 1, 10),
    maxInputChars: clampInt(patch.maxInputChars, current.maxInputChars, 200, 20000),
    maxOutputTokens: clampInt(patch.maxOutputTokens, current.maxOutputTokens, 128, 8192),
    requestTimeoutMs: clampInt(patch.requestTimeoutMs, current.requestTimeoutMs, 5000, 120000),
    maxConcurrentPerUser: clampInt(patch.maxConcurrentPerUser, current.maxConcurrentPerUser, 1, 10),
    maintenanceMessage:
      typeof patch.maintenanceMessage === "string" && patch.maintenanceMessage.trim().length > 0
        ? patch.maintenanceMessage.trim().slice(0, 400)
        : current.maintenanceMessage,
    customErrorMessage:
      typeof patch.customErrorMessage === "string"
        ? patch.customErrorMessage.trim().slice(0, 400)
        : current.customErrorMessage,
  };

  const serialized = JSON.stringify(next);
  const existing = await db
    .select({ key: systemSettings.key })
    .from(systemSettings)
    .where(eq(systemSettings.key, GENAI_ADMIN_CONFIG_KEY))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(systemSettings)
      .set({
        value: serialized,
        updatedAt: new Date(),
        updatedBy: adminUserId,
      })
      .where(eq(systemSettings.key, GENAI_ADMIN_CONFIG_KEY));
  } else {
    await db.insert(systemSettings).values({
      key: GENAI_ADMIN_CONFIG_KEY,
      value: serialized,
      updatedAt: new Date(),
      updatedBy: adminUserId,
    });
  }

  invalidateGenAiAdminConfigCache();
  return next;
}

/**
 * Resolves a public profile enum to its server-side verified NVIDIA NIM model ID.
 * Returns error state if the profile is unconfigured, disabled by admin, or invalid.
 */
export async function resolveServerModelForProfile(profile: GenAiProfile): Promise<{
  ok: true;
  modelId: string;
  apiKey: string;
  baseUrl: string;
  adminConfig: GenAiAdminRuntimeConfig;
} | {
  ok: false;
  code:
    | "SERVICE_DISABLED"
    | "SERVICE_MAINTENANCE"
    | "CONFIG_MISSING"
    | "PROFILE_DISABLED"
    | "PROFILE_UNCONFIGURED";
  statusCode: number;
  userMessage: string;
}> {
  const [env, adminConfig] = await Promise.all([
    Promise.resolve(getGenAiEnvSnapshot()),
    getGenAiAdminRuntimeConfig(),
  ]);

  if (adminConfig.status === "disabled") {
    return {
      ok: false,
      code: "SERVICE_DISABLED",
      statusCode: 503,
      userMessage:
        adminConfig.customErrorMessage ||
        "Genç AI şu anda yönetici tarafından devre dışı bırakıldı.",
    };
  }

  if (adminConfig.status === "maintenance") {
    return {
      ok: false,
      code: "SERVICE_MAINTENANCE",
      statusCode: 503,
      userMessage: adminConfig.maintenanceMessage,
    };
  }

  if (!env.apiKeyConfigured) {
    return {
      ok: false,
      code: "CONFIG_MISSING",
      statusCode: 503,
      userMessage: "Genç AI şu anda kullanılamıyor; yönetici yapılandırmayı kontrol etmeli.",
    };
  }

  const enabledByAdmin = profile === "fast" ? adminConfig.fastEnabled : adminConfig.advancedEnabled;
  if (!enabledByAdmin) {
    return {
      ok: false,
      code: "PROFILE_DISABLED",
      statusCode: 503,
      userMessage:
        profile === "fast"
          ? "Hızlı Yanıt modu şu anda kapalı. Derin Yanıt modunu seçerek devam edebilirsin."
          : "Derin Yanıt modu şu anda kapalı. Hızlı Yanıt modunu seçerek devam edebilirsin.",
    };
  }

  const modelId = profile === "fast" ? env.fastModelId : env.advancedModelId;
  if (!modelId) {
    return {
      ok: false,
      code: "PROFILE_UNCONFIGURED",
      statusCode: 503,
      userMessage:
        "Seçilen yanıt modu şu anda yapılandırılmamış. Yönetici yapılandırmayı kontrol etmeli.",
    };
  }

  return {
    ok: true,
    modelId,
    apiKey: env.apiKey,
    baseUrl: env.baseUrl,
    adminConfig,
  };
}

export async function getPublicGenAiConfig(): Promise<PublicGenAiConfig> {
  const [env, adminConfig] = await Promise.all([
    Promise.resolve(getGenAiEnvSnapshot()),
    getGenAiAdminRuntimeConfig(),
  ]);

  const fastConfigured = env.apiKeyConfigured && env.fastModelValid;
  const advancedConfigured = env.apiKeyConfigured && env.advancedModelValid;

  const fastAvailable =
    adminConfig.status === "enabled" && adminConfig.fastEnabled && fastConfigured;
  const advancedAvailable =
    adminConfig.status === "enabled" && adminConfig.advancedEnabled && advancedConfigured;

  const isConfigured = fastConfigured || advancedConfigured;
  const isOperational = adminConfig.status === "enabled" && (fastAvailable || advancedAvailable);

  let defaultProfile: GenAiProfile = adminConfig.defaultProfile;
  if (defaultProfile === "fast" && !fastAvailable && advancedAvailable) {
    defaultProfile = "advanced";
  } else if (defaultProfile === "advanced" && !advancedAvailable && fastAvailable) {
    defaultProfile = "fast";
  }

  const profiles: PublicProfileInfo[] = [
    {
      id: "fast",
      modelProfile: "huwen-1.1",
      label: "Huwen 1.1",
      subtitle: "Hızlı Yanıt & Görsel",
      shortDescription: "Hızlı Yanıt · Görsel analizi, günlük sorular ve anlık fikirler",
      description:
        "Huwen 1.1: Hızlı görsel/ekran görüntüsü analizi, günlük sorular, gönderi/hikâye metinleri ve kısa metin düzenlemeleri için optimize edildi.",
      available: fastAvailable,
      enabledByAdmin: adminConfig.fastEnabled,
      configured: fastConfigured,
      costWeight: adminConfig.fastCostWeight,
    },
    {
      id: "advanced",
      modelProfile: "huwen-1.9",
      label: "Huwen 1.9",
      subtitle: "Derin Yanıt & Görsel",
      shortDescription: "Derin Yanıt · Detaylı görsel inceleme, kod analizi ve planlama",
      description:
        "Huwen 1.9: Yüksek doğruluklu görsel/diyagram analizi, kapsamlı açıklamalar, kod mimarisi ve derin teknik analizler için tasarlandı.",
      available: advancedAvailable,
      enabledByAdmin: adminConfig.advancedEnabled,
      configured: advancedConfigured,
      costWeight: adminConfig.advancedCostWeight,
    },
  ];

  const visionSupported = true;

  return {
    productName: "Genç AI",
    tagline: "Fikirlerini geliştir, görselleri analiz et, öğren ve üret.",
    status: adminConfig.status,
    isConfigured,
    isOperational,
    maintenanceMessage:
      adminConfig.status === "maintenance"
        ? adminConfig.maintenanceMessage
        : adminConfig.status === "disabled"
        ? adminConfig.customErrorMessage ||
          "Genç AI şu anda yönetici tarafından devre dışı bırakıldı."
        : null,
    defaultProfile,
    profiles,
    limits: {
      maxInputChars: adminConfig.maxInputChars,
      dailyLimit: adminConfig.dailyLimit,
      perMinuteLimit: adminConfig.perMinuteLimit,
      maxOutputTokens: adminConfig.maxOutputTokens,
    },
    capabilities: {
      streaming: true,
      webSearch: false,
      strictSafety: true,
      attachments: visionSupported,
      imageAnalysis: visionSupported,
      documentParsing: false,
      attachmentsNote: visionSupported
        ? "PNG, JPG ve WEBP formatında görsel yükleyerek kod ekran görüntüsü, ders sorusu, diyagram veya tasarım analizi yaptırabilirsin."
        : "Seçili model yalnızca metin girişini destekliyor.",
    },
    tourVersion: CURRENT_GENAI_TOUR_VERSION,
  };
}

export async function getAdminGenAiConfigView() {
  const [env, adminConfig] = await Promise.all([
    Promise.resolve(getGenAiEnvSnapshot()),
    getGenAiAdminRuntimeConfig(),
  ]);

  return {
    settings: adminConfig,
    serverStatus: {
      apiKeyConfigured: env.apiKeyConfigured,
      baseUrlConfigured: Boolean(env.baseUrl),
      fastProfileConfigured: env.fastModelValid,
      advancedProfileConfigured: env.advancedModelValid,
      fastProfilePlaceholderWarning: env.fastModelPlaceholderError,
      advancedProfilePlaceholderWarning: env.advancedModelPlaceholderError,
    },
  };
}
