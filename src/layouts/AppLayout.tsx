import React, { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { useUnreadStore } from "../context/useUnreadStore";
import { AppHeader } from "../components/navigation/AppHeader";
import { DesktopSidebar } from "../components/navigation/DesktopSidebar";
import { MobileBottomNav } from "../components/navigation/MobileBottomNav";
import { RightSidebar } from "../components/navigation/RightSidebar";
import { LoginBottomSheet } from "../components/auth/LoginBottomSheet";
import { BrandGLogoLoader } from "../components/ui/BrandGLogoAnimation";
import { PageTransition } from "../components/ui/PageTransition";
import { MobileSidebarDrawer } from "../components/navigation/MobileSidebarDrawer";
import { StoryCreateModal } from "../components/StoryCreateModal";
import { AnnouncementPopup } from "../components/announcement/AnnouncementPopup";
import { EmergencyAlertBanner } from "../components/emergency/EmergencyAlertBanner";

export function AppLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isLoading, isAuthenticated } = useAuthStore();
  const { fetchUnread, markNotificationsRead, markMessagesRead } = useUnreadStore();
  const location = useLocation();

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    const onFocus = () => fetchUnread();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [isAuthenticated, fetchUnread]);

  useEffect(() => {
    if (location.pathname === "/notifications") {
      markNotificationsRead();
    } else if (location.pathname.startsWith("/messages")) {
      markMessagesRead();
    }
  }, [location.pathname, markNotificationsRead, markMessagesRead]);

  if (isLoading) {
    return <BrandGLogoLoader fullPage />;
  }

  const isProfilePage = location.pathname.startsWith("/profile");
  const isMessagesRoute = location.pathname.startsWith("/messages");
  const isExploreRoute = location.pathname.startsWith("/explore");
  const isCreateRoute = location.pathname.startsWith("/create");

  const isWidePage =
    location.pathname.startsWith("/settings") ||
    location.pathname.startsWith("/admin") ||
    isProfilePage ||
    isMessagesRoute ||
    isExploreRoute ||
    isCreateRoute;

  const hideGlobalHeader =
    isProfilePage || isMessagesRoute || isExploreRoute || isCreateRoute;

  const isMessageThread =
    location.pathname.startsWith("/messages/") && location.pathname !== "/messages";

  const sidebarStickyClass = hideGlobalHeader
    ? "top-0 h-screen"
    : "top-[64px] h-[calc(100vh-64px)]";

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans flex flex-col relative">
      {/* 1. Sticky Top Header (Hidden on Profile, Messages, Explore, Create) */}
      {!hideGlobalHeader && (
        <AppHeader onMenuClick={() => setIsMobileMenuOpen(true)} />
      )}

      {/* 1.5 Active Emergency Security Alert Banner */}
      <EmergencyAlertBanner />

      {/* 2. Mobile Navigation Drawer */}
      <MobileSidebarDrawer isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      {/* 3. Responsive 3-Column Genç Sosyal Shell */}
      <div className="w-full max-w-[1380px] mx-auto flex flex-1 relative z-10 px-0 md:px-4 gap-0 md:gap-5 xl:gap-6">
        {/* Left Navigation Rail (76px md-lg) / Sidebar (252px xl+) */}
        <aside
          aria-label="Sol Gezinme Menüsü"
          className={`hidden md:flex flex-col w-[76px] xl:w-[252px] sticky ${sidebarStickyClass} z-30 shrink-0`}
        >
          <div className="h-full overflow-hidden flex flex-col">
            <DesktopSidebar />
          </div>
        </aside>

        {/* Main Content Pane */}
        <main
          id="main-content"
          className={`flex-1 min-w-0 bg-transparent ${
            isMessageThread || isCreateRoute
              ? "pb-0"
              : "pb-[calc(66px+env(safe-area-inset-bottom,0px))]"
          } ${isMessagesRoute || isCreateRoute ? "md:pb-0" : "md:pb-12"} min-h-screen`}
        >
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>

        {/* Right Discovery Column (Desktop Feed & Standard Views) */}
        {!isWidePage && (
          <aside
            aria-label="Sağ Bilgi ve Keşif Paneli"
            className={`hidden lg:block w-[300px] xl:w-[324px] sticky ${sidebarStickyClass} py-4 shrink-0 bg-transparent overflow-y-auto no-scrollbar`}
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
    </div>
  );
}
