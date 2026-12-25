import React, { useState } from "react";
import { Outlet, useLocation } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { AppHeader } from "../components/navigation/AppHeader";
import { DesktopSidebar } from "../components/navigation/DesktopSidebar";
import { MobileBottomNav } from "../components/navigation/MobileBottomNav";
import { RightSidebar } from "../components/navigation/RightSidebar";
import { LoginBottomSheet } from "../components/auth/LoginBottomSheet";
import { PageSilhouette } from "../components/ui/Skeleton";
import { PageTransition } from "../components/ui/PageTransition";
import { MobileSidebarDrawer } from "../components/navigation/MobileSidebarDrawer";
import { StoryCreateModal } from "../components/StoryCreateModal";
import { AnnouncementPopup } from "../components/announcement/AnnouncementPopup";
import { EmergencyAlertBanner } from "../components/emergency/EmergencyAlertBanner";
import { GencOneCenterSheet } from "../components/settings/GencOneCenterSheet";
import { AccountSwitcherSheet } from "../components/auth/AccountSwitcherSheet";
import { WelcomeIntroSheet } from "../components/ui/WelcomeIntroSheet";
import { MobileAppPromptModal } from "../components/ui/MobileAppPromptModal";
import { ThemeStudioModal } from "../components/ui/ThemeStudioModal";
import { CreateMenu } from "../components/navigation/CreateMenu";
import { PullToRefresh } from "../components/ui/PullToRefresh";

export function AppLayout({ children }: { children?: React.ReactNode } = {}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--md-sys-color-surface)] pt-6">
        <PageSilhouette pathname={location.pathname} />
      </div>
    );
  }

  const p = location.pathname;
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
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans flex flex-col relative">
      {/* 1. Sticky Top Header */}
      {!hideGlobalHeader && (
        <AppHeader onMenuClick={() => setIsMobileMenuOpen(true)} />
      )}

      {/* 1.5 Active Emergency Security Alert Banner */}
      <EmergencyAlertBanner />

      {/* 2. Mobile Navigation Drawer */}
      <MobileSidebarDrawer
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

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

        {/* Center Focused Editorial Stream (max-w-[640px] with 1px hairline border-r when paired with RightSidebar) */}
        <main
          id="main-content"
          className={`${
            isFullWorkspace
              ? "flex-1 min-w-0"
              : "w-full lg:max-w-[640px] flex-1 min-w-0 lg:border-r lg:border-[var(--lg-border)]"
          } bg-[var(--md-sys-color-surface)] ${
            isMessageThread || isCreateRoute || isScrollRoute
              ? "pb-0"
              : "pb-[calc(114px+env(safe-area-inset-bottom,0px))]"
          } ${isMessagesRoute || isCreateRoute || isScrollRoute ? "md:pb-0" : "md:pb-12"} ${
            hideGlobalHeader
              ? "min-h-screen"
              : "min-h-[calc(100vh-58px)]"
          }`}
        >
          <PullToRefresh disabled={disablePullToRefresh}>
            <PageTransition>
              {children ?? <Outlet />}
            </PageTransition>
          </PullToRefresh>
        </main>

        {/* Right Discovery Column (320px fixed width on lg+) */}
        {!isFullWorkspace && (
          <aside
            aria-label="Sağ Bilgi ve Keşif Paneli"
            className={`hidden lg:block w-[320px] sticky ${
              hideGlobalHeader ? "top-0 h-screen" : "top-[58px] h-[calc(100vh-58px)]"
            } px-5 py-4 shrink-0 bg-[var(--md-sys-color-surface)] overflow-y-auto no-scrollbar`}
          >
            <RightSidebar />
          </aside>
        )}

        {/* Crisp Floating Frosted Mobile Bottom Navigation Dock */}
        <MobileBottomNav />
      </div>

      {/* Global Overlays */}
      <LoginBottomSheet />
      <StoryCreateModal />
      <AnnouncementPopup />
      <GencOneCenterSheet />
      <AccountSwitcherSheet />
      <WelcomeIntroSheet />
      <MobileAppPromptModal />
      <ThemeStudioModal />
      <CreateMenu />
    </div>
  );
}
