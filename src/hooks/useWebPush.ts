import { useCallback, useEffect, useState } from "react";
import {
  deletePushDevice,
  fetchPushDevices,
  getCurrentPushSubscription,
  getNotificationPermission,
  isIosNonStandalone,
  isWebPushSupported,
  sendTestWebPush,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  type PushDeviceItem,
  type WebPushPermission,
} from "../lib/webPush";
import { useAuthStore } from "../context/useAuth";

export function useWebPush(options?: { loadDevices?: boolean }) {
  const { isAuthenticated } = useAuthStore();
  const loadDevices = options?.loadDevices ?? false;

  const [supported] = useState<boolean>(() => isWebPushSupported());
  const [iosNeedsInstall] = useState<boolean>(() => isIosNonStandalone());
  const [permission, setPermission] = useState<WebPushPermission>(() =>
    getNotificationPermission()
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [devices, setDevices] = useState<PushDeviceItem[]>([]);
  const [isChecking, setIsChecking] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const refresh = useCallback(async () => {
    setPermission(getNotificationPermission());
    if (isWebPushSupported()) {
      const sub = await getCurrentPushSubscription();
      setIsSubscribed(Boolean(sub));
    } else {
      setIsSubscribed(false);
    }

    if (loadDevices && isAuthenticated) {
      try {
        const list = await fetchPushDevices();
        setDevices(list);
      } catch {
        setDevices([]);
      }
    }
    setIsChecking(false);
  }, [loadDevices, isAuthenticated]);

  useEffect(() => {
    refresh();
    const onStatusChanged = () => {
      refresh();
    };
    window.addEventListener("web_push_status_changed", onStatusChanged);
    return () => {
      window.removeEventListener("web_push_status_changed", onStatusChanged);
    };
  }, [refresh]);

  const enablePush = useCallback(async () => {
    setIsMutating(true);
    try {
      const device = await subscribeToWebPush();
      await refresh();
      return device;
    } finally {
      setIsMutating(false);
    }
  }, [refresh]);

  const disablePush = useCallback(async () => {
    setIsMutating(true);
    try {
      await unsubscribeFromWebPush();
      await refresh();
    } finally {
      setIsMutating(false);
    }
  }, [refresh]);

  const removeDevice = useCallback(
    async (id: number, kind?: "web" | "mobile") => {
      setIsMutating(true);
      try {
        await deletePushDevice(id, kind);
        await refresh();
      } finally {
        setIsMutating(false);
      }
    },
    [refresh]
  );

  const sendTest = useCallback(async () => {
    setIsTesting(true);
    try {
      return await sendTestWebPush();
    } finally {
      setIsTesting(false);
    }
  }, []);

  return {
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
  };
}
