/* Genç Sosyal Web Push Service Worker */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function sanitizeUrlPath(rawUrl) {
  if (typeof rawUrl !== "string") return "/notifications";
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/notifications";
  }
  return trimmed;
}

self.addEventListener("push", (event) => {
  let payload = {
    title: "Genç Sosyal",
    body: "Yeni bir bildirimin var.",
    url: "/notifications",
    icon: "/icon-192.png",
    badge: "/favicon-32x32.png",
    tag: "gencsosyal-notification",
    renotify: true,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title : payload.title,
          body: typeof parsed.body === "string" ? parsed.body : payload.body,
          url: sanitizeUrlPath(parsed.url),
          icon:
            typeof parsed.icon === "string" && parsed.icon.startsWith("/")
              ? parsed.icon
              : "/icon-192.png",
          badge:
            typeof parsed.badge === "string" && parsed.badge.startsWith("/")
              ? parsed.badge
              : "/favicon-32x32.png",
          tag: typeof parsed.tag === "string" ? parsed.tag : payload.tag,
          renotify: parsed.renotify !== false,
        };
      }
    } catch {
      try {
        const text = event.data.text();
        if (text) payload.body = text;
      } catch {}
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      renotify: payload.renotify,
      vibrate: [120, 60, 120],
      data: {
        url: payload.url,
      },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = sanitizeUrlPath(event.notification?.data?.url);
  const fullTargetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            client.postMessage({ type: "PUSH_NAVIGATE", url: targetPath });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullTargetUrl);
        }
        return undefined;
      })
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const res = await fetch("/api/v1/push/vapid-public-key");
        const json = await res.json();
        const publicKey = json?.data?.publicKey;
        if (!publicKey) return;

        const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
        const base64 = (publicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
        const raw = atob(base64);
        const keyBytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i += 1) {
          keyBytes[i] = raw.charCodeAt(i);
        }

        const newSub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes,
        });

        const subJson = newSub.toJSON();
        if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) return;

        await fetch("/api/v1/push/subscribe", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys.p256dh,
              auth: subJson.keys.auth,
            },
          }),
        });
      } catch {}
    })()
  );
});
