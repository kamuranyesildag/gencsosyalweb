import React, { useEffect, useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { fetchApi } from "../lib/api";
import { toast } from "./ui/Toast";
import {
  BadgeCheck,
  Clock,
  XCircle,
  Send,
  AlertCircle,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  Link as LinkIcon,
  FileText,
  Plus,
  Trash2,
  Users,
  Calendar,
  UserCheck,
  Activity,
  Sparkles,
  Building2,
  Rocket,
  Lock,
  Info,
  Check,
  ExternalLink,
  History,
  Shield,
  ChevronRight,
} from "lucide-react";
import { VERIFICATION_CATEGORY_META } from "./VerifiedBadge";

interface CriterionResult {
  key: string;
  label: string;
  passed: boolean;
  currentValue: string | number;
  requiredValue: string | number;
  summary: string;
  reasonIfUnmet?: string;
}

interface EligibilityReport {
  userId: number;
  category: string;
  isEligible: boolean;
  canApplyNow: boolean;
  blockingReason: string | null;
  cooldownUntil: string | null;
  metrics: {
    followerCount: number;
    requiredFollowers: number;
    accountAgeDays: number;
    requiredAccountAgeDays: number;
    profileCompletionScore: number;
    missingProfileFields: string[];
    postsLast30Days: number;
    commentsLast30Days: number;
    projectsCount: number;
    communitiesOwnedCount: number;
    riskScore: number;
    riskFlags: string[];
    highRiskViolationsCount: number;
    recentApplicationsCount30d: number;
  };
  criteria: {
    followers: CriterionResult;
    accountAge: CriterionResult;
    profileCompleteness: CriterionResult;
    activity: CriterionResult;
    originality: CriterionResult;
    reliability: CriterionResult;
    communityGuidelines: CriterionResult;
  };
}

interface SupportingDocInput {
  name: string;
  type: string;
  summary: string;
}

interface VerificationRequestItem {
  id: number;
  category: string;
  status:
    | "pending"
    | "under_review"
    | "info_required"
    | "approved"
    | "rejected"
    | "revoked";
  reason: string;
  supportingLinks: string[];
  supportingDocuments: {
    name: string;
    type: string;
    summary: string;
    uploadedAt: string;
  }[];
  infoRequestMessage?: string | null;
  applicantResponse?: string | null;
  adminNote?: string | null;
  rejectionReason?: string | null;
  cooldownUntil?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

const CATEGORY_OPTIONS = [
  {
    id: "INDIVIDUAL",
    label: "Bireysel",
    subtitle: "Topluluk içinde tanınan veya bilinirliği bulunan gerçek kişiler",
    icon: UserCheck,
  },
  {
    id: "CREATOR",
    label: "İçerik Üreticisi",
    subtitle: "Düzenli, özgün ve topluluğa değer katan içerik üreticileri",
    icon: Sparkles,
  },
  {
    id: "ORGANIZATION",
    label: "Kurum / Marka",
    subtitle: "Resmî kurumlar, şirketler, üniversite kulüpleri ve markalar",
    icon: Building2,
  },
  {
    id: "COMMUNITY",
    label: "Topluluk",
    subtitle: "Aktif, gerçek ve sürdürülebilir topluluk hesapları",
    icon: Users,
  },
  {
    id: "PROJECT",
    label: "Proje / Takım",
    subtitle: "TEKNOFEST takımları, teknoloji ekipleri ve öğrenci projeleri",
    icon: Rocket,
  },
] as const;

const STATUS_META: Record<
  string,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
    description: string;
  }
> = {
  draft: {
    label: "Başvuru Hazır",
    badgeClass:
      "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)]",
    dotClass: "bg-[var(--md-sys-color-on-surface-variant)]",
    description:
      "Kategori seçip uygunluk kriterlerinizi inceledikten sonra başvurunuzu oluşturabilirsiniz.",
  },
  pending: {
    label: "İnceleme Bekliyor",
    badgeClass:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
    dotClass: "bg-amber-500",
    description:
      "Başvurunuz başarıyla alındı ve Genç Sosyal doğrulama ekibinin inceleme sırasına eklendi.",
  },
  under_review: {
    label: "İnceleniyor",
    badgeClass:
      "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/30",
    dotClass: "bg-blue-500",
    description:
      "Başvurunuz şu anda doğrulama ekibimiz tarafından hesap metrikleri ve referanslar doğrultusunda inceleniyor.",
  },
  info_required: {
    label: "Ek Bilgi Gerekli",
    badgeClass:
      "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/40",
    dotClass: "bg-amber-500",
    description:
      "İnceleme ekibi başvurunuzu sonuçlandırmak için sizden ek açıklama veya doğrulama bağlantısı talep etti.",
  },
  approved: {
    label: "Doğrulandı",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    dotClass: "bg-emerald-500",
    description: "Hesabınız doğrulandı ve Mavi Tik rozetiniz aktif olarak görüntüleniyor.",
  },
  rejected: {
    label: "Reddedildi",
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
    dotClass: "bg-rose-500",
    description: "Son başvurunuz kriterleri karşılamadığı için onaylanmadı.",
  },
  revoked: {
    label: "Doğrulama Kaldırıldı",
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
    dotClass: "bg-rose-500",
    description: "Hesabınızın mavi tik doğrulaması yönetici kararıyla kaldırıldı.",
  },
};

function formatDisplayHost(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "") + (parsed.pathname !== "/" ? parsed.pathname : "");
  } catch {
    return url;
  }
}

function VerificationSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-label="Doğrulama ekranı yükleniyor">
      <div className="m3-card rounded-[24px] p-6 space-y-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-surface-container-high)] shrink-0" />
          <div className="flex-1 space-y-2.5">
            <div className="h-5 w-52 rounded-lg bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="h-3.5 w-full max-w-lg rounded-md bg-[var(--md-sys-color-surface-container)]" />
            <div className="h-3.5 w-3/4 max-w-md rounded-md bg-[var(--md-sys-color-surface-container)]" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[var(--lg-border)]">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="m3-card rounded-[20px] p-4 space-y-3"
          >
            <div className="h-3 w-20 rounded bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="h-6 w-24 rounded bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container)]" />
          </div>
        ))}
      </div>

      <div className="m3-card rounded-[24px] p-6 space-y-4">
        <div className="h-5 w-48 rounded-lg bg-[var(--md-sys-color-surface-container-high)]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsVerification() {
  const [requests, setRequests] = useState<VerificationRequestItem[]>([]);
  const [eligibility, setEligibility] = useState<EligibilityReport | null>(null);
  const [currentVerification, setCurrentVerification] = useState<{
    isVerified: boolean;
    verificationCategory: string | null;
    verifiedAt: string | null;
    isMinor: boolean;
  }>({
    isVerified: false,
    verificationCategory: null,
    verifiedAt: null,
    isMinor: false,
  });

  const [selectedCategory, setSelectedCategory] = useState<string>("INDIVIDUAL");
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const hasLoadedRef = useRef(false);

  // Application form state
  const [reason, setReason] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [supportingLinks, setSupportingLinks] = useState<string[]>([]);
  const [supportingDocs, setSupportingDocs] = useState<SupportingDocInput[]>([]);
  const [docName, setDocName] = useState("");
  const [docType, setDocType] = useState("Resmî / Kurumsal Referans");
  const [docSummary, setDocSummary] = useState("");

  // Additional info response state (when status === 'info_required')
  const [applicantResponse, setApplicantResponse] = useState("");
  const [extraLinkInput, setExtraLinkInput] = useState("");
  const [extraLinks, setExtraLinks] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchVerificationState = useCallback(
    async (categoryToCheck: string, isInitial = false) => {
      if (isInitial) setLoading(true);
      else setRecalculating(true);

      try {
        const res = await fetchApi(
          `/verification/me?category=${encodeURIComponent(categoryToCheck)}`
        );
        const json = await res.json();
        if (json.success) {
          setRequests(Array.isArray(json.data) ? json.data : []);
          if (json.eligibility) setEligibility(json.eligibility);
          if (json.currentVerification) {
            setCurrentVerification(json.currentVerification);
          }
        }
      } catch (err) {
        console.error("Failed to fetch verification state", err);
      } finally {
        hasLoadedRef.current = true;
        setLoading(false);
        setRecalculating(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchVerificationState(selectedCategory, !hasLoadedRef.current);
  }, [fetchVerificationState, selectedCategory]);

  const handleCategoryChange = (catId: string) => {
    if (catId === selectedCategory) return;
    setSelectedCategory(catId);
    setError("");
  };

  const handleAddLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      const msg = "Destekleyici bağlantı http:// veya https:// ile başlamalıdır.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (supportingLinks.length >= 5) {
      const msg = "En fazla 5 destekleyici bağlantı ekleyebilirsiniz.";
      setError(msg);
      toast.warning(msg);
      return;
    }
    if (!supportingLinks.includes(trimmed)) {
      setSupportingLinks([...supportingLinks, trimmed]);
    }
    setLinkInput("");
    setError("");
  };

  const handleRemoveLink = (idx: number) => {
    setSupportingLinks(supportingLinks.filter((_, i) => i !== idx));
  };

  const handleAddExtraLink = () => {
    const trimmed = extraLinkInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      const msg = "Bağlantı http:// veya https:// ile başlamalıdır.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (extraLinks.length >= 5) {
      toast.warning("En fazla 5 ek bağlantı ekleyebilirsiniz.");
      return;
    }
    if (!extraLinks.includes(trimmed)) {
      setExtraLinks([...extraLinks, trimmed]);
    }
    setExtraLinkInput("");
    setError("");
  };

  const handleRemoveExtraLink = (idx: number) => {
    setExtraLinks(extraLinks.filter((_, i) => i !== idx));
  };

  const handleAddDoc = () => {
    if (!docName.trim() || !docSummary.trim()) {
      const msg = "Belge/referans adı ve doğrulama açıklaması zorunludur.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (supportingDocs.length >= 5) {
      const msg = "En fazla 5 adet destekleyici belge/referans kaydı ekleyebilirsiniz.";
      setError(msg);
      toast.warning(msg);
      return;
    }
    setSupportingDocs([
      ...supportingDocs,
      {
        name: docName.trim(),
        type: docType,
        summary: docSummary.trim(),
      },
    ]);
    setDocName("");
    setDocSummary("");
    setError("");
  };

  const handleRemoveDoc = (idx: number) => {
    setSupportingDocs(supportingDocs.filter((_, i) => i !== idx));
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (reason.trim().length < 30) {
      const msg =
        "Lütfen başvuru açıklamanızı ve özgünlük gerekçenizi en az 30 karakter olacak şekilde yazın.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      const finalLinks = [...supportingLinks];
      if (
        linkInput.trim() &&
        /^https?:\/\//i.test(linkInput.trim()) &&
        finalLinks.length < 5 &&
        !finalLinks.includes(linkInput.trim())
      ) {
        finalLinks.push(linkInput.trim());
      }

      const res = await fetchApi("/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: selectedCategory,
          reason: reason.trim(),
          supportingLinks: finalLinks,
          supportingDocuments: supportingDocs,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.eligibility) setEligibility(json.eligibility);
        throw new Error(json.error?.message || "Başvuru gönderilemedi.");
      }

      setReason("");
      setLinkInput("");
      setSupportingLinks([]);
      setSupportingDocs([]);
      const okMsg =
        "Mavi tik doğrulama başvurunuz başarıyla alındı ve inceleme sırasına eklendi.";
      setSuccessMsg(okMsg);
      toast.success(okMsg);
      await fetchVerificationState(selectedCategory);
    } catch (err: any) {
      const errMsg = err.message || "Başvuru sırasında bir hata oluştu.";
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespondInfoRequest = async (reqId: number, e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (applicantResponse.trim().length < 10) {
      const msg = "Lütfen talep edilen ek bilgiyi en az 10 karakter olacak şekilde açıklayın.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      const linksToSend = [...extraLinks];
      if (
        extraLinkInput.trim() &&
        /^https?:\/\//i.test(extraLinkInput.trim()) &&
        linksToSend.length < 5 &&
        !linksToSend.includes(extraLinkInput.trim())
      ) {
        linksToSend.push(extraLinkInput.trim());
      }

      const res = await fetchApi(`/verification/${reqId}/respond`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicantResponse: applicantResponse.trim(),
          supportingLinks: linksToSend,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Ek bilgi gönderilemedi.");
      }

      setApplicantResponse("");
      setExtraLinkInput("");
      setExtraLinks([]);
      const okMsg =
        "Ek bilgileriniz kaydedildi ve başvurunuz tekrar incelemeye alındı.";
      setSuccessMsg(okMsg);
      toast.success(okMsg);
      await fetchVerificationState(selectedCategory);
    } catch (err: any) {
      const errMsg = err.message || "Yanıt gönderilirken bir hata oluştu.";
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <VerificationSkeleton />;
  }

  const activeRequest = requests.find((r) =>
    ["pending", "under_review", "info_required"].includes(r.status)
  );
  const latestRequest = requests[0] || null;
  const currentStatusKey = currentVerification.isVerified
    ? "approved"
    : activeRequest
    ? activeRequest.status
    : latestRequest?.status === "rejected"
    ? "rejected"
    : "draft";
  const statusInfo = STATUS_META[currentStatusKey] || STATUS_META.draft;

  const criteriaList: CriterionResult[] = eligibility
    ? [
        eligibility.criteria.followers,
        eligibility.criteria.accountAge,
        eligibility.criteria.profileCompleteness,
        eligibility.criteria.activity,
        eligibility.criteria.originality,
        eligibility.criteria.reliability,
        eligibility.criteria.communityGuidelines,
      ]
    : [];

  const passedCriteriaCount = criteriaList.filter((c) => c.passed).length;
  const readinessPercent =
    criteriaList.length > 0
      ? Math.round((passedCriteriaCount / criteriaList.length) * 100)
      : 0;

  const followerRatio = eligibility
    ? Math.min(
        100,
        Math.round(
          (eligibility.metrics.followerCount /
            Math.max(1, eligibility.metrics.requiredFollowers)) *
            100
        )
      )
    : 0;

  const ageRatio = eligibility
    ? Math.min(
        100,
        Math.round(
          (eligibility.metrics.accountAgeDays /
            Math.max(1, eligibility.metrics.requiredAccountAgeDays)) *
            100
        )
      )
    : 0;

  const profileRatio = eligibility
    ? Math.min(100, Math.max(0, eligibility.metrics.profileCompletionScore))
    : 0;

  const activeStepIndex = activeRequest
    ? activeRequest.status === "pending"
      ? 1
      : 2
    : 0;

  const reasonCharCount = reason.trim().length;
  const reasonMeetsMin = reasonCharCount >= 30;

  return (
    <div className="space-y-5">
      {/* 1. EXECUTIVE HERO HEADER */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl"
        />

        <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[var(--lg-border)]">
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-500 flex items-center justify-center shadow-md shadow-blue-600/20">
                <BadgeCheck className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              {currentVerification.isVerified && (
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-[var(--md-sys-color-surface)] flex items-center justify-center">
                  <Check className="w-3 h-3 text-white stroke-[3]" />
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  Mavi Tik Doğrulama Merkezi
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusInfo.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
                  {statusInfo.label}
                </span>
              </div>
              <p className="text-xs sm:text-[13.5px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 leading-relaxed max-w-2xl">
                Genç Sosyal&apos;de mavi tik; hesabın gerçek bir kişiyi, içerik üreticisini,
                kurumu, aktif bir topluluğu veya TEKNOFEST / teknoloji projesini özgün ve
                güvenilir biçimde temsil ettiğini doğrular.
              </p>
            </div>
          </div>
        </div>

        {/* 3-Pillar Trust Strip */}
        <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Ücretsiz &amp; Şeffaf
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Mavi tik satılmaz veya otomatik verilmez; yalnızca doğrulanabilir kriterlerle
              onaylanır.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
            <div className="flex items-center gap-2 mb-1">
              <Rocket className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Proje &amp; Topluluk Desteği
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              TEKNOFEST takımları, öğrenci projeleri ve aktif topluluklar üretim gücüyle de
              değerlendirilir.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
            <div className="flex items-center gap-2 mb-1">
              <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                KVKK &amp; Gizlilik Koruması
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Referanslar yalnızca yetkili moderatörlere görünür. T.C. Kimlik Numarası asla
              istenmez.
            </p>
          </div>
        </div>
      </section>

      {/* 2. VERIFIED CERTIFICATE BANNER (IF ALREADY VERIFIED) */}
      {currentVerification.isVerified && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[24px] p-5 sm:p-6 bg-emerald-500/8 dark:bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-emerald-800 dark:text-emerald-300">
                  Hesabınız Doğrulanmış (Mavi Tik Aktif)
                </h3>
                {currentVerification.verificationCategory && (
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25">
                    {VERIFICATION_CATEGORY_META[currentVerification.verificationCategory]
                      ?.label || currentVerification.verificationCategory}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                Doğrulama rozetiniz profilinizde, gönderilerinizde, yorumlarınızda ve arama
                sonuçlarında aktif olarak görüntülenmektedir.
              </p>
            </div>
          </div>

          {currentVerification.verifiedAt && (
            <div className="px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface-variant)] shrink-0">
              <span className="block text-[10px] uppercase tracking-wider font-semibold opacity-75">
                Onay Tarihi
              </span>
              <span className="font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                {new Date(currentVerification.verifiedAt).toLocaleDateString("tr-TR")}
              </span>
            </div>
          )}
        </motion.section>
      )}

      {/* 3. ACTIVE APPLICATION STATUS TRACKER */}
      {activeRequest && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/12 border border-blue-500/25 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Aktif Başvuru Takibi
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  Kategori:{" "}
                  <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    {VERIFICATION_CATEGORY_META[activeRequest.category]?.label ||
                      activeRequest.category}
                  </span>{" "}
                  • Gönderim:{" "}
                  <span className="tabular-nums font-medium">
                    {new Date(activeRequest.createdAt).toLocaleDateString("tr-TR")}
                  </span>
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                STATUS_META[activeRequest.status]?.badgeClass || ""
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  STATUS_META[activeRequest.status]?.dotClass || "bg-blue-500"
                }`}
              />
              {STATUS_META[activeRequest.status]?.label}
            </span>
          </div>

          {/* 3-Step Visual Progress Tracker */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
            {[
              { step: 1, title: "Başvuru Alındı", sub: "Kayıt tamamlandı" },
              {
                step: 2,
                title:
                  activeRequest.status === "info_required"
                    ? "Ek Bilgi Bekleniyor"
                    : "İnceleme Süreci",
                sub:
                  activeRequest.status === "info_required"
                    ? "Yanıtınız bekleniyor"
                    : "Ekip değerlendirmesi",
              },
              { step: 3, title: "Karar & Rozet", sub: "Sonuç bildirimi" },
            ].map((item) => {
              const isDone = item.step < activeStepIndex;
              const isCurrent = item.step === activeStepIndex;
              const isWarningCurrent =
                isCurrent && activeRequest.status === "info_required";
              return (
                <div
                  key={item.step}
                  className={`p-3 rounded-2xl border transition-colors ${
                    isWarningCurrent
                      ? "bg-amber-500/10 border-amber-500/35"
                      : isCurrent
                      ? "bg-blue-500/8 border-blue-500/35"
                      : isDone
                      ? "bg-emerald-500/8 border-emerald-500/25"
                      : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] opacity-70"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                        isDone
                          ? "bg-emerald-500 text-white"
                          : isWarningCurrent
                          ? "bg-amber-500 text-white"
                          : isCurrent
                          ? "bg-[var(--md-sys-color-primary)] text-white"
                          : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3 stroke-[3]" /> : item.step}
                    </span>
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] pl-7 truncate">
                    {item.sub}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            {STATUS_META[activeRequest.status]?.description}
          </div>

          {/* Inline feedback inside active request */}
          {error && activeRequest.status === "info_required" && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-700 dark:text-rose-300 text-xs sm:text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Info Required Response Module */}
          {activeRequest.status === "info_required" && (
            <form
              onSubmit={(e) => handleRespondInfoRequest(activeRequest.id, e)}
              className="p-4 sm:p-5 rounded-2xl bg-amber-500/8 border border-amber-500/35 space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                    Doğrulama Ekibi Ek Bilgi Talebi
                  </h4>
                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] mt-1 leading-relaxed">
                    {activeRequest.infoRequestMessage ||
                      "Lütfen projenizi, topluluğunuzu veya kurum temsilinizi doğrulayan ek açıklama ve bağlantıları paylaşın."}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                    Yanıtınız ve Ek Açıklamanız *
                  </label>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    {applicantResponse.length} / 1500
                  </span>
                </div>
                <textarea
                  value={applicantResponse}
                  onChange={(e) => setApplicantResponse(e.target.value)}
                  rows={3}
                  maxLength={1500}
                  required
                  placeholder="Talep edilen bilgileri buraya net ve detaylı şekilde yazın..."
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  Ek Doğrulama Bağlantısı (İsteğe Bağlı, en fazla 5)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <LinkIcon className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={extraLinkInput}
                      onChange={(e) => setExtraLinkInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddExtraLink();
                        }
                      }}
                      placeholder="https://github.com/... veya resmî proje sayfası"
                      className="liquid-glass-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddExtraLink}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] border border-[var(--lg-border)] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Ekle
                  </button>
                </div>

                {extraLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {extraLinks.map((lnk, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-primary)]"
                      >
                        <LinkIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-[220px]" title={lnk}>
                          {formatDisplayHost(lnk)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveExtraLink(idx)}
                          aria-label="Bağlantıyı kaldır"
                          className="text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Ek Bilgileri İncelemeye Gönder
                </button>
              </div>
            </form>
          )}
        </motion.section>
      )}

      {/* 4. REJECTION & COOLDOWN CARD */}
      {!currentVerification.isVerified &&
        !activeRequest &&
        latestRequest?.status === "rejected" && (
          <section className="rounded-[24px] p-5 bg-rose-500/8 border border-rose-500/30 space-y-2.5">
            <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-300 font-bold text-sm">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>Son Başvurunuz Onaylanmadı</span>
            </div>
            {latestRequest.rejectionReason && (
              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
                <span className="font-semibold text-rose-700 dark:text-rose-300">
                  Ret Gerekçesi:
                </span>{" "}
                {latestRequest.rejectionReason}
              </p>
            )}
            {latestRequest.cooldownUntil &&
              new Date(latestRequest.cooldownUntil).getTime() > Date.now() && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-rose-500/20 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-rose-500" />
                  <span>
                    Yeniden başvuru açılış tarihi:{" "}
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      {new Date(latestRequest.cooldownUntil).toLocaleDateString("tr-TR")}
                    </strong>
                  </span>
                </div>
              )}
          </section>
        )}

      {/* 5. READINESS BAR & 4 LIVE METRIC KPI TILES */}
      {eligibility && (
        <section className="space-y-3.5">
          {/* Overall Readiness Strip */}
          <div className="m3-card rounded-[20px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                  Uygunluk Hazırlık Skoru
                </span>
                {recalculating && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-sys-color-primary)]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Güncelleniyor
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  {passedCriteriaCount} / {criteriaList.length} kriter
                </span>
                <span
                  className={`text-sm font-bold ${
                    readinessPercent === 100
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-[var(--md-sys-color-primary)]"
                  }`}
                >
                  %{readinessPercent}
                </span>
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${readinessPercent}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full rounded-full ${
                  readinessPercent === 100
                    ? "bg-emerald-500"
                    : "bg-gradient-to-r from-blue-600 to-blue-400"
                }`}
              />
            </div>
          </div>

          {/* 4 Metric Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Followers */}
            <div className="m3-card rounded-[20px] p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  Gerçek Takipçi
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  {eligibility.metrics.followerCount.toLocaleString("tr-TR")}
                  <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    {" "}
                    / {eligibility.metrics.requiredFollowers.toLocaleString("tr-TR")}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      eligibility.criteria.followers.passed
                        ? "bg-emerald-500"
                        : "bg-[var(--md-sys-color-primary)]"
                    }`}
                    style={{ width: `${followerRatio}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 truncate">
                  {eligibility.criteria.followers.passed
                    ? "Kriter karşılandı"
                    : selectedCategory === "PROJECT" || selectedCategory === "COMMUNITY"
                    ? "Proje / topluluk ile esnek"
                    : "1.000 takipçi gerekli"}
                </p>
              </div>
            </div>

            {/* Account Age */}
            <div className="m3-card rounded-[20px] p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  Hesap Yaşı
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <Calendar className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  {eligibility.metrics.accountAgeDays}
                  <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    {" "}
                    / {eligibility.metrics.requiredAccountAgeDays} gün
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      eligibility.criteria.accountAge.passed
                        ? "bg-emerald-500"
                        : "bg-[var(--md-sys-color-primary)]"
                    }`}
                    style={{ width: `${ageRatio}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 truncate tabular-nums">
                  {eligibility.criteria.accountAge.passed
                    ? "90 gün şartı tamamlandı"
                    : `${Math.max(
                        1,
                        eligibility.metrics.requiredAccountAgeDays -
                          eligibility.metrics.accountAgeDays
                      )} gün kaldı`}
                </p>
              </div>
            </div>

            {/* Profile Completeness */}
            <div className="m3-card rounded-[20px] p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  Profil Bütünlüğü
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <UserCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  %{eligibility.metrics.profileCompletionScore}
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      eligibility.criteria.profileCompleteness.passed
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${profileRatio}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 truncate">
                  {eligibility.criteria.profileCompleteness.passed
                    ? "Tüm zorunlu alanlar tam"
                    : `${eligibility.metrics.missingProfileFields.length} eksik alan var`}
                </p>
              </div>
            </div>

            {/* 30-Day Activity */}
            <div className="m3-card rounded-[20px] p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  30 Gün Etkinlik
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <Activity className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  {eligibility.metrics.postsLast30Days}
                  <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    {" "}
                    gönderi
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      eligibility.criteria.activity.passed
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                    style={{
                      width: `${
                        eligibility.criteria.activity.passed
                          ? 100
                          : Math.min(90, eligibility.metrics.postsLast30Days * 25)
                      }%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 truncate tabular-nums">
                  {eligibility.metrics.projectsCount} proje •{" "}
                  {eligibility.metrics.communitiesOwnedCount} topluluk
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. STEP 01 — CATEGORY SELECTION */}
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
              01
            </span>
            <div>
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Doğrulama Kategorisi Seçin
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                Hesabınızın temsil ettiği kimliğe en uygun kategoriyi seçin. Kriterler seçtiğiniz
                kategoriye göre anlık hesaplanır.
              </p>
            </div>
          </div>
          {recalculating && (
            <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)] shrink-0 mt-1" />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CATEGORY_OPTIONS.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                aria-pressed={isSelected}
                className={`group text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? "bg-blue-500/8 dark:bg-blue-500/12 border-[var(--md-sys-color-primary)] shadow-sm ring-1 ring-[var(--md-sys-color-primary)]/20"
                    : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/40 hover:bg-[var(--md-sys-color-surface-container-high)]"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                      isSelected
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                      isSelected
                        ? "bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-white"
                        : "border-[var(--lg-border)] bg-transparent"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    {cat.label}
                  </div>
                  <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-snug">
                    {cat.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 7. STEP 02 — 7-ITEM ELIGIBILITY MATRIX */}
      {eligibility && (
        <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                02
              </span>
              <div>
                <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Başvuru Uygunluk Kontrol Listesi
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                  Başvurunun alınabilmesi için aşağıdaki 7 asgari kriterin karşılanması gerekir.
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border tabular-nums ${
                passedCriteriaCount === criteriaList.length
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--lg-border)]"
              }`}
            >
              {passedCriteriaCount === criteriaList.length ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Info className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              )}
              {passedCriteriaCount} / {criteriaList.length} Uygun
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {criteriaList.map((item) => (
              <div
                key={item.key}
                className={`p-4 rounded-2xl border transition-colors ${
                  item.passed
                    ? "bg-emerald-500/[0.05] dark:bg-emerald-500/[0.07] border-emerald-500/25"
                    : "bg-amber-500/[0.05] dark:bg-amber-500/[0.07] border-amber-500/30"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      item.passed
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {item.passed ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)] leading-snug">
                        {item.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 whitespace-nowrap ${
                          item.passed
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        }`}
                      >
                        {item.currentValue}
                      </span>
                    </div>

                    <p className="w-full text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1.5 leading-relaxed">
                      {item.summary}
                    </p>

                    {!item.passed && item.reasonIfUnmet && (
                      <div className="mt-2 pt-2 border-t border-amber-500/20 flex items-start gap-1.5 text-[11.5px] font-medium text-amber-800 dark:text-amber-300">
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{item.reasonIfUnmet}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 8. STEP 03 — APPLICATION FORM */}
      {!currentVerification.isVerified && !activeRequest && (
        <form
          onSubmit={handleSubmitApplication}
          className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start gap-3">
            <span className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
              03
            </span>
            <div>
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Başvuru Dosyası ve Doğrulama Talebi
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                Seçili kategori:{" "}
                <span className="font-semibold text-[var(--md-sys-color-primary)]">
                  {VERIFICATION_CATEGORY_META[selectedCategory]?.label || selectedCategory}
                </span>{" "}
                — Şartları karşılamak otomatik onay anlamına gelmez; tüm başvurular manuel
                değerlendirilir.
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-700 dark:text-rose-300 text-xs sm:text-sm"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </motion.div>
            )}
            {successMsg && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Compact KVKK Privacy Notice */}
          <div className="p-3.5 rounded-2xl bg-blue-500/[0.06] border border-blue-500/20 flex items-start gap-3 text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            <Lock className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                Gizlilik ve Veri Güvenliği:
              </span>{" "}
              Açıklama veya referanslarınızda{" "}
              <strong className="text-[var(--md-sys-color-on-surface)]">
                T.C. Kimlik Numarası
              </strong>
              , kimlik/pasaport görseli veya açık ev adresi paylaşmayın. Paylaşılan referanslar
              herkese açık yayınlanmaz.
            </div>
          </div>

          {/* Reason Textarea */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="verification-reason"
                className="text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                Başvuru Açıklaması ve Özgünlük Gerekçesi{" "}
                <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-[11px] font-semibold tabular-nums ${
                  reasonCharCount === 0
                    ? "text-[var(--md-sys-color-on-surface-variant)]"
                    : reasonMeetsMin
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {reason.length} / 1500 {reasonMeetsMin ? "• Yeterli" : "• En az 30 karakter"}
              </span>
            </div>

            <textarea
              id="verification-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              maxLength={1500}
              required
              placeholder={
                selectedCategory === "PROJECT"
                  ? "TEKNOFEST veya teknoloji projenizin adını, takım rolünüzü, projenin amacını ve elde ettiğiniz başarıları açıklayın..."
                  : selectedCategory === "COMMUNITY"
                  ? "Topluluğunuzun amacını, aktif üye etkinliklerini ve Genç Sosyal'deki çalışmalarını açıklayın..."
                  : selectedCategory === "ORGANIZATION"
                  ? "Kurumunuzun veya kulübünüzün resmî faaliyet alanını, temsil yetkinizi ve doğrulama gerekçenizi açıklayın..."
                  : "Hesabınızın neden doğrulanması gerektiğini, ürettiğiniz özgün çalışmaları ve topluluk içindeki bilinirliğinizi açıklayın..."
              }
              className="liquid-glass-input w-full px-4 py-3 rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 leading-relaxed resize-y"
            />
          </div>

          {/* Supporting Links */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="verification-link"
                className="text-xs font-bold text-[var(--md-sys-color-on-surface)]"
              >
                Destekleyici Bağlantılar
              </label>
              <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                {supportingLinks.length} / 5 bağlantı
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] -mt-1">
              Resmî web sitesi, GitHub, TEKNOFEST, LinkedIn veya basın bağlantıları ekleyin.
            </p>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <LinkIcon className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="verification-link"
                  type="url"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder="https://github.com/kullanici veya https://teknofest.org/..."
                  className="liquid-glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>
              <button
                type="button"
                onClick={handleAddLink}
                disabled={supportingLinks.length >= 5}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] border border-[var(--lg-border)] text-xs font-semibold transition-colors disabled:opacity-45 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Bağlantı Ekle
              </button>
            </div>

            {supportingLinks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-0.5">
                {supportingLinks.map((lnk, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                    <span
                      className="truncate max-w-[220px] font-medium text-[var(--md-sys-color-on-surface)]"
                      title={lnk}
                    >
                      {formatDisplayHost(lnk)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLink(idx)}
                      aria-label="Bağlantıyı sil"
                      className="text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Protected Supporting Documents / References */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Destekleyici Belge &amp; Kurumsal Referanslar
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                <Lock className="w-3 h-3" />
                Yalnızca yönetici görür • {supportingDocs.length} / 5
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Belge / Sertifika / Takım Adı"
                maxLength={120}
                className="liquid-glass-input px-3.5 py-2.5 rounded-xl text-xs text-[var(--md-sys-color-on-surface)]"
              />
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="liquid-glass-input px-3.5 py-2.5 rounded-xl text-xs text-[var(--md-sys-color-on-surface)]"
              >
                <option value="TEKNOFEST / Yarışma Kaydı">TEKNOFEST / Yarışma Kaydı</option>
                <option value="Öğrenci Kulübü / Topluluk Belgesi">
                  Öğrenci Kulübü / Topluluk Belgesi
                </option>
                <option value="Resmî / Kurumsal Referans">Resmî / Kurumsal Referans</option>
                <option value="Portfolyo / Basın Yansıması">
                  Portfolyo / Basın Yansıması
                </option>
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={docSummary}
                  onChange={(e) => setDocSummary(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddDoc();
                    }
                  }}
                  placeholder="Belge no veya kısa açıklama"
                  maxLength={400}
                  className="liquid-glass-input flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-xs text-[var(--md-sys-color-on-surface)]"
                />
                <button
                  type="button"
                  onClick={handleAddDoc}
                  disabled={supportingDocs.length >= 5}
                  className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)]/12 hover:bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/25 text-xs font-bold transition-colors shrink-0 disabled:opacity-45 cursor-pointer"
                >
                  Ekle
                </button>
              </div>
            </div>

            {supportingDocs.length > 0 && (
              <div className="space-y-2 pt-1">
                {supportingDocs.map((doc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          {doc.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-blue-500/10 text-[var(--md-sys-color-primary)]">
                          {doc.type}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                        {doc.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDoc(idx)}
                      aria-label="Referansı sil"
                      className="p-1.5 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Blocking Reason Alert */}
          {eligibility && !eligibility.canApplyNow && eligibility.blockingReason && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs leading-relaxed">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="text-amber-900 dark:text-amber-200">
                <span className="font-bold">Başvuru Şu Anda Gönderilemiyor:</span>{" "}
                {eligibility.blockingReason}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--lg-border)]">
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)]">
              İnceleme sonucu bildirim merkezi ve bu ekran üzerinden paylaşılır.
            </p>
            <button
              type="submit"
              disabled={submitting || Boolean(eligibility && !eligibility.canApplyNow)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-sm font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed shadow-sm shadow-blue-600/20 cursor-pointer shrink-0"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Mavi Tik Başvurusu Gönder
            </button>
          </div>
        </form>
      )}

      {/* 9. APPLICATION HISTORY TIMELINE */}
      {requests.length > 0 && (
        <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center">
                <History className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Başvuru Geçmişi
                </h3>
                <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)]">
                  Daha önce oluşturduğunuz tüm doğrulama kayıtları
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
              {requests.length} kayıt
            </span>
          </div>

          <div className="space-y-3">
            {requests.map((req) => {
              const st = STATUS_META[req.status] || STATUS_META.pending;
              const catLabel =
                VERIFICATION_CATEGORY_META[req.category]?.label ||
                req.category ||
                "Bireysel";
              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-blue-500/12 text-[var(--md-sys-color-primary)] border border-blue-500/20">
                        {catLabel}
                      </span>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        {new Date(req.createdAt).toLocaleDateString("tr-TR")}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
                      {st.label}
                    </span>
                  </div>

                  <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface)] leading-relaxed">
                    {req.reason}
                  </p>

                  {req.supportingLinks && req.supportingLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {req.supportingLinks.map((link, idx) => (
                        <a
                          key={idx}
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-[11px] text-[var(--md-sys-color-primary)] hover:underline max-w-[240px] truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{formatDisplayHost(link)}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {req.rejectionReason && (
                    <div className="p-2.5 rounded-xl bg-rose-500/8 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300">
                      <span className="font-bold">Ret Gerekçesi:</span>{" "}
                      {req.rejectionReason}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
