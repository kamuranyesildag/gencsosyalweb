import { fetchApi } from "./api";

export interface PushDeviceItem {
  id: number;
  deviceLabel: string;
  endpointHost: string;
  createdAt: string;
  lastUsedAt: string;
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
  const os = ua.includes("iphone") || ua.includes("ipad")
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
    // Retry once with fresh subscription in case browser held an outdated VAPID key subscription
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

export async function fetchPushDevices(): Promise<PushDeviceItem[]> {
  const res = await fetchApi("/push/subscriptions");
  const json = await res.json();
  if (!res.ok || !json?.success || !Array.isArray(json.data)) {
    return [];
  }
  return json.data as PushDeviceItem[];
}

export async function deletePushDevice(id: number): Promise<void> {
  const res = await fetchApi(`/push/subscriptions/${id}`, { method: "DELETE" });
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
