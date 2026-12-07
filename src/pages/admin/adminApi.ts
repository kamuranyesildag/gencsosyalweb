import { fetchApi, type ApiResponse } from "../../lib/api";
import type {
  AdminActorProfile,
  AdminOverviewData,
  AdminQuickSearchResult,
  AdminUserItem,
  AuditLogItem,
  LegalRequestItem,
  ModerationActionItem,
  ModerationQueueItem,
  PlatformSettingsConfig,
  UserConsentItem,
} from "./types";

async function requestJson<T>(
  endpoint: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const res = await fetchApi(endpoint, options);
  const parsed = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (parsed && typeof parsed.success === "boolean") {
    return parsed;
  }
  return {
    success: false,
    error: {
      code: `HTTP_${res.status}`,
      message: res.ok ? "Geçersiz sunucu yanıtı." : `İstek başarısız oldu (${res.status}).`,
    },
  };
}

export const adminApi = {
  getMe: () => requestJson<AdminActorProfile>("/admin/v2/me"),

  getOverview: () => requestJson<AdminOverviewData>("/admin/v2/overview"),

  search: (q: string) =>
    requestJson<AdminQuickSearchResult>(`/admin/v2/search?q=${encodeURIComponent(q)}`),

  getModerationQueue: (status = "PENDING") =>
    requestJson<{ items: ModerationQueueItem[]; childSafetyCount: number; totalCount: number }>(
      `/admin/v2/moderation/queue?status=${encodeURIComponent(status)}`
    ),

  issueSanction: (payload: {
    userId: number;
    actionType: "warn" | "mute" | "suspend" | "ban";
    durationHours?: number | null;
    ruleCode: string;
    reason: string;
    reportId?: number | null;
    removeContent?: boolean;
    targetContentType?: "post" | "comment" | "user" | "community" | null;
    targetContentId?: number | string | null;
  }) =>
    requestJson<{ sanction: ModerationActionItem; snapshotArchived: boolean }>(
      "/admin/v2/moderation/sanction",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  dismissReport: (reportId: number, reason: string) =>
    requestJson(`/admin/v2/moderation/reports/${reportId}/dismiss`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  getModerationActions: () => requestJson<ModerationActionItem[]>("/admin/v2/moderation/actions"),

  updateAppealStatus: (
    actionId: number,
    appealStatus: "none" | "pending" | "approved" | "rejected",
    reason: string
  ) =>
    requestJson<ModerationActionItem>(`/admin/v2/moderation/actions/${actionId}/appeal`, {
      method: "PATCH",
      body: JSON.stringify({ appealStatus, reason }),
    }),

  getLegalRequests: (params?: { status?: string; type?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.type) qs.set("type", params.type);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<LegalRequestItem[]>(`/admin/v2/legal/requests${suffix}`);
  },

  createLegalRequest: (payload: {
    type: LegalRequestItem["type"];
    priority?: LegalRequestItem["priority"];
    requesterInfo: string;
    targetType: "post" | "comment" | "user" | "community" | "content";
    targetRef: string;
    legalBasis: string;
    dueAt?: string;
  }) =>
    requestJson<LegalRequestItem>("/admin/v2/legal/requests", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateLegalRequest: (
    id: number,
    payload: {
      status?: LegalRequestItem["status"];
      priority?: LegalRequestItem["priority"];
      resolutionNote?: string;
      executeTakedown?: boolean;
    }
  ) =>
    requestJson<LegalRequestItem & { contentRemoved?: boolean }>(`/admin/v2/legal/requests/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getLegalSnapshot: (id: number) =>
    requestJson<{
      requestCode: string;
      verified: boolean;
      sha256: string;
      archivedAt: string;
      payload: Record<string, unknown>;
    }>(`/admin/v2/legal/requests/${id}/snapshot`),

  getUserConsents: (params?: { policyType?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.policyType) qs.set("policyType", params.policyType);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<{
      items: UserConsentItem[];
      summary: Array<{ policyType: string; policyVersion: string; count: number }>;
    }>(`/admin/v2/legal/consents${suffix}`);
  },

  anonymizeKvkkUser: (userId: number, reason: string, legalRequestId?: number | null) =>
    requestJson<{ userId: number; anonymizedUsername: string; anonymizedAt: string }>(
      `/admin/v2/kvkk/anonymize/${userId}`,
      {
        method: "POST",
        body: JSON.stringify({ reason, legalRequestId: legalRequestId ?? null }),
      }
    ),

  async downloadLegalExport(params: {
    format: "json" | "csv";
    scope: "all" | "audit" | "legal" | "moderation" | "consents";
    from?: string;
    to?: string;
  }): Promise<{ sha256: string; filename: string }> {
    const qs = new URLSearchParams();
    qs.set("format", params.format);
    qs.set("scope", params.scope);
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);

    const res = await fetchApi(`/admin/v2/legal/export?${qs.toString()}`, {
      method: "GET",
    });

    if (!res.ok) {
      let msg = "Hukuki rapor indirilemedi.";
      try {
        const err = await res.json();
        msg = err?.error?.message || msg;
      } catch {
        // ignore parse failure
      }
      throw new Error(msg);
    }

    const sha256 = res.headers.get("X-Content-SHA256") || "";
    const cd = res.headers.get("Content-Disposition") || "";
    const match = cd.match(/filename="([^"]+)"/);
    const filename =
      match?.[1] ||
      `gencsosyal-hukuki-rapor-${params.scope}-${new Date().toISOString().slice(0, 10)}.${params.format}`;

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    return { sha256, filename };
  },

  getAuditLogs: (params?: {
    page?: number;
    limit?: number;
    action?: string;
    ip?: string;
    q?: string;
    from?: string;
    to?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.action) qs.set("action", params.action);
    if (params?.ip) qs.set("ip", params.ip);
    if (params?.q) qs.set("q", params.q);
    if (params?.from) qs.set("from", params.from);
    if (params?.to) qs.set("to", params.to);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<{
      items: AuditLogItem[];
      total: number;
      page: number;
      totalPages: number;
      availableActions: string[];
    }>(`/admin/v2/audit-logs${suffix}`);
  },

  getSettings: () => requestJson<PlatformSettingsConfig>("/admin/v2/settings"),

  updateSettings: (
    patch: Partial<Omit<PlatformSettingsConfig, "updatedBy" | "updatedAt">> & { reason?: string }
  ) =>
    requestJson<PlatformSettingsConfig>("/admin/v2/settings", {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  getUsers: (params?: { page?: number; q?: string; role?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.q) qs.set("q", params.q);
    if (params?.role) qs.set("role", params.role);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<{
      items: AdminUserItem[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/admin/v2/users${suffix}`);
  },

  updateUserRole: (
    userId: number,
    role: "USER" | "MODERATOR" | "COMPLIANCE_OFFICER" | "SUPER_ADMIN",
    reason: string
  ) =>
    requestJson<{ id: number; username: string; role: string }>(`/admin/v2/users/${userId}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role, reason }),
    }),
};
