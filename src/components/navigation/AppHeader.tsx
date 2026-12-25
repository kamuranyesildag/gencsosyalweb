import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useThemeStore } from "../../context/useTheme";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useCreateMenuStore } from "../../context/useCreateMenu";
import { useLiveSearch } from "../../hooks/useLiveSearch";
import {
  Search,
  Bell,
  Mail,
  Menu,
  Sun,
  Moon,
  X,
  ArrowRight,
  Sparkles,
  Palette,
  Plus,
} from "lucide-react";
import { Button } from "../ui/Button";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";
import { UserMenu } from "./UserMenu";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../../lib/utils";
import { triggerHaptic } from "../../utils/haptics";
import { triggerPullToRefresh } from "../ui/PullToRefresh";

const HEADER_G_PATH = "M 78 28 A 36 36 0 1 0 85 52 L 52 52";

function MiniBrandGMark({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id="gs-header-g-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EA4335" />
          <stop offset="34%" stopColor="#FBBC05" />
          <stop offset="66%" stopColor="#34A853" />
          <stop offset="100%" stopColor="#4285F4" />
        </linearGradient>
      </defs>
      <path
        d={HEADER_G_PATH}
        fill="none"
        stroke="url(#gs-header-g-grad)"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface AppHeaderProps {
  onMenuClick?: () => void;
  hideOnMobile?: boolean;
}

export function AppHeader({ onMenuClick }: AppHeaderProps) {
  const { isAuthenticated } = useAuthStore();
  const { actualTheme, toggleTheme, openThemeStudio } = useThemeStore();
  const { isOpen: isCreateMenuOpen, toggleCreateMenu } = useCreateMenuStore();
  const {
    unreadNotifications,
    unreadMessages,
    fetchUnread,
    markNotificationsRead,
    markMessagesRead,
  } = useUnreadStore();

  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const desktopSearchWrapperRef = useRef<HTMLDivElement>(null);
  const mobileHeaderWrapperRef = useRef<HTMLDivElement>(null);

  const { results: searchResults, loading: searchLoading } = useLiveSearch(query, "users");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchUnread();
      const interval = setInterval(fetchUnread, 30000);
      const onFocus = () => fetchUnread();
      window.addEventListener("focus", onFocus);
      return () => {
        clearInterval(interval);
        window.removeEventListener("focus", onFocus);
      };
    }
  }, [isAuthenticated, fetchUnread]);

  useEffect(() => {
    setMobileSearchOpen(false);
    if (location.pathname === "/notifications") {
      markNotificationsRead();
    } else if (location.pathname.startsWith("/messages")) {
      markMessagesRead();
    }
  }, [location.pathname, markNotificationsRead, markMessagesRead]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isTyping =
        tag === "input" ||
        tag === "textarea" ||
        (document.activeElement as HTMLElement | null)?.isContentEditable;

      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !isTyping)) {
        e.preventDefault();
        desktopSearchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === "Escape") {
        if (searchFocused) {
          setSearchFocused(false);
          desktopSearchInputRef.current?.blur();
        }
        if (mobileSearchOpen) {
          setMobileSearchOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchFocused, mobileSearchOpen]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        desktopSearchWrapperRef.current &&
        !desktopSearchWrapperRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
      if (
        mobileSearchOpen &&
        mobileHeaderWrapperRef.current &&
        !mobileHeaderWrapperRef.current.contains(e.target as Node)
      ) {
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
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
      navigate("/explore");
    }
    setSearchFocused(false);
    setMobileSearchOpen(false);
  };

  const isNotificationsActive = location.pathname === "/notifications";
  const isMessagesActive = location.pathname.startsWith("/messages");

  const sectionSubtitle = (() => {
    const p = location.pathname;
    if (p.startsWith("/explore")) return "Keşfet";
    if (p.startsWith("/projects")) return "Projeler";
    if (p.startsWith("/communities")) return "Topluluklar";
    if (p.startsWith("/teams")) return "Takımlar";
    if (p.startsWith("/teknofest")) return "TEKNOFEST";
    if (p.startsWith("/quiz")) return "Genç Quiz";
    if (p.startsWith("/youth-league")) return "Gençlik Ligi";
    if (p.startsWith("/notifications")) return "Bildirimler";
    if (p.startsWith("/messages")) return "Mesajlar";
    if (p.startsWith("/bookmarks")) return "Kaydedilenler";
    if (p.startsWith("/invite")) return "Davet Et";
    if (p.startsWith("/settings")) return "Ayarlar";
    if (p.startsWith("/admin")) return "Yönetim";
    if (p.startsWith("/create")) return "Yeni Gönderi";
    return null;
  })();

  const renderLiveSearchDropdown = () => (
    <AnimatePresence>
      {(searchFocused || mobileSearchOpen) && query.trim().length >= 2 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.14 }}
          className="absolute top-full left-0 right-0 mt-2 liquid-glass-strong will-change-transform rounded-2xl overflow-hidden z-50"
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
                    setQuery("");
                    setSearchFocused(false);
                    setMobileSearchOpen(false);
                  }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-[var(--glass-tint-hover)] text-left transition-colors cursor-pointer"
                >
                  <Avatar
                    url={u.avatarUrl}
                    name={u.displayName || u.username}
                    size="sm"
                  />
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
                className="flex items-center justify-between w-full px-4 py-3 mt-1 border-t border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary-container)]/40 transition-colors cursor-pointer"
              >
                <span>&ldquo;{query}&rdquo; için tüm sonuçları gör</span>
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

  const isHomeRoute =
    location.pathname === "/" ||
    location.pathname === "/home" ||
    location.pathname === "/feed";

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isHomeRoute) {
      e.preventDefault();
      triggerHaptic("selection");
      triggerPullToRefresh();
    }
  };

  return (
    <header
      role="banner"
      className={cn(
        "sticky top-0 left-0 right-0 z-40 h-[58px] flex items-center justify-center liquid-glass-header",
        scrolled && "is-scrolled"
      )}
    >
      <div className="w-full max-w-[1200px] px-3.5 sm:px-5 flex items-center justify-between h-full">
        {/* ============================================================
            MOBILE HEADER (Zero-Overlap Modern Frosted Flex Layout)
           ============================================================ */}
        <div
          ref={mobileHeaderWrapperRef}
          className="md:hidden flex items-center justify-between gap-2 w-full h-full relative"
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
                  <Search className="w-4 h-4 text-[var(--md-sys-color-primary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={mobileSearchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Genç Sosyal'de ara..."
                    aria-label="Genç Sosyal içinde ara"
                    className="w-full h-10 pl-9 pr-9 rounded-full liquid-glass-input text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)] focus:ring-[3px] focus:ring-[var(--md-sys-color-primary)]/15"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        mobileSearchInputRef.current?.focus();
                      }}
                      aria-label="Aramayı temizle"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] p-1 rounded-full hover:bg-[var(--glass-tint-hover)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSearchOpen(false)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[var(--md-sys-color-primary)] rounded-full hover:bg-[var(--md-sys-color-primary-container)]/50 shrink-0 cursor-pointer"
                >
                  Vazgeç
                </button>
                {renderLiveSearchDropdown()}
              </motion.form>
            ) : (
              <motion.div
                key="mobile-standard-bar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="relative flex items-center justify-between gap-2 w-full h-full min-w-0"
              >
                {/* Left: Colorful Prismatic (+) Create Button + Modern Menu Trigger */}
                <div className="flex items-center gap-1.5 shrink-0 z-10">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("medium");
                      toggleCreateMenu();
                    }}
                    aria-label="Yeni içerik oluştur"
                    aria-expanded={isCreateMenuOpen}
                    title="Oluştur"
                    className="gs-rainbow-plus-btn flex items-center justify-center w-9 h-9 rounded-[12px] cursor-pointer"
                  >
                    <Plus
                      className={cn(
                        "w-[19px] h-[19px] stroke-[2.7] transition-transform duration-200 ease-out drop-shadow-xs",
                        isCreateMenuOpen && "rotate-45"
                      )}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("selection");
                      onMenuClick?.();
                    }}
                    aria-label="Gezinme menüsünü aç"
                    className="flex items-center justify-center w-9 h-9 rounded-[12px] bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-all active:scale-92 cursor-pointer"
                  >
                    <Menu className="w-[17px] h-[17px] stroke-[2.1]" />
                  </button>
                </div>

                {/* Center: Genç Sosyal Brand Mark (Tap on Home triggers logo refresh animation) */}
                <Link
                  to="/"
                  onClick={handleBrandClick}
                  aria-label="Genç Sosyal Ana Sayfa"
                  title={isHomeRoute ? "Akışı yenile" : "Ana Sayfa"}
                  className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center select-none active:scale-95 transition-transform max-w-[48%]"
                >
                  <span className="text-[17.5px] font-black tracking-[-0.035em] leading-none flex items-center gap-1.5 truncate">
                    <MiniBrandGMark size={18} />
                    <span className="flex items-center gap-0.5 truncate">
                      <span className="text-[var(--md-sys-color-on-surface)]">Genç</span>
                      <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
                    </span>
                  </span>
                  {sectionSubtitle && (
                    <span className="text-[10px] font-semibold text-[var(--md-sys-color-on-surface-variant)] leading-tight mt-0.5 truncate">
                      {sectionSubtitle}
                    </span>
                  )}
                </Link>

                {/* Right: Theme Switcher + Notification Bell */}
                <div className="flex items-center gap-1.5 shrink-0 z-10">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("selection");
                      toggleTheme();
                    }}
                    aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
                    title={actualTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
                    className="flex items-center justify-center w-9 h-9 rounded-[12px] bg-[var(--md-sys-color-surface-container)]/80 hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-all active:scale-92 cursor-pointer"
                  >
                    {actualTheme === "dark" ? (
                      <Sun className="w-[17px] h-[17px] stroke-[2] text-amber-400" />
                    ) : (
                      <Moon className="w-[17px] h-[17px] stroke-[2]" />
                    )}
                  </button>

                  {isAuthenticated ? (
                    <button
                      type="button"
                      data-tour="nav-notifications"
                      onClick={() => navigate("/notifications")}
                      aria-label="Bildirimler"
                      className={cn(
                        "relative flex items-center justify-center w-9 h-9 rounded-[12px] border transition-all active:scale-92 cursor-pointer",
                        isNotificationsActive
                          ? "bg-[var(--md-sys-color-primary)] border-transparent text-[var(--md-sys-color-on-primary)]"
                          : "bg-[var(--md-sys-color-surface-container)]/80 border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                      )}
                    >
                      <Bell className="w-[17px] h-[17px] stroke-[2]" />
                      {unreadNotifications > 0 && (
                        <span
                          key={unreadNotifications}
                          className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9.5px] font-bold text-white flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface)] tabular-nums"
                        >
                          {unreadNotifications > 9 ? "9+" : unreadNotifications}
                        </span>
                      )}
                    </button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate("/login")}
                      className="px-3.5 h-9 text-xs rounded-full"
                    >
                      Giriş
                    </Button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ============================================================
            DESKTOP HEADER (Colorful + & Brand + Command Search + Utility Capsule)
           ============================================================ */}
        <div className="hidden md:flex items-center justify-between w-full h-full gap-5">
          {/* Left: Colorful (+) Quick Create + Brand Lockup + Section Subtitle */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                toggleCreateMenu();
              }}
              aria-label="Yeni içerik oluştur"
              aria-expanded={isCreateMenuOpen}
              title="Hızlı Oluştur"
              className="gs-rainbow-plus-btn flex items-center justify-center w-9 h-9 rounded-[12px] shrink-0 cursor-pointer"
            >
              <Plus
                className={cn(
                  "w-[18px] h-[18px] stroke-[2.7] transition-transform duration-200 ease-out drop-shadow-xs",
                  isCreateMenuOpen && "rotate-45"
                )}
              />
            </button>

            <Link
              to="/"
              onClick={handleBrandClick}
              aria-label="Genç Sosyal Ana Sayfa"
              title={isHomeRoute ? "Akışı yenile" : "Ana Sayfa"}
              className="group flex items-center gap-2 select-none py-1 active:scale-[0.98] transition-transform"
            >
              <MiniBrandGMark size={21} />
              <span className="flex items-center gap-1">
                <span className="text-[20px] font-black tracking-[-0.035em] text-[var(--md-sys-color-on-surface)] leading-none">
                  Genç
                </span>
                <span className="text-[20px] font-black tracking-[-0.035em] text-[var(--md-sys-color-primary)] leading-none">
                  Sosyal
                </span>
              </span>
            </Link>

            {sectionSubtitle && (
              <>
                <span
                  className="h-4 w-px bg-[var(--lg-border-outer)] shrink-0"
                  aria-hidden="true"
                />
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)] tracking-tight truncate max-w-[140px]">
                  {sectionSubtitle}
                </span>
              </>
            )}
          </div>

          {/* Center: Global Command Search */}
          <div className="flex-1 max-w-[440px] mx-auto min-w-0">
            <div ref={desktopSearchWrapperRef} className="w-full relative">
              <form
                data-tour="header-search"
                onSubmit={handleSearchSubmit}
                className="w-full relative group"
                role="search"
              >
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
                  <Search className="h-4 w-4 stroke-[2]" />
                </div>
                <input
                  ref={desktopSearchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  placeholder="Kişi, proje veya konu ara..."
                  aria-label="Arama Yap"
                  className="w-full pl-10 pr-12 h-10 liquid-glass-input focus:border-[var(--md-sys-color-primary)] focus:ring-[3px] focus:ring-[var(--md-sys-color-primary)]/15 rounded-full text-[13.5px] font-normal text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none transition-all"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      desktopSearchInputRef.current?.focus();
                    }}
                    aria-label="Aramayı temizle"
                    className="absolute inset-y-0 right-1.5 flex items-center justify-center w-7 h-7 my-auto rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] transition-all cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                    <kbd className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--lg-border)]">
                      ⌘K
                    </kbd>
                  </div>
                )}
                {renderLiveSearchDropdown()}
              </form>
            </div>
          </div>

          {/* Right: Action Cluster */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => navigate("/ai")}
                aria-label="Genç AI'ı Aç"
                title="Genç AI"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary-container)] hover:opacity-90 text-[var(--md-sys-color-on-primary-container)] border border-[var(--md-sys-color-primary)]/25 text-xs font-bold transition-all active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Genç AI</span>
              </button>
            )}

            {/* Grouped Utility Capsule */}
            <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
              <button
                type="button"
                onClick={openThemeStudio}
                aria-label="Tema Stüdyosu"
                title="Tema Stüdyosu"
                className="group flex items-center justify-center w-8 h-8 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <Palette className="w-[17px] h-[17px] stroke-[1.9] icon-hover-tilt" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
                title={actualTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
                className="group flex items-center justify-center w-8 h-8 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <span
                  key={`desktop-theme-${actualTheme}`}
                  className="inline-flex items-center justify-center icon-anim-theme"
                >
                  {actualTheme === "dark" ? (
                    <Sun className="w-[17px] h-[17px] stroke-[1.9] text-amber-400" />
                  ) : (
                    <Moon className="w-[17px] h-[17px] stroke-[1.9]" />
                  )}
                </span>
              </button>

              {isAuthenticated && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate("/messages")}
                    aria-label="Mesajlar"
                    title="Mesajlar"
                    className={cn(
                      "group relative flex items-center justify-center w-8 h-8 rounded-full transition-colors active:scale-90 cursor-pointer",
                      isMessagesActive
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]"
                    )}
                  >
                    <Mail className="w-[17px] h-[17px] stroke-[1.9] icon-hover-lift" />
                    {unreadMessages > 0 && (
                      <span
                        key={unreadMessages}
                        className="icon-anim-badge absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--md-sys-color-primary)] text-[9.5px] font-bold text-[var(--md-sys-color-on-primary)] flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface)] tabular-nums"
                      >
                        {unreadMessages > 9 ? "9+" : unreadMessages}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    data-tour="nav-notifications"
                    onClick={() => navigate("/notifications")}
                    aria-label="Bildirimler"
                    title="Bildirimler"
                    className={cn(
                      "group relative flex items-center justify-center w-8 h-8 rounded-full transition-colors active:scale-90 cursor-pointer",
                      isNotificationsActive
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)]"
                    )}
                  >
                    <span
                      key={`d-bell-${unreadNotifications > 0 ? unreadNotifications : isNotificationsActive ? "on" : "off"}`}
                      className={cn(
                        "inline-flex items-center justify-center",
                        (unreadNotifications > 0 || isNotificationsActive) && "icon-anim-bell"
                      )}
                    >
                      <Bell className="w-[17px] h-[17px] stroke-[1.9] icon-hover-tilt" />
                    </span>
                    {unreadNotifications > 0 && (
                      <span
                        key={unreadNotifications}
                        className="icon-anim-badge absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9.5px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface)] tabular-nums"
                      >
                        {unreadNotifications > 9 ? "9+" : unreadNotifications}
                      </span>
                    )}
                  </button>
                </>
              )}
            </div>

            {isAuthenticated ? (
              <UserMenu />
            ) : (
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => navigate("/login")}>
                  Giriş Yap
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate("/register")}>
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
