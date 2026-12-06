import { create } from "zustand";

export type GencOneSection =
  | "hub"
  | "profiles"
  | "experiences"
  | "security"
  | "personal"
  | "data"
  | "subscriptions"
  | "accounts"
  | "verification";

interface GencOneSheetState {
  isOpen: boolean;
  section: GencOneSection;
  openSheet: (section?: GencOneSection) => void;
  closeSheet: () => void;
  setSection: (section: GencOneSection) => void;
}

export const useGencOneSheet = create<GencOneSheetState>((set) => ({
  isOpen: false,
  section: "hub",
  openSheet: (section = "hub") => set({ isOpen: true, section }),
  closeSheet: () => set({ isOpen: false }),
  setSection: (section) => set({ section }),
}));
