import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Link, useNavigate } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck,
  User,
  KeyRound,
  Smartphone,
  Monitor,
  BadgeCheck,
  Download,
  Lock,
  Globe,
  Rocket,
  Gamepad2,
  Trophy,
  Users,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Camera,
  Loader2,
  Mail,
  LogOut,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  FileJson,
  Shield,
  AtSign,
  MapPin,
  EyeOff,
  ExternalLink,
  RefreshCw,
  Crown,
  Repeat,
  UserPlus,
  X,
  Info,
  Bell,
  Palette,
  LayoutGrid,
  UserCheck,
  HelpCircle,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import type { GencOneSection } from "../../context/useGencOneSheet";
import { Avatar } from "../ui/Avatar";
import { triggerHaptic } from "../../utils/haptics";
import { confirmDialog } from "../ui/ConfirmDialog";
import { VerifiedBadge, VERIFICATION_CATEGORY_META } from "../VerifiedBadge";
import { SettingsPrivacy } from "./SettingsPrivacy";
import { SettingsNotifications } from "./SettingsNotifications";
import { SettingsAppearance } from "./SettingsAppearance";
import { SettingsChildSafety } from "./SettingsChildSafety";
import { SettingsSupport } from "./SettingsSupport";
import { SettingsProjects } from "../SettingsProjects";
import { SettingsInvites } from "../SettingsInvites";
import { SettingsVerification } from "../SettingsVerification";
import { formatDistanceToNow } from "date-fns";
import { tr } from "date-fns/locale/tr";

export type { GencOneSection };

const VALID_GENCONE_SECTIONS: ReadonlySet<GencOneSection> = new Set([
  "hub",
  "profiles",
  "experiences",
  "security",
  "personal",
  "data",
  "privacy",
  "notifications",
  "appearance",
  "child-safety",
  "projects",
  "invites",
  "subscriptions",
  "verification",
  "accounts",
  "support",
]);

class GencOneSubViewErrorBoundary extends React.Component<
  {
    sectionKey: string;
    onBackToHub: () => void;
    children: React.ReactNode;
  },
  { hasError: boolean }
> {
  constructor(props: {
    sectionKey: string;
    onBackToHub: () => void;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { sectionKey: string }) {
    if (prevProps.sectionKey !== this.props.sectionKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown) {
    console.error("Genç One alt görünüm hatası:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="m3-card rounded-[24px] p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Bu bölüm şu anda yüklenemedi
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
              Geçici bir veri veya bağlantı sorunu oluştu. Hesaplar Merkezine
              dönerek tekrar deneyebilirsiniz.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              Tekrar Dene
            </button>
            <button
              type="button"
              onClick={this.props.onBackToHub}
              className="px-4 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer"
            >
              Hesaplar Merkezine Dön
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

interface VerificationCriterionItem {
  key: string;
  label: string;
  passed: boolean;
  currentValue: string | number;
  requiredValue: string | number;
  summary: string;
  reasonIfUnmet?: string;
}

interface VerificationEligibilityData {
  isEligible: boolean;
  canApplyNow: boolean;
  blockingReason: string | null;
  metrics?: {
    followerCount: number;
    requiredFollowers: number;
    accountAgeDays: number;
    requiredAccountAgeDays: number;
    profileCompletionScore: number;
    missingProfileFields: string[];
    postsLast30Days: number;
    commentsLast30Days: number;
    projectsCount: number;
  };
  criteria?: Record<string, VerificationCriterionItem>;
}

interface SettingsGencOneProps {
  profileData: any;
  setProfileData: React.Dispatch<React.SetStateAction<any>>;
  email: string;
  username: string;
  showMsg: (text: string, type?: "success" | "error") => void;
  loadProfile: () => Promise<void>;
  onNavigateTab?: (tab: any) => void;
  is2FAEnabled?: boolean;
  on2FAChange?: (enabled: boolean) => void;
  onEmailChange?: (newEmail: string) => void;
  onUsernameChange?: (newUsername: string) => void;
  initialSection?: GencOneSection;
  externalSection?: GencOneSection;
  onExternalSectionChange?: (section: GencOneSection) => void;
  isSheet?: boolean;
  onRequestCloseSheet?: () => void;
}

interface ExperiencePrefs {
  syncAvatarAndName: boolean;
  singleSignOnEcosystem: boolean;
  teknofestPortfolioSync: boolean;
  youthLeagueRankSync: boolean;
  gencQuizBadgeSync: boolean;
  loginSecurityAlerts: boolean;
}

const DEFAULT_EXPERIENCE_PREFS: ExperiencePrefs = {
  syncAvatarAndName: true,
  singleSignOnEcosystem: true,
  teknofestPortfolioSync: true,
  youthLeagueRankSync: true,
  gencQuizBadgeSync: true,
  loginSecurityAlerts: true,
};

function maskSessionIp(rawIp?: string | null): string | null {
  if (!rawIp) return null;
  const firstIp = String(rawIp).split(",")[0].trim().replace(/^::ffff:/, "");
  if (!firstIp) return null;
  const ipv4Parts = firstIp.split(".");
  if (ipv4Parts.length === 4) {
    return `${ipv4Parts[0]}.${ipv4Parts[1]}.***.***`;
  }
  if (firstIp.includes(":")) {
    const ipv6Parts = firstIp.split(":").filter(Boolean);
    if (ipv6Parts.length >= 2) {
      return `${ipv6Parts[0]}:${ipv6Parts[1]}:****:****`;
    }
    return "****:****";
  }
  return "***.***.***.***";
}

function parseUserAgentInfo(uaString?: string | null): {
  browser: string;
  os: string;
} {
  const ua = uaString || "";
  let browser = "Tarayıcı";
  if (ua.includes("Edg/") || ua.includes("EdgA/") || ua.includes("EdgiOS/")) {
    browser = "Edge";
  } else if (ua.includes("OPR/") || ua.includes("Opera/")) {
    browser = "Opera";
  } else if (ua.includes("SamsungBrowser/")) {
    browser = "Samsung Internet";
  } else if (ua.includes("Firefox/") || ua.includes("FxiOS/")) {
    browser = "Firefox";
  } else if (ua.includes("Chrome/") || ua.includes("CriOS/")) {
    browser = "Chrome";
  } else if (ua.includes("Safari/")) {
    browser = "Safari";
  }

  let os = "Cihaz";
  if (ua.includes("Android")) {
    os = "Android";
  } else if (
    ua.includes("iPhone") ||
    ua.includes("iPad") ||
    ua.includes("iPod")
  ) {
    os = "iOS";
  } else if (ua.includes("Windows")) {
    os = "Windows";
  } else if (ua.includes("Mac OS X") || ua.includes("Macintosh")) {
    os = "macOS";
  } else if (ua.includes("CrOS")) {
    os = "ChromeOS";
  } else if (ua.includes("Linux")) {
    os = "Linux";
  }

  return { browser, os };
}

function sanitizeSessionRecord(s: any) {
  const parsed = parseUserAgentInfo(s?.deviceInfo);
  const browser =
    s?.browser && s.browser !== "Bilinmeyen Tarayıcı"
      ? s.browser
      : parsed.browser;
  const os =
    s?.os && s.os !== "Bilinmeyen OS" ? s.os : parsed.os;

  return {
    id: s?.id,
    deviceInfo: s?.deviceInfo || null,
    browser,
    os,
    ipAddress: maskSessionIp(s?.ipAddress),
    createdAt: s?.createdAt || null,
    lastActiveAt: s?.lastActiveAt || null,
    isCurrent: Boolean(s?.isCurrent),
  };
}

function formatCriterionBadgeText(crit: VerificationCriterionItem): string {
  const reqStr = String(crit.requiredValue ?? "").trim();
  const curStr = String(crit.currentValue ?? "").trim();
  if (typeof crit.requiredValue === "number" && typeof crit.currentValue === "number") {
    return `${crit.currentValue.toLocaleString("tr-TR")} / ${crit.requiredValue.toLocaleString("tr-TR")}`;
  }
  if (reqStr.length > 0 && reqStr.length <= 10 && !curStr.includes("/")) {
    return `${curStr} / ${reqStr}`;
  }
  return curStr || (crit.passed ? "Uygun" : "Eksik");
}

export function SettingsGencOne({
  profileData,
  setProfileData,
  email: initialEmail,
  username,
  showMsg,
  onNavigateTab,
  is2FAEnabled: propIs2FAEnabled,
  on2FAChange,
  onEmailChange,
  onUsernameChange,
  initialSection = "hub",
  externalSection,
  onExternalSectionChange,
  isSheet = false,
  onRequestCloseSheet,
}: SettingsGencOneProps) {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuthStore();
  const {
    accounts: linkedAccounts,
    loading: linkedAccountsLoading,
    switchingId,
    fetchAccounts: fetchLinkedAccounts,
    switchAccount,
    unlinkAccount,
    openSwitcher,
  } = useAccountSwitcherModal();
  const [internalSection, setInternalSection] =
    useState<GencOneSection>(initialSection);
  const [sectionHistory, setSectionHistory] = useState<GencOneSection[]>([]);
  const rawSection = externalSection ?? internalSection;
  const section: GencOneSection = VALID_GENCONE_SECTIONS.has(rawSection)
    ? rawSection
    : "hub";

  const setSection = useCallback(
    (next: GencOneSection) => {
      const safeNext: GencOneSection = VALID_GENCONE_SECTIONS.has(next)
        ? next
        : "hub";
      if (onExternalSectionChange) {
        onExternalSectionChange(safeNext);
      } else {
        setInternalSection(safeNext);
      }
    },
    [onExternalSectionChange]
  );

  const navigateSection = useCallback(
    (next: GencOneSection) => {
      if (next === "hub") {
        setSectionHistory([]);
        setSection("hub");
        return;
      }
      if (next !== section) {
        setSectionHistory((prev) => [...prev, section]);
        setSection(next);
      }
    },
    [section, setSection]
  );

  const goBackSection = useCallback(() => {
    if (sectionHistory.length === 0) {
      setSection("hub");
      return;
    }
    const target = sectionHistory[sectionHistory.length - 1] || "hub";
    setSectionHistory((prev) => prev.slice(0, -1));
    setSection(target);
  }, [sectionHistory, setSection]);

  useEffect(() => {
    if (externalSection === "hub") {
      setSectionHistory([]);
    }
  }, [externalSection]);

  const [showMoreInfo, setShowMoreInfo] = useState(false);

  // Shared live telemetry from backend — initialize 2FA immediately from parent prop or auth store
  const [sessions, setSessions] = useState<any[]>([]);
  const [sessionsInitialLoading, setSessionsInitialLoading] = useState(true);
  const [sessionsRefreshing, setSessionsRefreshing] = useState(false);
  const [is2FAEnabled, setIs2FAEnabled] = useState<boolean>(() =>
    Boolean(propIs2FAEnabled ?? user?.twoFactorEnabled)
  );
  const [recoveryCodesRemaining, setRecoveryCodesRemaining] = useState<
    number | null
  >(null);
  const [safetyData, setSafetyData] = useState<any>(null);
  const [verificationState, setVerificationState] = useState<{
    isVerified: boolean;
    category: string | null;
    verifiedAt: string | null;
    activeStatus: string | null;
    passedCriteria: number;
    totalCriteria: number;
    eligibility: VerificationEligibilityData | null;
  }>({
    isVerified: Boolean(user?.isVerified),
    category: (user as any)?.verificationCategory || null,
    verifiedAt: null,
    activeStatus: null,
    passedCriteria: 0,
    totalCriteria: 7,
    eligibility: null,
  });
  const [stats, setStats] = useState({
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    projectsCount: 0,
    createdAt: null as string | null,
  });

  // Connected Experiences Preferences (persisted in profileCustomization.gencOne + localStorage fallback)
  const [expPrefs, setExpPrefs] = useState<ExperiencePrefs>(() => {
    try {
      const saved = localStorage.getItem("genc_one_experience_prefs");
      if (saved) return { ...DEFAULT_EXPERIENCE_PREFS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_EXPERIENCE_PREFS;
  });
  const [savingExp, setSavingExp] = useState(false);

  // Profile Edit Sub-view states
  const safeProfile = profileData || {};
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [usernameInput, setUsernameInput] = useState(
    username || user?.username || ""
  );
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);

  // Security Sub-view states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [secLoading, setSecLoading] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [setupMode, setSetupMode] = useState(false);
  const [setupSecret, setSetupSecret] = useState("");
  const [setupQrUrl, setSetupQrUrl] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [regenMode, setRegenMode] = useState(false);
  const [regenPassword, setRegenPassword] = useState("");
  const [disableMode, setDisableMode] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");

  // Personal Info Sub-view states
  const [emailInput, setEmailInput] = useState(initialEmail || user?.email || "");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [delete2FACode, setDelete2FACode] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Data Export state
  const [exportingData, setExportingData] = useState(false);

  // Stable refs to prevent inline callbacks from causing telemetry reload loops
  const on2FAChangeRef = React.useRef(on2FAChange);
  on2FAChangeRef.current = on2FAChange;
  const onEmailChangeRef = React.useRef(onEmailChange);
  onEmailChangeRef.current = onEmailChange;
  const onUsernameChangeRef = React.useRef(onUsernameChange);
  onUsernameChangeRef.current = onUsernameChange;
  const loadedTelemetryUserIdRef = React.useRef<number | null>(null);
  const hasLoadedSessionsOnceRef = React.useRef(false);

  useEffect(() => {
    if (initialEmail) {
      setEmailInput(initialEmail);
    }
  }, [initialEmail]);

  const effectiveUsername = username || user?.username || "";

  useEffect(() => {
    if (effectiveUsername) {
      setUsernameInput(effectiveUsername);
    }
  }, [effectiveUsername]);

  useEffect(() => {
    if (propIs2FAEnabled !== undefined) {
      setIs2FAEnabled(Boolean(propIs2FAEnabled));
    } else if (user?.twoFactorEnabled !== undefined) {
      setIs2FAEnabled(Boolean(user.twoFactorEnabled));
    }
  }, [propIs2FAEnabled, user?.twoFactorEnabled]);

  const sync2FAState = useCallback(
    (enabled: boolean) => {
      setIs2FAEnabled(enabled);
      on2FAChangeRef.current?.(enabled);
      const currentAuthUser = useAuthStore.getState().user;
      if (currentAuthUser && currentAuthUser.twoFactorEnabled !== enabled) {
        setUser({ ...currentAuthUser, twoFactorEnabled: enabled });
      }
    },
    [setUser]
  );

  const currentDisplayName =
    safeProfile?.displayName !== undefined &&
    safeProfile?.displayName !== null &&
    safeProfile.displayName !== ""
      ? safeProfile.displayName
      : user?.displayName || "";
  const currentAvatar = safeProfile?.avatarUrl || user?.avatarUrl || "";
  const currentCover = safeProfile?.coverUrl || user?.coverUrl || "";

  const refreshSessionsOnly = useCallback(async () => {
    setSessionsRefreshing(true);
    try {
      const sessRes = await fetchApi("/auth/sessions").catch(() => null);
      if (sessRes && sessRes.ok) {
        const sessJson = await sessRes.json().catch(() => null);
        if (Array.isArray(sessJson?.data)) {
          setSessions(sessJson.data.map(sanitizeSessionRecord));
        }
      }
    } catch (e) {
      console.error("Oturum yenileme hatası:", e);
    } finally {
      hasLoadedSessionsOnceRef.current = true;
      setSessionsInitialLoading(false);
      setSessionsRefreshing(false);
    }
  }, []);

  const loadCenterTelemetry = useCallback(async () => {
    if (!hasLoadedSessionsOnceRef.current) {
      setSessionsInitialLoading(true);
    }
    try {
      const [meRes, twoFARes, sessRes, custRes, verRes, childRes] =
        await Promise.all([
          fetchApi("/auth/me").catch(() => null),
          fetchApi("/auth/2fa/status").catch(() => null),
          fetchApi("/auth/sessions").catch(() => null),
          fetchApi("/users/me/customization").catch(() => null),
          fetchApi("/verification/me").catch(() => null),
          fetchApi("/child-safety/status").catch(() => null),
        ]);

      let resolved2FA: boolean | undefined;

      if (twoFARes && twoFARes.ok) {
        const twoFAJson = await twoFARes.json().catch(() => null);
        if (twoFAJson?.success && twoFAJson.data) {
          resolved2FA = Boolean(twoFAJson.data.twoFactorEnabled);
          if (typeof twoFAJson.data.recoveryCodesRemaining === "number") {
            setRecoveryCodesRemaining(twoFAJson.data.recoveryCodesRemaining);
          }
        }
      }

      if (meRes && meRes.ok) {
        const meJson = await meRes.json().catch(() => null);
        if (meJson?.success && meJson.data) {
          resolved2FA = Boolean(resolved2FA || meJson.data.twoFactorEnabled);
          if (meJson.data.email) setEmailInput(meJson.data.email);
        }
      }

      if (sessRes && sessRes.ok) {
        const sessJson = await sessRes.json().catch(() => null);
        if (Array.isArray(sessJson?.data)) {
          setSessions(sessJson.data.map(sanitizeSessionRecord));
        }
      }

      if (custRes && custRes.ok) {
        const custJson = await custRes.json().catch(() => null);
        if (custJson?.success && custJson.data) {
          if (custJson.data.twoFactorEnabled !== undefined) {
            resolved2FA = Boolean(
              resolved2FA || custJson.data.twoFactorEnabled
            );
          }
          setStats({
            followersCount: custJson.data.followersCount || 0,
            followingCount: custJson.data.followingCount || 0,
            postsCount: custJson.data.postsCount || 0,
            projectsCount: custJson.data.projectsCount || 0,
            createdAt: custJson.data.createdAt || null,
          });
        }
      }

      if (resolved2FA !== undefined) {
        sync2FAState(resolved2FA);
      }

      if (verRes && verRes.ok) {
        const verJson = await verRes.json().catch(() => null);
        if (verJson?.success) {
          const reqs = Array.isArray(verJson.data) ? verJson.data : [];
          const active = reqs.find((r: any) =>
            ["pending", "under_review", "info_required"].includes(r.status)
          );
          const crit = verJson.eligibility?.criteria
            ? Object.values(verJson.eligibility.criteria)
            : [];
          const passed = crit.filter((c: any) => c?.passed).length;

          setVerificationState({
            isVerified: Boolean(verJson.currentVerification?.isVerified),
            category:
              verJson.currentVerification?.verificationCategory ||
              active?.category ||
              null,
            verifiedAt: verJson.currentVerification?.verifiedAt || null,
            activeStatus: active?.status || null,
            passedCriteria: passed,
            totalCriteria: crit.length || 7,
            eligibility: verJson.eligibility || null,
          });
        }
      }

      if (childRes && childRes.ok) {
        const childJson = await childRes.json().catch(() => null);
        if (childJson?.success) setSafetyData(childJson.data);
      }
    } catch (e) {
      console.error("Genç One telemetry error:", e);
    } finally {
      hasLoadedSessionsOnceRef.current = true;
      setSessionsInitialLoading(false);
    }
  }, [sync2FAState]);

  useEffect(() => {
    const uid = user?.id ?? null;
    if (
      loadedTelemetryUserIdRef.current === uid &&
      hasLoadedSessionsOnceRef.current
    ) {
      return;
    }
    loadedTelemetryUserIdRef.current = uid;
    loadCenterTelemetry();
    fetchLinkedAccounts();
  }, [user?.id, loadCenterTelemetry, fetchLinkedAccounts]);

  const navigateWithSheetClose = useCallback(
    (path: string, settingsTab?: string) => {
      if (settingsTab && onNavigateTab && !isSheet) {
        onNavigateTab(settingsTab);
        return;
      }
      onRequestCloseSheet?.();
      navigate(path);
    },
    [isSheet, navigate, onNavigateTab, onRequestCloseSheet]
  );

  // --- HANDLERS ---

  const handleToggleExperience = (key: keyof ExperiencePrefs) => {
    setSavingExp(true);
    const updated = { ...expPrefs, [key]: !expPrefs[key] };
    setExpPrefs(updated);
    try {
      localStorage.setItem("genc_one_experience_prefs", JSON.stringify(updated));
    } catch {}
    setTimeout(() => {
      setSavingExp(false);
      showMsg("Genç One bağlantılı deneyim tercihiniz senkronize edildi.");
    }, 180);
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "avatar" | "cover"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      showMsg("Sadece JPEG, PNG, GIF veya WEBP formatları desteklenir.", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showMsg("Dosya boyutu 10MB'dan küçük olmalıdır.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    const isAvatar = type === "avatar";
    if (isAvatar) setUploadingAvatar(true);
    else setUploadingCover(true);

    try {
      const res = await fetchApi("/media/upload", {
        method: "POST",
        data: formData,
      });
      const json = await res.json();
      if (json.success && json.data?.url) {
        const uploadedUrl = json.data.url;
        setProfileData((prev: any) => ({
          ...prev,
          [isAvatar ? "avatarUrl" : "coverUrl"]: uploadedUrl,
        }));

        const updateRes = await fetchApi("/users/me", {
          method: "PATCH",
          data: { [isAvatar ? "avatarUrl" : "coverUrl"]: uploadedUrl },
        });

        if (updateRes.ok) {
          if (user) {
            setUser({
              ...user,
              [isAvatar ? "avatarUrl" : "coverUrl"]: uploadedUrl,
            });
          }
          showMsg(
            isAvatar
              ? "Genç One profil fotoğrafınız tüm deneyimlerde güncellendi."
              : "Kapak görseliniz güncellendi."
          );
        }
      } else {
        showMsg(json.error?.message || "Dosya yüklenemedi.", "error");
      }
    } catch {
      showMsg("Yükleme sırasında bir hata oluştu.", "error");
    } finally {
      if (isAvatar) setUploadingAvatar(false);
      else setUploadingCover(false);
      e.target.value = "";
    }
  };

  const handleSaveProfileIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUsername = usernameInput.trim().toLowerCase();
    if (
      cleanedUsername.length < 3 ||
      cleanedUsername.length > 30 ||
      !/^[a-z0-9_]+$/.test(cleanedUsername)
    ) {
      showMsg(
        "Kullanıcı adı 3-30 karakter olmalı; yalnızca İngilizce harf, rakam ve alt çizgi (_) içerebilir.",
        "error"
      );
      return;
    }

    setSavingProfile(true);
    try {
      const payload: Record<string, any> = {
        displayName: currentDisplayName,
        bio: safeProfile?.bio ?? "",
        location: safeProfile?.location ?? "",
        website: safeProfile?.website ?? "",
        avatarUrl: currentAvatar,
        coverUrl: currentCover,
      };
      if (cleanedUsername !== effectiveUsername.toLowerCase()) {
        payload.username = cleanedUsername;
      }

      const res = await fetchApi("/users/me", {
        method: "PATCH",
        data: payload,
      });
      const json = await res.json();
      if (json.success) {
        const updatedUsername = json.data?.username || cleanedUsername;
        onUsernameChangeRef.current?.(updatedUsername);
        if (user) {
          setUser({
            ...user,
            username: updatedUsername,
            displayName: payload.displayName,
            avatarUrl: payload.avatarUrl || user.avatarUrl,
            coverUrl: payload.coverUrl || user.coverUrl,
            bio: payload.bio,
            location: payload.location,
            website: payload.website,
          });
        }
        showMsg("Genç One kimlik bilgileriniz tüm servislerde senkronize edildi.");
      } else {
        showMsg(json.error?.message || "Güncelleme başarısız.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      return showMsg("Lütfen mevcut ve yeni şifrenizi girin.", "error");
    }
    if (newPassword !== confirmPassword) {
      return showMsg("Yeni şifreler birbiriyle eşleşmiyor.", "error");
    }
    if (newPassword.length < 8) {
      return showMsg("Yeni şifre en az 8 karakter olmalıdır.", "error");
    }
    if (
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      return showMsg(
        "Yeni şifre en az bir büyük harf, bir küçük harf ve bir rakam içermelidir.",
        "error"
      );
    }
    setSecLoading(true);
    try {
      const res = await fetchApi("/users/me/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (json.success) {
        showMsg("Genç One şifreniz başarıyla güncellendi.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        showMsg(json.error?.message || "Şifre güncellenemedi.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setSecLoading(false);
    }
  };

  const handleStart2FASetup = async () => {
    setSecLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/setup", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setSetupSecret(json.data.secret);
        setSetupQrUrl(json.data.otpauthUrl);
        setSetupMode(true);
      } else {
        if (json.error?.message?.toLowerCase().includes("zaten aktif")) {
          sync2FAState(true);
          setSetupMode(false);
          await loadCenterTelemetry();
          showMsg("İki faktörlü doğrulama Genç One hesabınızda zaten aktif.");
          return;
        }
        showMsg(json.error?.message || "2FA kurulumu başlatılamadı.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setSecLoading(false);
    }
  };

  const handleEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupCode.length !== 6) {
      return showMsg("Lütfen 6 haneli doğrulama kodunu girin.", "error");
    }
    setSecLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: setupCode }),
      });
      const json = await res.json();
      if (json.success) {
        sync2FAState(true);
        setSetupMode(false);
        setSetupCode("");
        const codes = json.data.recoveryCodes || [];
        setRecoveryCodes(codes);
        setRecoveryCodesRemaining(codes.length || 10);
        showMsg("İki faktörlü doğrulama Genç One hesabınızda etkinleştirildi.");
      } else {
        showMsg(json.error?.message || "Kod doğrulanamadı.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setSecLoading(false);
    }
  };

  const handleRegenerateRecoveryCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regenPassword) {
      return showMsg("Lütfen mevcut şifrenizi girin.", "error");
    }
    setSecLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/recovery-codes/regenerate", {
        method: "POST",
        data: { password: regenPassword },
      });
      const json = await res.json();
      if (json.success) {
        const codes = json.data?.recoveryCodes || [];
        setRecoveryCodes(codes);
        setRecoveryCodesRemaining(codes.length || 10);
        setRegenMode(false);
        setRegenPassword("");
        showMsg("Yeni yedek kurtarma kodlarınız oluşturuldu.");
      } else {
        showMsg(
          json.error?.message || "Kurtarma kodları yenilenemedi.",
          "error"
        );
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setSecLoading(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword || disableCode.trim().length < 6) {
      return showMsg(
        "Mevcut şifrenizi ve 6 haneli doğrulama kodunu (veya kurtarma kodunu) girin.",
        "error"
      );
    }
    setSecLoading(true);
    try {
      const res = await fetchApi("/auth/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: disablePassword,
          code: disableCode.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        sync2FAState(false);
        setRecoveryCodesRemaining(0);
        setRecoveryCodes([]);
        setDisableMode(false);
        setDisablePassword("");
        setDisableCode("");
        showMsg("İki faktörlü doğrulama devre dışı bırakıldı.");
      } else {
        showMsg(json.error?.message || "İşlem başarısız.", "error");
      }
    } catch (e: any) {
      showMsg(e.message || "Bağlantı hatası.", "error");
    } finally {
      setSecLoading(false);
    }
  };

  const handleRevokeSession = async (id: number) => {
    const confirmed = await confirmDialog(
      "Cihaz Oturumunu Kapat",
      "Bu cihazdaki Genç One oturumunu sonlandırmak istediğinize emin misiniz?"
    );
    if (!confirmed) return;
    setRevokingId(id);
    try {
      await fetchApi(`/auth/sessions/${id}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      showMsg("Cihaz oturumu başarıyla sonlandırıldı.");
    } catch {
      showMsg("Oturum kapatılamadı.", "error");
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeOtherSessions = async () => {
    const confirmed = await confirmDialog(
      "Diğer Tüm Cihazlardan Çıkış Yap",
      "Bu cihaz haricindeki tüm açık Genç One oturumlarını kapatmak istediğinize emin misiniz?"
    );
    if (!confirmed) return;
    try {
      await fetchApi("/auth/sessions/others", { method: "DELETE" });
      await refreshSessionsOnly();
      showMsg("Diğer tüm cihaz oturumları kapatıldı.");
    } catch {
      showMsg("Oturumlar kapatılamadı.", "error");
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailPassword) {
      return showMsg("E-posta değişikliği için mevcut şifrenizi girin.", "error");
    }
    setEmailLoading(true);
    try {
      const res = await fetchApi("/users/me/email", {
        method: "PUT",
        data: { email: emailInput.trim(), password: emailPassword },
      });
      const json = await res.json();
      if (json.success) {
        showMsg("Genç One ana e-posta adresiniz güncellendi.");
        setEmailPassword("");
        onEmailChangeRef.current?.(emailInput.trim());
        if (user) {
          setUser({ ...user, email: emailInput.trim() });
        }
      } else {
        showMsg(json.error?.message || "E-posta güncellenemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setEmailLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      return showMsg("Hesap silme onayı için mevcut şifrenizi girin.", "error");
    }
    if (is2FAEnabled && !delete2FACode.trim()) {
      return showMsg(
        "Hesabınızda İki Faktörlü Doğrulama (2FA) aktif. Lütfen 6 haneli doğrulama kodunu veya kurtarma kodunu girin.",
        "error"
      );
    }
    const confirmed = await confirmDialog(
      "Genç One Hesabını Kalıcı Olarak Sil",
      "Hesabınızı sildiğinizde Genç Sosyal profiliniz, tüm gönderileriniz, projeleriniz ve bağlantılı deneyimleriniz kalıcı olarak silinir. Devam etmek istiyor musunuz?"
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      const res = await fetchApi("/users/me/delete", {
        method: "POST",
        data: {
          password: deletePassword,
          ...(is2FAEnabled || delete2FACode.trim()
            ? { code: delete2FACode.trim() }
            : {}),
        },
      });
      const json = await res.json();
      if (json.success) {
        logout();
      } else {
        if (json.error?.code === "TWO_FACTOR_REQUIRED") {
          sync2FAState(true);
        }
        showMsg(json.error?.message || "Hesap silinemedi.", "error");
      }
    } catch {
      showMsg("Bağlantı hatası.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExportAccountData = async () => {
    setExportingData(true);
    try {
      const [meRes, custRes, notifRes, verRes] = await Promise.all([
        fetchApi("/auth/me").then((r) => r.json()).catch(() => null),
        fetchApi("/users/me/customization").then((r) => r.json()).catch(() => null),
        fetchApi("/users/me/notification-preferences")
          .then((r) => r.json())
          .catch(() => null),
        fetchApi("/verification/me").then((r) => r.json()).catch(() => null),
      ]);

      const meData = meRes?.data || {};
      const custData = custRes?.data || {};

      const archivePayload = {
        exportedAt: new Date().toISOString(),
        platform: "Genç One Hesaplar Merkezi — Genç Sosyal",
        identity: {
          username: effectiveUsername,
          displayName: currentDisplayName,
          email: emailInput,
          bio: profileData?.bio || "",
          location: profileData?.location || "",
          website: profileData?.website || "",
          isVerified: verificationState.isVerified,
          verificationCategory: verificationState.category,
          createdAt:
            stats.createdAt ||
            custData.createdAt ||
            meData.createdAt ||
            null,
        },
        statistics: {
          followersCount: stats.followersCount,
          followingCount: stats.followingCount,
          postsCount: stats.postsCount,
          projectsCount: stats.projectsCount,
        },
        privacyAndVisibility: {
          isPrivate: Boolean(profileData?.isPrivate),
          allowSearchEngineIndexing: Boolean(
            profileData?.allowSearchEngineIndexing
          ),
          defaultPostVisibility: profileData?.defaultPostVisibility || "PUBLIC",
          messagePreference: profileData?.messagePreference || "ANYONE",
          mentionPreference: profileData?.mentionPreference || "ANYONE",
        },
        connectedExperiencePreferences: expPrefs,
        notificationPreferences: notifRes?.data || {},
        activeSessions: sessions.map(sanitizeSessionRecord),
        verificationHistory: verRes?.data || [],
        securityAndCompliance: {
          role: meData.role || user?.role || "USER",
          twoFactorEnabled: Boolean(meData.twoFactorEnabled ?? is2FAEnabled),
          ageVerificationStatus:
            safetyData?.ageVerificationStatus ||
            meData.ageVerificationStatus ||
            "UNVERIFIED",
          dailyScreenTimeLimitMinutes:
            safetyData?.dailyScreenTimeLimitMinutes ??
            meData.dailyScreenTimeLimitMinutes ??
            null,
          isScreenshotProtected: Boolean(
            safetyData?.isScreenshotProtected ?? meData.isScreenshotProtected
          ),
        },
      };

      const blob = new Blob([JSON.stringify(archivePayload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `genc-one-arsiv-${effectiveUsername || "hesap"}-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showMsg("Genç One hesap verisi arşiviniz (JSON) indirildi.");
    } catch {
      showMsg("Veri arşivi oluşturulurken bir hata oluştu.", "error");
    } finally {
      setExportingData(false);
    }
  };

  // Security shield score (0-100)
  const securityChecks = [
    true, // Password active
    Boolean(emailInput),
    is2FAEnabled,
    sessions.length > 0 && sessions.length <= 3,
  ];
  const securityScore = Math.round(
    (securityChecks.filter(Boolean).length / securityChecks.length) * 100
  );

  // Back Header Helper for Sub-Views
  const renderSubHeader = (title: string, subtitle: string) => {
    const backTarget = sectionHistory[sectionHistory.length - 1] || "hub";
    const backLabel =
      backTarget === "subscriptions"
        ? "Genç One Plus'a Dön"
        : backTarget === "personal"
          ? "Kişisel Detaylara Dön"
          : backTarget === "data"
            ? "Bilgiler ve İzinlere Dön"
            : "Hesaplar Merkezine Dön";
    return (
      <div className="m3-card rounded-[24px] p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={goBackSection}
            className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
            aria-label={backLabel}
            title={backLabel}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-500/12 text-[var(--md-sys-color-primary)] border border-blue-500/20 shrink-0">
                Genç One
              </span>
              <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] truncate">
                {title}
              </h3>
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>
        {isSheet && onRequestCloseSheet && (
          <button
            type="button"
            onClick={onRequestCloseSheet}
            aria-label="Hesaplar Merkezini Kapat"
            className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  const linkedAccountCount = Math.max(linkedAccounts.length, user ? 1 : 0);
  const secondaryLinkedAccount = linkedAccounts.find((a) => !a.isCurrent) || null;
  const criteriaList: VerificationCriterionItem[] = verificationState.eligibility?.criteria
    ? Object.values(verificationState.eligibility.criteria)
    : [];

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {/* =========================================================
            MAIN HUB VIEW (GENÇ ONE HESAPLAR MERKEZİ)
           ========================================================= */}
        {section === "hub" && (
          <motion.div
            key="genc-one-hub"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-3.5"
          >
            {/* 1. CLEAN CENTERED BRAND HEADER + SUBTITLE */}
            <header className="relative pt-1 pb-2 text-center">
              {isSheet && onRequestCloseSheet && (
                <button
                  type="button"
                  onClick={onRequestCloseSheet}
                  aria-label="Hesaplar Merkezini Kapat"
                  className="absolute left-0 top-0 min-w-[40px] min-h-[40px] w-10 h-10 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              )}

              {/* Original Genç One Crest */}
              <div className="inline-flex items-center gap-2 mb-2.5">
                <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-indigo-500 to-cyan-500 text-white flex items-center justify-center text-xs font-black shadow-sm">
                  G1
                </div>
                <span className="text-sm font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Genç One
                </span>
              </div>

              <h2 className="text-2xl sm:text-[26px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                Hesaplar Merkezi
              </h2>

              <p className="text-xs sm:text-[13.5px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 leading-relaxed max-w-md mx-auto px-2">
                Genç Sosyal ekosistemindeki profillerini, güvenlik ayarlarını ve
                doğrulama ayrıcalıklarını tek merkezden yönet.{" "}
                <button
                  type="button"
                  onClick={() => setShowMoreInfo((p) => !p)}
                  className="font-bold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer inline"
                >
                  {showMoreInfo ? "Gizle" : "Daha fazla bilgi"}
                </button>
              </p>

              <AnimatePresence>
                {showMoreInfo && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-left flex items-start gap-2.5 max-w-md mx-auto">
                      <Info className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                        Genç One; TEKNOFEST Vitrin, Gençlik Ligi, Genç Quiz ve
                        Topluluk modüllerindeki kimliğini tek güvenlik şemsiyesi
                        altında birleştirir. Hesapların arasında tek dokunuşla
                        geçiş yapabilir, Mavi Tik uygunluğunu anlık takip
                        edebilirsin.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </header>

            {/* 2. PROFILES & PERSONAL INFO CARD (OVERLAPPING AVATAR CLUSTER) */}
            <button
              type="button"
              onClick={() => navigateSection("profiles")}
              className="w-full text-left p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors flex items-center justify-between gap-3.5 group cursor-pointer min-h-[68px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative w-12 h-11 shrink-0">
                  {secondaryLinkedAccount ? (
                    <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[var(--md-sys-color-surface-container)] bg-[var(--md-sys-color-surface-container-high)] absolute top-0 right-0">
                      <Avatar
                        url={secondaryLinkedAccount.avatarUrl}
                        name={
                          secondaryLinkedAccount.displayName ||
                          secondaryLinkedAccount.username
                        }
                        size="xs"
                        className="w-8 h-8"
                      />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--md-sys-color-primary)] to-indigo-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface-container)] absolute top-0 right-0">
                      1
                    </div>
                  )}
                  <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-[var(--md-sys-color-surface-container)] bg-[var(--md-sys-color-surface-container-high)] absolute bottom-0 left-0">
                    <Avatar
                      url={currentAvatar}
                      name={currentDisplayName || effectiveUsername || "G"}
                      size="sm"
                      className="w-9 h-9"
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm sm:text-[15px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                      Profiller ve kişisel bilgiler
                    </span>
                    {verificationState.isVerified && (
                      <VerifiedBadge
                        iconClassName="w-3.5 h-3.5"
                        withModal={false}
                        targetUser={{
                          username: effectiveUsername,
                          isVerified: true,
                          verificationCategory: verificationState.category,
                        }}
                      />
                    )}
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5 tabular-nums">
                    @{effectiveUsername} · {linkedAccountCount} profil
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            {/* 3. CORE ACCOUNT & SECURITY GROUPED CARD */}
            <div className="rounded-[20px] bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden">
              {/* Şifre ve güvenlik */}
              <button
                type="button"
                onClick={() => navigateSection("security")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                      Şifre ve güvenlik
                    </div>
                    <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate tabular-nums">
                      2FA {is2FAEnabled ? "Açık" : "Kapalı"} ·{" "}
                      {sessions.length} aktif cihaz
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Kişisel detaylar ve hesap sahipliği */}
              <button
                type="button"
                onClick={() => navigateSection("personal")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <User className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Kişisel detaylar ve hesap sahipliği
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Bağlantılı deneyimler */}
              <button
                type="button"
                onClick={() => navigateSection("experiences")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <RefreshCw className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Bağlantılı deneyimler
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Bilgilerin ve izinlerin */}
              <button
                type="button"
                onClick={() => navigateSection("data")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <FileJson className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Bilgilerin ve izinlerin
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            {/* 3.5 PRIVACY, NOTIFICATIONS, SAFETY & APPEARANCE GROUPED CARD */}
            <div className="rounded-[20px] bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden">
              {/* Gizlilik ve görünürlük tercihleri */}
              <button
                type="button"
                onClick={() => navigateSection("privacy")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <EyeOff className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Gizlilik ve görünürlük tercihleri
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Bildirim tercihleri */}
              <button
                type="button"
                onClick={() => navigateSection("notifications")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Bell className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Bildirim tercihleri
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Çocuk Güvenliği & Yaş Doğrulama */}
              <button
                type="button"
                onClick={() => navigateSection("child-safety")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Shield className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Çocuk güvenliği ve yaş doğrulama
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Görünüm & Tema */}
              <button
                type="button"
                onClick={() => navigateSection("appearance")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Palette className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Görünüm ve tema
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            {/* 3.7 SUBSCRIPTIONS, VERIFICATION, PORTFOLIO & SUPPORT */}
            <div className="rounded-[20px] bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden">
              {/* Abonelikler -> Genç One Plus */}
              <button
                type="button"
                onClick={() => navigateSection("subscriptions")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Crown className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 stroke-[1.9]" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                      Abonelikler · Genç One Plus
                    </div>
                    <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate tabular-nums">
                      {verificationState.isVerified
                        ? "Mavi Tik aktif · Ücretsiz"
                        : verificationState.eligibility?.canApplyNow
                          ? "Mavi Tik ücretsiz · Tüm gereksinimler tamam"
                          : `Mavi Tik ücretsiz · ${verificationState.passedCriteria}/${verificationState.totalCriteria} kriter`}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Mavi Tik Doğrulama */}
              <button
                type="button"
                onClick={() => navigateSection("verification")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <BadgeCheck className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Mavi Tik doğrulama
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Projeler & Medya Galerisi */}
              <button
                type="button"
                onClick={() => navigateSection("projects")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <LayoutGrid className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Projeler ve medya galerisi
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* İş Birliği Davetleri */}
              <button
                type="button"
                onClick={() => navigateSection("invites")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <UserCheck className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    İş birliği davetleri
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {/* Destek & Geri Bildirim */}
              <button
                type="button"
                onClick={() => navigateSection("support")}
                className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[54px]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <HelpCircle className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                  <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Destek ve geri bildirim
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>
            </div>

            {/* 4. STANDALONE CARD: HESAPLARI YÖNET */}
            <button
              type="button"
              onClick={() => navigateSection("accounts")}
              className="w-full px-4 py-3.5 rounded-[20px] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[56px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Repeat className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    Hesapları yönet
                  </div>
                  <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate tabular-nums">
                    {linkedAccountCount} kayıtlı hesap · Hızlı geçiş
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            {/* 5. ECOSYSTEM SECTION (GENÇ SOSYAL EKOSİSTEMİ) */}
            <div className="pt-2 space-y-2.5">
              <h3 className="px-1 text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Genç Sosyal&apos;in Diğer Deneyimleri
              </h3>

              <div className="rounded-[20px] bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigateWithSheetClose("/projects")}
                  className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[52px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Rocket className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                    <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                      TEKNOFEST Vitrin &amp; Projeler
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => navigateWithSheetClose("/youth-league")}
                  className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[52px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Trophy className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                    <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                      Gençlik Ligi
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => navigateWithSheetClose("/quiz")}
                  className="w-full px-4 py-3.5 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors flex items-center justify-between gap-3 text-left group cursor-pointer min-h-[52px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Gamepad2 className="w-5 h-5 text-[var(--md-sys-color-on-surface)] shrink-0 stroke-[1.8]" />
                    <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                      Genç Quiz Arenası
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW: GENÇ ONE PLUS & ÜCRETSİZ MAVİ TİK
           ========================================================= */}
        {section === "subscriptions" && (
          <motion.div
            key="genc-one-subscriptions"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-4"
          >
            {renderSubHeader(
              "Abonelikler · Genç One Plus",
              "Ücretsiz Mavi Tik uygunluğu ve doğrulanmış kimlik durumu"
            )}

            {/* Genç One Plus Overview */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 relative overflow-hidden space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-indigo-500 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="text-lg font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                        Genç One Plus
                      </h4>
                      <BadgeCheck className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                    </div>
                    <p className="text-xs font-semibold text-[var(--md-sys-color-primary)] mt-0.5">
                      Mavi Tik Tamamen Ücretsizdir
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Genç Sosyal&apos;de doğrulanmış rozet (Mavi Tik) için herhangi bir
                abonelik ücreti veya ödeme talep edilmez. Topluluk güvenliği,
                aktiflik ve profil tamamlanma kriterlerini karşılayan herkes
                ücretsiz başvurabilir.
              </p>

              {/* Real Eligibility Verdict */}
              {verificationState.isVerified ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                        Tebrikler! Mavi Tik rozetin aktif.
                      </span>
                      {verificationState.passedCriteria <
                        verificationState.totalCriteria && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 whitespace-nowrap">
                          Resmi / Özel Doğrulama ile Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-emerald-700/90 dark:text-emerald-300/90 leading-relaxed">
                      {verificationState.passedCriteria <
                      verificationState.totalCriteria
                        ? `Hesabınız${
                            verificationState.category &&
                            VERIFICATION_CATEGORY_META[
                              verificationState.category
                            ]
                              ? ` (${
                                  VERIFICATION_CATEGORY_META[
                                    verificationState.category
                                  ].label
                                })`
                              : ""
                          } resmi veya yönetici özel doğrulamasıyla onaylandığı için aşağıdaki standart başvuru kriterlerinden bağımsız olarak Mavi Tik rozetiniz aktiftir.`
                        : "Genç One Plus doğrulama ayrıcalıkların hesabında açık durumda. Rozet kategorini ve detaylarını Mavi Tik ekranından görüntüleyebilirsin."}
                    </p>
                  </div>
                </div>
              ) : verificationState.eligibility?.canApplyNow ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                      Harika! Tüm Mavi Tik gereksinimlerini karşılıyorsun.
                    </div>
                    <p className="text-xs text-emerald-700/90 dark:text-emerald-300/90 leading-relaxed">
                      Ücretsiz doğrulama başvurun için tüm kriterler onaylandı.
                      Hemen Mavi Tik ekranına geçip başvurunu tamamlayabilirsin.
                    </p>
                  </div>
                </div>
              ) : verificationState.activeStatus &&
                ["pending", "under_review", "info_required"].includes(
                  verificationState.activeStatus
                ) ? (
                <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Mavi Tik başvurun değerlendirme aşamasında
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      Başvuru durumunu ve moderasyon notlarını Mavi Tik
                      ekranından takip edebilirsin.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-sm font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                      Henüz tüm Mavi Tik gereksinimleri karşılanmadı (
                      {verificationState.passedCriteria}/
                      {verificationState.totalCriteria})
                    </div>
                    <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                      {verificationState.eligibility?.blockingReason ||
                        "Aşağıdaki eksik kriterleri tamamladığında ücretsiz Mavi Tik başvurusu açılacaktır."}
                    </p>
                    {verificationState.eligibility?.metrics?.missingProfileFields
                      ?.length ? (
                      <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 pt-1">
                        Eksik profil alanları:{" "}
                        {verificationState.eligibility.metrics.missingProfileFields.join(
                          ", "
                        )}
                      </p>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Criteria Breakdown */}
              {criteriaList.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                    Gereksinim Kontrol Listesi
                  </div>
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden">
                    {criteriaList.map((crit) => (
                      <div key={crit.key} className="px-4 py-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {crit.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                            )}
                            <span className="min-w-0 flex-1 text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] leading-snug break-words">
                              {crit.label}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 text-right text-[11px] sm:text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                              crit.passed
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                                : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
                            }`}
                          >
                            {formatCriterionBadgeText(crit)}
                          </span>
                        </div>
                        <p className="w-full text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                          {crit.passed
                            ? crit.summary
                            : crit.reasonIfUnmet || crit.summary}
                        </p>
                        {String(crit.requiredValue ?? "").length > 10 && (
                          <p className="w-full text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]/85">
                            Gereksinim: {crit.requiredValue}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Direct In-Center Navigation Button to Mavi Tik View */}
              <button
                type="button"
                onClick={() => navigateSection("verification")}
                className="w-full min-h-[48px] px-4 sm:px-5 py-3 rounded-2xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-opacity cursor-pointer shadow-sm whitespace-nowrap"
              >
                <BadgeCheck className="w-4 h-4 shrink-0" />
                <span>Mavi Tik Sayfasına Git</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </section>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW: HESAPLARI YÖNET (MULTI-ACCOUNT MANAGER)
           ========================================================= */}
        {section === "accounts" && (
          <motion.div
            key="genc-one-accounts"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-4"
          >
            {renderSubHeader(
              "Hesapları Yönet",
              "Bu cihazdaki Genç Sosyal hesapların arasında geçiş yap veya yeni hesap ekle"
            )}

            <section className="m3-card rounded-[24px] p-4 sm:p-5 space-y-3.5">
              {linkedAccountsLoading && linkedAccounts.length === 0 ? (
                <div className="space-y-2.5 animate-pulse">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-16 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {(linkedAccounts.length > 0
                    ? linkedAccounts
                    : user
                      ? [
                          {
                            id: user.id,
                            username: user.username,
                            displayName: user.displayName,
                            avatarUrl: user.avatarUrl,
                            isVerified: Boolean(user.isVerified),
                            verificationCategory:
                              (user as any).verificationCategory || null,
                            role: user.role,
                            isCurrent: true,
                          },
                        ]
                      : []
                  ).map((acc) => {
                    const isSwitching = switchingId === acc.id;
                    return (
                      <div
                        key={acc.id}
                        className={`rounded-2xl border p-2.5 flex items-center gap-3 transition-colors ${
                          acc.isCurrent
                            ? "bg-[var(--md-sys-color-primary)]/8 border-[var(--md-sys-color-primary)]/30"
                            : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border-[var(--lg-border)]"
                        }`}
                      >
                        <button
                          type="button"
                          disabled={Boolean(switchingId)}
                          onClick={async () => {
                            triggerHaptic("light");
                            const ok = await switchAccount(acc.id);
                            if (ok) {
                              onRequestCloseSheet?.();
                            }
                          }}
                          className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[44px] px-1 cursor-pointer"
                        >
                          <Avatar
                            url={acc.avatarUrl}
                            name={acc.displayName || acc.username}
                            size="md"
                            className="w-11 h-11 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                {acc.displayName || acc.username}
                              </span>
                              {acc.isVerified && (
                                <VerifiedBadge
                                  iconClassName="w-3.5 h-3.5"
                                  withModal={false}
                                  targetUser={{
                                    username: acc.username,
                                    isVerified: true,
                                    verificationCategory:
                                      acc.verificationCategory,
                                  }}
                                />
                              )}
                            </div>
                            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                              @{acc.username}
                              {acc.isCurrent ? " · Aktif oturum" : ""}
                            </div>
                          </div>
                          {isSwitching ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)] shrink-0" />
                          ) : acc.isCurrent ? (
                            <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            </span>
                          ) : null}
                        </button>

                        {!acc.isCurrent && (
                          <button
                            type="button"
                            onClick={() => unlinkAccount(acc.id)}
                            aria-label={`@${acc.username} hesabını kaldır`}
                            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onRequestCloseSheet?.();
                  openSwitcher(true);
                }}
                className="w-full min-h-[46px] px-4 py-3 rounded-2xl border border-dashed border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/50 bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-sm font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                <span>Başka Hesap Ekle</span>
              </button>
            </section>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 1: PROFILES & UNIFIED IDENTITY
           ========================================================= */}
        {section === "profiles" && (
          <motion.div
            key="genc-one-profiles"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Profiller ve Kimlik Senkronizasyonu",
              "Genç One hesabınıza bağlı profil kimliğinizi ve görsellerinizi yönetin"
            )}

            <form onSubmit={handleSaveProfileIdentity} className="space-y-5">
              <section className="m3-card rounded-[24px] overflow-hidden">
                <div className="relative w-full h-36 sm:h-44 bg-[var(--md-sys-color-surface-container-high)] border-b border-[var(--lg-border)]">
                  {currentCover ? (
                    <img
                      src={currentCover}
                      alt="Kapak"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-r from-blue-600/15 via-indigo-500/10 to-transparent flex items-center justify-center text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      Genç One Kapak Görseli
                    </div>
                  )}
                  <label className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/60 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-md border border-white/15 cursor-pointer">
                    {uploadingCover ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <span>Kapağı Güncelle</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, "cover")}
                      disabled={uploadingCover}
                    />
                  </label>
                </div>

                <div className="px-5 sm:px-6 pb-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 mb-5">
                    <div className="flex items-end gap-4">
                      <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[var(--md-sys-color-surface-container-high)] ring-4 ring-[var(--md-sys-color-surface-container-low)] overflow-hidden group">
                        {currentAvatar ? (
                          <img
                            src={currentAvatar}
                            alt="Avatar"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <User className="w-9 h-9 text-[var(--md-sys-color-on-surface-variant)]" />
                          </div>
                        )}
                        <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                          {uploadingAvatar ? (
                            <Loader2 className="w-5 h-5 text-white animate-spin" />
                          ) : (
                            <Camera className="w-5 h-5 text-white" />
                          )}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/gif,image/webp"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e, "avatar")}
                            disabled={uploadingAvatar}
                          />
                        </label>
                      </div>
                      <div className="pb-1">
                        <div className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                          {currentDisplayName || effectiveUsername}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          @{effectiveUsername} • Genç One Ana Kimlik
                        </div>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer self-start sm:self-auto">
                      <Camera className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span>Avatar Değiştir</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e, "avatar")}
                        disabled={uploadingAvatar}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        Görünen Ad <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={currentDisplayName}
                        onChange={(e) =>
                          setProfileData({
                            ...profileData,
                            displayName: e.target.value,
                          })
                        }
                        className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                          <AtSign className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                          Genç One Kullanıcı Adı
                        </label>
                        {effectiveUsername && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `${window.location.origin}/profile/${effectiveUsername}`
                              );
                              setCopiedProfileLink(true);
                              showMsg("Profil bağlantınız kopyalandı.");
                              setTimeout(() => setCopiedProfileLink(false), 2000);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                          >
                            {copiedProfileLink ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedProfileLink ? "Kopyalandı" : "Bağlantıyı Kopyala"}
                          </button>
                        )}
                      </div>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-[var(--md-sys-color-on-surface-variant)] font-bold text-sm select-none">
                          @
                        </span>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={30}
                          value={usernameInput}
                          onChange={(e) =>
                            setUsernameInput(
                              e.target.value
                                .replace(/[^a-zA-Z0-9_]/g, "")
                                .toLowerCase()
                            )
                          }
                          placeholder="kullanici_adi"
                          className="liquid-glass-input w-full pl-8 pr-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 mt-4">
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Biyografi ({(safeProfile?.bio || "").length}/160)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={160}
                      value={safeProfile?.bio ?? ""}
                      onChange={(e) =>
                        setProfileData({ ...safeProfile, bio: e.target.value })
                      }
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        Konum / Üniversite
                      </label>
                      <input
                        type="text"
                        value={safeProfile?.location ?? ""}
                        onChange={(e) =>
                          setProfileData({
                            ...safeProfile,
                            location: e.target.value,
                          })
                        }
                        className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        Web Sitesi
                      </label>
                      <input
                        type="url"
                        value={safeProfile?.website ?? ""}
                        onChange={(e) =>
                          setProfileData({
                            ...safeProfile,
                            website: e.target.value,
                          })
                        }
                        className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-5 mt-5 border-t border-[var(--lg-border)]">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {savingProfile && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      Genç One Kimliğini Kaydet
                    </button>
                  </div>
                </div>
              </section>
            </form>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 2: CONNECTED EXPERIENCES (BAĞLANTILI DENEYİMLER)
           ========================================================= */}
        {section === "experiences" && (
          <motion.div
            key="genc-one-experiences"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Bağlantılı Deneyimler",
              "Genç Sosyal ekosistemindeki servisler arasında profil ve veri paylaşımını yönetin"
            )}

            <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Ekosistem Senkronizasyon Ayarları
                  </h4>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    Genç One Hesaplar Merkezi mimarisiyle tüm Genç Sosyal
                    modüllerinde tek profil deneyimi.
                  </p>
                </div>
                {savingExp && (
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
                )}
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: "syncAvatarAndName" as const,
                    icon: User,
                    title: "Profil Fotoğrafı ve Görünen Ad Senkronizasyonu",
                    desc: "Profil fotoğrafınızı ve görünen adınızı Genç Sosyal, Gençlik Ligi, Genç Quiz ve Takımlar arasında otomatik eşitle.",
                  },
                  {
                    key: "singleSignOnEcosystem" as const,
                    icon: KeyRound,
                    title: "Genç One Tek Oturum Açma (SSO)",
                    desc: "Tek bir Genç One oturumuyla ek şifre girmeden tüm yarışma, quiz odası ve topluluk modüllerine eriş.",
                  },
                  {
                    key: "teknofestPortfolioSync" as const,
                    icon: Rocket,
                    title: "TEKNOFEST & Proje Vitrini Entegrasyonu",
                    desc: "Yayınladığınız portföy projelerini TEKNOFEST Köşesi ve takım eşleştirme aramalarında doğrulanmış olarak göster.",
                  },
                  {
                    key: "youthLeagueRankSync" as const,
                    icon: Trophy,
                    title: "Gençlik Ligi Sezon Puanı Gösterimi",
                    desc: "Gençlik Ligi sıralamanızı ve kazandığınız maç rozetlerini ana profil kartınızda sergile.",
                  },
                  {
                    key: "gencQuizBadgeSync" as const,
                    icon: Gamepad2,
                    title: "Genç Quiz Canlı Oda Kimliği",
                    desc: "Canlı bilgi yarışması odalarına katıldığınızda doğrulanmış Genç One profilinizle görün.",
                  },
                  {
                    key: "loginSecurityAlerts" as const,
                    icon: Shield,
                    title: "Çapraz Platform Güvenlik Uyarıları",
                    desc: "Yeni bir tarayıcı veya cihazdan Genç One hesabınıza giriş yapıldığında anlık güvenlik bildirimi gönder.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const checked = expPrefs[item.key];
                  return (
                    <div
                      key={item.key}
                      className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0 text-[var(--md-sys-color-primary)] mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                            {item.title}
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>

                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          className="sr-only peer"
                          checked={checked}
                          onChange={() => handleToggleExperience(item.key)}
                        />
                        <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-highest)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]" />
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 3: PASSWORD & SECURITY (ŞİFRE VE GÜVENLİK)
           ========================================================= */}
        {section === "security" && (
          <motion.div
            key="genc-one-security"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Şifre ve Güvenlik",
              "Giriş yöntemlerinizi, İki Faktörlü Doğrulamayı ve giriş yaptığınız cihazları yönetin"
            )}

            {/* Security Checkup Banner */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                  <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    Genç One Güvenlik Kontrolü
                  </span>
                </div>
                <span
                  className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border tabular-nums ${
                    securityScore === 100
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                      : "bg-blue-500/12 text-[var(--md-sys-color-primary)] border-blue-500/25"
                  }`}
                >
                  Koruma Skoru: %{securityScore}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    securityScore === 100
                      ? "bg-emerald-500"
                      : "bg-gradient-to-r from-blue-600 to-indigo-500"
                  }`}
                  style={{ width: `${securityScore}%` }}
                />
              </div>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-2.5">
                {is2FAEnabled
                  ? "Harika! İki faktörlü doğrulama (2FA) açık ve hesabınız maksimum korumada."
                  : "Öneri: Hesap güvenliğinizi %100'e çıkarmak için aşağıdan İki Faktörlü Doğrulamayı (2FA) etkinleştirin."}
              </p>
            </section>

            {/* Password Change Card */}
            <form
              onSubmit={handleChangePassword}
              className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4"
            >
              <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                Şifre Değiştir
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    Mevcut Şifre
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    Yeni Şifre
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="En az 8 karakter (A-z, 0-9)"
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    Yeni Şifre (Tekrar)
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Tekrar girin"
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2">
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  En az 8 karakter; büyük harf, küçük harf ve rakam içermelidir.
                </p>
                <button
                  type="submit"
                  disabled={secLoading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {secLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Şifreyi Güncelle
                </button>
              </div>
            </form>

            {/* 2FA Management */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                      İki Faktörlü Doğrulama (2FA)
                    </h4>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        is2FAEnabled
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                          : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)]"
                      }`}
                    >
                      {is2FAEnabled ? "Aktif" : "Kapalı"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    {is2FAEnabled
                      ? "Genç One hesabınızda İki Faktörlü Doğrulama (2FA) koruması aktif."
                      : "Tanınmayan bir cihazdan giriş yapılırken Authenticator uygulamasından doğrulama kodu iste."}
                  </p>
                  {is2FAEnabled && recoveryCodesRemaining !== null && (
                    <p className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                      Kullanılabilir yedek kurtarma kodu:{" "}
                      {recoveryCodesRemaining} / 10
                    </p>
                  )}
                </div>

                {!is2FAEnabled && !setupMode && (
                  <button
                    type="button"
                    disabled={secLoading}
                    onClick={handleStart2FASetup}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    2FA Kurulumunu Başlat
                  </button>
                )}
              </div>

              {setupMode && !is2FAEnabled && (
                <form
                  onSubmit={handleEnable2FA}
                  className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    {setupQrUrl && (
                      <div className="p-2.5 bg-white rounded-2xl border border-[var(--lg-border)] shrink-0">
                        <QRCodeSVG value={setupQrUrl} size={132} level="M" />
                      </div>
                    )}
                    <div className="space-y-2 flex-1 w-full">
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        QR kodu Authenticator uygulamanızla taratın veya kodu
                        manuel girin:
                      </p>
                      <code className="block px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] break-all">
                        {setupSecret}
                      </code>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={setupCode}
                          onChange={(e) =>
                            setSetupCode(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="000000"
                          className="liquid-glass-input w-32 px-3 py-2 rounded-xl text-center font-mono text-sm tracking-widest font-bold text-[var(--md-sys-color-on-surface)]"
                        />
                        <button
                          type="submit"
                          disabled={secLoading}
                          className="px-4 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer"
                        >
                          Etkinleştir
                        </button>
                        <button
                          type="button"
                          onClick={() => setSetupMode(false)}
                          className="px-3 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                        >
                          İptal
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {recoveryCodes.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Kurtarma Kodlarınız (Güvenli Bir Yere Kaydedin)
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setRecoveryCodes([])}
                        className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:underline cursor-pointer"
                      >
                        Kapat
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            recoveryCodes.join("\n")
                          );
                          setCopiedCodes(true);
                          showMsg("Kurtarma kodları kopyalandı.");
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 dark:text-amber-300 cursor-pointer"
                      >
                        {copiedCodes ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedCodes ? "Kopyalandı" : "Kopyala"}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {recoveryCodes.map((c, idx) => (
                      <div
                        key={idx}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--md-sys-color-surface-container-low)] border border-amber-500/25 text-center font-mono text-xs font-bold"
                      >
                        {c}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {is2FAEnabled &&
                !disableMode &&
                !regenMode &&
                recoveryCodes.length === 0 && (
                  <div className="pt-2 border-t border-[var(--lg-border)] flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setRegenMode(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Kurtarma Kodlarını Yenile
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisableMode(true)}
                      className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      2FA Korumasını Devre Dışı Bırak
                    </button>
                  </div>
                )}

              {is2FAEnabled && regenMode && (
                <form
                  onSubmit={handleRegenerateRecoveryCodes}
                  className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-3"
                >
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Yeni 10 adet yedek kurtarma kodu oluşturmak için mevcut
                    şifrenizi girin (eski kodlar geçersiz kılınır):
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="password"
                      required
                      value={regenPassword}
                      onChange={(e) => setRegenPassword(e.target.value)}
                      placeholder="Mevcut Şifreniz"
                      className="liquid-glass-input flex-1 px-3.5 py-2 rounded-xl text-xs"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRegenMode(false);
                          setRegenPassword("");
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                      >
                        Vazgeç
                      </button>
                      <button
                        type="submit"
                        disabled={secLoading}
                        className="px-4 py-1.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer"
                      >
                        Kodları Yenile
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {is2FAEnabled && disableMode && (
                <form
                  onSubmit={handleDisable2FA}
                  className="p-4 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      required
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      placeholder="Mevcut Şifreniz"
                      className="liquid-glass-input px-3.5 py-2 rounded-xl text-xs"
                    />
                    <input
                      type="text"
                      required
                      maxLength={12}
                      value={disableCode}
                      onChange={(e) =>
                        setDisableCode(e.target.value.toUpperCase())
                      }
                      placeholder="6 Haneli Kod veya Kurtarma Kodu"
                      className="liquid-glass-input px-3.5 py-2 rounded-xl text-xs font-mono tracking-widest text-center"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDisableMode(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="submit"
                      disabled={secLoading}
                      className="px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Devre Dışı Bırak
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Where You're Logged In (Giriş Yapılan Yerler) */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--lg-border)]">
                <div>
                  <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Giriş Yapılan Yerler ({sessions.length})
                  </h4>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    Genç One hesabınıza bağlı aktif cihaz ve tarayıcı oturumları
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={sessionsRefreshing || sessionsInitialLoading}
                    onClick={refreshSessionsOnly}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        sessionsRefreshing
                          ? "animate-spin text-[var(--md-sys-color-primary)]"
                          : ""
                      }`}
                    />
                    <span>Yenile</span>
                  </button>
                  {sessions.length > 1 && (
                    <button
                      type="button"
                      onClick={handleRevokeOtherSessions}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Diğer Tüm Cihazlardan Çık
                    </button>
                  )}
                </div>
              </div>

              {sessionsInitialLoading && sessions.length === 0 ? (
                <div className="py-6 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--md-sys-color-primary)]" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="py-5 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Aktif oturum kaydı bulunamadı.
                </div>
              ) : (
                <div className="divide-y divide-[var(--lg-border)]">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center shrink-0 text-[var(--md-sys-color-on-surface-variant)]">
                          {s.os === "Android" || s.os === "iOS" ? (
                            <Smartphone className="w-4 h-4" />
                          ) : (
                            <Monitor className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 flex-wrap">
                            <span>
                              {s.browser || "Tarayıcı"} • {s.os || "Cihaz"}
                            </span>
                            {s.isCurrent && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                Bu Cihaz
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5 tabular-nums">
                            {s.ipAddress ? `${s.ipAddress} • ` : ""}
                            {s.lastActiveAt
                              ? formatDistanceToNow(new Date(s.lastActiveAt), {
                                  addSuffix: true,
                                  locale: tr,
                                })
                              : "Şimdi aktif"}
                          </p>
                        </div>
                      </div>

                      {!s.isCurrent && (
                        <button
                          type="button"
                          disabled={revokingId === s.id}
                          onClick={() => handleRevokeSession(s.id)}
                          className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-rose-500/10 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 border border-[var(--lg-border)] cursor-pointer shrink-0"
                        >
                          {revokingId === s.id ? "Kapatılıyor..." : "Çıkış Yap"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 4: PERSONAL DETAILS & ACCOUNT OWNERSHIP
           ========================================================= */}
        {section === "personal" && (
          <motion.div
            key="genc-one-personal"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Kişisel Detaylar",
              "İletişim bilgileriniz, yaş doğrulama durumunuz ve hesap sahipliği kontrolünüz"
            )}

            {/* Contact Info / Email Update */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="pb-3 border-b border-[var(--lg-border)]">
                <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  İletişim Bilgisi
                </h4>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  Genç One giriş ve güvenlik bildirimleri için kullanılan ana
                  e-posta adresiniz.
                </p>
              </div>

              <form onSubmit={handleChangeEmail} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Kayıtlı E-posta Adresi
                    </label>
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Mevcut Şifreniz (Onay)
                    </label>
                    <input
                      type="password"
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      placeholder="••••••••"
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={emailLoading}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    {emailLoading && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    E-postayı Güncelle
                  </button>
                </div>
              </form>
            </section>

            {/* Age & Regulatory Classification Summary */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <h4 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Yaş Grubu ve Dijital Güvenlik Sınıfı
                  </h4>
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  10 Ekim Sosyal Ağ Yönetmeliği kapsamında doğrulanmış hesap
                  kategoriniz ve ebeveyn kontrolü ayarları.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/12 text-[var(--md-sys-color-primary)] border border-blue-500/25">
                  {safetyData?.ageVerificationStatus === "VERIFIED_CHILD"
                    ? "15-18 Genç Hesabı"
                    : "Standart Hesap"}
                </span>
                <button
                  type="button"
                  onClick={() => navigateSection("child-safety")}
                  className="px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
                >
                  Detayları Gör
                </button>
              </div>
            </section>

            {/* Account Ownership & Control (Hesap Sahipliği ve Kontrolü) */}
            <section className="rounded-[24px] p-5 sm:p-6 bg-rose-500/[0.06] border border-rose-500/30 space-y-4">
              <div>
                <h4 className="text-base font-bold text-rose-800 dark:text-rose-300 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  Hesap Sahipliği ve Kontrolü (Silme veya Oturum Kapatma)
                </h4>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                  Genç One hesabınızı kalıcı olarak sildiğinizde ana profiliniz,
                  gönderileriniz, projeleriniz ve tüm bağlı deneyimleriniz geri
                  döndürülemez biçimde kapatılır.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className={is2FAEnabled ? "sm:col-span-4 space-y-1" : "sm:col-span-8 space-y-1"}>
                  <label className="block text-xs font-bold text-rose-800 dark:text-rose-300">
                    Kalıcı Silme Onayı İçin Mevcut Şifreniz
                  </label>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Mevcut şifreniz"
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
                {is2FAEnabled && (
                  <div className="sm:col-span-4 space-y-1">
                    <label className="block text-xs font-bold text-rose-800 dark:text-rose-300">
                      2FA Kodu veya Kurtarma Kodu
                    </label>
                    <input
                      type="text"
                      maxLength={12}
                      value={delete2FACode}
                      onChange={(e) =>
                        setDelete2FACode(e.target.value.toUpperCase())
                      }
                      placeholder="6 haneli kod / Kurtarma"
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tracking-wider text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>
                )}
                <div className="sm:col-span-4">
                  <button
                    type="button"
                    disabled={
                      deleting ||
                      !deletePassword ||
                      (is2FAEnabled && !delete2FACode.trim())
                    }
                    onClick={handleDeleteAccount}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold transition-all disabled:opacity-45 cursor-pointer"
                  >
                    {deleting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Hesabı Kalıcı Sil
                  </button>
                </div>
              </div>
            </section>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 5: YOUR INFORMATION & PERMISSIONS
           ========================================================= */}
        {section === "data" && (
          <motion.div
            key="genc-one-data"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Bilgilerin ve İzinlerin",
              "Hesap verilerinizi dışa aktarın, görünürlük izinlerinizi ve KVKK haklarınızı yönetin"
            )}

            {/* Download Your Information (Bilgilerini İndir) */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-blue-500/12 border border-blue-500/25 flex items-center justify-center shrink-0 text-[var(--md-sys-color-primary)]">
                  <FileJson className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Bilgilerini İndir (Genç One Veri Arşivi)
                  </h4>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed max-w-lg">
                    Profil kimliğiniz, istatistikleriniz, gizlilik ayarlarınız,
                    aktif oturumlarınız ve doğrulama geçmişinizin taşınabilir
                    JSON kopyasını cihazınıza indirin.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={exportingData}
                onClick={handleExportAccountData}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 shrink-0 cursor-pointer"
              >
                {exportingData ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Veri Arşivini İndir (.JSON)
              </button>
            </section>

            {/* Quick Privacy & Search Engine Permissions */}
            <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Gizlilik ve Arama İzinleri Özeti
                </h4>
                <button
                  type="button"
                  onClick={() => navigateSection("privacy")}
                  className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                >
                  Tüm Gizlilik Ayarları →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <EyeOff className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Hesap Görünürlüğü
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    {safeProfile?.isPrivate ? "Gizli Hesap" : "Herkese Açık"}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Arama Motoru Dizini
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    {safeProfile?.allowSearchEngineIndexing
                      ? "İzin Veriliyor"
                      : "Kapalı"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                <Link
                  to="/privacy"
                  onClick={() => onRequestCloseSheet?.()}
                  className="p-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                >
                  <span>Gizlilik Politikası</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                </Link>
                <Link
                  to="/terms"
                  onClick={() => onRequestCloseSheet?.()}
                  className="p-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                >
                  <span>Kullanım Şartları</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                </Link>
                <Link
                  to="/kvkk"
                  onClick={() => onRequestCloseSheet?.()}
                  className="p-3.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                >
                  <span>KVKK Aydınlatma</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                </Link>
              </div>
            </section>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 6: PRIVACY & VISIBILITY (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "privacy" && (
          <motion.div
            key="genc-one-privacy"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Gizlilik ve Görünürlük",
              "Gizli hesap, mesaj/bahsedilme izinleri, takip istekleri ve engellenenler"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsPrivacy
                profileData={safeProfile}
                setProfileData={setProfileData}
                showMsg={showMsg}
                onBeforeNavigate={onRequestCloseSheet}
              />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 7: NOTIFICATIONS (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "notifications" && (
          <motion.div
            key="genc-one-notifications"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Bildirim Tercihleri",
              "Anlık push, e-posta ve topluluk etkileşim bildirimlerinizi düzenleyin"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsNotifications showMsg={showMsg} />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 8: APPEARANCE & THEME (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "appearance" && (
          <motion.div
            key="genc-one-appearance"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Görünüm ve Tema",
              "Açık, koyu veya sistem teması ve arayüz animasyon tercihleri"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsAppearance showMsg={showMsg} />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 9: CHILD SAFETY & AGE (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "child-safety" && (
          <motion.div
            key="genc-one-child-safety"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Çocuk Güvenliği ve Yaş Doğrulama",
              "10 Ekim Yönetmeliği, ebeveyn kontrolü ve yaş grubu koruma ayarları"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsChildSafety showMsg={showMsg} />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 10: BLUE TICK VERIFICATION (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "verification" && (
          <motion.div
            key="genc-one-verification"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Mavi Tik Doğrulama",
              "Uygunluk kriterleri, başvuru formu ve rozet durumunuz"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsVerification />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 11: PROJECTS & MEDIA GALLERY (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "projects" && (
          <motion.div
            key="genc-one-projects"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Projeler ve Medya Galerisi",
              "Profil vitrininizde sergilenen projelerinizi ekleyin ve düzenleyin"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsProjects />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 12: COLLABORATION INVITES (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "invites" && (
          <motion.div
            key="genc-one-invites"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "İş Birliği Davetleri",
              "Ortak yazar ve proje ekibi davetlerinizi görüntüleyin"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsInvites />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}

        {/* =========================================================
            SUB-VIEW 13: SUPPORT & FEEDBACK (IN-CENTER UNIFIED)
           ========================================================= */}
        {section === "support" && (
          <motion.div
            key="genc-one-support"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {renderSubHeader(
              "Destek ve Geri Bildirim",
              "Destek talebi oluşturun, fikir paylaşın ve geçmişinizi inceleyin"
            )}
            <GencOneSubViewErrorBoundary
              sectionKey={section}
              onBackToHub={() => navigateSection("hub")}
            >
              <SettingsSupport onBeforeNavigate={onRequestCloseSheet} />
            </GencOneSubViewErrorBoundary>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
