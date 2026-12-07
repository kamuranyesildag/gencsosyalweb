import React, { useState } from "react";
import { AdminVerification } from "../../components/admin/AdminVerification";
import { AdminEmergencyAlerts } from "../../components/admin/AdminEmergencyAlerts";
import { AdminSupport } from "../../components/admin/AdminSupport";
import { AdminSmtp } from "../../components/admin/AdminSmtp";
import { AdminOfficialAccounts } from "../../components/admin/AdminOfficialAccounts";
import { AdminAutoFollow } from "../../components/admin/AdminAutoFollow";
import { AdminFeatureAnnouncements } from "../../components/admin/AdminFeatureAnnouncements";
import { AdminLeague } from "../../components/admin/AdminLeague";
import { AdminTeknofest } from "../../components/admin/AdminTeknofest";
import { AdminSecurityCenter } from "../../components/admin/AdminSecurityCenter";

type LegacyModuleId =
  | "verification"
  | "emergency"
  | "security"
  | "support"
  | "smtp"
  | "official"
  | "autofollow"
  | "tours"
  | "league"
  | "teknofest";

const MODULES: Array<{ id: LegacyModuleId; label: string }> = [
  { id: "verification", label: "Doğrulama" },
  { id: "emergency", label: "Acil Uyarılar" },
  { id: "security", label: "Güvenlik Merkezi" },
  { id: "support", label: "Destek Talepleri" },
  { id: "smtp", label: "SMTP & E-Posta" },
  { id: "official", label: "Resmî Hesaplar" },
  { id: "autofollow", label: "Oto-Takip" },
  { id: "tours", label: "Özellik Turları" },
  { id: "league", label: "Genç Lig" },
  { id: "teknofest", label: "TEKNOFEST" },
];

export function LegacyToolsSection() {
  const [active, setActive] = useState<LegacyModuleId>("verification");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
          Klasik Operasyon Araçları
        </h1>
        <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
          Doğrulama başvuruları, acil durum uyarıları, SMTP ayarları ve topluluk etkinlik yönetimi
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {MODULES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActive(m.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
              active === m.id
                ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                : "bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]/50"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-5 border border-[var(--md-sys-color-outline-variant)]/50">
        {active === "verification" && <AdminVerification />}
        {active === "emergency" && <AdminEmergencyAlerts />}
        {active === "security" && <AdminSecurityCenter />}
        {active === "support" && <AdminSupport />}
        {active === "smtp" && <AdminSmtp />}
        {active === "official" && <AdminOfficialAccounts />}
        {active === "autofollow" && <AdminAutoFollow />}
        {active === "tours" && <AdminFeatureAnnouncements />}
        {active === "league" && <AdminLeague />}
        {active === "teknofest" && <AdminTeknofest />}
      </div>
    </div>
  );
}
