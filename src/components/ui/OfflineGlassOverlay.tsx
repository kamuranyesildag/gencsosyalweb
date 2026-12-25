import React, { useEffect, useState } from "react";
import { WifiOff, RefreshCw, X } from "lucide-react";

export function OfflineGlassOverlay() {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setDismissed(false);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setDismissed(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-x-3 top-[calc(14px+env(safe-area-inset-top,0px))] z-[120] flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-md liquid-glass-strong rounded-[24px] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-error)] flex items-center justify-center shrink-0">
            <WifiOff className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
              Çevrimdışı Görünüyorsun
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-snug">
              İnternet bağlantını kontrol edip tekrar dene.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="lg-btn-primary h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yenile</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Uyarıyı gizle"
            className="lg-btn-ghost w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
