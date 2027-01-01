import { create } from "zustand";

export type GShieldActionType =
  | "ALLOW"
  | "WARN"
  | "REVIEW"
  | "SHADOW_HIDE"
  | "BLOCK"
  | "AUTO_MUTE"
  | "AUTO_FREEZE"
  | "RATE_LIMIT";

export interface GShieldPayload {
  logId: string | null;
  action: GShieldActionType;
  riskScore: number;
  category: string;
  categoryLabelTr?: string;
  title: string;
  message: string;
  reasonTr: string;
  strikePoints: number;
  maxStrikePoints: number;
  canAppeal: boolean;
  restrictionEndsAt: string | null;
  retryAfterSec: number | null;
  requiresAcknowledge?: boolean;
  unacknowledgedStrikeId?: number | null;
  level?: number;
}

interface GShieldState {
  modalPayload: GShieldPayload | null;
  bannerPayload: GShieldPayload | null;
  appealOpen: boolean;
  appealLogId: string | null;
  appealReasonPreview: string;
  handlePayload: (payload: GShieldPayload) => void;
  closeModal: () => void;
  dismissBanner: () => void;
  openAppeal: (logId: string | null, reasonPreview?: string) => void;
  closeAppeal: () => void;
}

export const useGShieldStore = create<GShieldState>((set) => ({
  modalPayload: null,
  bannerPayload: null,
  appealOpen: false,
  appealLogId: null,
  appealReasonPreview: "",

  handlePayload: (payload) => {
    if (!payload || payload.action === "ALLOW") return;
    if (payload.action === "WARN" || payload.action === "REVIEW") {
      set({ bannerPayload: payload });
      return;
    }
    set({ modalPayload: payload });
  },

  closeModal: () => set({ modalPayload: null }),
  dismissBanner: () => set({ bannerPayload: null }),

  openAppeal: (logId, reasonPreview = "") =>
    set({
      modalPayload: null,
      appealOpen: true,
      appealLogId: logId,
      appealReasonPreview: reasonPreview,
    }),

  closeAppeal: () =>
    set({
      appealOpen: false,
      appealLogId: null,
      appealReasonPreview: "",
    }),
}));
