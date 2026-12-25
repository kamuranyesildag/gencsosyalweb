import { VerifiedBadge } from '../VerifiedBadge';
import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useThemeStore, THEME_PALETTES } from '../../context/useTheme';
import { useAccountSwitcherModal } from '../../context/useAccountSwitcherModal';
import { useGencOneSheet } from '../../context/useGencOneSheet';
import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';
import {
  LogOut,
  Settings,
  User,
  Bookmark,
  Users,
  Rocket,
  Mail,
  Bell,
  ShieldAlert,
  ChevronDown,
  Moon,
  Sun,
  Repeat,
  Layers,
  Palette,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { popoverVariants } from '../../lib/motion';

export function UserMenu() {
  const { user, isAuthenticated, logout } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openSwitcher } = useAccountSwitcherModal();
  const { openSheet: openGencOneSheet } = useGencOneSheet();
  const { actualTheme, toggleTheme, palette, openThemeStudio } = useThemeStore();
  const activePaletteMeta = THEME_PALETTES.find((p) => p.id === palette) || THEME_PALETTES[0];
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isAuthenticated || !user) {
    return (
      <button
        type="button"
        onClick={() => openModal()}
        className="flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-full liquid-glass text-[var(--md-sys-color-on-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] cursor-pointer"
        aria-label="Giriş Yap"
      >
        <User className="w-5 h-5" />
      </button>
    );
  }

  const handleLogout = () => {
    logout();
    setIsOpen(false);
    navigate('/login');
  };

  interface MenuItem {
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
    isAdmin?: boolean;
  }

  const menuItems: MenuItem[] = [
    { label: 'Profilim', path: `/profile/${user.username}`, icon: User },
    { label: 'Mesajlar', path: '/messages', icon: Mail },
    { label: 'Bildirimler', path: '/notifications', icon: Bell },
    { label: 'Kaydedilenler', path: '/bookmarks', icon: Bookmark },
    { label: 'Topluluklar', path: '/communities', icon: Users },
    { label: 'Projeler', path: '/projects', icon: Rocket },
    { label: 'Ayarlar', path: '/settings', icon: Settings },
  ];

  if (user.role === 'ADMIN') {
    menuItems.push({ label: 'Admin Paneli', path: '/admin', icon: ShieldAlert, isAdmin: true });
  }

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        type="button"
        id="user-menu-button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 p-1 rounded-full hover:bg-white/45 dark:hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] select-none min-w-[44px] min-h-[44px] cursor-pointer"
        aria-label="Kullanıcı Menüsü"
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        <Avatar
          url={user.avatarUrl}
          name={user.displayName || user.username}
          size="sm"
          status="online"
          className="ring-2 ring-white/60 dark:ring-white/15"
        />
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] hidden sm:block transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[var(--md-sys-color-on-surface)]' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="menu"
            aria-orientation="vertical"
            aria-labelledby="user-menu-button"
            className="absolute right-0 mt-2 w-72 liquid-glass-strong will-change-transform rounded-[24px] overflow-hidden z-50 origin-top-right focus:outline-none"
          >
            {/* User Info Header */}
            <div className="p-3.5 border-b border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/65">
              <Link
                to={`/profile/${user.username}`}
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 group"
              >
                <Avatar
                  url={user.avatarUrl}
                  name={user.displayName || user.username}
                  size="md"
                  status="online"
                  className="ring-2 ring-[var(--lg-border-outer)]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {user.displayName || user.username}
                    </p>
                    {user.isVerified && <VerifiedBadge iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" withModal={false} />}
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">@{user.username}</p>
                </div>
              </Link>
              {(user.role === 'ADMIN' || user.role === 'SUPERADMIN') && (
                <div className="mt-2 flex items-center gap-1.5">
                  <Badge variant="warning" size="sm" dot>
                    Yönetici
                  </Badge>
                </div>
              )}
            </div>

            {/* Menu Items */}
            <div className="p-1.5 max-h-[55vh] overflow-y-auto no-scrollbar space-y-0.5">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    role="menuitem"
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-2xl text-[13.5px] font-medium transition-colors group ${
                      item.isAdmin
                        ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/12'
                        : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          item.isAdmin
                            ? 'text-amber-500'
                            : 'text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.isAdmin && (
                      <Badge variant="warning" size="sm">
                        Admin
                      </Badge>
                    )}
                  </Link>
                );
              })}

              {/* Account Switcher & Genç One Center */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  openSwitcher();
                }}
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <Repeat className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                <span>Hesap Değiştir</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  openGencOneSheet('hub');
                }}
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <Layers className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                <span>Hesaplar Merkezi</span>
              </button>

              {/* Theme Studio Entry */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  openThemeStudio();
                }}
                className="flex items-center justify-between w-full px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Palette className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="truncate">Tema Stüdyosu</span>
                </div>
                <span className="text-[11px] liquid-glass-pill px-2 py-0.5 rounded-full font-semibold text-[var(--md-sys-color-primary)] shrink-0">
                  {activePaletteMeta.name.split(' ')[0]}
                </span>
              </button>

              {/* Theme Toggle Inside Dropdown */}
              <button
                type="button"
                onClick={() => toggleTheme()}
                className="flex items-center justify-between w-full px-3 py-2.5 rounded-2xl text-[13.5px] font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  {actualTheme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                  )}
                  <span>{actualTheme === 'dark' ? 'Açık Mod' : 'Koyu Mod'}</span>
                </div>
                <span className="text-xs liquid-glass-pill px-2.5 py-0.5 rounded-full font-semibold text-[var(--md-sys-color-primary)]">
                  {actualTheme === 'dark' ? 'Koyu' : 'Açık'}
                </span>
              </button>
            </div>

            {/* Logout Footer */}
            <div className="p-1.5 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/55">
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-3 py-2 text-[13.5px] font-semibold text-[var(--md-sys-color-on-error-container)] hover:bg-[var(--md-sys-color-error-container)] rounded-2xl transition-colors cursor-pointer min-h-[40px]"
              >
                <LogOut className="w-4 h-4 shrink-0 text-[var(--md-sys-color-error)]" />
                <span>Çıkış Yap</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
