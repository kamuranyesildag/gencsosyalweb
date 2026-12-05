import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  FileCheck2,
  AlertTriangle,
  Megaphone,
  ArrowUpRight,
  ShieldCheck,
  ShieldAlert,
  Mail,
  History,
  UserCheck,
  Activity,
  RefreshCw,
  Lock,
  Monitor,
  Scale,
  Siren,
  Sparkles,
  FileText,
  FolderGit2,
  Layers,
  ShieldBan,
  CheckCircle2,
  LifeBuoy,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Skeleton, SkeletonText } from '../ui/Skeleton';
import { ErrorState } from '../ui/ErrorState';
import { fetchApi } from '../../lib/api';
import { fadeInVariants, pageInVariants } from '../../lib/motion';
import type { AdminTab } from '../../pages/Admin';

interface AdminDashboardProps {
  onNavigateTab: (tab: AdminTab) => void;
}

interface RecentAuditItem {
  id: number;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
  adminUsername: string | null;
  adminDisplayName: string | null;
}

interface StatsData {
  totalUsers: number;
  newUsers7d: number;
  bannedUsers: number;
  verifiedUsers: number;
  twoFactorEnabledUsers: number;
  adminsCount: number;
  officialAccounts: number;
  totalPosts: number;
  totalProjects: number;
  totalCommunities: number;
  pendingVerifications: number;
  openReports: number;
  pendingAppeals: number;
  pendingModeration: number;
  openSupportTickets?: number;
  minorUsersCount?: number;
  activeSessionsCount: number;
  securityScore: number;
  lockdownReadOnlyMode: boolean;
  registrationsEnabled: boolean;
  strictRateLimitMode: boolean;
  blockedIpCount: number;
  blockedRequestsCount: number;
  recentAuditLogs: RecentAuditItem[];
}

export function AdminDashboard({ onNavigateTab }: AdminDashboardProps) {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recentVerifications, setRecentVerifications] = useState<any[]>([]);

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, verRes] = await Promise.all([
        fetchApi('/admin/stats'),
        fetchApi('/admin/verifications?limit=4&status=pending'),
      ]);

      const statsJson = await statsRes.json();
      const verJson = await verRes.json();

      if (statsJson.success && statsJson.data) {
        setStats(statsJson.data);
      } else {
        throw new Error(statsJson.error?.message || 'İstatistikler alınamadı.');
      }

      if (verJson.success && Array.isArray(verJson.data)) {
        setRecentVerifications(verJson.data.slice(0, 3));
      }
    } catch (err: any) {
      console.error('Failed to load admin stats:', err);
      setError(err.message || 'İstatistikler yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  if (error) {
    return (
      <ErrorState
        title="Genel Bakış Yüklenemedi"
        message={error}
        onRetry={loadDashboardData}
      />
    );
  }

  const totalPendingQueue =
    (stats?.pendingVerifications || 0) +
    (stats?.openReports || 0) +
    (stats?.pendingAppeals || 0) +
    (stats?.pendingModeration || 0) +
    (stats?.openSupportTickets || 0);

  const score = stats?.securityScore ?? 0;
  const scoreBadgeVariant = score >= 80 ? 'success' : score >= 60 ? 'warning' : 'danger';

  const statCards = [
    {
      title: 'Toplam Kullanıcı',
      value: stats?.totalUsers ?? 0,
      icon: <Users className="w-5 h-5" />,
      color: 'text-[var(--md-sys-color-primary)]',
      bg: 'bg-[var(--md-sys-color-primary-container)]/70',
      badge: stats?.minorUsersCount ? `${stats.minorUsersCount} Yaş Kısıtlı` : stats?.newUsers7d ? `+${stats.newUsers7d} (7 gün)` : 'Platform Geneli',
      badgeVariant: 'primary' as const,
      tab: 'users' as AdminTab,
    },
    {
      title: 'Açık Destek Talepleri',
      value: stats?.openSupportTickets ?? 0,
      icon: <LifeBuoy className="w-5 h-5" />,
      color: 'text-sky-600 dark:text-sky-400',
      bg: 'bg-sky-500/15',
      badge: stats?.openSupportTickets ? 'Yanıt Bekliyor' : 'Tümü Yanıtlandı',
      badgeVariant: stats?.openSupportTickets ? ('warning' as const) : ('success' as const),
      tab: 'support' as AdminTab,
    },
    {
      title: 'Hesap & Yaş İtirazları',
      value: stats?.pendingAppeals ?? 0,
      icon: <Scale className="w-5 h-5" />,
      color: 'text-indigo-600 dark:text-indigo-400',
      bg: 'bg-indigo-500/15',
      badge: stats?.pendingAppeals ? `${stats.pendingAppeals} İncelemede` : 'İtiraz Yok',
      badgeVariant: stats?.pendingAppeals ? ('warning' as const) : ('success' as const),
      tab: 'appeals' as AdminTab,
    },
    {
      title: 'Açık Şikayetler',
      value: stats?.openReports ?? 0,
      icon: <AlertTriangle className="w-5 h-5" />,
      color: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-500/15',
      badge: stats?.openReports ? `${stats.openReports} Bekleyen` : 'Temiz',
      badgeVariant: stats?.openReports ? ('danger' as const) : ('success' as const),
      tab: 'reports' as AdminTab,
    },
    {
      title: 'Mavi Tik Kuyruğu',
      value: stats?.pendingVerifications ?? 0,
      icon: <FileCheck2 className="w-5 h-5" />,
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-500/15',
      badge: stats?.pendingVerifications ? 'İnceleme Bekliyor' : 'Temiz',
      badgeVariant: stats?.pendingVerifications ? ('warning' as const) : ('success' as const),
      tab: 'verifications' as AdminTab,
    },
    {
      title: 'Güvenlik Skoru',
      value: `${score}/100`,
      icon: <ShieldCheck className="w-5 h-5" />,
      color: score >= 80 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400',
      bg: score >= 80 ? 'bg-emerald-500/15' : 'bg-amber-500/15',
      badge: `${stats?.activeSessionsCount ?? 0} Aktif Oturum`,
      badgeVariant: scoreBadgeVariant as 'success' | 'warning' | 'danger',
      tab: 'security' as AdminTab,
    },
  ];

  const hasActiveSecurityAlert =
    stats && (stats.lockdownReadOnlyMode || !stats.registrationsEnabled || stats.strictRateLimitMode);

  return (
    <motion.div
      variants={fadeInVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Liquid Glass Hero Command Banner */}
      <Card variant="elevated" padding="lg" className="relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="liquid-glass-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-[var(--md-sys-color-primary)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Komuta & Güvenlik Merkezi</span>
              </span>
              {totalPendingQueue > 0 ? (
                <Badge variant="warning" dot isPill>
                  {totalPendingQueue} Bekleyen İşlem
                </Badge>
              ) : (
                <Badge variant="success" dot isPill>
                  Tüm Kuyruklar Temiz
                </Badge>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
              Genç Sosyal Yönetim Paneli
            </h2>
            <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm max-w-2xl leading-relaxed">
              Güvenlik politikaları, kullanıcı hesapları, şikayetler, doğrulama kuyruğu ve sistem denetimlerini tek merkezden yönetin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={loadDashboardData}
            >
              Yenile
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full"
              leftIcon={<ShieldBan className="w-3.5 h-3.5" />}
              onClick={() => onNavigateTab('security')}
            >
              Güvenlik Merkezi
            </Button>
            <Button
              variant="danger"
              size="sm"
              className="rounded-full"
              leftIcon={<Siren className="w-3.5 h-3.5" />}
              onClick={() => onNavigateTab('emergency')}
            >
              Acil Uyarı
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="rounded-full"
              leftIcon={<Users className="w-3.5 h-3.5" />}
              onClick={() => onNavigateTab('users')}
            >
              Kullanıcılar
            </Button>
          </div>
        </div>

        {/* Active Security Mode Alert Strip */}
        {hasActiveSecurityAlert && (
          <div className="mt-4 pt-4 border-t border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {stats.lockdownReadOnlyMode && (
                <Badge variant="danger" icon={<Lock className="w-3 h-3" />} isPill>
                  Salt-Okunur Kilit Modu Aktif
                </Badge>
              )}
              {!stats.registrationsEnabled && (
                <Badge variant="warning" isPill>
                  Yeni Üye Kayıtları Duraklatıldı
                </Badge>
              )}
              {stats.strictRateLimitMode && (
                <Badge variant="warning" isPill>
                  Sıkı Hız Sınırı (Anti-Spam) Aktif
                </Badge>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full self-start sm:self-auto"
              rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}
              onClick={() => onNavigateTab('security')}
            >
              Politikaları Yönet
            </Button>
          </div>
        )}
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} variant="default" padding="md" className="space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="w-10 h-10 rounded-xl" />
                  <Skeleton className="w-16 h-5 rounded-full" />
                </div>
                <SkeletonText lines={2} />
              </Card>
            ))
          : statCards.map((stat, i) => (
              <motion.div
                key={stat.title}
                variants={pageInVariants}
                initial="hidden"
                animate="visible"
                transition={{ delay: i * 0.03 }}
              >
                <Card
                  variant="interactive"
                  padding="md"
                  onClick={() => onNavigateTab(stat.tab)}
                  className="flex flex-col justify-between h-full group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className={`w-10 h-10 rounded-2xl ${stat.bg} ${stat.color} flex items-center justify-center shrink-0`}>
                        {stat.icon}
                      </div>
                      <Badge variant={stat.badgeVariant} size="sm" isPill>
                        {stat.badge}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                        {stat.title}
                      </p>
                      <p className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight mt-0.5">
                        {typeof stat.value === 'number' ? stat.value.toLocaleString('tr-TR') : stat.value}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3.5 pt-2.5 border-t border-[var(--lg-border)] flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-primary)]">
                    <span>Detaya Git</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Card>
              </motion.div>
            ))}
      </div>

      {/* Platform Ecosystem Summary Strip */}
      {!loading && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Toplam Gönderi', value: stats.totalPosts, icon: <FileText className="w-4 h-4 text-sky-500" /> },
            { label: 'Projeler', value: stats.totalProjects, icon: <FolderGit2 className="w-4 h-4 text-indigo-500" /> },
            { label: 'Aktif Topluluklar', value: stats.totalCommunities, icon: <Layers className="w-4 h-4 text-emerald-500" /> },
            { label: 'Resmi & Doğrulanmış', value: `${stats.officialAccounts} / ${stats.verifiedUsers}`, icon: <CheckCircle2 className="w-4 h-4 text-amber-500" /> },
          ].map((item) => (
            <Card key={item.label} variant="default" padding="sm" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-high)]/70 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] truncate">
                  {item.label}
                </div>
                <div className="text-base font-black text-[var(--md-sys-color-on-surface)]">
                  {typeof item.value === 'number' ? item.value.toLocaleString('tr-TR') : item.value}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Quick Actions & Recent Audit Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Quick Actions Card */}
        <Card variant="default" padding="lg" className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--lg-border)] pb-3">
            <div>
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Hızlı Yönetim Kısayolları
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Sık kullanılan yönetim ve güvenlik modüllerine doğrudan erişim
              </p>
            </div>
            <Activity className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                tab: 'support' as AdminTab,
                title: 'Destek Talepleri & Çözüm Merkezi',
                desc: `${stats?.openSupportTickets ?? 0} açık destek talebi ve tek tıkla yaş kısıtı kaldırma`,
                icon: <LifeBuoy className="w-4 h-4" />,
                iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
              },
              {
                tab: 'appeals' as AdminTab,
                title: 'Hesap & Yaş Kısıtlaması İtirazları',
                desc: `${stats?.pendingAppeals ?? 0} yaş ve hesap itirazını değerlendir`,
                icon: <Scale className="w-4 h-4" />,
                iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
              },
              {
                tab: 'users' as AdminTab,
                title: 'Kullanıcılar & Yaş Kısıtlaması Yetkisi',
                desc: `${stats?.minorUsersCount ?? 0} yaş kısıtlamalı hesabı yönet veya 18+ yap`,
                icon: <Users className="w-4 h-4" />,
                iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
              },
              {
                tab: 'security' as AdminTab,
                title: 'Güvenlik & Erişim Merkezi',
                desc: 'Kilit modu, IP güvenlik duvarı ve aktif oturum kontrolü',
                icon: <ShieldCheck className="w-4 h-4" />,
                iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
              },
              {
                tab: 'reports' as AdminTab,
                title: 'Şikayet & Moderasyon',
                desc: `${stats?.openReports ?? 0} açık şikayet, ${stats?.pendingModeration ?? 0} oto-mod kuyruğu`,
                icon: <AlertTriangle className="w-4 h-4" />,
                iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
              },
              {
                tab: 'verifications' as AdminTab,
                title: 'Mavi Tik Başvuruları',
                desc: `${stats?.pendingVerifications ?? 0} doğrulama talebini incele`,
                icon: <FileCheck2 className="w-4 h-4" />,
                iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
              },
              {
                tab: 'announcements' as AdminTab,
                title: 'Duyurular & Popup',
                desc: 'Platform geneli duyuru ve bilgilendirme yayınla',
                icon: <Megaphone className="w-4 h-4" />,
                iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
              },
              {
                tab: 'smtp' as AdminTab,
                title: 'SMTP & E-posta',
                desc: 'E-posta sunucusu, şablon önizleme ve test gönderimi',
                icon: <Mail className="w-4 h-4" />,
                iconBg: 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]',
              },
            ].map((action) => (
              <button
                key={action.tab}
                onClick={() => onNavigateTab(action.tab)}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 hover:bg-[var(--md-sys-color-surface-container-high)]/75 border border-[var(--lg-border)] text-left transition-all group"
              >
                <div className={`w-9 h-9 rounded-xl ${action.iconBg} flex items-center justify-center shrink-0`}>
                  {action.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-between gap-2">
                    <span className="truncate">{action.title}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--md-sys-color-primary)]" />
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 line-clamp-1">
                    {action.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* Recent Admin Audit Feed */}
        <Card variant="default" padding="lg" className="flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--lg-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Son Denetim Kayıtları
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  En son yönetici işlemleri
                </p>
              </div>
              <History className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            </div>

            {stats?.recentAuditLogs && stats.recentAuditLogs.length > 0 ? (
              <div className="space-y-2">
                {stats.recentAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)]/50 border border-[var(--lg-border)] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {log.action}
                      </span>
                      <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString('tr-TR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                      @{log.adminUsername || 'admin'} • {log.targetType} #{log.targetId}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] py-4 text-center">
                Henüz kayıtlı yönetici işlemi bulunmuyor.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-[var(--lg-border)]">
            <Button
              variant="outline"
              size="sm"
              fullWidth
              className="rounded-full"
              leftIcon={<History className="w-3.5 h-3.5" />}
              onClick={() => onNavigateTab('audit')}
            >
              Tüm Denetim Kayıtları & Dışa Aktar
            </Button>
          </div>
        </Card>
      </div>

      {/* Recent Pending Verifications Preview */}
      {recentVerifications.length > 0 && (
        <Card variant="default" padding="lg" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                İnceleme Bekleyen Mavi Tik Başvuruları
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Kullanıcılardan gelen son doğrulama talepleri
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              rightIcon={<ArrowUpRight className="w-4 h-4" />}
              onClick={() => onNavigateTab('verifications')}
            >
              Tümünü Gör ({stats?.pendingVerifications || recentVerifications.length})
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recentVerifications.map((v) => (
              <div
                key={v.id}
                className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)] space-y-2.5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm truncate">
                      @{v.username}
                    </span>
                    <Badge variant="warning" size="sm" isPill>Bekliyor</Badge>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-1.5 italic">
                    "{v.reason}"
                  </p>
                </div>
                <div className="pt-1 flex justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    className="rounded-full"
                    onClick={() => onNavigateTab('verifications')}
                  >
                    İncele
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </motion.div>
  );
}
