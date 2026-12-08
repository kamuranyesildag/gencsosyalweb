import { fetchApi } from "./api";

export interface PushDeviceItem {
  id: number;
  kind?: "web" | "mobile";
  provider?: "fcm" | "expo" | "apns" | string;
  platform?: "android" | "ios" | "harmony" | "mobile" | string;
  appVersion?: string | null;
  deviceLabel: string;
  endpointHost: string;
  createdAt: string;
  lastUsedAt: string;
}

export interface MobilePushStatusInfo {
  fcmMode: "fcm_v1" | "fcm_legacy" | "unconfigured";
  fcmConfigured: boolean;
  expoConfigured: boolean;
  androidChannelId: string;
  deepLinkScheme: string;
  endpoints: {
    register: string;
    unregister: string;
    test: string;
  };
  devices: Array<{
    id: number;
    kind: "mobile";
    provider: string;
    platform: string;
    deviceLabel: string;
    appVersion?: string | null;
    tokenPreview: string;
    createdAt: string;
    lastUsedAt: string;
  }>;
}

export type WebPushPermission = "default" | "granted" | "denied" | "unsupported";

export function isWebPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIosNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

export function getNotificationPermission(): WebPushPermission {
  if (!isWebPushSupported()) return "unsupported";
  return Notification.permission as WebPushPermission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function buildClientDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Web Tarayıcı";
  const ua = navigator.userAgent.toLowerCase();
  const os =
    ua.includes("iphone") || ua.includes("ipad")
      ? "iOS"
      : ua.includes("android")
      ? "Android"
      : ua.includes("mac os") || ua.includes("macintosh")
      ? "macOS"
      : ua.includes("windows")
      ? "Windows"
      : ua.includes("linux")
      ? "Linux"
      : "Cihaz";

  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("opr/") || ua.includes("opera")
    ? "Opera"
    : ua.includes("firefox")
    ? "Firefox"
    : ua.includes("chrome") || ua.includes("crios")
    ? "Chrome"
    : ua.includes("safari")
    ? "Safari"
    : "Tarayıcı";

  return `${os} · ${browser}`;
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function fetchVapidPublicKey(): Promise<string> {
  const res = await fetchApi("/push/vapid-public-key");
  const json = await res.json();
  if (!res.ok || !json?.success || !json?.data?.publicKey) {
    throw new Error(json?.error?.message || "Web Push anahtarı sunucudan alınamadı.");
  }
  return json.data.publicKey as string;
}

async function saveSubscriptionOnServer(subscription: PushSubscription): Promise<PushDeviceItem> {
  const subJson = subscription.toJSON();
  const endpoint = subJson.endpoint;
  const p256dh = subJson.keys?.p256dh;
  const auth = subJson.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    throw new Error("Tarayıcı push anahtarları okunamadı.");
  }

  const res = await fetchApi("/push/subscribe", {
    method: "POST",
    data: {
      endpoint,
      keys: { p256dh, auth },
      deviceLabel: buildClientDeviceLabel(),
    },
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.error?.message || "Push aboneliği kaydedilemedi.");
  }
  return json.data as PushDeviceItem;
}

export async function subscribeToWebPush(): Promise<PushDeviceItem> {
  if (!isWebPushSupported()) {
    throw new Error(
      isIosNonStandalone()
        ? "iPhone/iPad cihazlarda Web Push için uygulamayı Paylaş > Ana Ekrana Ekle ile açmalısın."
        : "Bu tarayıcı Web Push bildirimlerini desteklemiyor."
    );
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }

  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Tarayıcıda bildirim izni engellenmiş. Adres çubuğundaki kilit simgesinden izin verebilirsin."
        : "Bildirim izni verilmedi."
    );
  }

  const registration = await registerPushServiceWorker();
  if (!registration) {
    throw new Error("Servis çalışanı (Service Worker) başlatılamadı.");
  }

  const vapidPublicKey = await fetchVapidPublicKey();
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  try {
    const saved = await saveSubscriptionOnServer(subscription);
    window.dispatchEvent(new CustomEvent("web_push_status_changed"));
    return saved;
  } catch (err) {
    try {
      await subscription.unsubscribe();
      const fresh = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      const saved = await saveSubscriptionOnServer(fresh);
      window.dispatchEvent(new CustomEvent("web_push_status_changed"));
      return saved;
    } catch {
      throw err;
    }
  }
}

export async function unsubscribeFromWebPush(): Promise<void> {
  const existing = await getCurrentPushSubscription();
  if (existing) {
    const endpoint = existing.endpoint;
    try {
      await fetchApi("/push/unsubscribe", {
        method: "POST",
        data: { endpoint },
      });
    } catch {}
    try {
      await existing.unsubscribe();
    } catch {}
  }
  window.dispatchEvent(new CustomEvent("web_push_status_changed"));
}

export async function syncWebPushSubscriptionIfGranted(): Promise<void> {
  if (!isWebPushSupported() || Notification.permission !== "granted") return;
  try {
    const existing = await getCurrentPushSubscription();
    if (existing) {
      await saveSubscriptionOnServer(existing);
    }
  } catch {}
}

export async function registerMobilePushToken(input: {
  token: string;
  provider?: "fcm" | "expo" | "apns";
  platform?: "android" | "ios" | "harmony" | "mobile";
  deviceLabel?: string;
  deviceId?: string;
  appVersion?: string;
}): Promise<PushDeviceItem> {
  const res = await fetchApi("/push/mobile/register", {
    method: "POST",
    data: input,
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.error?.message || "Mobil uygulama bildirim anahtarı kaydedilemedi.");
  }
  try {
    localStorage.setItem("gencsosyal_mobile_push_token", input.token.trim());
  } catch {}
  window.dispatchEvent(new CustomEvent("web_push_status_changed"));
  return json.data as PushDeviceItem;
}

export async function unregisterMobilePushToken(token?: string): Promise<void> {
  const targetToken =
    token?.trim() ||
    (typeof localStorage !== "undefined"
      ? localStorage.getItem("gencsosyal_mobile_push_token") || ""
      : "");
  if (!targetToken) return;
  await fetchApi("/push/mobile/unregister", {
    method: "POST",
    data: { token: targetToken },
  });
  try {
    localStorage.removeItem("gencsosyal_mobile_push_token");
  } catch {}
  window.dispatchEvent(new CustomEvent("web_push_status_changed"));
}

export async function fetchMobilePushStatus(): Promise<MobilePushStatusInfo | null> {
  try {
    const res = await fetchApi("/push/mobile/status");
    const json = await res.json();
    if (!res.ok || !json?.success) return null;
    return json.data as MobilePushStatusInfo;
  } catch {
    return null;
  }
}

export async function fetchPushDevices(): Promise<PushDeviceItem[]> {
  const res = await fetchApi("/push/subscriptions");
  const json = await res.json();
  if (!res.ok || !json?.success || !Array.isArray(json.data)) {
    return [];
  }
  return json.data as PushDeviceItem[];
}

export async function deletePushDevice(
  id: number,
  kind?: "web" | "mobile"
): Promise<void> {
  const query = kind ? `?kind=${encodeURIComponent(kind)}` : "";
  const res = await fetchApi(`/push/subscriptions/${id}${query}`, {
    method: "DELETE",
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.error?.message || "Cihaz kaldırılamadı.");
  }
  window.dispatchEvent(new CustomEvent("web_push_status_changed"));
}

export async function sendTestWebPush(): Promise<{ sent: number; message: string }> {
  const res = await fetchApi("/push/test", { method: "POST" });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.error?.message || "Test bildirimi gönderilemedi.");
  }
  return {
    sent: Number(json.data?.sent || 1),
    message: json.data?.message || "Test bildirimi gönderildi.",
  };
}

/**
 * Initializes the Native / WebView Mobile Push Bridge (Android WebView, iOS WKWebView,
 * React Native WebView, Flutter InAppWebView, Capacitor) so mobile apps can automatically
 * register their FCM / Expo token as soon as the user is authenticated.
 */
export function initMobileWebViewPushBridge(
  onNavigate?: (path: string) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const w = window as any;

  // 1. Expose global function for native evaluateJavascript calls
  w.gencSosyalRegisterMobilePushToken = async (
    tokenOrPayload:
      | string
      | {
          token?: string;
          fcmToken?: string;
          expoPushToken?: string;
          provider?: "fcm" | "expo" | "apns";
          platform?: "android" | "ios" | "harmony" | "mobile";
          deviceLabel?: string;
          deviceId?: string;
          appVersion?: string;
        },
    platform?: "android" | "ios" | "harmony" | "mobile",
    deviceLabel?: string
  ) => {
    try {
      if (typeof tokenOrPayload === "string") {
        return await registerMobilePushToken({
          token: tokenOrPayload,
          platform,
          deviceLabel,
        });
      }
      const token =
        tokenOrPayload?.token ||
        tokenOrPayload?.fcmToken ||
        tokenOrPayload?.expoPushToken ||
        "";
      if (!token) return null;
      return await registerMobilePushToken({
        token,
        provider: tokenOrPayload.provider,
        platform: tokenOrPayload.platform || platform,
        deviceLabel: tokenOrPayload.deviceLabel || deviceLabel,
        deviceId: tokenOrPayload.deviceId,
        appVersion: tokenOrPayload.appVersion,
      });
    } catch (err) {
      console.warn("[MobilePushBridge] Token kaydedilemedi:", err);
      return null;
    }
  };

  // 2. If native app pre-injected window.__GENCSOSYAL_NATIVE_PUSH_TOKEN__ before auth loaded, sync it now
  if (w.__GENCSOSYAL_NATIVE_PUSH_TOKEN__) {
    const pre = w.__GENCSOSYAL_NATIVE_PUSH_TOKEN__;
    w.gencSosyalRegisterMobilePushToken(
      pre,
      w.__GENCSOSYAL_NATIVE_PLATFORM__,
      w.__GENCSOSYAL_NATIVE_DEVICE_LABEL__
    );
  }

  // 3. Listen for postMessage events from React Native WebView / Flutter / iOS / Android bridges
  const handleBridgeMessage = (event: Event) => {
    try {
      const rawData = (event as MessageEvent).data;
      if (!rawData) return;
      const parsed =
        typeof rawData === "string" && rawData.trim().startsWith("{")
          ? JSON.parse(rawData)
          : rawData;

      if (!parsed || typeof parsed !== "object") return;

      if (
        parsed.type === "GENCSOSYAL_MOBILE_PUSH_TOKEN" ||
        parsed.type === "REGISTER_PUSH_TOKEN" ||
        parsed.type === "FCM_TOKEN" ||
        parsed.type === "EXPO_PUSH_TOKEN"
      ) {
        w.gencSosyalRegisterMobilePushToken(parsed);
      } else if (
        (parsed.type === "GENCSOSYAL_PUSH_NAVIGATE" ||
          parsed.type === "PUSH_NAVIGATE") &&
        typeof parsed.url === "string" &&
        onNavigate
      ) {
        const target = parsed.url.trim();
        if (target.startsWith("/") && !target.startsWith("//")) {
          onNavigate(target);
        }
      }
    } catch {
      // Ignore unrelated postMessage payloads
    }
  };

  window.addEventListener("message", handleBridgeMessage);
  document.addEventListener("message", handleBridgeMessage as EventListener);

  // 4. Proactively ask any attached native shell for its push token
  try {
    const reqMsg = JSON.stringify({
      type: "GENCSOSYAL_AUTH_READY_REQUEST_PUSH_TOKEN",
    });
    if (w.ReactNativeWebView && typeof w.ReactNativeWebView.postMessage === "function") {
      w.ReactNativeWebView.postMessage(reqMsg);
    }
    if (w.FlutterChannel && typeof w.FlutterChannel.postMessage === "function") {
      w.FlutterChannel.postMessage(reqMsg);
    }
    if (w.AndroidBridge && typeof w.AndroidBridge.requestPushToken === "function") {
      const tokenFromAndroid = w.AndroidBridge.requestPushToken();
      if (typeof tokenFromAndroid === "string" && tokenFromAndroid.length >= 16) {
        w.gencSosyalRegisterMobilePushToken(tokenFromAndroid, "android");
      }
    }
    if (
      w.webkit?.messageHandlers?.gencSosyalPush &&
      typeof w.webkit.messageHandlers.gencSosyalPush.postMessage === "function"
    ) {
      w.webkit.messageHandlers.gencSosyalPush.postMessage({
        type: "GENCSOSYAL_AUTH_READY_REQUEST_PUSH_TOKEN",
      });
    }
  } catch {}

  return () => {
    window.removeEventListener("message", handleBridgeMessage);
    document.removeEventListener("message", handleBridgeMessage as EventListener);
  };
}
