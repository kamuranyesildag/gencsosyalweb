import { useNavigate } from "react-router";
import React, { useEffect } from "react";
import { useAuthInit } from "../hooks/useAuthInit";
import { useAuthStore } from "../context/useAuth";
import { AgeGatekeeperModal } from "./safety/AgeGatekeeperModal";
import {
  syncWebPushSubscriptionIfGranted,
  initMobileWebViewPushBridge,
} from "../lib/webPush";

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  useAuthInit();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();

  useEffect(() => {
    const handleSessionExpired = () => {
      const protectedPrefixes = [
        '/create',
        '/notifications',
        '/messages',
        '/bookmarks',
        '/settings',
        '/support',
        '/admin',
        '/onboarding'
      ];
      const isStrictlyProtected = protectedPrefixes.some(prefix => window.location.pathname.startsWith(prefix));
      if (isStrictlyProtected) {
        navigate('/login', { replace: true });
      }
    };
    window.addEventListener("session_expired", handleSessionExpired);
    return () => window.removeEventListener("session_expired", handleSessionExpired);
  }, [navigate]);

  // Silently sync existing granted browser push subscription & initialize mobile WebView push bridge for authenticated user
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    syncWebPushSubscriptionIfGranted();
    const cleanupBridge = initMobileWebViewPushBridge((targetPath) => {
      navigate(targetPath);
    });
    return () => {
      cleanupBridge();
    };
  }, [isAuthenticated, user?.id, navigate]);

  // Navigate smoothly when user taps a Web Push notification while app is open
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_NAVIGATE" && typeof event.data.url === "string") {
        const target = event.data.url.trim();
        if (target.startsWith("/") && !target.startsWith("//")) {
          navigate(target);
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
    };
  }, [navigate]);

  return (
    <>
      {children}
      <AgeGatekeeperModal />
    </>
  );
}
