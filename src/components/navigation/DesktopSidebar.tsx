import React, { useState, useEffect, startTransition } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useUnreadStore } from '../../context/useUnreadStore';
import { useAccountSwitcherModal } from '../../context/useAccountSwitcherModal';
import { useGencOneSheet } from '../../context/useGencOneSheet';
import { useLongPress } from '../../hooks/useLongPress';
import { triggerHaptic } from '../../utils/haptics';
import {
  Home,
  Search,
  Bell,
  Mail,
  Bookmark,
  Users,
  Settings,
  ShieldAlert,
  Rocket,
  User,
  Trophy,
  Gamepad2,
  Sparkles,
  Shield,
  Repeat,
  Clapperboard,
  Bot,
  Gift,
  Palette,
  Plus,
  BarChart3,
  BookOpen,
} from 'lucide-react';
import { useCreateMenuStore } from '../../context/useCreateMenu';
import { useThemeStore, THEME_PALETTES } from '../../context/useTheme';
import { Avatar } from '../ui/Avatar';
import { Tooltip } from '../ui/Tooltip';
import { BilhostSponsor } from '../BilhostSponsor';
import { motion, useReducedMotion } from 'motion/react';
import { springSnappy } from '../../lib/motion';
import { prefetchRoute } from '../../lib/routePrefetch';
import { cn } from '../../lib/utils';

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  protected: boolean;
  badge?: number;
}

export const DesktopSidebar = React.memo(function DesktopSidebar() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openSwitcher } = useAccountSwitcherModal();
  const { openSheet: openGencOneSheet } = useGencOneSheet();
  const { unreadNotifications, unreadMessages } = useUnreadStore();
  const { palette, actualTheme, openThemeStudio } = useThemeStore();
  const { openCreateMenu } = useCreateMenuStore();
  const activePaletteMeta = THEME_PALETTES.find((p) => p.id === palette) || THEME_PALETTES[0];
  const activeSwatch = actualTheme === 'dark' ? activePaletteMeta.darkSwatch : activePaletteMeta.lightSwatch;
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  useEffect(() => {
    setPendingPath(null);
  }, [location.pathname]);

  const { handlers: cardLongPressHandlers, consumeLongPressClick } = useLongPress({
    disabled: !isAuthenticated,
    onLongPress: () => {
      triggerHaptic('medium');
      openSwitcher();
    },
  });

  const primaryGroup: NavItem[] = [
    { name: 'Ana Sayfa', path: '/', icon: Home, protected: false },
    { name: 'Keşfet', path: '/explore', icon: Search, protected: false },
    { name: 'Scroll', path: '/scroll', icon: Clapperboard, protected: false },
    { name: 'Genç AI', path: '/ai', icon: Bot, protected: true },
    { name: 'Bildirimler', path: '/notifications', icon: Bell, protected: true, badge: unreadNotifications },
    { name: 'Mesajlar', path: '/messages', icon: Mail, protected: true, badge: unreadMessages },
  ];

  const produceGroup: NavItem[] = [
    { name: 'TEKNOFEST Köşesi', path: '/teknofest', icon: Sparkles, protected: false },
    { name: 'Genç Quiz', path: '/quiz', icon: Gamepad2, protected: false },
    { name: 'Gençlik Ligi', path: '/youth-league', icon: Trophy, protected: false },
    { name: 'Projeler', path: '/projects', icon: Rocket, protected: false },
    { name: 'Takımlar', path: '/teams', icon: Shield, protected: false },
    { name: 'Topluluklar', path: '/communities', icon: Users, protected: false },
  ];

  const personalGroup: NavItem[] = [
    { name: 'Analizler', path: '/analytics', icon: BarChart3, protected: true },
    { name: 'Arkadaşını Davet Et', path: '/invite', icon: Gift, protected: true },
    { name: 'Kaydedilenler', path: '/bookmarks', icon: Bookmark, protected: true },
    { name: 'Rehber & Bilgi Merkezi', path: '/rehber', icon: BookOpen, protected: false },
    { name: 'Ayarlar', path: '/settings', icon: Settings, protected: true },
  ];

  if (user?.role === 'ADMIN' || user?.role === 'SUPERADMIN') {
    personalGroup.push({ name: 'Admin Paneli', path: '/admin', icon: ShieldAlert, protected: true });
  }

  const profilePath = isAuthenticated && user ? `/profile/${user.username}` : '#';

  const handleCreateClick = () => {
    triggerHaptic('medium');
    openCreateMenu();
  };

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    const effectivePath = pendingPath ?? location.pathname;
    const isActive =
      effectivePath === item.path ||
      (item.path === '/' && effectivePath === '/home') ||
      (item.path !== '/' && effectivePath.startsWith(item.path + '/'));

    const content = (
      <NavLink
        to={item.path}
        onMouseEnter={() => prefetchRoute(item.path)}
        onFocus={() => prefetchRoute(item.path)}
        onClick={(e) => {
          if (item.protected && !isAuthenticated) {
            e.preventDefault();
            openModal();
            return;
          }
          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            setPendingPath(item.path);
            prefetchRoute(item.path);
            startTransition(() => {
              navigate(item.path);
            });
          }
        }}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'relative flex items-center justify-center xl:justify-start gap-3 xl:px-3 h-10 rounded-xl transition-colors duration-100 group w-10 xl:w-full mx-auto xl:mx-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/40',
          isActive
            ? 'text-[var(--md-sys-color-on-surface)] font-semibold'
            : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)] font-medium'
        )}
      >
        {isActive && (
          <motion.span
            layoutId={shouldReduceMotion ? undefined : 'desktop-nav-active-pill'}
            transition={springSnappy}
            className="absolute inset-0 rounded-2xl bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
          />
        )}
        <div className="relative z-10 flex items-center justify-center shrink-0 w-5 h-5">
          <Icon
            className={cn(
              'w-[19px] h-[19px] icon-hover-lift',
              isActive
                ? 'stroke-[2.25] text-[var(--md-sys-color-primary)]'
                : 'stroke-[1.75]'
            )}
          />
          {item.badge && item.badge > 0 ? (
            <span className="xl:hidden absolute -top-1 -right-1.5 min-w-[14px] h-3.5 px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
              {item.badge > 9 ? '9+' : item.badge}
            </span>
          ) : null}
        </div>
        <span className="relative z-10 hidden xl:inline text-[14px] tracking-tight truncate flex-1">
          {item.name}
        </span>
        {item.badge && item.badge > 0 ? (
          <span className="relative z-10 hidden xl:inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold bg-[var(--md-sys-color-error)] text-white ml-auto tabular-nums">
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        ) : null}
      </NavLink>
    );

    return (
      <div key={item.path} className="w-full">
        <div className="xl:hidden w-full flex justify-center">
          <Tooltip content={item.name} placement="right">
            {content}
          </Tooltip>
        </div>
        <div className="hidden xl:block w-full">{content}</div>
      </div>
    );
  };

  const isProfileActive =
    isAuthenticated && user && location.pathname.startsWith(`/profile/${user.username}`);

  return (
    <nav
      className="flex flex-col h-full py-3.5 px-2.5 xl:px-3 justify-between select-none bg-transparent transition-colors overflow-y-auto no-scrollbar"
      aria-label="Masaüstü Gezinme Menüsü"
    >
      <div className="flex flex-col gap-4 w-full">
        {/* COLORFUL PRISMATIC PRIMARY COMPOSE CTA */}
        <div className="w-full pt-0.5 pb-1">
          <div className="xl:hidden w-full flex justify-center">
            <Tooltip content="Oluştur" placement="right">
              <button
                type="button"
                data-tour="sidebar-create"
                onClick={handleCreateClick}
                className="gs-rainbow-plus-btn flex items-center justify-center w-10 h-10 rounded-xl cursor-pointer"
                aria-label="Oluştur menüsünü aç"
              >
                <Plus className="w-[19px] h-[19px] stroke-[2.7] drop-shadow-xs" />
              </button>
            </Tooltip>
          </div>
          <div className="hidden xl:block w-full px-0.5">
            <button
              type="button"
              data-tour="sidebar-create"
              onClick={handleCreateClick}
              className="gs-rainbow-plus-btn flex items-center justify-center gap-2 h-11 px-4 rounded-2xl w-full cursor-pointer text-[13.5px] font-bold tracking-tight"
            >
              <Plus className="w-4.5 h-4.5 stroke-[2.7] drop-shadow-xs" />
              <span className="drop-shadow-xs">Yeni Oluştur</span>
            </button>
          </div>
        </div>

        {/* GROUP 1: PRIMARY */}
        <div className="flex flex-col gap-1 w-full">
          {primaryGroup.map(renderNavLink)}
        </div>

        {/* GROUP 2: ÜRETİM & TOPLULUK */}
        <div className="w-full pt-3 border-t border-[var(--lg-border)]">
          <div className="hidden xl:block px-3.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)]/80">
            Keşfet & Üret
          </div>
          <div className="flex flex-col gap-1 w-full">{produceGroup.map(renderNavLink)}</div>
        </div>

        {/* GROUP 3: KİŞİSEL */}
        <div className="w-full pt-3 border-t border-[var(--lg-border)]">
          <div className="hidden xl:block px-3.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)]/80">
            Kişisel
          </div>
          <div className="flex flex-col gap-1 w-full">
            {(() => {
              const profileLink = (
                <NavLink
                  to={profilePath}
                  data-tour="nav-profile"
                  onClick={(e) => {
                    if (!isAuthenticated) {
                      e.preventDefault();
                      openModal();
                    }
                  }}
                  aria-current={isProfileActive ? 'page' : undefined}
                  className={cn(
                    'relative flex items-center justify-center xl:justify-start gap-3 xl:px-3 h-10 rounded-xl transition-all duration-150 active:scale-[0.97] group w-10 xl:w-full mx-auto xl:mx-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]/40',
                    isProfileActive
                      ? 'text-[var(--md-sys-color-on-surface)] font-semibold'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)] font-medium'
                  )}
                >
                  {isProfileActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'desktop-nav-active-pill'}
                      transition={springSnappy}
                      className="absolute inset-0 rounded-xl bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-center shrink-0 w-5 h-5">
                    {isAuthenticated && user ? (
                      <Avatar
                        url={user.avatarUrl}
                        name={user.displayName || user.username}
                        size="xs"
                        className="w-5 h-5"
                      />
                    ) : (
                      <User className="w-[20px] h-[20px] stroke-[1.8] icon-hover-lift" />
                    )}
                  </div>
                  <span className="relative z-10 hidden xl:inline text-[14px] tracking-tight truncate">
                    Profilim
                  </span>
                </NavLink>
              );

              return (
                <div key="profile-sidebar-item" className="w-full">
                  <div className="xl:hidden w-full flex justify-center">
                    <Tooltip content="Profilim" placement="right">
                      {profileLink}
                    </Tooltip>
                  </div>
                  <div className="hidden xl:block w-full">{profileLink}</div>
                </div>
              );
            })()}

            {personalGroup.map(renderNavLink)}
          </div>
        </div>
      </div>

      {/* BOTTOM THEME STUDIO + USER CARD + BILHOST SPONSOR */}
      <div className="w-full pt-3 mt-4 border-t border-[var(--md-sys-color-outline-variant)]/40 space-y-2.5">
        {/* Quick V90 Theme Studio Trigger */}
        <div className="w-full">
          <div className="xl:hidden w-full flex justify-center">
            <Tooltip content={`Tema: ${activePaletteMeta.name}`} placement="right">
              <button
                type="button"
                onClick={openThemeStudio}
                aria-label="Tema Stüdyosunu aç"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)] transition-colors cursor-pointer active:scale-95"
              >
                <Palette className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
          <button
            type="button"
            onClick={openThemeStudio}
            className="hidden xl:flex w-full items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors cursor-pointer text-left group"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                {activePaletteMeta.name}
              </span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span
                className="w-3 h-3 rounded-full border border-white/40"
                style={{ backgroundColor: activeSwatch.primary }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/30"
                style={{ backgroundColor: activeSwatch.accent }}
              />
            </span>
          </button>
        </div>

        {isAuthenticated && user && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1">
              <Link
                to={profilePath}
                {...cardLongPressHandlers}
                onClick={(e) => {
                  if (consumeLongPressClick(e)) return;
                }}
                title="Profil (Hesap değiştirmek için basılı tut)"
                className="flex items-center justify-center xl:justify-start gap-3 p-2 xl:px-3 rounded-2xl hover:bg-white/45 dark:hover:bg-white/[0.08] transition-colors group flex-1 min-w-0 text-left select-none"
              >
                <Avatar
                  url={user.avatarUrl}
                  name={user.displayName || user.username}
                  size="sm"
                  className="w-9 h-9 shrink-0"
                />
                <div className="hidden xl:flex flex-col min-w-0 flex-1">
                  <span className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    {user.displayName || user.username}
                  </span>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    @{user.username}
                  </span>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => openSwitcher()}
                title="Hesap Değiştir"
                aria-label="Hesap Değiştir"
                className="group hidden xl:flex items-center justify-center w-9 h-9 rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-white/45 dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0 active:scale-90"
              >
                <Repeat className="w-4 h-4 transition-transform duration-300 group-hover:rotate-180" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => openGencOneSheet('hub')}
              className="hidden xl:flex w-full items-center justify-between gap-2 px-3 py-2 rounded-xl bg-blue-500/8 hover:bg-blue-500/14 border border-blue-500/20 transition-colors group cursor-pointer text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="text-[11.5px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                  Genç One • Hesaplar Merkezi
                </span>
              </div>
            </button>
          </div>
        )}

        <div className="hidden xl:block px-2 pb-1">
          <BilhostSponsor variant="inline" />
        </div>
      </div>
    </nav>
  );
});
