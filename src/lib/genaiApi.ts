import { fetchApi } from "./api";

export type GenAiProfile = "fast" | "advanced";
export type GenAiModelProfile = "huwen-1.1" | "huwen-1.9";
export type GenAiChatMode = "general" | "web" | "creative" | "code" | "study";
export type GenAiServiceStatus = "enabled" | "maintenance" | "disabled";

export interface GenAiWebSource {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  publishedAt?: string;
  provider?: "web" | "news" | "wikipedia" | "url" | "gemini";
}

export type GenAiAssistAction =
  | "generate_post"
  | "rewrite_post"
  | "suggest_hashtags"
  | "generate_bio"
  | "story_caption";

export type GenAiAssistTone =
  | "samimi"
  | "mizahi"
  | "profesyonel"
  | "bilgilendirici"
  | "duyuru";

export type GenAiRewriteMode =
  | "fix_grammar"
  | "improve"
  | "shorten"
  | "expand"
  | "make_funny";

export interface GenAiAssistRequest {
  action: GenAiAssistAction;
  prompt?: string;
  currentText?: string;
  tone?: GenAiAssistTone;
  rewriteMode?: GenAiRewriteMode;
  modelProfile?: GenAiModelProfile;
}

export interface GenAiAssistResult {
  text: string;
  hashtags: string[];
  remainingDailyLimit?: number;
  modelProfile: GenAiModelProfile;
}

export function getHuwenModelMeta(profile: GenAiProfile | GenAiModelProfile): {
  profile: GenAiProfile;
  modelProfile: GenAiModelProfile;
  name: string;
  subtitle: string;
  badge: string;
} {
  if (profile === "advanced" || profile === "huwen-1.9") {
    return {
      profile: "advanced",
      modelProfile: "huwen-1.9",
      name: "Huwen 1.9",
      subtitle: "Derin Yanıt",
      badge: "Derin & Yaratıcı",
    };
  }
  return {
    profile: "fast",
    modelProfile: "huwen-1.1",
    name: "Huwen 1.1",
    subtitle: "Hızlı Yanıt",
    badge: "Hızlı",
  };
}

export interface GenAiProfileInfo {
  id: GenAiProfile;
  modelProfile?: GenAiModelProfile;
  label: string;
  subtitle?: string;
  shortDescription: string;
  description: string;
  available: boolean;
  enabledByAdmin: boolean;
  configured: boolean;
  costWeight: number;
}

export interface GenAiPublicConfig {
  productName: string;
  tagline: string;
  status: GenAiServiceStatus;
  isConfigured: boolean;
  isOperational: boolean;
  maintenanceMessage: string | null;
  defaultProfile: GenAiProfile;
  effectiveDefaultProfile: GenAiProfile;
  userDefaultProfile: GenAiProfile | null;
  profiles: GenAiProfileInfo[];
  limits: {
    maxInputChars: number;
    dailyLimit: number;
    perMinuteLimit: number;
    maxOutputTokens: number;
  };
  capabilities: {
    streaming: boolean;
    webSearch?: boolean;
    attachments: boolean;
    imageAnalysis: boolean;
    documentParsing: boolean;
    attachmentsNote: string;
  };
  tourVersion: number;
}

export interface GenAiOnboardingState {
  status: "not_started" | "skipped" | "completed";
  tourVersion: number;
  currentTourVersion: number;
  hideTourForever: boolean;
  defaultProfile: GenAiProfile | null;
  shouldShowWelcome: boolean;
  updatedAt: string;
}

export interface GenAiUsageSummary {
  usedUnitsToday: number;
  requestsToday: number;
  dailyLimit: number;
  remainingUnits: number;
  resetAt: string;
  perMinuteUsed: number;
  perMinuteLimit: number;
  profileWeights: {
    fast: number;
    advanced: number;
  };
}

export interface GenAiChat {
  id: number;
  title: string;
  profile: GenAiProfile;
  isPinned: boolean;
  isArchived: boolean;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
}

export interface GenAiMessage {
  id: number;
  chatId: number;
  role: "user" | "assistant";
  content: string;
  status: "pending" | "streaming" | "completed" | "failed" | "cancelled";
  profile: GenAiProfile;
  parentMessageId: number | null;
  versionGroupId: string | null;
  versionIndex: number;
  totalVersions: number;
  isActiveVersion: boolean;
  errorCode: string | null;
  feedback: "like" | "dislike" | null;
  sources?: GenAiWebSource[];
  createdAt: string;
  updatedAt: string;
}

export interface GenAiAdminConfigView {
  settings: {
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
  };
  serverStatus: {
    apiKeyConfigured: boolean;
    baseUrlConfigured: boolean;
    fastProfileConfigured: boolean;
    advancedProfileConfigured: boolean;
    fastProfilePlaceholderWarning: boolean;
    advancedProfilePlaceholderWarning: boolean;
  };
}

export interface GenAiAdminStats {
  windowDays: number;
  totalChats: number;
  totalRequests7d: number;
  totalRequests24h: number;
  completedCount: number;
  failedCount: number;
  cancelledCount: number;
  rateLimitedCount: number;
  errorRatePct: number;
  avgLatencyMs: number | null;
  profileUsage: {
    fast: number;
    advanced: number;
  };
  tokens: {
    reportedEvents: number;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  abuseIndicators24h: Array<{
    userId: number;
    username: string;
    requests24h: number;
    rateLimited24h: number;
    failed24h: number;
  }>;
}

export interface GenAiHealthCheckResult {
  checkedAt: string;
  apiKeyConfigured: boolean;
  reachable: boolean;
  latencyMs: number | null;
  statusMessage: string;
  profiles: {
    fast: { configured: boolean; available: boolean; note: string };
    advanced: { configured: boolean; available: boolean; note: string };
  };
}

export interface GenAiApiError extends Error {
  code?: string;
  status?: number;
  retryAfterSec?: number;
  resetAt?: string;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const err: GenAiApiError = new Error(
      json?.error?.message || "İstek tamamlanamadı. Lütfen tekrar dene."
    );
    err.code = json?.error?.code || "REQUEST_FAILED";
    err.status = res.status;
    err.retryAfterSec = json?.error?.retryAfterSec;
    err.resetAt = json?.error?.resetAt;
    throw err;
  }
  return json.data as T;
}

let cachedPublicConfig: { value: GenAiPublicConfig; loadedAt: number } | null = null;
let inflightPublicConfig: Promise<GenAiPublicConfig> | null = null;
const PUBLIC_CONFIG_CACHE_TTL_MS = 60_000;

export function invalidateCachedGenAiConfig(): void {
  cachedPublicConfig = null;
}

export async function getGenAiConfig(): Promise<GenAiPublicConfig> {
  const res = await fetchApi("/genai/config");
  const data = await parseJsonResponse<GenAiPublicConfig>(res);
  cachedPublicConfig = { value: data, loadedAt: Date.now() };
  return data;
}

export async function getCachedGenAiConfig(force = false): Promise<GenAiPublicConfig> {
  if (
    !force &&
    cachedPublicConfig &&
    Date.now() - cachedPublicConfig.loadedAt < PUBLIC_CONFIG_CACHE_TTL_MS
  ) {
    return cachedPublicConfig.value;
  }
  if (!force && inflightPublicConfig) {
    return inflightPublicConfig;
  }
  inflightPublicConfig = getGenAiConfig().finally(() => {
    inflightPublicConfig = null;
  });
  return inflightPublicConfig;
}

export async function requestGenAiAssist(
  input: GenAiAssistRequest,
  signal?: AbortSignal
): Promise<GenAiAssistResult> {
  const res = await fetchApi("/genai/assist", {
    method: "POST",
    body: JSON.stringify(input),
    signal,
  });
  return parseJsonResponse<GenAiAssistResult>(res);
}

export async function getGenAiOnboarding(): Promise<GenAiOnboardingState> {
  const res = await fetchApi("/genai/onboarding");
  return parseJsonResponse<GenAiOnboardingState>(res);
}

export async function updateGenAiOnboarding(patch: {
  status?: "not_started" | "skipped" | "completed";
  tourVersion?: number;
  hideTourForever?: boolean;
  defaultProfile?: GenAiProfile | null;
  restartTour?: boolean;
}): Promise<GenAiOnboardingState> {
  const res = await fetchApi("/genai/onboarding", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return parseJsonResponse<GenAiOnboardingState>(res);
}

export async function getGenAiUsage(): Promise<GenAiUsageSummary> {
  const res = await fetchApi("/genai/usage");
  return parseJsonResponse<GenAiUsageSummary>(res);
}

export async function listGenAiChats(params?: {
  page?: number;
  limit?: number;
  q?: string;
  archived?: boolean;
}): Promise<{
  items: GenAiChat[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.q) qs.set("q", params.q);
  if (params?.archived) qs.set("archived", "true");
  const query = qs.toString();
  const res = await fetchApi(`/genai/chats${query ? `?${query}` : ""}`);
  return parseJsonResponse(res);
}

export async function createGenAiChat(input?: {
  title?: string;
  profile?: GenAiProfile;
}): Promise<GenAiChat> {
  const res = await fetchApi("/genai/chats", {
    method: "POST",
    body: JSON.stringify(input || {}),
  });
  return parseJsonResponse<GenAiChat>(res);
}

export async function getGenAiChat(chatId: number): Promise<{
  chat: GenAiChat;
  messages: GenAiMessage[];
}> {
  const res = await fetchApi(`/genai/chats/${chatId}`);
  return parseJsonResponse(res);
}

export async function updateGenAiChat(
  chatId: number,
  patch: {
    title?: string;
    profile?: GenAiProfile;
    isPinned?: boolean;
    isArchived?: boolean;
  }
): Promise<GenAiChat> {
  const res = await fetchApi(`/genai/chats/${chatId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return parseJsonResponse<GenAiChat>(res);
}

export async function deleteGenAiChat(chatId: number): Promise<{ id: number; deleted: boolean }> {
  const res = await fetchApi(`/genai/chats/${chatId}`, {
    method: "DELETE",
  });
  return parseJsonResponse(res);
}

export async function deleteAllGenAiChats(): Promise<{ deletedAll: boolean }> {
  const res = await fetchApi("/genai/chats", {
    method: "DELETE",
  });
  return parseJsonResponse(res);
}

export async function submitMessageFeedback(
  messageId: number,
  rating: "like" | "dislike" | null
): Promise<{ messageId: number; rating: "like" | "dislike" | null }> {
  const res = await fetchApi(`/genai/messages/${messageId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ rating }),
  });
  return parseJsonResponse(res);
}

export async function activateMessageVersion(
  chatId: number,
  messageId: number
): Promise<{ activeMessageId: number }> {
  const res = await fetchApi(`/genai/chats/${chatId}/messages/${messageId}/activate-version`, {
    method: "PATCH",
  });
  return parseJsonResponse(res);
}

export interface StreamCallbacks {
  onMeta?: (meta: {
    chatId: number;
    title?: string;
    profile: GenAiProfile;
    webSearchUsed?: boolean;
    sources?: GenAiWebSource[];
    userMessage?: GenAiMessage;
    assistantMessageId: number;
    versionGroupId: string;
    versionIndex: number;
    totalVersions?: number;
  }) => void;
  onDelta?: (delta: string, messageId: number) => void;
  onDone?: (payload: {
    chatId: number;
    title?: string;
    webSearchUsed?: boolean;
    sources?: GenAiWebSource[];
    message: GenAiMessage;
  }) => void;
  onCancelled?: (payload: {
    messageId: number;
    code: string;
    message: string;
    partialContent: string;
  }) => void;
  onError?: (payload: {
    messageId?: number;
    code: string;
    message: string;
    partialContent?: string;
    retryAfterSec?: number;
    resetAt?: string;
  }) => void;
}

async function consumeSseResponse(res: Response, callbacks: StreamCallbacks): Promise<void> {
  const contentType = (res.headers.get("content-type") || "").toLowerCase();

  if (!res.ok || !contentType.includes("text/event-stream")) {
    const json = await res.json().catch(() => null);
    callbacks.onError?.({
      code: json?.error?.code || "REQUEST_FAILED",
      message: json?.error?.message || "Yanıt alınırken bir hata oluştu.",
      retryAfterSec: json?.error?.retryAfterSec,
      resetAt: json?.error?.resetAt,
    });
    return;
  }

  if (!res.body) {
    callbacks.onError?.({
      code: "EMPTY_STREAM",
      message: "Yanıt akışı başlatılamadı.",
    });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const processBlock = (block: string) => {
    const lines = block.split(/\r?\n/);
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    let parsed: any = null;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === "meta") {
      callbacks.onMeta?.(parsed);
    } else if (eventName === "delta") {
      callbacks.onDelta?.(String(parsed.delta || ""), Number(parsed.messageId));
    } else if (eventName === "done") {
      callbacks.onDone?.(parsed);
    } else if (eventName === "cancelled") {
      callbacks.onCancelled?.(parsed);
    } else if (eventName === "error") {
      callbacks.onError?.(parsed);
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sepIndex = buffer.indexOf("\n\n");
      while (sepIndex !== -1) {
        const block = buffer.slice(0, sepIndex).trim();
        buffer = buffer.slice(sepIndex + 2);
        if (block) processBlock(block);
        sepIndex = buffer.indexOf("\n\n");
      }
    }
    if (buffer.trim()) {
      processBlock(buffer.trim());
    }
  } finally {
    reader.releaseLock();
  }
}

export async function streamGenAiMessage(
  chatId: number,
  body: {
    content: string;
    profile: GenAiProfile;
    mode?: GenAiChatMode;
    webSearch?: boolean;
    editMessageId?: number;
  },
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetchApi(`/genai/chats/${chatId}/messages`, {
    method: "POST",
    body: JSON.stringify({ ...body, stream: true }),
    signal,
  });
  await consumeSseResponse(res, callbacks);
}

export async function streamGenAiRegenerate(
  chatId: number,
  messageId: number,
  body: { profile: GenAiProfile; webSearch?: boolean },
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetchApi(`/genai/chats/${chatId}/messages/${messageId}/regenerate`, {
    method: "POST",
    body: JSON.stringify({ ...body, stream: true }),
    signal,
  });
  await consumeSseResponse(res, callbacks);
}

// --- Admin API Helpers ---

export async function getAdminGenAiConfig(): Promise<GenAiAdminConfigView> {
  const res = await fetchApi("/genai/admin/config");
  return parseJsonResponse<GenAiAdminConfigView>(res);
}

export async function updateAdminGenAiConfig(
  patch: Partial<GenAiAdminConfigView["settings"]>
): Promise<GenAiAdminConfigView> {
  const res = await fetchApi("/genai/admin/config", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return parseJsonResponse<GenAiAdminConfigView>(res);
}

export async function getAdminGenAiStats(): Promise<GenAiAdminStats> {
  const res = await fetchApi("/genai/admin/stats");
  return parseJsonResponse<GenAiAdminStats>(res);
}

export async function runAdminGenAiHealthCheck(): Promise<GenAiHealthCheckResult> {
  const res = await fetchApi("/genai/admin/health-check", {
    method: "POST",
  });
  return parseJsonResponse<GenAiHealthCheckResult>(res);
}
