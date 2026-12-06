import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useGencOneSheet } from "../../context/useGencOneSheet";
import { useAuthStore } from "../../context/useAuth";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";
import { SettingsGencOne } from "./SettingsGencOne";

export function GencOneCenterSheet() {
  const { isOpen, section, closeSheet, setSection } = useGencOneSheet();
  const { user, isAuthenticated, setUser } = useAuthStore();

  const [profileData, setProfileData] = useState<any>(() => ({
    displayName: user?.displayName || "",
    bio: user?.bio || "",
    location: user?.location || "",
    website: user?.website || "",
    avatarUrl: user?.avatarUrl || "",
    coverUrl: user?.coverUrl || "",
    isPrivate: false,
    allowSearchEngineIndexing: true,
    messagePreference: "ANYONE",
    mentionPreference: "ANYONE",
    defaultPostVisibility: "PUBLIC",
  }));
  const [email, setEmail] = useState(() => user?.email || "");
  const [username, setUsername] = useState(() => user?.username || "");
  const [is2FAEnabled, setIs2FAEnabled] = useState(() =>
    Boolean(user?.twoFactorEnabled)
  );

  const loadSheetProfile = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await fetchApi("/auth/me");
      const json = await res.json().catch(() => null);
      if (json?.success && json.data) {
        const u = json.data;
        setEmail(u.email || "");
        setUsername(u.username || "");
        setIs2FAEnabled(Boolean(u.twoFactorEnabled));
        setProfileData({
          displayName: u.displayName || "",
          bio: u.bio || "",
          location: u.location || "",
          website: u.website || "",
          avatarUrl: u.avatarUrl || "",
          coverUrl: u.coverUrl || "",
          isPrivate: Boolean(u.isPrivate),
          allowSearchEngineIndexing: u.allowSearchEngineIndexing ?? true,
          messagePreference: u.messagePreference || "ANYONE",
          mentionPreference: u.mentionPreference || "ANYONE",
          defaultPostVisibility: u.defaultPostVisibility || "PUBLIC",
        });
      }
    } catch {
      // Keep fallback auth store snapshot
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isOpen) return;
    loadSheetProfile();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSheet();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeSheet, loadSheetProfile]);

  useEffect(() => {
    if (!user) return;
    setEmail(user.email || "");
    setUsername(user.username || "");
    setIs2FAEnabled(Boolean(user.twoFactorEnabled));
    setProfileData((prev: any) => ({
      ...prev,
      displayName: user.displayName || prev.displayName,
      bio: user.bio ?? prev.bio,
      location: user.location ?? prev.location,
      website: user.website ?? prev.website,
      avatarUrl: user.avatarUrl ?? prev.avatarUrl,
      coverUrl: user.coverUrl ?? prev.coverUrl,
    }));
  }, [
    user?.id,
    user?.email,
    user?.username,
    user?.twoFactorEnabled,
    user?.displayName,
    user?.bio,
    user?.location,
    user?.website,
    user?.avatarUrl,
    user?.coverUrl,
  ]);

  const handle2FAChange = useCallback(
    (enabled: boolean) => {
      setIs2FAEnabled(enabled);
      const current = useAuthStore.getState().user;
      if (current && current.twoFactorEnabled !== enabled) {
        setUser({ ...current, twoFactorEnabled: enabled });
      }
    },
    [setUser]
  );

  const handleUsernameChange = useCallback((nextUsername: string) => {
    setUsername(nextUsername);
  }, []);

  const showMsg = useCallback(
    (text: string, type: "success" | "error" = "success") => {
      if (type === "error") toast.error(text);
      else toast.success(text);
    },
    []
  );

  if (typeof document === "undefined" || !isAuthenticated) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[110] flex flex-col justify-end sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Genç One Hesaplar Merkezi"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }}
            onClick={closeSheet}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Bottom-up Slide-In & Slide-Down Sheet (Mobile & Desktop Responsive) */}
          <motion.div
            initial={{ y: "100%", opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.92 }}
            transition={{ type: "spring", stiffness: 340, damping: 34, mass: 0.9 }}
            className="relative z-10 w-full sm:max-w-[540px] md:max-w-[620px] h-[92dvh] sm:h-auto sm:max-h-[86dvh] sm:mb-6 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Mobile Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/25" />
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto no-scrollbar px-4 sm:px-6 pt-3 pb-[calc(1.5rem+var(--sab,0px))]">
              <SettingsGencOne
                profileData={profileData}
                setProfileData={setProfileData}
                email={email}
                username={username}
                showMsg={showMsg}
                loadProfile={loadSheetProfile}
                is2FAEnabled={is2FAEnabled}
                on2FAChange={handle2FAChange}
                onEmailChange={setEmail}
                onUsernameChange={handleUsernameChange}
                externalSection={section}
                onExternalSectionChange={setSection}
                isSheet
                onRequestCloseSheet={closeSheet}
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
