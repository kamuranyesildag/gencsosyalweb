import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { fetchApi } from "../lib/api";
import { useSEO } from "../hooks/useSEO";
import {
  Users,
  ArrowLeft,
  MoreVertical,
  AlertTriangle,
  UserCheck,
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
  PenLine,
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
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "../components/ui/Dropdown";

export function CommunityDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const [community, setCommunity] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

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
    canonicalPath: community?.slug ? `/communities/${community.slug}` : slug ? `/communities/${slug}` : undefined,
    allowIndexing: loading
      ? undefined
      : community
      ? community.isPrivate !== true
      : notFound
      ? false
      : undefined,
    ogImage: community?.avatarUrl,
  });

  const loadCommunity = async () => {
    setNotFound(false);
    try {
      const res = await fetchApi(`/communities/${slug}`);
      if (res.status === 404) {
        setCommunity(null);
        setNotFound(true);
        return;
      }
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setNotFound(false);
        setCommunity(json.data);
      } else if (json?.error?.code === "NOT_FOUND") {
        setCommunity(null);
        setNotFound(true);
      } else {
        setCommunity(null);
      }
    } catch (e) {
      console.error(e);
      setCommunity(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommunity();
  }, [slug]);

  useEffect(() => {
    if (community && (!community.isPrivate || community.isMember)) {
      loadInitial();
    }
  }, [community?.id, community?.isMember, community?.isPrivate, loadInitial]);

  const handleJoin = async () => {
    if (!isAuthenticated) return openModal();
    setIsJoining(true);
    try {
      const res = await fetchApi(`/communities/${community.id}/join`, {
        method: "POST",
      });
      const json = await res.json();
      if (json.success) {
        if (json.data?.status === "PENDING") {
          setCommunity((prev: any) => ({ ...prev, hasPendingRequest: true }));
          toast.success("Katılım isteğiniz topluluk yöneticilerine iletildi.");
        } else {
          setCommunity((prev: any) => ({
            ...prev,
            isMember: true,
            role: "MEMBER",
            memberCount: (prev.memberCount || 0) + 1,
          }));
          toast.success("Topluluğa katıldınız!");
        }
      } else {
        toast.error(json.error?.message || "İşlem başarısız.");
      }
    } catch (e) {
      toast.error("Bir hata oluştu.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeave = async () => {
    if (!isAuthenticated) return openModal();

    if (community.ownerId === user?.id) {
      toast.error(
        "Topluluk kurucusu topluluktan ayrılamaz. Sahipliği devredin veya topluluğu silin."
      );
      return;
    }

    if (
      !(await confirmDialog(
        "Topluluktan Ayrıl",
        "Topluluktan ayrılmak istediğinize emin misiniz?"
      ))
    ) {
      return;
    }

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
        toast.success("Topluluktan ayrıldınız.");
      } else {
        toast.error(json.error?.message || "Ayrılma işlemi başarısız.");
      }
    } catch (e) {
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

  if (loading) {
    return (
      <div className="flex flex-col h-full w-full max-w-5xl mx-auto min-h-screen bg-transparent p-6 space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!community) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center min-h-[60vh] bg-[var(--md-sys-color-surface)]">
        <EmptyState
          icon={<Users className="w-7 h-7" />}
          title="Topluluk Bulunamadı"
          description="Aradığınız topluluk mevcut değil veya silinmiş olabilir."
          action={{
            label: "Topluluklara Dön",
            onClick: () => navigate("/communities"),
          }}
        />
      </div>
    );
  }

  const isOwner = Boolean(
    (user && user.id != null && community.ownerId != null && Number(user.id) === Number(community.ownerId)) ||
      community.role === "OWNER"
  );
  const isModerator =
    isOwner || ["admin", "OWNER", "MODERATOR"].includes(community.role);
  const isMember = Boolean(community.isMember);
  const isPrivateGated = Boolean(community.isPrivate) && !isMember;

  const formattedCreatedDate = community.createdAt
    ? new Date(community.createdAt).toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const parsedRules = community.rules
    ? String(community.rules)
        .split(/\r?\n/)
        .map((line: string) => line.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="flex flex-col h-full w-full max-w-5xl mx-auto min-h-screen bg-[var(--md-sys-color-surface)] transition-colors">
      {/* Sticky M3 Top Header */}
      <header className="sticky top-0 md:top-[64px] z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/communities")}
            aria-label="Topluluklara Dön"
            className="w-10 h-10 flex items-center justify-center -ml-1 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4.5 h-4.5 stroke-[2]" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
              {community.name}
            </h1>
            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
              c/{community.slug} · {community.category || "Genel"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isModerator && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={
                <ShieldCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              }
              onClick={() => setShowManageModal(true)}
              className="rounded-full font-semibold"
            >
              Yönetim Merkezi
            </Button>
          )}

          <button
            type="button"
            onClick={handleShare}
            aria-label="Topluluğu Paylaş"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* More Menu */}
          <Dropdown>
            <DropdownTrigger>
              <button
                type="button"
                aria-label="Diğer Seçenekler"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer"
              >
                <MoreVertical className="w-4.5 h-4.5" />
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

              <DropdownItem
                icon={<Share2 className="w-4 h-4" />}
                onClick={handleShare}
              >
                Paylaş
              </DropdownItem>

              <DropdownItem
                icon={<Copy className="w-4 h-4" />}
                onClick={handleCopyLink}
              >
                Bağlantıyı Kopyala
              </DropdownItem>

              {isMember && !isOwner && (
                <DropdownItem
                  icon={<LogOut className="w-4 h-4 text-rose-600" />}
                  onClick={handleLeave}
                  className="text-rose-600 font-semibold"
                >
                  Topluluktan Ayrıl
                </DropdownItem>
              )}

              {isOwner && (
                <>
                  <DropdownItem
                    icon={<Crown className="w-4 h-4 text-amber-600" />}
                    onClick={() => setShowManageModal(true)}
                    className="text-amber-600"
                  >
                    Sahipliği Devret
                  </DropdownItem>
                  <DropdownItem
                    icon={<Trash2 className="w-4 h-4 text-rose-600" />}
                    onClick={() => setShowManageModal(true)}
                    className="text-rose-600 font-semibold"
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

      {/* Editorial Community Hero Header */}
      <section className="bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] transition-colors">
        {/* Cover Banner */}
        {community.coverUrl ? (
          <div className="h-32 sm:h-44 w-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden border-b border-[var(--md-sys-color-outline-variant)]">
            <img
              src={community.coverUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="h-20 sm:h-28 w-full bg-gradient-to-r from-[#0B57D0] via-[#1B6EF3] to-[#0842A0] dark:from-[#0842A0] dark:via-[#1450B0] dark:to-[#062E6F]" />
        )}

        <div className="px-4 sm:px-6 pb-5">
          {/* Identity Lockup + Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-9 sm:-mt-10 mb-4">
            <div className="flex items-end gap-4 min-w-0">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-3xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-4 border-[var(--md-sys-color-surface-container-low)] flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-2xl">
                {community.avatarUrl ? (
                  <img
                    src={community.avatarUrl}
                    alt={community.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>
                    {(community.name || "T").trim().charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0 pb-0.5">
                <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
                  {community.name}
                </h2>

                <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    c/{community.slug}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{community.category || "Genel"}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    {community.isPrivate ? (
                      <>
                        <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          Özel Topluluk
                        </span>
                      </>
                    ) : (
                      <>
                        <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Herkese Açık</span>
                      </>
                    )}
                  </span>

                  {community.role && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-primary)]">
                        {isOwner ? (
                          <>
                            <Crown className="w-3 h-3 text-amber-500" />
                            <span>Kurucu</span>
                          </>
                        ) : isModerator ? (
                          <>
                            <Shield className="w-3 h-3" />
                            <span>Yönetici</span>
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

            {/* Primary Membership Action */}
            <div className="flex items-center gap-2 self-start sm:self-end">
              {isMember ? (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<UserCheck className="w-4 h-4 text-emerald-600" />}
                  onClick={() => {
                    if (isOwner) {
                      setShowManageModal(true);
                    } else {
                      handleLeave();
                    }
                  }}
                  isLoading={isJoining}
                  className="rounded-full font-semibold"
                >
                  {isOwner ? "Kurucu (Yönet)" : "Üyesiniz · Ayrıl"}
                </Button>
              ) : community.isPrivate ? (
                community.hasPendingRequest ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled
                    leftIcon={<Clock className="w-4 h-4 text-amber-500" />}
                    className="rounded-full font-semibold opacity-85"
                  >
                    Onay Bekliyor
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<UserPlus className="w-4 h-4" />}
                    onClick={handleJoin}
                    isLoading={isJoining}
                    className="rounded-full font-semibold"
                  >
                    Katılım İsteği Gönder
                  </Button>
                )
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<UserPlus className="w-4 h-4" />}
                  onClick={handleJoin}
                  isLoading={isJoining}
                  className="rounded-full font-semibold"
                >
                  Topluluğa Katıl
                </Button>
              )}
            </div>
          </div>

          {/* Description */}
          {community.description && (
            <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-3xl leading-relaxed mb-4">
              {community.description}
            </p>
          )}

          {/* Tabular Metrics & Founder Row */}
          <div className="flex items-center gap-3 flex-wrap text-xs text-[var(--md-sys-color-on-surface-variant)] pt-3 border-t border-[var(--md-sys-color-outline-variant)] tabular-nums">
            <button
              type="button"
              onClick={() => setActiveTab("members")}
              className="inline-flex items-center gap-1.5 hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                {community.memberCount || 0}
              </span>
              <span>üye</span>
            </button>

            <span aria-hidden="true">·</span>

            <button
              type="button"
              onClick={() => setActiveTab("posts")}
              className="inline-flex items-center gap-1.5 hover:text-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                {community.postCount || 0}
              </span>
              <span>gönderi</span>
            </button>

            {community.owner?.username && (
              <>
                <span aria-hidden="true">·</span>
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
                <span aria-hidden="true" className="hidden sm:inline">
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

        {/* M3 Primary Tabs */}
        <div className="flex items-center gap-1 px-4 sm:px-6 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className={`relative flex items-center gap-2 py-3.5 px-4 text-xs sm:text-sm font-semibold transition-colors shrink-0 cursor-pointer ${
              activeTab === "posts"
                ? "text-[var(--md-sys-color-primary)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Gönderiler</span>
            {activeTab === "posts" && (
              <span className="absolute bottom-0 inset-x-4 h-[3px] rounded-t-full bg-[var(--md-sys-color-primary)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={`relative flex items-center gap-2 py-3.5 px-4 text-xs sm:text-sm font-semibold transition-colors shrink-0 cursor-pointer tabular-nums ${
              activeTab === "members"
                ? "text-[var(--md-sys-color-primary)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Üyeler ({community.memberCount || 0})</span>
            {activeTab === "members" && (
              <span className="absolute bottom-0 inset-x-4 h-[3px] rounded-t-full bg-[var(--md-sys-color-primary)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("about")}
            className={`relative flex items-center gap-2 py-3.5 px-4 text-xs sm:text-sm font-semibold transition-colors shrink-0 cursor-pointer ${
              activeTab === "about"
                ? "text-[var(--md-sys-color-primary)]"
                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Hakkında & Kurallar</span>
            {activeTab === "about" && (
              <span className="absolute bottom-0 inset-x-4 h-[3px] rounded-t-full bg-[var(--md-sys-color-primary)]" />
            )}
          </button>
        </div>
      </section>

      {/* Main Workspace: 2-Column on Desktop */}
      <div className="flex-1 p-4 sm:p-6 pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column */}
          <div className="lg:col-span-8 min-w-0">
            {activeTab === "posts" ? (
              <div className="space-y-4">
                {isPrivateGated ? (
                  <div className="m3-card p-8 sm:p-12 rounded-[28px] text-center flex flex-col items-center justify-center space-y-4">
                    <div className="w-14 h-14 rounded-3xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <Lock className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5 max-w-md">
                      <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                        Bu Özel Bir Topluluktur
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                        Paylaşılan gönderileri, tartışmaları ve çalışmaları görüntülemek için katılım isteği gönderin. Yöneticiler onayladığında topluluk akışına erişebilirsiniz.
                      </p>
                    </div>
                    {!community.hasPendingRequest && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleJoin}
                        isLoading={isJoining}
                        leftIcon={<UserPlus className="w-4 h-4" />}
                        className="rounded-full font-semibold"
                      >
                        Katılım İsteği Gönder
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* MOBILE/INLINE RULES & MANAGERS CARDS */}
                    {(parsedRules.length > 0 || community.owner) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden">
                        {parsedRules.length > 0 && (
                          <div className="m3-card p-4 rounded-[24px] space-y-2.5">
                            <h4 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                              Topluluk Kuralları
                            </h4>
                            <ol className="space-y-2 text-xs text-[var(--md-sys-color-on-surface)]">
                              {parsedRules.slice(0, 3).map((rule: string, idx: number) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <span className="w-5 h-5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-bold text-[11px] flex items-center justify-center shrink-0">
                                    {idx + 1}
                                  </span>
                                  <span className="leading-snug">
                                    {rule.replace(/^\d+[\.\)\-]\s*/, "")}
                                  </span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {community.owner && (
                          <div className="m3-card p-4 rounded-[24px] space-y-3">
                            <h4 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
                              Yöneticiler
                            </h4>
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <Link
                                  to={`/profile/${community.owner.username}`}
                                  className="flex items-center gap-2.5 min-w-0"
                                >
                                  <Avatar
                                    url={community.owner.avatarUrl}
                                    name={community.owner.displayName || community.owner.username}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                      {community.owner.displayName || community.owner.username}
                                    </div>
                                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                                      Kurucu
                                    </div>
                                  </div>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/profile/${community.owner.username}`)}
                                  className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)] cursor-pointer shrink-0"
                                >
                                  Profili Gör
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Post Composer for Community Members */}
                    {community.isMember && (
                      <div id="community-post-composer" className="m3-card rounded-[24px] p-3 sm:p-4">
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

                    {/* M3 Extended FAB */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!isAuthenticated) {
                          openModal();
                          return;
                        }
                        const el = document.getElementById("community-post-composer");
                        if (el) {
                          el.scrollIntoView({ behavior: "smooth" });
                        } else {
                          navigate("/create");
                        }
                      }}
                      className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-30 inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:brightness-95 dark:hover:brightness-110 font-semibold text-sm shadow-lg transition-all cursor-pointer active:scale-95"
                    >
                      <PenLine className="w-4 h-4" />
                      <span>Paylaş</span>
                    </button>

                    {loadingPosts ? (
                      <div className="space-y-4">
                        <SkeletonCard />
                        <SkeletonCard />
                      </div>
                    ) : posts.length > 0 ? (
                      <div className="flex flex-col gap-3.5">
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
                      <EmptyState
                        icon={<FileText className="w-7 h-7" />}
                        title="Henüz Gönderi Yok"
                        description={
                          isMember
                            ? "Bu toplulukta henüz bir paylaşım yapılmadı. İlk gönderiyi yukarıdaki alandan siz paylaşın!"
                            : "Bu toplulukta henüz bir paylaşım yapılmadı. Katılarak ilk tartışmayı başlatabilirsiniz."
                        }
                      />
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
              <div className="space-y-4">
                <div className="m3-card p-5 sm:p-6 rounded-[24px] space-y-3">
                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base flex items-center gap-2">
                    <Info className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)]" />
                    <span>Topluluk Hakkında</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed whitespace-pre-wrap">
                    {community.description || "Bu topluluk için henüz detaylı bir açıklama eklenmemiş."}
                  </p>
                </div>

                <div className="m3-card p-5 sm:p-6 rounded-[24px] space-y-3">
                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base flex items-center gap-2">
                    <BookOpen className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)]" />
                    <span>Topluluk Kuralları</span>
                  </h3>
                  {parsedRules.length > 0 ? (
                    <ol className="space-y-2.5 text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]">
                      {parsedRules.map((rule: string, idx: number) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]/60 last:border-0 last:pb-0"
                        >
                          <span className="font-bold text-[var(--md-sys-color-primary)] tabular-nums shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="leading-relaxed">
                            {rule.replace(/^\d+[\.\)\-]\s*/, "")}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)]">
                      Bu topluluk için özel kural listesi tanımlanmamış. Genç Sosyal genel topluluk ilkeleri geçerlidir.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Contextual Sidebar (Desktop) */}
          <aside className="hidden lg:flex lg:col-span-4 flex-col gap-4 sticky top-[132px]">
            {/* About Card */}
            <div className="m3-card p-5 rounded-[24px] space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Topluluk Bilgisi
              </h3>

              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                {community.description || "Genç Sosyal çalışma ve üretim topluluğu."}
              </p>

              <div className="space-y-2.5 pt-3 border-t border-[var(--md-sys-color-outline-variant)] text-xs">
                <div className="flex items-center justify-between text-[var(--md-sys-color-on-surface-variant)]">
                  <span>Kategori</span>
                  <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    {community.category || "Genel"}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[var(--md-sys-color-on-surface-variant)]">
                  <span>Erişim</span>
                  <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    {community.isPrivate ? "Özel (Onaylı)" : "Herkese Açık"}
                  </span>
                </div>

                {formattedCreatedDate && (
                  <div className="flex items-center justify-between text-[var(--md-sys-color-on-surface-variant)]">
                    <span>Kuruluş</span>
                    <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                      {formattedCreatedDate}
                    </span>
                  </div>
                )}
              </div>

              {community.owner && (
                <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                    Topluluk Kurucusu
                  </div>
                  <Link
                    to={`/profile/${community.owner.username}`}
                    className="flex items-center gap-2.5 p-2 -mx-2 rounded-2xl hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
                  >
                    <Avatar
                      url={community.owner.avatarUrl}
                      name={community.owner.displayName || community.owner.username}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {community.owner.displayName || community.owner.username}
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        @{community.owner.username}
                      </div>
                    </div>
                  </Link>
                </div>
              )}
            </div>

            {/* Rules Card */}
            <div className="m3-card p-5 rounded-[24px] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                  Topluluk Kuralları
                </h3>
                <BookOpen className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
              </div>

              {parsedRules.length > 0 ? (
                <ol className="space-y-2 text-xs text-[var(--md-sys-color-on-surface)]">
                  {parsedRules.map((rule: string, idx: number) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]/60 last:border-0 last:pb-0"
                    >
                      <span className="font-bold text-[var(--md-sys-color-primary)] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="leading-relaxed">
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
