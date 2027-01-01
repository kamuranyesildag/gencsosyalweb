import React, { useEffect, useState, useCallback, startTransition } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import { useLongPress } from "../../hooks/useLongPress";
import {
  Home,
  Search,
  Clapperboard,
  MessageCircle,
  User,
} from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { triggerHaptic } from "../../utils/haptics";
import { triggerPullToRefresh } from "../ui/PullToRefresh";
import { cn } from "../../lib/utils";
import { prefetchRoute } from "../../lib/routePrefetch";

export const MobileBottomNav = React.memo(function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const openModal = useAuthModalStore((s) => s.openModal);
  const openSwitcher = useAccountSwitcherModal((s) => s.openSwitcher);
  const unreadMessages = useUnreadStore((s) => s.unreadMessages);
  const fetchUnread = useUnreadStore((s) => s.fetchUnread);
  const location = useLocation();
  const navigate = useNavigate();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  // Optimistic instant active highlight while React.startTransition mounts next route
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  useEffect(() => {
    setPendingPath(null);
  }, [location.pathname]);

  // Hide mobile dock cleanly when software keyboard opens on mobile viewports
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handleViewportResize = () => {
      const heightDiff = window.innerHeight - vv.height;
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      const isInputFocused =
        activeTag === "input" ||
        activeTag === "textarea" ||
        (document.activeElement as HTMLElement | null)?.isContentEditable === true;
      setKeyboardOpen(isInputFocused && heightDiff > 140);
    };
    vv.addEventListener("resize", handleViewportResize);
    window.addEventListener("focusin", handleViewportResize);
    window.addEventListener("focusout", handleViewportResize);
    return () => {
      vv.removeEventListener("resize", handleViewportResize);
      window.removeEventListener("focusin", handleViewportResize);
      window.removeEventListener("focusout", handleViewportResize);
    };
  }, []);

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

  const effectivePath = pendingPath ?? location.pathname;

  const isActive = useCallback(
    (path: string) => {
      if (path === "/") {
        return (
          effectivePath === "/" ||
          effectivePath === "/home" ||
          effectivePath === "/feed"
        );
      }
      return effectivePath.startsWith(path);
    },
    [effectivePath]
  );

  const handleNavClick = useCallback(
    (path: string, requiresAuth?: boolean, e?: React.MouseEvent) => {
      triggerHaptic("selection");
      if (requiresAuth && !isAuthenticated) {
        e?.preventDefault();
        openModal();
        return;
      }

      const alreadyOnPath =
        path === "/"
          ? location.pathname === "/" ||
            location.pathname === "/home" ||
            location.pathname === "/feed"
          : location.pathname.startsWith(path);

      if (alreadyOnPath) {
        e?.preventDefault();
        if (path === "/" && window.scrollY <= 8) {
          triggerPullToRefresh();
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      // Instant visual active highlight + non-blocking startTransition route switch
      if (e && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setPendingPath(path);
        prefetchRoute(path);
        startTransition(() => {
          navigate(path);
        });
      }
    },
    [isAuthenticated, openModal, location.pathname, navigate]
  );

  if (/^\/messages\/\d+/.test(location.pathname) || keyboardOpen) {
    return null;
  }

  const homeActive = isActive("/");
  const scrollActive = isActive("/scroll");
  const messagesActive = isActive("/messages");
  const exploreActive = isActive("/explore");
  const profilePath = user ? `/profile/${user.username}` : "/login";
  const profileActive = user ? isActive(`/profile/${user.username}`) : false;

  // 5-icon mobile dock order: Ana Sayfa, Reels/Scroll, Mesajlar, Keşfet + sağda Profil Avatarı
  const navItems = [
    {
      key: "home",
      label: "Ana Sayfa",
      path: "/",
      icon: Home,
      active: homeActive,
      requiresAuth: false,
      badge: 0,
    },
    {
      key: "scroll",
      label: "Reels",
      path: "/scroll",
      icon: Clapperboard,
      active: scrollActive,
      requiresAuth: false,
      badge: 0,
    },
    {
      key: "messages",
      label: "Mesajlar",
      path: "/messages",
      icon: MessageCircle,
      active: messagesActive,
      requiresAuth: true,
      badge: unreadMessages,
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
  ];

  // Edge-to-edge ultra-compact icon-only overlay bar on /scroll (ZERO mobile backdrop-filter)
  if (scrollActive && location.pathname.startsWith("/scroll")) {
    return (
      <nav
        aria-label="Mobil Alt Gezinme Çubuğu"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 select-none"
      >
        <div className="w-full bg-black/92 border-t border-white/10 pb-[env(safe-area-inset-bottom,0px)]">
          <div className="h-[48px] grid grid-cols-5 items-center px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  onMouseEnter={() => prefetchRoute(item.path)}
                  onTouchStart={() => prefetchRoute(item.path)}
                  onClick={(e) => handleNavClick(item.path, item.requiresAuth, e)}
                  aria-label={item.label}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center justify-center h-full transition-colors duration-100",
                    item.active ? "text-[#1D9BF0]" : "text-white/70 hover:text-white"
                  )}
                >
                  <span className="relative flex items-center justify-center">
                    <Icon
                      className={cn(
                        "w-[22px] h-[22px]",
                        item.active ? "stroke-[2.35]" : "stroke-[1.85]"
                      )}
                    />
                    {item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#F4212E] text-[9px] font-bold text-white flex items-center justify-center tabular-nums">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </span>
                </Link>
              );
            })}

            <Link
              to={profilePath}
              {...profileLongPressHandlers}
              onMouseEnter={() => prefetchRoute(profilePath)}
              onTouchStart={() => prefetchRoute(profilePath)}
              style={{ WebkitTouchCallout: "none", userSelect: "none" }}
              onClick={(e) => {
                if (consumeLongPressClick(e)) return;
                handleNavClick(profilePath, true, e);
              }}
              aria-label="Profil (Hesap değiştirmek için basılı tut)"
              aria-current={profileActive ? "page" : undefined}
              className="relative flex items-center justify-center h-full select-none transition-opacity duration-100"
            >
              {isAuthenticated && user ? (
                <Avatar
                  url={user.avatarUrl}
                  name={user.displayName || user.username}
                  size="xs"
                  className={cn(
                    "w-[24px] h-[24px] rounded-full ring-[1.5px]",
                    profileActive ? "ring-[#1D9BF0]" : "ring-white/40"
                  )}
                />
              ) : (
                <User
                  className={cn(
                    "w-[22px] h-[22px]",
                    profileActive ? "text-[#1D9BF0] stroke-[2.35]" : "text-white/70 stroke-[1.85]"
                  )}
                />
              )}
            </Link>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Mobil Alt Gezinme Çubuğu"
      className="md:hidden fixed bottom-[calc(12px+env(safe-area-inset-bottom,0px))] inset-x-4 z-40 max-w-[390px] mx-auto select-none pointer-events-none"
    >
      {/* Single-piece rounded high-opacity dark 5-icon capsule (ZERO mobile backdrop-filter, ZERO text labels) */}
      <div className="pointer-events-auto gs-dock rounded-full px-2 h-[58px] grid grid-cols-5 items-center">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              to={item.path}
              onMouseEnter={() => prefetchRoute(item.path)}
              onTouchStart={() => prefetchRoute(item.path)}
              onClick={(e) => handleNavClick(item.path, item.requiresAuth, e)}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              className="flex items-center justify-center h-full transition-opacity duration-100 active:opacity-80"
            >
              <span
                className={cn(
                  "relative w-12 h-11 rounded-full flex items-center justify-center transition-colors duration-100",
                  item.active
                    ? "bg-[#1D9BF0]/16 text-[#1D9BF0]"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <Icon
                  className={cn(
                    "w-[22px] h-[22px]",
                    item.active ? "stroke-[2.35]" : "stroke-[1.85]"
                  )}
                />
                {item.badge > 0 && (
                  <span className="absolute top-1.5 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#F4212E] text-[9.5px] font-bold text-white flex items-center justify-center tabular-nums ring-2 ring-[#121418]">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </span>
            </Link>
          );
        })}

        {/* 5. Circular User Avatar on the far right */}
        <Link
          to={profilePath}
          {...profileLongPressHandlers}
          onMouseEnter={() => prefetchRoute(profilePath)}
          onTouchStart={() => prefetchRoute(profilePath)}
          style={{ WebkitTouchCallout: "none", userSelect: "none" }}
          onClick={(e) => {
            if (consumeLongPressClick(e)) return;
            handleNavClick(profilePath, true, e);
          }}
          aria-label="Profil (Hesap değiştirmek için basılı tut)"
          aria-current={profileActive ? "page" : undefined}
          className="flex items-center justify-center h-full select-none transition-opacity duration-100 active:opacity-80"
        >
          <span
            className={cn(
              "relative w-12 h-11 rounded-full flex items-center justify-center transition-colors duration-100",
              profileActive && "bg-[#1D9BF0]/16"
            )}
          >
            {isAuthenticated && user ? (
              <Avatar
                url={user.avatarUrl}
                name={user.displayName || user.username}
                size="xs"
                className={cn(
                  "w-[26px] h-[26px] rounded-full ring-[2px]",
                  profileActive
                    ? "ring-[#1D9BF0]"
                    : "ring-[var(--lg-border-outer)]"
                )}
              />
            ) : (
              <User
                className={cn(
                  "w-[22px] h-[22px]",
                  profileActive
                    ? "text-[#1D9BF0] stroke-[2.35]"
                    : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.85]"
                )}
              />
            )}
          </span>
        </Link>
      </div>
    </nav>
  );
});
