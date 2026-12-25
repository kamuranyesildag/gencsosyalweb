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
import { triggerPullToRefresh } from "../ui/PullToRefresh";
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
      if (path === "/" && window.scrollY <= 8) {
        e?.preventDefault();
        triggerPullToRefresh();
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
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

  const navItems = [
    {
      key: "home",
      label: "Akış",
      path: "/",
      icon: Home,
      active: homeActive,
      requiresAuth: false,
      badge: 0,
    },
    {
      key: "explore",
      label: "Keşfet",
      path: "/explore",
      icon: Search,
      active: exploreActive,
      requiresAuth: false,
      badge: 0,
    },
    {
      key: "scroll",
      label: "Scroll",
      path: "/scroll",
      icon: Clapperboard,
      active: scrollActive,
      requiresAuth: false,
      badge: 0,
    },
    {
      key: "communities",
      label: "Topluluk",
      path: "/communities",
      icon: Users,
      active: communitiesActive,
      requiresAuth: false,
      badge: 0,
    },
    {
      key: "messages",
      label: "Mesaj",
      path: "/messages",
      icon: MessageCircle,
      active: messagesActive,
      requiresAuth: true,
      badge: unreadMessages,
    },
  ];

  return (
    <>
      {/* Colorful Prismatic Floating Create (+) FAB Positioned Cleanly Above Capsule Dock */}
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
          className="md:hidden fixed bottom-[calc(92px+env(safe-area-inset-bottom,0px))] right-4 z-40 w-[52px] h-[52px] rounded-2xl gs-rainbow-plus-btn flex items-center justify-center cursor-pointer"
        >
          <Plus
            className={cn(
              "w-6 h-6 stroke-[2.7] transition-transform duration-200 ease-out drop-shadow-xs",
              isCreateMenuOpen && "rotate-45"
            )}
          />
        </motion.button>
      )}

      {/* Modern Liquid Frosted Glass Floating Bottom Navigation Dock */}
      <nav
        aria-label="Mobil Alt Gezinme Çubuğu"
        className="md:hidden fixed bottom-[calc(12px+env(safe-area-inset-bottom,0px))] inset-x-2.5 z-40 max-w-[460px] mx-auto select-none pointer-events-none"
      >
        <div className="pointer-events-auto gs-dock rounded-[26px] px-1.5 h-[66px] grid grid-cols-6 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                to={item.path}
                onClick={(e) => handleNavClick(item.path, item.requiresAuth, e)}
                aria-label={item.label}
                aria-current={item.active ? "page" : undefined}
                className="flex flex-col items-center justify-center h-full active:scale-92 transition-transform"
              >
                <span
                  className={cn(
                    "relative w-full max-w-[60px] h-[52px] rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150",
                    item.active
                      ? "text-[var(--md-sys-color-primary)]"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  {item.active && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                      transition={springSnappy}
                      className="absolute inset-0 rounded-[20px] bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center">
                    <Icon
                      className={cn(
                        "w-[19px] h-[19px] transition-transform duration-150",
                        item.active ? "stroke-[2.35] scale-105" : "stroke-[1.85]"
                      )}
                    />
                    {item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-[var(--md-sys-color-surface-container-low)] icon-anim-pop">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "relative z-10 text-[9.5px] leading-none tracking-tight transition-opacity",
                      item.active ? "font-bold opacity-100" : "font-medium opacity-80"
                    )}
                  >
                    {item.label}
                  </span>
                </span>
              </Link>
            );
          })}

          {/* 6. Profil */}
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
            className="flex flex-col items-center justify-center h-full select-none active:scale-92 transition-transform"
          >
            <span
              className={cn(
                "relative w-full max-w-[60px] h-[52px] rounded-[20px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150",
                profileActive
                  ? "text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              {profileActive && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "mobile-dock-active-pill"}
                  transition={springSnappy}
                  className="absolute inset-0 rounded-[20px] bg-[var(--lg-pill-active-bg)] ring-1 ring-[var(--lg-pill-active-border)]"
                />
              )}
              {isAuthenticated && user ? (
                <Avatar
                  url={user.avatarUrl}
                  name={user.displayName || user.username}
                  size="xs"
                  className={cn(
                    "relative z-10 w-[22px] h-[22px] rounded-full ring-[1.5px] transition-all",
                    profileActive
                      ? "ring-[var(--md-sys-color-primary)] scale-105"
                      : "ring-[var(--lg-border-outer)]"
                  )}
                />
              ) : (
                <User
                  className={cn(
                    "relative z-10 w-[19px] h-[19px]",
                    profileActive
                      ? "text-[var(--md-sys-color-primary)] stroke-[2.35] scale-105"
                      : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]"
                  )}
                />
              )}
              <span
                className={cn(
                  "relative z-10 text-[9.5px] leading-none tracking-tight transition-opacity",
                  profileActive ? "font-bold opacity-100" : "font-medium opacity-80"
                )}
              >
                Profil
              </span>
            </span>
          </Link>
        </div>
      </nav>
    </>
  );
}
