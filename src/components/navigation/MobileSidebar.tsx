import React from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  Home,
  Compass,
  Mail,
  Bell,
  Rocket,
  Users,
  Bookmark,
  Settings,
  LogOut,
  ShieldAlert,
  Moon,
  Sun,
  Trophy,
  Gamepad2,
  Sparkles,
  PenSquare,
  ChevronRight,
  LogIn,
  UserPlus,
  Shield,
  Clapperboard,
  Bot,
  Gift,
  Palette,
  BarChart3,
  BookOpen,
} from 'lucide-react';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useThemeStore } from '../../context/useTheme';
import { useUnreadStore } from '../../context/useUnreadStore';
import { Avatar } from '../ui/Avatar';
import { BilhostSponsor } from '../BilhostSponsor';
import { cn } from '../../lib/utils';

interface MobileNavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  protected: boolean;
  badge?: number;
}

export function MobileSidebar({ onItemClick }: { onItemClick?: () => void }) {
  const { user, isAuthenticated, logout } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { actualTheme, toggleTheme, openThemeStudio } = useThemeStore();
  const { unreadNotifications, unreadMessages } = useUnreadStore();
  const location = useLocation();
  const navigate = useNavigate();

  const handleAuthAction = (path: string, protectedRoute: boolean) => {
    if (protectedRoute && !isAuthenticated) {
      onItemClick?.();
      openModal();
    } else {
      onItemClick?.();
      navigate(path);
    }
  };

  const primaryGroup: MobileNavItem[] = [
    { name: 'Ana Sayfa', path: '/', icon: Home, protected: false },
    { name: 'Keşfet', path: '/explore', icon: Compass, protected: false },
    { name: 'Scroll', path: '/scroll', icon: Clapperboard, protected: false },
    { name: 'Genç AI', path: '/ai', icon: Bot, protected: true },
    { name: 'Bildirimler', path: '/notifications', icon: Bell, protected: true, badge: unreadNotifications },
    { name: 'Hesap İstekleri', path: '/notifications?tab=requests', icon: UserPlus, protected: true },
    { name: 'Mesajlar', path: '/messages', icon: Mail, protected: true, badge: unreadMessages },
  ];

  const discoverGroup: MobileNavItem[] = [
    { name: 'Genç Quiz', path: '/quiz', icon: Gamepad2, protected: false },
    { name: 'TEKNOFEST Köşesi', path: '/teknofest', icon: Sparkles, protected: false },
    { name: 'Gençlik Ligi', path: '/youth-league', icon: Trophy, protected: false },
    { name: 'Projeler', path: '/projects', icon: Rocket, protected: false },
    { name: 'Takımlar', path: '/teams', icon: Shield, protected: false },
    { name: 'Topluluklar', path: '/communities', icon: Users, protected: false },
  ];

  const personalGroup: MobileNavItem[] = [
    { name: 'Analizler', path: '/analytics', icon: BarChart3, protected: true },
    { name: 'Arkadaşını Davet Et', path: '/invite', icon: Gift, protected: true },
    { name: 'Kaydedilenler', path: '/bookmarks', icon: Bookmark, protected: true },
    { name: 'Rehber & Bilgi Merkezi', path: '/rehber', icon: BookOpen, protected: false },
    { name: 'Ayarlar', path: '/settings', icon: Settings, protected: true },
  ];

  if (user?.role === 'ADMIN' || user?.role === 'SUPERADMIN') {
    personalGroup.push({
      name: 'Admin Paneli',
      path: '/admin',
      icon: ShieldAlert,
      protected: true,
    });
  }

  const renderGroup = (title: string, items: MobileNavItem[]) => (
    <div className="space-y-1">
      <div className="px-3.5 pt-1 pb-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)]/80">
        {title}
      </div>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.path ||
            (item.path === '/' && location.pathname === '/home') ||
            (item.path !== '/' && location.pathname.startsWith(item.path + '/'));

          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleAuthAction(item.path, item.protected)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex items-center gap-3 px-3.5 h-11 rounded-2xl transition-all duration-150 w-full cursor-pointer text-left active:scale-[0.985]',
                isActive
                  ? 'liquid-glass-pill text-[var(--md-sys-color-primary)] font-semibold'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)] font-medium'
              )}
            >
              <Icon className={cn('w-[19px] h-[19px] shrink-0', isActive ? 'stroke-[2.25]' : 'stroke-[1.8]')} />
              <span className="text-[13.5px] tracking-tight truncate flex-1">{item.name}</span>
              {item.badge && item.badge > 0 ? (
                <span className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full text-[10.5px] font-bold tabular-nums bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <nav
      className="flex flex-col h-full bg-transparent text-[var(--md-sys-color-on-surface)] select-none"
      aria-label="Mobil Yan Menü"
    >
      {/* Top User Identity or Guest Card */}
      <div className="px-4 pb-3 shrink-0 space-y-2.5">
        {isAuthenticated && user ? (
          <>
            <button
              type="button"
              onClick={() => handleAuthAction(`/profile/${user.username}`, true)}
              className="w-full flex items-center gap-3 p-3 rounded-[20px] liquid-glass hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer text-left"
            >
              <Avatar
                url={user.avatarUrl}
                name={user.displayName || user.username}
                size="md"
                className="w-11 h-11 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate leading-tight">
                  {user.displayName || user.username}
                </div>
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                  @{user.username}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleAuthAction('/create', true)}
              className="gs-rainbow-plus-btn rounded-2xl w-full h-11 px-5 flex items-center justify-center gap-2 font-bold text-sm cursor-pointer"
            >
              <PenSquare className="w-4 h-4 stroke-[2.3] drop-shadow-xs" />
              <span className="drop-shadow-xs">Gönderi Oluştur</span>
            </button>
          </>
        ) : (
          <div className="p-4 rounded-[24px] liquid-glass space-y-3">
            <div>
              <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Genç Sosyal&apos;e Katıl
              </div>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                Paylaş, yarış ve topluluklarla bağlantı kur.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onItemClick?.();
                  navigate('/register');
                }}
                className="h-10 px-3 rounded-full liquid-glass-orb text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Kaydol</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onItemClick?.();
                  navigate('/login');
                }}
                className="h-10 px-3 rounded-full liquid-glass text-[var(--md-sys-color-on-surface)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                <span>Giriş Yap</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scrollable M3 Drawer Destinations */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-3 py-1 space-y-4">
        {renderGroup('Akış & İletişim', primaryGroup)}
        <div className="border-t border-[var(--md-sys-color-outline-variant)]/40 mx-3" />
        {renderGroup('Keşfet & Üret', discoverGroup)}
        <div className="border-t border-[var(--md-sys-color-outline-variant)]/40 mx-3" />
        {renderGroup('Kişisel', personalGroup)}
        <div className="pt-2 px-1">
          <BilhostSponsor variant="compact" />
        </div>
      </div>

      {/* Sticky Bottom Utility Dock */}
      <div className="px-4 py-3 pb-safe border-t border-[var(--md-sys-color-outline-variant)]/35 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onItemClick?.();
              openThemeStudio();
            }}
            aria-label="Tema Stüdyosunu aç"
            className="h-11 px-3.5 rounded-full liquid-glass hover:bg-[var(--glass-tint-hover)] flex items-center justify-center gap-1.5 text-[var(--md-sys-color-primary)] text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Palette className="w-4 h-4 shrink-0" />
            <span>Temalar</span>
          </button>

          <button
            type="button"
            onClick={() => toggleTheme()}
            aria-label={actualTheme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            className="flex-1 h-11 px-3.5 rounded-full liquid-glass hover:bg-[var(--glass-tint-hover)] flex items-center justify-center gap-2 text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold truncate">
              {actualTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300 shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              )}
              <span>{actualTheme === 'dark' ? 'Açık' : 'Koyu'}</span>
            </span>
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                onItemClick?.();
                logout();
                navigate('/login');
              }}
              aria-label="Çıkış Yap"
              className="h-11 px-4 rounded-full bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] flex items-center justify-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Çıkış</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
