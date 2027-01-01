import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import {
  LayoutDashboard,
  Users,
  FileCheck2,
  UserCheck,
  Compass,
  ShieldAlert,
  AlertTriangle,
  Scale,
  LifeBuoy,
  Siren,
  Megaphone,
  Sparkles,
  Bot,
  Trophy,
  Mail,
  History,
  ShieldCheck,
  Search,
  Sun,
  Moon,
  ArrowLeft,
  Menu,
  X,
  Lock,
  RefreshCw,
  ArrowRight,
  Gavel,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { useAuthStore } from "../context/useAuth";
import { useThemeStore } from "../context/useTheme";
import { fetchApi } from "../lib/api";
import { AdminDashboard } from "../components/admin/AdminDashboard";
import { AdminSecurityCenter } from "../components/admin/AdminSecurityCenter";
import { AdminUsers } from "../components/admin/AdminUsers";
import { AdminOfficialAccounts } from "../components/admin/AdminOfficialAccounts";
import { AdminAutoFollow } from "../components/admin/AdminAutoFollow";
import { AdminVerification } from "../components/admin/AdminVerification";
import { AdminReports } from "../components/admin/AdminReports";
import { AdminAppeals } from "../components/admin/AdminAppeals";
import { AdminSupport } from "../components/admin/AdminSupport";
import { AdminModeration } from "../components/admin/AdminModeration";
import { AdminSmtp } from "../components/admin/AdminSmtp";
import { AdminAuditLogs } from "../components/admin/AdminAuditLogs";
import { AdminAnnouncements } from "../components/admin/AdminAnnouncements";
import { AdminFeatureAnnouncements } from "../components/admin/AdminFeatureAnnouncements";
import { AdminEmergencyAlerts } from "../components/admin/AdminEmergencyAlerts";
import { AdminLeague } from "../components/admin/AdminLeague";
import { AdminTeknofest } from "../components/admin/AdminTeknofest";
import { AdminGencAi } from "../components/admin/AdminGencAi";
import { AdminGShield } from "../components/admin/AdminGShield";

export type AdminTab =
  | "stats"
  | "users"
  | "verifications"
  | "official-accounts"
  | "auto-follow"
  | "g-shield"
  | "security"
  | "reports"
  | "moderation"
  | "appeals"
  | "support"
  | "emergency"
  | "announcements"
  | "feature-tours"
  | "genai"
  | "teknofest"
  | "league"
  | "smtp"
  | "audit"
  | "audit-logs";

interface NavItem {
  id: AdminTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey?: "verifications" | "reports" | "moderation" | "appeals" | "support";
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Genel & Topluluk",
    items: [
      { id: "stats", label: "Genel Bakış", description: "Platform metrikleri, güvenlik özeti ve bekleyen işler", icon: LayoutDashboard },
      { id: "users", label: "Kullanıcılar", description: "Hesap yönetimi, rol ve askıya alma işlemleri", icon: Users },
      { id: "verifications", label: "Doğrulama", description: "Mavi tik ve kurumsal doğrulama başvuruları", icon: FileCheck2, countKey: "verifications" },
      { id: "official-accounts", label: "Resmî Hesaplar", description: "Doğrulanmış kurum ve topluluk hesapları", icon: UserCheck },
      { id: "auto-follow", label: "Oto-Takip", description: "Yeni üyelere önerilen başlangıç hesapları", icon: Compass },
    ],
  },
  {
    title: "Güvenlik & Moderasyon",
    items: [
      { id: "g-shield", label: "G-Shield", description: "Genç AI destekli 4 katmanlı moderasyon, itiraz ve kural komuta merkezi", icon: ShieldCheck },
      { id: "security", label: "Güvenlik Merkezi", description: "Kayıt kilidi, IP engel listesi ve hız sınırları", icon: ShieldAlert },
      { id: "reports", label: "Raporlar", description: "Kullanıcı şikayetleri ve içerik inceleme", icon: AlertTriangle, countKey: "reports" },
      { id: "moderation", label: "Moderasyon", description: "Otomatik ve manuel içerik moderasyon kuyruğu", icon: Gavel, countKey: "moderation" },
      { id: "appeals", label: "İtirazlar", description: "Askıya alınan hesapların itiraz değerlendirmesi", icon: Scale, countKey: "appeals" },
      { id: "support", label: "Destek Talepleri", description: "Kullanıcı yardım ve bilet yönetimi", icon: LifeBuoy, countKey: "support" },
      { id: "emergency", label: "Acil Uyarılar", description: "Platform geneli güvenlik ve acil durum şeritleri", icon: Siren },
    ],
  },
  {
    title: "İçerik & Platform",
    items: [
      { id: "announcements", label: "Duyurular", description: "Genel platform duyuruları ve bildirimleri", icon: Megaphone },
      { id: "feature-tours", label: "Özellik Turları", description: "Yeni özellik tanıtım adımları ve rehberler", icon: Sparkles },
      { id: "genai", label: "Genç AI", description: "Huwen 1.1 / 1.9 profil, limit ve durum yönetimi", icon: Bot },
      { id: "teknofest", label: "TEKNOFEST", description: "TEKNOFEST köşesi, kategoriler ve proje vitrini", icon: Sparkles },
      { id: "league", label: "Genç Lig", description: "Sezon, eşleşme ve liderlik tablosu yönetimi", icon: Trophy },
    ],
  },
  {
    title: "Sistem & Kayıtlar",
    items: [
      { id: "smtp", label: "SMTP & E-Posta", description: "E-posta sunucusu, şablon önizleme ve test", icon: Mail },
      { id: "audit", label: "Denetim Kayıtları", description: "Yönetici işlem geçmişi ve değişiklik izi", icon: History },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

function normalizeTab(raw: string | null): AdminTab {
  if (!raw) return "stats";
  if (raw === "audit-logs") return "audit";
  const found = ALL_NAV_ITEMS.find((item) => item.id === raw);
  return found ? found.id : "stats";
}

interface SidebarCounts {
  verifications: number;
  reports: number;
  moderation: number;
  appeals: number;
  support: number;
  lockdownReadOnlyMode: boolean;
}

export function Admin() {
  useSEO({
    title: "Yönetim Paneli | Genç Sosyal",
    description: "Genç Sosyal Yönetim Paneli",
    allowIndexing: false,
  });

  const { user } = useAuthStore();
  const { actualTheme, toggleTheme } = useThemeStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<AdminTab>(() => normalizeTab(searchParams.get("tab")));
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const paletteInputRef = useRef<HTMLInputElement>(null);

  const [counts, setCounts] = useState<SidebarCounts>({
    verifications: 0,
    reports: 0,
    moderation: 0,
    appeals: 0,
    support: 0,
    lockdownReadOnlyMode: false,
  });

  const loadSidebarStats = useCallback(async () => {
    try {
      const res = await fetchApi("/admin/stats");
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json.data) {
        const d = json.data;
        setCounts({
          verifications: Number(d.pendingVerifications || 0),
          reports: Number(d.openReports || 0),
          moderation: Number(d.pendingModeration || 0),
          appeals: Number(d.pendingAppeals || 0),
          support: Number(d.openSupportTickets || 0),
          lockdownReadOnlyMode: Boolean(d.lockdownReadOnlyMode),
        });
      }
    } catch {
      // Non-blocking sidebar counter refresh
    }
  }, []);

  useEffect(() => {
    loadSidebarStats();
  }, [loadSidebarStats, refreshTick]);

  // Keep URL query param in sync when activeTab changes
  const handleNavigateTab = useCallback(
    (tab: AdminTab) => {
      const normalized = tab === "audit-logs" ? "audit" : tab;
      setActiveTab(normalized);
      setSearchParams(normalized === "stats" ? {} : { tab: normalized }, { replace: true });
      setMobileDrawerOpen(false);
    },
    [setSearchParams]
  );

  // Ctrl+K / Cmd+K quick module palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      setTimeout(() => paletteInputRef.current?.focus(), 20);
    } else {
      setPaletteQuery("");
    }
  }, [paletteOpen]);

  const currentItem = useMemo(
    () => ALL_NAV_ITEMS.find((item) => item.id === activeTab) || ALL_NAV_ITEMS[0],
    [activeTab]
  );

  const filteredPaletteItems = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return ALL_NAV_ITEMS;
    return ALL_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }, [paletteQuery]);

  const renderSidebarNav = () => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Yönetim Modülleri">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]/80">
            {group.title}
          </div>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeCount = item.countKey ? counts[item.countKey] : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-full text-sm transition-colors ${
                    isActive
                      ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span className="font-mono text-xs font-bold tabular-nums text-[var(--md-sys-color-error)] shrink-0">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans antialiased">
      {/* Desktop Left Sidebar (264px) */}
      <aside className="hidden lg:flex w-[264px] shrink-0 flex-col bg-[var(--md-sys-color-surface-container-low)] border-r border-[var(--md-sys-color-outline-variant)]/50">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[var(--md-sys-color-outline-variant)]/40 shrink-0">
          <div className="w-9 h-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight truncate">
              Genç Sosyal
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
              Yönetim Paneli
            </div>
          </div>
        </div>

        {renderSidebarNav()}

        {/* Admin Footer */}
        <div className="px-4 py-3.5 border-t border-[var(--md-sys-color-outline-variant)]/40 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
              {user?.displayName || user?.username || "Yönetici"}
            </div>
            <div className="text-[11px] font-mono text-[var(--md-sys-color-on-surface-variant)] truncate">
              @{user?.username} · {user?.role}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] transition-colors shrink-0"
            aria-label="Tema Değiştir"
            title={actualTheme === "dark" ? "Aydınlık Tema" : "Karanlık Tema"}
          >
            {actualTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="w-[280px] max-w-[85vw] h-full flex flex-col bg-[var(--md-sys-color-surface-container-low)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)]/40 shrink-0">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                <span className="font-display text-sm font-bold">Genç Sosyal Yönetim</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)]"
                aria-label="Menüyü Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Clean 1-Row Top App Bar */}
        <header className="h-16 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-3 bg-[var(--md-sys-color-surface)] border-b border-[var(--md-sys-color-outline-variant)]/50">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]"
              aria-label="Menüyü Aç"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[var(--md-sys-color-on-surface-variant)]">
                Yönetim
              </span>
              <span className="hidden sm:inline text-[var(--md-sys-color-on-surface-variant)]">
                /
              </span>
              <span className="font-display font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                {currentItem.label}
              </span>
              {counts.lockdownReadOnlyMode && (
                <button
                  type="button"
                  onClick={() => handleNavigateTab("security")}
                  className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-error)] hover:underline shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Salt Okunur Kilit Aktif
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)]/60 text-xs text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Modül Ara...</span>
              <kbd className="hidden md:inline font-mono text-[10px] opacity-80">Ctrl+K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              className="p-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
              aria-label="Verileri Yenile"
              title="Sayaçları Yenile"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="lg:hidden p-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
              aria-label="Tema Değiştir"
            >
              {actualTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Genç Sosyal&apos;e Dön</span>
            </Link>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-[1260px] mx-auto">
            {activeTab === "stats" && <AdminDashboard onNavigateTab={handleNavigateTab} />}
            {activeTab === "users" && <AdminUsers />}
            {activeTab === "verifications" && <AdminVerification />}
            {activeTab === "official-accounts" && <AdminOfficialAccounts />}
            {activeTab === "auto-follow" && <AdminAutoFollow />}
            {activeTab === "g-shield" && <AdminGShield />}
            {activeTab === "security" && (
              <AdminSecurityCenter onPolicyChanged={loadSidebarStats} />
            )}
            {activeTab === "reports" && <AdminReports />}
            {activeTab === "moderation" && <AdminModeration />}
            {activeTab === "appeals" && <AdminAppeals />}
            {activeTab === "support" && <AdminSupport onResolved={loadSidebarStats} />}
            {activeTab === "emergency" && (
              <AdminEmergencyAlerts onNavigateTab={handleNavigateTab} />
            )}
            {activeTab === "announcements" && <AdminAnnouncements />}
            {activeTab === "feature-tours" && <AdminFeatureAnnouncements />}
            {activeTab === "genai" && <AdminGencAi />}
            {activeTab === "teknofest" && <AdminTeknofest />}
            {activeTab === "league" && <AdminLeague />}
            {activeTab === "smtp" && <AdminSmtp />}
            {(activeTab === "audit" || activeTab === "audit-logs") && <AdminAuditLogs />}
          </div>
        </main>
      </div>

      {/* Ctrl+K Quick Module Switcher Modal */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm px-4 pt-[12vh]"
          onClick={() => setPaletteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Hızlı Modül Geçişi"
        >
          <div
            className="w-full max-w-xl rounded-[28px] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)]/60">
              <Search className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
              <input
                ref={paletteInputRef}
                type="text"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filteredPaletteItems.length > 0) {
                    handleNavigateTab(filteredPaletteItems[0].id);
                    setPaletteOpen(false);
                  }
                }}
                placeholder="Gitmek istediğiniz yönetim modülünü yazın..."
                className="flex-1 bg-transparent text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="p-1.5 rounded-full hover:bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface-variant)]"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[58vh] overflow-y-auto p-2.5 space-y-0.5">
              {filteredPaletteItems.length === 0 ? (
                <div className="py-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
                  Eşleşen yönetim modülü bulunamadı.
                </div>
              ) : (
                filteredPaletteItems.map((item) => {
                  const Icon = item.icon;
                  const badgeCount = item.countKey ? counts[item.countKey] : 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleNavigateTab(item.id);
                        setPaletteOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left hover:bg-[var(--md-sys-color-secondary-container)]/60 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--md-sys-color-on-surface)]">
                            {item.label}
                          </div>
                          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {item.description}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {badgeCount > 0 && (
                          <span className="font-mono text-xs font-bold tabular-nums text-[var(--md-sys-color-error)]">
                            {badgeCount}
                          </span>
                        )}
                        <ArrowRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-5 py-2.5 border-t border-[var(--md-sys-color-outline-variant)]/50 flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              <span>Enter ile ilk sonuca geç</span>
              <span className="font-mono">ESC ile kapat</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Admin;
