import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  Smartphone,
  Download,
  X,
  Bell,
  Zap,
  Compass,
  Terminal,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from "lucide-react";
import {
  GOOGLE_PLAY_URL,
  LINUX_PACKAGES,
  detectClientPlatform,
  isRunningInWebBrowser,
  type LinuxPackageOption,
} from "../../constants/appDownloads";
import { cn } from "../../lib/utils";
import { toast } from "./Toast";

const DISMISS_STORAGE_KEY = "gencsosyal_web_app_prompt_v1";
const WELCOME_STORAGE_KEY = "gencsosyal_welcome_intro_v2";
const COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days cooldown on soft dismiss

export function MobileAppPromptModal() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [downloadStarted, setDownloadStarted] = useState<string | null>(null);
  const [showLinuxOptions, setShowLinuxOptions] = useState(
    () => detectClientPlatform() === "linux"
  );
  const [selectedLinuxPkg, setSelectedLinuxPkg] =
    useState<LinuxPackageOption["id"]>("deb");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const clientPlatform = detectClientPlatform();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isRunningInWebBrowser()) return;

    const path = location.pathname;
    if (
      path === "/" ||
      path.startsWith("/admin") ||
      path.startsWith("/settings") ||
      path.startsWith("/messages/") ||
      path.startsWith("/create") ||
      path.startsWith("/login") ||
      path.startsWith("/register") ||
      path.startsWith("/forgot-password")
    ) {
      return;
    }

    try {
      // Do not stack on top of first-visit WelcomeIntroSheet
      if (window.localStorage.getItem(WELCOME_STORAGE_KEY) !== "dismissed") {
        return;
      }
      const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
      if (raw === "never") return;
      if (raw) {
        const ts = Number(raw);
        if (Number.isFinite(ts) && Date.now() - ts < COOLDOWN_MS) {
          return;
        }
      }
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      setIsOpen(true);
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismissForLater();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const dismissForLater = () => {
    setIsOpen(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {}
  };

  const dismissForever = () => {
    setIsOpen(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "never");
    } catch {}
  };

  const handleCopyCommand = async (pkg: LinuxPackageOption) => {
    try {
      await navigator.clipboard.writeText(pkg.installCommand);
      setCopiedId(pkg.id);
      toast.success("Kurulum komutu panoya kopyalandı.");
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === pkg.id ? null : prev));
      }, 2200);
    } catch {
      toast.error("Komut kopyalanamadı.");
    }
  };

  if (typeof document === "undefined") return null;

  const activeLinuxPkg =
    LINUX_PACKAGES.find((p) => p.id === selectedLinuxPkg) || LINUX_PACKAGES[0];

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={dismissForLater}
            className="fixed inset-0 bg-black/55 backdrop-blur-md z-[9990]"
          />

          {/* Liquid Glass Modal / Bottom Sheet */}
          <motion.div
            initial={{ y: 36, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-app-prompt-title"
            className="relative z-[9991] w-full sm:max-w-[468px] max-h-[90vh] sm:max-h-[86vh] flex flex-col overflow-hidden rounded-t-[32px] sm:rounded-[28px] bg-[var(--md-sys-color-surface-container-low)]/95 backdrop-blur-2xl text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] shadow-[0_24px_70px_-16px_rgba(0,0,0,0.45)] will-change-transform"
            style={{
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
          >
            {/* Subtle top specular highlight */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--md-sys-color-primary)]/50 to-transparent"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[320px] h-[180px] rounded-full blur-3xl opacity-25 bg-[var(--md-sys-color-primary)]"
              aria-hidden="true"
            />

            {/* Mobile Grab Handle */}
            <div className="pt-3 pb-1 flex justify-center sm:hidden relative z-10 shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/25" />
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={dismissForLater}
              aria-label="Kapat"
              className="lg-btn-outline absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Scrollable Body */}
            <div className="relative z-10 overflow-y-auto flex-1 px-6 pt-5 pb-5 space-y-5">
              {/* Hero Header */}
              <div className="flex flex-col items-center text-center pt-1">
                <div className="w-16 h-16 rounded-[22px] bg-[var(--md-sys-color-primary)]/12 border border-[var(--md-sys-color-primary)]/25 text-[var(--md-sys-color-primary)] flex items-center justify-center mb-4 shadow-[0_10px_28px_-10px_rgba(37,99,235,0.4)]">
                  <Smartphone className="w-8 h-8" />
                </div>

                <p className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
                  Web Sürümündesin
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  Resmî Genç Sosyal Uygulaması
                </p>

                <h2
                  id="mobile-app-prompt-title"
                  className="text-[21px] sm:text-2xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] text-balance leading-tight mt-1.5 max-w-sm"
                >
                  Mobil deneyim için mobil uygulamayı indir
                </h2>

                <p className="text-[13.5px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] mt-2 max-w-sm">
                  {clientPlatform === "ios"
                    ? "App Store sürümü çok yakında yayında. Şimdilik Safari'den Ana Ekrana Ekle diyerek veya Android ve Linux paketleriyle devam edebilirsin."
                    : "Tam ekran akıcı hikâyeler, anlık bildirimler ve daha hızlı medya yükleme için Genç Sosyal uygulamasını cihazına kur."}
                </p>
              </div>

              {/* Clean Hairline Feature Highlights */}
              <div className="divide-y divide-[var(--lg-border)] border-t border-b border-[var(--lg-border)]">
                {[
                  {
                    icon: Zap,
                    title: "Daha Hızlı Akış ve Hikâyeler",
                    desc: "Tarayıcı çubuğu olmadan tam ekran, akıcı gezinme deneyimi.",
                  },
                  {
                    icon: Bell,
                    title: "Anlık Bildirimler",
                    desc: "Mesajlar, yanıtlar ve topluluk duyuruları anında ekranında.",
                  },
                  {
                    icon: Compass,
                    title: "Tek Dokunuşla Erişim",
                    desc: "Sekme aramadan doğrudan ana ekrandan Genç Sosyal'i aç.",
                  },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.title}
                      className="py-3 flex items-start gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)]">
                          {feat.title}
                        </div>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mt-0.5">
                          {feat.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Primary Android APK Download Status */}
              {downloadStarted && (
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{downloadStarted}</span>
                </div>
              )}

              {/* Expandable Linux Desktop Section (auto-open on Linux devices) */}
              <div className="pt-0.5">
                <button
                  type="button"
                  data-plain-btn="true"
                  onClick={() => setShowLinuxOptions((prev) => !prev)}
                  className="w-full py-2 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span>Linux masaüstü uygulaması (.deb &amp; .tar.gz)</span>
                  </span>
                  {showLinuxOptions ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>

                {showLinuxOptions && (
                  <div className="mt-2.5 space-y-3 pt-3 border-t border-[var(--lg-border)]">
                    <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                      {LINUX_PACKAGES.map((pkg) => (
                        <button
                          key={pkg.id}
                          type="button"
                          data-plain-btn="true"
                          onClick={() => setSelectedLinuxPkg(pkg.id)}
                          className={cn(
                            "h-9 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                            selectedLinuxPkg === pkg.id
                              ? "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] shadow-sm border border-[var(--lg-border)]"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          )}
                        >
                          {pkg.shortLabel} · {pkg.sizeLabel}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--md-sys-color-on-surface-variant)] truncate">
                          {activeLinuxPkg.distros}
                        </span>
                        <a
                          href={activeLinuxPkg.url}
                          download={activeLinuxPkg.filename}
                          onClick={() =>
                            setDownloadStarted(
                              `${activeLinuxPkg.filename} indiriliyor...`
                            )
                          }
                          className="font-semibold text-[var(--md-sys-color-primary)] hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>İndir</span>
                        </a>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] px-3 py-2">
                        <code className="flex-1 min-w-0 font-mono text-[11px] text-[var(--md-sys-color-on-surface)] overflow-x-auto whitespace-nowrap no-scrollbar">
                          {activeLinuxPkg.installCommand}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyCommand(activeLinuxPkg)}
                          aria-label="Kurulum komutunu kopyala"
                          className="lg-btn-outline h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          {copiedId === activeLinuxPkg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Kopyala</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Action Bar */}
            <div className="relative z-10 px-6 py-4 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]/50 backdrop-blur-xl space-y-2.5 shrink-0">
              <div className="flex flex-col sm:flex-row items-center gap-2.5">
                <a
                  href={GOOGLE_PLAY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setDownloadStarted(
                      "Google Play Store açılıyor. Genç Sosyal'i güvenle indirebilirsin."
                    );
                    try {
                      window.localStorage.setItem(
                        DISMISS_STORAGE_KEY,
                        String(Date.now())
                      );
                    } catch {}
                  }}
                  className="lg-btn-primary w-full sm:flex-1 h-11 px-5 rounded-full text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Google Play&apos;den İndir</span>
                </a>

                <button
                  type="button"
                  onClick={dismissForLater}
                  className="lg-btn-outline w-full sm:w-auto h-11 px-5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                >
                  Web&apos;de Devam Et
                </button>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  data-plain-btn="true"
                  onClick={dismissForever}
                  className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors py-1 px-2 cursor-pointer"
                >
                  Bir daha gösterme
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
