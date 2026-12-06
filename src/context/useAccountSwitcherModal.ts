import { create } from "zustand";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "./useAuth";
import { useFollowStore } from "./useFollowStore";
import { useUnreadStore } from "./useUnreadStore";
import { toast } from "../components/ui/Toast";

export interface SwitchableAccount {
  id: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  verificationCategory: string | null;
  role: string;
  isCurrent: boolean;
}

interface AccountSwitcherState {
  isOpen: boolean;
  startInAddMode: boolean;
  accounts: SwitchableAccount[];
  loading: boolean;
  switchingId: number | null;
  openSwitcher: (startInAddMode?: boolean) => void;
  closeSwitcher: () => void;
  fetchAccounts: () => Promise<void>;
  switchAccount: (targetUserId: number) => Promise<boolean>;
  unlinkAccount: (targetUserId: number) => Promise<boolean>;
}

export const useAccountSwitcherModal = create<AccountSwitcherState>((set, get) => ({
  isOpen: false,
  startInAddMode: false,
  accounts: [],
  loading: false,
  switchingId: null,

  openSwitcher: (startInAddMode = false) => {
    const isAuthenticated = useAuthStore.getState().isAuthenticated;
    if (!isAuthenticated) return;
    set({ isOpen: true, startInAddMode });
    get().fetchAccounts();
  },

  closeSwitcher: () => set({ isOpen: false, startInAddMode: false }),

  fetchAccounts: async () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    set({ loading: true });
    try {
      const res = await fetchApi("/auth/switchable-accounts");
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data)) {
        set({ accounts: json.data });
      }
    } catch {
      // Keep existing accounts list on transient network glitch
    } finally {
      set({ loading: false });
    }
  },

  switchAccount: async (targetUserId: number) => {
    const currentUserId = useAuthStore.getState().user?.id;
    if (currentUserId === targetUserId) {
      set({ isOpen: false });
      return true;
    }

    set({ switchingId: targetUserId });
    try {
      const res = await fetchApi("/auth/switch-account", {
        method: "POST",
        data: { targetUserId },
      });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.success || !json.data?.accessToken || !json.data?.user) {
        toast.error(json?.error?.message || "Hesap değiştirilemedi.");
        await get().fetchAccounts();
        return false;
      }

      const { user, accessToken, refreshToken } = json.data;
      useAuthStore.getState().setAuth(user, accessToken, refreshToken);
      useFollowStore.getState().reset();
      useUnreadStore.getState().fetchUnread();

      window.dispatchEvent(
        new CustomEvent("account_switched", { detail: { user } })
      );
      window.dispatchEvent(new CustomEvent("stories_updated"));

      set({ isOpen: false, startInAddMode: false });
      toast.success(`@${user.username} hesabına geçildi.`);
      return true;
    } catch {
      toast.error("Hesap değiştirilirken bağlantı hatası oluştu.");
      return false;
    } finally {
      set({ switchingId: null });
    }
  },

  unlinkAccount: async (targetUserId: number) => {
    try {
      const res = await fetchApi(`/auth/switchable-accounts/${targetUserId}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast.error(json?.error?.message || "Hesap listeden kaldırılamadı.");
        return false;
      }

      set((state) => ({
        accounts: state.accounts.filter((a) => a.id !== targetUserId),
      }));
      toast.success("Hesap bu cihazdaki listeden kaldırıldı.");
      return true;
    } catch {
      toast.error("Bağlantı hatası oluştu.");
      return false;
    }
  },
}));
