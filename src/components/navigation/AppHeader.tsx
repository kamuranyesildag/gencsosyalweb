import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useThemeStore } from '../../context/useTheme';
import { useUnreadStore } from '../../context/useUnreadStore';
import { Bell, MessageCircle, Menu, Sun, Moon } from 'lucide-react';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';

interface AppHeaderProps {
  onMenuClick?: () => void;
}

export function AppHeader({ onMenuClick }: AppHeaderProps) {
  const { isAuthenticated } = useAuthStore();
  const { actualTheme, toggleTheme } = useThemeStore();
  const { unreadNotifications, unreadMessages } = useUnreadStore();

  const navigate = useNavigate();
  const location = useLocation();

  const isNotificationsActive = location.pathname === '/notifications';
  const isMessagesActive = location.pathname.startsWith('/messages');

  return (
    <header
      role="banner"
      className="md:hidden sticky top-0 left-0 right-0 z-40 h-[52px] flex items-center justify-between px-3 bg-[var(--lg-header-bg)] backdrop-blur-md border-b border-[var(--lg-border)]"
    >
      {/* Left: Drawer Trigger + Genç Sosyal Brand */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Menüyü aç"
          className="flex items-center justify-center w-10 h-10 -ml-1 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] rounded-full transition-colors active:scale-95 cursor-pointer"
        >
          <Menu className="w-[21px] h-[21px] stroke-[2]" />
        </button>

        <Link
          to="/"
          aria-label="Genç Sosyal Ana Sayfa"
          className="flex items-center gap-1.5 select-none active:opacity-80 transition-opacity"
        >
          <span className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary)] text-white flex items-center justify-center font-black text-[13px] tracking-tighter shrink-0">
            G
          </span>
          <span className="text-[18px] font-extrabold tracking-[-0.03em] leading-none text-[var(--md-sys-color-on-surface)]">
            Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
          </span>
        </Link>
      </div>

      {/* Right: Theme Toggle, Notifications, Messages (or Login) */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={actualTheme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
          className="flex items-center justify-center w-10 h-10 rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
        >
          {actualTheme === 'dark' ? (
            <Sun className="w-[20px] h-[20px] stroke-[1.9] text-amber-300" />
          ) : (
            <Moon className="w-[20px] h-[20px] stroke-[1.9]" />
          )}
        </button>

        {isAuthenticated ? (
          <>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label="Bildirimler"
              className={cn(
                'relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                isNotificationsActive
                  ? 'text-[var(--md-sys-color-primary)]'
                  : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]'
              )}
            >
              <Bell className={cn('w-[21px] h-[21px]', isNotificationsActive ? 'stroke-[2.3]' : 'stroke-[1.9]')} />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#ed4956] text-[9px] font-bold text-white flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/messages')}
              aria-label="Mesajlar"
              className={cn(
                'relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                isMessagesActive
                  ? 'text-[var(--md-sys-color-primary)]'
                  : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]'
              )}
            >
              <MessageCircle className={cn('w-[21px] h-[21px]', isMessagesActive ? 'stroke-[2.3]' : 'stroke-[1.9]')} />
              {unreadMessages > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#ed4956] text-[9px] font-bold text-white flex items-center justify-center">
                  {unreadMessages > 9 ? '9+' : unreadMessages}
                </span>
              )}
            </button>
          </>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/login')}
            className="px-3.5 text-xs ml-1 rounded-lg"
          >
            Giriş Yap
          </Button>
        )}
      </div>
    </header>
  );
}
