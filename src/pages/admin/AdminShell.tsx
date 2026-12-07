import React, { useState } from "react";
import { Link } from "react-router";
import {
  LayoutDashboard,
  ShieldAlert,
  Scale,
  History,
  Settings2,
  Wrench,
  Search,
  Sun,
  Moon,
  ArrowLeft,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { useThemeStore } from "../../context/useTheme";
import type { AdminActorProfile, AdminSectionId } from "./types";

interface AdminShellProps {
  actor: AdminActorProfile;
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  onOpenSearch: () => void;
  urgentCounts?: {
    moderation?: number;
    legal?: number;
  };
  children: React.ReactNode;
}

const ROLE_LABELS: Record<AdminActorProfile["adminRole"], string> = {
  super_admin: "Süper Yönetici",
  moderator: "Moderatör",
  compliance_officer: "Uyum Görevlisi (KVKK/5651)",
};

const NAV_ITEMS: Array<{
  id: AdminSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
}> = [
  { id: "overview", label: "Genel Bakış", icon: LayoutDashboard },
  { id: "moderation", label: "Moderasyon & Yaptırım", icon: ShieldAlert },
  { id: "legal", label: "Hukuk & KVKK", icon: Scale },
  { id: "audit", label: "Denetim İzi", icon: History },
  { id: "settings", label: "Sistem & Yetkiler", icon: Settings2 },
  { id: "legacy", label: "Klasik Araçlar", icon: Wrench, superAdminOnly: true },
];

export function AdminShell({
  actor,
  activeSection,
  onSelectSection,
  onOpenSearch,
  urgentCounts,
  children,
}: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { actualTheme, toggleTheme } = useThemeStore();

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.superAdminOnly || actor.adminRole === "super_admin"
  );

  const currentNav = visibleNav.find((n) => n.id === activeSection) || visibleNav[0];

  const renderNavList = (closeDrawer?: boolean) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Yönetim Menüsü">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeSection;
        const count =
          item.id === "moderation"
            ? urgentCounts?.moderation
            : item.id === "legal"
            ? urgentCounts?.legal
            : undefined;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectSection(item.id);
              if (closeDrawer) setMobileOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-full text-sm font-medium transition-colors ${
              active
                ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)]"
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {typeof count === "number" && count > 0 && (
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--md-sys-color-error)]">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans antialiased">
      {/* Desktop Navigation Drawer (260px) */}
      <aside className="hidden lg:flex w-[264px] shrink-0 flex-col bg-[var(--md-sys-color-surface-container-low)] border-r border-[var(--md-sys-color-outline-variant)]/50">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[var(--md-sys-color-outline-variant)]/40">
          <div className="w-9 h-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight truncate">
              Genç Sosyal Yönetim
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
              {ROLE_LABELS[actor.adminRole]}
            </div>
          </div>
        </div>

        {renderNavList(false)}

        <div className="p-4 border-t border-[var(--md-sys-color-outline-variant)]/40">
          <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate">
            {actor.displayName}
          </div>
          <div className="text-[11px] font-mono text-[var(--md-sys-color-on-surface-variant)] truncate">
            @{actor.username} · #{actor.id}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-[272px] max-w-[84vw] h-full flex flex-col bg-[var(--md-sys-color-surface-container-low)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)]/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0" />
                <span className="font-display text-sm font-bold truncate">Genç Sosyal Yönetim</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)]"
                aria-label="Menüyü Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNavList(true)}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Clean 1-Row Top App Bar */}
        <header className="h-16 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-3 bg-[var(--md-sys-color-surface)] border-b border-[var(--md-sys-color-outline-variant)]/50">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]"
              aria-label="Menüyü Aç"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[var(--md-sys-color-on-surface-variant)]">
                Yönetim
              </span>
              <span className="hidden sm:inline text-[var(--md-sys-color-on-surface-variant)]">/</span>
              <span className="font-display font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)]/60 text-xs text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hızlı Ara...</span>
              <kbd className="hidden md:inline font-mono text-[10px] opacity-80">Ctrl+K</kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
              aria-label="Tema Değiştir"
              title={actualTheme === "dark" ? "Aydınlık Tema" : "Karanlık Tema"}
            >
              {actualTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Genç Sosyal&apos;e Dön</span>
            </Link>
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-[1280px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
