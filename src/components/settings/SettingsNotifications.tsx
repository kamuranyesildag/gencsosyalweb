import React, { useState, useEffect } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  Save,
  Loader2,
  Mail,
  Heart,
  MessageCircle,
  AtSign,
  UserPlus,
  Send,
  Sparkles,
  Smartphone,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useWebPush } from "../../hooks/useWebPush";
import { formatTimeAgo } from "../../lib/utils";

interface SettingsNotificationsProps {
  showMsg: (text: string, type?: "success" | "error") => void;
}

export function SettingsNotifications({ showMsg }: SettingsNotificationsProps) {
  const [loading, setLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [settings, setSettings] = useState({
    pushEnabled: true,
    emailEnabled: true,
    likes: true,
    comments: true,
    mentions: true,
    follows: true,
    messages: true,
    newsletters: false,
  });

  const {
    supported,
    iosNeedsInstall,
    permission,
    isSubscribed,
    devices,
    isChecking,
    isMutating,
    isTesting,
    enablePush,
    disablePush,
    removeDevice,
    sendTest,
  } = useWebPush({ loadDevices: true });

  useEffect(() => {
    fetchApi("/users/me/notification-preferences")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setSettings(json.data);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsInitializing(false));
  }, []);

  const handleEnableWebPush = async () => {
    try {
      await enablePush();
      setSettings((prev) => ({ ...prev, pushEnabled: true }));
      showMsg("Web Push bildirimleri bu cihaz için etkinleştirildi.", "success");
    } catch (err: any) {
      showMsg(err?.message || "Web Push bildirimleri açılamadı.", "error");
    }
  };

  const handleDisableWebPush = async () => {
    try {
      await disablePush();
      showMsg("Bu cihazdaki Web Push bildirimleri kapatıldı.", "success");
    } catch (err: any) {
      showMsg(err?.message || "Web Push kapatılamadı.", "error");
    }
  };

  const handleTestWebPush = async () => {
    try {
      const res = await sendTest();
      showMsg(res.message || "Test bildirimi gönderildi.", "success");
    } catch (err: any) {
      showMsg(err?.message || "Test bildirimi gönderilemedi.", "error");
    }
  };

  const handleRemoveDevice = async (id: number) => {
    try {
      await removeDevice(id);
      showMsg("Cihaz bildirim listesinden kaldırıldı.", "success");
    } catch (err: any) {
      showMsg(err?.message || "Cihaz kaldırılamadı.", "error");
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetchApi("/users/me/notification-preferences", {
        method: "PUT",
        data: settings,
      });
      const json = await res.json();
      if (json.success) {
        showMsg("Bildirim tercihleriniz başarıyla kaydedildi.", "success");
      } else {
        showMsg("Kaydedilirken bir hata oluştu.", "error");
      }
    } catch {
      showMsg("Bir bağlantı hatası oluştu.", "error");
    } finally {
      setLoading(false);
    }
  };

  const ToggleItem = ({
    icon: Icon,
    label,
    description,
    checked,
    onChange,
  }: {
    icon: React.ElementType;
    label: string;
    description: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }) => (
    <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0 mt-0.5">
          <Icon className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
        </div>
        <div className="min-w-0">
          <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm">
            {label}
          </div>
          <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
            {description}
          </div>
        </div>
      </div>

      <label className="relative inline-flex items-center cursor-pointer shrink-0">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-highest)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]" />
      </label>
    </div>
  );

  if (isInitializing) {
    return (
      <div className="m3-card rounded-[24px] p-6 space-y-4">
        <div className="h-5 w-44 rounded bg-[var(--md-sys-color-surface-container-high)]" />
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-16 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 0. WEB PUSH BROWSER & DEVICE REGISTRATION */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--lg-border)]">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span>Tarayıcı Web Push Bildirimleri</span>
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
              Sekme kapalıyken bile beğeni, yorum, takip, mesaj ve acil duyuruları cihazına anında al.
            </p>
          </div>
          {!isChecking && (
            <span
              className={
                isSubscribed
                  ? "text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0"
                  : permission === "denied"
                  ? "text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 shrink-0"
                  : "text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] shrink-0"
              }
            >
              {isSubscribed ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Bu Cihazda Aktif
                </>
              ) : permission === "denied" ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Tarayıcıda Engelli
                </>
              ) : (
                "Kapalı"
              )}
            </span>
          )}
        </div>

        {iosNeedsInstall ? (
          <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] p-4 text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed space-y-1.5">
            <div className="font-bold text-[var(--md-sys-color-on-surface)]">
              iPhone / iPad için Ana Ekrana Ekle
            </div>
            <p>
              iOS Safari üzerinde Web Push bildirimleri yalnızca uygulama ana ekrandan açıldığında çalışır.
              Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunup <strong>Ana Ekrana Ekle</strong> seçeneğini kullan.
            </p>
          </div>
        ) : !supported ? (
          <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] p-4 text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            Bu tarayıcı veya güvensiz bağlantı (HTTP) ortamı Web Push bildirimlerini desteklemiyor.
            Güncel bir tarayıcıda HTTPS üzerinden açarak anlık bildirimleri etkinleştirebilirsin.
          </div>
        ) : permission === "denied" ? (
          <div className="rounded-2xl bg-rose-500/8 border border-rose-500/25 p-4 text-xs text-[var(--md-sys-color-on-surface)] leading-relaxed space-y-1">
            <div className="font-bold text-rose-600 dark:text-rose-400">
              Tarayıcı bildirim izni kapalı
            </div>
            <p className="text-[var(--md-sys-color-on-surface-variant)]">
              Adres çubuğundaki kilit/site ayarları simgesinden <strong>Bildirimler</strong> iznini
              <strong> İzin Ver</strong> olarak değiştirip sayfayı yenilediğinde tekrar etkinleştirebilirsin.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            {isSubscribed ? (
              <>
                <button
                  type="button"
                  onClick={handleTestWebPush}
                  disabled={isTesting || isMutating}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isTesting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <BellRing className="w-4 h-4" />
                  )}
                  <span>Test Bildirimi Gönder</span>
                </button>
                <button
                  type="button"
                  onClick={handleDisableWebPush}
                  disabled={isMutating || isTesting}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isMutating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <BellOff className="w-4 h-4" />
                  )}
                  <span>Bu Cihazda Kapat</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleEnableWebPush}
                disabled={isMutating || isChecking}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
              >
                {isMutating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <BellRing className="w-4 h-4" />
                )}
                <span>Web Push Bildirimlerini Aç</span>
              </button>
            )}
          </div>
        )}

        {/* Registered Devices List */}
        {devices.length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Bildirim Alan Kayıtlı Cihazlar ({devices.length})
            </div>
            <div className="divide-y divide-[var(--lg-border)] rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] overflow-hidden">
              {devices.map((dev) => (
                <div
                  key={dev.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                        {dev.deviceLabel}
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        Son kullanım: {formatTimeAgo(dev.lastUsedAt || dev.createdAt)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleRemoveDevice(dev.id)}
                    aria-label={`${dev.deviceLabel} cihazını kaldır`}
                    title="Cihazı Kaldır"
                    className="w-9 h-9 rounded-xl hover:bg-rose-500/12 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <form onSubmit={handleUpdate} className="space-y-5">
        {/* 1. DELIVERY CHANNELS */}
        <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[var(--lg-border)]">
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Ana Bildirim Kanalları
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Bildirimlerin size hangi kanallar üzerinden ulaştırılacağını seçin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ToggleItem
              icon={Bell}
              label="Anlık Push Bildirimleri"
              description="Tarayıcı Web Push ve uygulama içi gerçek zamanlı bildirimler"
              checked={settings.pushEnabled}
              onChange={(c) => setSettings({ ...settings, pushEnabled: c })}
            />
            <ToggleItem
              icon={Mail}
              label="E-posta Bildirimleri"
              description="Önemli etkileşimler, mesajlar ve güvenlik uyarıları"
              checked={settings.emailEnabled}
              onChange={(c) => setSettings({ ...settings, emailEnabled: c })}
            />
          </div>
        </section>

        {/* 2. SOCIAL & INTERACTION TRIGGERS */}
        <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="pb-3 border-b border-[var(--lg-border)]">
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Sosyal Etkileşimler ve Topluluk
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Hangi etkinliklerde haberdar edilmek istediğinizi özelleştirin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ToggleItem
              icon={Heart}
              label="Beğeniler"
              description="Gönderiniz veya projeniz beğenildiğinde"
              checked={settings.likes}
              onChange={(c) => setSettings({ ...settings, likes: c })}
            />
            <ToggleItem
              icon={MessageCircle}
              label="Yorumlar ve Yanıtlar"
              description="Paylaşımlarınıza yorum veya yanıt geldiğinde"
              checked={settings.comments}
              onChange={(c) => setSettings({ ...settings, comments: c })}
            />
            <ToggleItem
              icon={AtSign}
              label="Bahsedilmeler (@mention)"
              description="Bir gönderide veya yorumda etiketlendiğinizde"
              checked={settings.mentions}
              onChange={(c) => setSettings({ ...settings, mentions: c })}
            />
            <ToggleItem
              icon={UserPlus}
              label="Yeni Takipçiler"
              description="Biri sizi takip etmeye başladığında"
              checked={settings.follows}
              onChange={(c) => setSettings({ ...settings, follows: c })}
            />
            <ToggleItem
              icon={Send}
              label="Direkt Mesajlar"
              description="Yeni bir özel mesaj aldığınızda"
              checked={settings.messages}
              onChange={(c) => setSettings({ ...settings, messages: c })}
            />
            <ToggleItem
              icon={Sparkles}
              label="Topluluk & Yarışma Duyuruları"
              description="Genç Sosyal etkinlikleri ve geliştirici bülteni"
              checked={settings.newsletters}
              onChange={(c) => setSettings({ ...settings, newsletters: c })}
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-[var(--lg-border)]">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Bildirim Tercihlerini Kaydet
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
