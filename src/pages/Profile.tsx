import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { fetchApi } from "../lib/api";
import { PostCard } from "../components/PostCard";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { ProfileShareSheet } from "../components/ProfileShareSheet";
import { ReportDialog } from "../components/ReportDialog";
import { ProfileProjects } from "../components/ProfileProjects";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { RichText } from "../components/RichText";
import { UserBadges } from "../components/UserBadges";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownDivider,
} from "../components/ui/Dropdown";
import {
  Skeleton,
  SkeletonCircle,
  SkeletonText,
  SkeletonList,
} from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { toast } from "../components/ui/Toast";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useFollowStore } from "../context/useFollowStore";
import { useGencOneSheet } from "../context/useGencOneSheet";
import { usePagination } from "../hooks/usePagination";
import { useSEO } from "../hooks/useSEO";
import { getUserProjects, Project } from "../lib/projects";
import {
  ArrowLeft,
  Calendar,
  Link as LinkIcon,
  MapPin,
  Mail,
  Settings,
  Users,
  UserCheck,
  MoreHorizontal,
  AlertTriangle,
  Shield,
  Share2,
  FileText,
  ExternalLink,
  Lock,
  Gamepad2,
  Trophy,
  Rocket,
  Bookmark,
  ArrowUpRight,
  Grid3X3,
  List,
  Heart,
  MessageCircle,
  Play,
  Layers,
  Copy,
  Check,
  X,
  UserPlus,
  BarChart2,
  Plus,
} from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../lib/utils";

export type ProfileTab = "posts" | "projects" | "followers" | "following" | "quiz";
export type PostsViewMode = "grid" | "feed";

export function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followStatus, setFollowStatus] = useState<"none" | "pending" | "accepted">("none");
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [postsViewMode, setPostsViewMode] = useState<PostsViewMode>("grid");

  const [showShare, setShowShare] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [quizStats, setQuizStats] = useState<any>(null);
  const [userProjects, setUserProjects] = useState<Project[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pendingFollowRequests, setPendingFollowRequests] = useState<any[]>([]);
  const [processingReqId, setProcessingReqId] = useState<number | null>(null);

  useSEO({
    allowIndexing: loading
      ? undefined
      : profile
      ? (profile.allowSearchEngineIndexing ?? true) && !profile.isPrivate
      : false,
    title: profile
      ? `${profile.displayName || profile.username} (@${profile.username}) | Genç Sosyal`
      : "Kullanıcı Profili | Genç Sosyal",
    description: profile?.bio
      ? profile.bio.length < 110
        ? `${profile.bio}. ${profile.displayName || profile.username} profilini Genç Sosyal'de keşfedin, projelerini inceleyin.`
        : profile.bio.substring(0, 155)
      : profile
      ? `${profile.displayName || profile.username} (@${profile.username}) üretici profilini Genç Sosyal'de keşfedin. Projelerini, paylaşımlarını ve topluluklarını inceleyin.`
      : "Genç Sosyal üretici profilini inceleyin, projelerini ve paylaşımlarını keşfedin.",
    canonicalPath: profile?.username
      ? `/profile/${profile.username}`
      : username
      ? `/profile/${username}`
      : undefined,
    ogImage: profile?.avatarUrl,
  });

  const postsQuery = usePagination(profile ? `/users/${profile.id}/posts` : "");
  const followersQuery = usePagination(profile ? `/users/${profile.id}/followers` : "");
  const followingQuery = usePagination(profile ? `/users/${profile.id}/following` : "");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchApi(`/users/${username}`);
        const json = await res.json();
        if (json.success) {
          setProfile(json.data);
          setFollowing(json.data.isFollowing);
          setFollowStatus(json.data.followStatus || (json.data.isFollowing ? "accepted" : "none"));
          if (json.data?.id && (json.data.isFollowing || json.data.followStatus === "accepted")) {
            useFollowStore.getState().syncFromUser(json.data.id, true);
          }

          if (json.data?.id) {
            getUserProjects(json.data.id)
              .then((projs) => setUserProjects(Array.isArray(projs) ? projs : []))
              .catch(() => setUserProjects([]));
          }

          fetch(`/api/v1/quiz/user/${username}/stats`)
            .then((r) => r.json())
            .then((resData) => {
              if (resData.success) setQuizStats(resData.stats);
            })
            .catch(() => {});
        } else {
          setProfile(null);
        }
      } catch (e) {
        console.error(e);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [username]);

  useEffect(() => {
    if (profile) {
      if (activeTab === "posts") postsQuery.loadInitial();
      if (activeTab === "followers") followersQuery.loadInitial();
      if (activeTab === "following") followingQuery.loadInitial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, activeTab]);

  useEffect(() => {
    if (isAuthenticated && currentUser && profile && currentUser.id === profile.id) {
      fetchApi("/users/me/follow-requests")
        .then((r) => r.json())
        .then((json) => {
          if (json.success && Array.isArray(json.data)) {
            setPendingFollowRequests(json.data);
          }
        })
        .catch(() => {});
    } else {
      setPendingFollowRequests([]);
    }
  }, [isAuthenticated, currentUser, profile]);

  const handleAcceptFollowRequest = async (followerId: number) => {
    if (processingReqId === followerId) return;
    setProcessingReqId(followerId);
    try {
      const res = await fetchApi(`/users/me/follow-requests/${followerId}/accept`, {
        method: "POST",
      });
      if (res.ok) {
        setPendingFollowRequests((prev) => prev.filter((r) => r.id !== followerId));
        setProfile((prev: any) =>
          prev ? { ...prev, followersCount: (prev.followersCount || 0) + 1 } : prev
        );
        toast.success("Takip isteği onaylandı.");
      }
    } catch {
      toast.error("İstek onaylanamadı.");
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleRejectFollowRequest = async (followerId: number) => {
    if (processingReqId === followerId) return;
    setProcessingReqId(followerId);
    try {
      const res = await fetchApi(`/users/me/follow-requests/${followerId}/reject`, {
        method: "POST",
      });
      if (res.ok) {
        setPendingFollowRequests((prev) => prev.filter((r) => r.id !== followerId));
        toast.info("Takip isteği reddedildi.");
      }
    } catch {
      toast.error("İstek reddedilemedi.");
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleFollow = async () => {
    if (!isAuthenticated) return openModal();
    if (!profile || isFollowLoading) return;

    setIsFollowLoading(true);
    const nextState = followStatus === "none" ? (profile.isPrivate ? "pending" : "accepted") : "none";
    const wasFollowing = following;
    const wasFollowStatus = followStatus;

    setFollowStatus(nextState);
    setFollowing(nextState === "accepted");
    useFollowStore.getState().setFollowing(profile.id, nextState === "accepted");

    if (nextState === "accepted" || wasFollowing) {
      setProfile((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          followersCount: Math.max(0, (prev.followersCount || 0) + (nextState === "accepted" ? 1 : -1)),
        };
      });
    }

    try {
      const res = await fetchApi(`/users/${profile.id}/follow`, {
        method: nextState !== "none" ? "POST" : "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error("Failed");
      } else {
        const isNowAccepted = json.data?.status
          ? json.data.status === "accepted"
          : nextState === "accepted";
        if (json.data && json.data.status) {
          setFollowStatus(json.data.status);
          setFollowing(isNowAccepted);
        }
        useFollowStore.getState().setFollowing(profile.id, isNowAccepted);
        toast.success(nextState === "none" ? "Takip bırakıldı" : json.data.message || "Takip edildi");
        window.dispatchEvent(
          new CustomEvent("user_follow_toggled", {
            detail: { userId: profile.id, isFollowing: isNowAccepted },
          })
        );
      }
    } catch (e) {
      console.error(e);
      setFollowStatus(wasFollowStatus);
      setFollowing(wasFollowing);
      useFollowStore.getState().setFollowing(profile.id, wasFollowing);
      if (nextState === "accepted" || wasFollowing) {
        setProfile((prev: any) => ({
          ...prev,
          followersCount: Math.max(0, (prev.followersCount || 0) + (nextState === "accepted" ? -1 : 1)),
        }));
      }
      toast.error("İşlem gerçekleştirilemedi.");
    } finally {
      setIsFollowLoading(false);
    }
  };

  const handleBlock = async () => {
    if (!profile) return;
    if (
      await confirmDialog(
        "Kullanıcıyı Engelle",
        `@${profile.username} adlı kullanıcıyı engellemek istediğinize emin misiniz?`
      )
    ) {
      try {
        const res = await fetchApi(`/users/${profile.id}/block`, { method: "POST" });
        if (res.ok) {
          toast.success(`@${profile.username} engellendi.`);
          navigate("/");
        } else {
          toast.error("Engelleme işlemi başarısız oldu.");
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleMessage = async () => {
    if (!isAuthenticated) return openModal();
    if (!profile) return;
    try {
      const res = await fetchApi("/messages/conversations", {
        method: "POST",
        data: { targetUserId: profile.id },
      });
      const json = await res.json();
      if (json.success) {
        navigate(`/messages/${json.data.id}`);
      } else {
        toast.error("Sohbet başlatılamadı.");
      }
    } catch (e) {
      console.error(e);
      toast.error("Bağlantı hatası.");
    }
  };

  const handleCopyProfileLink = async () => {
    if (!profile) return;
    const url = `${window.location.origin}/profile/${profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Profil bağlantısı kopyalandı!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Bağlantı kopyalanamadı.");
    }
  };

  // 1. Loading Skeleton State
  if (loading) {
    return (
      <div className="flex flex-col w-full min-h-screen bg-transparent transition-colors">
        <div className="sticky top-0 z-20 liquid-glass-header h-[52px] px-4 flex items-center gap-3">
          <Skeleton variant="circular" className="w-9 h-9" />
          <div className="space-y-1.5 flex-1">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-3 w-20 rounded-md" />
          </div>
        </div>
        <div className="w-full max-w-3xl mx-auto px-3 sm:px-5 pt-4 space-y-5">
          <Skeleton variant="rectangular" className="h-40 sm:h-52 w-full rounded-3xl" />
          <div className="px-2">
            <div className="flex justify-between items-end -mt-14 mb-4">
              <SkeletonCircle className="w-24 h-24 sm:w-28 sm:h-28 ring-4 ring-[var(--md-sys-color-surface)]" />
              <Skeleton className="h-9 w-36 rounded-full" />
            </div>
            <div className="space-y-2 mt-2">
              <Skeleton className="h-6 w-48 rounded-md" />
              <Skeleton className="h-4 w-28 rounded-md" />
              <SkeletonText lines={2} className="mt-3 max-w-lg" />
            </div>
          </div>
          <SkeletonList count={3} className="mt-4" />
        </div>
      </div>
    );
  }

  // 2. User Not Found State
  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center p-8 sm:p-16 min-h-[70vh]">
        <EmptyState
          icon={<Users className="w-8 h-8" />}
          title="Kullanıcı Bulunamadı"
          description="Aradığınız profil mevcut değil, silinmiş veya kullanıcı adı değiştirilmiş olabilir."
          action={{
            label: "Ana Sayfaya Dön",
            onClick: () => navigate("/"),
          }}
        />
      </div>
    );
  }

  const isMe = currentUser?.username === profile.username;

  return (
    <div className="relative flex flex-col w-full min-h-screen bg-transparent text-[var(--md-sys-color-on-surface)] transition-colors">
      {/* COMPACT LOCAL TOP BAR (Global header is hidden on Profile) */}
      <header className="sticky top-0 z-30 liquid-glass-header h-[52px] px-3 sm:px-5 flex items-center justify-between transition-colors">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate("/");
            }}
            aria-label="Geri Dön"
            className="w-9 h-9 flex items-center justify-center -ml-1 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2]" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-[15px] sm:text-base font-bold text-[var(--md-sys-color-on-surface)] truncate tracking-tight">
                @{profile.username}
              </h1>
              {profile.isVerified && (
                <VerifiedBadge
                  iconClassName="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0"
                  targetUser={{ username: profile.username, isVerified: !!profile.isVerified }}
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isMe && (
            <button
              type="button"
              onClick={() => navigate("/create")}
              aria-label="Yeni Gönderi"
              title="Yeni Gönderi Oluştur"
              className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowShare(true)}
            aria-label="Profili Paylaş"
            title="Profili Paylaş"
            className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          {isMe && (
            <button
              type="button"
              onClick={() => navigate("/settings")}
              aria-label="Ayarlar"
              title="Hesap ve Profil Ayarları"
              className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* MAIN PROFILE CONTAINER */}
      <div className="w-full max-w-3xl mx-auto px-3 sm:px-5 pt-3.5 sm:pt-5 flex flex-col flex-1">
        {/* 1. MODERN ROUNDED COVER BANNER */}
        <section className="relative">
          <div className="relative h-40 sm:h-52 w-full rounded-3xl overflow-hidden bg-slate-900 border border-[var(--lg-border)] shadow-sm">
            {profile.coverUrl ? (
              <>
                <img
                  src={profile.coverUrl}
                  alt="Profil kapağı"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 via-black/10 to-transparent pointer-events-none" />
              </>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#102247] to-[#1d4ed8]">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(96,165,250,0.28),transparent_60%)]" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/35 to-transparent" />
              </div>
            )}

            {/* Subtle Top-Right Cover Action Menu */}
            <div className="absolute top-3 right-3 z-10">
              <Dropdown>
                <DropdownTrigger>
                  <div
                    role="button"
                    aria-label="Profil seçenekleri"
                    className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </div>
                </DropdownTrigger>
                <DropdownContent align="right" width="w-52">
                  <DropdownItem
                    icon={<Share2 className="w-4 h-4" />}
                    onClick={() => setShowShare(true)}
                  >
                    Profili Paylaş
                  </DropdownItem>
                  <DropdownItem
                    icon={<Copy className="w-4 h-4" />}
                    onClick={handleCopyProfileLink}
                  >
                    Bağlantıyı Kopyala
                  </DropdownItem>
                  {isMe ? (
                    <>
                      <DropdownDivider />
                      <DropdownItem
                        icon={<Settings className="w-4 h-4" />}
                        onClick={() => navigate("/settings?tab=profile")}
                      >
                        Profili Düzenle
                      </DropdownItem>
                    </>
                  ) : (
                    <>
                      <DropdownDivider />
                      <DropdownItem
                        icon={<Shield className="w-4 h-4" />}
                        onClick={handleBlock}
                      >
                        Kullanıcıyı Engelle
                      </DropdownItem>
                      <DropdownItem
                        icon={<AlertTriangle className="w-4 h-4" />}
                        isDanger
                        onClick={() => setShowReportDialog(true)}
                      >
                        Profili Bildir
                      </DropdownItem>
                    </>
                  )}
                </DropdownContent>
              </Dropdown>
            </div>
          </div>

          {/* 2. OVERLAPPING AVATAR & SINGLE-ROW ACTION BUTTONS */}
          <div className="px-2 sm:px-4">
            <div className="flex items-end justify-between gap-3 -mt-11 sm:-mt-14 mb-4">
              <div className="rounded-full p-1 bg-[var(--md-sys-color-surface)] ring-1 ring-[var(--lg-border)] shadow-md shrink-0 relative z-10">
                <Avatar
                  url={profile.avatarUrl}
                  name={profile.displayName || profile.username}
                  size="xl"
                  className="w-[82px] h-[82px] sm:w-[104px] sm:h-[104px] rounded-full bg-[var(--md-sys-color-surface-container)]"
                />
              </div>

              <div className="flex items-center gap-2 pt-3 flex-wrap justify-end">
                {!isMe ? (
                  <>
                    <button
                      type="button"
                      onClick={handleMessage}
                      aria-label="Mesaj Gönder"
                      className="h-9 px-3.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors active:scale-95 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Mesaj</span>
                    </button>

                    <button
                      type="button"
                      disabled={isFollowLoading}
                      onClick={handleFollow}
                      className={cn(
                        "h-9 px-5 rounded-full text-xs sm:text-[13px] font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60",
                        followStatus !== "none"
                          ? "border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-error-container)] hover:text-[var(--md-sys-color-on-error-container)] hover:border-transparent"
                          : "bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
                      )}
                    >
                      {followStatus === "accepted"
                        ? "Takipte"
                        : followStatus === "pending"
                        ? "İstek Gönderildi"
                        : profile?.followsMe
                        ? "Sen de Takip Et"
                        : "Takip Et"}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate("/notifications?tab=requests")}
                      title="Hesap ve Takip İstekleri"
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span>Hesap İstekleri</span>
                      {pendingFollowRequests.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums bg-[var(--md-sys-color-error)] text-white">
                          {pendingFollowRequests.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => useGencOneSheet.getState().openSheet("hub")}
                      title="Genç One Hesaplar Merkezi"
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/18 text-xs font-bold text-[var(--md-sys-color-primary)] transition-colors active:scale-95 cursor-pointer"
                    >
                      <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>Genç One</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/bookmarks")}
                      className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>Kaydedilenler</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/settings?tab=profile")}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--md-sys-color-on-surface)] text-[var(--md-sys-color-surface)] hover:opacity-90 text-xs font-semibold transition-opacity active:scale-95 cursor-pointer"
                    >
                      <span>Profili Düzenle</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 3. NAME, HANDLE, BIO & STRUCTURED METADATA */}
            <div className="space-y-2.5">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
                    {profile.displayName || profile.username}
                  </h2>
                  {profile.isVerified && (
                    <VerifiedBadge
                      iconClassName="w-5 h-5"
                      showCategoryPill={true}
                      targetUser={{
                        username: profile.username,
                        isVerified: !!profile.isVerified,
                        verificationCategory: profile.verificationCategory,
                        verifiedAt: profile.verifiedAt,
                      }}
                    />
                  )}
                  {profile.isMinor && (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400"
                      title="Yüksek korumalı genç hesabı"
                    >
                      · <Shield className="w-3.5 h-3.5" /> 15-18 Genç
                    </span>
                  )}
                  {profile.isPrivate && (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]"
                      title={
                        isMe
                          ? "Hesabınız gizli. Yalnızca takipçileriniz içeriklerinizi görebilir."
                          : "Bu hesap gizlidir."
                      }
                    >
                      · <Lock className="w-3.5 h-3.5" /> Gizli Hesap
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  @{profile.username}
                </p>
              </div>

              <UserBadges userId={profile.id} />

              {profile.bio && (
                <div className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface)] whitespace-pre-wrap break-words max-w-2xl">
                  <RichText text={profile.bio} />
                </div>
              )}

              {/* Clean Unboxed Meta Details */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] font-medium pt-0.5">
                {profile.location && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span>{profile.location}</span>
                  </div>
                )}

                {profile.website && (
                  <div className="flex items-center gap-1.5">
                    <LinkIcon className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <a
                      href={
                        profile.website.startsWith("http")
                          ? profile.website
                          : `https://${profile.website}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--md-sys-color-primary)] hover:underline inline-flex items-center gap-1 font-semibold"
                    >
                      <span>{profile.website.replace(/^https?:\/\//, "")}</span>
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span>
                    {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
                      month: "long",
                      year: "numeric",
                    })}{" "}
                    katıldı
                  </span>
                </div>
              </div>

              {/* 4. HORIZONTAL DIVIDER-SEPARATED STATS BAR */}
              <div className="grid grid-cols-3 sm:grid-cols-4 border-y border-[var(--lg-border)] py-3 mt-4 divide-x divide-[var(--lg-border)] text-center sm:text-left">
                <button
                  type="button"
                  onClick={() => setActiveTab("posts")}
                  className="px-2 sm:px-3 first:pl-0 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.postsCount ?? 0}
                  </div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Gönderi
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("followers")}
                  className="px-2 sm:px-4 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.followersCount ?? 0}
                  </div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Takipçi
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("following")}
                  className="px-2 sm:px-4 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.followingCount ?? 0}
                  </div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Takip Edilen
                  </div>
                </button>

                {profile.projectsCount !== undefined && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("projects")}
                    className="hidden sm:block px-4 group cursor-pointer"
                  >
                    <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {profile.projectsCount}
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      Proje
                    </div>
                  </button>
                )}
              </div>

              {/* Mutual Followers Line */}
              {profile.mutualFollowers && profile.mutualFollowers.length > 0 && (
                <div className="flex items-center gap-2.5 pt-2">
                  <div className="flex -space-x-2 shrink-0">
                    {profile.mutualFollowers.slice(0, 3).map((mf: any) => (
                      <Avatar
                        key={mf.id}
                        url={mf.avatarUrl}
                        name={mf.displayName || mf.username}
                        size="xs"
                        className="w-6 h-6 ring-2 ring-[var(--md-sys-color-surface)]"
                      />
                    ))}
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-tight">
                    <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                      {profile.mutualFollowers[0].displayName || profile.mutualFollowers[0].username}
                    </span>
                    {profile.mutualFollowersCount > 1 && (
                      <span>
                        {" "}ve{" "}
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          {profile.mutualFollowersCount - 1} diğer kişi
                        </span>
                      </span>
                    )}{" "}
                    takip ediyor
                  </p>
                </div>
              )}

              {/* Pending Account / Follow Requests Strip for Profile Owner */}
              {isMe && pendingFollowRequests.length > 0 && (
                <div className="mt-3 rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        Bekleyen Hesap &amp; Takip İstekleri ({pendingFollowRequests.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/notifications?tab=requests")}
                      className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0 cursor-pointer"
                    >
                      Tümünü Yönet →
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--lg-border)]">
                    {pendingFollowRequests.slice(0, 3).map((req) => (
                      <div
                        key={req.id}
                        className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3"
                      >
                        <div
                          onClick={() => navigate(`/profile/${req.username}`)}
                          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                        >
                          <Avatar
                            url={req.avatarUrl}
                            name={req.displayName || req.username}
                            size="sm"
                            className="w-8 h-8 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                              {req.displayName || req.username}
                            </div>
                            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                              @{req.username}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={processingReqId === req.id}
                            onClick={() => handleAcceptFollowRequest(req.id)}
                            className="h-7 px-3 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3 h-3" />
                            <span>Onayla</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingReqId === req.id}
                            onClick={() => handleRejectFollowRequest(req.id)}
                            className="h-7 px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3 h-3" />
                            <span>Reddet</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pending Account / Follow Requests Strip for Profile Owner */}
              {isMe && pendingFollowRequests.length > 0 && (
                <div className="mt-3 rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        Bekleyen Hesap &amp; Takip İstekleri ({pendingFollowRequests.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/notifications?tab=requests")}
                      className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0 cursor-pointer"
                    >
                      Tümünü Yönet →
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--lg-border)]">
                    {pendingFollowRequests.slice(0, 3).map((req) => (
                      <div
                        key={req.id}
                        className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3"
                      >
                        <div
                          onClick={() => navigate(`/profile/${req.username}`)}
                          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                        >
                          <Avatar
                            url={req.avatarUrl}
                            name={req.displayName || req.username}
                            size="sm"
                            className="w-8 h-8 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                              {req.displayName || req.username}
                            </div>
                            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                              @{req.username}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={processingReqId === req.id}
                            onClick={() => handleAcceptFollowRequest(req.id)}
                            className="h-7 px-3 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3 h-3" />
                            <span>Onayla</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingReqId === req.id}
                            onClick={() => handleRejectFollowRequest(req.id)}
                            className="h-7 px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3 h-3" />
                            <span>Reddet</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Owner Share / Invite Strip */}
              {isMe && (
                <div className="mt-3 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                      Profilini toplulukla paylaş
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                      Projelerini ve gönderilerini arkadaşlarına tek tıkla gönder
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyProfileLink}
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? "Kopyalandı" : "Bağlantıyı Kopyala"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* PRIVATE ACCOUNT LOCK OR TABS & CONTENT */}
        {profile.isPrivate && !isMe && followStatus !== "accepted" ? (
          <div className="my-8">
            <div className="m3-card p-8 sm:p-10 max-w-md mx-auto text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center">
                <Lock className="w-6 h-6 stroke-[1.9]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Bu Hesap Gizli
                </h3>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-xs mx-auto leading-relaxed">
                  {followStatus === "pending"
                    ? "Takip isteğin iletildi. Hesap sahibi onayladığında paylaşımlarını ve projelerini görebileceksin."
                    : "Gönderilerini ve projelerini görmek için bu hesabı takip et."}
                </p>
              </div>
              {followStatus === "none" && (
                <div className="pt-1">
                  <Button
                    variant="primary"
                    size="md"
                    isLoading={isFollowLoading}
                    onClick={handleFollow}
                  >
                    Takip İsteği Gönder
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* STICKY PROFILE TABS WITH GRID/FEED VIEW TOGGLE */}
            <div
              className="sticky top-[52px] z-20 mt-5 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--lg-border)] -mx-3 sm:-mx-5 px-3 sm:px-5 flex items-center justify-between gap-2"
              role="tablist"
              aria-label="Profil Sekmeleri"
            >
              <div className="flex items-center overflow-x-auto no-scrollbar flex-1">
                {(
                  [
                    { id: "posts", label: "Gönderiler" },
                    { id: "projects", label: "Projeler" },
                    { id: "followers", label: "Takipçiler" },
                    { id: "following", label: "Takip Edilenler" },
                    { id: "quiz", label: "Genç Quiz" },
                  ] as { id: ProfileTab; label: string }[]
                ).map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "relative py-3 text-[13px] font-semibold transition-colors text-center cursor-pointer whitespace-nowrap px-3.5 sm:px-4",
                        isSelected
                          ? "text-[var(--md-sys-color-on-surface)]"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      <span>{tab.label}</span>
                      {isSelected && (
                        <motion.div
                          layoutId="profileActiveTabIndicator"
                          className="absolute bottom-0 inset-x-3 h-[2px] bg-[var(--md-sys-color-primary)] rounded-full"
                          transition={{ type: "spring", stiffness: 460, damping: 36 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instagram-style Grid <-> Feed Switcher */}
              {activeTab === "posts" && (
                <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] shrink-0">
                  <button
                    type="button"
                    onClick={() => setPostsViewMode("grid")}
                    aria-label="Izgara Görünümü"
                    title="3 Sütunlu Izgara Görünümü"
                    className={cn(
                      "w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                      postsViewMode === "grid"
                        ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-xs"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <Grid3X3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostsViewMode("feed")}
                    aria-label="Akış Görünümü"
                    title="Liste Akış Görünümü"
                    className={cn(
                      "w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
                      postsViewMode === "feed"
                        ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-xs"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* TAB PANELS */}
            <div className="flex-1 w-full pt-4 pb-28">
              {/* 1. Posts Tab (Grid or Feed View) */}
              {activeTab === "posts" && (
                <div className="space-y-5">
                  {/* Optional Quiz Performance Strip if user has played */}
                  {quizStats && quizStats.totalQuizes > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("quiz")}
                      className="m3-card px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--md-sys-color-primary)]/40 transition-colors cursor-pointer text-left w-full"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                          <Trophy className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            Genç Quiz Performansı
                          </div>
                          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                            {quizStats.totalScore?.toLocaleString() || 0} Puan · {quizStats.wins || 0} Galibiyet · %{quizStats.accuracyRate || 0} Doğruluk
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                    </button>
                  )}

                  {postsQuery.loading ? (
                    postsViewMode === "grid" ? (
                      <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <Skeleton key={n} className="aspect-square w-full rounded-xl" />
                        ))}
                      </div>
                    ) : (
                      <SkeletonList count={3} />
                    )
                  ) : postsQuery.data.length > 0 ? (
                    postsViewMode === "grid" ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                          {postsQuery.data.map((post) => {
                            const mediaList = Array.isArray(post.media) ? post.media : [];
                            const firstMedia = mediaList[0];
                            const mediaUrl =
                              typeof firstMedia === "string"
                                ? firstMedia
                                : firstMedia?.url || firstMedia?.mediaUrl || "";
                            const mediaType =
                              typeof firstMedia === "string"
                                ? ""
                                : firstMedia?.type || firstMedia?.mediaType || "";
                            const isVideo =
                              mediaType.includes("video") ||
                              /\.(mp4|webm|ogg)$/i.test(mediaUrl);

                            return (
                              <Link
                                key={post.id}
                                to={`/post/${post.id}`}
                                className="group relative aspect-square overflow-hidden rounded-lg sm:rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              >
                                {mediaUrl ? (
                                  isVideo ? (
                                    <video
                                      src={mediaUrl}
                                      muted
                                      playsInline
                                      preload="metadata"
                                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                                    />
                                  ) : (
                                    <img
                                      src={mediaUrl}
                                      alt={post.content?.slice(0, 60) || "Gönderi görseli"}
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                                    />
                                  )
                                ) : (
                                  <div className="w-full h-full p-3 sm:p-4 flex flex-col justify-between bg-gradient-to-br from-slate-50 to-slate-100 dark:from-[#121824] dark:to-[#0c1018]">
                                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400">
                                      <span>
                                        {post.postType === "POLL" ? "Anket" : "Yazı"}
                                      </span>
                                      {post.postType === "POLL" && (
                                        <BarChart2 className="w-3.5 h-3.5 text-blue-500" />
                                      )}
                                    </div>
                                    <p className="text-[11px] sm:text-xs font-medium text-[var(--md-sys-color-on-surface)] line-clamp-4 leading-snug">
                                      {post.content || "Paylaşım"}
                                    </p>
                                    <span className="text-[10px] text-slate-400 truncate">
                                      @{profile.username}
                                    </span>
                                  </div>
                                )}

                                {/* Top-right media indicator */}
                                {isVideo ? (
                                  <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center">
                                    <Play className="w-3 h-3 fill-white" />
                                  </div>
                                ) : mediaList.length > 1 ? (
                                  <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center">
                                    <Layers className="w-3 h-3" />
                                  </div>
                                ) : null}

                                {/* Hover Engagement Overlay */}
                                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 text-white text-xs sm:text-sm font-bold tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <Heart className="w-4 h-4 fill-white" />
                                    {post.likeCount || 0}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <MessageCircle className="w-4 h-4 fill-white" />
                                    {post.commentCount || 0}
                                  </span>
                                </div>
                              </Link>
                            );
                          })}
                        </div>

                        {postsQuery.hasMore && (
                          <div className="flex justify-center pt-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={postsQuery.loadingMore}
                              onClick={postsQuery.loadMore}
                            >
                              Daha Fazla Yükle
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <InfiniteScroll
                          items={postsQuery.data}
                          hasMore={postsQuery.hasMore}
                          isLoading={postsQuery.loadingMore}
                          onLoadMore={postsQuery.loadMore}
                          renderItem={(post) => (
                            <div key={post.id} className="mb-3">
                              <PostCard
                                post={post.user ? post : { ...post, user: profile }}
                                onPostDeleted={(id) =>
                                  postsQuery.setData((prev) => prev.filter((p) => p.id !== id))
                                }
                              />
                            </div>
                          )}
                        />
                      </div>
                    )
                  ) : (
                    <div className="py-8 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<FileText className="w-7 h-7" />}
                        title="Henüz Gönderi Yok"
                        description={
                          isMe
                            ? "Düşüncelerini, projelerini veya güncellemelerini toplulukla paylaşmak için ilk gönderini oluştur."
                            : "Bu kullanıcı henüz bir gönderi paylaşmadı."
                        }
                        action={
                          isMe
                            ? {
                                label: "Gönderi Oluştur",
                                onClick: () => navigate("/create"),
                              }
                            : undefined
                        }
                      />
                    </div>
                  )}

                  {/* Pinned Projects Strip Below or Compact */}
                  {userProjects.length > 0 && (
                    <div className="pt-2">
                      <div className="flex items-center justify-between mb-2.5 px-0.5">
                        <h3 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                          Öne Çıkan Projeler
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab("projects")}
                          className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                        >
                          Tümü ({userProjects.length})
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {userProjects.slice(0, 2).map((proj) => (
                          <div
                            key={proj.id}
                            onClick={() => navigate(`/projects/${proj.id}`)}
                            className="m3-card overflow-hidden hover:border-[var(--md-sys-color-primary)]/40 transition-all cursor-pointer group"
                          >
                            {proj.imageUrl ? (
                              <div className="h-28 w-full overflow-hidden bg-[var(--md-sys-color-surface-container)]">
                                <img
                                  src={proj.imageUrl}
                                  alt={proj.title}
                                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                />
                              </div>
                            ) : (
                              <div className="h-20 w-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center">
                                <Rocket className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                              </div>
                            )}
                            <div className="p-3.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-xs sm:text-[13px] font-bold text-[var(--md-sys-color-on-surface)] line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                  {proj.title}
                                </h4>
                                <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                                  {proj.category || proj.status}
                                </span>
                              </div>
                              <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0 transition-colors" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. Projects Tab */}
              {activeTab === "projects" && profile && <ProfileProjects userId={profile.id} />}

              {/* 3. Followers / Following Tabs */}
              {(activeTab === "followers" || activeTab === "following") &&
                ((activeTab === "followers" ? followersQuery : followingQuery).loading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="m3-card flex items-center gap-3 p-3.5">
                        <SkeletonCircle size="md" />
                        <div className="space-y-1.5 flex-1">
                          <Skeleton className="h-4 w-36 rounded-md" />
                          <Skeleton className="h-3 w-20 rounded-md" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (activeTab === "followers" ? followersQuery : followingQuery).data.length > 0 ? (
                  <div className="space-y-2.5">
                    <InfiniteScroll
                      items={(activeTab === "followers" ? followersQuery : followingQuery).data}
                      hasMore={(activeTab === "followers" ? followersQuery : followingQuery).hasMore}
                      isLoading={
                        (activeTab === "followers" ? followersQuery : followingQuery).loadingMore
                      }
                      onLoadMore={
                        (activeTab === "followers" ? followersQuery : followingQuery).loadMore
                      }
                      renderItem={(u) => {
                        const userItem = u.follower || u.following || u;
                        return (
                          <Link
                            key={userItem.id}
                            to={`/profile/${userItem.username}`}
                            className="m3-card flex items-center gap-3.5 p-3.5 hover:border-[var(--md-sys-color-primary)]/40 transition-colors group mb-2.5"
                          >
                            <Avatar
                              url={userItem.avatarUrl}
                              name={userItem.displayName || userItem.username}
                              size="md"
                              className="shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate text-sm">
                                  {userItem.displayName || userItem.username}
                                </span>
                                {userItem.isVerified && (
                                  <VerifiedBadge
                                    iconClassName="w-3.5 h-3.5"
                                    withModal={false}
                                    targetUser={{
                                      username: userItem.username,
                                      isVerified: !!userItem.isVerified,
                                    }}
                                  />
                                )}
                              </div>
                              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                                @{userItem.username}
                              </p>
                              {userItem.bio && (
                                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                                  {userItem.bio}
                                </p>
                              )}
                            </div>
                            <span className="text-xs font-semibold text-[var(--md-sys-color-primary)] shrink-0">
                              Profili Gör
                            </span>
                          </Link>
                        );
                      }}
                    />
                  </div>
                ) : (
                  <div className="py-8 max-w-md mx-auto text-center">
                    <EmptyState
                      icon={
                        activeTab === "followers" ? (
                          <Users className="w-7 h-7" />
                        ) : (
                          <UserCheck className="w-7 h-7" />
                        )
                      }
                      title={
                        activeTab === "followers" ? "Henüz Takipçi Yok" : "Takip Edilen Kimse Yok"
                      }
                      description={
                        activeTab === "followers"
                          ? "Bu kullanıcının henüz takipçisi bulunmuyor."
                          : "Bu kullanıcı henüz kimseyi takip etmiyor."
                      }
                    />
                  </div>
                ))}

              {/* 4. Genç Quiz Tab */}
              {activeTab === "quiz" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 tracking-tight">
                        <Gamepad2 className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)]" />
                        <span>Genç Quiz İstatistikleri</span>
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {profile.displayName || profile.username} kullanıcısının bilgi yarışması performansı.
                      </p>
                    </div>

                    {isMe && (
                      <Button variant="primary" size="sm" onClick={() => navigate("/quiz")}>
                        Quiz Odalarına Git
                      </Button>
                    )}
                  </div>

                  {quizStats && quizStats.totalQuizes > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="m3-card p-4 text-center space-y-1">
                        <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Katıldığı
                        </span>
                        <p className="text-2xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                          {quizStats.totalQuizes}
                        </p>
                      </div>

                      <div className="m3-card p-4 text-center space-y-1">
                        <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Galibiyet
                        </span>
                        <p className="text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {quizStats.wins || 0}
                        </p>
                      </div>

                      <div className="m3-card p-4 text-center space-y-1">
                        <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Toplam Puan
                        </span>
                        <p className="text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                          {quizStats.totalScore?.toLocaleString() || 0}
                        </p>
                      </div>

                      <div className="m3-card p-4 text-center space-y-1">
                        <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Doğruluk
                        </span>
                        <p className="text-2xl font-extrabold tabular-nums text-[var(--md-sys-color-primary)]">
                          %{quizStats.accuracyRate || 0}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="m3-card p-8 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] mx-auto flex items-center justify-center">
                        <Gamepad2 className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                          Henüz Tamamlanan Quiz Yok
                        </h4>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                          {isMe
                            ? "Genç Quiz odalarına katılarak veya yeni bir oda kurarak yarışmaya başlayabilir ve ilk puanlarını kazanabilirsin."
                            : "Bu kullanıcı henüz kayıtlı bir quiz yarışmasına katılmadı."}
                        </p>
                      </div>
                      {isMe && (
                        <Button variant="primary" size="sm" onClick={() => navigate("/quiz")}>
                          Quiz&apos;e Başla
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* MODALS AND SHEETS */}
      <ProfileShareSheet
        isOpen={showShare}
        onClose={() => setShowShare(false)}
        profile={profile}
      />
      <ReportDialog
        isOpen={showReportDialog}
        onClose={() => setShowReportDialog(false)}
        targetType="user"
        targetId={profile.id}
      />
    </div>
  );
}
