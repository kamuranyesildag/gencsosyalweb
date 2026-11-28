import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useThemeStore } from '../../context/useTheme';
import { useUnreadStore } from '../../context/useUnreadStore';
import { useLiveSearch } from '../../hooks/useLiveSearch';
import {
  Search,
  Bell,
  Mail,
  Menu,
  X,
  Sun,
  Moon,
  ArrowRight,
  Compass,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { VerifiedBadge } from '../VerifiedBadge';
import { UserMenu } from './UserMenu';
import { Button } from '../ui/Button';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface AppHeaderProps {
  onMenuClick?: () => void;
}

export function AppHeader({ onMenuClick }: AppHeaderProps) {
  const { isAuthenticated } = useAuthStore();
  const { actualTheme, toggleTheme } = useThemeStore();
  const {
    unreadNotifications,
    unreadMessages,
    fetchUnread,
    markNotificationsRead,
    markMessagesRead,
  } = useUnreadStore();

  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchContainerRef = useRef<HTMLDivElement>(null);

  const { results: searchResults, loading: searchLoading } = useLiveSearch(query, 'users');

  // M3 Top App Bar scroll elevation shift (surface -> surface-container)
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchUnread();
      const interval = setInterval(fetchUnread, 30000);
      const onFocus = () => fetchUnread();
      window.addEventListener('focus', onFocus);
      return () => {
        clearInterval(interval);
        window.removeEventListener('focus', onFocus);
      };
    }
  }, [isAuthenticated, fetchUnread]);

  useEffect(() => {
    setMobileSearchOpen(false);
    if (location.pathname === '/notifications') {
      markNotificationsRead();
    } else if (location.pathname.startsWith('/messages')) {
      markMessagesRead();
    }
  }, [location.pathname, markNotificationsRead, markMessagesRead]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      const isInput =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        (document.activeElement as HTMLElement)?.isContentEditable;

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !isInput)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape') {
        if (searchFocused) {
          setSearchFocused(false);
          searchInputRef.current?.blur();
        }
        if (mobileSearchOpen) {
          setMobileSearchOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchFocused, mobileSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (
        mobileSearchOpen &&
        mobileSearchContainerRef.current &&
        !mobileSearchContainerRef.current.contains(e.target as Node)
      ) {
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mobileSearchOpen]);

  useEffect(() => {
    if (mobileSearchOpen) {
      setTimeout(() => mobileSearchInputRef.current?.focus(), 60);
    }
  }, [mobileSearchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/explore?q=${encodeURIComponent(query.trim())}`);
    } else {
      navigate('/explore');
    }
    setSearchFocused(false);
    setMobileSearchOpen(false);
  };

  const isNotificationsActive = location.pathname === '/notifications';
  const isMessagesActive = location.pathname.startsWith('/messages');
  const isExploreActive = location.pathname.startsWith('/explore');

  const getContextLabel = () => {
    const p = location.pathname;
    if (p.startsWith('/explore')) return 'Keşfet';
    if (p.startsWith('/projects')) return 'Projeler';
    if (p.startsWith('/communities')) return 'Topluluklar';
    if (p.startsWith('/teams')) return 'Takımlar';
    if (p.startsWith('/teknofest')) return 'Teknofest';
    if (p.startsWith('/quiz')) return 'Genç Quiz';
    if (p.startsWith('/youth-league')) return 'Gençlik Ligi';
    if (p.startsWith('/notifications')) return 'Bildirimler';
    if (p.startsWith('/messages')) return 'Mesajlar';
    if (p.startsWith('/bookmarks')) return 'Kaydedilenler';
    if (p.startsWith('/settings')) return 'Ayarlar';
    if (p.startsWith('/admin')) return 'Yönetim';
    if (p.startsWith('/create')) return 'Yeni Gönderi';
    return null;
  };

  const contextLabel = getContextLabel();

  const renderSearchResultsDropdown = () => (
    <AnimatePresence>
      {(searchFocused || mobileSearchOpen) && query.trim().length >= 2 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.15 }}
          className="absolute top-full left-0 right-0 mt-2 bg-[var(--md-sys-color-surface-container-high)] rounded-[24px] shadow-[var(--md-elevation-3)] overflow-hidden z-50"
        >
          {searchLoading ? (
            <div className="p-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
              Aranıyor...
            </div>
          ) : searchResults.length > 0 ? (
            <div className="py-2 max-h-72 overflow-y-auto">
              <div className="px-4 py-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                Kişiler
              </div>
              {searchResults.map((u: any) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    navigate(`/profile/${u.username}`);
                    setQuery('');
                    setSearchFocused(false);
                    setMobileSearchOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-[var(--md-sys-color-on-surface)]/8 text-left transition-colors cursor-pointer"
                >
                  <Avatar url={u.avatarUrl} name={u.displayName || u.username} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                        {u.displayName || u.username}
                      </span>
                      {u.isVerified && (
                        <VerifiedBadge iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      )}
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                      @{u.username}
                    </div>
                  </div>
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  navigate(`/explore?q=${encodeURIComponent(query.trim())}`);
                  setSearchFocused(false);
                  setMobileSearchOpen(false);
                }}
                className="flex items-center justify-between w-full px-4 py-3 mt-1 border-t border-[var(--md-sys-color-outline-variant)]/40 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/8 transition-colors cursor-pointer"
              >
                <span>&quot;{query}&quot; için tüm sonuçları gör</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Sonuç bulunamadı
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <header
      role="banner"
      className={cn(
        'sticky top-0 left-0 right-0 z-40 h-[64px] flex items-center justify-center transition-colors duration-200',
        isScrolled
          ? 'bg-[var(--md-sys-color-surface-container)]/95 backdrop-blur-xl shadow-[var(--md-elevation-1)]'
          : 'bg-[var(--md-sys-color-surface)]/95 backdrop-blur-xl'
      )}
    >
      <div className="w-full max-w-[1360px] px-3 sm:px-4 md:px-6 flex items-center justify-between h-full relative">
        {/* ===================== MOBILE M3 TOP APP BAR ===================== */}
        <div
          ref={mobileSearchContainerRef}
          className="md:hidden flex items-center justify-between w-full h-full relative"
        >
          <AnimatePresence mode="wait" initial={false}>
            {mobileSearchOpen ? (
              <motion.form
                key="mobile-search-bar"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2 w-full relative"
                role="search"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--md-sys-color-primary)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={mobileSearchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Genç Sosyal'de ara..."
                    aria-label="Genç Sosyal içinde ara"
                    className="w-full h-11 pl-10 pr-10 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        mobileSearchInputRef.current?.focus();
                      }}
                      aria-label="Aramayı temizle"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] p-1.5 rounded-full hover:bg-[var(--md-sys-color-on-surface)]/10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSearchOpen(false)}
                  className="px-3 py-2 text-xs font-semibold text-[var(--md-sys-color-primary)] rounded-full hover:bg-[var(--md-sys-color-primary)]/10 shrink-0 cursor-pointer"
                >
                  Vazgeç
                </button>
                {renderSearchResultsDropdown()}
              </motion.form>
            ) : (
              <motion.div
                key="mobile-standard-bar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="flex items-center justify-between w-full h-full"
              >
                {/* Left Actions */}
                <div className="flex items-center gap-0.5 shrink-0 z-10">
                  <button
                    type="button"
                    onClick={onMenuClick}
                    aria-label="Gezinme menüsünü aç"
                    className="flex items-center justify-center w-10 h-10 -ml-1 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 rounded-full transition-colors active:scale-95 cursor-pointer"
                  >
                    <Menu className="w-5 h-5 stroke-[2]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileSearchOpen(true)}
                    aria-label="Arama aç"
                    className={cn(
                      'flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                      isExploreActive
                        ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                        : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/8'
                    )}
                  >
                    <Search className="w-5 h-5 stroke-[1.9]" />
                  </button>
                </div>

                {/* Center Brand Wordmark (Preserved: Genç Sosyal, blue Sosyal) */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center pointer-events-auto">
                  <Link
                    to="/"
                    aria-label="Genç Sosyal Ana Sayfa"
                    className="group flex flex-col items-center justify-center select-none px-2 py-1 rounded-full"
                  >
                    <span className="text-[19px] font-black tracking-[-0.03em] leading-none text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                      <span>Genç</span>
                      <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
                    </span>
                    {contextLabel && (
                      <span className="text-[10px] font-semibold tracking-wide text-[var(--md-sys-color-on-surface-variant)] leading-none mt-1">
                        {contextLabel}
                      </span>
                    )}
                  </Link>
                </div>

                {/* Right Mobile Actions */}
                <div className="flex items-center gap-0.5 shrink-0 z-10">
                  {isAuthenticated ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate('/messages')}
                        aria-label="Mesajlar"
                        className={cn(
                          'relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                          isMessagesActive
                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                            : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/8'
                        )}
                      >
                        <Mail className="w-5 h-5 stroke-[1.9]" />
                        {unreadMessages > 0 && (
                          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9.5px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center">
                            {unreadMessages > 9 ? '9+' : unreadMessages}
                          </span>
                        )}
                      </button>

                      <div className="ml-0.5">
                        <UserMenu />
                      </div>
                    </>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate('/login')}
                      className="px-4 text-xs"
                    >
                      Giriş Yap
                    </Button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ===================== DESKTOP M3 TOP APP BAR ===================== */}
        <div className="hidden md:grid md:grid-cols-3 items-center w-full h-full gap-4">
          {/* 1. Left Zone: M3 Pill Search Bar */}
          <div className="flex items-center gap-3 min-w-0 justify-self-start w-full max-w-xs lg:max-w-[360px]">
            <div ref={searchContainerRef} className="w-full relative">
              <form onSubmit={handleSearchSubmit} className="w-full relative group" role="search">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                  <Search className="h-4 w-4 stroke-[2]" />
                </div>
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  placeholder="Kişi, proje veya konu ara..."
                  aria-label="Arama Yap"
                  className="w-full pl-11 pr-12 h-11 bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)]/85 focus:bg-[var(--md-sys-color-surface-container-lowest)] dark:focus:bg-[var(--md-sys-color-surface-container-highest)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)] rounded-full text-[13.5px] font-normal text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none transition-all"
                />

                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Aramayı temizle"
                    className="absolute inset-y-0 right-1.5 flex items-center justify-center w-8 h-8 my-auto rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/10 transition-all cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="absolute inset-y-0 right-3.5 flex items-center pointer-events-none">
                    <kbd className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-lowest)]/80 dark:bg-white/[0.08]">
                      ⌘K
                    </kbd>
                  </div>
                )}

                {renderSearchResultsDropdown()}
              </form>
            </div>
          </div>

          {/* 2. Center Zone: Centered "Genç Sosyal" Wordmark */}
          <div className="flex items-center justify-center justify-self-center">
            <Link
              to="/"
              aria-label="Genç Sosyal Ana Sayfa"
              className="group relative flex flex-col items-center justify-center select-none px-4 py-1.5 rounded-full transition-transform active:scale-[0.98]"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[22px] lg:text-[23px] font-black tracking-[-0.035em] text-[var(--md-sys-color-on-surface)] leading-none">
                  Genç
                </span>
                <span className="text-[22px] lg:text-[23px] font-black tracking-[-0.035em] text-[var(--md-sys-color-primary)] leading-none">
                  Sosyal
                </span>
              </div>
              {contextLabel && (
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--md-sys-color-on-surface-variant)] leading-none mt-1">
                  {contextLabel}
                </span>
              )}
            </Link>
          </div>

          {/* 3. Right Zone: M3 Action Icons */}
          <div className="flex items-center justify-end gap-1 justify-self-end shrink-0">
            <button
              type="button"
              onClick={() => navigate('/explore')}
              aria-label="Keşfet"
              title="Keşfet"
              className={cn(
                'flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                isExploreActive
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8'
              )}
            >
              <Compass className={cn('w-5 h-5', isExploreActive ? 'stroke-[2.2]' : 'stroke-[1.8]')} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={actualTheme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
              title={actualTheme === 'dark' ? 'Açık Tema' : 'Koyu Tema'}
              className="flex items-center justify-center w-10 h-10 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors active:scale-95 cursor-pointer"
            >
              {actualTheme === 'dark' ? (
                <Sun className="w-5 h-5 stroke-[1.8] text-amber-300" />
              ) : (
                <Moon className="w-5 h-5 stroke-[1.8]" />
              )}
            </button>

            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/messages')}
                  aria-label="Mesajlar"
                  title="Mesajlar"
                  className={cn(
                    'relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                    isMessagesActive
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8'
                  )}
                >
                  <Mail className={cn('w-5 h-5', isMessagesActive ? 'stroke-[2.2]' : 'stroke-[1.8]')} />
                  {unreadMessages > 0 && (
                    <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--md-sys-color-primary)] text-[10px] font-bold text-[var(--md-sys-color-on-primary)] flex items-center justify-center">
                      {unreadMessages > 9 ? '9+' : unreadMessages}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/notifications')}
                  aria-label="Bildirimler"
                  title="Bildirimler"
                  className={cn(
                    'relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-95 cursor-pointer',
                    isNotificationsActive
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8'
                  )}
                >
                  <Bell className={cn('w-5 h-5', isNotificationsActive ? 'stroke-[2.2]' : 'stroke-[1.8]')} />
                  {unreadNotifications > 0 && (
                    <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[10px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center">
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </span>
                  )}
                </button>

                <div className="ml-1.5">
                  <UserMenu />
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 ml-1">
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  Giriş Yap
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate('/register')}>
                  Kayıt Ol
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
