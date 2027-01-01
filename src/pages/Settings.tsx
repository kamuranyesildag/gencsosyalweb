import { useSEO } from "../hooks/useSEO";
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { useGencOneSheet } from "../context/useGencOneSheet";
import { useThemeStore } from "../context/useTheme";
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
import {
  SettingsPhone,
  SettingsPassword,
  SettingsMessagePrivacy,
  SettingsCommentSafety,
  SettingsAppeals,
  SettingsFeedback,
} from "../components/settings/SettingsDedicatedPanels";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { easeFluid } from "../lib/motion";
import {
  ArrowLeft,
  Search,
  X,
  User,
  Phone,
  UserPlus,
  Lock,
  Wifi,
  Shield,
  MessageSquareLock,
  MessageCircleWarning,
  KeyRound,
  BadgeCheck,
  LayoutGrid,
  UserCheck,
  Palette,
  Bell,
  ShieldCheck,
  Scale,
  MessageSquarePlus,
  LogOut,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Sparkles,
} from "lucide-react";

export type SettingsTab =
  | "genc-one"
  | "profile"
  | "phone"
  | "account"
  | "password"
  | "privacy"
  | "message-privacy"
  | "comment-safety"
  | "child-safety"
  | "notifications"
  | "appearance"
  | "security"
  | "projects"
  | "verification"
  | "invites"
  | "appeals"
  | "feedback"
  | "support";

const VALID_TABS: SettingsTab[] = [
  "genc-one",
  "profile",
  "phone",
  "account",
  "password",
  "privacy",
  "message-privacy",
  "comment-safety",
  "child-safety",
  "notifications",
  "appearance",
  "security",
  "projects",
  "verification",
  "invites",
  "appeals",
  "feedback",
  "support",
];

interface SettingsRowItem {
  id: string;
  label: string;
  keywords: string;
  icon: React.ElementType;
  tab?: SettingsTab;
  route?: string;
  badge?: string;
  kind?: "nav" | "toggle" | "logout";
  danger?: boolean;
}

interface SettingsGroupBlock {
  id: string;
  title: string;
  items: SettingsRowItem[];
}

const TAB_TITLES: Record<SettingsTab, { title: string; subtitle: string }> = {
  "genc-one": {
    title: "Genç One Hesabım",
    subtitle: "Güvenlik, profiller, bilgilerin ve izinlerin",
  },
  profile: {
    title: "Profil Bilgileri",
    subtitle: "Avatar, görünen ad, biyografi, konum ve web sitesi",
  },
  phone: {
    title: "Telefon Numaram",
    subtitle: "Cep telefonu, kurtarma iletişimi ve e-posta yönetimi",
  },
  account: {
    title: "Hesap & E-Posta Yönetimi",
    subtitle: "E-posta adresi, iletişim bilgileri ve hesap yönetimi",
  },
  password: {
    title: "Şifre Değiştir",
    subtitle: "Hesap şifrenizi güvenli biçimde güncelleyin",
  },
  privacy: {
    title: "Gizlilik",
    subtitle: "Gizli hesap, arama motoru görünürlüğü ve engellenen hesaplar",
  },
  "message-privacy": {
    title: "Mesaj Gizliliği",
    subtitle: "Kimlerin sana direkt mesaj (DM) gönderebileceğini belirle",
  },
  "comment-safety": {
    title: "Yorum Güvenliği",
    subtitle: "Bahsetme izinleri, gönderi görünürlüğü ve G-Shield koruması",
  },
  security: {
    title: "2FA, Mobil Onay ve Oturumlar",
    subtitle: "G-Shield Mobil Onay, iki faktörlü doğrulama ve aktif cihazlar",
  },
  "child-safety": {
    title: "Çocuk Güvenliği",
    subtitle: "Yaş doğrulama, ebeveyn kontrolü ve dijital denge",
  },
  notifications: {
    title: "Bildirimler",
    subtitle: "Anlık bildirim, e-posta ve sosyal etkileşim tercihleri",
  },
  appearance: {
    title: "Görünüm & Tema",
    subtitle: "Renk paleti, koyu/açık mod ve hareket ayarları",
  },
  projects: {
    title: "Projelerim",
    subtitle: "Profil vitrinindeki yazılım ve teknoloji projelerin",
  },
  verification: {
    title: "Mavi Tik Doğrulama",
    subtitle: "Uygunluk kriterleri ve başvuru durumu",
  },
  invites: {
    title: "İş Birliği Davetleri",
    subtitle: "Ortak gönderi ve proje ekibi davetleri",
  },
  appeals: {
    title: "Hesap İtirazları",
    subtitle: "G-Shield güvenlik puanın, kısıtlamalar ve itiraz taleplerin",
  },
  feedback: {
    title: "Geri Bildirimler",
    subtitle: "Öneri, hata bildirimi ve platform iyileştirme taleplerin",
  },
  support: {
    title: "Destek Merkezi",
    subtitle: "Teknik destek ve yardım talepleri",
  },
};

function SettingsShellSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] dark:bg-[#0C1311] pb-[calc(110px+env(safe-area-inset-bottom,0px))]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
        <div className="h-12 flex items-center justify-between">
          <div className="w-11 h-11 rounded-full gs-skeleton" />
          <div className="h-5 w-24 rounded-lg gs-skeleton" />
          <div className="w-11 h-11 rounded-full gs-skeleton" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-5 xl:col-span-4 space-y-3.5">
            <div className="h-[86px] rounded-[24px] gs-skeleton border border-[var(--lg-border)]" />
            <div className="h-[82px] rounded-[24px] gs-skeleton border border-[var(--lg-border)]" />
            <div className="h-64 rounded-[24px] gs-skeleton border border-[var(--lg-border)]" />
          </div>
          <div className="hidden md:block md:col-span-7 xl:col-span-8 space-y-4">
            <div className="h-20 rounded-[24px] gs-skeleton border border-[var(--lg-border)]" />
            <div className="h-80 rounded-[24px] gs-skeleton border border-[var(--lg-border)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

const DATA_SAVER_STORAGE_KEY = "gencsosyal_data_saver";

export function Settings() {
  useSEO({ allowIndexing: false });
  const authUser = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const location = useLocation();
  const navigate = useNavigate();
  const openGencOneSheet = useGencOneSheet((s) => s.openSheet);
  const { setReducedMotion, setBackdropIntensity } = useThemeStore();
  const shouldReduceMotion = useReducedMotion();

  const initialQueryTab = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as SettingsTab | null;
    return tab && VALID_TABS.includes(tab) ? tab : null;
  }, []);

  const [activeTab, setActiveTab] = useState<SettingsTab>(
    initialQueryTab || "profile"
  );
  // Mobile drill-down state: null = AgroSosyal grouped menu home, non-null = active detail panel
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(() =>
    Boolean(initialQueryTab)
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [dataSaver, setDataSaver] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DATA_SAVER_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") as SettingsTab | null;
    if (tab && VALID_TABS.includes(tab)) {
      setActiveTab(tab);
      setMobileDetailOpen(true);
    }
  }, [location.search]);

  useEffect(() => {
    if (!searchOpen) return;
    const focusTimer = setTimeout(() => searchInputRef.current?.focus(), 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [searchOpen]);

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
    setUsername((prev) =>
      authUser.username && authUser.username !== prev ? authUser.username : prev
    );
    setEmail((prev) =>
      authUser.email && authUser.email !== prev ? authUser.email : prev
    );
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

  const showMsg = useCallback(
    (text: string, type: "success" | "error" = "success") => {
      setMsg({ text, type });
      if (type === "error") {
        toast.error(text);
      } else {
        toast.success(text);
      }
      setTimeout(() => setMsg({ text: "", type: "success" }), 4000);
    },
    []
  );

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
          phoneNumber: u.phoneNumber || "",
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
                phoneNumber:
                  p.phoneNumber !== undefined && p.phoneNumber !== null
                    ? p.phoneNumber
                    : currentProfile.phoneNumber,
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
          const nextDisplay =
            currentProfile.displayName || currentAuthUser.displayName;
          const nextAvatar =
            currentProfile.avatarUrl || currentAuthUser.avatarUrl;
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
    setMobileDetailOpen(true);
    navigate(`/settings?tab=${tabId}`, { replace: true });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleToggleDataSaver = (next: boolean) => {
    setDataSaver(next);
    try {
      localStorage.setItem(DATA_SAVER_STORAGE_KEY, next ? "true" : "false");
    } catch {
      // ignore storage failure
    }
    if (next) {
      setReducedMotion(true);
      setBackdropIntensity("off");
      showMsg("Veri tasarrufu etkinleştirildi. Medya ve hareket efektleri hafifletildi.", "success");
    } else {
      setReducedMotion(false);
      setBackdropIntensity("calm");
      showMsg("Veri tasarrufu kapatıldı.", "success");
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await Promise.resolve(logout());
      toast.success("Oturum kapatıldı.");
      navigate("/login", { replace: true });
    } catch {
      toast.error("Çıkış yapılırken bir sorun oluştu.");
      setLoggingOut(false);
    }
  };

  const handleBackClick = () => {
    if (mobileDetailOpen) {
      setMobileDetailOpen(false);
      navigate("/settings", { replace: true });
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  const settingsGroups: SettingsGroupBlock[] = useMemo(
    () => [
      {
        id: "account",
        title: "Hesap",
        items: [
          {
            id: "row-profile",
            label: "Profil Bilgileri",
            keywords: "profil avatar biyografi ad soyad kapak konum web sitesi",
            icon: User,
            tab: "profile",
          },
          {
            id: "row-phone",
            label: "Telefon Numaram",
            keywords: "telefon numara iletişim e-posta mail hesap",
            icon: Phone,
            tab: "phone",
          },
          {
            id: "row-contacts",
            label: "Rehberden Arkadaş Bul",
            keywords: "rehber arkadaş bul davet et kişi ekle",
            icon: UserPlus,
            route: "/invite",
          },
          {
            id: "row-password",
            label: "Şifre Değiştir",
            keywords: "şifre parola güvenlik değiştir güncelle",
            icon: Lock,
            tab: "password",
          },
          {
            id: "row-datasaver",
            label: "Veri Tasarrufu",
            keywords: "veri tasarrufu internet mobil düşük kalite hareket",
            icon: Wifi,
            kind: "toggle",
          },
        ],
      },
      {
        id: "privacy-security",
        title: "Gizlilik & Güvenlik",
        items: [
          {
            id: "row-privacy",
            label: "Gizlilik",
            keywords: "gizlilik gizli hesap görünürlük engellenenler kvkk",
            icon: Shield,
            tab: "privacy",
          },
          {
            id: "row-msg-privacy",
            label: "Mesaj Gizliliği",
            keywords: "mesaj gizliliği dm kimler mesaj gönderebilir",
            icon: MessageSquareLock,
            tab: "message-privacy",
          },
          {
            id: "row-comment-safety",
            label: "Yorum Güvenliği",
            keywords: "yorum güvenliği bahsetme etiketleme filtre",
            icon: MessageCircleWarning,
            tab: "comment-safety",
          },
          {
            id: "row-2fa-sessions",
            label: "2FA / Oturumlar",
            keywords: "2fa iki faktörlü doğrulama oturum cihaz güvenlik",
            icon: KeyRound,
            tab: "security",
            badge: is2FAEnabled ? "Aktif" : "Kapalı",
          },
          {
            id: "row-verification",
            label: "Mavi Tik Doğrulama",
            keywords: "mavi tik doğrulama rozet resmi hesap",
            icon: BadgeCheck,
            tab: "verification",
          },
          {
            id: "row-projects",
            label: "Projelerim & İş Birliği Davetleri",
            keywords: "proje portföy ortak üretici iş birliği davet",
            icon: LayoutGrid,
            tab: "projects",
          },
          {
            id: "row-invites",
            label: "Ortak Üretici Davetleri",
            keywords: "ortak yazar davet kabul reddet",
            icon: UserCheck,
            tab: "invites",
          },
        ],
      },
      {
        id: "app-other",
        title: "Uygulama & Diğer",
        items: [
          {
            id: "row-appearance",
            label: "Görünüm / Tema",
            keywords: "görünüm tema renk paleti koyu açık mod",
            icon: Palette,
            tab: "appearance",
          },
          {
            id: "row-notifications",
            label: "Bildirimler",
            keywords: "bildirim push e-posta ses sustur tercihler",
            icon: Bell,
            tab: "notifications",
          },
          {
            id: "row-child-safety",
            label: "Çocuk Güvenliği",
            keywords: "çocuk güvenliği yaş doğrulama ebeveyn veli dijital denge",
            icon: ShieldCheck,
            tab: "child-safety",
          },
          {
            id: "row-appeals",
            label: "Hesap İtirazları",
            keywords: "hesap itiraz askıya alma inceleme destek",
            icon: Scale,
            tab: "appeals",
          },
          {
            id: "row-feedback",
            label: "Geri Bildirimler",
            keywords: "geri bildirim öneri hata bildir yardım destek",
            icon: MessageSquarePlus,
            tab: "feedback",
          },
          {
            id: "row-logout",
            label: loggingOut ? "Çıkış Yapılıyor..." : "Çıkış Yap",
            keywords: "çıkış yap oturumu kapat hesap kapat",
            icon: LogOut,
            kind: "logout",
            danger: true,
          },
        ],
      },
    ],
    [is2FAEnabled, loggingOut]
  );

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase("tr-TR");
  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return settingsGroups;
    return settingsGroups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) =>
            item.label.toLocaleLowerCase("tr-TR").includes(normalizedQuery) ||
            item.keywords.toLocaleLowerCase("tr-TR").includes(normalizedQuery) ||
            g.title.toLocaleLowerCase("tr-TR").includes(normalizedQuery)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [settingsGroups, normalizedQuery]);

  const ActiveTabIcon = useMemo(() => {
    for (const g of settingsGroups) {
      const match = g.items.find((i) => i.tab === activeTab);
      if (match) return match.icon;
    }
    return Sparkles;
  }, [settingsGroups, activeTab]);

  if (profileLoading) {
    return <SettingsShellSkeleton />;
  }

  const effectiveUsername = username || authUser?.username || "";
  const effectiveDisplayName =
    profileData?.displayName ||
    authUser?.displayName ||
    effectiveUsername ||
    "Kullanıcı";
  const effectiveAvatar = profileData?.avatarUrl || authUser?.avatarUrl || "";
  const currentMeta = TAB_TITLES[activeTab] || TAB_TITLES.profile;

  return (
    <div
      className="min-h-screen relative pb-[calc(110px+env(safe-area-inset-bottom,0px))] md:pb-12 transition-colors scroll-pt-[76px]"
      style={{
        background:
          "radial-gradient(ellipse 85% 38% at 50% 0%, color-mix(in srgb, var(--md-sys-color-primary) 9%, transparent), transparent 66%), var(--md-sys-color-surface)",
      }}
    >
      {/* 1. AGROSOSYAL STICKY TOP BAR: Left Circular Back (44px touch target), Center 'Ayarlar', Right Circular Search */}
      <header className="sticky top-0 z-30 h-[62px] flex items-center bg-[var(--md-sys-color-surface)]/88 dark:bg-[#0C1311]/88 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          {searchOpen ? (
            <div className="flex items-center gap-2.5 w-full gs-fade-up">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery("");
                }}
                aria-label="Aramayı kapat"
                className="w-11 h-11 rounded-full bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] hover:bg-[var(--md-sys-color-surface-container-high)] dark:hover:bg-[#23312C] border border-black/[0.08] dark:border-white/[0.09] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/70"
              >
                <ArrowLeft aria-hidden="true" className="w-[18px] h-[18px] stroke-[2.1]" />
              </button>
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (mobileDetailOpen) setMobileDetailOpen(false);
                  }}
                  placeholder="Ayarlarda ara (şifre, 2FA, gizlilik, tema...)"
                  aria-label="Ayarlarda ara"
                  className="w-full h-11 pl-11 pr-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] border border-black/[0.09] dark:border-white/[0.1] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/80 focus:outline-none focus-visible:border-[var(--md-sys-color-primary)] focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/35 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Aramayı temizle"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/60"
                  >
                    <X aria-hidden="true" className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleBackClick}
                aria-label={mobileDetailOpen ? "Ayarlar listesine dön" : "Geri"}
                className="w-11 h-11 rounded-full bg-[var(--md-sys-color-surface-container)]/90 dark:bg-[#1B2622]/90 hover:bg-[var(--md-sys-color-surface-container-high)] dark:hover:bg-[#23312C] border border-black/[0.08] dark:border-white/[0.09] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/70"
              >
                <ArrowLeft aria-hidden="true" className="w-[18px] h-[18px] stroke-[2.1]" />
              </button>

              <h1 className="text-[17px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
                <span className="md:hidden">
                  {mobileDetailOpen ? currentMeta.title : "Ayarlar"}
                </span>
                <span className="hidden md:inline">Ayarlar</span>
              </h1>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Ayarlarda ara"
                className="w-11 h-11 rounded-full bg-[var(--md-sys-color-surface-container)]/90 dark:bg-[#1B2622]/90 hover:bg-[var(--md-sys-color-surface-container-high)] dark:hover:bg-[#23312C] border border-black/[0.08] dark:border-white/[0.09] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/70"
              >
                <Search aria-hidden="true" className="w-[18px] h-[18px] stroke-[2]" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (Mobile full home list / Desktop sticky AgroSosyal settings cards) */}
          <aside
            aria-label="Ayar kategorileri"
            className={`${
              mobileDetailOpen ? "hidden md:block" : "block"
            } md:col-span-5 lg:col-span-5 xl:col-span-4 space-y-4 md:sticky md:top-[78px]`}
          >
            {/* 2. TOP PROFILE SUMMARY CARD */}
            {!normalizedQuery && (
              <button
                type="button"
                onClick={() => handleTabChange("profile")}
                aria-current={activeTab === "profile" ? "page" : undefined}
                className={`w-full text-left rounded-[24px] p-4 flex items-center gap-3.5 transition-all duration-200 active:scale-[0.99] cursor-pointer group gs-card-enter scroll-mt-[76px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/70 border ${
                  activeTab === "profile"
                    ? "bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] md:border-[var(--md-sys-color-primary)]/40 border-black/[0.08] dark:border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                    : "bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] hover:bg-[var(--md-sys-color-surface-container)] dark:hover:bg-[#1B2622] border-black/[0.08] dark:border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="w-[54px] h-[54px] rounded-full bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] ring-2 ring-[var(--md-sys-color-primary)]/45 group-hover:ring-[var(--md-sys-color-primary)]/75 transition-all overflow-hidden shrink-0">
                  {effectiveAvatar ? (
                    <img
                      src={effectiveAvatar}
                      alt={effectiveDisplayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-primary)] font-bold text-lg">
                      {effectiveDisplayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[15.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                      {effectiveDisplayName}
                    </span>
                    {authUser?.isVerified && (
                      <VerifiedBadge
                        iconClassName="w-4 h-4 shrink-0"
                        withModal={false}
                        targetUser={{
                          username: effectiveUsername,
                          isVerified: true,
                          verificationCategory:
                            (authUser as any)?.verificationCategory || null,
                        }}
                      />
                    )}
                  </div>
                  <p className="text-[12.5px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                    {email || (effectiveUsername ? `@${effectiveUsername}` : "Profilini yönet")}
                  </p>
                  {effectiveUsername && email && (
                    <span className="inline-block text-[11px] font-medium text-[var(--md-sys-color-primary)]/90 truncate mt-0.5">
                      @{effectiveUsername}
                    </span>
                  )}
                </div>

                <ChevronRight
                  aria-hidden="true"
                  className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all shrink-0"
                />
              </button>
            )}

            {/* 3. GENÇ ONE HESABIM CARD */}
            {(!normalizedQuery ||
              "genç one hesabım güvenlik profiller bilgilerin izinlerin".includes(
                normalizedQuery
              )) && (
              <div
                style={{ ["--gs-stagger" as string]: "40ms" }}
                className="gs-card-enter rounded-[24px] p-4 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] border border-black/[0.08] dark:border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] flex items-center gap-3.5 transition-colors hover:border-[var(--md-sys-color-primary)]/30"
              >
                <button
                  type="button"
                  onClick={() => handleTabChange("genc-one")}
                  aria-current={activeTab === "genc-one" ? "page" : undefined}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/70 group"
                >
                  <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary)]/14 dark:bg-[#1B2622] border border-[var(--md-sys-color-primary)]/28 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <Sparkles
                      aria-hidden="true"
                      className="w-5 h-5 text-[var(--md-sys-color-primary)] stroke-[2]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                      Genç One Hesabım
                    </div>
                    <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] leading-snug line-clamp-2 mt-0.5">
                      Güvenlik, profiller, bilgilerin ve izinlerin
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openGencOneSheet("hub")}
                  aria-label="Genç One Hesabım panelini aç"
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] hover:bg-[var(--md-sys-color-surface-container-high)] dark:hover:bg-[#23312C] border border-black/[0.08] dark:border-white/[0.1] text-xs font-semibold text-[var(--md-sys-color-on-surface)] shrink-0 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/70"
                >
                  <span>Aç</span>
                  <ChevronRight
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]"
                  />
                </button>
              </div>
            )}

            {/* 4. GROUPED SETTINGS CARDS */}
            {filteredGroups.length === 0 ? (
              <div className="rounded-[24px] p-6 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] border border-black/[0.08] dark:border-white/[0.08] text-center space-y-1.5">
                <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                  &ldquo;{searchQuery}&rdquo; ile eşleşen ayar bulunamadı
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Farklı bir anahtar kelime deneyebilirsin.
                </p>
              </div>
            ) : (
              filteredGroups.map((group, groupIdx) => (
                <section
                  key={group.id}
                  aria-label={group.title}
                  style={{ ["--gs-stagger" as string]: `${(groupIdx + 2) * 40}ms` }}
                  className="space-y-2 gs-card-enter"
                >
                  <h2 className="px-2 pt-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)]">
                    {group.title}
                  </h2>
                  <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] border border-black/[0.08] dark:border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] overflow-hidden divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.tab !== undefined && activeTab === item.tab;

                      if (item.kind === "toggle") {
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3.5 px-4 min-h-[56px] py-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                aria-hidden="true"
                                className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] border border-black/[0.05] dark:border-white/[0.06] flex items-center justify-center shrink-0"
                              >
                                <Icon className="w-[18px] h-[18px] stroke-[1.85] text-[var(--md-sys-color-on-surface-variant)]" />
                              </span>
                              <div className="min-w-0">
                                <span
                                  id="data-saver-label"
                                  className="block text-[14px] font-medium text-[var(--md-sys-color-on-surface)] truncate"
                                >
                                  {item.label}
                                </span>
                                <span className="block text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                  {dataSaver
                                    ? "Aktif · Hareket & veri azaltıldı"
                                    : "Medya ve hareketi hafiflet"}
                                </span>
                              </div>
                            </div>

                            <label className="relative inline-flex items-center cursor-pointer shrink-0 p-1">
                              <input
                                type="checkbox"
                                role="switch"
                                aria-checked={dataSaver}
                                aria-labelledby="data-saver-label"
                                className="sr-only peer"
                                checked={dataSaver}
                                onChange={(e) =>
                                  handleToggleDataSaver(e.target.checked)
                                }
                              />
                              <div className="w-11 h-6 bg-black/15 dark:bg-[#1B2622] border border-black/10 dark:border-white/[0.12] rounded-full peer peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--md-sys-color-primary)]/80 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[var(--md-sys-color-surface-container-low)] dark:peer-focus-visible:ring-offset-[#141D1A] peer-checked:bg-[var(--md-sys-color-primary)] peer-checked:border-transparent after:content-[''] after:absolute after:top-[6px] after:left-[6px] after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-xs after:transition-transform after:duration-200 peer-checked:after:translate-x-5" />
                            </label>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={item.kind === "logout" && loggingOut}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => {
                            if (item.kind === "logout") {
                              handleLogout();
                            } else if (item.route) {
                              navigate(item.route);
                            } else if (item.tab) {
                              handleTabChange(item.tab);
                            }
                          }}
                          className={`relative w-full flex items-center justify-between gap-3 px-4 min-h-[54px] py-3 text-left transition-colors duration-150 cursor-pointer group scroll-mt-[76px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--md-sys-color-primary)]/70 disabled:opacity-60 ${
                            isActive
                              ? "md:bg-[var(--md-sys-color-primary)]/[0.10] dark:md:bg-[#1B2622]"
                              : item.danger
                              ? "hover:bg-rose-500/[0.08] active:bg-rose-500/[0.12]"
                              : "hover:bg-black/[0.03] dark:hover:bg-[#1B2622]/85 active:bg-black/[0.05] dark:active:bg-[#1B2622]"
                          }`}
                        >
                          {/* Desktop Active Mint-Emerald Left Accent Bar */}
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="hidden md:block absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[var(--md-sys-color-primary)]"
                            />
                          )}

                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                                item.danger
                                  ? "bg-rose-500/12 border-rose-500/20 text-rose-500 dark:text-rose-400"
                                  : isActive
                                  ? "md:bg-[var(--md-sys-color-primary)]/16 md:border-[var(--md-sys-color-primary)]/30 md:text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] border-black/[0.05] dark:border-white/[0.06] text-[var(--md-sys-color-on-surface-variant)]"
                                  : "bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] border-black/[0.05] dark:border-white/[0.06] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] group-hover:border-black/[0.09] dark:group-hover:border-white/[0.12]"
                              }`}
                            >
                              <Icon className="w-[18px] h-[18px] stroke-[1.85] icon-hover-lift" />
                            </span>

                            <span
                              className={`text-[14px] truncate ${
                                item.danger
                                  ? "font-semibold text-rose-600 dark:text-rose-400"
                                  : isActive
                                  ? "font-semibold text-[var(--md-sys-color-on-surface)]"
                                  : "font-medium text-[var(--md-sys-color-on-surface)]"
                              }`}
                            >
                              {item.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.badge && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight whitespace-nowrap ${
                                  is2FAEnabled
                                    ? "bg-[var(--md-sys-color-primary)]/16 text-emerald-700 dark:text-[#4ADE80] border border-[var(--md-sys-color-primary)]/25"
                                    : "bg-[var(--md-sys-color-surface-container)] dark:bg-[#1B2622] text-[var(--md-sys-color-on-surface-variant)] border border-black/[0.06] dark:border-white/[0.08]"
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                            {!item.danger && (
                              <ChevronRight
                                aria-hidden="true"
                                className={`w-4 h-4 transition-all ${
                                  isActive
                                    ? "md:text-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface-variant)]/70"
                                    : "text-[var(--md-sys-color-on-surface-variant)]/65 group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5"
                                }`}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </aside>

          {/* RIGHT DETAIL PANEL (Always visible on md+, drill-down view on mobile) */}
          <main
            aria-label={currentMeta.title}
            className={`${
              mobileDetailOpen ? "block" : "hidden md:block"
            } md:col-span-7 lg:col-span-7 xl:col-span-8 w-full space-y-4`}
          >
            {activeTab !== "verification" && activeTab !== "genc-one" && (
              <div className="rounded-[24px] px-5 py-4 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[#141D1A] border border-black/[0.08] dark:border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] flex items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary)]/14 dark:bg-[#1B2622] border border-[var(--md-sys-color-primary)]/25 flex items-center justify-center shrink-0"
                >
                  <ActiveTabIcon className="w-[19px] h-[19px] text-[var(--md-sys-color-primary)] stroke-[2]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] sm:text-[17px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                    {currentMeta.title}
                  </h2>
                  <p className="text-[12.5px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                    {currentMeta.subtitle}
                  </p>
                </div>
              </div>
            )}

            {/* Inline Notification Banner */}
            <AnimatePresence>
              {msg.text && (
                <motion.div
                  role="status"
                  aria-live="polite"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
                  transition={{ duration: shouldReduceMotion ? 0.01 : 0.18, ease: easeFluid }}
                  className={`p-4 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-3 border ${
                    msg.type === "success"
                      ? "bg-emerald-500/12 text-emerald-800 dark:text-[#4ADE80] border-emerald-500/30"
                      : "bg-rose-500/12 text-rose-800 dark:text-rose-300 border-rose-500/30"
                  }`}
                >
                  {msg.type === "success" ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80] shrink-0"
                    />
                  ) : (
                    <AlertCircle
                      aria-hidden="true"
                      className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0"
                    />
                  )}
                  <span>{msg.text}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ACTIVE TAB WORKSPACE (Instant 0ms switch, dedicated screen per row) */}
            <div key={activeTab}>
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
                {activeTab === "phone" && (
                  <SettingsPhone
                    profileData={profileData}
                    setProfileData={setProfileData}
                    email={email}
                    is2FAEnabled={is2FAEnabled}
                    onEmailChange={setEmail}
                    showMsg={showMsg}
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
                {activeTab === "password" && (
                  <SettingsPassword
                    showMsg={showMsg}
                    onOpenSecurityTab={() => handleTabChange("security")}
                  />
                )}
                {activeTab === "privacy" && (
                  <SettingsPrivacy
                    profileData={profileData}
                    setProfileData={setProfileData}
                    showMsg={showMsg}
                  />
                )}
                {activeTab === "message-privacy" && (
                  <SettingsMessagePrivacy
                    profileData={profileData}
                    setProfileData={setProfileData}
                    showMsg={showMsg}
                  />
                )}
                {activeTab === "comment-safety" && (
                  <SettingsCommentSafety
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
                {activeTab === "appeals" && <SettingsAppeals showMsg={showMsg} />}
                {activeTab === "feedback" && <SettingsFeedback showMsg={showMsg} />}
                {activeTab === "support" && <SettingsSupport />}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
