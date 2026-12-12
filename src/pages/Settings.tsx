import { useSEO } from "../hooks/useSEO";
import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { useGencOneSheet } from "../context/useGencOneSheet";
import { fetchApi } from "../lib/api";
import { toast } from "../components/ui/Toast";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { SettingsProjects } from "../components/SettingsProjects";
import { SettingsVerification } from "../components/SettingsVerification";
import { SettingsInvites } from "../components/SettingsInvites";
import { SettingsSupport } from "../components/settings/SettingsSupport";
import { SettingsProfile } from "../components/settings/SettingsProfile";
import { SettingsAccount } from "../components/settings/SettingsAccount";
import { SettingsPrivacy } from "../components/settings/SettingsPrivacy";
import { SettingsSecurity } from "../components/settings/SettingsSecurity";
import { SettingsNotifications } from "../components/settings/SettingsNotifications";
import { SettingsAppearance } from "../components/settings/SettingsAppearance";
import { SettingsChildSafety } from "../components/settings/SettingsChildSafety";
import { SettingsGencOne } from "../components/settings/SettingsGencOne";
import { motion, AnimatePresence } from "motion/react";
import {
  User,
  Shield,
  Lock,
  EyeOff,
  BadgeCheck,
  Bell,
  Palette,
  LayoutGrid,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  ExternalLink,
  KeyRound,
  Sparkles,
  Download,
} from "lucide-react";

export type SettingsTab =
  | "genc-one"
  | "profile"
  | "account"
  | "privacy"
  | "child-safety"
  | "notifications"
  | "appearance"
  | "security"
  | "projects"
  | "verification"
  | "invites"
  | "support";

interface NavItem {
  id: SettingsTab;
  icon: React.ElementType;
  label: string;
  description: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    title: "Kişisel & Hesap",
    items: [
      {
        id: "profile",
        icon: User,
        label: "Profil Bilgileri",
        description: "Görsel kimlik, görünen ad, biyografi, konum ve web sitesi",
      },
      {
        id: "account",
        icon: Lock,
        label: "Hesap & İletişim",
        description: "E-posta adresi, oturum yönetimi ve hesap silme işlemleri",
      },
      {
        id: "verification",
        icon: BadgeCheck,
        label: "Mavi Tik Doğrulama",
        description: "Uygunluk kriterleri, başvuru takibi ve doğrulama rozeti",
      },
    ],
  },
  {
    title: "Gizlilik & Güvenlik",
    items: [
      {
        id: "privacy",
        icon: EyeOff,
        label: "Gizlilik & Görünürlük",
        description: "Gizli hesap, mesaj izinleri, engellenenler ve KVKK",
      },
      {
        id: "security",
        icon: KeyRound,
        label: "Şifre & 2FA Güvenliği",
        description: "Şifre güncelleme, iki faktörlü doğrulama ve aktif cihazlar",
      },
      {
        id: "child-safety",
        icon: Shield,
        label: "Çocuk Güvenliği & Yaş",
        description: "10 Ekim Yönetmeliği, veli kontrolü ve yaş doğrulama",
      },
    ],
  },
  {
    title: "Üretim & Deneyim",
    items: [
      {
        id: "projects",
        icon: LayoutGrid,
        label: "Projelerim & Portföy",
        description: "Profil vitrininde sergilenen yazılım ve teknoloji projeleri",
      },
      {
        id: "invites",
        icon: UserCheck,
        label: "İş Birliği Davetleri",
        description: "Ortak yazar ve proje ekibi davetleri",
      },
      {
        id: "notifications",
        icon: Bell,
        label: "Bildirim Tercihleri",
        description: "Anlık push, e-posta ve sosyal etkileşim bildirimleri",
      },
      {
        id: "appearance",
        icon: Palette,
        label: "Görünüm & Tema",
        description: "Açık, koyu veya sistem teması ve arayüz animasyonları",
      },
    ],
  },
  {
    title: "Yardım & Destek",
    items: [
      {
        id: "support",
        icon: HelpCircle,
        label: "Destek & Geri Bildirim",
        description: "Teknik destek talebi oluşturun veya öneri paylaşın",
      },
    ],
  },
];

function SettingsShellSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] pt-4 sm:pt-6 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6 animate-pulse">
        <div className="m3-card rounded-[24px] p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="space-y-2">
              <div className="h-5 w-44 rounded-lg bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="h-3.5 w-32 rounded-md bg-[var(--md-sys-color-surface-container)]" />
            </div>
          </div>
          <div className="h-9 w-32 rounded-xl bg-[var(--md-sys-color-surface-container-high)] hidden sm:block" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="hidden md:block md:col-span-4 m3-card rounded-[24px] p-4 space-y-3 h-[580px]">
            <div className="h-36 rounded-2xl bg-[var(--md-sys-color-surface-container-high)]" />
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="h-11 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
              />
            ))}
          </div>
          <div className="md:col-span-8 m3-card rounded-[24px] p-6 space-y-5 h-[580px]">
            <div className="h-6 w-48 rounded-lg bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="h-36 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-12 rounded-xl bg-[var(--md-sys-color-surface-container)]" />
              <div className="h-12 rounded-xl bg-[var(--md-sys-color-surface-container)]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Settings() {
  useSEO({ allowIndexing: false });
  const authUser = useAuthStore((state) => state.user);
  const location = useLocation();
  const navigate = useNavigate();
  const openGencOneSheet = useGencOneSheet((s) => s.openSheet);
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as SettingsTab;
    const validTabs: SettingsTab[] = [
      "genc-one",
      "profile",
      "account",
      "privacy",
      "child-safety",
      "notifications",
      "appearance",
      "security",
      "projects",
      "verification",
      "invites",
      "support",
    ];
    return validTabs.includes(tab) ? tab : "genc-one";
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") as SettingsTab;
    const validTabs: SettingsTab[] = [
      "genc-one",
      "profile",
      "account",
      "privacy",
      "child-safety",
      "notifications",
      "appearance",
      "security",
      "projects",
      "verification",
      "invites",
      "support",
    ];
    if (tab && validTabs.includes(tab)) {
      setActiveTab(tab);
    }
  }, [location.search]);

  const [profileLoading, setProfileLoading] = useState(true);
  const [username, setUsername] = useState(() => authUser?.username || "");
  const [email, setEmail] = useState(() => authUser?.email || "");
  const [is2FAEnabled, setIs2FAEnabled] = useState<boolean>(() =>
    Boolean(authUser?.twoFactorEnabled)
  );
  const [profileData, setProfileData] = useState<any>(() => ({
    displayName: authUser?.displayName || "",
    bio: authUser?.bio || "",
    location: authUser?.location || "",
    website: authUser?.website || "",
    avatarUrl: authUser?.avatarUrl || "",
    coverUrl: authUser?.coverUrl || "",
    isPrivate: false,
    allowSearchEngineIndexing: true,
    messagePreference: "ANYONE",
    mentionPreference: "ANYONE",
    defaultPostVisibility: "PUBLIC",
  }));
  const [msg, setMsg] = useState({
    text: "",
    type: "success" as "success" | "error",
  });

  useEffect(() => {
    if (authUser?.twoFactorEnabled !== undefined) {
      setIs2FAEnabled(Boolean(authUser.twoFactorEnabled));
    }
  }, [authUser?.twoFactorEnabled]);

  useEffect(() => {
    if (!authUser) return;
    setUsername((prev) => (authUser.username && authUser.username !== prev ? authUser.username : prev));
    setEmail((prev) => (authUser.email && authUser.email !== prev ? authUser.email : prev));
    setProfileData((prev: any) => ({
      ...prev,
      displayName: authUser.displayName ?? prev.displayName,
      bio: authUser.bio ?? prev.bio,
      location: authUser.location ?? prev.location,
      website: authUser.website ?? prev.website,
      avatarUrl: authUser.avatarUrl ?? prev.avatarUrl,
      coverUrl: authUser.coverUrl ?? prev.coverUrl,
    }));
  }, [
    authUser?.username,
    authUser?.email,
    authUser?.displayName,
    authUser?.bio,
    authUser?.location,
    authUser?.website,
    authUser?.avatarUrl,
    authUser?.coverUrl,
  ]);

  const handle2FAChange = useCallback((enabled: boolean) => {
    setIs2FAEnabled(enabled);
    const currentAuthUser = useAuthStore.getState().user;
    if (currentAuthUser && currentAuthUser.twoFactorEnabled !== enabled) {
      useAuthStore.getState().setUser({
        ...currentAuthUser,
        twoFactorEnabled: enabled,
      });
    }
  }, []);

  const showMsg = useCallback((text: string, type: "success" | "error" = "success") => {
    setMsg({ text, type });
    if (type === "error") {
      toast.error(text);
    } else {
      toast.success(text);
    }
    setTimeout(() => setMsg({ text: "", type: "success" }), 4000);
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const [res, twoFARes] = await Promise.all([
        fetchApi("/auth/me"),
        fetchApi("/auth/2fa/status").catch(() => null),
      ]);
      const json = await res.json();
      const twoFAJson =
        twoFARes && twoFARes.ok ? await twoFARes.json().catch(() => null) : null;

      if (json.success && json.data) {
        const u = json.data;
        const resolved2FA = Boolean(
          u.twoFactorEnabled || twoFAJson?.data?.twoFactorEnabled
        );
        setEmail(u.email || "");
        setUsername(u.username || "");
        setIs2FAEnabled(resolved2FA);

        let currentProfile: any = {
          displayName: u.displayName || "",
          bio: u.bio || "",
          location: u.location || "",
          website: u.website || "",
          avatarUrl: u.avatarUrl || "",
          coverUrl: u.coverUrl || "",
          isPrivate: u.isPrivate ?? false,
          allowSearchEngineIndexing: u.allowSearchEngineIndexing ?? true,
          messagePreference: u.messagePreference || "ANYONE",
          mentionPreference: u.mentionPreference || "ANYONE",
          defaultPostVisibility: u.defaultPostVisibility || "PUBLIC",
        };

        if (u.username) {
          try {
            const pRes = await fetchApi(`/users/${u.username}`);
            const pJson = await pRes.json();
            if (pJson.success && pJson.data) {
              const p = pJson.data.profile || pJson.data;
              currentProfile = {
                displayName:
                  p.displayName !== undefined && p.displayName !== null
                    ? p.displayName
                    : currentProfile.displayName,
                bio:
                  p.bio !== undefined && p.bio !== null
                    ? p.bio
                    : currentProfile.bio,
                location:
                  p.location !== undefined && p.location !== null
                    ? p.location
                    : currentProfile.location,
                website:
                  p.website !== undefined && p.website !== null
                    ? p.website
                    : currentProfile.website,
                avatarUrl:
                  p.avatarUrl !== undefined && p.avatarUrl !== null
                    ? p.avatarUrl
                    : currentProfile.avatarUrl,
                coverUrl:
                  p.coverUrl !== undefined && p.coverUrl !== null
                    ? p.coverUrl
                    : currentProfile.coverUrl,
                isPrivate:
                  p.isPrivate !== undefined && p.isPrivate !== null
                    ? p.isPrivate
                    : currentProfile.isPrivate,
                allowSearchEngineIndexing:
                  p.allowSearchEngineIndexing !== undefined &&
                  p.allowSearchEngineIndexing !== null
                    ? p.allowSearchEngineIndexing
                    : currentProfile.allowSearchEngineIndexing,
                messagePreference:
                  p.messagePreference || currentProfile.messagePreference,
                mentionPreference:
                  p.mentionPreference || currentProfile.mentionPreference,
                defaultPostVisibility:
                  p.defaultPostVisibility ||
                  currentProfile.defaultPostVisibility,
              };
            }
          } catch (err) {
            console.warn("User details fetch warning:", err);
          }
        }

        setProfileData(currentProfile);

        const currentAuthUser = useAuthStore.getState().user;
        if (currentAuthUser) {
          const nextEmail = u.email || currentAuthUser.email;
          const nextUsername = u.username || currentAuthUser.username;
          const nextDisplay = currentProfile.displayName || currentAuthUser.displayName;
          const nextAvatar = currentProfile.avatarUrl || currentAuthUser.avatarUrl;
          if (
            currentAuthUser.email !== nextEmail ||
            currentAuthUser.username !== nextUsername ||
            currentAuthUser.twoFactorEnabled !== resolved2FA ||
            currentAuthUser.displayName !== nextDisplay ||
            currentAuthUser.avatarUrl !== nextAvatar ||
            currentAuthUser.bio !== currentProfile.bio ||
            currentAuthUser.location !== currentProfile.location ||
            currentAuthUser.website !== currentProfile.website ||
            currentAuthUser.coverUrl !== currentProfile.coverUrl
          ) {
            useAuthStore.getState().setUser({
              ...currentAuthUser,
              username: nextUsername,
              email: nextEmail,
              twoFactorEnabled: resolved2FA,
              displayName: nextDisplay,
              avatarUrl: nextAvatar,
              bio: currentProfile.bio,
              location: currentProfile.location,
              website: currentProfile.website,
              coverUrl: currentProfile.coverUrl,
            });
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [authUser?.id, loadProfile]);

  const handleTabChange = (tabId: SettingsTab) => {
    setActiveTab(tabId);
    navigate(`/settings?tab=${tabId}`, { replace: true });
  };

  if (profileLoading) {
    return <SettingsShellSkeleton />;
  }

  const allItems: NavItem[] = [
    {
      id: "genc-one",
      icon: Sparkles,
      label: "Genç One",
      description: "Hesaplar Merkezi, bağlantılı deneyimler ve giriş güvenliği",
    },
    ...navGroups.flatMap((g) => g.items),
  ];
  const currentItem =
    allItems.find((item) => item.id === activeTab) || allItems[0];
  const CurrentSectionIcon = currentItem.icon;

  const effectiveUsername = username || authUser?.username || "";
  const effectiveDisplayName =
    profileData?.displayName ||
    authUser?.displayName ||
    effectiveUsername ||
    "Kullanıcı";
  const effectiveAvatar = profileData?.avatarUrl || authUser?.avatarUrl || "";

  const completionChecks = [
    Boolean(effectiveDisplayName.trim()),
    Boolean((profileData?.bio || "").trim()),
    Boolean(effectiveAvatar),
    Boolean(profileData?.coverUrl),
    Boolean(
      (profileData?.location || "").trim() ||
        (profileData?.website || "").trim()
    ),
  ];
  const completionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100
  );

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] pt-4 sm:pt-6 pb-24 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5">
        {/* EXECUTIVE PROFILE IDENTITY HEADER */}
        <header className="m3-card rounded-[24px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] overflow-hidden shrink-0">
              {effectiveAvatar ? (
                <img
                  src={effectiveAvatar}
                  alt={effectiveDisplayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] font-bold text-lg">
                  {effectiveDisplayName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                  {effectiveDisplayName}
                </h1>
                {authUser?.isVerified && (
                  <VerifiedBadge
                    iconClassName="w-4 h-4"
                    withModal={false}
                    targetUser={{
                      username: effectiveUsername,
                      isVerified: true,
                      verificationCategory:
                        (authUser as any)?.verificationCategory || null,
                    }}
                  />
                )}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-500/10 text-[var(--md-sys-color-primary)] border border-blue-500/20">
                  Genç One ID
                </span>
              </div>

              <div className="flex items-center gap-2.5 mt-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)] flex-wrap">
                {effectiveUsername && (
                  <span className="font-medium truncate">
                    @{effectiveUsername}
                  </span>
                )}
                {email && (
                  <>
                    <span className="opacity-40">•</span>
                    <span className="truncate hidden sm:inline">{email}</span>
                  </>
                )}
                <span className="opacity-40">•</span>
                <span className="font-semibold text-[var(--md-sys-color-primary)] tabular-nums">
                  Profil Doluluğu %{completionPct}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {effectiveUsername && (
              <Link
                to={`/profile/${effectiveUsername}`}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] text-xs font-semibold transition-colors"
              >
                <span>Profili Gör</span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
              </Link>
            )}
          </div>
        </header>

        {/* MOBILE HORIZONTAL NAVIGATION PILLS */}
        <div className="md:hidden -mx-4 px-4 overflow-x-auto no-scrollbar flex items-center gap-2 pb-1">
          {allItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                  isActive
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-xs"
                    : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* MAIN SETTINGS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* DESKTOP SIDEBAR NAV */}
          <aside className="hidden md:block md:col-span-4 lg:col-span-4 m3-card rounded-[24px] p-3.5 sticky top-[72px] space-y-3.5">
            {/* GENÇ ONE ACCOUNTS CENTER CARD AT THE TOP OF SIDEBAR */}
            <button
              type="button"
              onClick={() => handleTabChange("genc-one")}
              className={`w-full text-left p-4 rounded-2xl border transition-all relative overflow-hidden group cursor-pointer ${
                activeTab === "genc-one"
                  ? "bg-gradient-to-br from-blue-600/14 via-indigo-500/8 to-transparent border-[var(--md-sys-color-primary)] ring-1 ring-[var(--md-sys-color-primary)]/20 shadow-xs"
                  : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="inline-flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                    1
                  </div>
                  <span className="text-xs font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
                    Genç One
                  </span>
                </div>
                <ChevronRight
                  className={`w-4 h-4 transition-transform ${
                    activeTab === "genc-one"
                      ? "text-[var(--md-sys-color-primary)] translate-x-0.5"
                      : "text-[var(--md-sys-color-on-surface-variant)] group-hover:translate-x-0.5"
                  }`}
                />
              </div>

              <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Hesaplar Merkezi
              </div>
              <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                Bağlantılı deneyimlerini, giriş güvenliğini ve hesap ayarlarını
                yönet.
              </p>

              <div className="mt-3 pt-2.5 border-t border-[var(--lg-border)] space-y-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="truncate">Kişisel detaylar</span>
                </div>
                <div className="flex items-center gap-2">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="truncate">Şifre ve güvenlik</span>
                </div>
                <div className="flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="truncate">Bilgilerin ve izinlerin</span>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[var(--md-sys-color-primary)]">
                  Hesaplar Merkezinde daha fazlasını gör
                </span>
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    openGencOneSheet("hub");
                  }}
                  className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/20 transition-colors"
                >
                  Pencere
                </span>
              </div>
            </button>

            <nav className="space-y-4 pt-1" aria-label="Ayarlar Gezintisi">
              {navGroups.map((group, gIdx) => (
                <div
                  key={group.title}
                  className={
                    gIdx > 0
                      ? "pt-3.5 border-t border-[var(--lg-border)]"
                      : ""
                  }
                >
                  <div className="px-3 pb-1.5 text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                    {group.title}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleTabChange(item.id)}
                          className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-2xl transition-all text-left group cursor-pointer border ${
                            isActive
                              ? "bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)]/30 text-[var(--md-sys-color-on-surface)]"
                              : "border-transparent text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)] hover:text-[var(--md-sys-color-on-surface)]"
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                              isActive
                                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                                : "bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-[13.5px] truncate ${
                                isActive
                                  ? "font-bold text-[var(--md-sys-color-on-surface)]"
                                  : "font-semibold"
                              }`}
                            >
                              {item.label}
                            </div>
                          </div>
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              isActive
                                ? "text-[var(--md-sys-color-primary)] translate-x-0.5"
                                : "opacity-40 group-hover:opacity-80"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          {/* CONTENT AREA */}
          <main className="md:col-span-8 lg:col-span-8 w-full space-y-5">
            {/* Active Section Context Header (shown for tabs other than verification and genc-one which have dedicated hero headers) */}
            {activeTab !== "verification" && activeTab !== "genc-one" && (
              <div className="m3-card rounded-[22px] px-5 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-primary)]/25 flex items-center justify-center shrink-0">
                    <CurrentSectionIcon className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                      {currentItem.label}
                    </h2>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                      {currentItem.description}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Notification Banner */}
            <AnimatePresence>
              {msg.text && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.99 }}
                  className={`p-4 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-3 border ${
                    msg.type === "success"
                      ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30"
                      : "bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30"
                  }`}
                >
                  {msg.type === "success" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                  <span>{msg.text}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* TAB CONTENT WITH SMOOTH TRANSITIONS */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
              >
                {activeTab === "genc-one" && (
                  <SettingsGencOne
                    profileData={profileData}
                    setProfileData={setProfileData}
                    email={email}
                    username={username}
                    showMsg={showMsg}
                    loadProfile={loadProfile}
                    onNavigateTab={handleTabChange}
                    is2FAEnabled={is2FAEnabled}
                    on2FAChange={handle2FAChange}
                    onEmailChange={setEmail}
                    onUsernameChange={setUsername}
                  />
                )}
                {activeTab === "profile" && (
                  <SettingsProfile
                    profileData={profileData}
                    setProfileData={setProfileData}
                    showMsg={showMsg}
                    loadProfile={loadProfile}
                    username={username}
                    onUsernameChange={setUsername}
                  />
                )}
                {activeTab === "account" && (
                  <SettingsAccount
                    email={email}
                    showMsg={showMsg}
                    is2FAEnabled={is2FAEnabled}
                    onEmailChange={setEmail}
                  />
                )}
                {activeTab === "privacy" && (
                  <SettingsPrivacy
                    profileData={profileData}
                    setProfileData={setProfileData}
                    showMsg={showMsg}
                  />
                )}
                {activeTab === "child-safety" && (
                  <SettingsChildSafety showMsg={showMsg} />
                )}
                {activeTab === "notifications" && (
                  <SettingsNotifications showMsg={showMsg} />
                )}
                {activeTab === "appearance" && (
                  <SettingsAppearance showMsg={showMsg} />
                )}
                {activeTab === "security" && (
                  <SettingsSecurity
                    showMsg={showMsg}
                    is2FAEnabled={is2FAEnabled}
                    on2FAChange={handle2FAChange}
                  />
                )}
                {activeTab === "projects" && <SettingsProjects />}
                {activeTab === "verification" && <SettingsVerification />}
                {activeTab === "invites" && <SettingsInvites />}
                {activeTab === "support" && <SettingsSupport />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
}
