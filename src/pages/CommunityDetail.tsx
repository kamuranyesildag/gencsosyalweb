import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { fetchApi } from "../lib/api";
import { useSEO } from "../hooks/useSEO";
import {
  Users,
  ArrowLeft,
  MoreVertical,
  AlertTriangle,
  UserPlus,
  LogOut,
  FileText,
  ShieldCheck,
  Shield,
  Crown,
  Lock,
  Globe,
  Share2,
  Copy,
  Trash2,
  Clock,
  BookOpen,
  Calendar,
  Info,
  PenSquare,
  Check,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { PostCard } from "../components/PostCard";
import { CreatePost } from "../components/CreatePost";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { ReportDialog } from "../components/ReportDialog";
import { CommunityMembers } from "../components/CommunityMembers";
import { CommunityManagementModal } from "../components/CommunityManagementModal";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { toast } from "../components/ui/Toast";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { Button } from "../components/ui/Button";
import { Avatar } from "../components/ui/Avatar";
import { SkeletonCard } from "../components/ui/Skeleton";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "../components/ui/Dropdown";
import { triggerHaptic } from "../utils/haptics";
import { cn } from "../lib/utils";

function formatCompactCount(count: number): string {
  const n = Number(count || 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}B`;
  return n.toLocaleString("tr-TR");
}

function CommunityDetailSkeleton() {
  return (
    <div
      className="flex flex-col w-full max-w-5xl mx-auto min-h-screen gs-scroll-clearance"
      aria-busy="true"
      aria-label="Topluluk bilgileri yükleniyor"
    >
      <div className="h-[58px] border-b border-[var(--lg-border)] px-4 sm:px-6 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full gs-skeleton" />
        <div className="space-y-1.5 flex-1">
          <div className="h-4 w-40 rounded-md gs-skeleton" />
          <div className="h-3 w-28 rounded-md gs-skeleton" />
        </div>
      </div>

      <div className="px-4 sm:px-6 pt-4 space-y-4">
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] overflow-hidden">
          <div className="h-28 sm:h-40 w-full gs-skeleton" />
          <div className="p-4 sm:p-6 pt-0 space-y-4">
            <div className="flex items-end justify-between gap-3 -mt-9">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl gs-skeleton ring-4 ring-[var(--md-sys-color-surface-container-low)]" />
              <div className="h-9 w-28 rounded-full gs-skeleton" />
            </div>
            <div className="space-y-2">
              <div className="h-6 w-52 rounded-md gs-skeleton" />
              <div className="h-3.5 w-64 rounded-md gs-skeleton" />
              <div className="h-3.5 w-full max-w-lg rounded-md gs-skeleton" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
          <div className="hidden lg:block lg:col-span-4 space-y-3">
            <div className="h-52 rounded-2xl gs-skeleton" />
            <div className="h-44 rounded-2xl gs-skeleton" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CommunityDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [community, setCommunity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const [activeTab, setActiveTab] = useState<"posts" | "members" | "about">("posts");
  const [showManageModal, setShowManageModal] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const {
    data: posts,
    setData: setPosts,
    loading: loadingPosts,
    loadingMore,
    hasMore,
    error: postsError,
    loadInitial,
    loadMore,
    addItem,
  } = usePagination(community ? `/communities/${community.id}/posts` : "");

  useSEO({
    title: community
      ? `${community.name} — Topluluk | Genç Sosyal`
      : notFound
      ? "Topluluk Bulunamadı | Genç Sosyal"
      : undefined,
    description: community?.description
      ? community.description.length < 110
        ? `${community.description}. ${community.name} topluluğuna katılın, tartışmalara dahil olun ve üretin.`
        : community.description.substring(0, 155)
      : community
      ? `${community.name} topluluğuna katılın, tartışmalara dahil olun ve genç üreticilerle iş birliği yapın.`
      : undefined,
    canonicalPath: community?.slug
      ? `/communities/${community.slug}`
      : slug
      ? `/communities/${slug}`
      : undefined,
    allowIndexing: loading
      ? undefined
      : community
      ? community.isPrivate !== true
      : notFound
      ? false
      : undefined,
    ogImage: community?.avatarUrl,
  });

  const loadCommunity = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    setAvatarFailed(false);
    setCoverFailed(false);

    try {
      const res = await fetchApi(`/communities/${slug}`);
      if (res.status === 404) {
        setCommunity(null);
        setNotFound(true);
        return;
      }
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        setCommunity(json.data);
      } else if (json?.error?.code === "NOT_FOUND") {
        setCommunity(null);
        setNotFound(true);
      } else {
        throw new Error(json?.error?.message || "Topluluk bilgileri alınamadı.");
      }
    } catch (err: any) {
      setCommunity(null);
      setLoadError(
        err?.message || "Sunucuya bağlanılamadı. Lütfen tekrar dene."
      );
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadCommunity();
  }, [loadCommunity]);

  useEffect(() => {
    if (community && (!community.isPrivate || community.isMember)) {
      loadInitial();
    }
  }, [community?.id, community?.isMember, community?.isPrivate, loadInitial]);

  const handleJoin = async () => {
    if (!isAuthenticated) return openModal();
    if (isJoining) return;
    triggerHaptic("medium");
    setIsJoining(true);
    try {
      const res = await fetchApi(`/communities/${community.id}/join`, {
        method: "POST",
      });
      const json = await res.json();
      if (json.success) {
        if (json.data?.status === "PENDING") {
          setCommunity((prev: any) => ({ ...prev, hasPendingRequest: true }));
          toast.success("Katılım isteğin topluluk yöneticilerine iletildi.");
        } else {
          setCommunity((prev: any) => ({
            ...prev,
            isMember: true,
            role: "MEMBER",
            memberCount: (prev.memberCount || 0) + 1,
          }));
          toast.success("Topluluğa katıldın!");
        }
      } else {
        toast.error(json.error?.message || "İşlem başarısız.");
      }
    } catch {
      toast.error("Bir hata oluştu.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeave = async () => {
    if (!isAuthenticated) return openModal();
    if (isJoining) return;

    if (Number(community.ownerId) === Number(user?.id)) {
      toast.error(
        "Topluluk kurucusu topluluktan ayrılamaz. Sahipliği devredin veya topluluğu silin."
      );
      return;
    }

    const confirmed = await confirmDialog({
      title: "Topluluktan Ayrıl",
      message: `${community.name} topluluğundan ayrılmak istediğine emin misin?`,
      confirmLabel: "Ayrıl",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!confirmed) return;

    triggerHaptic("light");
    setIsJoining(true);
    try {
      const res = await fetchApi(`/communities/${community.id}/leave`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        setCommunity((prev: any) => ({
          ...prev,
          isMember: false,
          role: null,
          isModerator: false,
          memberCount: Math.max(0, (prev.memberCount || 1) - 1),
        }));
        toast.success("Topluluktan ayrıldın.");
      } else {
        toast.error(json.error?.message || "Ayrılma işlemi başarısız.");
      }
    } catch {
      toast.error("Bir hata oluştu.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Topluluk bağlantısı kopyalandı!");
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: community.name,
          text: community.description || `${community.name} topluluğu`,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      handleCopyLink();
    }
  };

  const parsedRules = useMemo(() => {
    if (!community?.rules) return [];
    return String(community.rules)
      .split(/\r?\n/)
      .map((line: string) => line.trim())
      .filter(Boolean);
  }, [community?.rules]);

  const formattedCreatedDate = useMemo(() => {
    if (!community?.createdAt) return null;
    return new Date(community.createdAt).toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [community?.createdAt]);

  if (loading) {
    return <CommunityDetailSkeleton />;
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center min-h-[65vh] max-w-md mx-auto space-y-3.5">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
          Topluluk yüklenemedi
        </h1>
        <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
          {loadError}
        </p>
        <div className="flex items-center gap-2 pt-1">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={loadCommunity}
            className="rounded-full px-5"
          >
            Tekrar Dene
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/communities")}
            className="rounded-full px-4"
          >
            Topluluklara Dön
          </Button>
        </div>
      </div>
    );
  }

  if (notFound || !community) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center min-h-[65vh] max-w-md mx-auto space-y-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center">
          <Users className="w-6 h-6" />
        </div>
        <h1 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
          Topluluk Bulunamadı
        </h1>
        <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
          Aradığın topluluk mevcut değil veya silinmiş olabilir.
        </p>
        <div className="pt-1">
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate("/communities")}
            className="rounded-full px-5"
          >
            Topluluklara Dön
          </Button>
        </div>
      </div>
    );
  }

  const isOwner = Boolean(
    (user &&
      user.id != null &&
      community.ownerId != null &&
      Number(user.id) === Number(community.ownerId)) ||
      community.role === "OWNER"
  );
  const isModerator =
    isOwner || ["admin", "OWNER", "MODERATOR"].includes(community.role);
  const isMember = Boolean(community.isMember);
  const isPrivateGated = Boolean(community.isPrivate) && !isMember;
  const hasCover = Boolean(community.coverUrl) && !coverFailed;
  const hasAvatar = Boolean(community.avatarUrl) && !avatarFailed;

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto min-h-screen gs-scroll-clearance overflow-x-clip">
      {/* ===================================================================
          1. STICKY SELECTIVE LIQUID GLASS TOP BAR
         =================================================================== */}
      <header className="sticky top-[58px] z-20 liquid-glass-header px-3.5 sm:px-6 h-[56px] flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/communities")}
            aria-label="Topluluklara dön"
            className="w-9 h-9 flex items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
          </button>

          <div className="min-w-0">
            <h1 className="text-[15px] sm:text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate leading-tight">
              {community.name}
            </h1>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">
              c/{community.slug} · {community.category || "Genel"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Topluluğu paylaş"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <Dropdown>
            <DropdownTrigger>
              <button
                type="button"
                aria-label="Diğer seçenekler"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </DropdownTrigger>
            <DropdownContent align="right" className="w-52">
              {isModerator && (
                <DropdownItem
                  icon={<ShieldCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />}
                  onClick={() => setShowManageModal(true)}
                  className="font-semibold text-[var(--md-sys-color-primary)]"
                >
                  Topluluk Yönetimi
                </DropdownItem>
              )}

              <DropdownItem icon={<Share2 className="w-4 h-4" />} onClick={handleShare}>
                Paylaş
              </DropdownItem>

              <DropdownItem icon={<Copy className="w-4 h-4" />} onClick={handleCopyLink}>
                Bağlantıyı Kopyala
              </DropdownItem>

              {isMember && !isOwner && (
                <DropdownItem
                  icon={<LogOut className="w-4 h-4 text-rose-500" />}
                  onClick={handleLeave}
                  className="text-rose-500 font-semibold"
                >
                  Topluluktan Ayrıl
                </DropdownItem>
              )}

              {isOwner && (
                <>
                  <DropdownItem
                    icon={<Crown className="w-4 h-4 text-amber-500" />}
                    onClick={() => setShowManageModal(true)}
                    className="text-amber-500"
                  >
                    Sahipliği Devret
                  </DropdownItem>
                  <DropdownItem
                    icon={<Trash2 className="w-4 h-4 text-rose-500" />}
                    onClick={() => setShowManageModal(true)}
                    className="text-rose-500 font-semibold"
                  >
                    Topluluğu Sil
                  </DropdownItem>
                </>
              )}

              <DropdownItem
                icon={<AlertTriangle className="w-4 h-4" />}
                onClick={() => setShowReportDialog(true)}
              >
                Topluluğu Bildir
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
      </header>

      <div className="px-3.5 sm:px-6 pt-4 space-y-4">
        {/* ===================================================================
            2. COMPACT EDITORIAL COMMUNITY HERO CARD (POSTS STAY ABOVE THE FOLD)
           =================================================================== */}
        <section
          aria-label="Topluluk özeti"
          className="rounded-2xl sm:rounded-[22px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] overflow-hidden"
        >
          {/* Compact Theme-Aware Cover Banner */}
          <div className="relative h-24 sm:h-36 w-full overflow-hidden border-b border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]">
            {hasCover ? (
              <img
                src={community.coverUrl}
                alt={`${community.name} kapak görseli`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-full h-full bg-gradient-to-r from-[var(--md-sys-color-primary)]/14 via-[var(--md-sys-color-surface-container)] to-[#35C6D8]/12"
              />
            )}
          </div>

          <div className="px-4 sm:px-5 pb-4">
            {/* Avatar + Primary Action Row */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 -mt-8 sm:-mt-9 mb-3">
              <div className="flex items-end gap-3 min-w-0">
                <div className="w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] ring-4 ring-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0 overflow-hidden font-bold text-xl">
                  {hasAvatar ? (
                    <img
                      src={community.avatarUrl}
                      alt={community.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span aria-hidden="true">
                      {(community.name || "T").trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0 pb-0.5">
                  <h2 className="text-[18px] sm:text-[21px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-snug truncate">
                    {community.name}
                  </h2>

                  <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    <span className="truncate max-w-[115px]">{community.category || "Genel"}</span>
                    <span aria-hidden="true" className="opacity-45">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      {community.isPrivate ? (
                        <>
                          <Lock className="w-3 h-3 text-amber-500" />
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            Gizli
                          </span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3 h-3 text-[#35C6D8]" />
                          <span>Açık</span>
                        </>
                      )}
                    </span>

                    {community.role && (
                      <>
                        <span aria-hidden="true" className="opacity-45">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-primary)] shrink-0">
                          {isOwner ? (
                            <>
                              <Crown className="w-3 h-3 text-amber-500" />
                              <span>Kurucu</span>
                            </>
                          ) : isModerator ? (
                            <>
                              <Shield className="w-3 h-3" />
                              <span>Moderatör</span>
                            </>
                          ) : (
                            <span>Üye</span>
                          )}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Membership & Quick Action */}
              <div className="flex items-center gap-2 self-start sm:self-end flex-wrap">
                {isMember && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("posts");
                      window.setTimeout(() => {
                        const el = document.getElementById("community-post-composer");
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                        else navigate(`/create?communityId=${community.id}`);
                      }, 40);
                    }}
                    className="min-h-[38px] px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-95 text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    <span>Paylaş</span>
                  </button>
                )}

                {isMember ? (
                  isOwner ? (
                    <button
                      type="button"
                      onClick={() => setShowManageModal(true)}
                      className="min-h-[38px] px-3.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span>Yönet</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isJoining}
                      onClick={handleLeave}
                      aria-label={`${community.name} topluluğundan ayrıl`}
                      className="min-h-[38px] px-3.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isJoining ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      )}
                      <span>Üyesin</span>
                    </button>
                  )
                ) : community.isPrivate ? (
                  community.hasPendingRequest ? (
                    <span className="min-h-[38px] px-3.5 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-400 text-xs font-semibold inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>İstek Gönderildi</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isJoining}
                      onClick={handleJoin}
                      className="min-h-[38px] px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-95 text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                    >
                      {isJoining ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      <span>İstek Gönder</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={isJoining}
                    onClick={handleJoin}
                    className="min-h-[38px] px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-95 text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isJoining ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>Katıl</span>
                  </button>
                )}
              </div>
            </div>

            {/* Concise Description (full text always available in Hakkında tab) */}
            {community.description && (
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] max-w-3xl leading-relaxed line-clamp-3 mb-3 break-words">
                {community.description}
              </p>
            )}

            {/* Compact Metrics & Founder Line */}
            <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-[var(--md-sys-color-on-surface-variant)] pt-2.5 border-t border-[var(--lg-border)] tabular-nums">
              <button
                type="button"
                onClick={() => setActiveTab("members")}
                className="inline-flex items-center gap-1.5 hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <strong className="text-[var(--md-sys-color-on-surface)] font-bold">
                  {formatCompactCount(community.memberCount || 0)}
                </strong>
                <span>üye</span>
              </button>

              {typeof community.postCount === "number" && (
                <>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("posts")}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <strong className="text-[var(--md-sys-color-on-surface)] font-bold">
                      {formatCompactCount(community.postCount)}
                    </strong>
                    <span>gönderi</span>
                  </button>
                </>
              )}

              {community.owner?.username && (
                <>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span>Kurucu:</span>
                    <Link
                      to={`/profile/${community.owner.username}`}
                      className="font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] hover:underline"
                    >
                      @{community.owner.username}
                    </Link>
                  </span>
                </>
              )}

              {formattedCreatedDate && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline opacity-40">
                    ·
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{formattedCreatedDate}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ===================================================================
            3. SELECTIVE LIQUID GLASS NAVIGATION TABS (Gönderiler · Üyeler · Hakkında · Yönetim*)
           =================================================================== */}
        <div
          role="tablist"
          aria-label="Topluluk bölümleri"
          className="flex items-center gap-1 p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] overflow-x-auto no-scrollbar max-w-full sm:w-fit"
        >
          {(
            [
              { id: "posts", label: "Gönderiler", icon: FileText, count: typeof community.postCount === "number" ? community.postCount : null },
              { id: "members", label: "Üyeler", icon: Users, count: community.memberCount || 0 },
              { id: "about", label: "Hakkında", icon: Info, count: null },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active ? "true" : "false"}
                onClick={() => {
                  triggerHaptic("selection");
                  setActiveTab(tab.id);
                }}
                className={cn(
                  "h-9 px-3.5 sm:px-4 rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer",
                  active
                    ? "gs-selective-glass-tab text-[var(--md-sys-color-primary)] font-bold"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span className="text-[11px] opacity-75 tabular-nums">
                    {formatCompactCount(tab.count)}
                  </span>
                )}
              </button>
            );
          })}

          {isModerator && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setShowManageModal(true);
              }}
              aria-label="Topluluk yönetimi panelini aç"
              className="h-9 px-3.5 sm:px-4 rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Yönetim</span>
            </button>
          )}
        </div>

        {/* ===================================================================
            4. WORKSPACE GRID (PRIMARY STREAM + DESKTOP CONTEXTUAL INFO RAIL)
           =================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Column */}
          <div className="lg:col-span-8 min-w-0">
            {activeTab === "posts" ? (
              <div className="space-y-3.5">
                {isPrivateGated ? (
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-8 sm:p-10 text-center flex flex-col items-center space-y-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/12 text-amber-500 flex items-center justify-center">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 max-w-md">
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        Bu Özel Bir Topluluk
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                        Paylaşılan gönderileri ve tartışmaları görmek için katılma isteği gönderebilirsin. Yöneticiler onayladığında akış açılır.
                      </p>
                    </div>
                    {!community.hasPendingRequest && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleJoin}
                        isLoading={isJoining}
                        leftIcon={<UserPlus className="w-4 h-4" />}
                        className="rounded-full px-5"
                      >
                        İstek Gönder
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Inline Composer for Members */}
                    {isMember && (
                      <div
                        id="community-post-composer"
                        className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-3 sm:p-4"
                      >
                        <CreatePost
                          communityId={community.id}
                          onPostCreated={(newPost) => {
                            addItem(newPost);
                            setCommunity((prev: any) => ({
                              ...prev,
                              postCount: (prev?.postCount || 0) + 1,
                            }));
                          }}
                        />
                      </div>
                    )}

                    {loadingPosts ? (
                      <div className="space-y-3">
                        <SkeletonCard />
                        <SkeletonCard />
                      </div>
                    ) : postsError && posts.length === 0 ? (
                      <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-8 text-center space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto">
                          <AlertCircle className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)]">
                            Gönderiler yüklenemedi
                          </h3>
                          <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto">
                            {postsError}
                          </p>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                          onClick={loadInitial}
                          className="rounded-full px-5"
                        >
                          Tekrar Dene
                        </Button>
                      </div>
                    ) : posts.length > 0 ? (
                      <div className="flex flex-col gap-3">
                        {postsError && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-2 text-xs text-rose-500">
                            <span className="truncate">{postsError}</span>
                            <button
                              type="button"
                              onClick={loadMore}
                              className="font-bold underline shrink-0 cursor-pointer"
                            >
                              Tekrar Dene
                            </button>
                          </div>
                        )}
                        <InfiniteScroll
                          items={posts}
                          hasMore={hasMore}
                          isLoading={loadingMore}
                          onLoadMore={loadMore}
                          renderItem={(post) => (
                            <PostCard
                              key={post.id}
                              post={post}
                              onPostDeleted={(id) => {
                                setPosts((prev) => prev.filter((p) => p.id !== id));
                                setCommunity((prev: any) => ({
                                  ...prev,
                                  postCount: Math.max(0, (prev?.postCount || 1) - 1),
                                }));
                              }}
                            />
                          )}
                        />
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-8 sm:p-10 text-center space-y-2.5">
                        <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mx-auto">
                          <FileText className="w-5 h-5" />
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)]">
                          Henüz gönderi yok
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                          {isMember
                            ? "Bu toplulukta ilk paylaşımı yukarıdaki alandan sen yapabilirsin."
                            : "Topluluğa katılarak ilk sohbeti ve paylaşımı sen başlatabilirsin."}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : activeTab === "members" ? (
              <CommunityMembers
                communityId={community.id}
                isOwner={isOwner}
                isModerator={isModerator}
                currentUserId={user?.id || 0}
                onMemberCountChanged={(delta) => {
                  setCommunity((prev: any) => ({
                    ...prev,
                    memberCount: Math.max(0, (prev?.memberCount || 0) + delta),
                  }));
                }}
              />
            ) : (
              /* Dedicated About & Rules Tab (Clean Definition List — Zero Unnecessary Mini-Boxes) */
              <div className="space-y-3.5">
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-5 space-y-4">
                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-[15px]">
                    Topluluk Hakkında
                  </h3>

                  <p className="text-[13px] sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed whitespace-pre-wrap break-words">
                    {community.description ||
                      "Bu topluluk için henüz detaylı bir açıklama eklenmemiş."}
                  </p>

                  {/* Clean Structured Metadata List */}
                  <dl className="divide-y divide-[var(--lg-border)] pt-1 border-t border-[var(--lg-border)] text-xs sm:text-[13px]">
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[var(--md-sys-color-on-surface-variant)]">Kategori</dt>
                      <dd className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        {community.category || "Genel"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[var(--md-sys-color-on-surface-variant)]">Üye Sayısı</dt>
                      <dd className="font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                        {formatCompactCount(community.memberCount || 0)}
                      </dd>
                    </div>
                    {typeof community.postCount === "number" && (
                      <div className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-[var(--md-sys-color-on-surface-variant)]">Gönderi Sayısı</dt>
                        <dd className="font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {formatCompactCount(community.postCount)}
                        </dd>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <dt className="text-[var(--md-sys-color-on-surface-variant)]">Gizlilik Durumu</dt>
                      <dd className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        {community.isPrivate ? "Özel (Onaylı Katılım)" : "Herkese Açık"}
                      </dd>
                    </div>
                    {formattedCreatedDate && (
                      <div className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-[var(--md-sys-color-on-surface-variant)]">Oluşturulma Tarihi</dt>
                        <dd className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          {formattedCreatedDate}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {/* Founder Profile Row */}
                  {community.owner && (
                    <div className="pt-3 border-t border-[var(--lg-border)]">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                        Topluluk Kurucusu
                      </div>
                      <Link
                        to={`/profile/${community.owner.username}`}
                        className="flex items-center justify-between gap-3 p-2.5 -mx-2.5 rounded-xl [@media(hover:hover)]:hover:bg-[var(--md-sys-color-surface-container)] transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            url={community.owner.avatarUrl}
                            name={community.owner.displayName || community.owner.username}
                            size="sm"
                            className="w-10 h-10 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                              {community.owner.displayName || community.owner.username}
                            </div>
                            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                              @{community.owner.username}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0" />
                      </Link>
                    </div>
                  )}
                </div>

                {/* Rules Card */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-5 space-y-3">
                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-[15px]">
                    Topluluk Kuralları
                  </h3>

                  {parsedRules.length > 0 ? (
                    <ol className="divide-y divide-[var(--lg-border)]">
                      {parsedRules.map((rule: string, idx: number) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 py-3 first:pt-1 last:pb-0 text-[13px] sm:text-sm text-[var(--md-sys-color-on-surface)]"
                        >
                          <span className="w-6 h-6 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] font-bold text-xs flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed break-words">
                            {rule.replace(/^\d+[\.\)\-]\s*/, "")}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      Bu topluluk için özel kural listesi tanımlanmamış. Genç Sosyal genel topluluk ilkeleri geçerlidir.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Contextual Info Sidebar (Desktop lg+) */}
          <aside className="hidden lg:flex lg:col-span-4 flex-col gap-3.5 sticky top-[130px]">
            {/* Community Info Summary Card */}
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-4.5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                  Topluluk Bilgisi
                </h3>
                <Info className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              </div>

              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed break-words">
                {community.description || "Genç Sosyal çalışma ve üretim topluluğu."}
              </p>

              <dl className="space-y-2 pt-3 border-t border-[var(--lg-border)] text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--md-sys-color-on-surface-variant)]">Kategori</dt>
                  <dd className="font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                    {community.category || "Genel"}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--md-sys-color-on-surface-variant)]">Erişim</dt>
                  <dd className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    {community.isPrivate ? "Özel (Onaylı)" : "Herkese Açık"}
                  </dd>
                </div>

                {formattedCreatedDate && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--md-sys-color-on-surface-variant)]">Kuruluş</dt>
                    <dd className="font-semibold text-[var(--md-sys-color-on-surface)]">
                      {formattedCreatedDate}
                    </dd>
                  </div>
                )}
              </dl>

              {community.owner && (
                <div className="pt-3 border-t border-[var(--lg-border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                    Kurucu
                  </div>
                  <Link
                    to={`/profile/${community.owner.username}`}
                    className="flex items-center justify-between gap-2 p-2 -mx-2 rounded-xl hover:bg-[var(--md-sys-color-surface-container)] transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        url={community.owner.avatarUrl}
                        name={community.owner.displayName || community.owner.username}
                        size="sm"
                        className="w-8 h-8 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                          {community.owner.displayName || community.owner.username}
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                          @{community.owner.username}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                  </Link>
                </div>
              )}
            </div>

            {/* Community Rules Card */}
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-4.5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                  Topluluk Kuralları
                </h3>
                <BookOpen className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              </div>

              {parsedRules.length > 0 ? (
                <ol className="divide-y divide-[var(--lg-border)]">
                  {parsedRules.map((rule: string, idx: number) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 py-2.5 first:pt-0.5 last:pb-0 text-xs text-[var(--md-sys-color-on-surface)]"
                    >
                      <span className="font-bold text-[var(--md-sys-color-primary)] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="leading-relaxed break-words">
                        {rule.replace(/^\d+[\.\)\-]\s*/, "")}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Saygılı, yapıcı ve üretime odaklı iletişim kurun. Spam veya konu dışı paylaşımlardan kaçının.
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Community Management Modal */}
      {showManageModal && (
        <CommunityManagementModal
          isOpen={showManageModal}
          onClose={() => setShowManageModal(false)}
          community={community}
          currentUserId={user?.id || 0}
          onCommunityUpdated={(updated) => {
            setCommunity((prev: any) => ({ ...prev, ...updated }));
          }}
          onCommunityDeleted={() => {
            navigate("/communities");
          }}
        />
      )}

      {/* Report Community Dialog */}
      <ReportDialog
        isOpen={showReportDialog}
        onClose={() => setShowReportDialog(false)}
        targetType="community"
        targetId={community.id}
      />
    </div>
  );
}
