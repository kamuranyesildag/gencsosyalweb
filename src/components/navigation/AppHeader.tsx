import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useThemeStore } from "../../context/useTheme";
import { useUnreadStore } from "../../context/useUnreadStore";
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
  Compass,
  Sparkles,
  Palette,
} from "lucide-react";
import { Button } from "../ui/Button";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";
import { UserMenu } from "./UserMenu";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../../lib/utils";

interface AppHeaderProps {
  onMenuClick?: () => void;
  hideOnMobile?: boolean;
}

export function AppHeader({ onMenuClick }: AppHeaderProps) {
  const { isAuthenticated } = useAuthStore();
  const { actualTheme, toggleTheme, openThemeStudio } = useThemeStore();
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
  const isExploreActive = location.pathname.startsWith("/explore");

  const sectionSubtitle = (() => {
    const p = location.pathname;
    if (p.startsWith("/explore")) return "Keşfet";
    if (p.startsWith("/projects")) return "Projeler";
    if (p.startsWith("/communities")) return "Topluluklar";
    if (p.startsWith("/teams")) return "Takımlar";
    if (p.startsWith("/teknofest")) return "Teknofest";
    if (p.startsWith("/quiz")) return "Genç Quiz";
    if (p.startsWith("/youth-league")) return "Gençlik Ligi";
    if (p.startsWith("/notifications")) return "Bildirimler";
    if (p.startsWith("/messages")) return "Mesajlar";
    if (p.startsWith("/bookmarks")) return "Kaydedilenler";
    if (p.startsWith("/invite")) return "Arkadaşını Davet Et";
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
          className="absolute top-full left-0 right-0 mt-2 liquid-glass-strong will-change-transform rounded-[24px] overflow-hidden z-50"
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
                  className="flex items-center gap-3 w-full px-4 py-2.5 hover:bg-[var(--md-sys-color-on-surface)]/8 text-left transition-colors cursor-pointer"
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
                className="flex items-center justify-between w-full px-4 py-3 mt-1 border-t border-[var(--md-sys-color-outline-variant)]/40 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/8 transition-colors cursor-pointer"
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

  return (
    <header
      role="banner"
      className={cn(
        "sticky top-0 left-0 right-0 z-40 h-[52px] md:h-[64px] flex items-center justify-center liquid-glass-header transition-shadow duration-200",
        scrolled && "shadow-[var(--lg-shadow)]"
      )}
    >
      <div className="w-full max-w-[1360px] px-3 sm:px-4 md:px-6 flex items-center justify-between h-full relative">
        {/* MOBILE VIEW */}
        <div
          ref={mobileHeaderWrapperRef}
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
                    className="w-full h-9 pl-9 pr-9 rounded-full liquid-glass-input text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/70"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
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
                {renderLiveSearchDropdown()}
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
                {/* Left: Hamburger */}
                <div className="flex items-center gap-0.5 shrink-0 z-10">
                  <button
                    type="button"
                    onClick={onMenuClick}
                    aria-label="Gezinme menüsünü aç"
                    className="group flex items-center justify-center w-9 h-9 -ml-1 text-[var(--md-sys-color-on-surface)] hover:bg-white/40 dark:hover:bg-white/[0.08] rounded-full transition-colors active:scale-90 cursor-pointer"
                  >
                    <Menu className="w-[20px] h-[20px] stroke-[2] icon-hover-lift" />
                  </button>
                </div>

                {/* Center: Genç Sosyal Centered Brand */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center pointer-events-auto">
                  <Link
                    to="/"
                    aria-label="Genç Sosyal Ana Sayfa"
                    className="group flex flex-col items-center justify-center select-none px-2 py-0.5 rounded-full active:scale-[0.98] transition-transform"
                  >
                    <span className="text-[18px] font-black tracking-[-0.035em] leading-none text-[var(--md-sys-color-on-surface)] flex items-center gap-0.5">
                      <span>Genç</span>
                      <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
                    </span>
                    {sectionSubtitle && (
                      <span className="text-[9.5px] font-semibold tracking-wide text-[var(--md-sys-color-on-surface-variant)] leading-none mt-0.5">
                        {sectionSubtitle}
                      </span>
                    )}
                  </Link>
                </div>

                {/* Right: Genç AI + Theme + Notifications / Giriş */}
                <div className="flex items-center gap-0.5 shrink-0 z-10">
                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => navigate("/ai")}
                      aria-label="Genç AI"
                      title="Genç AI"
                      className="group flex items-center justify-center w-9 h-9 rounded-full text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/10 transition-colors active:scale-90 cursor-pointer"
                    >
                      <Sparkles className="w-[18px] h-[18px] stroke-[2]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={openThemeStudio}
                    aria-label="Tema Stüdyosunu aç"
                    title="Temalar"
                    className="group flex items-center justify-center w-9 h-9 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-90 cursor-pointer"
                  >
                    <Palette className="w-[18px] h-[18px] stroke-[1.95]" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
                    className="group flex items-center justify-center w-9 h-9 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-90 cursor-pointer"
                  >
                    <span key={`mobile-theme-${actualTheme}`} className="inline-flex items-center justify-center icon-anim-theme">
                      {actualTheme === "dark" ? (
                        <Sun className="w-[18px] h-[18px] stroke-[1.95] text-amber-300" />
                      ) : (
                        <Moon className="w-[18px] h-[18px] stroke-[1.95]" />
                      )}
                    </span>
                  </button>

                  {isAuthenticated ? (
                    <button
                      type="button"
                      data-tour="nav-notifications"
                      onClick={() => navigate("/notifications")}
                      aria-label="Bildirimler"
                      className={cn(
                        "group relative flex items-center justify-center w-9 h-9 rounded-full transition-colors active:scale-90 cursor-pointer",
                        isNotificationsActive
                          ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/40 dark:hover:bg-white/[0.08]"
                      )}
                    >
                      <span
                        key={`m-bell-${unreadNotifications > 0 ? unreadNotifications : isNotificationsActive ? "on" : "off"}`}
                        className={cn(
                          "inline-flex items-center justify-center",
                          (unreadNotifications > 0 || isNotificationsActive) && "icon-anim-bell"
                        )}
                      >
                        <Bell className="w-[18px] h-[18px] stroke-[1.95] icon-hover-tilt" />
                      </span>
                      {unreadNotifications > 0 && (
                        <span
                          key={unreadNotifications}
                          className="icon-anim-badge absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center shadow-sm tabular-nums"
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
                      className="px-3.5 text-xs ml-0.5"
                    >
                      Giriş
                    </Button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* DESKTOP VIEW */}
        <div className="hidden md:grid md:grid-cols-3 items-center w-full h-full gap-4">
          {/* Left: Global Search */}
          <div className="flex items-center gap-3 min-w-0 justify-self-start w-full max-w-xs lg:max-w-[360px]">
            <div ref={desktopSearchWrapperRef} className="w-full relative">
              <form
                data-tour="header-search"
                onSubmit={handleSearchSubmit}
                className="w-full relative group"
                role="search"
              >
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors">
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
                  className="w-full pl-11 pr-12 h-11 liquid-glass-input focus:bg-white/85 dark:focus:bg-white/[0.12] focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/70 rounded-full text-[13.5px] font-normal text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none transition-colors"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      desktopSearchInputRef.current?.focus();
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
                {renderLiveSearchDropdown()}
              </form>
            </div>
          </div>

          {/* Center: Genç Sosyal Centered Brand */}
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
              {sectionSubtitle && (
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--md-sys-color-on-surface-variant)] leading-none mt-1">
                  {sectionSubtitle}
                </span>
              )}
            </Link>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center justify-end gap-1 justify-self-end shrink-0">
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => navigate("/ai")}
                aria-label="Genç AI'ı Aç"
                title="Bağımsız Genç AI'ı Aç"
                className="inline-flex items-center gap-1.5 h-9 px-3 mr-1 rounded-full bg-[var(--md-sys-color-primary)]/12 hover:bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/25 text-xs font-bold transition-all active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Genç AI</span>
              </button>
            )}

            <button
              type="button"
              data-tour="nav-explore"
              onClick={() => navigate("/explore")}
              aria-label="Keşfet"
              title="Keşfet"
              className={cn(
                "group flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-90 cursor-pointer",
                isExploreActive
                  ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/40 dark:hover:bg-white/[0.08]"
              )}
            >
              <Compass
                className={cn(
                  "w-5 h-5 icon-hover-compass",
                  isExploreActive ? "stroke-[2.2] icon-anim-tilt" : "stroke-[1.8]"
                )}
              />
            </button>

            <button
              type="button"
              onClick={openThemeStudio}
              aria-label="Tema Stüdyosu"
              title="Tema Stüdyosu"
              className="group flex items-center justify-center w-10 h-10 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-90 cursor-pointer"
            >
              <Palette className="w-5 h-5 stroke-[1.8] icon-hover-tilt" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
              title={actualTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
              className="group flex items-center justify-center w-10 h-10 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-90 cursor-pointer"
            >
              <span key={`desktop-theme-${actualTheme}`} className="inline-flex items-center justify-center icon-anim-theme">
                {actualTheme === "dark" ? (
                  <Sun className="w-5 h-5 stroke-[1.8] text-amber-300" />
                ) : (
                  <Moon className="w-5 h-5 stroke-[1.8]" />
                )}
              </span>
            </button>

            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/messages")}
                  aria-label="Mesajlar"
                  title="Mesajlar"
                  className={cn(
                    "group relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-90 cursor-pointer",
                    isMessagesActive
                      ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/40 dark:hover:bg-white/[0.08]"
                  )}
                >
                  <Mail
                    className={cn(
                      "w-5 h-5 icon-hover-lift",
                      isMessagesActive ? "stroke-[2.2] icon-anim-pop" : "stroke-[1.8]"
                    )}
                  />
                  {unreadMessages > 0 && (
                    <span
                      key={unreadMessages}
                      className="icon-anim-badge absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--md-sys-color-primary)] text-[10px] font-bold text-[var(--md-sys-color-on-primary)] flex items-center justify-center tabular-nums"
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
                    "group relative flex items-center justify-center w-10 h-10 rounded-full transition-colors active:scale-90 cursor-pointer",
                    isNotificationsActive
                      ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/40 dark:hover:bg-white/[0.08]"
                  )}
                >
                  <span
                    key={`d-bell-${unreadNotifications > 0 ? unreadNotifications : isNotificationsActive ? "on" : "off"}`}
                    className={cn(
                      "inline-flex items-center justify-center",
                      (unreadNotifications > 0 || isNotificationsActive) && "icon-anim-bell"
                    )}
                  >
                    <Bell
                      className={cn(
                        "w-5 h-5 icon-hover-tilt",
                        isNotificationsActive ? "stroke-[2.2]" : "stroke-[1.8]"
                      )}
                    />
                  </span>
                  {unreadNotifications > 0 && (
                    <span
                      key={unreadNotifications}
                      className="icon-anim-badge absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[10px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center tabular-nums"
                    >
                      {unreadNotifications > 9 ? "9+" : unreadNotifications}
                    </span>
                  )}
                </button>

                <div className="ml-1.5">
                  <UserMenu />
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 ml-1">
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
