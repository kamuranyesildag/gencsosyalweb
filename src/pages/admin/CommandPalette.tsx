import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  X,
  LayoutDashboard,
  ShieldAlert,
  Scale,
  History,
  Settings2,
  Wrench,
  User,
  FileWarning,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { adminApi } from "./adminApi";
import type { AdminQuickSearchResult, AdminSectionId } from "./types";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (section: AdminSectionId, focusQuery?: string) => void;
}

const SECTION_SHORTCUTS: Array<{
  id: AdminSectionId;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Genel Bakış", hint: "KPI, WebSocket ve Genç AI kotaları", icon: LayoutDashboard },
  { id: "moderation", label: "Moderasyon & Yaptırım", hint: "Çocuk güvenliği öncelikli kuyruk", icon: ShieldAlert },
  { id: "legal", label: "Hukuk & KVKK Merkezi", hint: "5651 kaldırma, SLA, SHA-256 dışa aktarım", icon: Scale },
  { id: "audit", label: "Denetim İzi", hint: "Silinemez yönetici işlem kayıtları", icon: History },
  { id: "settings", label: "Sistem & Yetkiler", hint: "Bakım modu, duyuru banner'ı, RBAC", icon: Settings2 },
  { id: "legacy", label: "Klasik Araçlar", hint: "Doğrulama, SMTP, destek, TEKNOFEST", icon: Wrench },
];

export function CommandPalette({ isOpen, onClose, onNavigate }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AdminQuickSearchResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery("");
      setResults(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await adminApi.search(trimmed);
        if (!cancelled && res.success && res.data) {
          setResults(res.data);
        }
      } catch {
        if (!cancelled) setResults(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  if (!isOpen) return null;

  const filteredSections = SECTION_SHORTCUTS.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return s.label.toLowerCase().includes(q) || s.hint.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm px-4 pt-[12vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı Yönetim Araması"
    >
      <div
        className="w-full max-w-2xl rounded-[28px] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)]/70">
          {loading ? (
            <Loader2 className="w-5 h-5 text-[var(--md-sys-color-primary)] animate-spin shrink-0" />
          ) : (
            <Search className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kullanıcı, hukuki dosya kodu (HUK-...), bildirim veya modül ara..."
            className="flex-1 bg-transparent text-[15px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-3 space-y-4">
          {filteredSections.length > 0 && (
            <div>
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Modüller
              </div>
              <div className="space-y-0.5">
                {filteredSections.map((s) => {
                  const Icon = s.icon;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onNavigate(s.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-[var(--md-sys-color-secondary-container)]/60 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--md-sys-color-on-surface)]">
                            {s.label}
                          </div>
                          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {s.hint}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results && results.users.length > 0 && (
            <div>
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Kullanıcılar
              </div>
              <div className="space-y-0.5">
                {results.users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onNavigate("settings", u.username);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-[var(--md-sys-color-secondary-container)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <User className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--md-sys-color-on-surface)] truncate">
                          @{u.username}
                          {u.displayName ? ` · ${u.displayName}` : ""}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate tabular-nums">
                          #{u.id} · {u.role} · {u.isActive ? "Aktif" : "Askıda"}
                          {u.isMinor ? " · 18 Yaş Altı" : ""}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results && results.legalRequests.length > 0 && (
            <div>
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Hukuki Talepler (5651 / KVKK)
              </div>
              <div className="space-y-0.5">
                {results.legalRequests.map((lr) => (
                  <button
                    key={lr.id}
                    type="button"
                    onClick={() => {
                      onNavigate("legal", lr.requestCode);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-[var(--md-sys-color-secondary-container)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Scale className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--md-sys-color-on-surface)] truncate font-mono">
                          {lr.requestCode} · {lr.type}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          {lr.targetRef} · {lr.status}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results && results.reports.length > 0 && (
            <div>
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Moderasyon Bildirimleri
              </div>
              <div className="space-y-0.5">
                {results.reports.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onNavigate("moderation");
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-[var(--md-sys-color-secondary-container)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileWarning className="w-4 h-4 text-[var(--md-sys-color-error)] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--md-sys-color-on-surface)] truncate">
                          #{r.id} · {r.targetType}:{r.targetId}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          {r.reason}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {query.trim().length >= 2 &&
            !loading &&
            results &&
            results.users.length === 0 &&
            results.reports.length === 0 &&
            results.legalRequests.length === 0 &&
            filteredSections.length === 0 && (
              <div className="py-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
                &ldquo;{query}&rdquo; için eşleşen kayıt bulunamadı.
              </div>
            )}
        </div>

        <div className="px-5 py-2.5 border-t border-[var(--md-sys-color-outline-variant)]/60 flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
          <span>Modüller, kullanıcılar, 5651/KVKK dosyaları ve raporlarda anlık arama</span>
          <span className="font-mono">ESC ile kapat</span>
        </div>
      </div>
    </div>
  );
}
