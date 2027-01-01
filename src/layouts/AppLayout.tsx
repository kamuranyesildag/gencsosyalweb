import React, { Suspense, lazy, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { useGencOneSheet } from "../context/useGencOneSheet";
import { useAccountSwitcherModal } from "../context/useAccountSwitcherModal";
import { useThemeStore } from "../context/useTheme";
import { useCreateMenuStore } from "../context/useCreateMenu";
import { AppHeader } from "../components/navigation/AppHeader";
import { DesktopSidebar } from "../components/navigation/DesktopSidebar";
import { MobileBottomNav } from "../components/navigation/MobileBottomNav";
import { PageSilhouette } from "../components/ui/Skeleton";
import { PageTransition } from "../components/ui/PageTransition";
import { PullToRefresh } from "../components/ui/PullToRefresh";
import { prefetchCoreRoutesIdle } from "../lib/routePrefetch";

const EmergencyAlertBanner = lazy(() =>
  import("../components/emergency/EmergencyAlertBanner").then((m) => ({
    default: m.EmergencyAlertBanner,
  }))
);

// Heavy overlays, drawers & desktop-only panels are lazy-loaded on demand to keep initial JS lean
const RightSidebar = lazy(() =>
  import("../components/navigation/RightSidebar").then((m) => ({
    default: m.RightSidebar,
  }))
);
const MobileSidebarDrawer = lazy(() =>
  import("../components/navigation/MobileSidebarDrawer").then((m) => ({
    default: m.MobileSidebarDrawer,
  }))
);
const LoginBottomSheet = lazy(() =>
  import("../components/auth/LoginBottomSheet").then((m) => ({
    default: m.LoginBottomSheet,
  }))
);
const StoryCreateModal = lazy(() =>
  import("../components/StoryCreateModal").then((m) => ({
    default: m.StoryCreateModal,
  }))
);
const AnnouncementPopup = lazy(() =>
  import("../components/announcement/AnnouncementPopup").then((m) => ({
    default: m.AnnouncementPopup,
  }))
);
const GencOneCenterSheet = lazy(() =>
  import("../components/settings/GencOneCenterSheet").then((m) => ({
    default: m.GencOneCenterSheet,
  }))
);
const AccountSwitcherSheet = lazy(() =>
  import("../components/auth/AccountSwitcherSheet").then((m) => ({
    default: m.AccountSwitcherSheet,
  }))
);
const WelcomeIntroSheet = lazy(() =>
  import("../components/ui/WelcomeIntroSheet").then((m) => ({
    default: m.WelcomeIntroSheet,
  }))
);
const MobileAppPromptModal = lazy(() =>
  import("../components/ui/MobileAppPromptModal").then((m) => ({
    default: m.MobileAppPromptModal,
  }))
);
const GShieldNewSecurityNoticeModal = lazy(() =>
  import("../components/gshield/GShieldNewSecurityNoticeModal").then((m) => ({
    default: m.GShieldNewSecurityNoticeModal,
  }))
);
const ThemeStudioModal = lazy(() =>
  import("../components/ui/ThemeStudioModal").then((m) => ({
    default: m.ThemeStudioModal,
  }))
);
const CreateMenu = lazy(() =>
  import("../components/navigation/CreateMenu").then((m) => ({
    default: m.CreateMenu,
  }))
);

function useIsDesktopLg(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(min-width: 1024px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

export function AppLayout({ children }: { children?: React.ReactNode } = {}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [idlePopupsReady, setIdlePopupsReady] = useState(false);
  const { isLoading } = useAuthStore();
  const location = useLocation();
  const isDesktopLg = useIsDesktopLg();

  // Subscribe only to open flags so heavy modal chunks download ONLY when opened
  const isLoginSheetOpen = useAuthModalStore((s) => s.isOpen);
  const isStoryCreateOpen = useStoryCreateModalStore((s) => s.isOpen);
  const isGencOneOpen = useGencOneSheet((s) => s.isOpen);
  const isAccountSwitcherOpen = useAccountSwitcherModal((s) => s.isOpen);
  const isThemeStudioOpen = useThemeStore((s) => s.isStudioOpen);
  const isCreateMenuOpen = useCreateMenuStore((s) => s.isOpen);

  // Defer passive popups & quietly prefetch core tab chunks once browser is idle
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const runIdleTasks = () => {
      setIdlePopupsReady(true);
      prefetchCoreRoutesIdle();
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(runIdleTasks, {
        timeout: 1800,
      });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(runIdleTasks, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--md-sys-color-surface)] pt-6">
        <PageSilhouette pathname={location.pathname} />
      </div>
    );
  }

  const p = location.pathname;
  const isFeedRoute = p === "/" || p === "/home" || p === "/feed";
  const isProfilePage = p.startsWith("/profile");
  const isMessagesRoute = p.startsWith("/messages");
  const isExploreRoute = p.startsWith("/explore");
  const isScrollRoute = p.startsWith("/scroll");
  const isCreateRoute = p.startsWith("/create");
  const isAnalyticsRoute = p.startsWith("/analytics") || p.startsWith("/analizler");

  // Full-width multi-pane workspaces omit the 320px right discovery rail
  const isFullWorkspace =
    isAnalyticsRoute ||
    p.startsWith("/settings") ||
    p.startsWith("/admin") ||
    isMessagesRoute ||
    isScrollRoute ||
    p.startsWith("/communities") ||
    p.startsWith("/projects") ||
    p.startsWith("/teams") ||
    p.startsWith("/teknofest") ||
    p.startsWith("/quiz") ||
    p.startsWith("/youth-league") ||
    p.startsWith("/rehber");

  const hideGlobalHeader =
    isFeedRoute ||
    isProfilePage ||
    isAnalyticsRoute ||
    isMessagesRoute ||
    isExploreRoute ||
    isScrollRoute ||
    isCreateRoute ||
    p.startsWith("/settings");

  const isMessageThread = p.startsWith("/messages/") && p !== "/messages";
  const disablePullToRefresh =
    isMessagesRoute || isScrollRoute || isCreateRoute || p.startsWith("/admin");

  return (
    <div
      className={`${
        isScrollRoute
          ? "h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible bg-[#080A0E] md:bg-[var(--md-sys-color-surface)]"
          : "min-h-screen bg-[var(--md-sys-color-surface)]"
      } text-[var(--md-sys-color-on-surface)] font-sans flex flex-col relative`}
    >
      {/* 1. Sticky Top Header */}
      {!hideGlobalHeader && (
        <AppHeader onMenuClick={() => setIsMobileMenuOpen(true)} />
      )}

      {/* 1.5 Active Emergency Security Alert Banner (lazy-loaded off critical path) */}
      {idlePopupsReady && (
        <Suspense fallback={null}>
          <EmergencyAlertBanner />
        </Suspense>
      )}

      {/* 2. Mobile Navigation Drawer (loaded only when opened) */}
      {isMobileMenuOpen && (
        <Suspense fallback={null}>
          <MobileSidebarDrawer
            isOpen={isMobileMenuOpen}
            onClose={() => setIsMobileMenuOpen(false)}
          />
        </Suspense>
      )}

      {/* 3. Crisp 3-Column Editorial Desktop Grid (240px Rail + 640px Stream + 320px Right Column) */}
      <div className="w-full max-w-[1200px] mx-auto flex flex-1 relative z-10">
        {/* Left Navigation Rail (72px md-lg / 240px xl+) */}
        <aside
          aria-label="Sol Gezinme Menüsü"
          className={`hidden md:flex flex-col w-[72px] xl:w-[240px] sticky ${
            hideGlobalHeader ? "top-0 h-screen" : "top-[58px] h-[calc(100vh-58px)]"
          } gs-rail z-20 shrink-0`}
        >
          <div className="h-full overflow-hidden flex flex-col">
            <DesktopSidebar />
          </div>
        </aside>

        {/* Center Focused Editorial Stream (max-w-[620px] with 1px hairline border-r when paired with RightSidebar) */}
        <main
          id="main-content"
          className={`${
            isFullWorkspace
              ? "flex-1 min-w-0"
              : "w-full lg:max-w-[620px] flex-1 min-w-0 lg:border-r lg:border-[var(--lg-border)]"
          } flex flex-col ${
            isScrollRoute
              ? "bg-[#000000] md:bg-[var(--md-sys-color-surface)] h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible pb-0 md:pb-0"
              : `bg-[var(--md-sys-color-surface)] ${
                  isMessageThread || isCreateRoute
                    ? "pb-0"
                    : "pb-[calc(88px+env(safe-area-inset-bottom,0px))]"
                } ${isMessagesRoute || isCreateRoute ? "md:pb-0" : "md:pb-12"} ${
                  hideGlobalHeader ? "min-h-screen" : "min-h-[calc(100vh-58px)]"
                }`
          }`}
        >
          <PullToRefresh disabled={disablePullToRefresh}>
            <PageTransition>
              {children ?? <Outlet />}
            </PageTransition>
          </PullToRefresh>
        </main>

        {/* Right Discovery Column — mounted & fetched ONLY on desktop lg+ viewports */}
        {!isFullWorkspace && isDesktopLg && (
          <aside
            aria-label="Sağ Bilgi ve Keşif Paneli"
            className={`hidden lg:block w-[320px] sticky ${
              hideGlobalHeader ? "top-0 h-screen" : "top-[58px] h-[calc(100vh-58px)]"
            } px-5 py-4 shrink-0 bg-[var(--md-sys-color-surface)] overflow-y-auto no-scrollbar`}
          >
            <Suspense fallback={null}>
              <RightSidebar />
            </Suspense>
          </aside>
        )}
      </div>

      {/* Crisp Floating Frosted Mobile Bottom Navigation Dock (kept outside horizontal flex row) */}
      <MobileBottomNav />

      {/* On-Demand Lazy Global Overlays (0 KB downloaded until triggered) */}
      <Suspense fallback={null}>
        {isLoginSheetOpen && <LoginBottomSheet />}
        {isStoryCreateOpen && <StoryCreateModal />}
        {isGencOneOpen && <GencOneCenterSheet />}
        {isAccountSwitcherOpen && <AccountSwitcherSheet />}
        {isThemeStudioOpen && <ThemeStudioModal />}
        {isCreateMenuOpen && <CreateMenu />}
      </Suspense>

      {/* Idle-Deferred Passive Popups */}
      {idlePopupsReady && (
        <Suspense fallback={null}>
          <AnnouncementPopup />
          <GShieldNewSecurityNoticeModal />
          <WelcomeIntroSheet />
          <MobileAppPromptModal />
        </Suspense>
      )}
    </div>
  );
}
