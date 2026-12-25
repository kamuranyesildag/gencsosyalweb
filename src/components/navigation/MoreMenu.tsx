import { VerifiedBadge } from "../VerifiedBadge";
import React, { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import {
  Mail,
  Bookmark,
  Users,
  Settings,
  User,
  LogOut,
  ShieldAlert,
  Rocket,
  X,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { motion, AnimatePresence } from 'motion/react';
import { backdropVariants, sheetVariants } from '../../lib/motion';

export function MoreMenu({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleLogout = () => {
    logout();
    onClose();
    navigate('/login');
  };

  interface NavItem {
    name: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    isAdmin?: boolean;
  }

  const navItems: NavItem[] = [
    { name: 'Profilim', path: `/profile/${user?.username}`, icon: User },
    { name: 'Mesajlar', path: '/messages', icon: Mail },
    { name: 'Projeler', path: '/projects', icon: Rocket },
    { name: 'Topluluklar', path: '/communities', icon: Users },
    { name: 'Kaydedilenler', path: '/bookmarks', icon: Bookmark },
    { name: 'Ayarlar', path: '/settings', icon: Settings },
  ];

  if (user?.role === 'ADMIN' || user?.role === 'SUPERADMIN') {
    navItems.push({ name: 'Admin Paneli', path: '/admin', icon: ShieldAlert, isAdmin: true });
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex flex-col justify-end">
          <motion.div
            variants={backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-black/50 dark:bg-black/72 backdrop-blur-[4px]"
          />

          <motion.div
            variants={sheetVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-labelledby="more-sheet-title"
            className="relative z-10 w-full max-w-lg mx-auto liquid-glass-strong will-change-transform rounded-t-[28px] pb-[env(safe-area-inset-bottom,20px)] overflow-hidden max-h-[88vh] flex flex-col"
          >
            {/* Handle bar */}
            <div className="w-11 h-1.5 bg-[var(--md-sys-color-on-surface-variant)]/30 rounded-full mx-auto my-3 shrink-0" />

            <div className="px-5 sm:px-6 pb-6 pt-1">
              {/* User Header */}
              <div className="flex items-center gap-3.5 mb-5 p-3.5 rounded-[20px] bg-[var(--md-sys-color-surface-container-lowest)]/80 border border-[var(--lg-border)]">
                <Avatar
                  url={user?.avatarUrl}
                  name={user?.displayName || user?.username}
                  size="md"
                  status="online"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3
                      id="more-sheet-title"
                      className="text-[15px] font-bold text-[var(--md-sys-color-on-surface)] truncate"
                    >
                      {user?.displayName || user?.username}
                    </h3>
                    {user?.isVerified && (
                      <VerifiedBadge iconClassName="w-4 h-4 text-[var(--md-sys-color-primary)]" withModal={false} />
                    )}
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate font-medium">
                    @{user?.username}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Kapat"
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Modern Navigation Tile Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mb-5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex flex-col items-center gap-2 p-3 rounded-[20px] border transition-all active:scale-95 group select-none ${
                          isActive
                            ? 'bg-[var(--lg-pill-active-bg)] border-[var(--lg-pill-active-border)] text-[var(--md-sys-color-primary)] font-semibold'
                            : item.isAdmin
                            ? 'bg-amber-500/10 border-amber-500/25 text-amber-500 hover:bg-amber-500/15'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)]/80 border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <div
                            className={`w-11 h-11 rounded-[14px] flex items-center justify-center transition-transform group-hover:scale-105 ${
                              isActive
                                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                : item.isAdmin
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                            }`}
                          >
                            <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.85]'}`} />
                          </div>
                          <span className="text-[11.5px] font-semibold text-center truncate max-w-full leading-tight">
                            {item.name}
                          </span>
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>

              {/* Logout Button */}
              <div className="border-t border-[var(--lg-border)] pt-3.5">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-2.5 w-full py-3 px-4 rounded-2xl text-[var(--md-sys-color-on-error-container)] font-semibold bg-[var(--md-sys-color-error-container)] hover:opacity-90 active:scale-[0.985] transition-all cursor-pointer min-h-[44px]"
                >
                  <LogOut className="w-4.5 h-4.5 stroke-[2]" />
                  <span className="text-sm">Hesaptan Çıkış Yap</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
