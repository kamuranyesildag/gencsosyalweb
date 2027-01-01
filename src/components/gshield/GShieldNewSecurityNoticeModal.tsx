import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ShieldCheck,
  Smartphone,
  Check,
  ShieldAlert,
  X,
  ArrowRight,
  Sparkles,
  Loader2,
  Lock,
} from "lucide-react";
import { useAuthStore } from "../../context/useAuth";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";

const STORAGE_KEY = "gencsosyal_gshield_mobile_approval_notice_v1";

/**
 * Animated "Yeni Güvenlik Önlemi" announcement modal introducing
 * G-Shield Mobil Onay (Evet / Hayır) to web users who haven't enabled or dismissed it yet.
 */
export function GShieldNewSecurityNoticeModal() {
  const { isAuthenticated, user, setUser } = useAuthStore();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [demoApproved, setDemoApproved] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (user.mobileLoginApprovalEnabled) return;

    try {
      const seen = localStorage.getItem(STORAGE_KEY);
      if (seen === "dismissed" || seen === "enabled") return;
    } catch {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetchApi("/auth/mobile-approval/settings");
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (json?.success && json.data?.enabled === true) {
          try {
            localStorage.setItem(STORAGE_KEY, "enabled");
          } catch {}
          return;
        }
        setOpen(true);
      } catch {
        // Silently skip if offline/unreachable
      }
    }, 1100);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isAuthenticated, user?.id, user?.mobileLoginApprovalEnabled]);

  // Subtle interactive loop on the mini phone preview (disabled when reducedMotion is on)
  useEffect(() => {
    if (!open || reducedMotion) return;
    const interval = window.setInterval(() => {
      setDemoApproved((prev) => !prev);
    }, 2600);
    return () => window.clearInterval(interval);
  }, [open, reducedMotion]);

  const handleDismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "dismissed");
    } catch {}
    setOpen(false);
  };

  const handleEnableNow = async () => {
    if (enabling) return;
    setEnabling(true);
    try {
      const res = await fetchApi("/auth/mobile-approval/settings", {
        method: "PATCH",
        data: { enabled: true },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        try {
          localStorage.setItem(STORAGE_KEY, "enabled");
        } catch {}
        if (user) {
          setUser({ ...user, mobileLoginApprovalEnabled: true });
        }
        toast.success(
          json.data?.warning ||
            "G-Shield Mobil Onay (Evet/Hayır) hesabınızda etkinleştirildi!"
        );
        setOpen(false);
      } else {
        toast.error(json?.error?.message || "Ayar etkinleştirilemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setEnabling(false);
    }
  };

  const handleOpenSettings = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "dismissed");
    } catch {}
    setOpen(false);
    navigate("/settings?tab=security");
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.05 : 0.2 }}
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gshield-new-security-title"
          onClick={handleDismiss}
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 18 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            transition={{
              duration: reducedMotion ? 0.08 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[440px] rounded-[24px] bg-[#080A0E] text-[#F5F7FC] border border-[#293140] shadow-2xl overflow-hidden"
          >
            {/* Subtle top Nova Blue accent line */}
            <div className="h-1 w-full bg-gradient-to-r from-[#3478F6] via-[#26C6C3] to-[#2CCB91]" />

            {/* Close button */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Kapat"
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#141922] hover:bg-[#1B2230] border border-[#293140] flex items-center justify-center text-[#A5AFBE] hover:text-[#F5F7FC] transition-colors cursor-pointer z-10"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-6 space-y-5">
              {/* Animated Pill Badge */}
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase bg-[#3478F6]/15 text-[#6AA4FF] border border-[#3478F6]/35">
                  <Sparkles className="w-3.5 h-3.5" />
                  Yeni Güvenlik Önlemi
                </span>
              </div>

              {/* Animated Interactive Mini Phone / Shield Stage */}
              <div className="relative rounded-2xl bg-[#10141B] border border-[#293140] p-4 overflow-hidden">
                <div className="flex items-center gap-4">
                  {/* Animated Shield Radar */}
                  <div className="relative shrink-0 w-16 h-16 flex items-center justify-center">
                    {!reducedMotion && (
                      <>
                        <motion.span
                          animate={{ scale: [1, 1.55], opacity: [0.42, 0] }}
                          transition={{
                            duration: 2.2,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                          className="absolute inset-0 rounded-2xl border border-[#3478F6]"
                        />
                        <motion.span
                          animate={{ scale: [1, 1.35], opacity: [0.3, 0] }}
                          transition={{
                            duration: 2.2,
                            delay: 0.7,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                          className="absolute inset-0 rounded-2xl border border-[#26C6C3]"
                        />
                      </>
                    )}
                    <motion.div
                      animate={
                        reducedMotion
                          ? undefined
                          : { y: [0, -3, 0] }
                      }
                      transition={{
                        duration: 2.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="relative w-14 h-14 rounded-2xl bg-[#141922] border border-[#3478F6]/45 flex items-center justify-center"
                    >
                      <ShieldCheck className="w-7 h-7 text-[#478AFF]" />
                    </motion.div>
                  </div>

                  {/* Animated Mini Mobile Prompt Preview */}
                  <div className="flex-1 min-w-0 rounded-xl bg-[#141922] border border-[#293140] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6AA4FF]">
                        <Smartphone className="w-3 h-3" />
                        Web Giriş Onayı
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#3478F6]/15 border border-[#3478F6]/30 text-[10.5px] font-mono font-extrabold text-[#F5F7FC]">
                        Kod: 42
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A5AFBE] truncate">
                      Bu giriş size mi ait? · Chrome
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <motion.div
                        animate={
                          reducedMotion
                            ? undefined
                            : { scale: demoApproved ? [1, 1.05, 1] : 1 }
                        }
                        transition={{ duration: 0.45 }}
                        className="h-6 rounded-lg bg-[#2CCB91] text-[#080A0E] text-[10px] font-extrabold flex items-center justify-center gap-1"
                      >
                        <Check className="w-3 h-3 stroke-[2.8]" />
                        <span>Evet, Benim</span>
                      </motion.div>
                      <div className="h-6 rounded-lg bg-[#EF5350]/18 border border-[#EF5350]/40 text-[#EF5350] text-[10px] font-bold flex items-center justify-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        <span>Engelle</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Copy & Benefits */}
              <div className="space-y-2">
                <h2
                  id="gshield-new-security-title"
                  className="text-lg sm:text-xl font-extrabold tracking-tight text-[#F5F7FC]"
                >
                  G-Shield Mobil Onay (Evet / Hayır) Yayında
                </h2>
                <p className="text-xs sm:text-[13px] text-[#A5AFBE] leading-relaxed">
                  Artık webden şifrenle giriş yapıldığında telefonuna anlık onay bildirimi gelir.{" "}
                  <strong className="text-[#F5F7FC]">“Evet, Benim”</strong> demeden kimse hesabına giremez; şüpheli denemeleri tek dokunuşla engelleyebilirsin.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                <div className="rounded-xl bg-[#141922] border border-[#293140] p-2.5 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#2CCB91] shrink-0" />
                  <span className="text-[#A5AFBE]">2 haneli güvenlik kodu eşleşmesi</span>
                </div>
                <div className="rounded-xl bg-[#141922] border border-[#293140] p-2.5 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#EF5350] shrink-0" />
                  <span className="text-[#A5AFBE]">Tek tıkla şüpheli IP engelleme</span>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={enabling}
                  onClick={handleEnableNow}
                  className="w-full h-11 px-4 rounded-xl bg-[#3478F6] hover:bg-[#478AFF] disabled:opacity-55 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {enabling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Hemen Etkinleştir</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleOpenSettings}
                    className="flex-1 h-9 rounded-xl bg-[#141922] hover:bg-[#1B2230] border border-[#293140] text-xs font-semibold text-[#F5F7FC] transition-colors cursor-pointer"
                  >
                    Güvenlik Ayarlarını Gör
                  </button>
                  <button
                    type="button"
                    onClick={handleDismiss}
                    className="px-4 h-9 rounded-xl text-xs font-medium text-[#778293] hover:text-[#A5AFBE] transition-colors cursor-pointer"
                  >
                    Şimdilik Geç
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
