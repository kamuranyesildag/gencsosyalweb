import React from 'react';
import { Link, useLocation } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useUnreadStore } from '../../context/useUnreadStore';
import { Home, Search, PlusSquare, MessageCircle, User } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { triggerHaptic } from '../../utils/haptics';
import { cn } from '../../lib/utils';

export function MobileBottomNav() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { unreadMessages } = useUnreadStore();
  const location = useLocation();

  // Hide on active chat room and full-screen composer
  if (/^\/messages\/\d+/.test(location.pathname) || location.pathname.startsWith('/create')) {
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
  const messagesActive = isActive('/messages');
  const profilePath = user ? `/profile/${user.username}` : '/login';
  const profileActive = user ? isActive(`/profile/${user.username}`) : false;

  return (
    <nav
      aria-label="Mobil Alt Gezinme Çubuğu"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--md-sys-color-surface)] border-t border-[var(--lg-border)] pb-safe select-none"
    >
      <div className="grid grid-cols-5 items-center h-[52px] max-w-lg mx-auto">
        {/* 1. Ana Sayfa */}
        <Link
          to="/"
          onClick={(e) => handleNavClick('/', false, e)}
          aria-label="Ana Sayfa"
          aria-current={homeActive ? 'page' : undefined}
          className="flex items-center justify-center h-full min-h-[44px] active:scale-90 transition-transform"
        >
          <Home
            className={cn(
              'w-[24px] h-[24px] transition-colors',
              homeActive
                ? 'text-[var(--md-sys-color-on-surface)] stroke-[2.5]'
                : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.8]'
            )}
          />
        </Link>

        {/* 2. Keşfet */}
        <Link
          to="/explore"
          onClick={(e) => handleNavClick('/explore', false, e)}
          aria-label="Keşfet"
          aria-current={exploreActive ? 'page' : undefined}
          className="flex items-center justify-center h-full min-h-[44px] active:scale-90 transition-transform"
        >
          <Search
            className={cn(
              'w-[24px] h-[24px] transition-colors',
              exploreActive
                ? 'text-[var(--md-sys-color-on-surface)] stroke-[2.6]'
                : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.8]'
            )}
          />
        </Link>

        {/* 3. Oluştur */}
        <Link
          to="/create"
          onClick={(e) => handleNavClick('/create', true, e)}
          aria-label="Gönderi Oluştur"
          aria-current={createActive ? 'page' : undefined}
          className="flex items-center justify-center h-full min-h-[44px] active:scale-90 transition-transform"
        >
          <PlusSquare
            className={cn(
              'w-[24px] h-[24px] transition-colors',
              createActive
                ? 'text-[var(--md-sys-color-on-surface)] stroke-[2.5]'
                : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.8]'
            )}
          />
        </Link>

        {/* 4. Mesajlar */}
        <Link
          to="/messages"
          onClick={(e) => handleNavClick('/messages', true, e)}
          aria-label="Mesajlar"
          aria-current={messagesActive ? 'page' : undefined}
          className="flex items-center justify-center h-full min-h-[44px] active:scale-90 transition-transform"
        >
          <span className="relative flex items-center justify-center">
            <MessageCircle
              className={cn(
                'w-[24px] h-[24px] transition-colors',
                messagesActive
                  ? 'text-[var(--md-sys-color-on-surface)] stroke-[2.5]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.8]'
              )}
            />
            {unreadMessages > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#ed4956] text-[9px] font-bold text-white flex items-center justify-center">
                {unreadMessages > 99 ? '99+' : unreadMessages}
              </span>
            )}
          </span>
        </Link>

        {/* 5. Profil */}
        <Link
          to={profilePath}
          onClick={(e) => handleNavClick(profilePath, true, e)}
          aria-label="Profil"
          aria-current={profileActive ? 'page' : undefined}
          className="flex items-center justify-center h-full min-h-[44px] active:scale-90 transition-transform"
        >
          {isAuthenticated && user ? (
            <Avatar
              url={user.avatarUrl}
              name={user.displayName || user.username}
              size="xs"
              className={cn(
                'w-7 h-7 rounded-full transition-all',
                profileActive
                  ? 'ring-2 ring-[var(--md-sys-color-on-surface)] ring-offset-1 ring-offset-[var(--md-sys-color-surface)]'
                  : 'ring-1 ring-[var(--lg-border)]'
              )}
            />
          ) : (
            <User
              className={cn(
                'w-[24px] h-[24px] transition-colors',
                profileActive
                  ? 'text-[var(--md-sys-color-on-surface)] stroke-[2.5]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] stroke-[1.8]'
              )}
            />
          )}
        </Link>
      </div>
    </nav>
  );
}
