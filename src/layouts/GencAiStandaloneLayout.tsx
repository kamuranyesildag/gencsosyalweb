import React from "react";
import { Outlet } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { BrandGLogoLoader } from "../components/ui/BrandGLogoAnimation";
import { EmergencyAlertBanner } from "../components/emergency/EmergencyAlertBanner";

/**
 * Returns true when the app is served from the dedicated `ai.` subdomain
 * (e.g. `ai.gencsosyal.com`).
 */
export function isGenAiSubdomain(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.hostname.toLowerCase().startsWith("ai.");
}

/**
 * Returns the target URL for returning to Genç Sosyal's social feed.
 * On `ai.gencsosyal.com`, links back to the apex domain; otherwise routes to `/`.
 */
export function getSocialHomeHref(): { href: string; external: boolean } {
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host.startsWith("ai.")) {
      const rootDomain = host.slice(3);
      return {
        href: `${window.location.protocol}//${rootDomain}/`,
        external: true,
      };
    }
  }
  return { href: "/", external: false };
}

/**
 * Standalone full-screen layout for Genç AI (/ai, /genai, and ai.* subdomain).
 * Intentionally decoupled from Genç Sosyal's AppLayout (no social header,
 * no social left/right sidebars, and no MobileBottomNav).
 * Shares the unified Genç One session via useAuthStore.
 */
export function GencAiStandaloneLayout() {
  const { isLoading } = useAuthStore();

  if (isLoading) {
    return <BrandGLogoLoader fullPage />;
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans antialiased">
      <EmergencyAlertBanner />
      <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}

export default GencAiStandaloneLayout;
