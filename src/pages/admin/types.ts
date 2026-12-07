export type AdminRole = "super_admin" | "moderator" | "compliance_officer";

export type AdminSectionId =
  | "overview"
  | "moderation"
  | "legal"
  | "audit"
  | "settings"
  | "legacy";

export interface AdminActorProfile {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  rawRole: string;
  adminRole: AdminRole;
  permissions: {
    canViewOverview: boolean;
    canModerate: boolean;
    canManageLegal: boolean;
    canExportLegal: boolean;
    canAnonymizeKvkk: boolean;
    canViewAuditLogs: boolean;
    canManageSettings: boolean;
    canManageRoles: boolean;
  };
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    newUsers7d: number;
    minorUsers: number;
    bannedUsers: number;
    pendingReports: number;
    childSafetyUrgentCount: number;
    openLegalRequests: number;
    overdueLegalRequests: number;
    sanctions7d: number;
  };
  realtime: {
    activeWsConnections: number;
    channels: Record<string, number>;
  };
  genaiQuota: {
    fastRequestsToday: number;
    deepRequestsToday: number;
    totalRequestsToday: number;
    fastDailyLimitPerUser: number;
    deepDailyLimitPerUser: number;
  };
  platformStatus: {
    maintenanceMode: boolean;
    bannerEnabled: boolean;
    bannerSeverity: "info" | "warning" | "critical";
    registrationEnabled: boolean;
  };
  systemHealth: {
    status: "healthy" | "degraded";
    dbLatencyMs: number;
    uptimeSeconds: number;
    memoryRssMb: number;
    heapUsedMb: number;
    nodeVersion: string;
  };
  recentAuditLogs: Array<{
    id: number;
    action: string;
    targetType: string;
    targetId: string;
    reason: string | null;
    ipAddress: string | null;
    createdAt: string;
    actorUsername: string | null;
  }>;
}

export interface ModerationQueueItem {
  id: number;
  reporterId: number;
  reporterUsername: string | null;
  targetType: string;
  targetId: number;
  reason: string;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
  isChildSafety: boolean;
  priority: "critical" | "high" | "normal";
  targetUserId: number | null;
  targetUser: {
    id: number;
    username: string;
    displayName: string | null;
    isActive: boolean;
    isMinor: boolean;
    ageVerificationStatus: string;
    role: string;
  } | null;
  priorSanctionsCount: number;
  contentPreview: string | null;
  moderationStatus: string | null;
}

export interface ModerationActionItem {
  id: number;
  userId: number;
  actorId: number | null;
  reportId: number | null;
  actionType: "warn" | "mute" | "suspend" | "ban";
  expiresAt: string | null;
  ruleCode: string;
  reason: string;
  appealStatus: "none" | "pending" | "approved" | "rejected";
  targetContentType: string | null;
  targetContentId: string | null;
  createdAt: string;
  targetUsername: string | null;
  targetIsMinor: boolean | null;
}

export interface LegalRequestItem {
  id: number;
  requestCode: string;
  type: "5651_takedown" | "kvkk_export" | "kvkk_erasure" | "child_safety" | "copyright";
  status: "open" | "in_review" | "resolved" | "rejected";
  priority: "critical" | "high" | "normal" | "low";
  requesterInfo: string;
  targetType: string;
  targetRef: string;
  legalBasis: string;
  dueAt: string;
  resolutionNote: string | null;
  hasSnapshot: boolean;
  assignedTo: number | null;
  resolvedBy: number | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserConsentItem {
  id: number;
  userId: number;
  username: string | null;
  policyType: "terms" | "privacy" | "kvkk";
  policyVersion: string;
  acceptedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface AuditLogItem {
  id: number;
  actorId: number;
  actorUsername: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadataJson: Record<string, unknown> | null;
  createdAt: string;
}

export interface PlatformSettingsConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  bannerEnabled: boolean;
  bannerText: string;
  bannerSeverity: "info" | "warning" | "critical";
  bannerLink: string | null;
  registrationEnabled: boolean;
  genaiFastDailyLimit: number;
  genaiDeepDailyLimit: number;
  updatedBy: number | null;
  updatedAt: string;
}

export interface AdminUserItem {
  id: number;
  username: string;
  email: string;
  role: string;
  normalizedAdminRole: AdminRole | null;
  isActive: boolean;
  isVerified: boolean;
  isMinor: boolean;
  ageVerificationStatus: string;
  twoFactorEnabled: boolean;
  banReason: string | null;
  banExpiresAt: string | null;
  createdAt: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface AdminQuickSearchResult {
  users: Array<{
    id: number;
    username: string;
    email: string;
    role: string;
    isActive: boolean;
    isMinor: boolean;
    displayName: string | null;
  }>;
  reports: Array<{
    id: number;
    targetType: string;
    targetId: number;
    reason: string;
    status: string;
    createdAt: string;
  }>;
  legalRequests: Array<{
    id: number;
    requestCode: string;
    type: string;
    status: string;
    priority: string;
    targetRef: string;
    requesterInfo: string;
  }>;
}
