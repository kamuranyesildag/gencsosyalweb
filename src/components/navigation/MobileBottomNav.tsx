import React, { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { useUnreadStore } from "../../context/useUnreadStore";
import { useAccountSwitcherModal } from "../../context/useAccountSwitcherModal";
import { useCreateMenuStore } from "../../context/useCreateMenu";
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
    : { type: "spring" as const, stiffness: 390, damping: 27, mass: 0.78 };

  const itemEntrance = (index: number) =>
    shouldReduceMotion
      ? { initial: { opacity: 1 }, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0, y: 16, scale: 0.72 },
          animate: { opacity: 1, y: 0, scale: 1 },
          transition: {
            type: "spring" as const,
            stiffness: 410,
            damping: 24,
            mass: 0.72,
            delay: 0.09 + index * 0.045,
          },
        };

  const renderActiveLens = () => (
    <>
      <motion.span
        layoutId="liquid-bottom-nav-lens"
        transition={lensTransition}
        className="absolute inset-x-1.5 inset-y-1 rounded-[24px] liquid-glass-lens z-0 pointer-events-none"
      />
      <motion.span
        layoutId="liquid-bottom-nav-bar"
        transition={lensTransition}
        className="absolute bottom-[5px] w-4 h-[2.5px] rounded-full bg-[var(--md-sys-color-primary)] shadow-[0_0_8px_var(--md-sys-color-primary)] z-0 pointer-events-none"
      />
    </>
  );

  return (
    <>
      {/* Floating Liquid Glass Create Orb with elastic spring entrance */}
      <AnimatePresence>
        {!hideFloatingOrb && (
          <motion.button
            key="mobile-create-orb"
            type="button"
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.45, y: 26, rotate: -65 }
            }
            animate={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0, rotate: 0 }
            }
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.55, y: 16, rotate: 45 }
            }
            whileTap={shouldReduceMotion ? undefined : { scale: 0.86 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.1 }
                : { type: "spring", stiffness: 360, damping: 22, mass: 0.78, delay: 0.22 }
            }
            onClick={() => {
              triggerHaptic("medium");
              toggleCreateMenu();
            }}
            aria-label="Oluştur menüsünü aç"
            aria-expanded={isCreateMenuOpen}
            className="md:hidden fixed bottom-[calc(82px+env(safe-area-inset-bottom,0px))] right-4 z-40 w-[54px] h-[54px] rounded-full liquid-glass-orb flex items-center justify-center cursor-pointer ring-1 ring-white/35 overflow-hidden will-change-transform"
          >
            {/* Top specular reflection arc */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-1 h-4 rounded-full bg-gradient-to-b from-white/40 to-transparent"
            />
            <motion.span
              animate={{ rotate: isCreateMenuOpen ? 45 : 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.05 }
                  : { type: "spring", stiffness: 420, damping: 24 }
              }
              className="relative z-10 inline-flex items-center justify-center"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Curved Liquid Glass Bottom Dock with Entrance Animation */}
      <motion.nav
        aria-label="Mobil Alt Gezinme Çubuğu"
        initial={
          shouldReduceMotion
            ? { opacity: 1 }
            : { y: 72, opacity: 0, scale: 0.88 }
        }
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { type: "spring", stiffness: 310, damping: 24, mass: 0.84 }
        }
        className="md:hidden fixed bottom-[calc(10px+env(safe-area-inset-bottom,0px))] inset-x-3 z-40 pointer-events-none select-none will-change-transform"
      >
        <div className="pointer-events-auto relative max-w-[396px] mx-auto w-full rounded-[34px] liquid-glass-dock px-2 py-1.5 overflow-hidden">
          {/* Curved Top Specular Glass Arc */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/75 dark:via-white/35 to-transparent"
          />

          {/* One-time Entrance Liquid Light Sweep */}
          {!shouldReduceMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ x: "-130%", opacity: 0 }}
              animate={{ x: "230%", opacity: [0, 0.7, 0] }}
              transition={{ duration: 1.05, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-y-0 w-24 -skew-x-20 bg-gradient-to-r from-transparent via-white/45 dark:via-white/20 to-transparent z-0"
            />
          )}

          <div className="relative z-10 grid grid-cols-5 items-center h-[54px]">
            {/* 1. Ana Sayfa */}
            <motion.div {...itemEntrance(0)} className="h-full">
              <Link
                to="/"
                onClick={(e) => handleNavClick("/", false, e)}
                aria-label="Ana Sayfa"
                aria-current={homeActive ? "page" : undefined}
                className="relative flex items-center justify-center h-full rounded-[26px] group"
              >
                {homeActive && renderActiveLens()}
                <motion.span
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.82 }}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { y: homeActive ? -1.5 : 0, scale: homeActive ? 1.08 : 1 }
                  }
                  transition={lensTransition}
                  className="relative z-10 inline-flex items-center justify-center"
                >
                  <Home
                    className={cn(
                      "w-[22px] h-[22px] transition-colors duration-200",
                      homeActive
                        ? "text-[var(--md-sys-color-primary)] stroke-[2.35] fill-[var(--md-sys-color-primary)]/18"
                        : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                    )}
                  />
                </motion.span>
              </Link>
            </motion.div>

            {/* 2. Keşfet */}
            <motion.div {...itemEntrance(1)} className="h-full">
              <Link
                to="/explore"
                onClick={(e) => handleNavClick("/explore", false, e)}
                aria-label="Keşfet"
                aria-current={exploreActive ? "page" : undefined}
                className="relative flex items-center justify-center h-full rounded-[26px] group"
              >
                {exploreActive && renderActiveLens()}
                <motion.span
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.82 }}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { y: exploreActive ? -1.5 : 0, scale: exploreActive ? 1.08 : 1 }
                  }
                  transition={lensTransition}
                  className="relative z-10 inline-flex items-center justify-center"
                >
                  <Search
                    className={cn(
                      "w-[22px] h-[22px] transition-colors duration-200",
                      exploreActive
                        ? "text-[var(--md-sys-color-primary)] stroke-[2.45]"
                        : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                    )}
                  />
                </motion.span>
              </Link>
            </motion.div>

            {/* 3. Scroll (Reels) */}
            <motion.div {...itemEntrance(2)} className="h-full">
              <Link
                to="/scroll"
                onClick={(e) => handleNavClick("/scroll", false, e)}
                aria-label="Scroll"
                aria-current={scrollActive ? "page" : undefined}
                className="relative flex items-center justify-center h-full rounded-[26px] group"
              >
                {scrollActive && renderActiveLens()}
                <motion.span
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.82 }}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { y: scrollActive ? -1.5 : 0, scale: scrollActive ? 1.08 : 1 }
                  }
                  transition={lensTransition}
                  className="relative z-10 inline-flex items-center justify-center"
                >
                  <Clapperboard
                    className={cn(
                      "w-[22px] h-[22px] transition-colors duration-200",
                      scrollActive
                        ? "text-[var(--md-sys-color-primary)] stroke-[2.35]"
                        : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                    )}
                  />
                </motion.span>
              </Link>
            </motion.div>

            {/* 4. Mesajlar */}
            <motion.div {...itemEntrance(3)} className="h-full">
              <Link
                to="/messages"
                onClick={(e) => handleNavClick("/messages", true, e)}
                aria-label="Mesajlar"
                aria-current={messagesActive ? "page" : undefined}
                className="relative flex items-center justify-center h-full rounded-[26px] group"
              >
                {messagesActive && renderActiveLens()}
                <motion.span
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.82 }}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { y: messagesActive ? -1.5 : 0, scale: messagesActive ? 1.08 : 1 }
                  }
                  transition={lensTransition}
                  className="relative z-10 flex items-center justify-center"
                >
                  <MessageCircle
                    className={cn(
                      "w-[22px] h-[22px] transition-colors duration-200",
                      messagesActive
                        ? "text-[var(--md-sys-color-primary)] stroke-[2.35]"
                        : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                    )}
                  />
                  {unreadMessages > 0 && (
                    <span
                      key={unreadMessages}
                      className="icon-anim-badge absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-[9px] font-bold text-[var(--md-sys-color-on-error)] flex items-center justify-center shadow-sm tabular-nums"
                    >
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  )}
                </motion.span>
              </Link>
            </motion.div>

            {/* 5. Profil (Basılı tutunca Hesap Değiştir açılır) */}
            <motion.div {...itemEntrance(4)} className="h-full">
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
                className="relative flex items-center justify-center h-full rounded-[26px] group select-none"
              >
                {profileActive && renderActiveLens()}
                <motion.span
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.82 }}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { y: profileActive ? -1.5 : 0, scale: profileActive ? 1.08 : 1 }
                  }
                  transition={lensTransition}
                  className="relative z-10 inline-flex items-center justify-center"
                >
                  {isAuthenticated && user ? (
                    <Avatar
                      url={user.avatarUrl}
                      name={user.displayName || user.username}
                      size="xs"
                      className={cn(
                        "w-7 h-7 rounded-full ring-2 transition-all",
                        profileActive
                          ? "ring-[var(--md-sys-color-primary)] shadow-[0_0_10px_color-mix(in_srgb,var(--md-sys-color-primary)_45%,transparent)]"
                          : "ring-white/55 dark:ring-white/20"
                      )}
                    />
                  ) : (
                    <User
                      className={cn(
                        "w-[22px] h-[22px] transition-colors duration-200",
                        profileActive
                          ? "text-[var(--md-sys-color-primary)] stroke-[2.35]"
                          : "text-[var(--md-sys-color-on-surface-variant)] stroke-[1.9]"
                      )}
                    />
                  )}
                </motion.span>
              </Link>
            </motion.div>
          </div>
        </div>
      </motion.nav>
    </>
  );
}
