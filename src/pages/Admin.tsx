import { useSEO } from "../hooks/useSEO";
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuthStore } from '../context/useAuth';
import { Link } from 'react-router';
import {
  ShieldCheck,
  LayoutDashboard,
  Users,
  Megaphone,
  UserCheck,
  FileCheck2,
  AlertTriangle,
  Mail,
  History,
  ArrowLeft,
  ShieldAlert,
  Scale,
  Trophy,
  Sparkles,
  Siren,
  Lock,
  Search,
  X,
  Bot,
  LifeBuoy,
  Compass,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AdminDashboard } from '../components/admin/AdminDashboard';
import { AdminSecurityCenter } from '../components/admin/AdminSecurityCenter';
import { AdminUsers } from '../components/admin/AdminUsers';
import { AdminOfficialAccounts } from '../components/admin/AdminOfficialAccounts';
import { AdminAutoFollow } from '../components/admin/AdminAutoFollow';
import { AdminVerification } from '../components/admin/AdminVerification';
import { AdminReports } from '../components/admin/AdminReports';
import { AdminAppeals } from '../components/admin/AdminAppeals';
import { AdminSupport } from '../components/admin/AdminSupport';
import { AdminModeration } from '../components/admin/AdminModeration';
import { AdminSmtp } from '../components/admin/AdminSmtp';
import { AdminAuditLogs } from '../components/admin/AdminAuditLogs';
import { AdminAnnouncements } from '../components/admin/AdminAnnouncements';
import { AdminFeatureAnnouncements } from '../components/admin/AdminFeatureAnnouncements';
import { AdminEmergencyAlerts } from '../components/admin/AdminEmergencyAlerts';
import { AdminLeague } from '../components/admin/AdminLeague';
import { AdminTeknofest } from '../components/admin/AdminTeknofest';
import { fetchApi } from '../lib/api';
import { fadeInVariants, pageInVariants } from '../lib/motion';

export type AdminTab =
  | 'stats'
  | 'support'
  | 'security'
  | 'emergency'
  | 'teknofest'
  | 'league'
  | 'users'
  | 'announcements'
  | 'feature-tours'
  | 'official'
  | 'autofollow'
  | 'verifications'
  | 'reports'
  | 'appeals'
  | 'moderation'
  | 'smtp'
  | 'audit';

type TabGroup = 'all' | 'command' | 'security' | 'community' | 'system';

interface TabItem {
  id: AdminTab;
  label: string;
  shortLabel: string;
  group: Exclude<TabGroup, 'all'>;
  keywords: string;
  icon: React.ReactNode;
  badgeCount?: number;
  badgeVariant?: 'danger' | 'warning';
}

interface AdminQuickCounters {
  pendingVerifications: number;
  openReports: number;
  pendingAppeals: number;
  pendingModeration: number;
  openSupportTickets: number;
  minorUsersCount: number;
  securityScore: number;
  lockdownReadOnlyMode: boolean;
  registrationsEnabled: boolean;
  blockedIpCount: number;
}

export function Admin() {
  useSEO({ allowIndexing: false });
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<AdminTab>('stats');
  const [activeGroup, setActiveGroup] = useState<TabGroup>('all');
  const [tabQuery, setTabQuery] = useState('');
  const [counters, setCounters] = useState<AdminQuickCounters | null>(null);

  const isAdmin = user?.role?.toUpperCase() === 'ADMIN';

  const refreshCounters = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetchApi('/admin/stats');
      const json = await res.json();
      if (json.success && json.data) {
        setCounters({
          pendingVerifications: json.data.pendingVerifications || 0,
          openReports: json.data.openReports || 0,
          pendingAppeals: json.data.pendingAppeals || 0,
          pendingModeration: json.data.pendingModeration || 0,
          openSupportTickets: json.data.openSupportTickets || 0,
          minorUsersCount: json.data.minorUsersCount || 0,
          securityScore: json.data.securityScore ?? 0,
          lockdownReadOnlyMode: Boolean(json.data.lockdownReadOnlyMode),
          registrationsEnabled: json.data.registrationsEnabled !== false,
          blockedIpCount: json.data.blockedIpCount || 0,
        });
      }
    } catch {
      // Non-blocking badge sync
    }
  }, [isAdmin]);

  useEffect(() => {
    refreshCounters();
  }, [refreshCounters]);

  const tabs = useMemo<TabItem[]>(
    () => [
      {
        id: 'stats',
        label: 'Genel Bakış',
        shortLabel: 'Özet',
        group: 'command',
        keywords: 'ozet istatistik dashboard genel bakis',
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        id: 'support',
        label: 'Destek Talepleri',
        shortLabel: 'Destek',
        group: 'command',
        keywords: 'destek talep ticket yardim yas kisitlama cozum',
        icon: <LifeBuoy className="w-4 h-4 text-sky-500" />,
        badgeCount: counters?.openSupportTickets || undefined,
        badgeVariant: 'danger',
      },
      {
        id: 'security',
        label: 'Güvenlik Merkezi',
        shortLabel: 'Güvenlik',
        group: 'security',
        keywords: 'guvenlik kilit modu ip engel firewall oturum session 2fa politika',
        icon: <Lock className="w-4 h-4 text-emerald-500" />,
        badgeCount: counters?.lockdownReadOnlyMode ? 1 : undefined,
        badgeVariant: 'danger',
      },
      {
        id: 'emergency',
        label: 'Acil Güvenlik Uyarısı',
        shortLabel: 'Acil Uyarı',
        group: 'security',
        keywords: 'acil uyari siren duyuru kriz',
        icon: <Siren className="w-4 h-4 text-rose-500" />,
      },
      {
        id: 'reports',
        label: 'Kullanıcı Şikayetleri',
        shortLabel: 'Şikayet',
        group: 'security',
        keywords: 'sikayet rapor report ihlal',
        icon: <AlertTriangle className="w-4 h-4" />,
        badgeCount: counters?.openReports || undefined,
        badgeVariant: 'danger',
      },
      {
        id: 'moderation',
        label: 'Otomatik Moderasyon',
        shortLabel: 'Oto-Mod',
        group: 'security',
        keywords: 'moderasyon filtre otomatik kuyruk',
        icon: <ShieldAlert className="w-4 h-4" />,
        badgeCount: counters?.pendingModeration || undefined,
        badgeVariant: 'warning',
      },
      {
        id: 'appeals',
        label: 'Hesap & Yaş İtirazları',
        shortLabel: 'İtirazlar',
        group: 'security',
        keywords: 'itiraz yasak ban aski appeal yas kisitlama',
        icon: <Scale className="w-4 h-4" />,
        badgeCount: counters?.pendingAppeals || undefined,
        badgeVariant: 'warning',
      },
      {
        id: 'users',
        label: 'Kullanıcılar & Yaş Yetkisi',
        shortLabel: 'Üyeler',
        group: 'command',
        keywords: 'kullanici uye hesap rol ban yas kisitlama 18',
        icon: <Users className="w-4 h-4" />,
      },
      {
        id: 'verifications',
        label: 'Mavi Tik Başvuruları',
        shortLabel: 'Mavi Tik',
        group: 'community',
        keywords: 'mavi tik dogrulama rozet basvuru verification',
        icon: <FileCheck2 className="w-4 h-4" />,
        badgeCount: counters?.pendingVerifications || undefined,
        badgeVariant: 'warning',
      },
      {
        id: 'announcements',
        label: 'Duyurular & Popup',
        shortLabel: 'Duyurular',
        group: 'community',
        keywords: 'duyuru popup bildirim haber',
        icon: <Megaphone className="w-4 h-4" />,
      },
      {
        id: 'feature-tours',
        label: 'Özellik Duyuruları',
        shortLabel: 'Özellikler',
        group: 'community',
        keywords: 'ozellik duyuru rehber spotlight tur sablon v2',
        icon: <Compass className="w-4 h-4 text-sky-500" />,
      },
      {
        id: 'teknofest',
        label: 'TEKNOFEST Köşesi',
        shortLabel: 'TEKNOFEST',
        group: 'community',
        keywords: 'teknofest yarisma proje takim',
        icon: <Sparkles className="w-4 h-4 text-sky-500" />,
      },
      {
        id: 'league',
        label: 'Gençlik Ligi & Soru Bankası',
        shortLabel: 'Gençlik Ligi',
        group: 'community',
        keywords: 'lig soru bankasi quiz sezon yarisma',
        icon: <Trophy className="w-4 h-4 text-amber-500" />,
      },
      {
        id: 'official',
        label: 'Resmi Hesaplar',
        shortLabel: 'Resmi',
        group: 'community',
        keywords: 'resmi kurumsal hesap rozet',
        icon: <Megaphone className="w-4 h-4" />,
      },
      {
        id: 'autofollow',
        label: 'Otomatik Takip',
        shortLabel: 'Oto-Takip',
        group: 'system',
        keywords: 'otomatik takip yeni uye',
        icon: <UserCheck className="w-4 h-4" />,
      },
      {
        id: 'smtp',
        label: 'SMTP Yapılandırması',
        shortLabel: 'SMTP',
        group: 'system',
        keywords: 'smtp mail eposta sunucu sablon',
        icon: <Mail className="w-4 h-4" />,
      },
      {
        id: 'audit',
        label: 'Denetim Kayıtları',
        shortLabel: 'Loglar',
        group: 'system',
        keywords: 'denetim audit log gecmis export csv json',
        icon: <History className="w-4 h-4" />,
      },
    ],
    [counters]
  );

  const filteredTabs = useMemo(() => {
    const q = tabQuery.trim().toLowerCase();
    return tabs.filter((tab) => {
      if (activeGroup !== 'all' && tab.group !== activeGroup) return false;
      if (!q) return true;
      return (
        tab.label.toLowerCase().includes(q) ||
        tab.shortLabel.toLowerCase().includes(q) ||
        tab.keywords.includes(q)
      );
    });
  }, [tabs, activeGroup, tabQuery]);

  // RBAC Guard
  if (!isAdmin) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
        <motion.div
          variants={fadeInVariants}
          initial="hidden"
          animate="visible"
          className="max-w-md w-full liquid-glass-strong rounded-[28px] p-8 space-y-6"
        >
          <div className="w-16 h-16 rounded-[24px] bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-500/20">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
              Erişim Yetkisi Gerekli
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] font-medium leading-relaxed">
              Bu sayfaya yalnızca Genç Sosyal sistem yöneticileri (ADMIN) erişebilir. Lütfen yetkili bir hesap ile giriş yapın.
            </p>
          </div>
          <Link to="/" className="inline-block">
            <Button variant="primary" size="lg" className="rounded-full" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Ana Sayfaya Dön
            </Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16 transition-colors">
      {/* Liquid Glass Sticky Command Bar */}
      <div className="liquid-glass-bar border-b border-[var(--lg-border)] sticky top-[52px] md:top-[64px] z-20 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          {/* Top Row: Title + Live Security Status + Quick Search */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 sm:py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                to="/"
                className="p-2 -ml-1.5 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] rounded-full hover:bg-[var(--md-sys-color-surface-container-high)]/70 transition-colors"
                title="Ana Sayfaya Dön"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </Link>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-black text-[var(--md-sys-color-on-surface)] text-sm sm:text-base tracking-tight truncate">
                    Admin Komuta Merkezi
                  </span>
                  <Badge variant="danger" size="sm" isPill>ADMIN</Badge>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Live Security Status Button */}
              {counters && (
                <button
                  onClick={() => setActiveTab('security')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold border transition-all ${
                    counters.lockdownReadOnlyMode
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                      : 'liquid-glass-pill text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      counters.lockdownReadOnlyMode ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'
                    }`}
                  />
                  <span>
                    {counters.lockdownReadOnlyMode
                      ? 'Kilit Modu Aktif'
                      : `Güvenlik ${counters.securityScore}/100`}
                  </span>
                </button>
              )}

              {/* Quick Module Filter */}
              <div className="relative hidden sm:block">
                <Search className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tabQuery}
                  onChange={(e) => setTabQuery(e.target.value)}
                  placeholder="Modül ara..."
                  className="pl-8 pr-7 py-1.5 rounded-full text-xs bg-[var(--md-sys-color-surface)]/75 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] w-40 lg:w-48 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                />
                {tabQuery && (
                  <button
                    onClick={() => setTabQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    aria-label="Aramayı temizle"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <Link to="/" className="hidden md:inline-block">
                <Button variant="ghost" size="sm" className="rounded-full" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
                  Uygulamaya Dön
                </Button>
              </Link>
            </div>
          </div>

          {/* Group Filter Pills + Module Tabs */}
          <div className="border-t border-[var(--lg-border)] py-2 space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'all' as TabGroup, label: 'Tümü' },
                { id: 'command' as TabGroup, label: 'Komuta' },
                { id: 'security' as TabGroup, label: 'Güvenlik & Moderasyon' },
                { id: 'community' as TabGroup, label: 'Topluluk & Etkinlik' },
                { id: 'system' as TabGroup, label: 'Sistem & Denetim' },
              ].map((grp) => (
                <button
                  key={grp.id}
                  onClick={() => setActiveGroup(grp.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all whitespace-nowrap ${
                    activeGroup === grp.id
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  {grp.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filteredTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                        : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <span className={isActive ? 'text-[var(--md-sys-color-on-primary)]' : ''}>
                      {tab.icon}
                    </span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    {tab.badgeCount !== undefined && tab.badgeCount > 0 && (
                      <span
                        className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-black leading-4 ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : tab.badgeVariant === 'danger'
                            ? 'bg-rose-500 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {tab.badgeCount > 99 ? '99+' : tab.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            variants={pageInVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            {activeTab === 'stats' && <AdminDashboard onNavigateTab={setActiveTab} />}
            {activeTab === 'support' && <AdminSupport onResolved={refreshCounters} />}
            {activeTab === 'security' && <AdminSecurityCenter onPolicyChanged={refreshCounters} />}
            {activeTab === 'emergency' && <AdminEmergencyAlerts onNavigateTab={setActiveTab} />}
            {activeTab === 'teknofest' && <AdminTeknofest />}
            {activeTab === 'league' && <AdminLeague />}
            {activeTab === 'users' && <AdminUsers />}
            {activeTab === 'announcements' && <AdminAnnouncements />}
            {activeTab === 'feature-tours' && <AdminFeatureAnnouncements />}
            {activeTab === 'verifications' && <AdminVerification />}
            {activeTab === 'reports' && <AdminReports />}
            {activeTab === 'appeals' && <AdminAppeals />}
            {activeTab === 'moderation' && <AdminModeration />}
            {activeTab === 'official' && <AdminOfficialAccounts />}
            {activeTab === 'autofollow' && <AdminAutoFollow />}
            {activeTab === 'smtp' && <AdminSmtp />}
            {activeTab === 'audit' && <AdminAuditLogs />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
export default Admin;
