import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  History,
  ShieldCheck,
  RefreshCw,
  Code,
  Eye,
  FileCheck2,
  Users,
  AlertTriangle,
  Mail,
  Server,
  Download,
  FileJson,
  Lock,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { Skeleton, SkeletonCircle } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { toast } from '../ui/Toast';
import { fetchApi } from '../../lib/api';
import { fadeInVariants } from '../../lib/motion';

export function AdminAuditLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'csv' | 'json' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState('');
  const [selectedLogMetadata, setSelectedLogMetadata] = useState<any | null>(null);
  const [metadataModalOpen, setMetadataModalOpen] = useState(false);

  const loadLogs = async (filter: string = '') => {
    setLoading(true);
    setError(null);
    try {
      const url = filter
        ? `/admin/audit-logs?limit=50&action=${encodeURIComponent(filter)}`
        : '/admin/audit-logs?limit=50';
      const res = await fetchApi(url);
      const json = await res.json();
      if (json.success) {
        setLogs(json.data || []);
      } else {
        throw new Error(json.error?.message || 'Denetim kayıtları alınamadı.');
      }
    } catch (err: any) {
      console.error('Failed to load audit logs:', err);
      setError(err.message || 'Denetim kayıtları yüklenirken bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(actionFilter);
  }, [actionFilter]);

  const handleExport = async (format: 'csv' | 'json') => {
    setExporting(format);
    try {
      const params = new URLSearchParams({ format });
      if (actionFilter) params.set('action', actionFilter);
      const res = await fetchApi(`/admin/audit-logs/export?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Dışa aktarma başarısız oldu.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `denetim-kayitlari-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Denetim kayıtları ${format.toUpperCase()} olarak indirildi.`);
    } catch (err: any) {
      toast.error(err.message || 'Dışa aktarma sırasında hata oluştu.');
    } finally {
      setExporting(null);
    }
  };

  const getActionBadge = (action: string) => {
    const normalized = action.toLowerCase();
    if (normalized.includes('security_')) {
      return (
        <Badge variant="danger" size="sm" isPill icon={<Lock className="w-3 h-3" />}>
          {action}
        </Badge>
      );
    }
    if (normalized.includes('verification_approved')) {
      return (
        <Badge variant="success" size="sm" isPill icon={<FileCheck2 className="w-3 h-3" />}>
          Doğrulama Onaylandı
        </Badge>
      );
    }
    if (normalized.includes('verification_rejected')) {
      return (
        <Badge variant="danger" size="sm" isPill icon={<FileCheck2 className="w-3 h-3" />}>
          Doğrulama Reddedildi
        </Badge>
      );
    }
    if (normalized.includes('verification')) {
      return (
        <Badge variant="info" size="sm" isPill icon={<FileCheck2 className="w-3 h-3" />}>
          Doğrulama İşlemi
        </Badge>
      );
    }
    if (normalized.includes('user_verify')) {
      return (
        <Badge variant="primary" size="sm" isPill icon={<Users className="w-3 h-3" />}>
          Mavi Tik Değişimi
        </Badge>
      );
    }
    if (normalized.includes('report')) {
      return (
        <Badge variant="warning" size="sm" isPill icon={<AlertTriangle className="w-3 h-3" />}>
          Moderasyon İşlemi
        </Badge>
      );
    }
    if (normalized.includes('smtp')) {
      return (
        <Badge variant="default" size="sm" isPill icon={<Mail className="w-3 h-3" />}>
          SMTP Güncellemesi
        </Badge>
      );
    }
    if (normalized.includes('audit_logs_exported')) {
      return (
        <Badge variant="info" size="sm" isPill icon={<ShieldCheck className="w-3 h-3" />}>
          Log Dışa Aktarıldı
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" size="sm" isPill icon={<Server className="w-3 h-3" />}>
        {action}
      </Badge>
    );
  };

  const handleOpenMetadata = (log: any) => {
    setSelectedLogMetadata(log);
    setMetadataModalOpen(true);
  };

  return (
    <motion.div
      variants={fadeInVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2.5">
            <History className="w-6 h-6 text-[var(--md-sys-color-primary)]" />
            <span>Yönetici Denetim Kayıtları</span>
          </h2>
          <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm font-medium mt-0.5">
            Yöneticiler tarafından gerçekleştirilen tüm güvenlik, politika, doğrulama ve moderasyon eylemlerinin kalıcı geçmişi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            isLoading={exporting === 'csv'}
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() => handleExport('csv')}
          >
            CSV İndir
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            isLoading={exporting === 'json'}
            leftIcon={<FileJson className="w-3.5 h-3.5" />}
            onClick={() => handleExport('json')}
          >
            JSON İndir
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="rounded-full"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => loadLogs(actionFilter)}
          >
            Yenile
          </Button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-full liquid-glass overflow-x-auto no-scrollbar">
        {[
          { id: '', label: 'Tüm Eylemler' },
          { id: 'SECURITY_', label: 'Güvenlik & Politika' },
          { id: 'verification', label: 'Doğrulamalar' },
          { id: 'user_verify', label: 'Mavi Tik' },
          { id: 'report', label: 'Moderasyon' },
          { id: 'smtp', label: 'SMTP & Sistem' },
        ].map((tab) => {
          const isActive = actionFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActionFilter(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Error state */}
      {error && (
        <ErrorState
          title="Denetim Kayıtları Yüklenemedi"
          message={error}
          onRetry={() => loadLogs(actionFilter)}
        />
      )}

      {/* Loading Skeletons */}
      {loading && !error && (
        <Card variant="default" padding="none" className="divide-y divide-[var(--lg-border)]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <SkeletonCircle size="md" />
                <div className="space-y-1.5 w-48">
                  <Skeleton className="h-4 w-32 rounded-md" />
                  <Skeleton className="h-3 w-40 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-7 w-28 rounded-full" />
            </div>
          ))}
        </Card>
      )}

      {/* Logs Table / List */}
      {!loading && !error && (
        <>
          {logs.length === 0 ? (
            <EmptyState
              icon={<History className="w-7 h-7" />}
              title="Denetim Kaydı Yok"
              description="Seçilen eylem türüne ait kayıtlı bir yönetici işlemi bulunamadı."
            />
          ) : (
            <Card variant="default" padding="none" className="overflow-hidden">
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)]/70 border-b border-[var(--lg-border)] text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                      <th className="py-3.5 px-6">Yönetici</th>
                      <th className="py-3.5 px-4">Eylem Türü</th>
                      <th className="py-3.5 px-4">Hedef</th>
                      <th className="py-3.5 px-4">Tarih / Saat</th>
                      <th className="py-3.5 px-6 text-right">Detaylar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--lg-border)]">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-[var(--md-sys-color-surface-container)]/50 transition-colors">
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3">
                            <Avatar url={log.adminAvatarUrl} size="sm" />
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--md-sys-color-on-surface)] truncate text-sm">
                                {log.adminDisplayName || log.adminUsername || `Admin #${log.adminUserId}`}
                              </div>
                              <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
                                @{log.adminUsername || `user_${log.adminUserId}`}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {getActionBadge(log.action)}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                            <span className="uppercase text-[var(--md-sys-color-on-surface-variant)] font-bold mr-1.5">
                              {log.targetType}:
                            </span>
                            <span className="bg-[var(--md-sys-color-surface-container-high)] px-2 py-0.5 rounded-md font-mono text-[11px]">
                              {log.targetId || '-'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                          {log.createdAt
                            ? new Date(log.createdAt).toLocaleString('tr-TR', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '-'}
                        </td>

                        <td className="py-3.5 px-6 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-full"
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                            onClick={() => handleOpenMetadata(log)}
                          >
                            İncele
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Timeline View */}
              <div className="md:hidden divide-y divide-[var(--lg-border)]">
                {logs.map((log) => (
                  <div key={log.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar url={log.adminAvatarUrl} size="sm" />
                        <div>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)] text-sm">
                            {log.adminDisplayName || log.adminUsername || `Admin #${log.adminUserId}`}
                          </div>
                          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                            @{log.adminUsername}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                        {log.createdAt
                          ? new Date(log.createdAt).toLocaleTimeString('tr-TR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {getActionBadge(log.action)}
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono">
                        {log.targetType} #{log.targetId}
                      </span>
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="rounded-full"
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                        onClick={() => handleOpenMetadata(log)}
                      >
                        Metadata Gör
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {/* Metadata Viewer Modal */}
      <Modal
        isOpen={metadataModalOpen}
        onClose={() => setMetadataModalOpen(false)}
        title="Denetim Kaydı Detayları"
        description={`Eylem ID: #${selectedLogMetadata?.id} • Eylem: ${selectedLogMetadata?.action}`}
        footer={
          <Button
            variant="secondary"
            size="md"
            className="rounded-full"
            onClick={() => setMetadataModalOpen(false)}
          >
            Kapat
          </Button>
        }
      >
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)] space-y-0.5">
              <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">Yönetici</span>
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">
                @{selectedLogMetadata?.adminUsername} (ID: {selectedLogMetadata?.adminUserId})
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)] space-y-0.5">
              <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">Hedef Varlık</span>
              <p className="font-semibold text-[var(--md-sys-color-on-surface)] font-mono">
                {selectedLogMetadata?.targetType} #{selectedLogMetadata?.targetId}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
              <Code className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              <span>Ham Eylem Verisi (Metadata Payload)</span>
            </label>
            <pre className="p-4 rounded-2xl bg-slate-950 text-slate-200 font-mono text-xs overflow-x-auto max-h-60 leading-relaxed border border-white/10">
              {JSON.stringify(selectedLogMetadata?.metadata || {}, null, 2)}
            </pre>
          </div>
        </div>
      </Modal>
    </motion.div>
  );
}
