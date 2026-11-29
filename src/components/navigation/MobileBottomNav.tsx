import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useUnreadStore } from '../../context/useUnreadStore';
import { Home, Compass, Plus, Bell, User } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { triggerHaptic } from '../../utils/haptics';
import { cn } from '../../lib/utils';

export function MobileBottomNav() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { unreadNotifications, fetchUnread } = useUnreadStore();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      fetchUnread();
    }
  }, [isAuthenticated, fetchUnread]);

  // Hide on active chat room to give full keyboard space
  if (/^\/messages\/\d+/.test(location.pathname)) {
    return null;
  }

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/' || location.pathname === '/home' || location.pathname === '/feed';
    }
    return location.pathname.startsWith(path);
  };

  const handleNavClick = (path: string, requiresAuth?: boolean, e?: React.MouseEvent) => {
    triggerHaptic('selection');
    if (requiresAuth && !isAuthenticated) {
      e?.preventDefault();
      openModal();
      return;
    }
    if (isActive(path)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const homeActive = isActive('/');
  const exploreActive = isActive('/explore');
  const createActive = isActive('/create');
  const notifActive = isActive('/notifications');
  const profilePath = user ? `/profile/${user.username}` : '/login';
  const profileActive = user ? isActive(`/profile/${user.username}`) : false;

  return (
    <nav
      aria-label="Mobil Alt Gezinme Çubuğu"
      className="md:hidden fixed bottom-[calc(12px+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 pointer-events-none select-none"
    >
      <div className="pointer-events-auto max-w-[420px] mx-auto w-full rounded-full liquid-glass-dock p-1.5">
        <div className="grid grid-cols-5 items-center h-[58px]">
          {/* 1. Akış */}
          <Link
            to="/"
            onClick={(e) => handleNavClick('/', false, e)}
            aria-label="Ana Sayfa"
            aria-current={homeActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 h-full rounded-full group active:scale-95 transition-transform"
          >
            {homeActive && (
              <motion.span
                layoutId="liquid-bottom-nav-lens"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0.5 rounded-full liquid-glass-pill -z-10"
              />
            )}
            <Home
              className={cn(
                'w-[21px] h-[21px] transition-colors duration-200',
                homeActive
                  ? 'text-[var(--md-sys-color-primary)] stroke-[2.3]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]'
              )}
            />
            <span
              className={cn(
                'text-[10px] leading-none tracking-tight transition-colors',
                homeActive
                  ? 'font-bold text-[var(--md-sys-color-primary)]'
                  : 'font-medium text-[var(--md-sys-color-on-surface-variant)]'
              )}
            >
              Akış
            </span>
          </Link>

          {/* 2. Keşfet */}
          <Link
            to="/explore"
            onClick={(e) => handleNavClick('/explore', false, e)}
            aria-label="Keşfet"
            aria-current={exploreActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 h-full rounded-full group active:scale-95 transition-transform"
          >
            {exploreActive && (
              <motion.span
                layoutId="liquid-bottom-nav-lens"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0.5 rounded-full liquid-glass-pill -z-10"
              />
            )}
            <Compass
              className={cn(
                'w-[21px] h-[21px] transition-colors duration-200',
                exploreActive
                  ? 'text-[var(--md-sys-color-primary)] stroke-[2.3]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]'
              )}
            />
            <span
              className={cn(
                'text-[10px] leading-none tracking-tight transition-colors',
                exploreActive
                  ? 'font-bold text-[var(--md-sys-color-primary)]'
                  : 'font-medium text-[var(--md-sys-color-on-surface-variant)]'
              )}
            >
              Keşfet
            </span>
          </Link>

          {/* 3. Oluştur (Circular Liquid Glass Orb) */}
          <button
            type="button"
            onClick={(e) => {
              triggerHaptic('medium');
              if (!isAuthenticated) {
                e.preventDefault();
                openModal();
                return;
              }
              navigate('/create');
            }}
            aria-label="Yeni Gönderi Oluştur"
            className="flex items-center justify-center h-full active:scale-90 transition-transform cursor-pointer"
          >
            <span
              className={cn(
                'w-12 h-12 rounded-full liquid-glass-orb flex items-center justify-center',
                createActive && 'ring-2 ring-white/80 dark:ring-blue-300/80 scale-105'
              )}
            >
              <Plus className="w-6 h-6 stroke-[2.4]" />
            </span>
          </button>

          {/* 4. Bildirimler */}
          <Link
            to="/notifications"
            onClick={(e) => handleNavClick('/notifications', true, e)}
            aria-label="Bildirimler"
            aria-current={notifActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 h-full rounded-full group active:scale-95 transition-transform"
          >
            {notifActive && (
              <motion.span
                layoutId="liquid-bottom-nav-lens"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0.5 rounded-full liquid-glass-pill -z-10"
              />
            )}
            <span className="relative flex items-center justify-center">
              <Bell
                className={cn(
                  'w-[21px] h-[21px] transition-colors duration-200',
                  notifActive
                    ? 'text-[var(--md-sys-color-primary)] stroke-[2.3]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]'
                )}
              />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center shadow-sm">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </span>
            <span
              className={cn(
                'text-[10px] leading-none tracking-tight transition-colors',
                notifActive
                  ? 'font-bold text-[var(--md-sys-color-primary)]'
                  : 'font-medium text-[var(--md-sys-color-on-surface-variant)]'
              )}
            >
              Bildirim
            </span>
          </Link>

          {/* 5. Profil */}
          <Link
            to={profilePath}
            onClick={(e) => handleNavClick(profilePath, true, e)}
            aria-label="Profil"
            aria-current={profileActive ? 'page' : undefined}
            className="relative flex flex-col items-center justify-center gap-0.5 h-full rounded-full group active:scale-95 transition-transform"
          >
            {profileActive && (
              <motion.span
                layoutId="liquid-bottom-nav-lens"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0.5 rounded-full liquid-glass-pill -z-10"
              />
            )}
            {isAuthenticated && user ? (
              <Avatar
                url={user.avatarUrl}
                name={user.displayName || user.username}
                size="xs"
                className={cn(
                  'w-[22px] h-[22px] rounded-full',
                  profileActive && 'ring-2 ring-[var(--md-sys-color-primary)]'
                )}
              />
            ) : (
              <User
                className={cn(
                  'w-[21px] h-[21px] transition-colors duration-200',
                  profileActive
                    ? 'text-[var(--md-sys-color-primary)] stroke-[2.3]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]'
                )}
              />
            )}
            <span
              className={cn(
                'text-[10px] leading-none tracking-tight transition-colors',
                profileActive
                  ? 'font-bold text-[var(--md-sys-color-primary)]'
                  : 'font-medium text-[var(--md-sys-color-on-surface-variant)]'
              )}
            >
              Profil
            </span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
