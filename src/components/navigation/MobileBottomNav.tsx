import React from 'react';
import { Link, useLocation } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useUnreadStore } from '../../context/useUnreadStore';
import { Home, Compass, Bot, MessageCircle, User } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { triggerHaptic } from '../../utils/haptics';
import { cn } from '../../lib/utils';

export function MobileBottomNav() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { unreadMessages } = useUnreadStore();
  const location = useLocation();

  // Hide on active chat room, full-screen composer, and full-screen Genç AI workspace
  if (
    /^\/messages\/\d+/.test(location.pathname) ||
    location.pathname.startsWith('/create') ||
    location.pathname.startsWith('/genc-ai')
  ) {
    return null;
  }

  const isActive = (path: string) => {
    if (path === '/') {
      return (
        location.pathname === '/' ||
        location.pathname === '/home' ||
        location.pathname === '/feed'
      );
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
  const gencAiActive = isActive('/genc-ai');
  const messagesActive = isActive('/messages');
  const profilePath = user ? `/profile/${user.username}` : '/login';
  const profileActive = user ? isActive(`/profile/${user.username}`) : false;

  const navItemClass = (active: boolean) =>
    cn(
      'flex flex-col items-center justify-center gap-0.5 h-full transition-colors active:scale-95 select-none',
      active
        ? 'text-[var(--md-sys-color-primary)]'
        : 'text-[var(--md-sys-color-on-surface-variant)]'
    );

  const indicatorClass = (active: boolean) =>
    cn(
      'relative flex items-center justify-center w-12 h-7 rounded-full transition-colors',
      active && 'liquid-glass-pill'
    );

  return (
    <nav
      aria-label="Mobil Alt Gezinme Çubuğu"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 liquid-glass-dock pb-safe select-none"
    >
      <div className="h-[58px] max-w-lg mx-auto px-1.5 grid grid-cols-5 items-center">
        {/* 1. Ana Sayfa */}
        <Link
          to="/"
          onClick={(e) => handleNavClick('/', false, e)}
          aria-label="Ana Sayfa"
          aria-current={homeActive ? 'page' : undefined}
          className={navItemClass(homeActive)}
        >
          <span className={indicatorClass(homeActive)}>
            <Home
              className={cn(
                'w-[20px] h-[20px]',
                homeActive ? 'stroke-[2.25]' : 'stroke-[1.8]'
              )}
            />
          </span>
          <span className={cn('text-[10.5px] leading-none', homeActive ? 'font-bold' : 'font-medium')}>
            Ana Sayfa
          </span>
        </Link>

        {/* 2. Keşfet */}
        <Link
          to="/explore"
          onClick={(e) => handleNavClick('/explore', false, e)}
          aria-label="Keşfet"
          aria-current={exploreActive ? 'page' : undefined}
          className={navItemClass(exploreActive)}
        >
          <span className={indicatorClass(exploreActive)}>
            <Compass
              className={cn(
                'w-[20px] h-[20px]',
                exploreActive ? 'stroke-[2.25]' : 'stroke-[1.8]'
              )}
            />
          </span>
          <span className={cn('text-[10.5px] leading-none', exploreActive ? 'font-bold' : 'font-medium')}>
            Keşfet
          </span>
        </Link>

        {/* 3. Genç AI */}
        <Link
          to="/genc-ai"
          onClick={(e) => handleNavClick('/genc-ai', true, e)}
          aria-label="Genç AI"
          aria-current={gencAiActive ? 'page' : undefined}
          className={navItemClass(gencAiActive)}
        >
          <span className={indicatorClass(gencAiActive)}>
            <Bot
              className={cn(
                'w-[20px] h-[20px]',
                gencAiActive ? 'stroke-[2.25]' : 'stroke-[1.8]'
              )}
            />
          </span>
          <span className={cn('text-[10.5px] leading-none', gencAiActive ? 'font-bold' : 'font-medium')}>
            Genç AI
          </span>
        </Link>

        {/* 4. Mesajlar */}
        <Link
          to="/messages"
          onClick={(e) => handleNavClick('/messages', true, e)}
          aria-label="Mesajlar"
          aria-current={messagesActive ? 'page' : undefined}
          className={navItemClass(messagesActive)}
        >
          <span className={indicatorClass(messagesActive)}>
            <MessageCircle
              className={cn(
                'w-[20px] h-[20px]',
                messagesActive ? 'stroke-[2.25]' : 'stroke-[1.8]'
              )}
            />
            {unreadMessages > 0 && (
              <span className="absolute -top-0.5 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-white flex items-center justify-center">
                {unreadMessages > 99 ? '99+' : unreadMessages}
              </span>
            )}
          </span>
          <span className={cn('text-[10.5px] leading-none', messagesActive ? 'font-bold' : 'font-medium')}>
            Mesajlar
          </span>
        </Link>

        {/* 5. Profil */}
        <Link
          to={profilePath}
          onClick={(e) => handleNavClick(profilePath, true, e)}
          aria-label="Profil"
          aria-current={profileActive ? 'page' : undefined}
          className={navItemClass(profileActive)}
        >
          <span className={indicatorClass(profileActive)}>
            {isAuthenticated && user ? (
              <Avatar
                url={user.avatarUrl}
                name={user.displayName || user.username}
                size="xs"
                className={cn(
                  'w-[21px] h-[21px] rounded-full transition-all',
                  profileActive
                    ? 'ring-2 ring-[var(--md-sys-color-primary)]'
                    : 'ring-1 ring-[var(--lg-border)]'
                )}
              />
            ) : (
              <User
                className={cn(
                  'w-[20px] h-[20px]',
                  profileActive ? 'stroke-[2.25]' : 'stroke-[1.8]'
                )}
              />
            )}
          </span>
          <span className={cn('text-[10.5px] leading-none', profileActive ? 'font-bold' : 'font-medium')}>
            Profil
          </span>
        </Link>
      </div>
    </nav>
  );
}
