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
import {
  fetchMobilePushStatus,
  registerMobilePushToken,
  type MobilePushStatusInfo,
} from "../../lib/webPush";
import { formatTimeAgo } from "../../lib/utils";

interface SettingsNotificationsProps {
  showMsg: (text: string, type?: "success" | "error") => void;
}

export function SettingsNotifications({ showMsg }: SettingsNotificationsProps) {
  const [loading, setLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [mobileStatus, setMobileStatus] = useState<MobilePushStatusInfo | null>(null);
  const [showMobileTokenForm, setShowMobileTokenForm] = useState(false);
  const [mobileTokenInput, setMobileTokenInput] = useState("");
  const [mobilePlatformInput, setMobilePlatformInput] = useState<"android" | "ios">("android");
  const [mobileLabelInput, setMobileLabelInput] = useState("");
  const [isSavingMobileToken, setIsSavingMobileToken] = useState(false);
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
    refresh,
    enablePush,
    disablePush,
    removeDevice,
    sendTest,
  } = useWebPush({ loadDevices: true });

  useEffect(() => {
    Promise.all([
      fetchApi("/users/me/notification-preferences")
        .then((res) => res.json())
        .then((json) => {
          if (json.success && json.data) {
            setSettings(json.data);
          }
        })
        .catch((err) => console.error(err)),
      fetchMobilePushStatus().then((st) => setMobileStatus(st)),
    ]).finally(() => setIsInitializing(false));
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

  const handleRemoveDevice = async (id: number, kind?: "web" | "mobile") => {
    try {
      await removeDevice(id, kind);
      const st = await fetchMobilePushStatus();
      setMobileStatus(st);
      showMsg("Cihaz bildirim listesinden kaldırıldı.", "success");
    } catch (err: any) {
      showMsg(err?.message || "Cihaz kaldırılamadı.", "error");
    }
  };

  const handleRegisterMobileToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanToken = mobileTokenInput.trim();
    if (cleanToken.length < 16) {
      showMsg("Lütfen geçerli bir FCM veya Expo Push token girin.", "error");
      return;
    }
    setIsSavingMobileToken(true);
    try {
      await registerMobilePushToken({
        token: cleanToken,
        platform: mobilePlatformInput,
        deviceLabel: mobileLabelInput.trim() || undefined,
      });
      setMobileTokenInput("");
      setMobileLabelInput("");
      setShowMobileTokenForm(false);
      setSettings((prev) => ({ ...prev, pushEnabled: true }));
      await refresh();
      const st = await fetchMobilePushStatus();
      setMobileStatus(st);
      showMsg("Mobil uygulama bildirim cihazı başarıyla kaydedildi.", "success");
    } catch (err: any) {
      showMsg(err?.message || "Mobil bildirim anahtarı kaydedilemedi.", "error");
    } finally {
      setIsSavingMobileToken(false);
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

  const mobileDeviceCount = devices.filter((d) => d.kind === "mobile").length;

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
      {/* 0. MOBILE APP & WEB PUSH DEVICE REGISTRATION */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--lg-border)]">
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span>Mobil Uygulama ve Web Push Bildirimleri</span>
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
              Uygulama veya sekme kapalıyken bile beğeni, yorum, takip, mesaj ve acil duyuruları mobil cihazına (FCM / Expo) ve tarayıcına anında al.
            </p>
          </div>
          {!isChecking && (
            <span
              className={
                isSubscribed || mobileDeviceCount > 0
                  ? "text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0"
                  : permission === "denied"
                  ? "text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 shrink-0"
                  : "text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] shrink-0"
              }
            >
              {isSubscribed || mobileDeviceCount > 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {mobileDeviceCount > 0
                    ? `${mobileDeviceCount} Mobil Cihaz Aktif`
                    : "Bu Cihazda Aktif"}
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

        {/* Mobile App (FCM / Expo / WebView Bridge) Status Banner */}
        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                  Mobil Uygulama Bildirim Köprüsü (Android & iOS)
                </div>
                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  FCM HTTP v1 / Expo Push • Kanal:{" "}
                  <code className="font-mono text-[10px]">
                    {mobileStatus?.androidChannelId || "gencsosyal_default"}
                  </code>{" "}
                  • Deep Link:{" "}
                  <code className="font-mono text-[10px]">
                    {mobileStatus?.deepLinkScheme || "gencsosyal://"}
                  </code>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {devices.length > 0 && (
                <button
                  type="button"
                  onClick={handleTestWebPush}
                  disabled={isTesting || isMutating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isTesting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BellRing className="w-3.5 h-3.5" />
                  )}
                  <span>Cihazlara Test Gönder</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowMobileTokenForm((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                {showMobileTokenForm ? "Kapat" : "Mobil Cihaz Token Ekle"}
              </button>
            </div>
          </div>

          {showMobileTokenForm && (
            <form
              onSubmit={handleRegisterMobileToken}
              className="pt-3 border-t border-[var(--lg-border)] space-y-2.5"
            >
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Mobil uygulamanız giriş yapıldığında{" "}
                <code className="font-mono">POST /api/v1/push/mobile/register</code> uç noktası veya{" "}
                <code className="font-mono">window.gencSosyalRegisterMobilePushToken(token)</code> WebView köprüsüyle token&apos;ı otomatik kaydeder. Manuel test için FCM veya{" "}
                <code className="font-mono">ExponentPushToken[...]</code> anahtarınızı aşağıdan da ekleyebilirsiniz:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={mobileTokenInput}
                  onChange={(e) => setMobileTokenInput(e.target.value)}
                  placeholder="FCM Token veya ExponentPushToken[...]"
                  className="sm:col-span-2 h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <div className="flex gap-2">
                  <select
                    value={mobilePlatformInput}
                    onChange={(e) =>
                      setMobilePlatformInput(e.target.value as "android" | "ios")
                    }
                    className="h-10 px-2.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface)]"
                  >
                    <option value="android">Android</option>
                    <option value="ios">iOS</option>
                  </select>
                  <input
                    type="text"
                    value={mobileLabelInput}
                    onChange={(e) => setMobileLabelInput(e.target.value)}
                    placeholder="Cihaz adı (opsiyonel)"
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface)]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingMobileToken}
                  className="px-4 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isSavingMobileToken ? "Kaydediliyor..." : "Mobil Cihazı Kaydet"}
                </button>
              </div>
            </form>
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
            Bu tarayıcı ortamı Web Push desteklemiyor; ancak kayıtlı mobil uygulama cihazlarınıza (FCM / Expo) bildirimler kesintisiz iletilir.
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
                  <span>Bu Tarayıcıda Kapat</span>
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
                <span>Tarayıcı Web Push Bildirimlerini Aç</span>
              </button>
            )}
          </div>
        )}

        {/* Registered Devices List (Both Mobile App & Web Push) */}
        {devices.length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Bildirim Alan Kayıtlı Cihazlar ({devices.length})
            </div>
            <div className="divide-y divide-[var(--lg-border)] rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] overflow-hidden">
              {devices.map((dev) => (
                <div
                  key={`${dev.kind || "web"}-${dev.id}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                          {dev.deviceLabel}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            dev.kind === "mobile"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
                          }`}
                        >
                          {dev.kind === "mobile"
                            ? `Mobil Uygulama (${String(dev.provider || "FCM").toUpperCase()})`
                            : "Web Push"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        Son kullanım: {formatTimeAgo(dev.lastUsedAt || dev.createdAt)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleRemoveDevice(dev.id, dev.kind)}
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
