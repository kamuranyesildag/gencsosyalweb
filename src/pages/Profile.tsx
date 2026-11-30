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
import { IconButton } from "../components/ui/IconButton";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownDivider } from "../components/ui/Dropdown";
import { Skeleton, SkeletonCircle, SkeletonText, SkeletonList } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { toast } from "../components/ui/Toast";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useFollowStore } from "../context/useFollowStore";
import { usePagination } from "../hooks/usePagination";
import { useSEO } from "../hooks/useSEO";
import { getUserProjects, Project } from "../lib/projects";
import {
  hasActiveCustomization,
  getProfileCustomizationStyles,
  applySpecialTextTransform,
  isSafeHttpUrl,
} from "../lib/profileCustomization";
import { SocialPlatformIcon } from "../components/profile/ProfileLivePreview";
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
  Palette,
  RotateCcw,
  Rocket,
  ArrowUpRight
} from "lucide-react";
import { motion } from "motion/react";

export type ProfileTab = "posts" | "projects" | "followers" | "following" | "quiz";

export function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followStatus, setFollowStatus] = useState<"none"|"pending"|"accepted">("none");
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");

  const [showShare, setShowShare] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [quizStats, setQuizStats] = useState<any>(null);
  const [userProjects, setUserProjects] = useState<Project[]>([]);

  // Profile Customization states
  const [showOriginalBio, setShowOriginalBio] = useState(false);

  useSEO({
    allowIndexing: loading
      ? undefined
      : profile
      ? (profile.allowSearchEngineIndexing ?? true) && !profile.isPrivate
      : false,
    title: profile ? `${profile.displayName || profile.username} (@${profile.username}) | Genç Sosyal` : "Kullanıcı Profili | Genç Sosyal",
    description: profile?.bio 
      ? (profile.bio.length < 110 
          ? `${profile.bio}. ${profile.displayName || profile.username} profilini Genç Sosyal'de keşfedin, projelerini inceleyin.`
          : profile.bio.substring(0, 155))
      : (profile ? `${profile.displayName || profile.username} (@${profile.username}) üretici profilini Genç Sosyal'de keşfedin. Projelerini, paylaşımlarını ve topluluklarını inceleyin.` : "Genç Sosyal üretici profilini inceleyin, projelerini ve paylaşımlarını keşfedin."),
    canonicalPath: profile?.username ? `/profile/${profile.username}` : username ? `/profile/${username}` : undefined,
    ogImage: profile?.avatarUrl,
  });

  const postsQuery = usePagination(profile ? `/users/${profile.id}/posts` : "");
  const followersQuery = usePagination(profile ? `/users/${profile.id}/followers` : "");
  const followingQuery = usePagination(profile ? `/users/${profile.id}/following` : "");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setShowOriginalBio(false);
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

          // Fetch real user projects
          if (json.data?.id) {
            getUserProjects(json.data.id)
              .then((projs) => setUserProjects(Array.isArray(projs) ? projs : []))
              .catch(() => setUserProjects([]));
          }

          // Fetch real quiz stats
          fetch(`/api/v1/quiz/user/${username}/stats`)
            .then(r => r.json())
            .then(res => {
              if (res.success) setQuizStats(res.stats);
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

  const handleFollow = async () => {
    if (!isAuthenticated) return openModal();
    if (!profile || isFollowLoading) return;

    setIsFollowLoading(true);
    const nextState = followStatus === 'none' ? (profile.isPrivate ? 'pending' : 'accepted') : 'none';
    const wasFollowing = following;
    const wasFollowStatus = followStatus;

    setFollowStatus(nextState);
    setFollowing(nextState === 'accepted');
    useFollowStore.getState().setFollowing(profile.id, nextState === 'accepted');

    if (nextState === 'accepted' || wasFollowing) {
      setProfile((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          followersCount: Math.max(0, (prev.followersCount || 0) + (nextState === 'accepted' ? 1 : -1)),
        };
      });
    }

    try {
      const res = await fetchApi(`/users/${profile.id}/follow`, {
        method: nextState !== 'none' ? "POST" : "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error("Failed");
      } else {
        const isNowAccepted = json.data?.status ? json.data.status === 'accepted' : nextState === 'accepted';
        if (json.data && json.data.status) {
            setFollowStatus(json.data.status);
            setFollowing(isNowAccepted);
        }
        useFollowStore.getState().setFollowing(profile.id, isNowAccepted);
        toast.success(nextState === 'none' ? `İşlem iptal edildi` : json.data.message || `İşlem başarılı`);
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
      if (nextState === 'accepted' || wasFollowing) {
        setProfile((prev: any) => ({
          ...prev,
          followersCount: Math.max(0, (prev.followersCount || 0) + (nextState === 'accepted' ? -1 : 1)),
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
          navigate("/feed");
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

  // 1. Loading Skeleton State
  if (loading) {
    return (
      <div className="flex flex-col w-full min-h-screen bg-[var(--md-sys-color-surface)] transition-colors">
        <div className="sticky top-0 z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)]/50 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-3">
          <Skeleton variant="circular" className="w-10 h-10" />
          <div className="space-y-1.5 flex-1">
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-3 w-20 rounded-full" />
          </div>
        </div>
        <div className="mx-3 sm:mx-5 mt-3 rounded-[28px] overflow-hidden bg-[var(--md-sys-color-surface-container-low)]">
          <Skeleton variant="rectangular" className="h-36 sm:h-48 md:h-56 w-full" />
          <div className="px-4 sm:px-6 relative pb-6">
            <div className="flex justify-between items-end -mt-12 sm:-mt-16 mb-4">
              <div className="p-1.5 bg-[var(--md-sys-color-surface-container-low)] rounded-full">
                <SkeletonCircle className="w-20 h-20 sm:w-28 sm:h-28 md:w-32 md:h-32" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-10 w-28 rounded-full" />
              </div>
            </div>
            <div className="space-y-2 mt-2">
              <Skeleton className="h-6 w-48 rounded-full" />
              <Skeleton className="h-4 w-28 rounded-full" />
              <SkeletonText lines={2} className="mt-3 max-w-lg" />
            </div>
          </div>
        </div>
        <SkeletonList count={3} className="p-4" />
      </div>
    );
  }

  // 2. User Not Found State
  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center p-8 sm:p-16 min-h-[60vh] bg-[var(--md-sys-color-surface)] transition-colors">
        <EmptyState
          icon={<Users className="w-8 h-8" />}
          title="Kullanıcı Bulunamadı"
          description="Aradığınız profil mevcut değil, silinmiş veya kullanıcı adı değiştirilmiş olabilir."
          action={{
            label: "Akışa Dön",
            onClick: () => navigate("/"),
          }}
        />
      </div>
    );
  }

  const isMe = currentUser?.username === profile.username;
  const activeRawCustomization = profile.profileCustomization;
  const isCustomActive = hasActiveCustomization(profile.profileCustomization);
  const customStyles = getProfileCustomizationStyles(activeRawCustomization);
  const { config: customConfig } = customStyles;
  const effectiveCoverUrl = profile.coverUrl;
  const isCenteredLayout = isCustomActive && customConfig.headerLayout === "centered";
  const isEditorialLayout = isCustomActive && customConfig.headerLayout === "editorial";
  const validSocialLinks = (customConfig.socialLinks || []).filter((l) => isSafeHttpUrl(l.url));
  const hasFeaturedHighlight = Boolean(customConfig.featuredHighlight?.title?.trim());

  const displayNameText =
    isCustomActive && customConfig.applyTransformToDisplayName && !showOriginalBio
      ? applySpecialTextTransform(profile.displayName || profile.username, customConfig.textTransform)
      : profile.displayName || profile.username;

  const bioText =
    profile.bio && isCustomActive && customConfig.textTransform !== "none" && !showOriginalBio
      ? applySpecialTextTransform(profile.bio, customConfig.textTransform)
      : profile.bio;

  return (
    <div
      className="relative flex flex-col w-full min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] transition-colors"
      style={isCustomActive ? customStyles.pageContainerStyle : undefined}
    >
      {/* Background Pattern or Custom Image Readability Overlay (Scoped strictly to Profile Page) */}
      {isCustomActive && customStyles.patternOverlayStyle && (
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={customStyles.patternOverlayStyle}
        />
      )}
      {isCustomActive && customStyles.imageOverlayStyle && (
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={customStyles.imageOverlayStyle}
        />
      )}

      {/* STICKY LIQUID GLASS TOP APP BAR */}
      <header className="sticky top-0 z-30 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)]/50 h-[52px] sm:h-[60px] px-3 sm:px-6 flex items-center justify-between transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate("/");
            }}
            aria-label="Geri Dön"
            className="w-10 h-10 flex items-center justify-center -ml-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2]" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] truncate tracking-tight">
                {profile.displayName || profile.username}
              </h1>
              {profile.isVerified && (
                <VerifiedBadge
                  iconClassName="w-4 h-4 text-[var(--md-sys-color-primary)]"
                  targetUser={{ username: profile.username, isVerified: !!profile.isVerified }}
                />
              )}
            </div>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
              {profile.postsCount !== undefined ? `${profile.postsCount} gönderi` : `@${profile.username}`}
            </p>
          </div>
        </div>

        {/* Top Right Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {isMe && (
            <button
              type="button"
              onClick={() => navigate("/profile/customize")}
              aria-label="Profili Özelleştir"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] hover:brightness-95 transition-all active:scale-95 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Özelleştir</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowShare(true)}
            aria-label="Profili Paylaş"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] transition-all active:scale-95 cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <span className="hidden sm:inline">Paylaş</span>
          </button>

          {isMe && (
            <button
              type="button"
              onClick={() => navigate("/settings")}
              aria-label="Ayarlar"
              className="w-10 h-10 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] transition-all active:scale-95 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      <div className="relative z-10 flex flex-col flex-1">
        {/* MAIN PROFILE M3 HERO CARD */}
        <div
          className={
            isCustomActive
              ? "mx-3 sm:mx-5 mt-3 overflow-hidden transition-all"
              : "mx-3 sm:mx-5 mt-3.5 rounded-[28px] bg-[var(--md-sys-color-surface-container-low)] overflow-hidden transition-all"
          }
          style={isCustomActive ? customStyles.cardStyle : undefined}
        >
          {/* COVER IMAGE */}
          <div
            className={`relative ${
              isCustomActive && (customConfig.coverHeight === "compact" || customConfig.compactHeader)
                ? "h-24 sm:h-36"
                : isCustomActive && customConfig.coverHeight === "tall"
                ? "h-40 sm:h-64 md:h-72"
                : "h-32 sm:h-52 md:h-56"
            } w-full overflow-hidden shrink-0 group`}
            style={
              isCustomActive
                ? {
                    backgroundImage: `linear-gradient(135deg, ${customConfig.primaryAccent}, ${customConfig.secondaryAccent})`
                  }
                : undefined
            }
          >
            {effectiveCoverUrl ? (
              <img
                src={effectiveCoverUrl}
                alt="Kapak"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                style={{
                  objectPosition: isCustomActive ? customConfig.coverPosition : "center"
                }}
              />
            ) : !isCustomActive ? (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0B57D0] via-[#1B6EF3] to-[#0842A0] dark:from-[#062E6F] dark:via-[#0B3B8C] dark:to-[#13223D]">
                <div className="absolute -top-20 -right-12 w-72 h-72 bg-[#D3E3FD]/25 dark:bg-[#A8C7FA]/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-16 w-72 h-72 bg-[#7FCFFF]/20 dark:bg-[#004A77]/40 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:22px_22px]" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/30 to-transparent" />
              </div>
            ) : null}

            {isCustomActive && customConfig.coverOverlayOpacity > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundColor: `rgba(15, 23, 42, ${customConfig.coverOverlayOpacity / 100})`,
                }}
              />
            )}
          </div>

          {/* PROFILE INFO HEADER */}
          <div
            className={`relative ${
              isCustomActive
                ? customConfig.cardPadding === "compact"
                  ? "px-4 pb-4"
                  : customConfig.cardPadding === "spacious"
                  ? "px-6 sm:px-8 pb-7"
                  : "px-4 sm:px-6 pb-5"
                : "px-4 sm:px-6 pb-6"
            }`}
          >
            {/* Avatar and Main Actions Row */}
            <div
              className={
                isCenteredLayout
                  ? "flex flex-col items-center -mt-10 sm:-mt-16 mb-3 gap-2.5"
                  : isEditorialLayout
                  ? "flex justify-between items-center pt-4 mb-3 flex-wrap gap-2.5"
                  : "flex justify-between items-end -mt-10 sm:-mt-18 md:-mt-20 mb-3 flex-wrap gap-2.5"
              }
            >
              {/* Avatar with Custom Frame Support */}
              <div
                className={
                  isCustomActive
                    ? "p-1 bg-white/95 dark:bg-[#0B1329]/95 backdrop-blur-md shadow-xl shrink-0 z-10 border border-slate-200/60 dark:border-white/[0.12] transition-all overflow-hidden"
                    : "p-1.5 bg-[var(--md-sys-color-surface-container-low)] shrink-0 z-10 shadow-sm transition-all overflow-hidden"
                }
                style={
                  isCustomActive
                    ? customStyles.avatarFrameStyle
                    : { borderRadius: "9999px" }
                }
              >
                <Avatar
                  url={profile.avatarUrl}
                  name={profile.displayName || profile.username}
                  size="xl"
                  className={`w-[72px] h-[72px] sm:w-28 sm:h-28 md:w-32 md:h-32 bg-[var(--md-sys-color-surface-container)] ${
                    isCustomActive ? "rounded-[inherit]" : ""
                  }`}
                />
              </div>

              {/* Action Buttons (M3 Pill Set) */}
              <div className={`flex items-center flex-wrap gap-2 ${isCenteredLayout ? "justify-center" : "pt-2"}`}>
                {!isMe ? (
                  <>
                    <IconButton
                      aria-label="Mesaj Gönder"
                      variant="secondary"
                      size="md"
                      onClick={handleMessage}
                      className="w-10 h-10 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-0 hover:brightness-95"
                    >
                      <Mail className="w-4.5 h-4.5" />
                    </IconButton>

                    <button
                      type="button"
                      disabled={isFollowLoading}
                      onClick={handleFollow}
                      style={
                        isCustomActive && followStatus === "none"
                          ? customStyles.primaryButtonStyle
                          : undefined
                      }
                      className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-all cursor-pointer active:scale-[0.98] ${
                        followStatus !== "none"
                          ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] hover:bg-[var(--md-sys-color-error-container)] hover:text-[var(--md-sys-color-on-error-container)]"
                          : "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95 shadow-xs"
                      }`}
                    >
                      {followStatus === "accepted"
                        ? "Takip Ediliyor"
                        : followStatus === "pending"
                        ? "İstek Gönderildi"
                        : profile?.followsMe
                        ? "Sen de Takip Et"
                        : "Takip Et"}
                    </button>

                    {/* More Menu Dropdown */}
                    <Dropdown>
                      <DropdownTrigger>
                        <div
                          role="button"
                          aria-label="Daha fazla seçenek"
                          className="w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors"
                        >
                          <MoreHorizontal className="w-4.5 h-4.5" />
                        </div>
                      </DropdownTrigger>
                      <DropdownContent align="right" width="w-52">
                        <DropdownItem
                          icon={<Share2 className="w-4 h-4" />}
                          onClick={() => setShowShare(true)}
                        >
                          Profili Paylaş
                        </DropdownItem>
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
                      </DropdownContent>
                    </Dropdown>
                  </>
                ) : (
                  <div className="flex items-center flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      leftIcon={<Palette className="w-4 h-4" />}
                      onClick={() => navigate("/profile/customize")}
                      style={isCustomActive ? customStyles.primaryButtonStyle : undefined}
                    >
                      Profili Özelleştir
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      leftIcon={<Settings className="w-4 h-4" />}
                      onClick={() => navigate("/settings")}
                    >
                      Profili Düzenle
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      onClick={() => navigate("/bookmarks")}
                    >
                      Kaydedilenler
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* User Identity Details */}
            <div className={`mt-1 ${isCenteredLayout ? "text-center" : ""}`}>
              <div className={`flex items-center gap-1.5 flex-wrap ${isCenteredLayout ? "justify-center" : ""}`}>
                <h2
                  className="text-xl sm:text-2xl font-extrabold tracking-tight"
                  aria-label={profile.displayName || profile.username}
                  style={
                    isCustomActive
                      ? { fontFamily: customStyles.typographyStyle.fontFamily }
                      : undefined
                  }
                >
                  {displayNameText}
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
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 px-2 py-0.5 rounded-full select-none ml-1"
                    title="10 Ekim 2026 Yönetmeliği kapsamında ayrıştırılmış yüksek korumalı genç hesabı"
                  >
                    <Shield className="w-3 h-3 text-blue-500" />
                    <span>15-18 Genç</span>
                  </span>
                )}
                {profile.isPrivate && (
                  <span
                    className="inline-flex items-center gap-1 text-xs opacity-75 font-medium select-none ml-1"
                    title={isMe ? "Hesabınız gizli. Yalnızca takipçileriniz içeriklerinizi görebilir." : "Bu hesap gizlidir."}
                  >
                    <Lock className="w-3 h-3" />
                    <span>Gizli Hesap</span>
                  </span>
                )}
              </div>
              <p className="text-sm font-medium opacity-70">@{profile.username}</p>

              {isCustomActive && customConfig.statusText.trim() && (
                <p
                  className="text-sm font-semibold mt-1"
                  style={{ color: customConfig.primaryAccent }}
                >
                  {customConfig.statusText.trim()}
                </p>
              )}
            </div>

            {/* Badges */}
            <div className={`mt-2.5 ${isCenteredLayout ? "flex justify-center" : ""}`}>
              <UserBadges userId={profile.id} />
            </div>

            {/* Bio with Custom Typography & Reversible Special Text Transform */}
            {profile.bio && (
              <div className={`mt-3 space-y-1.5 ${isCenteredLayout ? "text-center max-w-xl mx-auto" : ""}`}>
                <div
                  aria-label={profile.bio}
                  style={isCustomActive ? customStyles.typographyStyle : undefined}
                  className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words"
                >
                  {isCustomActive && customConfig.textTransform !== "none" && !showOriginalBio ? (
                    <span>{bioText}</span>
                  ) : (
                    <RichText text={profile.bio} />
                  )}
                </div>
                {isCustomActive && customConfig.textTransform !== "none" && (
                  <button
                    type="button"
                    onClick={() => setShowOriginalBio((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold opacity-75 hover:opacity-100 underline cursor-pointer"
                    style={customStyles.linkStyle}
                  >
                    <RotateCcw className="w-3 h-3" />
                    {showOriginalBio ? "Özel Yazı Stiline Dön" : "Normal Metni Göster"}
                  </button>
                )}
              </div>
            )}

            {/* Meta Info Rows (Location, Website, Date) */}
            <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3.5 text-xs sm:text-[13px] opacity-80 font-medium ${isCenteredLayout ? "justify-center" : ""}`}>
              {profile.location && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 opacity-70 shrink-0" />
                  <span>{profile.location}</span>
                </div>
              )}

              {profile.website && (
                <div className="flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 opacity-70 shrink-0" />
                  <a
                    href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={isCustomActive ? customStyles.linkStyle : undefined}
                    className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    <span>{profile.website.replace(/^https?:\/\//, "")}</span>
                    <ExternalLink className="w-3 h-3 opacity-70" />
                  </a>
                </div>
              )}

              {(!isCustomActive || customConfig.showJoinDate) && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 opacity-70 shrink-0" />
                  <span>
                    {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
                      month: "long",
                      year: "numeric",
                    })}{" "}
                    katıldı
                  </span>
                </div>
              )}
            </div>

            {/* Custom Social Links */}
            {validSocialLinks.length > 0 && (
              <div className={`flex flex-wrap items-center gap-2 mt-3.5 ${isCenteredLayout ? "justify-center" : ""}`}>
                {validSocialLinks.map((link, idx) => (
                  <a
                    key={`${link.platform}-${idx}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={
                      isCustomActive
                        ? {
                            borderColor: customConfig.borderColor,
                            color: customStyles.linkStyle.color,
                          }
                        : undefined
                    }
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:opacity-85 transition-opacity"
                  >
                    <SocialPlatformIcon platform={link.platform} className="w-3.5 h-3.5 shrink-0" />
                    <span>{link.label?.trim() || link.platform}</span>
                  </a>
                ))}
              </div>
            )}

            {/* Featured Spotlight Card */}
            {hasFeaturedHighlight && (
              <div
                className={`mt-4 p-4 rounded-2xl border ${isCenteredLayout ? "text-left max-w-xl mx-auto" : ""}`}
                style={
                  isCustomActive
                    ? {
                        borderColor: customConfig.borderColor,
                        backgroundColor: customStyles.isDarkCard
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(15,23,42,0.03)",
                      }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <span
                      className="block text-[11px] font-semibold tracking-wide uppercase"
                      style={isCustomActive ? { color: customConfig.primaryAccent } : undefined}
                    >
                      Öne Çıkan
                    </span>
                    <h3 className="text-sm font-bold leading-snug">
                      {customConfig.featuredHighlight.title}
                    </h3>
                    {customConfig.featuredHighlight.subtitle && (
                      <p className="text-xs opacity-75 leading-relaxed">
                        {customConfig.featuredHighlight.subtitle}
                      </p>
                    )}
                  </div>
                  {isSafeHttpUrl(customConfig.featuredHighlight.url) && (
                    <a
                      href={customConfig.featuredHighlight.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={customConfig.featuredHighlight.title}
                      style={isCustomActive ? customStyles.linkStyle : undefined}
                      className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 transition-colors"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Stats Row (M3 Tonal Interactive Stat Chips) */}
            {(!isCustomActive || customConfig.showStats) && (
              <div className={`flex flex-wrap items-center gap-2 mt-4 text-sm tabular-nums ${isCenteredLayout ? "justify-center" : ""}`}>
                <button
                  type="button"
                  onClick={() => setActiveTab("posts")}
                  className={`inline-flex items-baseline gap-1.5 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                    isCustomActive
                      ? "hover:bg-black/5 dark:hover:bg-white/[0.06]"
                      : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-secondary-container)]"
                  }`}
                >
                  <span className="font-bold">
                    {profile.postsCount ?? 0}
                  </span>
                  <span className="opacity-75 text-xs">
                    Gönderi
                  </span>
                </button>

                {profile.projectsCount !== undefined && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("projects")}
                    className={`inline-flex items-baseline gap-1.5 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                      isCustomActive
                        ? "hover:bg-black/5 dark:hover:bg-white/[0.06]"
                        : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-secondary-container)]"
                    }`}
                  >
                    <span className="font-bold">
                      {profile.projectsCount}
                    </span>
                    <span className="opacity-75 text-xs">
                      Proje
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab("following")}
                  className={`inline-flex items-baseline gap-1.5 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                    isCustomActive
                      ? "hover:bg-black/5 dark:hover:bg-white/[0.06]"
                      : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-secondary-container)]"
                  }`}
                >
                  <span className="font-bold">
                    {profile.followingCount ?? 0}
                  </span>
                  <span className="opacity-75 text-xs">
                    Takip Edilen
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("followers")}
                  className={`inline-flex items-baseline gap-1.5 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                    isCustomActive
                      ? "hover:bg-black/5 dark:hover:bg-white/[0.06]"
                      : "bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-secondary-container)]"
                  }`}
                >
                  <span className="font-bold">
                    {profile.followersCount ?? 0}
                  </span>
                  <span className="opacity-75 text-xs">
                    Takipçi
                  </span>
                </button>
              </div>
            )}

            {/* Mutual Followers Display */}
            {profile.mutualFollowers && profile.mutualFollowers.length > 0 && (
              <div className="flex items-center gap-2.5 mt-4 pt-3.5 border-t border-[var(--md-sys-color-outline-variant)]/50">
                <div className="flex -space-x-2 shrink-0">
                  {profile.mutualFollowers.slice(0, 3).map((mf: any) => (
                    <Avatar
                      key={mf.id}
                      url={mf.avatarUrl}
                      name={mf.displayName || mf.username}
                      size="sm"
                      className="ring-2 ring-[var(--md-sys-color-surface-container-low)]"
                    />
                  ))}
                </div>
                <div className="text-xs opacity-80 font-medium leading-tight">
                  <span className="font-bold">
                    {profile.mutualFollowers[0].displayName || profile.mutualFollowers[0].username}
                  </span>
                  {profile.mutualFollowersCount > 1 && (
                    <span>
                      {" "}ve{" "}
                      <span className="font-bold">
                        {profile.mutualFollowersCount - 1} diğer takip ettiğin kişi
                      </span>
                    </span>
                  )}{" "}
                  takip ediyor
                </div>
              </div>
            )}
          </div>
        </div>

        {/* PRIVATE ACCOUNT LOCK OR PROFILE TABS */}
        {profile.isPrivate && !isMe && followStatus !== 'accepted' ? (
          <div className="my-10 sm:my-14 mx-3 sm:mx-5">
            <div className="m3-card p-8 sm:p-10 max-w-md mx-auto text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center">
                <Lock className="w-7 h-7 stroke-[2]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Bu Hesap Gizli
                </h3>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] font-medium max-w-xs mx-auto leading-relaxed">
                  {followStatus === 'pending'
                    ? "Takip isteğin iletildi. Hesap sahibi onayladığında gönderilerini ve projelerini görebileceksin."
                    : "Fotoğraflarını, videolarını ve projelerini görmek için bu hesabı takip et."}
                </p>
              </div>
              {followStatus === 'none' && (
                <div className="pt-2">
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
            {/* REAL QUIZ / YOUTH LEAGUE SUMMARY CARD */}
            {quizStats && quizStats.totalQuizes > 0 && (
              <div className="px-3 sm:px-5 pt-3.5 pb-1">
                <div
                  onClick={() => setActiveTab("quiz")}
                  style={isCustomActive ? customStyles.cardStyle : undefined}
                  className={
                    isCustomActive
                      ? "flex items-center justify-between gap-3 p-4 rounded-2xl transition-all cursor-pointer"
                      : "m3-card p-4 flex items-center justify-between gap-3 hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
                  }
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0"
                      style={isCustomActive ? customStyles.accentBadgeStyle : undefined}
                    >
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold truncate">
                        Genç Quiz Performansı
                      </div>
                      <div className="text-[11px] sm:text-xs font-medium opacity-75">
                        {quizStats.totalScore?.toLocaleString() || 0} Puan · {quizStats.wins || 0} Galibiyet · %{quizStats.accuracyRate || 0} Doğruluk
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PROFILE M3 PRIMARY TABS */}
            <div
              className={`sticky top-[60px] md:top-[124px] z-20 flex items-center px-2 sm:px-4 transition-colors mt-3 ${
                isCustomActive
                  ? "mx-3 sm:mx-5 rounded-2xl backdrop-blur-xl"
                  : "bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)]/50"
              }`}
              style={isCustomActive ? customStyles.cardStyle : undefined}
              role="tablist"
              aria-label="Profil Sekmeleri"
            >
              {(
                [
                  { id: "posts", label: "Paylaşımlar" },
                  { id: "projects", label: "Projeler" },
                  { id: "followers", label: "Takipçiler" },
                  { id: "following", label: "Takip Edilenler" },
                  { id: "quiz", label: "Genç Quiz" }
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
                    style={
                      isSelected && isCustomActive
                        ? { color: customConfig.primaryAccent }
                        : undefined
                    }
                    className={`relative flex-1 py-3.5 text-xs sm:text-sm font-semibold transition-colors text-center cursor-pointer whitespace-nowrap px-2 ${
                      isSelected
                        ? "text-[var(--md-sys-color-primary)]"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {isSelected && (
                      <motion.div
                        layoutId="profileActiveTabIndicator"
                        style={
                          isCustomActive
                            ? { backgroundColor: customConfig.primaryAccent }
                            : undefined
                        }
                        className="absolute bottom-0 inset-x-3 sm:inset-x-5 h-[3px] bg-[var(--md-sys-color-primary)] rounded-t-full"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB CONTENT STREAM */}
            <div className="flex-1 w-full pb-24">
              {/* 1. Posts Tab */}
              {activeTab === "posts" && (
                <div className="space-y-4">
                  {/* REAL USER PROJECTS SHOWCASE STRIP */}
                  {userProjects.length > 0 && (
                    <div className="px-3 sm:px-5 pt-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3
                          className={`text-base font-bold tracking-tight ${
                            isCustomActive && customStyles.isDarkSurface
                              ? "text-white"
                              : "text-[var(--md-sys-color-on-surface)]"
                          }`}
                        >
                          Projeler
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab("projects")}
                          style={isCustomActive ? customStyles.linkStyle : undefined}
                          className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                        >
                          Tümü ({userProjects.length})
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {userProjects.slice(0, 2).map((proj) => (
                          <div
                            key={proj.id}
                            onClick={() => navigate(`/projects/${proj.id}`)}
                            style={isCustomActive ? customStyles.cardStyle : undefined}
                            className={
                              isCustomActive
                                ? "rounded-2xl overflow-hidden transition-all cursor-pointer group"
                                : "m3-card overflow-hidden hover:shadow-[var(--md-elevation-2)] transition-all cursor-pointer group"
                            }
                          >
                            {proj.imageUrl ? (
                              <div className="h-28 sm:h-36 w-full overflow-hidden bg-[var(--md-sys-color-surface-container-high)]">
                                <img
                                  src={proj.imageUrl}
                                  alt={proj.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                            ) : (
                              <div className="h-24 w-full bg-[var(--md-sys-color-primary-container)]/50 flex items-center justify-center">
                                <Rocket className="w-6 h-6 text-[var(--md-sys-color-primary)] opacity-80" />
                              </div>
                            )}
                            <div className="p-3.5 space-y-1.5">
                              <h4 className="text-xs sm:text-sm font-bold line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                {proj.title}
                              </h4>
                              <span
                                style={isCustomActive ? customStyles.accentBadgeStyle : undefined}
                                className="inline-block px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-[10px] font-semibold"
                              >
                                {proj.category || proj.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {postsQuery.loading ? (
                    <SkeletonList count={3} className="p-4" />
                  ) : postsQuery.data.length > 0 ? (
                    <div className="px-3 sm:px-5 space-y-3.5 pt-3.5">
                      <InfiniteScroll
                        items={postsQuery.data}
                        hasMore={postsQuery.hasMore}
                        isLoading={postsQuery.loadingMore}
                        onLoadMore={postsQuery.loadMore}
                        renderItem={(post) => (
                          <div
                            key={post.id}
                            style={isCustomActive ? customStyles.cardStyle : undefined}
                            className="overflow-hidden mb-3.5 rounded-[24px]"
                          >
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
                  ) : (
                    <div className="px-4 py-10 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<FileText className="w-7 h-7" />}
                        title="Henüz Gönderi Yok"
                        description={
                          isMe
                            ? "Düşüncelerini, projelerini veya güncellemelerini toplulukla paylaşmak için yeni bir gönderi oluştur."
                            : "Bu kullanıcı henüz hiçbir gönderi paylaşmadı."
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
                </div>
              )}

              {/* 2. Projects Tab */}
              {activeTab === "projects" && profile && <ProfileProjects userId={profile.id} />}

              {/* 3. Followers / Following Tabs */}
              {(activeTab === "followers" || activeTab === "following") && (
                (activeTab === "followers" ? followersQuery : followingQuery).loading ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="m3-card flex items-center gap-3 p-4"
                      >
                        <SkeletonCircle size="md" />
                        <div className="space-y-1.5 flex-1">
                          <Skeleton className="h-4 w-36 rounded-full" />
                          <Skeleton className="h-3 w-20 rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (activeTab === "followers" ? followersQuery : followingQuery).data.length > 0 ? (
                  <div className="p-3 sm:p-5 space-y-2.5">
                    <InfiniteScroll
                      items={(activeTab === "followers" ? followersQuery : followingQuery).data}
                      hasMore={(activeTab === "followers" ? followersQuery : followingQuery).hasMore}
                      isLoading={(activeTab === "followers" ? followersQuery : followingQuery).loadingMore}
                      onLoadMore={(activeTab === "followers" ? followersQuery : followingQuery).loadMore}
                      renderItem={(u) => {
                        const user = u.follower || u.following || u;
                        return (
                          <Link
                            key={user.id}
                            to={`/profile/${user.username}`}
                            style={isCustomActive ? customStyles.cardStyle : undefined}
                            className={
                              isCustomActive
                                ? "flex items-center gap-3.5 p-4 transition-colors group rounded-2xl mb-2.5"
                                : "m3-card flex items-center gap-3.5 p-4 hover:bg-[var(--md-sys-color-surface-container)] transition-colors group mb-2.5"
                            }
                          >
                            <Avatar
                              url={user.avatarUrl}
                              name={user.displayName || user.username}
                              size="md"
                              className="ring-1 ring-[var(--md-sys-color-outline-variant)] shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate text-sm sm:text-base">
                                  {user.displayName || user.username}
                                </span>
                                {user.isVerified && (
                                  <VerifiedBadge
                                    iconClassName="w-4 h-4"
                                    withModal={false}
                                    targetUser={{ username: user.username, isVerified: !!user.isVerified }}
                                  />
                                )}
                              </div>
                              <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] truncate">
                                @{user.username}
                              </p>
                              {user.bio && (
                                <p className="text-xs opacity-80 truncate mt-0.5 line-clamp-1">
                                  {user.bio}
                                </p>
                              )}
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="shrink-0"
                            >
                              Profili Gör
                            </Button>
                          </Link>
                        );
                      }}
                    />
                  </div>
                ) : (
                  <div className="px-4 py-10 max-w-md mx-auto text-center">
                    <EmptyState
                      icon={activeTab === "followers" ? <Users className="w-7 h-7" /> : <UserCheck className="w-7 h-7" />}
                      title={activeTab === "followers" ? "Henüz Takipçi Yok" : "Takip Edilen Kimse Yok"}
                      description={
                        activeTab === "followers"
                          ? "Bu kullanıcının henüz takipçisi bulunmuyor."
                          : "Bu kullanıcı henüz kimseyi takip etmiyor."
                      }
                    />
                  </div>
                )
              )}

              {/* 4. Genç Quiz Tab */}
              {activeTab === "quiz" && (
                <div className="p-4 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 tracking-tight">
                        <Gamepad2 className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                        <span>Genç Quiz İstatistikleri</span>
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {profile.displayName || profile.username} kullanıcısının bilgi yarışması performansı.
                      </p>
                    </div>

                    {isMe && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => navigate("/quiz")}
                      >
                        Quiz Odalarına Git
                      </Button>
                    )}
                  </div>

                  {quizStats && quizStats.totalQuizes > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                      <div
                        style={isCustomActive ? customStyles.cardStyle : undefined}
                        className="m3-card p-4 text-center space-y-1"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">Katıldığı Quiz</span>
                        <p className="text-2xl font-extrabold text-[var(--md-sys-color-on-surface)]">{quizStats.totalQuizes}</p>
                      </div>

                      <div
                        style={isCustomActive ? customStyles.cardStyle : undefined}
                        className="m3-card p-4 text-center space-y-1"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">Kazandığı Quiz</span>
                        <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{quizStats.wins || 0}</p>
                      </div>

                      <div
                        style={isCustomActive ? customStyles.cardStyle : undefined}
                        className="m3-card p-4 text-center space-y-1"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">Toplam Puan</span>
                        <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">{quizStats.totalScore?.toLocaleString() || 0}</p>
                      </div>

                      <div
                        style={isCustomActive ? customStyles.cardStyle : undefined}
                        className="m3-card p-4 text-center space-y-1"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">Doğruluk Oranı</span>
                        <p className="text-2xl font-extrabold text-[var(--md-sys-color-primary)]">%{quizStats.accuracyRate || 0}</p>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={isCustomActive ? customStyles.cardStyle : undefined}
                      className="m3-card p-8 text-center space-y-3"
                    >
                      <div className="w-14 h-14 rounded-3xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] mx-auto flex items-center justify-center">
                        <Gamepad2 className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">Henüz Tamamlanan Quiz Yok</h4>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                          {isMe 
                            ? "Genç Quiz odalarına katılarak veya yeni bir oda kurarak yarışmaya başlayabilir ve ilk puanlarını kazanabilirsin!"
                            : "Bu kullanıcı henüz kayıtlı bir quiz yarışmasına katılmadı."}
                        </p>
                      </div>
                      {isMe && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate("/quiz")}
                        >
                          Quiz'e Başla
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

