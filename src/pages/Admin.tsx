import React, { useCallback, useEffect, useState } from "react";
import { useSEO } from "../hooks/useSEO";
import { BrandGLogoLoader } from "../components/ui/BrandGLogoAnimation";
import { ServerErrorPage } from "./ServerErrorPage";
import { adminApi } from "./admin/adminApi";
import { AdminShell } from "./admin/AdminShell";
import { CommandPalette } from "./admin/CommandPalette";
import { OverviewSection } from "./admin/OverviewSection";
import { ModerationSection } from "./admin/ModerationSection";
import { LegalKvkkSection } from "./admin/LegalKvkkSection";
import { AuditLogSection } from "./admin/AuditLogSection";
import { SettingsUsersSection } from "./admin/SettingsUsersSection";
import { LegacyToolsSection } from "./admin/LegacyToolsSection";
import type {
  AdminActorProfile,
  AdminOverviewData,
  AdminSectionId,
} from "./admin/types";

export type AdminTab =
  | "stats"
  | "support"
  | "security"
  | "emergency"
  | "teknofest"
  | "league"
  | "users"
  | "announcements"
  | "feature-tours"
  | "official-accounts"
  | "auto-follow"
  | "verifications"
  | "reports"
  | "appeals"
  | "moderation"
  | "smtp"
  | "audit"
  | "audit-logs";

export function Admin() {
  useSEO({
    title: "Yönetim Paneli | Genç Sosyal",
    description: "Genç Sosyal M3 Expressive Yönetim, Moderasyon ve Hukuki Uyum Merkezi",
    allowIndexing: false,
  });

  const [actor, setActor] = useState<AdminActorProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bootLoading, setBootLoading] = useState(true);

  const [activeSection, setActiveSection] = useState<AdminSectionId>("overview");
  const [focusUserQuery, setFocusUserQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await adminApi.getOverview();
      if (res.success && res.data) {
        setOverview(res.data);
      }
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const meRes = await adminApi.getMe();
        if (!cancelled) {
          if (meRes.success && meRes.data) {
            setActor(meRes.data);
          } else {
            setAuthError(meRes.error?.message || "Yönetici yetkisi doğrulanamadı.");
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setAuthError(err?.message || "Bu alana erişim yetkiniz bulunmuyor.");
        }
      } finally {
        if (!cancelled) setBootLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (actor) {
      loadOverview();
    }
  }, [actor, loadOverview]);

  // Global Ctrl+K / Cmd+K Quick Search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (bootLoading) {
    return <BrandGLogoLoader fullPage />;
  }

  if (authError || !actor) {
    return (
      <ServerErrorPage
        code={403}
        reason={authError || "Bu yönetim alanı yalnızca yetkili hesaplara açıktır."}
      />
    );
  }

  const handleNavigate = (section: AdminSectionId, focusQuery?: string) => {
    if (section === "legacy" && actor.adminRole !== "super_admin") {
      return;
    }
    if (section === "settings" && focusQuery) {
      setFocusUserQuery(focusQuery);
    }
    setActiveSection(section);
  };

  return (
    <>
      <AdminShell
        actor={actor}
        activeSection={activeSection}
        onSelectSection={(sec) => handleNavigate(sec)}
        onOpenSearch={() => setSearchOpen(true)}
        urgentCounts={{
          moderation: overview?.kpis.pendingReports || 0,
          legal: overview?.kpis.openLegalRequests || 0,
        }}
      >
        {activeSection === "overview" && (
          <OverviewSection
            data={overview}
            loading={overviewLoading}
            onRefresh={loadOverview}
            onNavigate={(sec) => handleNavigate(sec)}
          />
        )}
        {activeSection === "moderation" && <ModerationSection actor={actor} />}
        {activeSection === "legal" && <LegalKvkkSection actor={actor} />}
        {activeSection === "audit" && <AuditLogSection />}
        {activeSection === "settings" && (
          <SettingsUsersSection actor={actor} initialUserQuery={focusUserQuery} />
        )}
        {activeSection === "legacy" && actor.adminRole === "super_admin" && (
          <LegacyToolsSection />
        )}
      </AdminShell>

      <CommandPalette
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
      />
    </>
  );
}

export default Admin;
