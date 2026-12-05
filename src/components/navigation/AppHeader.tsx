import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useThemeStore } from '../../context/useTheme';
import { useUnreadStore } from '../../context/useUnreadStore';
import { Bell, Mail, Menu, Sun, Moon, Search, Bot, PenSquare } from 'lucide-react';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { cn } from '../../lib/utils';

interface AppHeaderProps {
  onMenuClick?: () => void;
  hideOnMobile?: boolean;
}

export function AppHeader({ onMenuClick, hideOnMobile = false }: AppHeaderProps) {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { actualTheme, toggleTheme } = useThemeStore();
  const { unreadNotifications, unreadMessages } = useUnreadStore();
  const [searchQuery, setSearchQuery] = useState('');

  const navigate = useNavigate();
  const location = useLocation();

  const isNotificationsActive = location.pathname === '/notifications';
  const isMessagesActive = location.pathname.startsWith('/messages');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      navigate(`/explore?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/explore');
    }
  };

  return (
    <header
      role="banner"
      className={cn(
        'sticky top-0 left-0 right-0 z-40 h-[52px] md:h-[64px] liquid-glass-header transition-colors',
        hideOnMobile ? 'hidden md:flex' : 'flex'
      )}
    >
      <div className="w-full max-w-[1380px] mx-auto px-3 sm:px-4 flex items-center justify-between gap-3">
        {/* Left: Mobile Drawer Trigger + Genç Sosyal Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Menüyü aç"
            className="md:hidden flex items-center justify-center w-9 h-9 -ml-1 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] rounded-full transition-colors active:scale-95 cursor-pointer"
          >
            <Menu className="w-[20px] h-[20px] stroke-[2]" />
          </button>

          <Link
            to="/"
            aria-label="Genç Sosyal Ana Sayfa"
            className="flex items-center select-none active:opacity-80 transition-opacity"
          >
            <span className="text-[18px] md:text-[20px] font-black tracking-[-0.03em] leading-none text-[var(--md-sys-color-on-surface)]">
              Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
            </span>
          </Link>
        </div>

        {/* Center: Desktop Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="hidden md:flex flex-1 max-w-md mx-4"
        >
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ara: kullanıcı, gönderi, #etiket veya proje..."
              aria-label="Genç Sosyal içinde ara"
              className="w-full h-10 pl-10 pr-4 rounded-full liquid-glass-input text-[13.5px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/25 focus:border-[var(--md-sys-color-primary)] transition-all"
            />
          </div>
        </form>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isAuthenticated && (
            <Link
              to="/genc-ai"
              className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-full liquid-glass-pill text-[var(--md-sys-color-primary)] text-xs font-semibold hover:brightness-95 transition-all"
            >
              <Bot className="w-4 h-4" />
              <span>Genç AI</span>
            </Link>
          )}

          {/* Mobile Quick Compose */}
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) openModal();
              else navigate('/create');
            }}
            aria-label="Yeni Gönderi"
            title="Yeni Gönderi"
            className="md:hidden flex items-center justify-center w-9 h-9 rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
          >
            <PenSquare className="w-[19px] h-[19px] stroke-[1.9]" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={actualTheme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            className="flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
          >
            {actualTheme === 'dark' ? (
              <Sun className="w-[18px] h-[18px] md:w-[19px] md:h-[19px] stroke-[1.9] text-amber-300" />
            ) : (
              <Moon className="w-[18px] h-[18px] md:w-[19px] md:h-[19px] stroke-[1.9]" />
            )}
          </button>

          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                aria-label="Bildirimler"
                className={cn(
                  'relative flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                  isNotificationsActive
                    ? 'liquid-glass-pill text-[var(--md-sys-color-primary)]'
                    : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]'
                )}
              >
                <Bell
                  className={cn(
                    'w-[19px] h-[19px] md:w-[20px] md:h-[20px]',
                    isNotificationsActive ? 'stroke-[2.25]' : 'stroke-[1.9]'
                  )}
                />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-white flex items-center justify-center">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('/messages')}
                aria-label="Mesajlar"
                className={cn(
                  'hidden md:flex relative items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                  isMessagesActive
                    ? 'liquid-glass-pill text-[var(--md-sys-color-primary)]'
                    : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]'
                )}
              >
                <Mail
                  className={cn(
                    'w-[20px] h-[20px]',
                    isMessagesActive ? 'stroke-[2.25]' : 'stroke-[1.9]'
                  )}
                />
                {unreadMessages > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-white flex items-center justify-center">
                    {unreadMessages > 9 ? '9+' : unreadMessages}
                  </span>
                )}
              </button>

              {user && (
                <Link
                  to={`/profile/${user.username}`}
                  aria-label="Profilim"
                  className="hidden md:flex items-center pl-1 rounded-full hover:opacity-90 transition-opacity"
                >
                  <Avatar
                    url={user.avatarUrl}
                    name={user.displayName || user.username}
                    size="sm"
                    className="w-9 h-9 ring-2 ring-[var(--lg-border)]"
                  />
                </Link>
              )}
            </>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/login')}
              className="px-3.5 text-xs ml-1 rounded-full"
            >
              Giriş Yap
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
