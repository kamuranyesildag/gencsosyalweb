import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { fetchApi } from "../lib/api";
import { PostCard } from "../components/PostCard";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { ProfileShareSheet } from "../components/ProfileShareSheet";
import { ProfileQuickEditSheet } from "../components/ProfileQuickEditSheet";
import { ReportDialog } from "../components/ReportDialog";
import { ProfileProjects } from "../components/ProfileProjects";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { RichText } from "../components/RichText";
import { UserBadges } from "../components/UserBadges";
import {
  StoryViewer,
  type Story,
  type UserStories,
  type StoryOriginRect,
} from "../components/StoryViewer";
import {
  HighlightModal,
  type StoryHighlight,
} from "../components/stories/HighlightModal";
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
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { unlockStoryAudio } from "../lib/storyAudio";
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
  Camera,
  Image as ImageIcon,
  Bell,
  BellOff,
  Edit3,
  Award,
  Loader2,
  Globe,
  Compass,
} from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../lib/utils";
import {
  ProfileAnalyticsTab,
  AccountTypeIcon,
} from "../components/ProfileAnalyticsTab";
import { getAccountTypeMeta } from "../constants/accountTypes";

export type ProfileTab =
  | "posts"
  | "media"
  | "projects"
  | "followers"
  | "following"
  | "quiz"
  | "likes"
  | "analytics";
export type PostsViewMode = "grid" | "feed";
export type MediaSubFilter = "media" | "videos" | "photos";

const SOCIAL_LABEL_MAP: Record<string, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  x: "X",
  youtube: "YouTube",
  behance: "Behance",
  website: "Web",
};

const COMMUNITY_ROLE_LABELS: Record<string, string> = {
  OWNER: "Kurucu",
  ADMIN: "Yönetici",
  MODERATOR: "Moderatör",
  MEMBER: "Üye",
};

export function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, setUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [following, setFollowing] = useState(false);
  const [followStatus, setFollowStatus] = useState<"none" | "pending" | "accepted">("none");
  const [notificationPref, setNotificationPref] = useState<"none" | "standard" | "all">("standard");
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [postsViewMode, setPostsViewMode] = useState<PostsViewMode>("grid");
  const [mediaSubFilter, setMediaSubFilter] = useState<MediaSubFilter>("media");

  const [showShare, setShowShare] = useState(false);
  const [showQuickEdit, setShowQuickEdit] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [quizStats, setQuizStats] = useState<any>(null);
  const [userProjects, setUserProjects] = useState<Project[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pendingFollowRequests, setPendingFollowRequests] = useState<any[]>([]);
  const [processingReqId, setProcessingReqId] = useState<number | null>(null);

  // Active stories & highlights for this profile user
  const [userStories, setUserStories] = useState<UserStories | null>(null);
  const [storyViewerOpen, setStoryViewerOpen] = useState(false);
  const [storyOriginRect, setStoryOriginRect] = useState<StoryOriginRect | null>(null);
  const [highlights, setHighlights] = useState<StoryHighlight[]>([]);
  const [highlightsLoading, setHighlightsLoading] = useState(false);
  const [highlightViewerState, setHighlightViewerState] = useState<{
    initialIndex: number;
    originRect: StoryOriginRect | null;
  } | null>(null);
  const [highlightModalState, setHighlightModalState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    highlight?: StoryHighlight | null;
  }>({ open: false, mode: "create", highlight: null });

  // Direct avatar & cover photo upload from Profile page
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const profileExplicitlyHidden = Boolean(
    profile &&
      (profile.allowSearchEngineIndexing === false ||
        profile.allowSearchIndexing === false ||
        profile.hideFromSearch === true ||
        profile.isPrivate === true ||
        profile.isMinor === true)
  );

  useSEO({
    // Loading, network failure, or crawler-blocked API: leave undefined so server's index, follow stays intact.
    // Only set noindex when API explicitly returns 404 or user explicitly opted out / is private.
    allowIndexing: loading
      ? undefined
      : profile
      ? !profileExplicitlyHidden
      : notFound
      ? false
      : undefined,
    title: profile
      ? `${profile.displayName || profile.username} (@${profile.username}) | Genç Sosyal`
      : notFound
      ? "Kullanıcı Bulunamadı | Genç Sosyal"
      : undefined,
    description: profile?.bio
      ? profile.bio.length < 110
        ? `${profile.bio}. ${profile.displayName || profile.username} profilini Genç Sosyal'de keşfedin, projelerini inceleyin.`
        : profile.bio.substring(0, 155)
      : profile
      ? `${profile.displayName || profile.username} (@${profile.username}) üretici profilini Genç Sosyal'de keşfedin. Projelerini, paylaşımlarını ve topluluklarını inceleyin.`
      : undefined,
    canonicalPath: profile?.username
      ? `/profile/${profile.username}`
      : username
      ? `/profile/${username}`
      : undefined,
    ogImage: profile?.avatarUrl,
  });

  const postsQuery = usePagination(profile ? `/users/${profile.id}/posts` : "");
  const mediaQuery = usePagination(
    profile ? `/users/${profile.id}/posts?filter=${mediaSubFilter}` : ""
  );
  const likesQuery = usePagination(profile ? `/users/${profile.id}/likes` : "");
  const followersQuery = usePagination(profile ? `/users/${profile.id}/followers` : "");
  const followingQuery = usePagination(profile ? `/users/${profile.id}/following` : "");

  const loadUserStories = useCallback(async (targetUserId: number) => {
    try {
      const res = await fetchApi("/stories");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const matching = (json.data as Story[]).filter(
          (s) => Number(s.user?.id) === Number(targetUserId)
        );
        if (matching.length > 0) {
          matching.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
          setUserStories({
            userId: targetUserId,
            user: matching[0].user,
            stories: matching,
          });
        } else {
          setUserStories(null);
        }
      }
    } catch {
      setUserStories(null);
    }
  }, []);

  const loadUserHighlights = useCallback(async (targetUserId: number) => {
    setHighlightsLoading(true);
    try {
      const res = await fetchApi(`/stories/highlights/user/${targetUserId}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setHighlights(json.data);
      } else {
        setHighlights([]);
      }
    } catch {
      setHighlights([]);
    } finally {
      setHighlightsLoading(false);
    }
  }, []);

  useEffect(() => {
    setActiveTab("posts");
    setHighlights([]);
    setNotFound(false);
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchApi(`/users/${username}`);
        if (res.status === 404) {
          setProfile(null);
          setNotFound(true);
          return;
        }
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          setNotFound(false);
          setProfile(json.data);
          setFollowing(json.data.isFollowing);
          setFollowStatus(
            json.data.followStatus || (json.data.isFollowing ? "accepted" : "none")
          );
          setNotificationPref(json.data.notificationPreference || "standard");
          if (
            json.data?.id &&
            (json.data.isFollowing || json.data.followStatus === "accepted")
          ) {
            useFollowStore.getState().syncFromUser(json.data.id, true);
          }

          if (json.data?.id) {
            getUserProjects(json.data.id)
              .then((projs) => setUserProjects(Array.isArray(projs) ? projs : []))
              .catch(() => setUserProjects([]));
            loadUserStories(json.data.id);
            loadUserHighlights(json.data.id);
          }

          fetch(`/api/v1/quiz/user/${username}/stats`)
            .then((r) => r.json())
            .then((resData) => {
              if (resData.success) setQuizStats(resData.stats);
            })
            .catch(() => {});
        } else if (json?.error?.code === "NOT_FOUND") {
          setProfile(null);
          setNotFound(true);
        } else {
          // Non-404 error: do not flag as notFound so server SEO robots tag is preserved
          setProfile(null);
        }
      } catch (e) {
        console.error(e);
        // Network error / crawler blocked API: preserve server SEO metadata
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [username, loadUserStories, loadUserHighlights]);

  useEffect(() => {
    if (!profile?.id) return;
    const onStoriesUpdated = () => loadUserStories(profile.id);
    window.addEventListener("stories_updated", onStoriesUpdated);
    return () => window.removeEventListener("stories_updated", onStoriesUpdated);
  }, [profile?.id, loadUserStories]);

  useEffect(() => {
    if (profile) {
      if (activeTab === "posts") postsQuery.loadInitial();
      if (activeTab === "media") mediaQuery.loadInitial();
      if (activeTab === "followers") followersQuery.loadInitial();
      if (activeTab === "following") followingQuery.loadInitial();
      if (activeTab === "likes" && currentUser?.id === profile.id) likesQuery.loadInitial();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, activeTab, mediaSubFilter]);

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

  const handleDirectMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "avatar" | "cover"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !profile) return;

    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      toast.error("Yalnızca JPEG, PNG, WEBP veya GIF görselleri desteklenir.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Görsel boyutu en fazla 10 MB olabilir.");
      return;
    }

    if (kind === "avatar") setUploadingAvatar(true);
    else setUploadingCover(true);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetchApi("/media/upload", { method: "POST", data: fd });
      const upJson = await upRes.json();
      if (!upRes.ok || !upJson?.success || !upJson?.data?.url) {
        throw new Error(upJson?.error?.message || "Görsel yüklenemedi.");
      }

      const uploadedUrl = upJson.data.url;
      const patchRes = await fetchApi("/users/me", {
        method: "PATCH",
        data: { [kind === "avatar" ? "avatarUrl" : "coverUrl"]: uploadedUrl },
      });
      const patchJson = await patchRes.json().catch(() => null);
      if (!patchRes.ok || !patchJson?.success) {
        throw new Error(patchJson?.error?.message || "Profil görseli kaydedilemedi.");
      }

      setProfile((prev: any) =>
        prev
          ? {
              ...prev,
              [kind === "avatar" ? "avatarUrl" : "coverUrl"]: uploadedUrl,
            }
          : prev
      );
      if (currentUser) {
        setUser({
          ...currentUser,
          [kind === "avatar" ? "avatarUrl" : "coverUrl"]: uploadedUrl,
        });
      }
      toast.success(
        kind === "avatar" ? "Profil fotoğrafın güncellendi." : "Kapak görselin güncellendi."
      );
    } catch (err: any) {
      toast.error(err?.message || "Görsel yüklenirken hata oluştu.");
    } finally {
      if (kind === "avatar") setUploadingAvatar(false);
      else setUploadingCover(false);
    }
  };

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
    const nextState =
      followStatus === "none" ? (profile.isPrivate ? "pending" : "accepted") : "none";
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
          followersCount: Math.max(
            0,
            (prev.followersCount || 0) + (nextState === "accepted" ? 1 : -1)
          ),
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
        toast.success(
          nextState === "none" ? "Takip bırakıldı" : json.data.message || "Takip edildi"
        );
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
          followersCount: Math.max(
            0,
            (prev.followersCount || 0) + (nextState === "accepted" ? -1 : 1)
          ),
        }));
      }
      toast.error("İşlem gerçekleştirilemedi.");
    } finally {
      setIsFollowLoading(false);
    }
  };

  const handleChangeNotificationPref = async (pref: "all" | "standard" | "none") => {
    if (!profile) return;
    const prev = notificationPref;
    setNotificationPref(pref);
    try {
      const res = await fetchApi(`/users/${profile.id}/follow-preference`, {
        method: "PUT",
        data: { preference: pref },
      });
      if (!res.ok) throw new Error();
      toast.success(
        pref === "all"
          ? "Tüm gönderiler için bildirimler açıldı."
          : pref === "none"
          ? "Bu hesaptan gelen gönderi bildirimleri sessize alındı."
          : "Standart bildirim ayarı kaydedildi."
      );
    } catch {
      setNotificationPref(prev);
      toast.error("Bildirim tercihi güncellenemedi.");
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

  const handleOpenProfileStory = (e?: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>) => {
    if (!userStories || userStories.stories.length === 0) return;
    if (e?.currentTarget) {
      const rect = e.currentTarget.getBoundingClientRect();
      setStoryOriginRect({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      });
    } else {
      setStoryOriginRect(null);
    }
    const first = userStories.stories[0];
    unlockStoryAudio(first?.musicMeta?.previewUrl, first?.musicMeta?.startSeconds);
    setStoryViewerOpen(true);
  };

  const handleOpenHighlight = (hlId: number, e: React.MouseEvent<HTMLElement>) => {
    const nonEmpty = highlights.filter((h) => h.items.length > 0);
    const nonEmptyIdx = nonEmpty.findIndex((h) => h.id === hlId);
    if (nonEmptyIdx === -1) return;
    const hl = nonEmpty[nonEmptyIdx];
    const rect = e.currentTarget.getBoundingClientRect();
    const firstItem = hl.items[0];
    unlockStoryAudio(firstItem?.musicMeta?.previewUrl, firstItem?.musicMeta?.startSeconds);
    setHighlightViewerState({
      initialIndex: nonEmptyIdx,
      originRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    });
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
        <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-4 space-y-5">
          <Skeleton variant="rectangular" className="h-44 sm:h-56 w-full rounded-3xl" />
          <div className="px-2">
            <div className="flex justify-between items-end -mt-14 mb-4">
              <SkeletonCircle className="w-24 h-24 sm:w-28 sm:h-28 ring-4 ring-[var(--md-sys-color-surface)]" />
              <Skeleton className="h-10 w-40 rounded-full" />
            </div>
            <div className="space-y-2 mt-2">
              <Skeleton className="h-6 w-52 rounded-md" />
              <Skeleton className="h-4 w-32 rounded-md" />
              <SkeletonText lines={2} className="mt-3 max-w-lg" />
            </div>
          </div>
          <SkeletonList count={3} className="mt-4" />
        </div>
      </div>
    );
  }

  // 2. User Not Found or Temporary Load Failure State
  if (!profile) {
    if (!notFound) {
      return (
        <div className="flex flex-col items-center justify-center p-8 sm:p-16 min-h-[70vh]">
          <EmptyState
            icon={<Users className="w-8 h-8" />}
            title={username ? `@${username} Profili` : "Profil Yüklenemedi"}
            description="Profil verileri şu anda yüklenemedi. Bağlantınızı kontrol edip tekrar deneyebilirsiniz."
            action={{
              label: "Tekrar Dene",
              onClick: () => window.location.reload(),
            }}
          />
        </div>
      );
    }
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
  const custom = (profile.profileCustomization || {}) as Record<string, any>;
  const statusText = typeof custom.statusText === "string" ? custom.statusText.trim() : "";
  const featuredHighlight = custom.featuredHighlight?.title ? custom.featuredHighlight : null;
  const socialLinks: Array<{ platform: string; url: string; label?: string }> = Array.isArray(
    custom.socialLinks
  )
    ? custom.socialLinks.filter((l: any) => l?.url)
    : [];
  const interests: string[] = Array.isArray(profile.interests) ? profile.interests : [];
  const communitiesList: Array<{
    id: number;
    name: string;
    slug: string;
    avatarUrl?: string | null;
    category: string;
    role: string;
  }> = Array.isArray(profile.communities) ? profile.communities : [];
  const hasStories = Boolean(userStories && userStories.stories.length > 0);
  const hasUnviewedStories = Boolean(
    userStories?.stories?.some((s) => !s.isViewed)
  );

  const visibleTabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: "posts", label: "Gönderiler", count: profile.postsCount },
    { id: "media", label: "Medya" },
    { id: "projects", label: "Projeler", count: profile.projectsCount },
    { id: "followers", label: "Takipçiler", count: profile.followersCount },
    { id: "following", label: "Takip Edilenler", count: profile.followingCount },
    { id: "quiz", label: "Başarılar & Quiz" },
    ...(isMe
      ? [
          { id: "analytics" as ProfileTab, label: "Analizler" },
          { id: "likes" as ProfileTab, label: "Beğenilenler" },
        ]
      : []),
  ];

  const renderPostGrid = (items: any[]) => (
    <div className="grid grid-cols-3 gap-1 sm:gap-2">
      {items.map((post) => {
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
          mediaType.includes("video") || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(mediaUrl);

        return (
          <Link
            key={post.id}
            to={`/post/${post.id}`}
            className="group relative aspect-square overflow-hidden rounded-xl sm:rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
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
              <div className="w-full h-full p-3 sm:p-4 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-low)]">
                <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  <span>{post.postType === "POLL" ? "Anket" : "Yazı"}</span>
                  {post.postType === "POLL" && (
                    <BarChart2 className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  )}
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-[var(--md-sys-color-on-surface)] line-clamp-4 leading-snug">
                  {post.content || "Paylaşım"}
                </p>
                <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                  @{profile.username}
                </span>
              </div>
            )}

            {isVideo ? (
              <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center">
                <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
              </div>
            ) : mediaList.length > 1 ? (
              <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center">
                <Layers className="w-3.5 h-3.5" />
              </div>
            ) : null}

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
  );

  return (
    <div className="relative flex flex-col w-full min-h-screen bg-transparent text-[var(--md-sys-color-on-surface)] transition-colors">
      {/* Hidden Direct Upload Inputs for Profile Owner */}
      {isMe && (
        <>
          <input
            ref={avatarFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => handleDirectMediaUpload(e, "avatar")}
            className="hidden"
          />
          <input
            ref={coverFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => handleDirectMediaUpload(e, "cover")}
            className="hidden"
          />
        </>
      )}

      {/* COMPACT LOCAL TOP BAR */}
      <header className="sticky top-0 z-30 liquid-glass-header h-[52px] px-3 sm:px-5 flex items-center justify-between transition-colors">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate("/");
            }}
            aria-label="Geri Dön"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -ml-2 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2]" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-[15px] sm:text-base font-bold text-[var(--md-sys-color-on-surface)] truncate tracking-tight">
                {profile.displayName || `@${profile.username}`}
              </h1>
              {profile.isVerified && (
                <VerifiedBadge
                  iconClassName="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0"
                  targetUser={{ username: profile.username, isVerified: !!profile.isVerified }}
                />
              )}
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums leading-none">
              @{profile.username} · {profile.postsCount ?? 0} gönderi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isMe && (
            <button
              type="button"
              onClick={() => navigate("/create")}
              aria-label="Yeni Gönderi"
              title="Yeni Gönderi Oluştur"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowShare(true)}
            aria-label="Profili Paylaş"
            title="Profili Paylaş"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          {isMe && (
            <button
              type="button"
              onClick={() => navigate("/settings")}
              aria-label="Ayarlar"
              title="Hesap ve Profil Ayarları"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors active:scale-95 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* MAIN PROFILE CONTAINER */}
      <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 pt-3.5 sm:pt-5 flex flex-col flex-1">
        {/* 1. COVER BANNER */}
        <section className="relative">
          <div className="relative h-44 sm:h-56 w-full rounded-3xl overflow-hidden bg-slate-900 border border-[var(--lg-border)] shadow-xs">
            {profile.coverUrl ? (
              <>
                <img
                  src={profile.coverUrl}
                  alt="Profil kapağı"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/55 via-black/15 to-transparent pointer-events-none" />
              </>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0b1324] via-[#11244d] to-[#1d4ed8]">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(96,165,250,0.28),transparent_58%)]" />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/40 to-transparent" />
              </div>
            )}

            {/* Cover Controls: Direct Cover Change (Owner) + Overflow Menu */}
            <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
              {isMe && (
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => coverFileRef.current?.click()}
                  aria-label="Kapak fotoğrafını değiştir"
                  className="h-9 px-3 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5 border border-white/15 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {uploadingCover ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Kapağı Değiştir</span>
                </button>
              )}

              <Dropdown>
                <DropdownTrigger>
                  <div
                    role="button"
                    aria-label="Profil seçenekleri"
                    className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </div>
                </DropdownTrigger>
                <DropdownContent align="right" width="w-56">
                  <DropdownItem
                    icon={<Share2 className="w-4 h-4" />}
                    onClick={() => setShowShare(true)}
                  >
                    Profili ve QR Kodu Paylaş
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
                        icon={<Edit3 className="w-4 h-4" />}
                        onClick={() => setShowQuickEdit(true)}
                      >
                        Hızlı Profil Düzenle
                      </DropdownItem>
                      <DropdownItem
                        icon={<Settings className="w-4 h-4" />}
                        onClick={() => navigate("/settings?tab=profile")}
                      >
                        Tüm Profil Ayarları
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

          {/* 2. OVERLAPPING AVATAR (WITH STORY RING) & ACTION ROW */}
          <div className="px-1.5 sm:px-4">
            <div className="flex flex-wrap items-end justify-between gap-3 -mt-12 sm:-mt-14 mb-4">
              <div className="relative z-10 shrink-0">
                <div
                  onClick={hasStories ? (e) => handleOpenProfileStory(e) : undefined}
                  role={hasStories ? "button" : undefined}
                  tabIndex={hasStories ? 0 : undefined}
                  onKeyDown={
                    hasStories
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleOpenProfileStory(e);
                          }
                        }
                      : undefined
                  }
                  aria-label={hasStories ? "Hikâyeyi görüntüle" : undefined}
                  className={cn(
                    "rounded-full p-[3px] transition-transform",
                    hasStories
                      ? hasUnviewedStories
                        ? "bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-sky-400 to-indigo-500 cursor-pointer hover:scale-[1.02] active:scale-95"
                        : "bg-slate-400/60 dark:bg-slate-600/80 cursor-pointer hover:scale-[1.02]"
                      : "bg-transparent"
                  )}
                >
                  <div className="rounded-full p-[3px] bg-[var(--md-sys-color-surface)] ring-1 ring-[var(--lg-border)] shadow-md">
                    <Avatar
                      url={profile.avatarUrl}
                      name={profile.displayName || profile.username}
                      size="xl"
                      className="w-[84px] h-[84px] sm:w-[108px] sm:h-[108px] rounded-full bg-[var(--md-sys-color-surface-container)]"
                    />
                  </div>
                </div>

                {isMe && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={(e) => {
                      e.stopPropagation();
                      avatarFileRef.current?.click();
                    }}
                    aria-label="Profil fotoğrafını değiştir"
                    title="Profil fotoğrafını değiştir"
                    className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] shadow-md flex items-center justify-center cursor-pointer transition-colors"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 pt-3 flex-wrap justify-end">
                {!isMe ? (
                  <>
                    {followStatus === "accepted" && (
                      <Dropdown>
                        <DropdownTrigger>
                          <button
                            type="button"
                            aria-label="Gönderi bildirim tercihi"
                            title="Bildirim tercihleri"
                            className="min-w-[40px] h-10 px-3 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            {notificationPref === "none" ? (
                              <BellOff className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                            ) : (
                              <Bell
                                className={cn(
                                  "w-4 h-4",
                                  notificationPref === "all" &&
                                    "text-[var(--md-sys-color-primary)] fill-[var(--md-sys-color-primary)]/20"
                                )}
                              />
                            )}
                          </button>
                        </DropdownTrigger>
                        <DropdownContent align="right" width="w-56">
                          <DropdownItem onClick={() => handleChangeNotificationPref("all")}>
                            <div className="flex items-center justify-between w-full">
                              <span>Tüm Gönderiler</span>
                              {notificationPref === "all" && <Check className="w-3.5 h-3.5" />}
                            </div>
                          </DropdownItem>
                          <DropdownItem onClick={() => handleChangeNotificationPref("standard")}>
                            <div className="flex items-center justify-between w-full">
                              <span>Standart Bildirimler</span>
                              {notificationPref === "standard" && (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </div>
                          </DropdownItem>
                          <DropdownItem onClick={() => handleChangeNotificationPref("none")}>
                            <div className="flex items-center justify-between w-full">
                              <span>Gönderi Bildirimini Kapat</span>
                              {notificationPref === "none" && <Check className="w-3.5 h-3.5" />}
                            </div>
                          </DropdownItem>
                        </DropdownContent>
                      </Dropdown>
                    )}

                    <button
                      type="button"
                      onClick={handleMessage}
                      aria-label="Mesaj Gönder"
                      className="h-10 px-4 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Mesaj</span>
                    </button>

                    <button
                      type="button"
                      disabled={isFollowLoading}
                      onClick={handleFollow}
                      className={cn(
                        "h-10 px-5 rounded-full text-xs sm:text-[13px] font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 whitespace-nowrap",
                        followStatus !== "none"
                          ? "border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-error-container)] hover:text-[var(--md-sys-color-on-error-container)] hover:border-transparent"
                          : "bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] shadow-xs"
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
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span className="hidden sm:inline">İstekler</span>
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
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/18 text-xs font-bold text-[var(--md-sys-color-primary)] transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>Genç One</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("analytics")}
                      title="Profil Analizleri ve Hesap Türü"
                      className={cn(
                        "inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border text-xs font-semibold transition-colors active:scale-95 cursor-pointer whitespace-nowrap",
                        activeTab === "analytics"
                          ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                          : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      <BarChart2 className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      <span>Analizler</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/bookmarks")}
                      aria-label="Kaydedilenler"
                      title="Kaydedilenler"
                      className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>Kaydedilenler</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowQuickEdit(true)}
                      className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[var(--md-sys-color-on-surface)] text-[var(--md-sys-color-surface)] hover:opacity-90 text-xs font-semibold transition-opacity active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Profili Düzenle</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 3. IDENTITY, STATUS NOTE, BIO & CLEAN METADATA */}
            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]">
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
                  {profile.isOfficialAccount && (
                    <span className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
                      · Resmî Hesap
                    </span>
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

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  <span className="font-medium">@{profile.username}</span>
                  {!isMe && profile.followsMe && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
                        Seni takip ediyor
                      </span>
                    </>
                  )}
                  {statusText && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface)]">
                        {statusText}
                      </span>
                    </>
                  )}
                </div>

                {/* Account Type & Specialization Identity Row */}
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-primary)]">
                    <AccountTypeIcon
                      type={profile.accountType}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>{getAccountTypeMeta(profile.accountType).label}</span>
                  </span>
                  {profile.accountCategory && (
                    <>
                      <span className="text-xs text-[var(--md-sys-color-outline)]">·</span>
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        {profile.accountCategory}
                      </span>
                    </>
                  )}
                  {isMe && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("analytics")}
                      className="text-[11px] font-semibold text-[var(--md-sys-color-primary)] hover:underline ml-1 cursor-pointer"
                    >
                      Hesap Türü & Analizler →
                    </button>
                  )}
                </div>
              </div>

              {/* Bio or Quick Add Bio Prompt for Owner */}
              {profile.bio ? (
                <div className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface)] whitespace-pre-wrap break-words max-w-2xl">
                  <RichText text={profile.bio} />
                </div>
              ) : isMe ? (
                <button
                  type="button"
                  onClick={() => setShowQuickEdit(true)}
                  className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                >
                  + Kendini tanıtan kısa bir biyografi ve ilgi alanı ekle
                </button>
              ) : null}

              {/* Clean Unboxed Metadata Row */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                {profile.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span>{profile.location}</span>
                  </span>
                )}

                {profile.website && (
                  <span className="inline-flex items-center gap-1.5">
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
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span>
                    {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
                      month: "long",
                      year: "numeric",
                    })}{" "}
                    katıldı
                  </span>
                </span>

                {(profile.totalLikesReceived ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Heart className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span>
                      {Number(profile.totalLikesReceived).toLocaleString("tr-TR")} beğeni
                    </span>
                  </span>
                )}

                {profile.weeklyRank && (
                  <Link
                    to="/explore"
                    className="inline-flex items-center gap-1 text-[var(--md-sys-color-primary)] font-semibold hover:underline tabular-nums"
                  >
                    <Trophy className="w-3.5 h-3.5 shrink-0" />
                    <span>Haftalık #{profile.weeklyRank.rank}</span>
                  </Link>
                )}
              </div>

              {/* Social Links Row */}
              {socialLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs">
                  {socialLinks.map((link, idx) => (
                    <a
                      key={`${link.platform}-${idx}`}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 opacity-70" />
                      <span>
                        {link.label || SOCIAL_LABEL_MAP[link.platform] || link.platform}
                      </span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  ))}
                </div>
              )}

              {/* Featured Highlight Card */}
              {featuredHighlight &&
                (featuredHighlight.url ? (
                  <a
                    href={featuredHighlight.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="m3-card px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--md-sys-color-primary)]/45 transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                        {featuredHighlight.title}
                      </div>
                      {featuredHighlight.subtitle && (
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                          {featuredHighlight.subtitle}
                        </div>
                      )}
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                  </a>
                ) : (
                  <div className="m3-card px-4 py-3">
                    <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      {featuredHighlight.title}
                    </div>
                    {featuredHighlight.subtitle && (
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {featuredHighlight.subtitle}
                      </div>
                    )}
                  </div>
                ))}

              {/* Interests Discovery Strip (Interactive Filter Buttons -> Explore) */}
              {interests.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {interests.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => navigate(`/explore?q=${encodeURIComponent(topic)}`)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] border border-[var(--lg-border)] transition-colors cursor-pointer"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              )}

              {/* Compact Inline Badges Preview (Clickable -> Achievements Tab) */}
              {(profile.badgesCount ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("quiz")}
                  className="text-left block w-full pt-0.5 cursor-pointer group"
                >
                  <UserBadges userId={profile.id} compact />
                </button>
              )}

              {/* 4. HORIZONTAL DIVIDER-SEPARATED KPI BAR */}
              <div className="grid grid-cols-4 border-y border-[var(--lg-border)] py-3 mt-3 divide-x divide-[var(--lg-border)] text-center sm:text-left">
                <button
                  type="button"
                  onClick={() => setActiveTab("posts")}
                  className="px-1.5 sm:px-3 first:pl-0 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.postsCount ?? 0}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Gönderi
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("followers")}
                  className="px-1.5 sm:px-4 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.followersCount ?? 0}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Takipçi
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("following")}
                  className="px-1.5 sm:px-4 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.followingCount ?? 0}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Takip
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("projects")}
                  className="px-1.5 sm:px-4 group cursor-pointer"
                >
                  <div className="text-base sm:text-lg font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {profile.projectsCount ?? 0}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Proje
                  </div>
                </button>
              </div>

              {/* Public Creator / Developer Impact Summary (when publicAnalyticsEnabled is true) */}
              {profile.publicAnalyticsSummary && !profile.isMinor && (
                <div className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                    <BarChart2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                    <span>Üretici Etki Özeti</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    <span>
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        {Number(profile.publicAnalyticsSummary.profileViews30d || 0).toLocaleString("tr-TR")}
                      </strong>{" "}
                      aylık ziyaret
                    </span>
                    <span>
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        {Number(profile.publicAnalyticsSummary.totalPostViews || 0).toLocaleString("tr-TR")}
                      </strong>{" "}
                      gönderi okuma
                    </span>
                    <span>
                      <strong className="text-[var(--md-sys-color-on-surface)]">
                        {Number(profile.publicAnalyticsSummary.totalLikesReceived || 0).toLocaleString("tr-TR")}
                      </strong>{" "}
                      beğeni
                    </span>
                    {Number(profile.publicAnalyticsSummary.totalProjectLikes || 0) > 0 && (
                      <span>
                        <strong className="text-[var(--md-sys-color-on-surface)]">
                          {Number(profile.publicAnalyticsSummary.totalProjectLikes || 0).toLocaleString("tr-TR")}
                        </strong>{" "}
                        proje beğenisi
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Communities Strip */}
              {communitiesList.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5" />
                      <span>Üye Olduğu Topluluklar</span>
                    </span>
                    <Link
                      to="/communities"
                      className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
                    >
                      Keşfet →
                    </Link>
                  </div>
                  <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                    {communitiesList.map((c) => (
                      <Link
                        key={c.id}
                        to={`/communities/${c.slug}`}
                        className="shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/40 transition-colors group"
                      >
                        <Avatar
                          url={c.avatarUrl}
                          name={c.name}
                          size="xs"
                          className="w-8 h-8 rounded-xl shrink-0"
                        />
                        <div className="min-w-0 max-w-[160px]">
                          <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate">
                            {c.name}
                          </div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {c.category} · {COMMUNITY_ROLE_LABELS[c.role] || "Üye"}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Mutual Followers Line */}
              {profile.mutualFollowers && profile.mutualFollowers.length > 0 && (
                <div className="flex items-center gap-2.5 pt-1">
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
                      {profile.mutualFollowers[0].displayName ||
                        profile.mutualFollowers[0].username}
                    </span>
                    {profile.mutualFollowersCount > 1 && (
                      <span>
                        {" "}
                        ve{" "}
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          {profile.mutualFollowersCount - 1} diğer kişi
                        </span>
                      </span>
                    )}{" "}
                    takip ediyor
                  </p>
                </div>
              )}

              {/* Pending Account / Follow Requests Strip (Single clean block) */}
              {isMe && pendingFollowRequests.length > 0 && (
                <div className="mt-2 rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        Bekleyen Takip İstekleri ({pendingFollowRequests.length})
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
                            className="h-8 px-3 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3 h-3" />
                            <span>Onayla</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingReqId === req.id}
                            onClick={() => handleRejectFollowRequest(req.id)}
                            className="h-8 px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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

              {/* Owner Quick Actions Strip */}
              {isMe && (
                <div className="mt-2 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                      {hasStories
                        ? "Hikâyen şu an yayında"
                        : "Profilini ve hikâyeni öne çıkar"}
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                      {hasStories
                        ? "Profil fotoğrafına dokunarak aktif hikâyeni izleyebilirsin"
                        : "Hemen bir hikâye ekle veya profil bağlantını arkadaşlarınla paylaş"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!hasStories && (
                      <button
                        type="button"
                        onClick={() => useStoryCreateModalStore.getState().openStoryCreate()}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--lg-border)] hover:bg-[var(--glass-tint-hover)] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Hikâye Ekle</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyProfileLink}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      {copiedLink ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedLink ? "Kopyalandı" : "Bağlantıyı Kopyala"}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Instagram-style Story Highlights Strip (Hikâye Öne Çıkanlar) */}
              {(!profile.isPrivate || isMe || followStatus === "accepted") &&
                (isMe || highlights.length > 0) && (
                  <div className="pt-3" aria-label="Hikâye Öne Çıkanları">
                    {highlightsLoading && highlights.length === 0 ? (
                      <div className="flex items-center gap-4 overflow-x-auto no-scrollbar py-1">
                        {[1, 2, 3, 4].map((n) => (
                          <div key={n} className="flex flex-col items-center gap-1.5 shrink-0">
                            <SkeletonCircle className="w-16 h-16 sm:w-[70px] sm:h-[70px]" />
                            <Skeleton className="h-2.5 w-12 rounded-full" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-start gap-4 overflow-x-auto no-scrollbar py-1">
                        {isMe && (
                          <button
                            type="button"
                            onClick={() =>
                              setHighlightModalState({ open: true, mode: "create", highlight: null })
                            }
                            aria-label="Yeni öne çıkan oluştur"
                            className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
                          >
                            <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full border-[1.5px] border-dashed border-[var(--lg-border)] group-hover:border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] transition-all active:scale-95">
                              <Plus className="w-6 h-6 stroke-[1.9]" />
                            </div>
                            <span className="text-[11.5px] font-medium text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] truncate max-w-[72px] text-center leading-tight">
                              Yeni
                            </span>
                          </button>
                        )}

                        {highlights.map((hl) => {
                          const cover = hl.coverUrl || hl.items[0]?.mediaUrl;
                          const isVideoCover =
                            cover && /\.(mp4|webm|mov)(\?|$)/i.test(cover);

                          return (
                            <div
                              key={hl.id}
                              className="flex flex-col items-center gap-1.5 shrink-0 group relative"
                            >
                              <button
                                type="button"
                                onClick={(e) => handleOpenHighlight(hl.id, e)}
                                aria-label={`${hl.title} öne çıkanını aç (${hl.itemsCount} hikâye)`}
                                className="relative w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full p-[2.5px] border-[1.5px] border-[var(--lg-border)] group-hover:border-[var(--md-sys-color-primary)]/70 transition-all active:scale-95 cursor-pointer"
                              >
                                <div className="w-full h-full rounded-full p-[2px] bg-[var(--md-sys-color-surface)]">
                                  <div className="w-full h-full rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container)] flex items-center justify-center">
                                    {cover ? (
                                      isVideoCover ? (
                                        <video
                                          src={cover}
                                          muted
                                          playsInline
                                          preload="metadata"
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <img
                                          src={cover}
                                          alt={hl.title}
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                      )
                                    ) : (
                                      <ImageIcon className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)]" />
                                    )}
                                  </div>
                                </div>
                              </button>

                              {isMe && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setHighlightModalState({
                                      open: true,
                                      mode: "edit",
                                      highlight: hl,
                                    });
                                  }}
                                  aria-label={`${hl.title} öne çıkanını düzenle`}
                                  title="Öne Çıkanı Düzenle"
                                  className="absolute top-0 right-0 w-6 h-6 rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] shadow-sm flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[var(--md-sys-color-primary)] transition-opacity cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              )}

                              <span className="text-[11.5px] font-medium text-[var(--md-sys-color-on-surface)] truncate max-w-[74px] text-center leading-tight">
                                {hl.title}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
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
              className="sticky top-[52px] z-20 mt-5 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--lg-border)] -mx-3 sm:-mx-6 px-3 sm:px-6 flex items-center justify-between gap-2"
              role="tablist"
              aria-label="Profil Sekmeleri"
            >
              <div className="flex items-center overflow-x-auto no-scrollbar flex-1">
                {visibleTabs.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "relative py-3 text-[13px] font-semibold transition-colors text-center cursor-pointer whitespace-nowrap px-3 sm:px-3.5 shrink-0",
                        isSelected
                          ? "text-[var(--md-sys-color-on-surface)]"
                          : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      )}
                    >
                      <span>{tab.label}</span>
                      {isSelected && (
                        <motion.div
                          layoutId="profileActiveTabIndicator"
                          className="absolute bottom-0 inset-x-2.5 h-[2px] bg-[var(--md-sys-color-primary)] rounded-full"
                          transition={{ type: "spring", stiffness: 460, damping: 36 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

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
                            {quizStats.totalScore?.toLocaleString() || 0} Puan ·{" "}
                            {quizStats.wins || 0} Galibiyet · %{quizStats.accuracyRate || 0} Doğruluk
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                    </button>
                  )}

                  {postsQuery.loading ? (
                    postsViewMode === "grid" ? (
                      <div className="grid grid-cols-3 gap-1 sm:gap-2">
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
                        {renderPostGrid(postsQuery.data)}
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

                  {/* Pinned Projects Strip */}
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

              {/* 2. Media Gallery Tab (Photos & Videos) */}
              {activeTab === "media" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                      {(
                        [
                          { id: "media", label: "Tümü" },
                          { id: "videos", label: "Videolar" },
                          { id: "photos", label: "Fotoğraflar" },
                        ] as { id: MediaSubFilter; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setMediaSubFilter(f.id)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
                            mediaSubFilter === f.id
                              ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {mediaQuery.data.length} medya gönderisi
                    </span>
                  </div>

                  {mediaQuery.loading ? (
                    <div className="grid grid-cols-3 gap-1 sm:gap-2">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <Skeleton key={n} className="aspect-square w-full rounded-xl" />
                      ))}
                    </div>
                  ) : mediaQuery.data.length > 0 ? (
                    <div className="space-y-4">
                      {renderPostGrid(mediaQuery.data)}
                      {mediaQuery.hasMore && (
                        <div className="flex justify-center pt-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            isLoading={mediaQuery.loadingMore}
                            onClick={mediaQuery.loadMore}
                          >
                            Daha Fazla Yükle
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-8 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<ImageIcon className="w-7 h-7" />}
                        title="Medya İçeriği Bulunamadı"
                        description={
                          mediaSubFilter === "videos"
                            ? "Bu profilde henüz video paylaşımı yer almıyor."
                            : mediaSubFilter === "photos"
                            ? "Bu profilde henüz fotoğraf paylaşımı yer almıyor."
                            : "Bu profilde henüz fotoğraf veya video paylaşımı yok."
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 3. Projects Tab */}
              {activeTab === "projects" && profile && <ProfileProjects userId={profile.id} />}

              {/* 4. Followers / Following Tabs */}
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
                      hasMore={
                        (activeTab === "followers" ? followersQuery : followingQuery).hasMore
                      }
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

              {/* 5. Achievements, Badges & Genç Quiz Tab */}
              {activeTab === "quiz" && (
                <div className="space-y-5">
                  {/* Impact & Ranking Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="m3-card p-4 space-y-1">
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Alınan Beğeni
                      </span>
                      <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {Number(profile.totalLikesReceived || 0).toLocaleString("tr-TR")}
                      </p>
                    </div>
                    <div className="m3-card p-4 space-y-1">
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Kazanılan Rozet
                      </span>
                      <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-[var(--md-sys-color-primary)]">
                        {profile.badgesCount ?? 0}
                      </p>
                    </div>
                    <div className="m3-card p-4 space-y-1">
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Haftalık Sıra
                      </span>
                      <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {profile.weeklyRank ? `#${profile.weeklyRank.rank}` : "—"}
                      </p>
                    </div>
                    <div className="m3-card p-4 space-y-1">
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Topluluk Üyeliği
                      </span>
                      <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {communitiesList.length}
                      </p>
                    </div>
                  </div>

                  {/* Full Earned Badges Section */}
                  <UserBadges userId={profile.id} />

                  {/* Genç Quiz Performance */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 tracking-tight">
                        <Gamepad2 className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)]" />
                        <span>Genç Quiz İstatistikleri</span>
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {profile.displayName || profile.username} kullanıcısının bilgi yarışması
                        performansı.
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
                        <Award className="w-5 h-5" />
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

              {/* 6. Liked Posts Tab (Owner Only) */}
              {activeTab === "likes" && isMe && (
                <div className="space-y-3">
                  {likesQuery.loading ? (
                    <SkeletonList count={3} />
                  ) : likesQuery.data.length > 0 ? (
                    <InfiniteScroll
                      items={likesQuery.data}
                      hasMore={likesQuery.hasMore}
                      isLoading={likesQuery.loadingMore}
                      onLoadMore={likesQuery.loadMore}
                      renderItem={(post) => (
                        <div key={post.id} className="mb-3">
                          <PostCard
                            post={post}
                            onPostDeleted={(id) =>
                              likesQuery.setData((prev) => prev.filter((p) => p.id !== id))
                            }
                          />
                        </div>
                      )}
                    />
                  ) : (
                    <div className="py-8 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<Heart className="w-7 h-7" />}
                        title="Henüz Beğendiğin Gönderi Yok"
                        description="Akışta beğendiğin gönderiler burada listelenir."
                        action={{
                          label: "Keşfet'e Git",
                          onClick: () => navigate("/explore"),
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 7. Profile Analytics & Account Type Hub Tab (Owner Only) */}
              {activeTab === "analytics" && isMe && (
                <ProfileAnalyticsTab
                  currentAccountType={profile.accountType}
                  currentAccountCategory={profile.accountCategory}
                  currentPublicAnalyticsEnabled={Boolean(profile.publicAnalyticsEnabled)}
                  isMinor={Boolean(profile.isMinor)}
                  onAccountTypeUpdated={(patch) =>
                    setProfile((prev: any) => (prev ? { ...prev, ...patch } : prev))
                  }
                  onOpenEditProfile={() => setShowQuickEdit(true)}
                />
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
      {isMe && (
        <ProfileQuickEditSheet
          isOpen={showQuickEdit}
          onClose={() => setShowQuickEdit(false)}
          profile={profile}
          onUpdated={(patch) =>
            setProfile((prev: any) => (prev ? { ...prev, ...patch } : prev))
          }
        />
      )}
      <ReportDialog
        isOpen={showReportDialog}
        onClose={() => setShowReportDialog(false)}
        targetType="user"
        targetId={profile.id}
      />
      {storyViewerOpen && userStories && (
        <StoryViewer
          usersWithStories={[userStories]}
          initialUserIndex={0}
          originRect={storyOriginRect}
          onClose={() => {
            setStoryViewerOpen(false);
            setStoryOriginRect(null);
          }}
          onStoryDeleted={() => {
            setStoryViewerOpen(false);
            if (profile?.id) loadUserStories(profile.id);
          }}
          onHighlightUpdated={() => {
            if (profile?.id) loadUserHighlights(profile.id);
          }}
        />
      )}
      {highlightViewerState && highlights.some((hl) => hl.items.length > 0) && (
        <StoryViewer
          usersWithStories={highlights
            .filter((hl) => hl.items.length > 0)
            .map((hl) => ({
              userId: hl.userId,
              user: hl.user || {
                id: profile.id,
                username: profile.username,
                displayName: profile.displayName || profile.username,
                avatarUrl: profile.avatarUrl || "",
              },
              highlightId: hl.id,
              highlightTitle: hl.title,
              highlightCoverUrl: hl.coverUrl,
              isHighlightGroup: true,
              highlightData: hl,
              stories: hl.items.map((it) => ({
                id: it.id,
                mediaUrl: it.mediaUrl,
                mediaType: it.mediaType,
                caption: it.caption,
                musicTitle: it.musicTitle,
                musicMeta: it.musicMeta,
                sharedPost: it.sharedPost,
                createdAt: it.createdAt,
                isHighlight: true,
                highlightId: hl.id,
                highlightItemId: it.id,
                highlightTitle: hl.title,
                user: hl.user || {
                  id: profile.id,
                  username: profile.username,
                  displayName: profile.displayName || profile.username,
                  avatarUrl: profile.avatarUrl || "",
                },
              })),
            }))}
          initialUserIndex={highlightViewerState.initialIndex}
          originRect={highlightViewerState.originRect}
          onClose={() => setHighlightViewerState(null)}
          onHighlightUpdated={() => {
            if (profile?.id) loadUserHighlights(profile.id);
          }}
        />
      )}
      {isMe && (
        <HighlightModal
          isOpen={highlightModalState.open}
          onClose={() =>
            setHighlightModalState({ open: false, mode: "create", highlight: null })
          }
          mode={highlightModalState.mode}
          existingHighlight={highlightModalState.highlight}
          userId={profile.id}
          onSaved={() => {
            if (profile?.id) loadUserHighlights(profile.id);
          }}
        />
      )}
    </div>
  );
}
