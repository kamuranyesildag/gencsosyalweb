import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router";
import {
  BadgeCheck,
  X,
  UserCheck,
  Building2,
  Users,
  Rocket,
  Award,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowUpRight,
  Circle,
  Layers,
  Check,
  FileCheck2,
} from "lucide-react";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { Avatar } from "./ui/Avatar";
import { cn } from "../lib/utils";
import {
  VERIFICATION_CATEGORY_META,
  type VerifiedTargetUser,
} from "./VerifiedBadge";

interface CriterionSummary {
  key: string;
  label: string;
  passed: boolean;
  currentValue: string | number;
  requiredValue: string | number;
  summary: string;
  reasonIfUnmet?: string;
}

interface EligibilitySummary {
  isEligible: boolean;
  canApplyNow: boolean;
  blockingReason: string | null;
  cooldownUntil: string | null;
  criteria: Record<string, CriterionSummary>;
}

interface ActiveRequestInfo {
  id?: number;
  status: string;
  category?: string | null;
  createdAt?: string | null;
  adminNote?: string | null;
  reviewNotes?: string | null;
  rejectionReason?: string | null;
}

type VerificationStatus =
  | "none"
  | "pending"
  | "under_review"
  | "info_required"
  | "approved"
  | "rejected";

function formatTurkishDate(
  iso?: string | null,
  mode: "full" | "monthYear" = "full"
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(
    "tr-TR",
    mode === "monthYear"
      ? { month: "long", year: "numeric" }
      : { day: "numeric", month: "long", year: "numeric" }
  ).format(date);
}

function CategoryGlyph({
  category,
  className = "w-4 h-4",
}: {
  category?: string | null;
  className?: string;
}) {
  switch (category) {
    case "CREATOR":
      return <Award className={className} />;
    case "ORGANIZATION":
      return <Building2 className={className} />;
    case "COMMUNITY":
      return <Users className={className} />;
    case "PROJECT":
      return <Rocket className={className} />;
    case "INDIVIDUAL":
    default:
      return <UserCheck className={className} />;
  }
}

const VERIFICATION_STANDARDS = [
  {
    icon: UserCheck,
    title: "Gerçek Kimlik ve Temsil",
    description:
      "Gerçek kişileri, özgün içerik üreticilerini, kurumları, aktif toplulukları veya TEKNOFEST ve öğrenci projelerini temsil eder.",
  },
  {
    icon: Users,
    title: "Topluluk Ölçeği",
    description:
      "En az 1.000 gerçek takipçi veya platform bünyesinde aktif proje ya da topluluk yöneticiliği aranır.",
  },
  {
    icon: Calendar,
    title: "Hesap Olgunluğu ve Bütünlük",
    description:
      "En az 90 günlük aktif hesap geçmişi ile fotoğraf, görünen ad ve biyografisi eksiksiz profil gereklidir.",
  },
  {
    icon: ShieldCheck,
    title: "Özgün ve Güvenilir Etkinlik",
    description:
      "Son 30 günde düzenli katılım sağlanmalı, spam veya yapay etkileşim sinyali bulunmamalıdır.",
  },
];

export function VerificationBottomSheet({
  isOpen,
  onClose,
  targetUser,
}: {
  isOpen: boolean;
  onClose: () => void;
  targetUser?: VerifiedTargetUser;
}) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"identity" | "guide">("identity");
  const [status, setStatus] = useState<VerificationStatus>("none");
  const [resolvedCategory, setResolvedCategory] = useState<string | null>(
    targetUser?.verificationCategory || null
  );
  const [resolvedVerifiedAt, setResolvedVerifiedAt] = useState<string | null>(
    targetUser?.verifiedAt || null
  );
  const [activeRequest, setActiveRequest] = useState<ActiveRequestInfo | null>(
    null
  );
  const [eligibility, setEligibility] = useState<EligibilitySummary | null>(
    null
  );

  const isOwnAccount = Boolean(
    user && (!targetUser || targetUser.username === user.username)
  );

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab("identity");

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    if (targetUser?.isVerified) {
      setStatus("approved");
      setResolvedCategory(targetUser.verificationCategory || null);
      setResolvedVerifiedAt(targetUser.verifiedAt || null);
      setActiveRequest(null);
      setEligibility(null);
      setLoading(false);
      return;
    }

    if (user?.isVerified && isOwnAccount) {
      setStatus("approved");
      setResolvedCategory(targetUser?.verificationCategory || null);
      setResolvedVerifiedAt(targetUser?.verifiedAt || null);
      setLoading(false);
      return;
    }

    if (!user) {
      setStatus("none");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchApi("/verification/me")
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (json?.success) {
          if (json.eligibility) {
            setEligibility(json.eligibility);
          }
          if (json.currentVerification?.isVerified) {
            setStatus("approved");
            setResolvedCategory(
              json.currentVerification.verificationCategory || null
            );
            setResolvedVerifiedAt(json.currentVerification.verifiedAt || null);
            return;
          }
          const list: ActiveRequestInfo[] = Array.isArray(json.data)
            ? json.data
            : [];
          const active = list.find((r) =>
            ["pending", "under_review", "info_required"].includes(r.status)
          );
          if (active) {
            setStatus(active.status as VerificationStatus);
            setResolvedCategory(active.category || null);
            setActiveRequest(active);
          } else {
            const rejected = list.find((r) => r.status === "rejected");
            if (rejected) {
              setStatus("rejected");
              setResolvedCategory(rejected.category || null);
              setActiveRequest(rejected);
            } else {
              setStatus("none");
              setActiveRequest(null);
            }
          }
        } else {
          setStatus("none");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("none");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    user,
    isOwnAccount,
    targetUser?.isVerified,
    targetUser?.verificationCategory,
    targetUser?.verifiedAt,
  ]);

  const criteriaList = useMemo(() => {
    if (!eligibility?.criteria) return [];
    return Object.values(eligibility.criteria);
  }, [eligibility]);

  const passedCriteriaCount = useMemo(
    () => criteriaList.filter((c) => c.passed).length,
    [criteriaList]
  );

  if (typeof document === "undefined") return null;

  const isVerifiedView = status === "approved" || Boolean(targetUser?.isVerified);
  const catKey =
    targetUser?.verificationCategory || resolvedCategory || "INDIVIDUAL";
  const catMeta =
    VERIFICATION_CATEGORY_META[catKey] || VERIFICATION_CATEGORY_META.INDIVIDUAL;

  const displayName =
    targetUser?.displayName ||
    (isOwnAccount ? user?.displayName : null) ||
    (targetUser?.username ? `@${targetUser.username}` : catMeta.badgeTitle);
  const handleUsername =
    targetUser?.username || (isOwnAccount ? user?.username : undefined);
  const displayAvatar =
    targetUser?.avatarUrl || (isOwnAccount ? user?.avatarUrl : null);

  const formattedVerifiedDate = formatTurkishDate(
    targetUser?.verifiedAt || resolvedVerifiedAt,
    "full"
  );
  const formattedVerifiedMonth = formatTurkishDate(
    targetUser?.verifiedAt || resolvedVerifiedAt,
    "monthYear"
  );
  const formattedJoinedMonth = formatTurkishDate(
    targetUser?.createdAt,
    "monthYear"
  );
  const formattedSubmittedDate = formatTurkishDate(
    activeRequest?.createdAt,
    "full"
  );
  const reviewerFeedback =
    activeRequest?.adminNote ||
    activeRequest?.reviewNotes ||
    activeRequest?.rejectionReason ||
    null;

  const goToVerificationSettings = () => {
    onClose();
    navigate("/settings?tab=verification");
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          {/* Frosted Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-md z-[9999]"
          />

          {/* Liquid Glass Credential Modal / Bottom Sheet */}
          <motion.div
            initial={{ y: 36, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={
              isVerifiedView ? catMeta.badgeTitle : "Doğrulanmış Hesap Bilgisi"
            }
            className="relative z-[10000] w-full sm:max-w-[468px] max-h-[90vh] sm:max-h-[86vh] flex flex-col overflow-hidden rounded-t-[32px] sm:rounded-[28px] bg-[var(--md-sys-color-surface-container-low)]/95 backdrop-blur-2xl text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] shadow-[0_24px_70px_-16px_rgba(0,0,0,0.45)] will-change-transform"
            style={{
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
          >
            {/* Subtle top refractive edge */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/50 to-transparent"
              aria-hidden="true"
            />
            {/* Optical atmospheric crown glow */}
            <div
              className={cn(
                "pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[340px] h-[200px] rounded-full blur-3xl opacity-30 dark:opacity-25",
                status === "info_required"
                  ? "bg-amber-400"
                  : status === "rejected"
                  ? "bg-rose-400"
                  : "bg-sky-400"
              )}
              aria-hidden="true"
            />

            {/* Mobile Grab Handle */}
            <div className="pt-3 pb-1 flex justify-center sm:hidden relative z-10 shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/25" />
            </div>

            {/* Close Trigger (44px ergonomic target) */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="lg-btn-outline absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Scrollable Body */}
            <div className="relative z-10 overflow-y-auto flex-1 px-6 pt-5 pb-6">
              {loading ? (
                /* Smooth Loading Silhouette */
                <div className="py-4 space-y-6 animate-pulse">
                  <div className="flex flex-col items-center text-center space-y-3">
                    <div className="w-20 h-20 rounded-full bg-[var(--md-sys-color-surface-container-high)]" />
                    <div className="h-6 w-48 rounded-lg bg-[var(--md-sys-color-surface-container-high)]" />
                    <div className="h-4 w-60 rounded-lg bg-[var(--md-sys-color-surface-container-high)]/70" />
                  </div>
                  <div className="h-10 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)]/60" />
                  <div className="divide-y divide-[var(--lg-border)]">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="h-3.5 w-28 rounded bg-[var(--md-sys-color-surface-container-high)]" />
                        <div className="h-3.5 w-36 rounded bg-[var(--md-sys-color-surface-container-high)]/70" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : isVerifiedView ? (
                /* =========================================================
                   VERIFIED IDENTITY CREDENTIAL VIEW
                   ========================================================= */
                <div className="space-y-6">
                  {/* Hero Identity Seal */}
                  <div className="flex flex-col items-center text-center pt-1">
                    <div className="relative mb-4">
                      {displayAvatar ? (
                        <div className="relative">
                          <div className="p-1 rounded-full bg-gradient-to-tr from-sky-500/80 via-blue-500/50 to-sky-300/80 shadow-[0_8px_28px_-6px_rgba(14,165,233,0.45)]">
                            <Avatar
                              url={displayAvatar}
                              name={displayName}
                              size="xl"
                              className="w-[78px] h-[78px] ring-2 ring-[var(--md-sys-color-surface-container-low)]"
                            />
                          </div>
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-center shadow-md"
                            aria-hidden="true"
                          >
                            <BadgeCheck className="w-6 h-6 fill-sky-500 text-white" />
                          </span>
                        </div>
                      ) : (
                        <div className="w-[74px] h-[74px] rounded-[24px] bg-sky-500/12 border border-sky-500/25 flex items-center justify-center shadow-[0_10px_30px_-10px_rgba(14,165,233,0.45)]">
                          <BadgeCheck className="w-10 h-10 fill-sky-500 text-white" />
                        </div>
                      )}
                    </div>

                    <h2 className="text-[22px] sm:text-2xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] text-balance leading-tight max-w-sm">
                      {displayName}
                    </h2>

                    {/* Clean Unboxed Metadata Line */}
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
                      {handleUsername && (
                        <span className="font-medium text-[var(--md-sys-color-on-surface)]/80">
                          @{handleUsername}
                        </span>
                      )}
                      {handleUsername && <span aria-hidden="true">·</span>}
                      <span className="font-semibold text-sky-600 dark:text-sky-400">
                        {catMeta.label}
                      </span>
                      {targetUser?.isOfficialAccount && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--md-sys-color-primary)]">
                            Resmî Hesap
                          </span>
                        </>
                      )}
                      {formattedVerifiedMonth && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formattedVerifiedMonth}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Interactive Segmented Tab Switcher */}
                  <div
                    role="tablist"
                    aria-label="Doğrulama detay sekmeleri"
                    className="grid grid-cols-2 p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "identity"}
                      data-plain-btn="true"
                      onClick={() => setActiveTab("identity")}
                      className={cn(
                        "h-10 rounded-full text-xs sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                        activeTab === "identity"
                          ? "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] shadow-sm border border-[var(--lg-border)]"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      Doğrulama Kimliği
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "guide"}
                      data-plain-btn="true"
                      onClick={() => setActiveTab("guide")}
                      className={cn(
                        "h-10 rounded-full text-xs sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                        activeTab === "guide"
                          ? "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] shadow-sm border border-[var(--lg-border)]"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      Nasıl Alınır?
                    </button>
                  </div>

                  {/* Animated Tab Body */}
                  <AnimatePresence mode="wait" initial={false}>
                    {activeTab === "identity" ? (
                      <motion.div
                        key="identity"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: "easeOut" }}
                        className="space-y-5"
                      >
                        {/* Category Statement */}
                        <div className="flex items-start gap-3.5 pt-1">
                          <div className="w-10 h-10 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                            <CategoryGlyph
                              category={catKey}
                              className="w-5 h-5"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              {catMeta.badgeTitle}
                            </h3>
                            <p className="text-[13px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] mt-1">
                              {catMeta.description}
                            </p>
                          </div>
                        </div>

                        {/* Hairline Verification Record List */}
                        <dl className="divide-y divide-[var(--lg-border)] border-t border-b border-[var(--lg-border)]">
                          <div className="py-3 flex items-center justify-between gap-4 text-[13px]">
                            <dt className="text-[var(--md-sys-color-on-surface-variant)]">
                              Doğrulama Kategorisi
                            </dt>
                            <dd className="font-semibold text-[var(--md-sys-color-on-surface)] text-right">
                              {catMeta.label}
                            </dd>
                          </div>

                          <div className="py-3 flex items-center justify-between gap-4 text-[13px]">
                            <dt className="text-[var(--md-sys-color-on-surface-variant)]">
                              Doğrulama Durumu
                            </dt>
                            <dd className="inline-flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400 text-right">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Aktif ve Onaylı</span>
                            </dd>
                          </div>

                          {formattedVerifiedDate && (
                            <div className="py-3 flex items-center justify-between gap-4 text-[13px]">
                              <dt className="text-[var(--md-sys-color-on-surface-variant)]">
                                Onay Tarihi
                              </dt>
                              <dd className="font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums text-right">
                                {formattedVerifiedDate}
                              </dd>
                            </div>
                          )}

                          {formattedJoinedMonth && (
                            <div className="py-3 flex items-center justify-between gap-4 text-[13px]">
                              <dt className="text-[var(--md-sys-color-on-surface-variant)]">
                                Katılım Tarihi
                              </dt>
                              <dd className="font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums text-right">
                                {formattedJoinedMonth}
                              </dd>
                            </div>
                          )}

                          <div className="py-3 flex items-center justify-between gap-4 text-[13px]">
                            <dt className="text-[var(--md-sys-color-on-surface-variant)]">
                              Güven Standardı
                            </dt>
                            <dd className="font-semibold text-[var(--md-sys-color-on-surface)] text-right">
                              {targetUser?.isOfficialAccount
                                ? "Resmî Platform Hesabı"
                                : "Özgünlük & Aktiflik Onaylı"}
                            </dd>
                          </div>
                        </dl>

                        <p className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)] text-center">
                          Genç Sosyal mavi tik rozeti; gerçek kimlik, hesap
                          olgunluğu ve topluluk güvenilirliği kriterleri
                          doğrultusunda verilir.
                        </p>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="guide"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: "easeOut" }}
                        className="divide-y divide-[var(--lg-border)] border-t border-b border-[var(--lg-border)]"
                      >
                        {VERIFICATION_STANDARDS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <div
                              key={item.title}
                              className="py-3.5 flex items-start gap-3.5"
                            >
                              <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)]">
                                  {item.title}
                                </h4>
                                <p className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : status === "pending" ||
                status === "under_review" ||
                status === "info_required" ? (
                /* =========================================================
                   IN-PROGRESS APPLICATION TRACKER VIEW
                   ========================================================= */
                <div className="space-y-6">
                  <div className="flex flex-col items-center text-center pt-1">
                    <div
                      className={cn(
                        "w-16 h-16 rounded-[22px] flex items-center justify-center mb-4 border",
                        status === "info_required"
                          ? "bg-amber-500/12 border-amber-500/25 text-amber-600 dark:text-amber-400"
                          : "bg-sky-500/12 border-sky-500/25 text-sky-600 dark:text-sky-400"
                      )}
                    >
                      {status === "info_required" ? (
                        <AlertCircle className="w-8 h-8" />
                      ) : (
                        <Clock className="w-8 h-8" />
                      )}
                    </div>

                    <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {status === "info_required"
                        ? "Ek Bilgi Bekleniyor"
                        : status === "under_review"
                        ? "İnceleme Aşamasında"
                        : "Başvuru Alındı"}
                      {activeRequest?.category &&
                        VERIFICATION_CATEGORY_META[activeRequest.category] && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[var(--md-sys-color-primary)]">
                              {
                                VERIFICATION_CATEGORY_META[
                                  activeRequest.category
                                ].label
                              }
                            </span>
                          </>
                        )}
                    </div>

                    <h2 className="text-xl sm:text-[22px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] mt-1 text-balance">
                      {status === "info_required"
                        ? "Başvurunuz İçin Ek Detay Gerekli"
                        : "Doğrulama Başvurunuz İnceleniyor"}
                    </h2>

                    <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mt-1.5 max-w-sm">
                      {status === "info_required"
                        ? "İnceleme ekibi başvurunuzu sonuçlandırmak için ek açıklama veya doğrulayıcı bağlantı talep etti."
                        : "Hesap metrikleriniz, özgünlük kriterleriniz ve destekleyici bağlantılarınız inceleme ekibi tarafından değerlendiriliyor."}
                    </p>
                  </div>

                  {/* Clean 3-Stage Stepper */}
                  <div className="grid grid-cols-3 gap-2 py-3 border-t border-b border-[var(--lg-border)]">
                    {[
                      {
                        label: "Başvuru",
                        done: true,
                        current: false,
                      },
                      {
                        label:
                          status === "info_required" ? "Ek Bilgi" : "İnceleme",
                        done: false,
                        current: true,
                      },
                      {
                        label: "Onay",
                        done: false,
                        current: false,
                      },
                    ].map((step, i) => (
                      <div
                        key={step.label}
                        className="flex flex-col items-center text-center gap-1.5"
                      >
                        <div
                          className={cn(
                            "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums",
                            step.done
                              ? "bg-sky-500 text-white"
                              : step.current
                              ? status === "info_required"
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/40"
                                : "bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/40"
                              : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)]"
                          )}
                        >
                          {step.done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                        </div>
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            step.done || step.current
                              ? "text-[var(--md-sys-color-on-surface)]"
                              : "text-[var(--md-sys-color-on-surface-variant)]"
                          )}
                        >
                          {step.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Reviewer Note or Submission Metadata */}
                  {reviewerFeedback && (
                    <div className="rounded-2xl p-4 bg-amber-500/8 border border-amber-500/20 space-y-1">
                      <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                        İnceleme Ekibi Notu
                      </div>
                      <p className="text-[13px] leading-relaxed text-[var(--md-sys-color-on-surface)]">
                        {reviewerFeedback}
                      </p>
                    </div>
                  )}

                  {formattedSubmittedDate && (
                    <div className="flex items-center justify-between text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
                      <span>Başvuru Tarihi</span>
                      <span className="font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                        {formattedSubmittedDate}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                /* =========================================================
                   ELIGIBILITY & VERIFICATION APPLICATION INTRO VIEW
                   ========================================================= */
                <div className="space-y-5">
                  <div className="flex flex-col items-center text-center pt-1">
                    <div className="w-16 h-16 rounded-[22px] bg-sky-500/12 border border-sky-500/25 flex items-center justify-center mb-4">
                      <BadgeCheck className="w-9 h-9 fill-sky-500 text-white" />
                    </div>

                    <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                      {status === "rejected"
                        ? "Önceki Başvuru Sonuçlandı"
                        : "Mavi Tik Doğrulama Sistemi"}
                    </div>

                    <h2 className="text-xl sm:text-[22px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] mt-1 text-balance">
                      Doğrulanmış Hesap Başvurusu
                    </h2>

                    <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mt-1.5 max-w-sm">
                      Gerçek kişileri, içerik üreticilerini, kurumları, aktif
                      toplulukları ve öğrenci projelerini temsil eden hesaplar
                      mavi tik rozeti alabilir.
                    </p>
                  </div>

                  {/* Live Eligibility Summary if authenticated */}
                  {criteriaList.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-sky-500" />
                          <span>Hesap Uygunluk Durumu</span>
                        </span>
                        <span className="font-bold tabular-nums text-sky-600 dark:text-sky-400">
                          {passedCriteriaCount} / {criteriaList.length} Kriter
                        </span>
                      </div>

                      {/* Slim Progress Track */}
                      <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-500 transition-all duration-300"
                          style={{
                            width: `${Math.round(
                              (passedCriteriaCount / criteriaList.length) * 100
                            )}%`,
                          }}
                        />
                      </div>

                      <div className="divide-y divide-[var(--lg-border)] border-t border-b border-[var(--lg-border)]">
                        {criteriaList.slice(0, 5).map((criterion) => (
                          <div
                            key={criterion.key}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {criterion.passed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]/45 shrink-0" />
                              )}
                              <span
                                className={cn(
                                  "truncate font-medium",
                                  criterion.passed
                                    ? "text-[var(--md-sys-color-on-surface)]"
                                    : "text-[var(--md-sys-color-on-surface-variant)]"
                                )}
                              >
                                {criterion.label}
                              </span>
                            </div>
                            <span className="font-semibold tabular-nums text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                              {criterion.currentValue}
                            </span>
                          </div>
                        ))}
                      </div>

                      {eligibility?.blockingReason && (
                        <p className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                          {eligibility.blockingReason}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--lg-border)] border-t border-b border-[var(--lg-border)]">
                      {VERIFICATION_STANDARDS.slice(0, 3).map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.title}
                            className="py-3 flex items-start gap-3"
                          >
                            <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container)] text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-[13px] font-bold text-[var(--md-sys-color-on-surface)]">
                                {item.title}
                              </h4>
                              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mt-0.5">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Ergonomic Footer Action Bar */}
            {!loading && (
              <div className="relative z-10 px-6 py-4 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]/50 backdrop-blur-xl flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 shrink-0">
                {isVerifiedView ? (
                  <>
                    {isOwnAccount ? (
                      <>
                        <button
                          type="button"
                          onClick={goToVerificationSettings}
                          className="lg-btn-outline w-full sm:w-auto h-11 px-5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <FileCheck2 className="w-4 h-4" />
                          <span>Doğrulama Ayarları</span>
                        </button>
                        <button
                          type="button"
                          onClick={onClose}
                          className="lg-btn-primary w-full sm:w-auto h-11 px-6 rounded-full text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                        >
                          Tamam
                        </button>
                      </>
                    ) : user && !user.isVerified ? (
                      <>
                        <button
                          type="button"
                          onClick={onClose}
                          className="lg-btn-outline w-full sm:w-auto h-11 px-5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                        >
                          Kapat
                        </button>
                        <button
                          type="button"
                          onClick={goToVerificationSettings}
                          className="lg-btn-primary w-full sm:w-auto h-11 px-5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>Doğrulama Başvurusu</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={onClose}
                        className="lg-btn-primary w-full sm:w-auto h-11 px-7 rounded-full text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                      >
                        Anlaşıldı
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onClose}
                      className="lg-btn-outline w-full sm:w-auto h-11 px-5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                    >
                      {status === "none" ? "Şimdi Değil" : "Kapat"}
                    </button>
                    <button
                      type="button"
                      onClick={goToVerificationSettings}
                      className="lg-btn-primary w-full sm:w-auto h-11 px-5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {status === "info_required"
                          ? "Ek Bilgi Gönder"
                          : status === "pending" || status === "under_review"
                          ? "Başvuru Detaylarını Gör"
                          : "Uygunluk ve Başvuru"}
                      </span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
