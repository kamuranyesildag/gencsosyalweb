import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  ShieldCheck,
  ShieldAlert,
  ShieldBan,
  Lock,
  Unlock,
  UserPlus,
  MailCheck,
  Gauge,
  Globe,
  Trash2,
  Plus,
  RefreshCw,
  Monitor,
  Smartphone,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  Server,
  Search,
  Clock,
  Cpu,
  Ban,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Skeleton, SkeletonText } from '../ui/Skeleton';
import { ErrorState } from '../ui/ErrorState';
import { EmptyState } from '../ui/EmptyState';
import { toast } from '../ui/Toast';
import { confirmDialog } from '../ui/ConfirmDialog';
import { fetchApi } from '../../lib/api';
import { fadeInVariants } from '../../lib/motion';

interface SecurityPolicy {
  registrationsEnabled: boolean;
  lockdownReadOnlyMode: boolean;
  requireEmailVerificationForPosting: boolean;
  strictRateLimitMode: boolean;
  maxActiveSessionsPerUser: number;
  maintenanceMessage: string;
}

interface IpBlockEntry {
  ip: string;
  reason: string;
  blockedBy: number;
  blockedByUsername?: string;
  createdAt: string;
  expiresAt: string | null;
}

interface SecurityTelemetryEvent {
  id: string;
  type: string;
  ip: string;
  path: string;
  method: string;
  detail: string;
  timestamp: string;
}

interface PostureCheck {
  id: string;
  title: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

interface SecurityOverview {
  securityScore: number;
  policy: SecurityPolicy;
  ipBlocklist: IpBlockEntry[];
  currentAdminIp: string;
  telemetry: {
    counters: Record<string, number>;
    totalBlockedEvents: number;
    recentEvents: SecurityTelemetryEvent[];
  };
  postureChecks: PostureCheck[];
  metrics: {
    totalUsers: number;
    twoFactorUsers: number;
    emailVerifiedUsers: number;
    adminsTotal: number;
    adminsWith2FA: number;
    activeSessionsCount: number;
  };
  serverHealth: {
    uptimeSeconds: number;
    memoryRssMb: number;
    heapUsedMb: number;
    nodeVersion: string;
    environment: string;
  };
  recentSecurityEvents: Array<{
    id: number;
    userId: number;
    username: string | null;
    action: string;
    ipAddress: string | null;
    createdAt: string;
  }>;
}

interface ActiveSession {
  id: number;
  userId: number;
  username: string;
  email: string;
  role: string;
  displayName: string | null;
  avatarUrl: string | null;
  ipAddress: string | null;
  browser: string | null;
  os: string | null;
  deviceInfo: string | null;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
}

interface AdminSecurityCenterProps {
  onPolicyChanged?: () => void;
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}g ${hours}s`;
  if (hours > 0) return `${hours}s ${mins}dk`;
  return `${mins}dk`;
}

function getTelemetryLabel(type: string): { label: string; variant: 'danger' | 'warning' | 'info' | 'secondary' } {
  switch (type) {
    case 'IP_BLOCKED':
      return { label: 'IP Engellendi', variant: 'danger' };
    case 'LOCKDOWN_BLOCKED':
      return { label: 'Kilit Modu Engeli', variant: 'warning' };
    case 'REGISTRATION_BLOCKED':
      return { label: 'Kayıt Engellendi', variant: 'warning' };
    case 'STRICT_RATE_LIMIT':
      return { label: 'Hız Sınırı', variant: 'danger' };
    case 'EMAIL_VERIFY_REQUIRED':
      return { label: 'E-posta Kapısı', variant: 'info' };
    case 'FAILED_LOGIN':
      return { label: 'Hatalı Giriş', variant: 'warning' };
    default:
      return { label: type, variant: 'secondary' };
  }
}

export function AdminSecurityCenter({ onPolicyChanged }: AdminSecurityCenterProps) {
  const [overview, setOverview] = useState<SecurityOverview | null>(null);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [savingPolicy, setSavingPolicy] = useState<string | null>(null);
  const [maintenanceDraft, setMaintenanceDraft] = useState('');

  // IP Ban form state
  const [ipInput, setIpInput] = useState('');
  const [ipReason, setIpReason] = useState('');
  const [ipDuration, setIpDuration] = useState<string>('24');
  const [ipSubmitting, setIpSubmitting] = useState(false);

  // Session search & actions
  const [sessionSearch, setSessionSearch] = useState('');
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [purgingAll, setPurgingAll] = useState(false);

  // Sub-section tab inside Security Center for uncluttered viewport
  const [activeSubTab, setActiveSubTab] = useState<'controls' | 'firewall' | 'sessions' | 'telemetry'>('controls');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi('/admin/security/overview');
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || 'Güvenlik merkezi verileri alınamadı.');
      }
      setOverview(json.data);
      setMaintenanceDraft(json.data.policy.maintenanceMessage || '');
    } catch (err: any) {
      setError(err.message || 'Güvenlik verileri yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSessions = useCallback(async (q: string = '') => {
    setSessionsLoading(true);
    try {
      const url = q.trim()
        ? `/admin/security/sessions?q=${encodeURIComponent(q.trim())}`
        : '/admin/security/sessions';
      const res = await fetchApi(url);
      const json = await res.json();
      if (json.success) {
        setSessions(json.data || []);
      }
    } catch {
      toast.error('Aktif oturumlar alınamadı.');
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeSubTab === 'sessions') {
      const timer = setTimeout(() => {
        loadSessions(sessionSearch);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [activeSubTab, sessionSearch, loadSessions]);

  const updatePolicyField = async (
    patch: Partial<SecurityPolicy>,
    keyName: string,
    requireConfirm?: { title: string; message: string; variant?: 'danger' | 'warning' | 'primary' }
  ) => {
    if (requireConfirm) {
      const ok = await confirmDialog({
        title: requireConfirm.title,
        message: requireConfirm.message,
        confirmLabel: 'Uygula',
        cancelLabel: 'Vazgeç',
        variant: requireConfirm.variant || 'warning',
      });
      if (!ok) return;
    }

    setSavingPolicy(keyName);
    try {
      const res = await fetchApi('/admin/security/policy', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || 'Politika güncellenemedi.');
        return;
      }
      setOverview((prev) => (prev ? { ...prev, policy: json.data } : prev));
      toast.success(json.message || 'Güvenlik politikası güncellendi.');
      onPolicyChanged?.();
      loadOverview();
    } catch {
      toast.error('Sunucu bağlantısında hata oluştu.');
    } finally {
      setSavingPolicy(null);
    }
  };

  const handleAddIpBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ipInput.trim() || !ipReason.trim()) {
      toast.error('IP adresi ve engelleme sebebi zorunludur.');
      return;
    }

    setIpSubmitting(true);
    try {
      const durationHours = ipDuration === 'permanent' ? null : Number(ipDuration);
      const res = await fetchApi('/admin/security/ip-ban', {
        method: 'POST',
        body: JSON.stringify({
          ip: ipInput.trim(),
          reason: ipReason.trim(),
          durationHours,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || 'IP engellenemedi.');
        return;
      }
      setOverview((prev) => (prev ? { ...prev, ipBlocklist: json.data } : prev));
      setIpInput('');
      setIpReason('');
      toast.success(json.message || 'IP adresi engellendi.');
      onPolicyChanged?.();
    } catch {
      toast.error('IP engellenirken bağlantı hatası oluştu.');
    } finally {
      setIpSubmitting(false);
    }
  };

  const handleRemoveIpBan = async (ip: string) => {
    const ok = await confirmDialog({
      title: 'IP Engelini Kaldır',
      message: `${ip} adresinin güvenlik duvarı engelini kaldırmak istediğinize emin misiniz?`,
      confirmLabel: 'Engeli Kaldır',
      cancelLabel: 'İptal',
      variant: 'primary',
    });
    if (!ok) return;

    try {
      const res = await fetchApi(`/admin/security/ip-ban?ip=${encodeURIComponent(ip)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || 'IP engeli kaldırılamadı.');
        return;
      }
      setOverview((prev) => (prev ? { ...prev, ipBlocklist: json.data } : prev));
      toast.success(json.message || 'IP engeli kaldırıldı.');
      onPolicyChanged?.();
    } catch {
      toast.error('İşlem sırasında hata oluştu.');
    }
  };

  const handleQuickBanIp = (ip: string, defaultReason: string) => {
    setIpInput(ip);
    setIpReason(defaultReason);
    setActiveSubTab('firewall');
    toast.info(`${ip} adresi engelleme formuna aktarıldı.`);
  };

  const handleRevokeSession = async (session: ActiveSession) => {
    const ok = await confirmDialog({
      title: 'Oturumu Sonlandır',
      message: `@${session.username} kullanıcısının ${session.browser || 'bilinmeyen tarayıcı'} (${session.ipAddress || 'IP yok'}) oturumunu zorla kapatmak istiyor musunuz?`,
      confirmLabel: 'Sonlandır',
      cancelLabel: 'İptal',
      variant: 'danger',
    });
    if (!ok) return;

    setRevokingId(session.id);
    try {
      const res = await fetchApi(`/admin/security/sessions/${session.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || 'Oturum sonlandırılamadı.');
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      toast.success('Oturum başarıyla sonlandırıldı.');
      loadOverview();
    } catch {
      toast.error('Oturum sonlandırılırken hata oluştu.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeUserSessions = async (userId: number, username: string) => {
    const ok = await confirmDialog({
      title: 'Tüm Kullanıcı Oturumlarını Kapat',
      message: `@${username} kullanıcısının tüm cihazlardaki aktif oturumları anında kapatılacak. Devam edilsin mi?`,
      confirmLabel: 'Tümünü Kapat',
      cancelLabel: 'İptal',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetchApi(`/admin/security/sessions/revoke-user/${userId}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || 'Oturumlar kapatılamadı.');
        return;
      }
      setSessions((prev) => prev.filter((s) => s.userId !== userId));
      toast.success(json.message || 'Kullanıcı oturumları sonlandırıldı.');
      loadOverview();
    } catch {
      toast.error('İşlem sırasında hata oluştu.');
    }
  };

  const handleEmergencyPurgeSessions = async () => {
    const ok = await confirmDialog({
      title: 'Acil Durum: Tüm Üye Oturumlarını Sonlandır',
      message:
        'Yönetici (ADMIN) hesapları HARİÇ tüm üyelerin aktif yenileme oturumları iptal edilecek ve yeniden giriş yapmaları istenecektir. Bu işlem denetim kaydına yazılır. Onaylıyor musunuz?',
      confirmLabel: 'Acil Oturum Temizliği Yap',
      cancelLabel: 'Vazgeç',
      variant: 'danger',
    });
    if (!ok) return;

    setPurgingAll(true);
    try {
      const res = await fetchApi('/admin/security/sessions/revoke-all-non-admin', {
        method: 'POST',
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error?.message || 'Toplu oturum temizliği başarısız oldu.');
        return;
      }
      toast.success(json.message || 'Yönetici dışı tüm oturumlar sonlandırıldı.');
      loadSessions(sessionSearch);
      loadOverview();
    } catch {
      toast.error('Bağlantı hatası oluştu.');
    } finally {
      setPurgingAll(false);
    }
  };

  if (error) {
    return (
      <ErrorState
        title="Güvenlik Merkezi Yüklenemedi"
        message={error}
        onRetry={loadOverview}
      />
    );
  }

  if (loading && !overview) {
    return (
      <div className="space-y-5">
        <Card variant="elevated" padding="lg" className="space-y-4">
          <Skeleton className="h-8 w-56 rounded-xl" />
          <SkeletonText lines={3} />
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card variant="default" padding="md"><SkeletonText lines={4} /></Card>
          <Card variant="default" padding="md"><SkeletonText lines={4} /></Card>
        </div>
      </div>
    );
  }

  if (!overview) return null;

  const score = overview.securityScore;
  const scoreColor =
    score >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : score >= 60
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';
  const scoreStroke =
    score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#f43f5e';
  const circumference = 2 * Math.PI * 38;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const policy = overview.policy;

  return (
    <motion.div
      variants={fadeInVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Hero Security Posture Overview */}
      <Card variant="elevated" padding="lg" className="relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* Circular SVG Security Posture Gauge */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 92 92">
                <circle
                  cx="46"
                  cy="46"
                  r="38"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-[var(--md-sys-color-outline-variant)]/40"
                />
                <circle
                  cx="46"
                  cy="46"
                  r="38"
                  fill="none"
                  stroke={scoreStroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-2xl font-black tracking-tight ${scoreColor}`}>
                  {score}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                  Skor
                </span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Güvenlik ve Erişim Merkezi
                </h2>
                {policy.lockdownReadOnlyMode ? (
                  <Badge variant="danger" dot isPill>
                    Kilit Modu Aktif
                  </Badge>
                ) : (
                  <Badge variant="success" dot isPill>
                    Koruma Aktif
                  </Badge>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-2xl leading-relaxed">
                Sunucu düzeyinde anlık politika denetimi, IP güvenlik duvarı, aktif oturum kontrolü ve canlı tehdit akışı.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                <span className="liquid-glass-pill px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  IP Adresiniz: <strong className="font-mono text-[var(--md-sys-color-on-surface)]">{overview.currentAdminIp}</strong>
                </span>
                <span className="liquid-glass-pill px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  Çalışma Süresi: {formatUptime(overview.serverHealth.uptimeSeconds)}
                </span>
                <span className="liquid-glass-pill px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-sky-500" />
                  Bellek: {overview.serverHealth.memoryRssMb} MB
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={() => {
                loadOverview();
                if (activeSubTab === 'sessions') loadSessions(sessionSearch);
              }}
            >
              Yenile
            </Button>
            <Button
              variant={policy.lockdownReadOnlyMode ? 'secondary' : 'danger'}
              size="sm"
              className="rounded-full"
              isLoading={savingPolicy === 'lockdownReadOnlyMode'}
              leftIcon={policy.lockdownReadOnlyMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              onClick={() =>
                updatePolicyField(
                  { lockdownReadOnlyMode: !policy.lockdownReadOnlyMode },
                  'lockdownReadOnlyMode',
                  {
                    title: policy.lockdownReadOnlyMode
                      ? 'Salt-Okunur Kilit Modunu Kapat'
                      : 'Acil Salt-Okunur Kilit Modunu Aç',
                    message: policy.lockdownReadOnlyMode
                      ? 'Platform normal yazma ve etkileşim moduna geri dönecektir.'
                      : 'Yöneticiler hariç tüm kullanıcıların gönderi, yorum, mesaj ve profil düzenleme işlemleri geçici olarak durdurulacaktır. Okuma ve yönetici erişimi devam eder.',
                    variant: policy.lockdownReadOnlyMode ? 'primary' : 'danger',
                  }
                )
              }
            >
              {policy.lockdownReadOnlyMode ? 'Kilit Modunu Kapat' : 'Acil Kilit Modu'}
            </Button>
          </div>
        </div>

        {/* Compact Security KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-[var(--lg-border)]">
          <div className="rounded-2xl p-3 bg-[var(--md-sys-color-surface-container)]/60 border border-[var(--lg-border)]">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Aktif Oturumlar</div>
            <div className="text-xl font-black text-[var(--md-sys-color-on-surface)] mt-0.5">
              {overview.metrics.activeSessionsCount}
            </div>
          </div>
          <div className="rounded-2xl p-3 bg-[var(--md-sys-color-surface-container)]/60 border border-[var(--lg-border)]">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Engelli IP</div>
            <div className="text-xl font-black text-rose-600 dark:text-rose-400 mt-0.5">
              {overview.ipBlocklist.length}
            </div>
          </div>
          <div className="rounded-2xl p-3 bg-[var(--md-sys-color-surface-container)]/60 border border-[var(--lg-border)]">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">2FA Etkin Üye</div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
              {overview.metrics.twoFactorUsers}
              <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] ml-1">
                / {overview.metrics.totalUsers}
              </span>
            </div>
          </div>
          <div className="rounded-2xl p-3 bg-[var(--md-sys-color-surface-container)]/60 border border-[var(--lg-border)]">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Engellenen İstek</div>
            <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5">
              {overview.telemetry.totalBlockedEvents}
            </div>
          </div>
        </div>
      </Card>

      {/* Sub-navigation Pill Strip */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-full liquid-glass overflow-x-auto no-scrollbar">
        {[
          { id: 'controls' as const, label: 'Güvenlik Politikaları', icon: <ShieldCheck className="w-4 h-4" /> },
          {
            id: 'firewall' as const,
            label: `IP Güvenlik Duvarı (${overview.ipBlocklist.length})`,
            icon: <ShieldBan className="w-4 h-4" />,
          },
          {
            id: 'sessions' as const,
            label: `Aktif Oturumlar (${overview.metrics.activeSessionsCount})`,
            icon: <Monitor className="w-4 h-4" />,
          },
          {
            id: 'telemetry' as const,
            label: `Tehdit Akışı (${overview.telemetry.recentEvents.length})`,
            icon: <Activity className="w-4 h-4" />,
          },
        ].map((item) => {
          const active = activeSubTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveSubTab(item.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]/60'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SECURITY POLICIES & POSTURE CHECKLIST */}
      {activeSubTab === 'controls' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Policy Switches */}
          <Card variant="default" padding="lg" className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--lg-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Canlı Platform Koruma Kalkanları
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  Tüm değişiklikler veritabanına kaydedilir, denetim loguna işlenir ve sunucu katmanında anında uygulanır.
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0" />
            </div>

            <div className="space-y-3">
              {/* Policy 1: Registrations */}
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)]">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                        Yeni Üye Kayıtları
                      </span>
                      <Badge variant={policy.registrationsEnabled ? 'success' : 'danger'} size="sm" isPill>
                        {policy.registrationsEnabled ? 'Açık' : 'Duraklatıldı'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      Bot saldırısı veya bakım sırasında yeni hesap oluşturmayı ve kayıt OTP gönderimini anında durdurun.
                    </p>
                  </div>
                </div>
                <Button
                  variant={policy.registrationsEnabled ? 'outline' : 'primary'}
                  size="sm"
                  className="rounded-full shrink-0"
                  isLoading={savingPolicy === 'registrationsEnabled'}
                  onClick={() =>
                    updatePolicyField(
                      { registrationsEnabled: !policy.registrationsEnabled },
                      'registrationsEnabled',
                      {
                        title: policy.registrationsEnabled ? 'Yeni Kayıtları Duraklat' : 'Yeni Kayıtları Aç',
                        message: policy.registrationsEnabled
                          ? 'Yeni kullanıcı kayıt istekleri sunucu tarafından 403 ile reddedilecektir.'
                          : 'Yeni kullanıcılar tekrar platforma kayıt olabilecektir.',
                        variant: policy.registrationsEnabled ? 'warning' : 'primary',
                      }
                    )
                  }
                >
                  {policy.registrationsEnabled ? 'Duraklat' : 'Yeniden Aç'}
                </Button>
              </div>

              {/* Policy 2: Email Verification Gate */}
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)]">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <MailCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                        Paylaşım İçin E-posta Doğrulama Kapısı
                      </span>
                      <Badge variant={policy.requireEmailVerificationForPosting ? 'success' : 'secondary'} size="sm" isPill>
                        {policy.requireEmailVerificationForPosting ? 'Zorunlu' : 'Opsiyonel'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      Etkinleştirildiğinde e-posta adresi doğrulanmamış hesaplar yeni gönderi ve yorum paylaşamaz.
                    </p>
                  </div>
                </div>
                <Button
                  variant={policy.requireEmailVerificationForPosting ? 'secondary' : 'primary'}
                  size="sm"
                  className="rounded-full shrink-0"
                  isLoading={savingPolicy === 'requireEmailVerificationForPosting'}
                  onClick={() =>
                    updatePolicyField(
                      { requireEmailVerificationForPosting: !policy.requireEmailVerificationForPosting },
                      'requireEmailVerificationForPosting'
                    )
                  }
                >
                  {policy.requireEmailVerificationForPosting ? 'Kapat' : 'Etkinleştir'}
                </Button>
              </div>

              {/* Policy 3: Strict Rate Limit */}
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)]">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Gauge className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                        Sıkı Hız Sınırı (Anti-Spam / Flood)
                      </span>
                      <Badge variant={policy.strictRateLimitMode ? 'warning' : 'secondary'} size="sm" isPill>
                        {policy.strictRateLimitMode ? 'Sıkı Mod (35/dk)' : 'Standart'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      Yoğun trafik veya spam saldırısı anında yönetici olmayan tüm IP'leri dakikada 35 API isteğiyle sınırlar.
                    </p>
                  </div>
                </div>
                <Button
                  variant={policy.strictRateLimitMode ? 'secondary' : 'outline'}
                  size="sm"
                  className="rounded-full shrink-0"
                  isLoading={savingPolicy === 'strictRateLimitMode'}
                  onClick={() =>
                    updatePolicyField(
                      { strictRateLimitMode: !policy.strictRateLimitMode },
                      'strictRateLimitMode'
                    )
                  }
                >
                  {policy.strictRateLimitMode ? 'Standarta Dön' : 'Sıkılaştır'}
                </Button>
              </div>

              {/* Maintenance Message Editor */}
              <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)] space-y-2.5">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-500" />
                  Kilit Modu Bilgilendirme Mesajı
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={maintenanceDraft}
                    onChange={(e) => setMaintenanceDraft(e.target.value)}
                    maxLength={300}
                    placeholder="Kilit modu aktifken kullanıcılara gösterilecek mesaj..."
                    className="flex-1 px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    className="rounded-xl shrink-0"
                    isLoading={savingPolicy === 'maintenanceMessage'}
                    disabled={
                      maintenanceDraft.trim().length < 5 ||
                      maintenanceDraft.trim() === policy.maintenanceMessage
                    }
                    onClick={() =>
                      updatePolicyField(
                        { maintenanceMessage: maintenanceDraft.trim() },
                        'maintenanceMessage'
                      )
                    }
                  >
                    Mesajı Kaydet
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Security Posture Checklist */}
          <Card variant="default" padding="lg" className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--lg-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Güvenlik Durum Denetimi
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Canlı yapılandırma kontrolleri
                </p>
              </div>
              <Server className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            </div>

            <div className="space-y-2.5">
              {overview.postureChecks.map((check) => (
                <div
                  key={check.id}
                  className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]/50 border border-[var(--lg-border)] flex items-start gap-2.5"
                >
                  {check.status === 'pass' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : check.status === 'warn' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      {check.title}
                    </div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                      {check.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: IP FIREWALL / BLOCKLIST */}
      {activeSubTab === 'firewall' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Add IP Form */}
          <Card variant="default" padding="lg" className="space-y-4">
            <div className="border-b border-[var(--lg-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                <ShieldBan className="w-4 h-4 text-rose-500" />
                Yeni IP Engeli Ekle
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Engellenen IP adresleri tüm API uç noktalarından anında 403 ile reddedilir.
              </p>
            </div>

            <form onSubmit={handleAddIpBan} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  IP Adresi (IPv4 veya IPv6)
                </label>
                <input
                  type="text"
                  value={ipInput}
                  onChange={(e) => setIpInput(e.target.value)}
                  placeholder="ör. 203.0.113.42"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Engelleme Sebebi
                </label>
                <input
                  type="text"
                  value={ipReason}
                  onChange={(e) => setIpReason(e.target.value)}
                  maxLength={200}
                  placeholder="ör. Tekrarlayan kaba kuvvet / spam denemesi"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Engel Süresi
                </label>
                <select
                  value={ipDuration}
                  onChange={(e) => setIpDuration(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                >
                  <option value="1">1 Saat</option>
                  <option value="24">24 Saat</option>
                  <option value="168">7 Gün</option>
                  <option value="720">30 Gün</option>
                  <option value="permanent">Kalıcı (Süresiz)</option>
                </select>
              </div>

              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                Kendi IP adresiniz (<span className="font-mono font-bold">{overview.currentAdminIp}</span>) ve yerel adresler yanlışlıkla kilitlenmeye karşı korunmaktadır.
              </div>

              <Button
                type="submit"
                variant="danger"
                size="md"
                fullWidth
                className="rounded-full"
                isLoading={ipSubmitting}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Güvenlik Duvarına Ekle
              </Button>
            </form>
          </Card>

          {/* Active Blocklist */}
          <Card variant="default" padding="lg" className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--lg-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Engelli IP Listesi ({overview.ipBlocklist.length})
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Süresi dolan IP engelleri otomatik olarak devre dışı kalır.
                </p>
              </div>
              <Badge variant={overview.ipBlocklist.length > 0 ? 'danger' : 'success'} isPill>
                {overview.ipBlocklist.length > 0 ? 'Aktif Kurallar' : 'Liste Temiz'}
              </Badge>
            </div>

            {overview.ipBlocklist.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="w-7 h-7" />}
                title="Engellenmiş IP Adresi Yok"
                description="Şu anda güvenlik duvarı engelleme listesinde aktif bir IP adresi bulunmuyor."
              />
            ) : (
              <div className="space-y-2.5">
                {overview.ipBlocklist.map((entry) => (
                  <div
                    key={entry.ip}
                    className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                          {entry.ip}
                        </span>
                        <Badge variant={entry.expiresAt ? 'warning' : 'danger'} size="sm" isPill>
                          {entry.expiresAt
                            ? `Bitiş: ${new Date(entry.expiresAt).toLocaleString('tr-TR', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : 'Kalıcı'}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        {entry.reason}
                      </p>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]/80">
                        Ekleyen: @{entry.blockedByUsername || `admin_${entry.blockedBy}`} •{' '}
                        {new Date(entry.createdAt).toLocaleString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full shrink-0"
                      leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                      onClick={() => handleRemoveIpBan(entry.ip)}
                    >
                      Engeli Kaldır
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: ACTIVE SESSIONS MANAGEMENT */}
      {activeSubTab === 'sessions' && (
        <Card variant="default" padding="lg" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--lg-border)] pb-4">
            <div>
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Aktif Kullanıcı Oturumları
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Şüpheli cihaz veya hesap ele geçirme durumunda oturumları tek tıkla iptal edin.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  placeholder="Kullanıcı adı, e-posta veya IP..."
                  className="pl-8 pr-3 py-2 rounded-full text-xs bg-[var(--md-sys-color-surface)]/80 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] w-56 focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40"
                />
              </div>
              <Button
                variant="danger"
                size="sm"
                className="rounded-full"
                isLoading={purgingAll}
                leftIcon={<LogOut className="w-3.5 h-3.5" />}
                onClick={handleEmergencyPurgeSessions}
              >
                Tüm Üye Oturumlarını Sonlandır
              </Button>
            </div>
          </div>

          {sessionsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-2xl" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <EmptyState
              icon={<Monitor className="w-7 h-7" />}
              title="Aktif Oturum Bulunamadı"
              description="Arama kriterlerinize uyan aktif bir oturum kaydı yok."
            />
          ) : (
            <div className="space-y-2.5">
              {sessions.map((s) => {
                const isMobile = /android|iphone|ipad|mobile/i.test(`${s.os || ''} ${s.deviceInfo || ''}`);
                return (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar url={s.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[var(--md-sys-color-on-surface)] truncate">
                            {s.displayName || `@${s.username}`}
                          </span>
                          <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                            @{s.username}
                          </span>
                          {s.role?.toUpperCase() === 'ADMIN' && (
                            <Badge variant="danger" size="sm" isPill>ADMIN</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            {isMobile ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                            {s.browser || 'Tarayıcı'} • {s.os || 'Cihaz'}
                          </span>
                          {s.ipAddress && (
                            <span className="font-mono px-1.5 py-0.5 rounded bg-[var(--md-sys-color-surface)]/70">
                              {s.ipAddress}
                            </span>
                          )}
                          <span>
                            Son aktivite:{' '}
                            {new Date(s.lastActiveAt).toLocaleString('tr-TR', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-full text-xs"
                        onClick={() => handleRevokeUserSessions(s.userId, s.username)}
                      >
                        Tüm Cihazları
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full text-xs text-rose-600 dark:text-rose-400"
                        isLoading={revokingId === s.id}
                        leftIcon={<LogOut className="w-3.5 h-3.5" />}
                        onClick={() => handleRevokeSession(s)}
                      >
                        Kapat
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: LIVE TELEMETRY & THREAT STREAM */}
      {activeSubTab === 'telemetry' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'IP Engeli', value: overview.telemetry.counters.IP_BLOCKED || 0, tone: 'text-rose-600 dark:text-rose-400' },
              { label: 'Hatalı Giriş', value: overview.telemetry.counters.FAILED_LOGIN || 0, tone: 'text-amber-600 dark:text-amber-400' },
              { label: 'Sıkı Hız Sınırı', value: overview.telemetry.counters.STRICT_RATE_LIMIT || 0, tone: 'text-rose-600 dark:text-rose-400' },
              { label: 'Kilit Engeli', value: overview.telemetry.counters.LOCKDOWN_BLOCKED || 0, tone: 'text-amber-600 dark:text-amber-400' },
              { label: 'Kayıt Engeli', value: overview.telemetry.counters.REGISTRATION_BLOCKED || 0, tone: 'text-sky-600 dark:text-sky-400' },
              { label: 'E-posta Kapısı', value: overview.telemetry.counters.EMAIL_VERIFY_REQUIRED || 0, tone: 'text-indigo-600 dark:text-indigo-400' },
            ].map((item) => (
              <Card key={item.label} variant="default" padding="sm" className="text-center">
                <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  {item.label}
                </div>
                <div className={`text-2xl font-black mt-1 ${item.tone}`}>
                  {item.value}
                </div>
              </Card>
            ))}
          </div>

          <Card variant="default" padding="lg" className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--lg-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Canlı Güvenlik Olay Akışı
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Sunucu başlatıldığından bu yana tespit edilen engellenmiş istekler ve başarısız giriş denemeleri.
                </p>
              </div>
              <Button variant="ghost" size="sm" className="rounded-full" leftIcon={<RefreshCw className="w-3.5 h-3.5" />} onClick={loadOverview}>
                Güncelle
              </Button>
            </div>

            {overview.telemetry.recentEvents.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="w-7 h-7" />}
                title="Şüpheli Olay Kaydı Yok"
                description="Şu ana kadar engellenen şüpheli bir istek veya kaba kuvvet denemesi kaydedilmedi."
              />
            ) : (
              <div className="space-y-2">
                {overview.telemetry.recentEvents.map((ev) => {
                  const meta = getTelemetryLabel(ev.type);
                  const canBan =
                    ev.ip &&
                    ev.ip !== 'unknown' &&
                    ev.ip !== '127.0.0.1' &&
                    ev.ip !== '::1' &&
                    ev.ip !== overview.currentAdminIp;
                  return (
                    <div
                      key={ev.id}
                      className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]/50 border border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant={meta.variant} size="sm" isPill>
                            {meta.label}
                          </Badge>
                          <span className="font-mono text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                            {ev.ip}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {ev.method} {ev.path}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          {ev.detail}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {new Date(ev.timestamp).toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                        {canBan && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-full text-xs text-rose-600 dark:text-rose-400"
                            leftIcon={<Ban className="w-3 h-3" />}
                            onClick={() => handleQuickBanIp(ev.ip, ev.detail)}
                          >
                            Engelle
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}
    </motion.div>
  );
}
