import React, { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import { useLongPress } from "../../hooks/useLongPress";
import { Home, Search, Users, MessageCircle, Plus, User } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { triggerHaptic } from "../../utils/haptics";
import { motion } from "motion/react";
import { cn } from "../../lib/utils";

export function MobileBottomNav() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openSwitcher } = useAccountSwitcherModal();
  const { unreadMessages, fetchUnread } = useUnreadStore();
  const location = useLocation();
  const navigate = useNavigate();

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
  const communitiesActive = isActive("/communities") || isActive("/teams");
  const messagesActive = isActive("/messages");
  const createActive = isActive("/create");
  const profilePath = user ? `/profile/${user.username}` : "/login";
  const profileActive = user ? isActive(`/profile/${user.username}`) : false;

  const hideFloatingOrb =
    createActive ||
    location.pathname.startsWith("/messages") ||
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/settings");

  return (
    <>
      {/* Floating Create Orb above bottom dock */}
      {!hideFloatingOrb && (
        <button
          type="button"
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
          className="md:hidden fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] right-4 z-40 w-[52px] h-[52px] rounded-full liquid-glass-orb flex items-center justify-center active:scale-90 transition-transform cursor-pointer ring-1 ring-white/45 dark:ring-sky-300/35"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      )}

      {/* Floating Rounded Liquid Glass Bottom Dock */}
      <nav
        aria-label="Mobil Alt Gezinme Çubuğu"
        className="md:hidden fixed bottom-[calc(10px+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 pointer-events-none select-none"
      >
        <div className="pointer-events-auto max-w-[392px] mx-auto w-full rounded-full liquid-glass-dock px-2 py-1.5">
          <div className="grid grid-cols-5 items-center h-[48px]">
            {/* 1. Ana Sayfa */}
            <Link
              to="/"
              onClick={(e) => handleNavClick("/", false, e)}
              aria-label="Ana Sayfa"
              aria-current={homeActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-95 transition-transform"
            >
              {homeActive && (
                <motion.span
                  layoutId="liquid-bottom-nav-lens"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute w-11 h-11 rounded-full liquid-glass-pill ring-1 ring-[var(--md-sys-color-primary)]/40 -z-10"
                />
              )}
              <Home
                className={cn(
                  "w-[21px] h-[21px] transition-colors duration-200",
                  homeActive
                    ? "text-[var(--md-sys-color-primary)] stroke-[2.3] fill-[var(--md-sys-color-primary)]/18"
                    : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                )}
              />
            </Link>

            {/* 2. Keşfet */}
            <Link
              to="/explore"
              onClick={(e) => handleNavClick("/explore", false, e)}
              aria-label="Keşfet"
              aria-current={exploreActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-95 transition-transform"
            >
              {exploreActive && (
                <motion.span
                  layoutId="liquid-bottom-nav-lens"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute w-11 h-11 rounded-full liquid-glass-pill ring-1 ring-[var(--md-sys-color-primary)]/40 -z-10"
                />
              )}
              <Search
                className={cn(
                  "w-[21px] h-[21px] transition-colors duration-200",
                  exploreActive
                    ? "text-[var(--md-sys-color-primary)] stroke-[2.4]"
                    : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                )}
              />
            </Link>

            {/* 3. Topluluklar */}
            <Link
              to="/communities"
              onClick={(e) => handleNavClick("/communities", false, e)}
              aria-label="Topluluklar"
              aria-current={communitiesActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-95 transition-transform"
            >
              {communitiesActive && (
                <motion.span
                  layoutId="liquid-bottom-nav-lens"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute w-11 h-11 rounded-full liquid-glass-pill ring-1 ring-[var(--md-sys-color-primary)]/40 -z-10"
                />
              )}
              <Users
                className={cn(
                  "w-[21px] h-[21px] transition-colors duration-200",
                  communitiesActive
                    ? "text-[var(--md-sys-color-primary)] stroke-[2.3]"
                    : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                )}
              />
            </Link>

            {/* 4. Mesajlar */}
            <Link
              to="/messages"
              onClick={(e) => handleNavClick("/messages", true, e)}
              aria-label="Mesajlar"
              aria-current={messagesActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full rounded-full group active:scale-95 transition-transform"
            >
              {messagesActive && (
                <motion.span
                  layoutId="liquid-bottom-nav-lens"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute w-11 h-11 rounded-full liquid-glass-pill ring-1 ring-[var(--md-sys-color-primary)]/40 -z-10"
                />
              )}
              <span className="relative flex items-center justify-center">
                <MessageCircle
                  className={cn(
                    "w-[21px] h-[21px] transition-colors duration-200",
                    messagesActive
                      ? "text-[var(--md-sys-color-primary)] stroke-[2.3]"
                      : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                  )}
                />
                {unreadMessages > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center shadow-sm">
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
              className="relative flex items-center justify-center h-full rounded-full group active:scale-95 transition-transform select-none"
            >
              {profileActive && (
                <motion.span
                  layoutId="liquid-bottom-nav-lens"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute w-11 h-11 rounded-full liquid-glass-pill ring-1 ring-[var(--md-sys-color-primary)]/40 -z-10"
                />
              )}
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
            </Link>
          </div>
        </div>
      </nav>
    </>
  );
}
