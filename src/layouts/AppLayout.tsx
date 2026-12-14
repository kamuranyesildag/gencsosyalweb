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

export function AppLayout({ children }: { children?: React.ReactNode } = {}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-transparent pt-6">
        <PageSilhouette pathname={location.pathname} />
      </div>
    );
  }

  const isHomeRoute =
    location.pathname === "/" ||
    location.pathname === "/home" ||
    location.pathname === "/feed";
  const isProfilePage = location.pathname.startsWith("/profile");
  const isMessagesRoute = location.pathname.startsWith("/messages");
  const isExploreRoute = location.pathname.startsWith("/explore");
  const isScrollRoute = location.pathname.startsWith("/scroll");
  const isCreateRoute = location.pathname.startsWith("/create");
  const isAnalyticsRoute =
    location.pathname.startsWith("/analytics") ||
    location.pathname.startsWith("/analizler");

  const isWidePage =
    isHomeRoute ||
    isProfilePage ||
    isAnalyticsRoute ||
    location.pathname.startsWith("/settings") ||
    location.pathname.startsWith("/admin") ||
    isMessagesRoute ||
    isExploreRoute ||
    isScrollRoute ||
    isCreateRoute;

  const hideGlobalHeader =
    isProfilePage ||
    isAnalyticsRoute ||
    isMessagesRoute ||
    isExploreRoute ||
    isScrollRoute ||
    isCreateRoute;

  const isMessageThread =
    location.pathname.startsWith("/messages/") && location.pathname !== "/messages";

  return (
    <div className="min-h-screen bg-transparent text-[var(--md-sys-color-on-surface)] font-sans flex flex-col transition-colors relative">
      {/* 1. Sticky Top Header (Hidden on Profile, Messages, Explore, Scroll, Create) */}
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

      {/* 3. Responsive 3-Column Genç Sosyal Shell */}
      <div className="w-full max-w-[1360px] mx-auto flex flex-1 relative z-10">
        {/* Left Navigation Rail (84px md-lg) / Sidebar (260px xl+) */}
        <aside
          aria-label="Sol Gezinme Menüsü"
          className={`hidden md:flex flex-col w-[84px] xl:w-[260px] sticky ${
            hideGlobalHeader ? "top-0 h-screen" : "top-[64px] h-[calc(100vh-64px)]"
          } border-r border-[var(--lg-border)] bg-transparent z-20 shrink-0 transition-colors`}
        >
          <div className="h-full overflow-hidden flex flex-col">
            <DesktopSidebar />
          </div>
        </aside>

        {/* Main Content Pane */}
        <main
          id="main-content"
          className={`flex-1 min-w-0 bg-transparent ${
            isMessageThread || isCreateRoute || isScrollRoute
              ? "pb-0"
              : "pb-[calc(76px+env(safe-area-inset-bottom,0px))]"
          } ${isMessagesRoute || isCreateRoute || isScrollRoute ? "md:pb-0" : "md:pb-10"} ${
            hideGlobalHeader
              ? "min-h-screen"
              : "min-h-[calc(100vh-56px)] md:min-h-[calc(100vh-64px)]"
          } transition-colors`}
        >
          <PageTransition>
            {children ?? <Outlet />}
          </PageTransition>
        </main>

        {/* Right Discovery Column (Desktop Feed & Standard Views) */}
        {!isWidePage && (
          <aside
            aria-label="Sağ Bilgi ve Keşif Paneli"
            className={`hidden lg:block w-[296px] xl:w-[328px] sticky ${
              hideGlobalHeader ? "top-0 h-screen" : "top-[64px] h-[calc(100vh-64px)]"
            } px-4 py-4 xl:px-5 shrink-0 bg-transparent overflow-y-auto no-scrollbar transition-colors`}
          >
            <RightSidebar />
          </aside>
        )}

        {/* Floating Liquid Glass Mobile Bottom Navigation */}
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
