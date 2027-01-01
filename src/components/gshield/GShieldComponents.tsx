import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  useGShieldStore,
  type GShieldPayload,
} from "../../context/useGShieldStore";
import { fetchApi } from "../../lib/api";
import { toast } from "../ui/Toast";
import { cn } from "../../lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  SAFE: "Güvenli",
  PROFANITY: "Küfür / Uygunsuz Dil",
  HATE_SPEECH: "Nefret Söylemi",
  HARASSMENT: "Hakaret / Zorbalık",
  SPAM: "Spam / Tekrar",
  SCAM_PHISHING: "Şüpheli Bağlantı / Dolandırıcılık",
  NSFW_SEXUAL: "+18 / Müstehcen İçerik",
  CHILD_SAFETY: "Çocuk Güvenliği",
  SELF_HARM: "Destek & Kriz Koruması",
  VIOLENCE: "Şiddet / Tehdit",
  DOXXING_PII: "Kişisel Veri İfşası",
  RATE_LIMIT: "Hız Koruması",
};

function formatCountdown(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

// ============================================================================
// 1. GShieldBadge — Minimal Trust Badge with Popover (CreatePost & Chat Header)
// ============================================================================

export function GShieldBadge({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  return (
    <div ref={wrapRef} className={cn("relative inline-flex", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label="G-Shield güvenlik bilgisi"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#18181B]/90 dark:bg-[#18181B] text-emerald-400 border border-emerald-500/25 hover:border-emerald-400/50 transition-colors cursor-pointer select-none"
      >
        <ShieldCheck className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
        <span>{compact ? "G-Shield" : "G-Shield ile korunuyor"}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full mt-2 z-50 w-72 p-3.5 rounded-2xl bg-[#09090B] text-zinc-100 border border-zinc-800 shadow-2xl text-left"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4ADE80]" />
              </div>
              <span className="text-xs font-bold tracking-tight text-white">
                G-Shield Aktif Koruma
              </span>
            </div>
            <p className="text-[11.5px] text-zinc-400 leading-relaxed">
              Genç AI destekli G-Shield; hakaret, spam, dolandırıcılık ve çocuk
              güvenliği risklerine karşı topluluğu gerçek zamanlı korur.
            </p>
            <div className="mt-2.5 pt-2 border-t border-zinc-800 flex items-center justify-between text-[11px]">
              <span className="text-emerald-400 font-medium">
                Şeffaf & İtiraz Edilebilir
              </span>
              <Link
                to="/terms"
                onClick={() => setOpen(false)}
                className="text-zinc-300 hover:text-white underline underline-offset-2"
              >
                Topluluk Kuralları
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// 2. GShieldBanner — WARN (Amber) & REVIEW (Indigo) Floating Banner
// ============================================================================

export function GShieldBanner({
  payload: propPayload,
  onDismiss,
}: {
  payload?: GShieldPayload | null;
  onDismiss?: () => void;
}) {
  const storeBanner = useGShieldStore((s) => s.bannerPayload);
  const storeDismiss = useGShieldStore((s) => s.dismissBanner);
  const payload = propPayload !== undefined ? propPayload : storeBanner;
  const handleDismiss = onDismiss || storeDismiss;

  useEffect(() => {
    if (!payload || payload.action !== "WARN") return;
    const t = window.setTimeout(() => handleDismiss(), 9500);
    return () => window.clearTimeout(t);
  }, [payload, handleDismiss]);

  return (
    <AnimatePresence>
      {payload && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          role="status"
          className="fixed bottom-[calc(88px+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 left-4 md:left-auto md:w-[420px] z-[95]"
        >
          {payload.action === "REVIEW" ? (
            <div className="rounded-2xl bg-[#09090B] border border-indigo-500/35 p-4 shadow-2xl text-zinc-100">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Info className="w-4.5 h-4.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-white tracking-tight">
                      İçeriğin G-Shield İncelemesinde
                    </h4>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      aria-label="Kapat"
                      className="text-zinc-500 hover:text-zinc-200 p-0.5 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed mt-1">
                    Paylaşımın güvenliğimiz için otomatik ön kontrole takıldı.
                    Moderatörlerimiz onayladığında akışta yerini alacak.
                  </p>
                  <div className="mt-3 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Anladım
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#09090B] border border-amber-500/35 p-4 shadow-2xl text-zinc-100">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-4.5 h-4.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h4 className="text-sm font-bold text-amber-300 tracking-tight truncate">
                        G-Shield Hatırlatması
                      </h4>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/25 text-[10px] font-bold text-amber-300 shrink-0">
                        Uyarı
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      aria-label="Kapat"
                      className="text-zinc-500 hover:text-zinc-200 p-0.5 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-zinc-200 leading-relaxed mt-1">
                    Paylaşımın yayına alındı ancak kullandığın dil topluluk
                    sınırlarına biraz yaklaşmış görünüyor. Genç Sosyal&apos;i
                    herkes için keyifli tutalım. 💚
                  </p>
                  <div className="mt-2 pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-400 truncate">
                      {payload.reasonTr}
                    </span>
                    <Link
                      to="/terms"
                      onClick={handleDismiss}
                      className="text-emerald-400 hover:text-emerald-300 font-semibold shrink-0 underline underline-offset-2"
                    >
                      Topluluk Kuralları
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ============================================================================
// 3. GShieldAlertModal — BLOCK, Level-2 Ack, Live Mute Countdown & Rate Limit
// ============================================================================

export function GShieldAlertModal() {
  const payload = useGShieldStore((s) => s.modalPayload);
  const closeModal = useGShieldStore((s) => s.closeModal);
  const openAppeal = useGShieldStore((s) => s.openAppeal);

  const [acking, setAcking] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  useEffect(() => {
    if (!payload) return;
    const computeInitial = () => {
      if (payload.restrictionEndsAt) {
        return Math.max(
          0,
          Math.ceil(
            (new Date(payload.restrictionEndsAt).getTime() - Date.now()) / 1000
          )
        );
      }
      return payload.retryAfterSec ?? 0;
    };

    setRemainingSec(computeInitial());
    if (!payload.restrictionEndsAt && !payload.retryAfterSec) return;

    const timer = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [payload]);

  const handleAcknowledge = async () => {
    if (!payload || acking) return;
    setAcking(true);
    try {
      const res = await fetchApi("/g-shield/acknowledge", {
        method: "POST",
        data: payload.unacknowledgedStrikeId
          ? { strikeId: payload.unacknowledgedStrikeId }
          : {},
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success("Onayınız kaydedildi. Paylaşıma devam edebilirsiniz.");
        closeModal();
      } else {
        toast.error(json?.error?.message || "Onay kaydedilemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setAcking(false);
    }
  };

  const isAck = Boolean(payload?.requiresAcknowledge);
  const isMute = payload?.action === "AUTO_MUTE";
  const isRateLimit = payload?.action === "RATE_LIMIT";
  const isCrisis = payload?.category === "SELF_HARM";

  const strikePoints = payload?.strikePoints ?? 0;
  const maxPoints = payload?.maxStrikePoints || 10;
  const progressPct = Math.min(100, Math.round((strikePoints / maxPoints) * 100));
  const categoryLabel =
    payload?.categoryLabelTr ||
    (payload?.category ? CATEGORY_LABELS[payload.category] || payload.category : "");

  return (
    <AnimatePresence>
      {payload && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gshield-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-md rounded-2xl bg-[#09090B] border border-zinc-800 shadow-2xl overflow-hidden text-zinc-100"
          >
            {/* Top Header */}
            <div className="p-5 pb-4 border-b border-zinc-800/90 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "w-11 h-11 rounded-xl border flex items-center justify-center shrink-0",
                    isRateLimit || isAck
                      ? "bg-amber-500/15 border-amber-500/30 text-amber-400"
                      : isCrisis
                      ? "bg-emerald-500/15 border-emerald-500/30 text-[#4ADE80]"
                      : "bg-rose-500/15 border-rose-500/30 text-rose-400"
                  )}
                >
                  {isRateLimit || isMute ? (
                    <Clock className="w-5 h-5" />
                  ) : isAck ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : isCrisis ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <ShieldAlert className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#4ADE80]">
                      G-Shield Güvenlik
                    </span>
                    {categoryLabel && (
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10.5px] font-semibold border",
                          isRateLimit || isAck
                            ? "bg-amber-500/10 border-amber-500/25 text-amber-300"
                            : isCrisis
                            ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                            : "bg-rose-500/10 border-rose-500/25 text-rose-300"
                        )}
                      >
                        {categoryLabel}
                      </span>
                    )}
                  </div>
                  <h3
                    id="gshield-modal-title"
                    className="text-base font-bold text-white tracking-tight mt-1"
                  >
                    {isRateLimit
                      ? "G-Shield Hız Koruması Devrede"
                      : isAck
                      ? "G-Shield Resmi Topluluk Uyarısı"
                      : isMute
                      ? "Paylaşım Özelliğin Geçici Olarak Duraklatıldı"
                      : payload.title || "G-Shield Bu İçeriği Durdurdu"}
                  </h3>
                </div>
              </div>

              {!isAck && (
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Kapat"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              {isRateLimit ? (
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Çok hızlı işlem yaptığın için G-Shield kısa bir mola verdi.
                  Lütfen{" "}
                  <strong className="text-white tabular-nums">
                    {remainingSec}
                  </strong>{" "}
                  saniye sonra tekrar dene.
                </p>
              ) : isMute ? (
                <>
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-4 text-center">
                    <span className="block text-[11px] font-medium text-zinc-400">
                      Tekrar paylaşım yapabilmene kalan süre
                    </span>
                    <span className="block text-2xl font-mono font-extrabold text-[#4ADE80] tracking-wider mt-1 tabular-nums">
                      {formatCountdown(remainingSec)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                    Akışı gezmeye ve içerikleri okumaya devam edebilirsin.{" "}
                    {payload.reasonTr}
                  </p>
                </>
              ) : isAck ? (
                <>
                  <p className="text-sm text-zinc-200 leading-relaxed">
                    Son paylaşımlarından bazıları Genç Sosyal topluluk kurallarına
                    aykırı bulundu. Tekrarı hâlinde geçici paylaşım kısıtlaması
                    uygulanacaktır.
                  </p>
                  <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3.5 text-xs text-zinc-300 leading-relaxed">
                    {payload.reasonTr}
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-zinc-200 leading-relaxed">
                    {payload.reasonTr || payload.message}
                  </p>

                  {isCrisis && (
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-200 leading-relaxed">
                      <strong>Ücretsiz Destek Hatları:</strong> 112 Acil Çağrı
                      Merkezi · ALO 183 Sosyal Destek Hattı (7/24)
                    </div>
                  )}
                </>
              )}

              {/* Graduated Strike Meter */}
              {!isRateLimit && !isCrisis && (
                <div className="rounded-xl bg-[#18181B] border border-zinc-800/90 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400 font-medium">
                      Güncel Güvenlik Durumun
                    </span>
                    <span className="font-bold text-white tabular-nums">
                      {strikePoints} / {maxPoints} Puan
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        strikePoints >= 7
                          ? "bg-rose-500"
                          : strikePoints >= 3
                          ? "bg-amber-400"
                          : "bg-[#4ADE80]"
                      )}
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    İyi hal indirimiyle aktif puanlar 30 gün sonunda otomatik
                    sıfırlanır.
                  </p>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 pt-3 border-t border-zinc-800/90 bg-[#0D0D10] flex flex-col sm:flex-row gap-2.5">
              {isAck ? (
                <button
                  type="button"
                  disabled={acking}
                  onClick={handleAcknowledge}
                  className="w-full h-10 px-4 rounded-xl bg-[#4ADE80] hover:bg-emerald-400 text-[#09090B] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {acking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Kuralları Okudum, Anladım</span>
                </button>
              ) : isRateLimit ? (
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full h-10 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                >
                  Anladım
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 h-10 px-4 rounded-xl bg-[#4ADE80] hover:bg-emerald-400 text-[#09090B] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                  >
                    {isMute ? "Akışa Dön" : "Metni Düzenle ve Tekrar Dene"}
                  </button>

                  {payload.canAppeal && payload.logId && (
                    <button
                      type="button"
                      onClick={() =>
                        openAppeal(payload.logId, payload.reasonTr || payload.message)
                      }
                      className="flex-1 h-10 px-4 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>
                        {isMute
                          ? "Karara İtiraz Et"
                          : "Hata Olduğunu Düşünüyorum (İtiraz Et)"}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ============================================================================
// 4. GShieldAppealDialog — One-Click User Appeal Submission (max 500 chars)
// ============================================================================

export function GShieldAppealDialog() {
  const appealOpen = useGShieldStore((s) => s.appealOpen);
  const appealLogId = useGShieldStore((s) => s.appealLogId);
  const appealReasonPreview = useGShieldStore((s) => s.appealReasonPreview);
  const closeAppeal = useGShieldStore((s) => s.closeAppeal);

  const [explanation, setExplanation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealLogId || explanation.trim().length < 10) {
      toast.error("Lütfen en az 10 karakterlik bir itiraz açıklaması yazın.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetchApi("/g-shield/appeals", {
        method: "POST",
        data: {
          logId: Number(appealLogId),
          userExplanation: explanation.trim(),
        },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(
          "İtirazınız G-Shield inceleme ekibine iletildi. Sonuç bildirimle paylaşılacaktır."
        );
        setExplanation("");
        closeAppeal();
      } else {
        toast.error(json?.error?.message || "İtiraz gönderilemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {appealOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[115] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gshield-appeal-title"
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-md rounded-2xl bg-[#09090B] border border-zinc-800 shadow-2xl overflow-hidden text-zinc-100"
          >
            <div className="p-5 pb-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[#4ADE80] flex items-center justify-center">
                  <Shield className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3
                    id="gshield-appeal-title"
                    className="text-sm font-bold text-white"
                  >
                    G-Shield Kararına İtiraz Et
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Kayıt #{appealLogId} · İnsan moderatör incelemesi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAppeal}
                aria-label="Kapat"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {appealReasonPreview && (
                <div className="rounded-xl bg-[#18181B] border border-zinc-800 p-3 text-xs text-zinc-400">
                  <span className="font-semibold text-zinc-300">
                    Karar Gerekçesi:{" "}
                  </span>
                  {appealReasonPreview}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="gshield-appeal-text"
                  className="block text-xs font-semibold text-zinc-200"
                >
                  Neden hata olduğunu düşünüyorsun?
                </label>
                <textarea
                  id="gshield-appeal-text"
                  rows={4}
                  maxLength={500}
                  required
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Örn: Bir oyun maçı hakkında şakalaşıyorduk, kimseye hakaret etmedim..."
                  className="w-full rounded-xl bg-[#18181B] border border-zinc-700 focus:border-[#4ADE80] focus:outline-none p-3 text-sm text-white placeholder:text-zinc-500 resize-none"
                />
                <div className="flex justify-between text-[11px] text-zinc-500">
                  <span>En az 10 karakter</span>
                  <span className="tabular-nums">{explanation.length}/500</span>
                </div>
              </div>
            </div>

            <div className="p-4 pt-3 border-t border-zinc-800 bg-[#0D0D10] flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAppeal}
                className="h-9 px-4 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={submitting || explanation.trim().length < 10}
                className="h-9 px-4 rounded-xl bg-[#4ADE80] hover:bg-emerald-400 text-[#09090B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>İtirazı Gönder</span>
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Global host mounted once in App.tsx so every route gets unified G-Shield UI automatically.
 */
export function GShieldGlobalHost() {
  return (
    <>
      <GShieldBanner />
      <GShieldAlertModal />
      <GShieldAppealDialog />
    </>
  );
}
