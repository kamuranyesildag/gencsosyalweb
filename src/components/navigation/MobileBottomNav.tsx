import React, { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import { useCreateMenuStore } from "../../context/useCreateMenu";
import { useLongPress } from "../../hooks/useLongPress";
import {
  Home,
  Search,
  Clapperboard,
  Users,
  MessageCircle,
  Plus,
  User,
} from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { triggerHaptic } from "../../utils/haptics";
import { cn } from "../../lib/utils";
import { motion, useReducedMotion } from "motion/react";
import { springSnappy } from "../../lib/motion";

export function MobileBottomNav() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openSwitcher } = useAccountSwitcherModal();
  const { isOpen: isCreateMenuOpen, toggleCreateMenu } = useCreateMenuStore();
  const { unreadMessages, fetchUnread } = useUnreadStore();
  const location = useLocation();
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
  const communitiesActive = isActive("/communities");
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

  return (
    <>
      {/* Mint-Emerald Floating Create (+) FAB Positioned Cleanly Above Capsule Dock */}
      {!hideFloatingOrb && (
        <motion.button
          type="button"
          whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}
          onClick={() => {
            triggerHaptic("medium");
            toggleCreateMenu();
          }}
          aria-label="Oluştur menüsünü aç"
          aria-expanded={isCreateMenuOpen}
          className="md:hidden fixed bottom-[calc(88px+env(safe-area-inset-bottom,0px))] right-4 z-40 w-[52px] h-[52px] rounded-full gs-fab flex items-center justify-center cursor-pointer"
        >
          <Plus
            className={cn(
              "w-6 h-6 stroke-[2.5] transition-transform duration-200 ease-out",
              isCreateMenuOpen && "rotate-45"
            )}
          />
        </motion.button>
      )}

      {/* AgroSosyal Frosted Glass Floating 6-Icon Capsule Dock */}
      <nav
        aria-label="Mobil Alt Gezinme Çubuğu"
        className="md:hidden fixed bottom-[calc(14px+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 max-w-[440px] mx-auto select-none pointer-events-none"
      >
        <div className="pointer-events-auto gs-dock rounded-full px-1.5 h-[60px] grid grid-cols-6 items-center">
          {/* 1. Ana Sayfa */}
          <Link
            to="/"
            onClick={(e) => handleNavClick("/", false, e)}
            aria-label="Ana Sayfa"
            aria-current={homeActive ? "page" : undefined}
            className="flex items-center justify-center h-full active:scale-90 transition-transform"
          >
            <span
              className={cn(
                "relative w-11 h-10 rounded-full flex items-center justify-center transition-colors duration-150",
                homeActive
                  ? "text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {homeActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              <Home
                className={cn(
                  "relative z-10 w-[20px] h-[20px] transition-transform duration-150",
                  homeActive ? "stroke-[2.3] scale-105" : "stroke-[1.85]"
                )}
              />
            </span>
          </Link>

          {/* 2. Ara / Keşfet */}
          <Link
            to="/explore"
            onClick={(e) => handleNavClick("/explore", false, e)}
            aria-label="Ara"
            aria-current={exploreActive ? "page" : undefined}
            className="flex items-center justify-center h-full active:scale-90 transition-transform"
          >
            <span
              className={cn(
                "relative w-11 h-10 rounded-full flex items-center justify-center transition-colors duration-150",
                exploreActive
                  ? "text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {exploreActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              <Search
                className={cn(
                  "relative z-10 w-[20px] h-[20px] transition-transform duration-150",
                  exploreActive ? "stroke-[2.3] scale-105" : "stroke-[1.85]"
                )}
              />
            </span>
          </Link>

          {/* 3. Reels / Scroll */}
          <Link
            to="/scroll"
            onClick={(e) => handleNavClick("/scroll", false, e)}
            aria-label="Scroll"
            aria-current={scrollActive ? "page" : undefined}
            className="flex items-center justify-center h-full active:scale-90 transition-transform"
          >
            <span
              className={cn(
                "relative w-11 h-10 rounded-full flex items-center justify-center transition-colors duration-150",
                scrollActive
                  ? "text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {scrollActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              <Clapperboard
                className={cn(
                  "relative z-10 w-[20px] h-[20px] transition-transform duration-150",
                  scrollActive ? "stroke-[2.3] scale-105" : "stroke-[1.85]"
                )}
              />
            </span>
          </Link>

          {/* 4. Topluluklar */}
          <Link
            to="/communities"
            onClick={(e) => handleNavClick("/communities", false, e)}
            aria-label="Topluluklar"
            aria-current={communitiesActive ? "page" : undefined}
            className="flex items-center justify-center h-full active:scale-90 transition-transform"
          >
            <span
              className={cn(
                "relative w-11 h-10 rounded-full flex items-center justify-center transition-colors duration-150",
                communitiesActive
                  ? "text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {communitiesActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              <Users
                className={cn(
                  "relative z-10 w-[20px] h-[20px] transition-transform duration-150",
                  communitiesActive ? "stroke-[2.3] scale-105" : "stroke-[1.85]"
                )}
              />
            </span>
          </Link>

          {/* 5. Mesajlar */}
          <Link
            to="/messages"
            onClick={(e) => handleNavClick("/messages", true, e)}
            aria-label="Mesajlar"
            aria-current={messagesActive ? "page" : undefined}
            className="flex items-center justify-center h-full active:scale-90 transition-transform"
          >
            <span
              className={cn(
                "relative w-11 h-10 rounded-full flex items-center justify-center transition-colors duration-150",
                messagesActive
                  ? "text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {messagesActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              <MessageCircle
                className={cn(
                  "relative z-10 w-[20px] h-[20px] transition-transform duration-150",
                  messagesActive ? "stroke-[2.3] scale-105" : "stroke-[1.85]"
                )}
              />
              {unreadMessages > 0 && (
                <span className="absolute z-20 top-1 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-[var(--md-sys-color-surface-container-low)] icon-anim-pop">
                  {unreadMessages > 99 ? "99+" : unreadMessages}
                </span>
              )}
            </span>
          </Link>

          {/* 6. Profil Avatarı */}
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
            className="flex items-center justify-center h-full select-none active:scale-90 transition-transform"
          >
            <span className="relative w-11 h-10 rounded-full flex items-center justify-center">
              {profileActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-full bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              {isAuthenticated && user ? (
                <Avatar
                  url={user.avatarUrl}
                  name={user.displayName || user.username}
                  size="xs"
                  className={cn(
                    "relative z-10 w-[26px] h-[26px] rounded-full ring-2 transition-all",
                    profileActive
                      ? "ring-[var(--md-sys-color-primary)] scale-105"
                      : "ring-white/15"
                  )}
                />
              ) : (
                <User
                  className={cn(
                    "relative z-10 w-[20px] h-[20px]",
                    profileActive
                      ? "text-[var(--md-sys-color-primary)] stroke-[2.3] scale-105"
                      : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]"
                  )}
                />
              )}
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
}
