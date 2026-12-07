import React, { useCallback, useEffect, useState } from "react";
import {
  Settings2,
  Megaphone,
  Sparkles,
  UserCog,
  Save,
  Search,
  Shield,
  Wrench,
  UserPlus,
} from "lucide-react";
import { adminApi } from "./adminApi";
import type {
  AdminActorProfile,
  AdminUserItem,
  PlatformSettingsConfig,
} from "./types";

interface SettingsUsersSectionProps {
  actor: AdminActorProfile;
  initialUserQuery?: string;
}

const ROLE_OPTIONS: Array<{ value: "USER" | "MODERATOR" | "COMPLIANCE_OFFICER" | "SUPER_ADMIN"; label: string }> = [
  { value: "USER", label: "Standart Kullanıcı" },
  { value: "MODERATOR", label: "Moderatör" },
  { value: "COMPLIANCE_OFFICER", label: "Uyum Görevlisi (KVKK/5651)" },
  { value: "SUPER_ADMIN", label: "Süper Yönetici" },
];

export function SettingsUsersSection({ actor, initialUserQuery = "" }: SettingsUsersSectionProps) {
  const [settings, setSettings] = useState<PlatformSettingsConfig | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsReason, setSettingsReason] = useState("");

  const [usersList, setUsersList] = useState<AdminUserItem[]>([]);
  const [userSearch, setUserSearch] = useState(initialUserQuery);
  const [roleFilter, setRoleFilter] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (initialUserQuery) setUserSearch(initialUserQuery);
  }, [initialUserQuery]);

  const loadSettings = useCallback(async () => {
    const res = await adminApi.getSettings();
    if (res.success && res.data) setSettings(res.data);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await adminApi.getUsers({
        q: userSearch.trim() || undefined,
        role: roleFilter || undefined,
      });
      if (res.success && res.data) {
        setUsersList(res.data.items);
      }
    } finally {
      setLoadingUsers(false);
    }
  }, [userSearch, roleFilter]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers();
    }, 200);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      const res = await adminApi.updateSettings({
        maintenanceMode: settings.maintenanceMode,
        maintenanceMessage: settings.maintenanceMessage,
        bannerEnabled: settings.bannerEnabled,
        bannerText: settings.bannerText,
        bannerSeverity: settings.bannerSeverity,
        bannerLink: settings.bannerLink || null,
        registrationEnabled: settings.registrationEnabled,
        genaiFastDailyLimit: Number(settings.genaiFastDailyLimit) || 60,
        genaiDeepDailyLimit: Number(settings.genaiDeepDailyLimit) || 25,
        reason: settingsReason.trim() || "Platform ayarları güncellendi.",
      });
      if (res.success && res.data) {
        setSettings(res.data);
        setSettingsReason("");
        setFeedback({ type: "ok", text: "Platform ayarları kaydedildi ve denetim izine işlendi." });
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Ayarlar kaydedilemedi." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Ayarlar güncellenirken hata oluştu." });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRoleChange = async (
    u: AdminUserItem,
    nextRole: "USER" | "MODERATOR" | "COMPLIANCE_OFFICER" | "SUPER_ADMIN"
  ) => {
    setFeedback(null);
    try {
      const res = await adminApi.updateUserRole(
        u.id,
        nextRole,
        `@${u.username} yetkisi ${nextRole} olarak güncellendi.`
      );
      if (res.success) {
        setFeedback({ type: "ok", text: `@${u.username} kullanıcısının rolü ${nextRole} yapıldı.` });
        loadUsers();
      } else {
        setFeedback({ type: "err", text: res.error?.message || "Rol güncellenemedi." });
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err?.message || "Rol değişikliği başarısız." });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
          Sistem Ayarları & Rol Yetkilendirme (RBAC)
        </h1>
        <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
          Bakım modu, canlı duyuru banner&apos;ı, Genç AI Huwen 1.1/1.9 kotaları ve yönetici rolleri
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-[20px] px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            feedback.type === "ok"
              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              : "bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]"
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline shrink-0">
            Kapat
          </button>
        </div>
      )}

      {/* Platform Settings Form */}
      {settings && (
        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Maintenance & Registration Controls */}
            <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-6 border border-[var(--md-sys-color-outline-variant)]/50 space-y-5">
              <div className="flex items-center gap-2.5">
                <Wrench className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Platform Erişim Kontrolleri
                </h2>
              </div>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                    Bakım Modu
                  </div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Açıldığında yönetici olmayan kullanıcıların içerik gönderme işlemleri durdurulur
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!actor.permissions.canManageSettings}
                  checked={settings.maintenanceMode}
                  onChange={(e) =>
                    setSettings({ ...settings, maintenanceMode: e.target.checked })
                  }
                  className="w-5 h-5 accent-[var(--md-sys-color-error)]"
                />
              </label>

              <div>
                <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  Bakım Modu Bilgilendirme Mesajı
                </label>
                <textarea
                  rows={2}
                  disabled={!actor.permissions.canManageSettings}
                  value={settings.maintenanceMessage}
                  onChange={(e) =>
                    setSettings({ ...settings, maintenanceMessage: e.target.value })
                  }
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-sm text-[var(--md-sys-color-on-surface)] disabled:opacity-60"
                />
              </div>

              <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)]/40">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <UserPlus className="w-4 h-4 mt-0.5 text-[var(--md-sys-color-primary)] shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                        Yeni Üye Kayıtları Açık
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        Kapatıldığında /register uç noktası yeni kayıtları durdurur
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!actor.permissions.canManageSettings}
                    checked={settings.registrationEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, registrationEnabled: e.target.checked })
                    }
                    className="w-5 h-5 accent-[var(--md-sys-color-primary)]"
                  />
                </label>
              </div>
            </div>

            {/* Global Announcement Banner & Genç AI Quotas */}
            <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-6 border border-[var(--md-sys-color-outline-variant)]/50 space-y-5">
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Global Duyuru Banner&apos;ı & Genç AI Kotaları
                </h2>
              </div>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                    Canlı Üst Duyuru Banner&apos;ı
                  </div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Tüm Genç Sosyal sayfalarının üstünde görünür
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!actor.permissions.canManageSettings}
                  checked={settings.bannerEnabled}
                  onChange={(e) => setSettings({ ...settings, bannerEnabled: e.target.checked })}
                  className="w-5 h-5 accent-[var(--md-sys-color-primary)]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    Duyuru Metni
                  </label>
                  <input
                    type="text"
                    disabled={!actor.permissions.canManageSettings}
                    value={settings.bannerText}
                    onChange={(e) => setSettings({ ...settings, bannerText: e.target.value })}
                    placeholder="Örn: TEKNOFEST 2026 proje başvuruları açıldı!"
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-sm text-[var(--md-sys-color-on-surface)] disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                    Önem Seviyesi
                  </label>
                  <select
                    disabled={!actor.permissions.canManageSettings}
                    value={settings.bannerSeverity}
                    onChange={(e) =>
                      setSettings({ ...settings, bannerSeverity: e.target.value as any })
                    }
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)] disabled:opacity-60"
                  >
                    <option value="info">Bilgi</option>
                    <option value="warning">Uyarı</option>
                    <option value="critical">Kritik</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)]/40">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-2.5">
                  <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  Genç AI Günlük Kullanıcı Kota Limitleri
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      Huwen 1.1 (Hızlı) / Gün
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      disabled={!actor.permissions.canManageSettings}
                      value={settings.genaiFastDailyLimit}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          genaiFastDailyLimit: Number(e.target.value) || 1,
                        })
                      }
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-sm font-mono tabular-nums text-[var(--md-sys-color-on-surface)] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      Huwen 1.9 (Derin) / Gün
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      disabled={!actor.permissions.canManageSettings}
                      value={settings.genaiDeepDailyLimit}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          genaiDeepDailyLimit: Number(e.target.value) || 1,
                        })
                      }
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-sm font-mono tabular-nums text-[var(--md-sys-color-on-surface)] disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {actor.permissions.canManageSettings && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] px-5 py-4 border border-[var(--md-sys-color-outline-variant)]/50">
              <input
                type="text"
                value={settingsReason}
                onChange={(e) => setSettingsReason(e.target.value)}
                placeholder="Denetim izi için değişiklik notu (isteğe bağlı)..."
                className="flex-1 min-w-[220px] rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
              />
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {savingSettings ? "Kaydediliyor..." : "Ayarları Kaydet"}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Users & RBAC Role Assignment */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserCog className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
            <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Kullanıcılar & Yönetici Rolleri (RBAC)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Kullanıcı adı veya e-posta..."
                className="pl-9 pr-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
            >
              <option value="">Tüm Roller</option>
              <option value="ADMIN">ADMIN</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              <option value="MODERATOR">MODERATOR</option>
              <option value="COMPLIANCE_OFFICER">COMPLIANCE_OFFICER</option>
              <option value="USER">USER</option>
            </select>
          </div>
        </div>

        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
          {loadingUsers ? (
            <div className="p-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Kullanıcılar yükleniyor...
            </div>
          ) : usersList.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Eşleşen kullanıcı bulunamadı.
            </div>
          ) : (
            <div className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
              {usersList.map((u) => {
                const currentRoleValue: "USER" | "MODERATOR" | "COMPLIANCE_OFFICER" | "SUPER_ADMIN" =
                  u.normalizedAdminRole === "super_admin"
                    ? "SUPER_ADMIN"
                    : u.normalizedAdminRole === "moderator"
                    ? "MODERATOR"
                    : u.normalizedAdminRole === "compliance_officer"
                    ? "COMPLIANCE_OFFICER"
                    : "USER";

                return (
                  <div
                    key={u.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                        <span>@{u.username}</span>
                        {u.displayName && (
                          <span className="font-normal text-[var(--md-sys-color-on-surface-variant)]">
                            · {u.displayName}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                        #{u.id} · {u.email} · {u.isActive ? "Aktif" : "Askıda"}
                        {u.isMinor ? " · 18 Yaş Altı" : ""}
                        {u.twoFactorEnabled ? " · 2FA Açık" : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {actor.permissions.canManageRoles && u.id !== actor.id ? (
                        <select
                          value={currentRoleValue}
                          onChange={(e) => handleRoleChange(u, e.target.value as any)}
                          className="rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)]">
                          <Shield className="w-3.5 h-3.5" />
                          {u.role}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
