import React, { useEffect, useState } from "react";
import { AlertTriangle, Info, Megaphone, Wrench, X } from "lucide-react";

interface PlatformStatus {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  bannerEnabled: boolean;
  bannerText: string;
  bannerSeverity: "info" | "warning" | "critical";
  bannerLink: string | null;
  registrationEnabled: boolean;
}

export function PlatformStatusBanner() {
  const [status, setStatus] = useState<PlatformStatus | null>(null);
  const [dismissedText, setDismissedText] = useState<string>("");

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch("/api/v1/platform/status", { credentials: "include" });
        if (!res.ok) return;
        const json = await res.json();
        if (active && json?.success && json.data) {
          setStatus(json.data);
        }
      } catch {
        // Non-blocking banner fetch
      }
    };

    loadStatus();
    const interval = setInterval(loadStatus, 90_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  if (!status) return null;

  const showMaintenance = status.maintenanceMode;
  const showBanner =
    status.bannerEnabled &&
    status.bannerText.trim().length > 0 &&
    dismissedText !== status.bannerText;

  if (!showMaintenance && !showBanner) return null;

  return (
    <div className="w-full z-30">
      {showMaintenance && (
        <div className="w-full bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] border-b border-[var(--md-sys-color-error)]/25 px-4 py-2.5">
          <div className="max-w-[1360px] mx-auto flex items-center justify-center gap-2.5 text-xs sm:text-sm font-medium text-center">
            <Wrench className="w-4 h-4 shrink-0" />
            <span>{status.maintenanceMessage}</span>
          </div>
        </div>
      )}

      {showBanner && (
        <div
          className={`w-full border-b px-4 py-2 ${
            status.bannerSeverity === "critical"
              ? "bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] border-transparent"
              : status.bannerSeverity === "warning"
              ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/30"
              : "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-outline-variant)]/40"
          }`}
        >
          <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2 min-w-0">
              {status.bannerSeverity === "critical" ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : status.bannerSeverity === "warning" ? (
                <Megaphone className="w-4 h-4 shrink-0" />
              ) : (
                <Info className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate font-medium">{status.bannerText}</span>
              {status.bannerLink && /^https?:\/\//i.test(status.bannerLink) && (
                <a
                  href={status.bannerLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold shrink-0"
                >
                  Detay
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDismissedText(status.bannerText)}
              className="p-1 rounded-full hover:bg-black/10 shrink-0"
              aria-label="Duyuruyu Kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
