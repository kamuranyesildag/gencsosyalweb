import React, { useState } from "react";
import { Outlet, useLocation } from "react-router";
import { useAuthStore } from "../context/useAuth";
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
  const { isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return <BrandGLogoLoader fullPage />;
  }

  const isWidePage =
    location.pathname.startsWith("/settings") ||
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/messages");

  const isProfilePage = location.pathname.startsWith("/profile");
  const isMessageThread =
    location.pathname.startsWith("/messages/") && location.pathname !== "/messages";
  const isMessagesRoute = location.pathname.startsWith("/messages");

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans flex flex-col transition-colors relative">
      {/* 1. Material Design 3 Top App Bar */}
      {!isProfilePage && <AppHeader onMenuClick={() => setIsMobileMenuOpen(true)} />}

      {/* 1.5 Active Emergency Security Alert Banner */}
      <EmergencyAlertBanner />

      {/* 2. Material Design 3 Modal Navigation Drawer (Mobile) */}
      <MobileSidebarDrawer isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

      {/* 3. Material Design 3 Adaptive Canonical Layout */}
      <div className="w-full max-w-[1360px] mx-auto flex flex-1 relative z-10">
        {/* Left Navigation Rail (md-lg) / Navigation Drawer (xl+) */}
        <aside
          aria-label="Sol Gezinme Menüsü"
          className={`hidden md:flex flex-col w-[84px] xl:w-[264px] sticky ${
            isProfilePage ? "top-0 h-screen" : "top-[64px] h-[calc(100vh-64px)]"
          } bg-[var(--md-sys-color-surface)] z-20 shrink-0 transition-colors`}
        >
          <DesktopSidebar />
        </aside>

        {/* Main Content Pane */}
        <main
          id="main-content"
          className={`flex-1 min-w-0 bg-transparent ${
            isMessageThread ? "pb-0" : "pb-[calc(78px+env(safe-area-inset-bottom,0px))]"
          } ${isMessagesRoute ? "md:pb-0" : "md:pb-10"} ${
            isProfilePage ? "min-h-screen" : "min-h-[calc(100vh-64px)]"
          } transition-colors`}
        >
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>

        {/* Supporting Pane (Right Sidebar) */}
        {!isWidePage && (
          <aside
            aria-label="Sağ Bilgi ve Keşif Paneli"
            className={`hidden lg:block w-[296px] xl:w-[328px] sticky ${
              isProfilePage ? "top-0 h-screen" : "top-[64px] h-[calc(100vh-64px)]"
            } px-4 py-4 xl:px-5 shrink-0 bg-transparent overflow-y-auto no-scrollbar transition-colors`}
          >
            <RightSidebar />
          </aside>
        )}

        {/* Material Design 3 Bottom Navigation Bar (Mobile) */}
        <MobileBottomNav />
      </div>

      {/* Global Overlays */}
      <LoginBottomSheet />
      <StoryCreateModal />
      <AnnouncementPopup />
    </div>
  );
}
