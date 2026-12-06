import React, { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import { useLongPress } from "../../hooks/useLongPress";
import { Home, Search, Clapperboard, MessageCircle, Plus, User } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { triggerHaptic } from "../../utils/haptics";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { cn } from "../../lib/utils";

export function MobileBottomNav() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openSwitcher } = useAccountSwitcherModal();
  const { unreadMessages, fetchUnread } = useUnreadStore();
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const { handlers: profileLongPressHandlers, consumeLongPressClick } = useLongPress({
    disabled: !isAuthenticated,
    onLongPress: () => {
      triggerHaptic("medium");
      openSwitcher();
    },
  });

  useEffect(() => {
    if (isAuthenticated) {
      fetchUnread();
    }
  }, [isAuthenticated, fetchUnread]);

  if (/^\/messages\/\d+/.test(location.pathname)) {
    return null;
  }

  const isActive = (path: string) => {
    if (path === "/") {
      return (
        location.pathname === "/" ||
        location.pathname === "/home" ||
        location.pathname === "/feed"
      );
    }
    return location.pathname.startsWith(path);
  };

  const handleNavClick = (path: string, requiresAuth?: boolean, e?: React.MouseEvent) => {
    triggerHaptic("selection");
    if (requiresAuth && !isAuthenticated) {
      e?.preventDefault();
      openModal();
      return;
    }
    if (isActive(path)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const homeActive = isActive("/");
  const exploreActive = isActive("/explore");
  const scrollActive = isActive("/scroll");
  const messagesActive = isActive("/messages");
  const createActive = isActive("/create");
  const profilePath = user ? `/profile/${user.username}` : "/login";
  const profileActive = user ? isActive(`/profile/${user.username}`) : false;

  const hideFloatingOrb =
    createActive ||
    scrollActive ||
    location.pathname.startsWith("/messages") ||
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/settings");

  const lensTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 460, damping: 32, mass: 0.72 };

  const renderActiveIndicators = () => (
    <>
      <motion.span
        layoutId="liquid-bottom-nav-lens"
        transition={lensTransition}
        className="absolute w-11 h-11 rounded-full liquid-glass-pill ring-1 ring-[var(--md-sys-color-primary)]/40 z-0"
      />
      <motion.span
        layoutId="liquid-bottom-nav-bar"
        transition={lensTransition}
        className="absolute bottom-[3px] w-4 h-[3px] rounded-full bg-[var(--md-sys-color-primary)] z-0"
      />
    </>
  );

  return (
    <>
      {/* Floating Create Orb above bottom dock with smooth spring mount/unmount */}
      <AnimatePresence>
        {!hideFloatingOrb && (
          <motion.button
            key="mobile-create-orb"
            type="button"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.65, y: 12, rotate: -35 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0, rotate: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.65, y: 10, rotate: 35 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.88, rotate: 45 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.1 }
                : { type: "spring", stiffness: 440, damping: 28, mass: 0.75 }
            }
            onClick={(e) => {
              triggerHaptic("medium");
              if (!isAuthenticated) {
                e.preventDefault();
                openModal();
                return;
              }
              navigate("/create");
            }}
            aria-label="Yeni Gönderi Oluştur"
            className="md:hidden fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] right-4 z-40 w-[52px] h-[52px] rounded-full liquid-glass-orb flex items-center justify-center cursor-pointer ring-1 ring-white/45 dark:ring-sky-300/35 will-change-transform"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Rounded Liquid Glass Bottom Dock */}
      <motion.nav
        aria-label="Mobil Alt Gezinme Çubuğu"
        initial={shouldReduceMotion ? { opacity: 1 } : { y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { type: "spring", stiffness: 380, damping: 30, mass: 0.8 }
        }
        className="md:hidden fixed bottom-[calc(10px+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 pointer-events-none select-none will-change-transform"
      >
        <div className="pointer-events-auto max-w-[392px] mx-auto w-full rounded-full liquid-glass-dock px-2 py-1.5">
          <div className="grid grid-cols-5 items-center h-[48px]">
            {/* 1. Ana Sayfa */}
            <Link
              to="/"
              onClick={(e) => handleNavClick("/", false, e)}
              aria-label="Ana Sayfa"
              aria-current={homeActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-90 transition-transform duration-150"
            >
              {homeActive && renderActiveIndicators()}
              <span
                key={`home-${homeActive ? "on" : "off"}`}
                className={cn("relative z-10 inline-flex items-center justify-center", homeActive && "icon-anim-home")}
              >
                <Home
                  className={cn(
                    "w-[21px] h-[21px] transition-colors duration-200",
                    homeActive
                      ? "text-[var(--md-sys-color-primary)] stroke-[2.3] fill-[var(--md-sys-color-primary)]/18"
                      : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                  )}
                />
              </span>
            </Link>

            {/* 2. Keşfet */}
            <Link
              to="/explore"
              onClick={(e) => handleNavClick("/explore", false, e)}
              aria-label="Keşfet"
              aria-current={exploreActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-90 transition-transform duration-150"
            >
              {exploreActive && renderActiveIndicators()}
              <span
                key={`explore-${exploreActive ? "on" : "off"}`}
                className={cn("relative z-10 inline-flex items-center justify-center", exploreActive && "icon-anim-tilt")}
              >
                <Search
                  className={cn(
                    "w-[21px] h-[21px] transition-colors duration-200",
                    exploreActive
                      ? "text-[var(--md-sys-color-primary)] stroke-[2.4]"
                      : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                  )}
                />
              </span>
            </Link>

            {/* 3. Scroll (Reels) */}
            <Link
              to="/scroll"
              onClick={(e) => handleNavClick("/scroll", false, e)}
              aria-label="Scroll"
              aria-current={scrollActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-90 transition-transform duration-150"
            >
              {scrollActive && renderActiveIndicators()}
              <span
                key={`scroll-${scrollActive ? "on" : "off"}`}
                className={cn("relative z-10 inline-flex items-center justify-center", scrollActive && "icon-anim-tilt")}
              >
                <Clapperboard
                  className={cn(
                    "w-[21px] h-[21px] transition-colors duration-200",
                    scrollActive
                      ? "text-[var(--md-sys-color-primary)] stroke-[2.3]"
                      : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                  )}
                />
              </span>
            </Link>

            {/* 4. Mesajlar */}
            <Link
              to="/messages"
              onClick={(e) => handleNavClick("/messages", true, e)}
              aria-label="Mesajlar"
              aria-current={messagesActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-90 transition-transform duration-150"
            >
              {messagesActive && renderActiveIndicators()}
              <span className="relative z-10 flex items-center justify-center">
                <span
                  key={`msg-${messagesActive ? "on" : "off"}`}
                  className={cn("inline-flex items-center justify-center", messagesActive && "icon-anim-pop")}
                >
                  <MessageCircle
                    className={cn(
                      "w-[21px] h-[21px] transition-colors duration-200",
                      messagesActive
                        ? "text-[var(--md-sys-color-primary)] stroke-[2.3]"
                        : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                    )}
                  />
                </span>
                {unreadMessages > 0 && (
                  <span
                    key={unreadMessages}
                    className="icon-anim-badge absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center shadow-sm tabular-nums"
                  >
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                )}
              </span>
            </Link>

            {/* 5. Profil (Basılı tutunca Hesap Değiştir açılır) */}
            <Link
              to={profilePath}
              {...profileLongPressHandlers}
              style={{ WebkitTouchCallout: "none", userSelect: "none" }}
              onClick={(e) => {
                if (consumeLongPressClick(e)) return;
                handleNavClick(profilePath, true, e);
              }}
              aria-label="Profil (Hesap değiştirmek için basılı tut)"
              aria-current={profileActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-90 transition-transform duration-150 select-none"
            >
              {profileActive && renderActiveIndicators()}
              <span
                key={`profile-${profileActive ? "on" : "off"}`}
                className={cn("relative z-10 inline-flex items-center justify-center", profileActive && "icon-anim-pop")}
              >
                {isAuthenticated && user ? (
                  <Avatar
                    url={user.avatarUrl}
                    name={user.displayName || user.username}
                    size="xs"
                    className={cn(
                      "w-7 h-7 rounded-full ring-2 transition-all",
                      profileActive
                        ? "ring-[var(--md-sys-color-primary)]"
                        : "ring-white/40 dark:ring-white/15"
                    )}
                  />
                ) : (
                  <User
                    className={cn(
                      "w-[21px] h-[21px] transition-colors duration-200",
                      profileActive
                        ? "text-[var(--md-sys-color-primary)] stroke-[2.3]"
                        : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                    )}
                  />
                )}
              </span>
            </Link>
          </div>
        </div>
      </motion.nav>
    </>
  );
}
