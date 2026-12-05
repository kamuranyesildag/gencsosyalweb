import { fetchApi } from "./api";

export type GenAiProfile = "fast" | "advanced";
export type GenAiServiceStatus = "active" | "maintenance" | "disabled";
export type OnboardingStatus = "not_started" | "skipped" | "completed";

export interface GenAiProfileOption {
  id: GenAiProfile;
  label: string;
  shortLabel: string;
  description: string;
  enabled: boolean;
  available: boolean;
  quotaWeight: number;
}

export interface GenAiPublicConfig {
  productName: string;
  tagline: string;
  serviceStatus: GenAiServiceStatus;
  configured: boolean;
  available: boolean;
  maintenanceMessage: string;
  defaultProfile: GenAiProfile;
  currentTourVersion: number;
  limits: {
    maxMessageChars: number;
    dailyLimitPerUser: number;
    minuteLimitPerUser: number;
    advancedWeight: number;
  };
  profiles: GenAiProfileOption[];
  capabilities: {
    streaming: boolean;
    attachments: boolean;
    imageInput: boolean;
    attachmentsNote: string;
  };
  privacyNotice: string;
}

export interface GenAiOnboardingState {
  onboardingStatus: OnboardingStatus;
  onboardingTourVersion: number;
  currentTourVersion: number;
  hideTourForever: boolean;
  defaultProfile: GenAiProfile;
  shouldShowWelcome: boolean;
  shouldShowTour: boolean;
}

export interface GenAiUsage {
  dailyUsedPoints: number;
  dailyLimitPoints: number;
  dailyRemainingPoints: number;
  minuteUsedRequests: number;
  minuteLimitRequests: number;
  minuteRemainingRequests: number;
  advancedWeight: number;
  dailyResetAt: string;
  minuteResetAt: string | null;
}

export interface GenAiChat {
  id: number;
  userId: number;
  title: string;
  profile: GenAiProfile;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  lastMessagePreview?: string | null;
}

export interface GenAiMessageVersion {
  id: number;
  versionIndex: number;
  content: string;
  status: string;
  profile: GenAiProfile;
  createdAt: string;
}

export interface GenAiMessage {
  id: number;
  chatId: number;
  role: "user" | "assistant";
  content: string;
  status: "pending" | "streaming" | "completed" | "failed" | "cancelled";
  profile: GenAiProfile;
  parentMessageId?: number | null;
  versionIndex: number;
  isActiveVersion?: boolean;
  errorCode?: string | null;
  errorMessage?: string | null;
  feedback?: "up" | "down" | null;
  versionCount?: number;
  versions?: GenAiMessageVersion[];
  createdAt: string;
  updatedAt?: string;
}

export interface GenAiAdminSettings {
  serviceStatus: GenAiServiceStatus;
  fastEnabled: boolean;
  advancedEnabled: boolean;
  defaultProfile: GenAiProfile;
  dailyLimitPerUser: number;
  minuteLimitPerUser: number;
  advancedWeight: number;
  maxMessageChars: number;
  maxOutputTokens: number;
  requestTimeoutMs: number;
  maxConcurrentRequests: number;
  maintenanceMessage: string;
  customErrorMessage: string;
  updatedAt: string;
}

export interface GenAiAdminSettingsResponse {
  settings: GenAiAdminSettings;
  environmentReadiness: {
    apiKeyConfigured: boolean;
    baseUrlConfigured: boolean;
    fastProfileConfigured: boolean;
    advancedProfileConfigured: boolean;
  };
  concurrency: {
    activeGlobalRequests: number;
    activeChatLocks: number;
  };
}

export interface GenAiAdminStats {
  window: string;
  totalChats: number;
  totalRequests7d: number;
  totalRequests24h: number;
  completedCount: number;
  failedCount: number;
  cancelledCount: number;
  rateLimitedCount: number;
  errorRatePercent: number;
  avgLatencyMs: number | null;
  profileUsage: {
    fast: number;
    advanced: number;
  };
  tokens: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null;
  topUsers: Array<{
    userId: number;
    username: string;
    requests: number;
    errors: number;
    rateLimited: number;
  }>;
  concurrency: {
    activeGlobalRequests: number;
    activeChatLocks: number;
  };
}

export interface GenAiHealthCheckReport {
  checkedAt: string;
  apiKeyConfigured: boolean;
  overallStatus: "healthy" | "degraded" | "not_configured" | "unreachable";
  profiles: Record<
    GenAiProfile,
    {
      configured: boolean;
      reachable: boolean;
      latencyMs: number | null;
      status: string;
      message: string;
    }
  >;
}

export interface StreamEventHandlers {
  onMeta?: (meta: {
    chatId: number;
    chatTitle?: string;
    profile: GenAiProfile;
    userMessage: GenAiMessage;
    assistantMessage: GenAiMessage;
  }) => void;
  onDelta?: (delta: string, messageId: number) => void;
  onDone?: (payload: { message: GenAiMessage; usage?: GenAiUsage }) => void;
  onCancelled?: (payload: { messageId: number; partialContent?: string; message: string }) => void;
  onError?: (payload: { code: string; message: string; resetAt?: string | null; messageId?: number }) => void;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const err = new Error(json?.error?.message || "İşlem tamamlanamadı.");
    (err as any).code = json?.error?.code || "REQUEST_FAILED";
    (err as any).status = res.status;
    (err as any).resetAt = json?.error?.resetAt || null;
    throw err;
  }
  return json.data as T;
}

export const genaiApi = {
  getConfig: async (): Promise<GenAiPublicConfig> => {
    const res = await fetchApi("/genai/config");
    return parseJsonOrThrow<GenAiPublicConfig>(res);
  },

  getOnboarding: async (): Promise<GenAiOnboardingState> => {
    const res = await fetchApi("/genai/onboarding");
    return parseJsonOrThrow<GenAiOnboardingState>(res);
  },

  updateOnboarding: async (payload: {
    onboardingStatus?: OnboardingStatus;
    onboardingTourVersion?: number;
    hideTourForever?: boolean;
    defaultProfile?: GenAiProfile;
  }): Promise<GenAiOnboardingState> => {
    const res = await fetchApi("/genai/onboarding", {
      method: "PATCH",
      data: payload,
    });
    return parseJsonOrThrow<GenAiOnboardingState>(res);
  },

  getUsage: async (): Promise<GenAiUsage> => {
    const res = await fetchApi("/genai/usage");
    return parseJsonOrThrow<GenAiUsage>(res);
  },

  listChats: async (params?: {
    limit?: number;
    offset?: number;
    search?: string;
    archived?: "false" | "true" | "all";
  }): Promise<{ items: GenAiChat[]; pagination: { limit: number; offset: number; hasMore: boolean } }> => {
    const q = new URLSearchParams();
    if (params?.limit) q.set("limit", String(params.limit));
    if (params?.offset) q.set("offset", String(params.offset));
    if (params?.search) q.set("search", params.search);
    if (params?.archived) q.set("archived", params.archived);
    const qs = q.toString() ? `?${q.toString()}` : "";
    const res = await fetchApi(`/genai/chats${qs}`);
    return parseJsonOrThrow(res);
  },

  createChat: async (payload?: { title?: string; profile?: GenAiProfile }): Promise<GenAiChat> => {
    const res = await fetchApi("/genai/chats", {
      method: "POST",
      data: payload || {},
    });
    return parseJsonOrThrow<GenAiChat>(res);
  },

  getChat: async (chatId: number): Promise<{ chat: GenAiChat; messages: GenAiMessage[] }> => {
    const res = await fetchApi(`/genai/chats/${chatId}`);
    return parseJsonOrThrow(res);
  },

  updateChat: async (
    chatId: number,
    payload: {
      title?: string;
      profile?: GenAiProfile;
      isPinned?: boolean;
      isArchived?: boolean;
    }
  ): Promise<GenAiChat> => {
    const res = await fetchApi(`/genai/chats/${chatId}`, {
      method: "PATCH",
      data: payload,
    });
    return parseJsonOrThrow<GenAiChat>(res);
  },

  deleteChat: async (chatId: number): Promise<{ id: number; deleted: boolean }> => {
    const res = await fetchApi(`/genai/chats/${chatId}`, { method: "DELETE" });
    return parseJsonOrThrow(res);
  },

  activateMessageVersion: async (chatId: number, messageId: number): Promise<{ activeMessageId: number }> => {
    const res = await fetchApi(`/genai/chats/${chatId}/messages/${messageId}/activate`, {
      method: "PATCH",
    });
    return parseJsonOrThrow(res);
  },

  setFeedback: async (messageId: number, rating: "up" | "down" | null): Promise<{ messageId: number; rating: "up" | "down" | null }> => {
    const res = await fetchApi(`/genai/messages/${messageId}/feedback`, {
      method: "POST",
      data: { rating },
    });
    return parseJsonOrThrow(res);
  },

  streamMessage: async (
    chatId: number,
    payload: { content: string; profile?: GenAiProfile; editMessageId?: number },
    handlers: StreamEventHandlers,
    signal?: AbortSignal
  ): Promise<void> => {
    await consumeGenAiSse(
      `/genai/chats/${chatId}/messages`,
      { ...payload, stream: true },
      handlers,
      signal
    );
  },

  streamRegenerate: async (
    chatId: number,
    messageId: number,
    payload: { profile?: GenAiProfile },
    handlers: StreamEventHandlers,
    signal?: AbortSignal
  ): Promise<void> => {
    await consumeGenAiSse(
      `/genai/chats/${chatId}/messages/${messageId}/regenerate`,
      { ...payload, stream: true },
      handlers,
      signal
    );
  },

  // Admin endpoints
  adminGetSettings: async (): Promise<GenAiAdminSettingsResponse> => {
    const res = await fetchApi("/genai/admin/settings");
    return parseJsonOrThrow(res);
  },

  adminUpdateSettings: async (
    payload: Partial<Omit<GenAiAdminSettings, "updatedAt">>
  ): Promise<GenAiAdminSettings> => {
    const res = await fetchApi("/genai/admin/settings", {
      method: "PATCH",
      data: payload,
    });
    return parseJsonOrThrow(res);
  },

  adminGetStats: async (): Promise<GenAiAdminStats> => {
    const res = await fetchApi("/genai/admin/stats");
    return parseJsonOrThrow(res);
  },

  adminRunHealthCheck: async (): Promise<GenAiHealthCheckReport> => {
    const res = await fetchApi("/genai/admin/health-check", { method: "POST" });
    return parseJsonOrThrow(res);
  },
};

async function consumeGenAiSse(
  endpoint: string,
  body: Record<string, unknown>,
  handlers: StreamEventHandlers,
  signal?: AbortSignal
): Promise<void> {
  let response: Response;
  try {
    response = await fetchApi(endpoint, {
      method: "POST",
      data: body,
      headers: {
        Accept: "text/event-stream",
      },
      signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError" || signal?.aborted) {
      handlers.onCancelled?.({ messageId: 0, message: "Yanıt üretimi durduruldu." });
      return;
    }
    handlers.onError?.({
      code: "NETWORK_ERROR",
      message: "Bağlantı kurulamadı. Lütfen internet bağlantını kontrol edip tekrar dene.",
    });
    return;
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();

  if (!response.ok || contentType.includes("application/json")) {
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success) {
      handlers.onError?.({
        code: json?.error?.code || "REQUEST_FAILED",
        message: json?.error?.message || "Yanıt alınamadı. Lütfen tekrar dene.",
        resetAt: json?.error?.resetAt || null,
      });
      return;
    }
    // Non-streaming success fallback
    if (json.data?.userMessage && json.data?.assistantMessage) {
      handlers.onMeta?.({
        chatId: json.data.chatId,
        chatTitle: json.data.chatTitle,
        profile: json.data.assistantMessage.profile,
        userMessage: json.data.userMessage,
        assistantMessage: json.data.assistantMessage,
      });
      handlers.onDone?.({
        message: json.data.assistantMessage,
        usage: json.data.usage,
      });
    }
    return;
  }

  if (!response.body) {
    handlers.onError?.({
      code: "EMPTY_STREAM",
      message: "Yanıt akışı başlatılamadı.",
    });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() || "";

      for (const frame of frames) {
        const lines = frame.split(/\r?\n/);
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const ev = JSON.parse(jsonStr);
            if (ev.type === "meta") {
              handlers.onMeta?.(ev);
            } else if (ev.type === "delta" && typeof ev.delta === "string") {
              handlers.onDelta?.(ev.delta, ev.messageId);
            } else if (ev.type === "done" && ev.message) {
              handlers.onDone?.({ message: ev.message, usage: ev.usage });
            } else if (ev.type === "cancelled") {
              handlers.onCancelled?.({
                messageId: ev.messageId,
                partialContent: ev.partialContent,
                message: ev.error?.message || "Yanıt üretimi durduruldu.",
              });
            } else if (ev.type === "error") {
              handlers.onError?.({
                code: ev.error?.code || "PROVIDER_ERROR",
                message: ev.error?.message || "Yanıt üretilirken bir hata oluştu.",
                messageId: ev.messageId,
              });
            }
          } catch {
            // Skip malformed chunks safely
          }
        }
      }
    }
  } catch (err: any) {
    if (err?.name === "AbortError" || signal?.aborted) {
      handlers.onCancelled?.({ messageId: 0, message: "Yanıt üretimi durduruldu." });
    } else {
      handlers.onError?.({
        code: "STREAM_INTERRUPTED",
        message: "Yanıt akışı kesildi. Lütfen tekrar dene.",
      });
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore
    }
  }
}
