import { useSEO } from "../hooks/useSEO";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuthStore } from '../context/useAuth';
import { Link, Navigate } from 'react-router';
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
  SlidersHorizontal,
  ChevronRight,
  Scale,
  Trophy,
  Sparkles,
  Siren
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { AdminDashboard } from '../components/admin/AdminDashboard';
import { AdminUsers } from '../components/admin/AdminUsers';
import { AdminOfficialAccounts } from '../components/admin/AdminOfficialAccounts';
import { AdminAutoFollow } from '../components/admin/AdminAutoFollow';
import { AdminVerification } from '../components/admin/AdminVerification';
import { AdminReports } from '../components/admin/AdminReports';
import { AdminAppeals } from '../components/admin/AdminAppeals';
import { AdminModeration } from '../components/admin/AdminModeration';
import { AdminSmtp } from '../components/admin/AdminSmtp';
import { AdminAuditLogs } from '../components/admin/AdminAuditLogs';
import { AdminAnnouncements } from '../components/admin/AdminAnnouncements';
import { AdminEmergencyAlerts } from '../components/admin/AdminEmergencyAlerts';
import { AdminLeague } from '../components/admin/AdminLeague';
import { AdminTeknofest } from '../components/admin/AdminTeknofest';
import { fadeInVariants, pageInVariants } from '../lib/motion';

export type AdminTab = 
  | 'stats' 
  | 'emergency'
  | 'teknofest'
  | 'league'
  | 'users' 
  | 'announcements'
  | 'official' 
  | 'autofollow' 
  | 'verifications' 
  | 'reports'
  | 'appeals'
  | 'moderation' 
  | 'smtp' 
  | 'audit';

interface TabItem {
  id: AdminTab;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

export function Admin() {
  useSEO({ allowIndexing: false });
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<AdminTab>('stats');

  // RBAC Guard
  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center bg-[var(--md-sys-color-surface)]">
        <motion.div
          variants={fadeInVariants}
          initial="hidden"
          animate="visible"
          className="max-w-md w-full m3-card rounded-[28px] p-8 space-y-6"
        >
          <div className="w-16 h-16 rounded-[24px] bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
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

  const tabs: TabItem[] = [
    { id: 'stats', label: 'Genel Bakış', shortLabel: 'Özet', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'emergency', label: 'Acil Güvenlik Uyarısı', shortLabel: 'Acil Uyarı', icon: <Siren className="w-4 h-4 text-rose-500" /> },
    { id: 'teknofest', label: 'TEKNOFEST Köşesi', shortLabel: 'TEKNOFEST', icon: <Sparkles className="w-4 h-4 text-sky-500" /> },
    { id: 'league', label: 'Gençlik Ligi & Soru Bankası', shortLabel: 'Soru Bankası', icon: <Trophy className="w-4 h-4 text-amber-500" /> },
    { id: 'users', label: 'Kullanıcılar', shortLabel: 'Üyeler', icon: <Users className="w-4 h-4" /> },
    { id: 'announcements', label: 'Duyurular & Popup', shortLabel: 'Duyurular', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'verifications', label: 'Mavi Tik Başvuruları', shortLabel: 'Mavi Tik', icon: <FileCheck2 className="w-4 h-4" /> },
    { id: 'moderation', label: 'Otomatik Moderasyon', shortLabel: 'Mod', icon: <ShieldAlert className="w-4 h-4" /> },
    { id: 'reports', label: 'Kullanıcı Şikayetleri', shortLabel: 'Şikayet', icon: <AlertTriangle className="w-4 h-4" /> },
    { id: 'appeals', label: 'Hesap İtirazları', shortLabel: 'İtirazlar', icon: <Scale className="w-4 h-4" /> },
    { id: 'official', label: 'Resmi Hesaplar', shortLabel: 'Resmi', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'autofollow', label: 'Otomatik Takip', shortLabel: 'Oto-Takip', icon: <UserCheck className="w-4 h-4" /> },
    { id: 'smtp', label: 'SMTP Yapılandırması', shortLabel: 'SMTP', icon: <Mail className="w-4 h-4" /> },
    { id: 'audit', label: 'Denetim Kayıtları', shortLabel: 'Loglar', icon: <History className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] pb-16 transition-colors">
      {/* Top Header / Bar */}
      <div className="bg-[var(--md-sys-color-surface)]/92 backdrop-blur-md border-b border-[var(--md-sys-color-outline-variant)] sticky top-[60px] z-20 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="p-2 -ml-2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
                title="Ana Sayfaya Dön"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm sm:text-base tracking-tight">
                    Admin Yönetim Merkezi
                  </span>
                  <Badge variant="danger" size="sm">YÖNETİCİ</Badge>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link to="/">
                <Button variant="ghost" size="sm" className="rounded-full" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
                  Uygulamaya Dön
                </Button>
              </Link>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-[var(--md-sys-color-outline-variant)]/70 py-2.5 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]'
                  }`}
                >
                  <span className={isActive ? 'text-[var(--md-sys-color-on-secondary-container)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            variants={pageInVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            {activeTab === 'stats' && <AdminDashboard onNavigateTab={setActiveTab} />}
            {activeTab === 'emergency' && <AdminEmergencyAlerts onNavigateTab={setActiveTab} />}
            {activeTab === 'teknofest' && <AdminTeknofest />}
            {activeTab === 'league' && <AdminLeague />}
            {activeTab === 'users' && <AdminUsers />}
            {activeTab === 'announcements' && <AdminAnnouncements />}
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
