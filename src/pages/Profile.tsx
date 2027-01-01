import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { fetchApi } from "../lib/api";
import { PostCard } from "../components/PostCard";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { CoffeeSupportBadge } from "../components/CoffeeSupportBadge";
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
  SlidersHorizontal,
  Gift,
} from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../lib/utils";
import { AccountTypeIcon } from "../components/ProfileAnalyticsTab";
import { getAccountTypeMeta } from "../constants/accountTypes";

export type ProfileTab =
  | "posts"
  | "media"
  | "replies"
  | "about"
  | "projects"
  | "followers"
  | "following"
  | "quiz"
  | "likes";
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
  const [postsViewMode, setPostsViewMode] = useState<PostsViewMode>("feed");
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
  const tabsSectionRef = useRef<HTMLDivElement>(null);

  const jumpToTab = useCallback((tab: ProfileTab) => {
    setActiveTab(tab);
    requestAnimationFrame(() => {
      tabsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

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
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-6 space-y-5">
          <Skeleton variant="rectangular" className="h-[192px] sm:h-[248px] lg:h-[280px] w-full rounded-2xl sm:rounded-3xl" />
          <div className="px-1.5 sm:px-3">
            <div className="flex justify-between items-end -mt-[58px] sm:-mt-[74px] mb-5">
              <SkeletonCircle className="w-[108px] h-[108px] sm:w-[138px] sm:h-[138px] ring-[6px] ring-[var(--md-sys-color-surface)]" />
              <Skeleton className="h-11 w-40 rounded-full" />
            </div>
            <div className="space-y-2.5">
              <Skeleton className="h-8 w-56 rounded-lg" />
              <Skeleton className="h-4 w-44 rounded-md" />
              <SkeletonText lines={2} className="mt-3 max-w-xl" />
            </div>
            <div className="flex gap-2.5 mt-5">
              <Skeleton className="h-11 w-32 rounded-full" />
              <Skeleton className="h-11 w-36 rounded-full" />
            </div>
            <Skeleton className="h-[54px] w-full rounded-full mt-6" />
            <Skeleton className="h-[82px] w-full rounded-[24px] mt-4" />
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
    { id: "posts", label: "Zaman Çizelgesi" },
    { id: "media", label: "Medya" },
    { id: "replies", label: "Yanıtlar" },
    { id: "about", label: "Hakkında" },
    { id: "projects", label: "Projeler", count: profile.projectsCount },
    ...(isMe
      ? [{ id: "likes" as ProfileTab, label: "Beğenilenler" }]
      : []),
  ];

  const renderPostGrid = (items: any[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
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
            className="group relative aspect-square overflow-hidden rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
          >
            {mediaUrl ? (
              isVideo ? (
                <video
                  src={mediaUrl}
                  muted
                  playsInline
                  preload="none"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt={post.content?.slice(0, 60) || "Gönderi görseli"}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                />
              )
            ) : (
              <div className="w-full h-full p-4 sm:p-5 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-low)]">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  <span>{post.postType === "POLL" ? "Anket" : "Yazı"}</span>
                  {post.postType === "POLL" && (
                    <BarChart2 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  )}
                </div>
                <p className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface)] line-clamp-5 leading-relaxed">
                  {post.content || "Paylaşım"}
                </p>
                <span className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                  @{profile.username}
                </span>
              </div>
            )}

            {isVideo ? (
              <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center">
                <Play className="w-4 h-4 fill-white ml-0.5" />
              </div>
            ) : mediaList.length > 1 ? (
              <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            ) : null}

            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-5 text-white text-sm font-bold tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Heart className="w-4 h-4 fill-white" />
                {post.likeCount || 0}
              </span>
              <span className="inline-flex items-center gap-1.5">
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

      {/* PURE OLED PROFILE STREAM */}
      <div className="w-full gs-scroll-clearance flex flex-col flex-1">
        {/* 1. EDGE-TO-EDGE DARK COVER + OVERLAPPING BOTTOM-LEFT AVATAR */}
        <section
          aria-label="Profil Özeti"
          className="border-b border-[var(--lg-border)] flex flex-col"
        >
          {/* Full-Bleed Edge-to-Edge Dark Cover Photo */}
          <div className="relative w-full h-[148px] sm:h-[192px] overflow-hidden bg-[#121418] border-b border-[var(--lg-border)]">
            {profile.coverUrl ? (
              <img
                src={profile.coverUrl}
                alt="Profil kapağı"
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-b from-[#1A1D24] via-[#121418] to-[#000000]" />
            )}

            {/* Top-Left Back Button */}
            {!isMe && (
              <button
                type="button"
                onClick={() => {
                  if (window.history.length > 1) navigate(-1);
                  else navigate("/");
                }}
                aria-label="Geri Dön"
                className="absolute top-3 left-3 sm:top-3.5 sm:left-4 z-10 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-[18px] h-[18px] stroke-[2.2]" />
              </button>
            )}

            {/* Cover Uploading Feedback */}
            {uploadingCover && (
              <div className="absolute bottom-3 right-3 z-10 h-8 px-3 rounded-full bg-black/80 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Kapak güncelleniyor...</span>
              </div>
            )}

            {/* Top-Right Circular Settings & More Controls */}
            <div className="absolute top-3 right-3 sm:top-3.5 sm:right-4 z-10 flex items-center gap-2">
              {isMe ? (
                <button
                  type="button"
                  onClick={() => navigate("/settings")}
                  aria-label="Ayarlar"
                  title="Hesap ve Profil Ayarları"
                  className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                >
                  <Settings className="w-[18px] h-[18px] stroke-[2]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowShare(true)}
                  aria-label="Profili Paylaş"
                  title="Profili Paylaş"
                  className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                >
                  <Share2 className="w-[17px] h-[17px] stroke-[2]" />
                </button>
              )}

              <Dropdown>
                <DropdownTrigger>
                  <div
                    role="button"
                    aria-label="Profil seçenekleri"
                    className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                  >
                    <MoreHorizontal className="w-[18px] h-[18px] stroke-[2.2]" />
                  </div>
                </DropdownTrigger>
                  <DropdownContent align="right" width="w-60">
                    {isMe && (
                      <>
                        <DropdownItem
                          icon={<Camera className="w-4 h-4" />}
                          onClick={() => coverFileRef.current?.click()}
                        >
                          Kapak Fotoğrafını Değiştir
                        </DropdownItem>
                        {!hasStories && (
                          <DropdownItem
                            icon={<Plus className="w-4 h-4" />}
                            onClick={() => useStoryCreateModalStore.getState().openStoryCreate()}
                          >
                            Hikâye Ekle
                          </DropdownItem>
                        )}
                        <DropdownDivider />
                      </>
                    )}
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
                          icon={<Gift className="w-4 h-4" />}
                          onClick={() => navigate("/invite")}
                        >
                          Arkadaşlarını Davet Et
                        </DropdownItem>
                        <DropdownItem
                          icon={<UserPlus className="w-4 h-4" />}
                          onClick={() => navigate("/notifications?tab=requests")}
                        >
                          Takip İstekleri
                        </DropdownItem>
                        <DropdownItem
                          icon={
                            <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-[#4ADE80] to-[#5EEAD4] text-[#062118] text-[9px] font-black flex items-center justify-center shrink-0">
                              1
                            </span>
                          }
                          onClick={() => useGencOneSheet.getState().openSheet("hub")}
                        >
                          Genç One Hesaplar Merkezi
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

          {/* 2. AVATAR OVERLAPPING BOTTOM-LEFT OF COVER + BLUE (+) BADGE ON OWN PROFILE */}
          <div className="px-4 sm:px-5 pb-4">
            <div className="flex items-end justify-between gap-3 -mt-11 sm:-mt-13 mb-3 relative z-10">
              <div className="relative shrink-0">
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
                    "rounded-full p-[3px] transition-transform ring-[4px] ring-[var(--md-sys-color-surface)]",
                    hasStories
                      ? hasUnviewedStories
                        ? "bg-[#1D9BF0] cursor-pointer hover:scale-[1.03] active:scale-95"
                        : "bg-slate-600/70 cursor-pointer"
                      : "bg-[var(--md-sys-color-surface)]"
                  )}
                >
                  <div className="rounded-full overflow-hidden bg-[var(--md-sys-color-surface)]">
                    <Avatar
                      url={profile.avatarUrl}
                      name={profile.displayName || profile.username}
                      size="xl"
                      className="w-[84px] h-[84px] sm:w-[98px] sm:h-[98px] rounded-full bg-[var(--md-sys-color-surface-container)]"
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
                    className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-[#1D9BF0] text-white border-[2.5px] border-[var(--md-sys-color-surface)] flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4 stroke-[2.75]" />
                    )}
                  </button>
                )}
              </div>

              {/* Right-Aligned Primary Pill Action ("Profili Düzenle" or Follow/Message) */}
              <div className="flex items-center gap-2 flex-wrap justify-end pt-12 sm:pt-14">
                {isMe ? (
                  <button
                    type="button"
                    onClick={() => setShowQuickEdit(true)}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-full border border-[var(--lg-border-outer)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[13.5px] font-semibold transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Edit3 className="w-4 h-4 stroke-[2] text-[var(--md-sys-color-primary)]" />
                    <span>Profili Düzenle</span>
                  </button>
                ) : (
                  <>
                    {followStatus === "accepted" && (
                      <Dropdown>
                        <DropdownTrigger>
                          <button
                            type="button"
                            aria-label="Gönderi bildirim tercihi"
                            title="Bildirim tercihleri"
                            className="min-w-[40px] h-10 px-2.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] inline-flex items-center justify-center transition-colors cursor-pointer"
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
                      className="h-10 px-4 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-2 text-sm font-semibold transition-colors active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Mesaj</span>
                    </button>

                    <button
                      type="button"
                      disabled={isFollowLoading}
                      onClick={handleFollow}
                      className={cn(
                        "h-10 px-5 rounded-full text-sm font-bold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 whitespace-nowrap",
                        followStatus !== "none"
                          ? "border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-error-container)] hover:text-[var(--md-sys-color-on-error-container)] hover:border-transparent"
                          : "lg-btn-primary"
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
                )}
              </div>
            </div>

            {/* Bold Name + Blue Verified Tick + Handle */}
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight leading-[1.15] text-[var(--md-sys-color-on-surface)] truncate max-w-full">
                  {profile.displayName || profile.username}
                </h1>
                {profile.isVerified && (
                  <VerifiedBadge
                    iconClassName="w-5 h-5"
                    showCategoryPill={false}
                    targetUser={{
                      username: profile.username,
                      displayName: profile.displayName,
                      avatarUrl: profile.avatarUrl,
                      isVerified: !!profile.isVerified,
                      isOfficialAccount: !!profile.isOfficialAccount,
                      verificationCategory: profile.verificationCategory,
                      verifiedAt: profile.verifiedAt,
                      createdAt: profile.createdAt,
                    }}
                  />
                )}
                {profile.supportBadge && (
                  <CoffeeSupportBadge
                    badge={profile.supportBadge}
                    holderUsername={profile.username}
                    compact
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] sm:text-[14.5px] text-[var(--md-sys-color-on-surface-variant)]">
                <span className="font-medium">@{profile.username}</span>
                {!isMe && profile.followsMe && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
                      Seni takip ediyor
                    </span>
                  </>
                )}
                {profile.isPrivate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium">
                      <Lock className="w-3 h-3" /> Gizli
                    </span>
                  </>
                )}
                {statusText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface)]">
                      {statusText}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Bio */}
            {profile.bio ? (
              <div className="mt-2 text-[14.5px] sm:text-[15.5px] leading-[1.55] text-[var(--md-sys-color-on-surface)]/92 whitespace-pre-wrap break-words max-w-2xl">
                <RichText text={profile.bio} />
              </div>
            ) : isMe ? (
              <button
                type="button"
                onClick={() => setShowQuickEdit(true)}
                className="mt-2 text-sm font-medium text-[var(--md-sys-color-primary)] hover:underline cursor-pointer block"
              >
                + Kendini tanıtan kısa bir biyografi ekle
              </button>
            ) : null}

            {/* Single-Row Compact Non-Overflowing Category Badge Strip */}
            <div className="mt-3.5 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] text-xs font-semibold shrink-0">
                <AccountTypeIcon
                  type={profile.accountType}
                  className="w-3.5 h-3.5 shrink-0 text-[var(--md-sys-color-primary)]"
                />
                <span>
                  {getAccountTypeMeta(profile.accountType).label}
                  {profile.accountCategory ? ` · ${profile.accountCategory}` : ""}
                </span>
              </span>

              {profile.isOfficialAccount && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] text-xs font-semibold shrink-0">
                  Resmî Hesap
                </span>
              )}

              {profile.isMinor && (
                <span
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] shrink-0"
                  title="Yüksek korumalı genç hesabı"
                >
                  <Shield className="w-3 h-3" /> 15-18 Genç
                </span>
              )}

              {profile.weeklyRank && (
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors tabular-nums shrink-0"
                >
                  <Trophy className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  <span>Haftalık #{profile.weeklyRank.rank}</span>
                </Link>
              )}
            </div>

            {/* Owner Quick-Action Buttons */}
            {isMe && (
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate("/analytics")}
                  className="lg-btn-outline inline-flex items-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <BarChart2 className="w-[16px] h-[16px] shrink-0 text-[var(--md-sys-color-primary)]" />
                  <span>İstatistikler</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/bookmarks")}
                  className="lg-btn-outline inline-flex items-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Bookmark className="w-[16px] h-[16px] shrink-0 text-[var(--md-sys-color-primary)]" />
                  <span>Kaydedilenler</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/analytics?view=account")}
                  className="lg-btn-outline inline-flex items-center gap-2.5 h-10 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-[17px] h-[17px] shrink-0" />
                  <span>Hesap türünü yönet</span>
                </button>

                {pendingFollowRequests.length > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate("/notifications?tab=requests")}
                    className="lg-btn-outline inline-flex items-center gap-2 h-10 px-4 rounded-full text-[13.5px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-[17px] h-[17px] text-[var(--md-sys-color-primary)] shrink-0" />
                    <span>İstekler</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold leading-none tabular-nums bg-[var(--md-sys-color-error)] text-white">
                      {pendingFollowRequests.length}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Single-Row Bold White Counters: Takip edilen · Takipçi · Gönderi */}
            <div className="mt-4 flex items-center flex-wrap gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={() => jumpToTab("following")}
                className="inline-flex items-baseline gap-1.5 group cursor-pointer"
              >
                <span className="text-[16px] sm:text-[17px] font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[#1D9BF0] transition-colors">
                  {profile.followingCount ?? 0}
                </span>
                <span className="text-[13.5px] sm:text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                  Takip edilen
                </span>
              </button>

              <button
                type="button"
                onClick={() => jumpToTab("followers")}
                className="inline-flex items-baseline gap-1.5 group cursor-pointer"
              >
                <span className="text-[16px] sm:text-[17px] font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[#1D9BF0] transition-colors">
                  {profile.followersCount ?? 0}
                </span>
                <span className="text-[13.5px] sm:text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                  Takipçi
                </span>
              </button>

              <button
                type="button"
                onClick={() => jumpToTab("posts")}
                className="inline-flex items-baseline gap-1.5 group cursor-pointer"
              >
                <span className="text-[16px] sm:text-[17px] font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)] group-hover:text-[#1D9BF0] transition-colors">
                  {profile.postsCount ?? 0}
                </span>
                <span className="text-[13.5px] sm:text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                  Gönderi
                </span>
              </button>
            </div>

            {/* Full-Width Large Paylaş Button */}
            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="lg-btn-outline mt-5 w-full h-12 rounded-full text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Share2 className="w-[18px] h-[18px]" />
              <span>Paylaş</span>
            </button>

            {/* Large Analizler Feature Card (Owner Only) */}
            {isMe && (
              <button
                type="button"
                onClick={() => navigate("/analytics")}
                className="mt-4 w-full text-left rounded-[22px] p-4 liquid-glass flex items-center gap-4 active:scale-[0.99] cursor-pointer group"
              >
                <div className="w-12 h-12 sm:w-[54px] sm:h-[54px] rounded-2xl bg-[var(--md-sys-color-primary)]/14 text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                  <BarChart2 className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[17px] sm:text-[18px] font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors leading-snug">
                    Analizler
                  </div>
                  <div className="text-[13.5px] sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                    Gönderilerinin ve hesabının detaylı analiz stüdyosu
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container-high)]/70 border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </button>
            )}

            {/* Subtle Metadata, Links, Badges & Mutuals (Only when populated) */}
            {(profile.location ||
              profile.website ||
              socialLinks.length > 0 ||
              interests.length > 0 ||
              (profile.badgesCount ?? 0) > 0 ||
              (profile.mutualFollowers && profile.mutualFollowers.length > 0)) && (
              <div className="mt-5 space-y-3">
                {(profile.location || profile.website || socialLinks.length > 0) && (
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] sm:text-sm text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    {profile.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 shrink-0 opacity-75" />
                        <span>{profile.location}</span>
                      </span>
                    )}

                    {profile.website && (
                      <span className="inline-flex items-center gap-1.5">
                        <LinkIcon className="w-4 h-4 shrink-0 opacity-75" />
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
                          <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                        </a>
                      </span>
                    )}

                    {socialLinks.map((link, idx) => (
                      <a
                        key={`${link.platform}-${idx}`}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors"
                      >
                        <Globe className="w-4 h-4 opacity-70" />
                        <span>
                          {link.label || SOCIAL_LABEL_MAP[link.platform] || link.platform}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                      </a>
                    ))}

                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 shrink-0 opacity-75" />
                      <span>
                        {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
                          month: "long",
                          year: "numeric",
                        })}{" "}
                        katıldı
                      </span>
                    </span>
                  </div>
                )}

                {interests.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {interests.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => navigate(`/explore?q=${encodeURIComponent(topic)}`)}
                        className="gs-chip text-xs"
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                )}

                {(profile.badgesCount ?? 0) > 0 && (
                  <div className="block w-full">
                    <UserBadges
                      userId={profile.id}
                      holderUsername={profile.username}
                      compact
                    />
                  </div>
                )}

                {profile.mutualFollowers && profile.mutualFollowers.length > 0 && (
                  <div className="flex items-center gap-2.5">
                    <div className="flex -space-x-2 shrink-0">
                      {profile.mutualFollowers.slice(0, 3).map((mf: any) => (
                        <Avatar
                          key={mf.id}
                          url={mf.avatarUrl}
                          name={mf.displayName || mf.username}
                          size="xs"
                          className="w-7 h-7 ring-2 ring-[var(--md-sys-color-surface)]"
                        />
                      ))}
                    </div>
                    <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-tight">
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
              </div>
            )}
          </div>
        </section>

        {/* 4. ORGANIZED SECONDARY SECTIONS */}
        <div className="py-4 space-y-4 px-4">
          {/* Pending Follow Requests (Owner Only) */}
          {isMe && pendingFollowRequests.length > 0 && (
            <div className="rounded-2xl border border-[var(--md-sys-color-primary)]/30 bg-[var(--md-sys-color-primary-container)]/50 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                    Bekleyen Takip İstekleri ({pendingFollowRequests.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/notifications?tab=requests")}
                  className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0 cursor-pointer"
                >
                  Tümünü Yönet →
                </button>
              </div>
              <div className="divide-y divide-[var(--lg-border)]">
                {pendingFollowRequests.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3"
                  >
                    <div
                      onClick={() => navigate(`/profile/${req.username}`)}
                      className="flex items-center gap-3 min-w-0 cursor-pointer"
                    >
                      <Avatar
                        url={req.avatarUrl}
                        name={req.displayName || req.username}
                        size="sm"
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                          {req.displayName || req.username}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          @{req.username}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={processingReqId === req.id}
                        onClick={() => handleAcceptFollowRequest(req.id)}
                        className="lg-btn-primary h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Onayla</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingReqId === req.id}
                        onClick={() => handleRejectFollowRequest(req.id)}
                        className="h-9 px-3 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reddet</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Featured Highlight Card */}
          {featuredHighlight &&
            (featuredHighlight.url ? (
              <a
                href={featuredHighlight.url}
                target="_blank"
                rel="noopener noreferrer"
                className="m3-card px-5 py-4 flex items-center justify-between gap-4 hover:border-[var(--md-sys-color-primary)]/45 transition-colors group"
              >
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                    {featuredHighlight.title}
                  </div>
                  {featuredHighlight.subtitle && (
                    <div className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                      {featuredHighlight.subtitle}
                    </div>
                  )}
                </div>
                <ArrowUpRight className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0" />
              </a>
            ) : (
              <div className="m3-card px-5 py-4">
                <div className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  {featuredHighlight.title}
                </div>
                {featuredHighlight.subtitle && (
                  <div className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    {featuredHighlight.subtitle}
                  </div>
                )}
              </div>
            ))}

          {/* Public Creator / Developer Impact Summary */}
          {profile.publicAnalyticsSummary && !profile.isMinor && (
            <div className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                <BarChart2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                <span>Üretici Etki Özeti</span>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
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

          {/* Story Highlights Strip */}
          {(!profile.isPrivate || isMe || followStatus === "accepted") &&
            (isMe || highlights.length > 0) && (
              <div aria-label="Hikâye Öne Çıkanları" className="pt-1">
                {highlightsLoading && highlights.length === 0 ? (
                  <div className="flex items-center gap-5 overflow-x-auto no-scrollbar py-1">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="flex flex-col items-center gap-2 shrink-0">
                        <SkeletonCircle className="w-[72px] h-[72px] sm:w-[82px] sm:h-[82px]" />
                        <Skeleton className="h-3 w-14 rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-start gap-5 overflow-x-auto no-scrollbar py-1">
                    {isMe && (
                      <button
                        type="button"
                        onClick={() =>
                          setHighlightModalState({ open: true, mode: "create", highlight: null })
                        }
                        aria-label="Yeni öne çıkan oluştur"
                        className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer"
                      >
                        <div className="w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-full border border-[var(--lg-border-outer)] group-hover:border-[#1D9BF0] bg-transparent flex items-center justify-center text-[var(--md-sys-color-on-surface)] group-hover:text-[#1D9BF0] transition-colors active:scale-95">
                          <Plus className="w-6 h-6 stroke-[1.9]" />
                        </div>
                        <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] truncate max-w-[74px] text-center leading-tight">
                          + Yeni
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
                          className="flex flex-col items-center gap-2 shrink-0 group relative"
                        >
                          <button
                            type="button"
                            onClick={(e) => handleOpenHighlight(hl.id, e)}
                            aria-label={`${hl.title} öne çıkanını aç (${hl.itemsCount} hikâye)`}
                            className="relative w-[72px] h-[72px] sm:w-[82px] sm:h-[82px] rounded-full p-[3px] border-[1.5px] border-[var(--lg-border)] group-hover:border-[var(--md-sys-color-primary)]/70 transition-all active:scale-95 cursor-pointer"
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
                                  <ImageIcon className="w-6 h-6 text-[var(--md-sys-color-on-surface-variant)]" />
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
                              className="absolute top-0 right-0 w-7 h-7 rounded-full bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] shadow-sm flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[var(--md-sys-color-primary)] transition-opacity cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <span className="text-xs font-medium text-[var(--md-sys-color-on-surface)] truncate max-w-[84px] text-center leading-tight">
                            {hl.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

          {/* Communities Strip */}
          {communitiesList.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-2">
                  <Compass className="w-4 h-4" />
                  <span>Üye Olduğu Topluluklar</span>
                </span>
                <Link
                  to="/communities"
                  className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline"
                >
                  Keşfet →
                </Link>
              </div>
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
                {communitiesList.map((c) => (
                  <Link
                    key={c.id}
                    to={`/communities/${c.slug}`}
                    className="shrink-0 flex items-center gap-3 px-4 py-3 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-primary)]/40 transition-colors group"
                  >
                    <Avatar
                      url={c.avatarUrl}
                      name={c.name}
                      size="sm"
                      className="w-10 h-10 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 max-w-[190px]">
                      <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate">
                        {c.name}
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {c.category} · {COMMUNITY_ROLE_LABELS[c.role] || "Üye"}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* PRIVATE ACCOUNT LOCK OR TABS & CONTENT */}
        {profile.isPrivate && !isMe && followStatus !== "accepted" ? (
          <div className="my-10">
            <div className="m3-card p-8 sm:p-12 max-w-lg mx-auto text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center">
                <Lock className="w-7 h-7 stroke-[1.9]" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Bu Hesap Gizli
                </h3>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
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
            {/* STICKY UNDERLINE PROFILE TABS */}
            <div
              ref={tabsSectionRef}
              className="sticky top-0 z-20 gs-underline-tabs px-2 sm:px-4 flex items-center justify-between gap-2"
              role="tablist"
              aria-label="Profil Sekmeleri"
            >
              <div className="flex items-stretch overflow-x-auto no-scrollbar flex-1">
                {visibleTabs.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveTab(tab.id)}
                      className="gs-underline-tab"
                    >
                      <span>{tab.label}</span>
                      {typeof tab.count === "number" && (
                        <span className="text-xs font-normal tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTab === "posts" && (
                <div className="flex items-center gap-0.5 shrink-0 pl-1">
                  <button
                    type="button"
                    onClick={() => setPostsViewMode("grid")}
                    aria-label="Izgara Görünümü"
                    title="Izgara Görünümü"
                    className={cn(
                      "w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer",
                      postsViewMode === "grid"
                        ? "bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)]"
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
                      "w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer",
                      postsViewMode === "feed"
                        ? "bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)]"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* TAB PANELS */}
            <div className="flex-1 w-full">
              {/* 1. Posts Tab (Grid or Feed View) */}
              {activeTab === "posts" && (
                <div>
                  {quizStats && quizStats.totalQuizes > 0 && (
                    <div className="px-4 pt-4">
                      <button
                        type="button"
                        onClick={() => setActiveTab("quiz")}
                        className="m3-card px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer text-left w-full"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                            <Trophy className="w-4.5 h-4.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                              Genç Quiz Performansı
                            </div>
                            <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums mt-0.5">
                              {quizStats.totalScore?.toLocaleString() || 0} Puan ·{" "}
                              {quizStats.wins || 0} Galibiyet · %{quizStats.accuracyRate || 0} Doğruluk
                            </div>
                          </div>
                        </div>
                        <ArrowUpRight className="w-4.5 h-4.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      </button>
                    </div>
                  )}

                  {postsQuery.loading ? (
                    postsViewMode === "grid" ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-4">
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <Skeleton key={n} className="aspect-square w-full rounded-xl" />
                        ))}
                      </div>
                    ) : (
                      <div className="p-4">
                        <SkeletonList count={3} />
                      </div>
                    )
                  ) : postsQuery.data.length > 0 ? (
                    postsViewMode === "grid" ? (
                      <div className="space-y-4 p-4">
                        {renderPostGrid(postsQuery.data)}
                        {postsQuery.hasMore && (
                          <div className="flex justify-center pt-2">
                            <Button
                              variant="secondary"
                              size="md"
                              isLoading={postsQuery.loadingMore}
                              onClick={postsQuery.loadMore}
                            >
                              Daha Fazla Yükle
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full">
                        <InfiniteScroll
                          items={postsQuery.data}
                          hasMore={postsQuery.hasMore}
                          isLoading={postsQuery.loadingMore}
                          onLoadMore={postsQuery.loadMore}
                          renderItem={(post, idx) => (
                            <div key={post.id}>
                              <PostCard
                                post={post.user ? post : { ...post, user: profile }}
                                index={idx}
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
                    <div className="py-10 px-4 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<FileText className="w-8 h-8" />}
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
                    <div className="px-4 py-4 border-t border-[var(--lg-border)]">
                      <div className="flex items-center justify-between mb-3 px-0.5">
                        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                          Öne Çıkan Projeler
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab("projects")}
                          className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                        >
                          Tümünü Gör ({userProjects.length})
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {userProjects.slice(0, 2).map((proj) => (
                          <div
                            key={proj.id}
                            onClick={() => navigate(`/projects/${proj.id}`)}
                            className="m3-card overflow-hidden hover:border-[var(--md-sys-color-primary)]/40 transition-all cursor-pointer group"
                          >
                            {proj.imageUrl ? (
                              <div className="h-36 sm:h-40 w-full overflow-hidden bg-[var(--md-sys-color-surface-container)]">
                                <img
                                  src={proj.imageUrl}
                                  alt={proj.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                />
                              </div>
                            ) : (
                              <div className="h-28 w-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center">
                                <Rocket className="w-6 h-6 text-[var(--md-sys-color-primary)]" />
                              </div>
                            )}
                            <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <h4 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)] line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                  {proj.title}
                                </h4>
                                <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                                  {proj.category || proj.status}
                                </span>
                              </div>
                              <ArrowUpRight className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0 transition-colors" />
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
                <div className="space-y-5">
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
                            "px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
                            mediaSubFilter === f.id
                              ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          )}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <span className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {mediaQuery.data.length} medya gönderisi
                    </span>
                  </div>

                  {mediaQuery.loading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <Skeleton key={n} className="aspect-square w-full rounded-2xl" />
                      ))}
                    </div>
                  ) : mediaQuery.data.length > 0 ? (
                    <div className="space-y-5">
                      {renderPostGrid(mediaQuery.data)}
                      {mediaQuery.hasMore && (
                        <div className="flex justify-center pt-2">
                          <Button
                            variant="secondary"
                            size="md"
                            isLoading={mediaQuery.loadingMore}
                            onClick={mediaQuery.loadMore}
                          >
                            Daha Fazla Yükle
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-12 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<ImageIcon className="w-8 h-8" />}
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

              {/* 2.5 Replies Tab (Yanıtlar & Alıntılar) */}
              {activeTab === "replies" && (() => {
                const replyPosts = postsQuery.data.filter(
                  (p: any) => Boolean(p.quotedPost || p.parentId || p.replyToId || (typeof p.content === "string" && p.content.trim().startsWith("@")))
                );
                return (
                  <div className="w-full">
                    {postsQuery.loading ? (
                      <div className="p-4">
                        <SkeletonList count={3} />
                      </div>
                    ) : replyPosts.length > 0 ? (
                      <div className="w-full flex flex-col">
                        {replyPosts.map((post: any, idx: number) => (
                          <PostCard
                            key={post.id}
                            post={post.user ? post : { ...post, user: profile }}
                            index={idx}
                            onPostDeleted={(id) =>
                              postsQuery.setData((prev) => prev.filter((p) => p.id !== id))
                            }
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 px-4 max-w-md mx-auto text-center">
                        <EmptyState
                          icon={<MessageCircle className="w-8 h-8" />}
                          title="Henüz Yanıt Yok"
                          description={
                            isMe
                              ? "Gönderilere yanıt verdiğinde veya alıntıladığında burada listelenir."
                              : "Bu kullanıcının henüz yanıt veya alıntı paylaşımı bulunmuyor."
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 2.6 About Tab (Hakkında) */}
              {activeTab === "about" && (
                <div className="p-4 sm:p-5 space-y-5">
                  <div className="space-y-3 border-b border-[var(--lg-border)] pb-4">
                    <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      Profil Bilgileri
                    </h3>
                    {profile.bio && (
                      <p className="text-sm text-[var(--md-sys-color-on-surface)]/90 leading-relaxed whitespace-pre-wrap">
                        {profile.bio}
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[var(--md-sys-color-on-surface-variant)] pt-1">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#1D9BF0] shrink-0" />
                        <span>
                          {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}{" "}
                          tarihinde katıldı
                        </span>
                      </div>
                      {profile.location && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#1D9BF0] shrink-0" />
                          <span>{profile.location}</span>
                        </div>
                      )}
                      {profile.website && (
                        <div className="flex items-center gap-2 min-w-0">
                          <LinkIcon className="w-4 h-4 text-[#1D9BF0] shrink-0" />
                          <a
                            href={
                              profile.website.startsWith("http")
                                ? profile.website
                                : `https://${profile.website}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1D9BF0] hover:underline truncate"
                          >
                            {profile.website.replace(/^https?:\/\//, "")}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {interests.length > 0 && (
                    <div className="space-y-2.5 border-b border-[var(--lg-border)] pb-4">
                      <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        İlgi Alanları
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {interests.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => navigate(`/explore?q=${encodeURIComponent(topic)}`)}
                            className="gs-chip text-xs"
                          >
                            {topic}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        Rozetler &amp; Genç Quiz
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("quiz")}
                        className="text-xs font-semibold text-[#1D9BF0] hover:underline cursor-pointer"
                      >
                        Detayları Gör →
                      </button>
                    </div>
                    <UserBadges userId={profile.id} holderUsername={profile.username} />
                  </div>
                </div>
              )}

              {/* 3. Projects Tab */}
              {activeTab === "projects" && profile && <ProfileProjects userId={profile.id} />}

              {/* 4. Followers / Following Tabs */}
              {(activeTab === "followers" || activeTab === "following") &&
                ((activeTab === "followers" ? followersQuery : followingQuery).loading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="m3-card flex items-center gap-3.5 p-4 sm:p-5">
                        <SkeletonCircle size="md" />
                        <div className="space-y-1.5 flex-1">
                          <Skeleton className="h-4 w-40 rounded-md" />
                          <Skeleton className="h-3 w-24 rounded-md" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (activeTab === "followers" ? followersQuery : followingQuery).data.length > 0 ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {(activeTab === "followers" ? followersQuery : followingQuery).data.map(
                        (u: any) => {
                          const userItem = u.follower || u.following || u;
                          return (
                            <Link
                              key={userItem.id}
                              to={`/profile/${userItem.username}`}
                              className="m3-card flex items-center gap-4 p-4 sm:p-5 hover:border-[var(--md-sys-color-primary)]/40 transition-colors group"
                            >
                              <Avatar
                                url={userItem.avatarUrl}
                                name={userItem.displayName || userItem.username}
                                size="md"
                                className="w-12 h-12 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate text-sm sm:text-[15px]">
                                    {userItem.displayName || userItem.username}
                                  </span>
                                  {userItem.isVerified && (
                                    <VerifiedBadge
                                      iconClassName="w-4 h-4"
                                      withModal={false}
                                      targetUser={{
                                        username: userItem.username,
                                        isVerified: !!userItem.isVerified,
                                      }}
                                    />
                                  )}
                                </div>
                                <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                  @{userItem.username}
                                </p>
                                {userItem.bio && (
                                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate mt-1">
                                    {userItem.bio}
                                  </p>
                                )}
                              </div>
                              <span className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-primary)] shrink-0 whitespace-nowrap">
                                Profili Gör
                              </span>
                            </Link>
                          );
                        }
                      )}
                    </div>

                    {(activeTab === "followers" ? followersQuery : followingQuery).hasMore && (
                      <div className="flex justify-center pt-2">
                        <Button
                          variant="secondary"
                          size="md"
                          isLoading={
                            (activeTab === "followers" ? followersQuery : followingQuery)
                              .loadingMore
                          }
                          onClick={
                            (activeTab === "followers" ? followersQuery : followingQuery).loadMore
                          }
                        >
                          Daha Fazla Yükle
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-12 max-w-md mx-auto text-center">
                    <EmptyState
                      icon={
                        activeTab === "followers" ? (
                          <Users className="w-8 h-8" />
                        ) : (
                          <UserCheck className="w-8 h-8" />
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
                <div className="space-y-6">
                  {/* Impact & Ranking Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
                    <div className="m3-card p-5 space-y-1.5">
                      <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Alınan Beğeni
                      </span>
                      <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {Number(profile.totalLikesReceived || 0).toLocaleString("tr-TR")}
                      </p>
                    </div>
                    <div className="m3-card p-5 space-y-1.5">
                      <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Kazanılan Rozet
                      </span>
                      <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--md-sys-color-primary)]">
                        {profile.badgesCount ?? 0}
                      </p>
                    </div>
                    <div className="m3-card p-5 space-y-1.5">
                      <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Haftalık Sıra
                      </span>
                      <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {profile.weeklyRank ? `#${profile.weeklyRank.rank}` : "—"}
                      </p>
                    </div>
                    <div className="m3-card p-5 space-y-1.5">
                      <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        Topluluk Üyeliği
                      </span>
                      <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {communitiesList.length}
                      </p>
                    </div>
                  </div>

                  {/* Full Earned Badges Section */}
                  <UserBadges userId={profile.id} holderUsername={profile.username} />

                  {/* Genç Quiz Performance */}
                  <div className="flex items-center justify-between gap-4 pt-2 flex-wrap">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 tracking-tight">
                        <Gamepad2 className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
                        <span>Genç Quiz İstatistikleri</span>
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {profile.displayName || profile.username} kullanıcısının bilgi yarışması
                        performansı.
                      </p>
                    </div>

                    {isMe && (
                      <Button variant="primary" size="md" onClick={() => navigate("/quiz")}>
                        Quiz Odalarına Git
                      </Button>
                    )}
                  </div>

                  {quizStats && quizStats.totalQuizes > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
                      <div className="m3-card p-5 text-center space-y-1.5">
                        <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Katıldığı
                        </span>
                        <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                          {quizStats.totalQuizes}
                        </p>
                      </div>

                      <div className="m3-card p-5 text-center space-y-1.5">
                        <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Galibiyet
                        </span>
                        <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {quizStats.wins || 0}
                        </p>
                      </div>

                      <div className="m3-card p-5 text-center space-y-1.5">
                        <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Toplam Puan
                        </span>
                        <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                          {quizStats.totalScore?.toLocaleString() || 0}
                        </p>
                      </div>

                      <div className="m3-card p-5 text-center space-y-1.5">
                        <span className="text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          Doğruluk
                        </span>
                        <p className="text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--md-sys-color-primary)]">
                          %{quizStats.accuracyRate || 0}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="m3-card p-8 sm:p-10 text-center space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] mx-auto flex items-center justify-center">
                        <Award className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <h4 className="font-bold text-base text-[var(--md-sys-color-on-surface)]">
                          Henüz Tamamlanan Quiz Yok
                        </h4>
                        <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-md mx-auto leading-relaxed">
                          {isMe
                            ? "Genç Quiz odalarına katılarak veya yeni bir oda kurarak yarışmaya başlayabilir ve ilk puanlarını kazanabilirsin."
                            : "Bu kullanıcı henüz kayıtlı bir quiz yarışmasına katılmadı."}
                        </p>
                      </div>
                      {isMe && (
                        <Button variant="primary" size="md" onClick={() => navigate("/quiz")}>
                          Quiz&apos;e Başla
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 6. Liked Posts Tab (Owner Only) */}
              {activeTab === "likes" && isMe && (
                <div className="space-y-4 max-w-3xl">
                  {likesQuery.loading ? (
                    <SkeletonList count={3} />
                  ) : likesQuery.data.length > 0 ? (
                    <InfiniteScroll
                      items={likesQuery.data}
                      hasMore={likesQuery.hasMore}
                      isLoading={likesQuery.loadingMore}
                      onLoadMore={likesQuery.loadMore}
                      renderItem={(post) => (
                        <div key={post.id} className="mb-4">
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
                    <div className="py-12 max-w-md mx-auto text-center">
                      <EmptyState
                        icon={<Heart className="w-8 h-8" />}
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

            </div>
          </>
        )}
      </div>

      {/* FLOATING CREATE POST BUTTON (OWNER ONLY) */}
      {isMe && (
        <button
          type="button"
          onClick={() => navigate("/create")}
          aria-label="Yeni Gönderi Oluştur"
          title="Yeni Gönderi Oluştur"
          className="fixed right-4 sm:right-6 bottom-[calc(84px+env(safe-area-inset-bottom,0px))] md:bottom-8 md:right-8 z-30 w-14 h-14 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] ring-4 ring-[var(--md-sys-color-primary)]/20 shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Plus className="w-7 h-7 stroke-[2.5]" />
        </button>
      )}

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
