import { create } from 'zustand';
import { fetchApi } from '../lib/api';
import { useAuthStore } from './useAuth';

interface UnreadState {
  unreadNotifications: number;
  unreadMessages: number;
  fetchUnread: (force?: boolean) => Promise<void>;
  markNotificationsRead: () => void;
  markMessagesRead: () => void;
}

const UNREAD_COOLDOWN_MS = 15_000;
let lastUnreadFetchAt = 0;
let inFlightUnreadPromise: Promise<void> | null = null;

export const useUnreadStore = create<UnreadState>((set) => ({
  unreadNotifications: 0,
  unreadMessages: 0,

  fetchUnread: async (force = false) => {
    const { isAuthenticated } = useAuthStore.getState();
    if (!isAuthenticated) {
      lastUnreadFetchAt = 0;
      set({ unreadNotifications: 0, unreadMessages: 0 });
      return;
    }

    // Avoid wasting battery/bandwidth when browser tab is backgrounded
    if (!force && typeof document !== 'undefined' && document.hidden) {
      return;
    }

    // Single-flight deduplication when Header + MobileBottomNav mount simultaneously
    if (inFlightUnreadPromise) {
      return inFlightUnreadPromise;
    }

    const now = Date.now();
    if (!force && now - lastUnreadFetchAt < UNREAD_COOLDOWN_MS) {
      return;
    }

    inFlightUnreadPromise = (async () => {
      try {
        lastUnreadFetchAt = Date.now();
        const [notifResult, msgResult] = await Promise.allSettled([
          fetchApi('/notifications?limit=20'),
          fetchApi('/messages/conversations'),
        ]);

        let notifCount: number | null = null;
        if (notifResult.status === 'fulfilled' && notifResult.value.ok) {
          const notifJson = await notifResult.value.json().catch(() => null);
          if (notifJson?.success && Array.isArray(notifJson.data)) {
            notifCount = notifJson.data.filter((n: any) => !n.isRead).length;
          }
        }

        let msgCount: number | null = null;
        if (msgResult.status === 'fulfilled' && msgResult.value.ok) {
          const msgJson = await msgResult.value.json().catch(() => null);
          if (msgJson?.success && Array.isArray(msgJson.data)) {
            msgCount = msgJson.data.reduce(
              (acc: number, c: any) => acc + (c.unreadCount || 0),
              0
            );
          }
        }

        set((prev) => ({
          unreadNotifications: notifCount ?? prev.unreadNotifications,
          unreadMessages: msgCount ?? prev.unreadMessages,
        }));
      } catch {
        // Graceful fallback on network glitch
      } finally {
        inFlightUnreadPromise = null;
      }
    })();

    return inFlightUnreadPromise;
  },

  markNotificationsRead: () => set({ unreadNotifications: 0 }),
  markMessagesRead: () => set({ unreadMessages: 0 }),
}));
