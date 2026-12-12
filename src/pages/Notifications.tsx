import { useSEO } from "../hooks/useSEO";
import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router";
import {
  Heart,
  MessageCircle,
  UserPlus,
  Bell,
  Megaphone,
  Repeat2,
  CheckCircle2,
  Users,
  CheckCheck,
  Settings,
  AtSign,
  ShieldAlert,
  Shield,
  Gamepad2,
  Rocket,
  Mail,
  FileText,
  XCircle,
  Sparkles,
  BellRing,
  Loader2,
} from "lucide-react";
import { fetchApi } from "../lib/api";
import { Avatar } from "../components/ui/Avatar";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { formatTimeAgo, cn } from "../lib/utils";
import { usePagination } from "../hooks/usePagination";
import { useWebPush } from "../hooks/useWebPush";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton, SkeletonCircle } from "../components/ui/Skeleton";
import { toast } from "../components/ui/Toast";
import { useSearchParams } from "react-router";
import { Check, X, UserCheck, Lock } from "lucide-react";

type NotifFilter = "all" | "requests" | "security" | "follow" | "like" | "comment" | "mention";

interface FollowRequestItem {
  id: number;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isVerified?: boolean;
  createdAt?: string;
}

interface NotificationDetails {
  icon: React.ReactNode;
  badgeBg: string;
  text: string;
  preview?: string | null;
  secondaryLabel?: string | null;
}

function truncateText(text?: string | null, max = 140): string | null {
  if (!text) return null;
  const cleaned = text.trim();
  if (!cleaned) return null;
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

function extractTeamSlug(content?: string | null): string | null {
  if (!content) return null;
  const match = content.match(/\/teams\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

function extractQuizCode(content?: string | null): string | null {
  if (!content) return null;
  const match = content.match(/Oda Kodu:\s*([A-Z0-9]{4,10})/i);
  return match ? match[1].toUpperCase() : null;
}

function cleanDisplayContent(content?: string | null): string | null {
  if (!content) return null;
  return content.replace(/\s*\(\/teams\/[a-zA-Z0-9_-]+\)/g, "").trim() || null;
}

export function Notifications() {
  useSEO({ allowIndexing: false, title: "Bildirimler | Genç Sosyal" });
  const {
    data: notifications,
    loading,
    loadingMore,
    hasMore,
    loadInitial,
    loadMore,
    setData,
  } = usePagination("/notifications");
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") as NotifFilter | null;
  const [filter, setFilter] = useState<NotifFilter>(() =>
    initialTab &&
    ["all", "requests", "security", "follow", "like", "comment", "mention"].includes(initialTab)
      ? initialTab
      : "all"
  );
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const [followedBackIds, setFollowedBackIds] = useState<Set<number>>(new Set());
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [processingRequestIds, setProcessingRequestIds] = useState<Set<number>>(new Set());
  const [handledRequestNotifActors, setHandledRequestNotifActors] = useState<
    Record<number, "accepted" | "rejected">
  >({});
  const [pushBannerDismissed, setPushBannerDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("gs_push_banner_dismissed") === "1";
    } catch {
      return false;
    }
  });
  const webPush = useWebPush();
  const navigate = useNavigate();

  const handleEnablePushFromBanner = async () => {
    try {
      await webPush.enablePush();
      toast.success("Anlık Web Push bildirimleri açıldı!");
    } catch (err: any) {
      toast.error(err?.message || "Web Push bildirimleri açılamadı.");
    }
  };

  const handleDismissPushBanner = () => {
    setPushBannerDismissed(true);
    try {
      sessionStorage.setItem("gs_push_banner_dismissed", "1");
    } catch {}
  };

  const loadFollowRequests = async () => {
    setLoadingRequests(true);
    try {
      const res = await fetchApi("/users/me/follow-requests");
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setFollowRequests(json.data);
      }
    } catch {
      // ignore if unauthenticated
    } finally {
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    loadInitial();
    loadFollowRequests();
  }, [loadInitial]);

  useEffect(() => {
    const tabParam = searchParams.get("tab") as NotifFilter | null;
    if (
      tabParam &&
      ["all", "requests", "security", "follow", "like", "comment", "mention"].includes(tabParam)
    ) {
      setFilter(tabParam);
    }
  }, [searchParams]);

  const handleAcceptRequest = async (e: React.MouseEvent, followerId: number) => {
    e.stopPropagation();
    if (!followerId || processingRequestIds.has(followerId)) return;
    setProcessingRequestIds((prev) => new Set(prev).add(followerId));
    try {
      const res = await fetchApi(`/users/me/follow-requests/${followerId}/accept`, {
        method: "POST",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success !== false) {
        setFollowRequests((prev) => prev.filter((r) => r.id !== followerId));
        setHandledRequestNotifActors((prev) => ({ ...prev, [followerId]: "accepted" }));
        toast.success("Takip isteği onaylandı.");
      } else {
        toast.error(json?.error?.message || "İstek onaylanamadı.");
      }
    } catch {
      toast.error("İstek onaylanırken bağlantı hatası oluştu.");
    } finally {
      setProcessingRequestIds((prev) => {
        const next = new Set(prev);
        next.delete(followerId);
        return next;
      });
    }
  };

  const handleRejectRequest = async (e: React.MouseEvent, followerId: number) => {
    e.stopPropagation();
    if (!followerId || processingRequestIds.has(followerId)) return;
    setProcessingRequestIds((prev) => new Set(prev).add(followerId));
    try {
      const res = await fetchApi(`/users/me/follow-requests/${followerId}/reject`, {
        method: "POST",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success !== false) {
        setFollowRequests((prev) => prev.filter((r) => r.id !== followerId));
        setHandledRequestNotifActors((prev) => ({ ...prev, [followerId]: "rejected" }));
        toast.info("Takip isteği reddedildi.");
      } else {
        toast.error(json?.error?.message || "İstek reddedilemedi.");
      }
    } catch {
      toast.error("İstek reddedilirken bağlantı hatası oluştu.");
    } finally {
      setProcessingRequestIds((prev) => {
        const next = new Set(prev);
        next.delete(followerId);
        return next;
      });
    }
  };

  const handleMarkAllAsRead = async () => {
    if (isMarkingRead) return;
    setIsMarkingRead(true);
    try {
      await fetchApi("/notifications/read", { method: "PUT" });
      setData((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success("Tüm bildirimler okundu olarak işaretlendi.");
    } catch (err) {
      console.error(err);
    } finally {
      setIsMarkingRead(false);
    }
  };

  const getNotificationDetails = (notif: any): NotificationDetails => {
    const rawType = String(notif.type || "").trim();
    const type = rawType.toLowerCase();
    const communityName = notif.community?.name ? `"${notif.community.name}"` : "bir";
    const projectTitle = notif.project?.title ? `"${notif.project.title}"` : null;
    const postSnippet = truncateText(notif.post?.content, 130);
    const commentSnippet = truncateText(notif.comment?.content, 140);
    const projectCommentSnippet = truncateText(notif.projectComment?.content, 140);
    const customContent = truncateText(cleanDisplayContent(notif.content), 220);

    switch (type) {
      case "like":
        return {
          icon: <Heart className="w-3 h-3 text-white fill-white" />,
          badgeBg: "bg-rose-500",
          text: "gönderini beğendi.",
          preview: postSnippet,
        };
      case "reaction":
        return {
          icon: <Sparkles className="w-3 h-3 text-white" />,
          badgeBg: "bg-rose-500",
          text: "gönderine tepki bıraktı.",
          preview: postSnippet,
        };
      case "project_like":
        return {
          icon: <Heart className="w-3 h-3 text-white fill-white" />,
          badgeBg: "bg-rose-500",
          text: projectTitle ? `${projectTitle} projeni beğendi.` : "projeni beğendi.",
          preview: customContent,
        };
      case "comment":
        return {
          icon: <MessageCircle className="w-3 h-3 text-white fill-white" />,
          badgeBg: "bg-emerald-500",
          text: "gönderine yorum yaptı:",
          preview: commentSnippet || postSnippet,
        };
      case "comment_reply":
        return {
          icon: <MessageCircle className="w-3 h-3 text-white fill-white" />,
          badgeBg: "bg-emerald-600",
          text: "yorumuna yanıt verdi:",
          preview: commentSnippet || postSnippet,
        };
      case "project_comment":
        return {
          icon: <MessageCircle className="w-3 h-3 text-white fill-white" />,
          badgeBg: "bg-emerald-500",
          text: projectTitle ? `${projectTitle} projene yorum yaptı:` : "projene yorum yaptı:",
          preview: projectCommentSnippet || customContent,
        };
      case "follow":
        return {
          icon: <UserPlus className="w-3 h-3 text-white" />,
          badgeBg: "bg-blue-600",
          text: "seni takip etmeye başladı.",
        };
      case "follow_request":
        return {
          icon: <UserPlus className="w-3 h-3 text-white" />,
          badgeBg: "bg-blue-600",
          text: "sana takip isteği gönderdi.",
        };
      case "follow_accepted":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: "takip isteğini kabul etti.",
        };
      case "repost":
        return {
          icon: <Repeat2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-teal-500",
          text: "gönderini yeniden paylaştı.",
          preview: postSnippet,
        };
      case "mention":
        return {
          icon: <AtSign className="w-3 h-3 text-white" />,
          badgeBg: "bg-amber-500",
          text: notif.commentId ? "bir yorumda senden bahsetti:" : "bir gönderide senden bahsetti:",
          preview: commentSnippet || postSnippet,
        };
      case "post":
        return {
          icon: <FileText className="w-3 h-3 text-white" />,
          badgeBg: "bg-blue-600",
          text: "yeni bir gönderi paylaştı:",
          preview: postSnippet,
        };
      case "post_collaborator_invite":
        return {
          icon: <Users className="w-3 h-3 text-white" />,
          badgeBg: "bg-indigo-600",
          text: "seni bir gönderiye ortak yazar olarak davet etti.",
          preview: postSnippet,
          secondaryLabel: "Davetleri görüntülemek için tıkla →",
        };
      case "post_collaborator_accepted":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: "gönderi ortak yazarlık davetini kabul etti.",
          preview: postSnippet,
        };
      case "post_collaborator_rejected":
        return {
          icon: <XCircle className="w-3 h-3 text-white" />,
          badgeBg: "bg-slate-500",
          text: "gönderi ortak yazarlık davetini reddetti.",
          preview: postSnippet,
        };
      case "project_collaborator_invite":
        return {
          icon: <Rocket className="w-3 h-3 text-white" />,
          badgeBg: "bg-indigo-600",
          text: projectTitle
            ? `seni ${projectTitle} projesine iş birlikçi olarak davet etti.`
            : "seni bir projeye iş birlikçi olarak davet etti.",
          secondaryLabel: "Davetleri görüntülemek için tıkla →",
        };
      case "project_collaborator_accepted":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: projectTitle
            ? `${projectTitle} projesi için iş birliği davetini kabul etti.`
            : "proje iş birliği davetini kabul etti.",
        };
      case "project_collaborator_rejected":
        return {
          icon: <XCircle className="w-3 h-3 text-white" />,
          badgeBg: "bg-slate-500",
          text: projectTitle
            ? `${projectTitle} projesi için iş birliği davetini reddetti.`
            : "proje iş birliği davetini reddetti.",
        };
      case "team_invitation":
        return {
          icon: <Shield className="w-3 h-3 text-white" />,
          badgeBg: "bg-violet-600",
          text: customContent
            ? `seni ${customContent} ekibine davet etti.`
            : "seni takımına davet etti.",
          secondaryLabel: "Takımları görüntüle →",
        };
      case "team_join_request":
        return {
          icon: <Shield className="w-3 h-3 text-white" />,
          badgeBg: "bg-violet-600",
          text: customContent
            ? `${customContent} için katılım isteği gönderdi.`
            : "takımına katılma isteği gönderdi.",
          secondaryLabel: "Başvuruyu incele →",
        };
      case "team_member_joined":
        return {
          icon: <Users className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: customContent
            ? `${customContent} ekibine katıldı.`
            : "takımına katıldı.",
        };
      case "team_request_approved":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: customContent
            ? `${customContent} için katılım isteğini onayladı.`
            : "takıma katılma isteğini onayladı.",
        };
      case "community_join_request":
        return {
          icon: <Users className="w-3 h-3 text-white" />,
          badgeBg: "bg-blue-600",
          text: `${communityName} topluluğuna katılma isteği gönderdi.`,
        };
      case "community_request_accepted":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: `${communityName} topluluğuna katılma isteğini onayladı.`,
        };
      case "community_request_rejected":
        return {
          icon: <XCircle className="w-3 h-3 text-white" />,
          badgeBg: "bg-rose-500",
          text: `${communityName} topluluğuna katılma isteğini reddetti.`,
        };
      case "community_role_updated":
        return {
          icon: <Shield className="w-3 h-3 text-white" />,
          badgeBg: "bg-indigo-600",
          text: `${communityName} topluluğundaki rolünü güncelledi.`,
        };
      case "community_removed":
        return {
          icon: <XCircle className="w-3 h-3 text-white" />,
          badgeBg: "bg-rose-500",
          text: `seni ${communityName} topluluğundan çıkardı.`,
        };
      case "quiz_invite":
        return {
          icon: <Gamepad2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-indigo-600",
          text: "seni Genç Quiz odasına davet etti.",
          preview: customContent,
          secondaryLabel: "Quiz odasına katıl →",
        };
      case "emergency_alert":
        return {
          icon: <ShieldAlert className="w-3 h-3 text-white" />,
          badgeBg: "bg-rose-600",
          text: "acil güvenlik uyarısı yayınladı.",
          preview: customContent,
        };
      case "system_announcement":
        return {
          icon: <Megaphone className="w-3 h-3 text-white" />,
          badgeBg: "bg-blue-600",
          text: "platform duyurusu yayınladı.",
          preview: customContent,
        };
      case "appeal_approved":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-emerald-600",
          text: "hesap itirazını onayladı.",
          preview: customContent || "Hesabındaki kısıtlama kaldırıldı ve hesabın yeniden aktifleştirildi.",
        };
      case "appeal_rejected":
        return {
          icon: <XCircle className="w-3 h-3 text-white" />,
          badgeBg: "bg-rose-600",
          text: "hesap itirazını değerlendirdi.",
          preview: customContent || "İtirazın değerlendirildi ve reddedildi.",
        };
      case "verification_approved":
      case "verified":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-sky-500",
          text: "mavi tik (hesap doğrulama) başvurunu onayladı!",
        };
      case "verification_rejected":
        return {
          icon: <XCircle className="w-3 h-3 text-white" />,
          badgeBg: "bg-rose-500",
          text: "hesap doğrulama başvurunu reddetti.",
          secondaryLabel: "Doğrulama durumunu incele →",
        };
      case "verification":
      case "verification_pending":
        return {
          icon: <CheckCircle2 className="w-3 h-3 text-white" />,
          badgeBg: "bg-sky-500",
          text: "hesap doğrulama durumunu güncelledi.",
        };
      case "message":
        return {
          icon: <Mail className="w-3 h-3 text-white" />,
          badgeBg: "bg-blue-600",
          text: "sana yeni bir mesaj gönderdi.",
          preview: customContent,
        };
      case "system":
        return {
          icon: <Megaphone className="w-3 h-3 text-white" />,
          badgeBg: "bg-slate-700",
          text: customContent ? "sistem bilgilendirmesi paylaştı." : "hesabınla ilgili bir sistem güncellemesi paylaştı.",
          preview: customContent,
        };
      default: {
        // Intelligent contextual fallback so users always see what the notification refers to
        if (customContent) {
          return {
            icon: <Bell className="w-3 h-3 text-white" />,
            badgeBg: "bg-indigo-600",
            text: "bir bilgilendirme paylaştı:",
            preview: customContent,
          };
        }
        if (notif.community?.name) {
          return {
            icon: <Users className="w-3 h-3 text-white" />,
            badgeBg: "bg-blue-600",
            text: `${communityName} topluluğuyla ilgili bir güncelleme paylaştı.`,
          };
        }
        if (projectTitle) {
          return {
            icon: <Rocket className="w-3 h-3 text-white" />,
            badgeBg: "bg-indigo-600",
            text: `${projectTitle} projesiyle ilgili etkileşimde bulundu.`,
            preview: projectCommentSnippet,
          };
        }
        if (postSnippet) {
          return {
            icon: <FileText className="w-3 h-3 text-white" />,
            badgeBg: "bg-blue-600",
            text: "gönderinle etkileşimde bulundu:",
            preview: commentSnippet || postSnippet,
          };
        }
        return {
          icon: <Bell className="w-3 h-3 text-white" />,
          badgeBg: "bg-indigo-600",
          text: "platform üzerinden bir bildirim paylaştı.",
        };
      }
    }
  };

  const handleNotificationClick = (notif: any) => {
    if (!notif.isRead) {
      fetchApi(`/notifications/${notif.id}/read`, { method: "POST" }).catch(console.error);
      setData((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
    }

    const type = String(notif.type || "").toLowerCase();

    if (type === "emergency_alert") {
      const target = (notif.emergencyAlert?.actionUrl || "/settings?tab=security").trim();
      if (target.startsWith("/") && !target.startsWith("//") && !target.includes("..")) {
        navigate(target);
      } else {
        try {
          const parsed = new URL(target);
          if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            window.location.assign(parsed.toString());
          }
        } catch {
          navigate("/settings?tab=security");
        }
      }
      return;
    }

    if (type === "quiz_invite") {
      const code = extractQuizCode(notif.content);
      navigate(code ? `/quiz/room/${code}` : "/quiz");
      return;
    }

    if (type.startsWith("team_")) {
      const slug = extractTeamSlug(notif.content);
      navigate(slug ? `/teams/${slug}` : "/teams");
      return;
    }

    if (type.startsWith("community") || notif.community) {
      if (notif.community?.slug) {
        navigate(`/communities/${notif.community.slug}`);
      } else {
        navigate("/communities");
      }
      return;
    }

    if (
      type.includes("collaborator_invite") ||
      type.includes("project_invite")
    ) {
      navigate("/settings?tab=invites");
      return;
    }

    if (type === "message") {
      navigate("/messages");
      return;
    }

    if (type.startsWith("verification") || type === "verified") {
      navigate("/settings?tab=verification");
      return;
    }

    if ((notif as any).post?.publicId || notif.postId) {
      navigate(`/post/${(notif as any).post?.publicId || notif.postId}`);
      return;
    }

    if (notif.projectId) {
      navigate(
        notif.projectCommentId
          ? `/projects/${notif.projectId}#comment-${notif.projectCommentId}`
          : `/projects/${notif.projectId}`
      );
      return;
    }

    if (type.startsWith("follow") && notif.actor?.username) {
      navigate(`/profile/${notif.actor.username}`);
      return;
    }

    if (notif.actor?.username && type !== "system" && type !== "system_announcement") {
      navigate(`/profile/${notif.actor.username}`);
    }
  };

  const handleFollowBack = async (e: React.MouseEvent, actorId: number) => {
    e.stopPropagation();
    if (!actorId) return;
    setFollowedBackIds((prev) => new Set(prev).add(actorId));
    try {
      const res = await fetchApi(`/users/${actorId}/follow`, { method: "POST" });
      if (res.ok) {
        toast.success("Geri takip edildi!");
      }
    } catch {}
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const pendingRequestsCount = followRequests.length;

  const filteredNotifications = useMemo(() => {
    if (filter === "all") return notifications;
    if (filter === "requests") {
      return notifications.filter((n) => String(n.type || "").toLowerCase() === "follow_request");
    }
    if (filter === "security") {
      return notifications.filter((n) => {
        const t = String(n.type || "").toLowerCase();
        return (
          t === "emergency_alert" ||
          t === "system_announcement" ||
          t === "system" ||
          t.startsWith("verification") ||
          t === "verified" ||
          t.startsWith("appeal_")
        );
      });
    }
    if (filter === "follow") {
      return notifications.filter((n) => String(n.type || "").toLowerCase().startsWith("follow"));
    }
    if (filter === "like") {
      return notifications.filter((n) => {
        const t = String(n.type || "").toLowerCase();
        return t.includes("like") || t === "reaction";
      });
    }
    if (filter === "comment") {
      return notifications.filter((n) => {
        const t = String(n.type || "").toLowerCase();
        return t.includes("comment") || t.includes("reply");
      });
    }
    if (filter === "mention") {
      return notifications.filter((n) => {
        const t = String(n.type || "").toLowerCase();
        return t === "mention" || n.post?.content?.includes("@");
      });
    }
    return notifications;
  }, [notifications, filter]);

  const handleSelectTab = (tabId: NotifFilter) => {
    setFilter(tabId);
    if (tabId === "all") {
      searchParams.delete("tab");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  };

  return (
    <div className="flex flex-col h-full w-full max-w-[660px] mx-auto px-3 sm:px-2 pt-3 sm:pt-4 pb-24 gap-4">
      {/* 1. LIQUID GLASS HEADER CARD */}
      <header className="m3-card rounded-[24px] px-4 sm:px-5 py-4 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[19px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                Bildirimler &amp; Hesap İstekleri
              </h1>
              <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                {unreadCount > 0 || pendingRequestsCount > 0
                  ? [
                      unreadCount > 0 ? `${unreadCount} okunmamış bildirim` : null,
                      pendingRequestsCount > 0 ? `${pendingRequestsCount} bekleyen hesap isteği` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Tüm bildirimlerin ve hesap isteklerin güncel"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={isMarkingRead || unreadCount === 0}
              title="Tümünü Okundu İşaretle"
              aria-label="Tümünü okundu işaretle"
              className="w-9 h-9 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-primary)] disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-[19px] h-[19px]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings?tab=notifications")}
              title="Bildirim ve Web Push Ayarları"
              aria-label="Bildirim ve Web Push ayarları"
              className="w-9 h-9 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Settings className="w-[19px] h-[19px]" />
            </button>
          </div>
        </div>

        {/* Web Push Quick Activation Strip */}
        {!webPush.isChecking &&
          !pushBannerDismissed &&
          webPush.supported &&
          !webPush.isSubscribed &&
          webPush.permission !== "denied" && (
            <div className="rounded-2xl border border-[var(--md-sys-color-primary)]/25 bg-[var(--md-sys-color-primary-container)]/40 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-bold text-[var(--md-sys-color-on-surface)]">
                    Anlık Web Push Bildirimlerini Aç
                  </div>
                  <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-snug">
                    Uygulama kapalıyken bile yeni mesaj, beğeni ve yorumlardan hemen haberdar ol.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={webPush.isMutating}
                  onClick={handleEnablePushFromBanner}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {webPush.isMutating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BellRing className="w-3.5 h-3.5" />
                  )}
                  <span>Bildirimleri Aç</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissPushBanner}
                  aria-label="Kapat"
                  className="w-8 h-8 rounded-xl hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        {/* Pill Filter Chips */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Bildirim Filtresi"
        >
          {[
            { id: "all" as NotifFilter, label: "Tümü", count: unreadCount },
            {
              id: "requests" as NotifFilter,
              label: "Hesap İstekleri",
              count: pendingRequestsCount,
            },
            { id: "security" as NotifFilter, label: "Duyuru & Güvenlik" },
            { id: "follow" as NotifFilter, label: "Takip" },
            { id: "like" as NotifFilter, label: "Beğeni" },
            { id: "comment" as NotifFilter, label: "Yorum" },
            { id: "mention" as NotifFilter, label: "Bahsetme" },
          ].map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap transition-all cursor-pointer",
                  isSelected
                    ? "liquid-glass-pill text-[var(--md-sys-color-primary)]"
                    : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums",
                      isSelected
                        ? "bg-[var(--md-sys-color-primary)] text-white"
                        : "bg-[var(--md-sys-color-error)] text-white"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* 1.5 ACCOUNT / FOLLOW REQUESTS DEDICATED SECTION */}
      {(filter === "requests" ||
        ((filter === "all" || filter === "follow") && followRequests.length > 0)) && (
        <section
          aria-label="Gelen Hesap ve Takip İstekleri"
          className="m3-card rounded-[24px] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <UserPlus className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-[15px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                    Hesap &amp; Takip İstekleri
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)]">
                    {followRequests.length}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                  Seni takip etmek isteyen hesapları onayla veya reddet
                </p>
              </div>
            </div>

            {filter !== "requests" && (
              <button
                type="button"
                onClick={() => handleSelectTab("requests")}
                className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0 cursor-pointer"
              >
                Tümünü Gör →
              </button>
            )}
          </div>

          {loadingRequests ? (
            <div className="divide-y divide-[var(--lg-border)]">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                  <SkeletonCircle size="md" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-36 rounded-md" />
                    <Skeleton className="h-3 w-24 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          ) : followRequests.length > 0 ? (
            <div className="divide-y divide-[var(--lg-border)]">
              {followRequests.map((req) => {
                const isBusy = processingRequestIds.has(req.id);
                const fullName = req.displayName || req.username;
                return (
                  <div
                    key={req.id}
                    onClick={() => navigate(`/profile/${req.username}`)}
                    className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <Avatar
                        url={req.avatarUrl || undefined}
                        name={fullName}
                        size="md"
                        className="w-11 h-11 ring-1 ring-[var(--lg-border)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            {fullName}
                          </span>
                          {req.isVerified && (
                            <VerifiedBadge iconClassName="w-3.5 h-3.5" withModal={false} />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          <span>@{req.username}</span>
                          {req.createdAt && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatTimeAgo(req.createdAt)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => handleAcceptRequest(e, req.id)}
                        className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Onayla</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => handleRejectRequest(e, req.id)}
                        className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-rose-500/15 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reddet</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mx-auto">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                  Bekleyen hesap takip isteği yok
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-md mx-auto leading-relaxed">
                  Gizli hesap modunuz aktif olduğunda size gönderilen tüm takip istekleri bu alanda listelenir ve onayınıza sunulur.
                </p>
              </div>
              <div className="pt-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/settings?tab=privacy")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  <span>Gizli Hesap Ayarları</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/settings?tab=invites")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  <span>İş Birliği Davetleri</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. LIQUID GLASS ACTIVITY LIST */}
      <div className="flex flex-col flex-1">
        {loading ? (
          <div className="m3-card rounded-[24px] overflow-hidden divide-y divide-[var(--lg-border)]">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex gap-3 px-4 py-3.5 items-center">
                <SkeletonCircle size="md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-48 rounded-md" />
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotifications.length > 0 ? (
          <div className="m3-card rounded-[24px] overflow-hidden divide-y divide-[var(--lg-border)]">
            <InfiniteScroll
              items={filteredNotifications}
              hasMore={hasMore && filter === "all"}
              isLoading={loadingMore}
              onLoadMore={loadMore}
              renderItem={(notif) => {
                const details = getNotificationDetails(notif);
                const isUnread = !notif.isRead;
                const isFollowedBack = followedBackIds.has(Number(notif.actor?.id));
                const emergency = notif.type === "emergency_alert" ? notif.emergencyAlert : null;

                if (emergency) {
                  const isCritical = emergency.severity === "CRITICAL";
                  const isHigh = emergency.severity === "HIGH";
                  return (
                    <div
                      key={notif.id}
                      onClick={() => handleNotificationClick(notif)}
                      className={cn(
                        "p-4 transition-colors cursor-pointer",
                        isUnread
                          ? "bg-rose-50/55 dark:bg-rose-950/20 hover:bg-rose-50/80 dark:hover:bg-rose-950/30"
                          : "hover:bg-[var(--glass-tint-hover)]"
                      )}
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className={cn(
                            "w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0",
                            isCritical
                              ? "bg-rose-100 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400"
                              : isHigh
                              ? "bg-amber-100 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400"
                              : "bg-[var(--md-sys-color-primary-container)] border-transparent text-[var(--md-sys-color-on-primary-container)]"
                          )}
                        >
                          <ShieldAlert className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span
                              className={cn(
                                "font-bold",
                                isCritical
                                  ? "text-rose-700 dark:text-rose-400"
                                  : isHigh
                                  ? "text-amber-700 dark:text-amber-400"
                                  : "text-[var(--md-sys-color-primary)]"
                              )}
                            >
                              {isCritical
                                ? "Acil Güvenlik Uyarısı"
                                : isHigh
                                ? "Önemli Güvenlik Bildirimi"
                                : "Güvenlik Bilgilendirmesi"}
                            </span>
                            <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">
                              ·
                            </span>
                            <span className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {emergency.incidentCode}
                            </span>
                            {emergency.status === "RESOLVED" && (
                              <>
                                <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">
                                  ·
                                </span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  Çözüldü
                                </span>
                              </>
                            )}
                          </div>

                          <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] leading-snug">
                            {emergency.title}
                          </div>
                          <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed whitespace-pre-line">
                            {emergency.message}
                          </p>
                          {emergency.recommendedAction && (
                            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed pt-0.5">
                              <strong className="text-[var(--md-sys-color-on-surface)]">
                                Önerilen Adım:{" "}
                              </strong>
                              {emergency.recommendedAction.split(/\r?\n/)[0]}
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-3 pt-1.5">
                            <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                              {formatTimeAgo(notif.createdAt)}
                            </span>
                            <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                              {emergency.actionLabel || "Güvenlik Ayarlarını Kontrol Et"} →
                            </span>
                          </div>
                        </div>

                        {isUnread && (
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0 mt-1.5" />
                        )}
                      </div>
                    </div>
                  );
                }

                const actorName =
                  notif.actor?.displayName || notif.actor?.username || "Genç Sosyal";

                return (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={cn(
                      "flex items-start justify-between gap-3 p-4 transition-colors cursor-pointer group",
                      isUnread
                        ? "bg-[var(--md-sys-color-primary-container)]/30 hover:bg-[var(--md-sys-color-primary-container)]/45"
                        : "hover:bg-[var(--glass-tint-hover)]"
                    )}
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {/* Avatar with Type Badge Overlay */}
                      <div className="relative shrink-0">
                        <Avatar
                          url={notif.actor?.avatarUrl}
                          name={actorName}
                          size="md"
                          className="w-11 h-11 ring-1 ring-[var(--lg-border)]"
                        />
                        <div
                          className={cn(
                            "absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface-container-lowest)]",
                            details.badgeBg
                          )}
                        >
                          {details.icon}
                        </div>
                      </div>

                      {/* Text & Contextual Preview */}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-snug">
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--md-sys-color-on-surface)] align-baseline">
                            <span>{actorName}</span>
                            {notif.actor?.isVerified && (
                              <VerifiedBadge iconClassName="w-3.5 h-3.5" withModal={false} />
                            )}
                          </span>{" "}
                          <span>{details.text}</span>
                        </p>

                        {details.preview && (
                          <p className="mt-1.5 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] rounded-2xl px-3.5 py-2 leading-relaxed break-words">
                            {details.preview}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-1.5">
                          <span>{formatTimeAgo(notif.createdAt)}</span>
                          {details.secondaryLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[var(--md-sys-color-primary)] group-hover:underline">
                                {details.secondaryLabel}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Action Button & Unread Dot */}
                    <div className="flex items-center gap-2 shrink-0 pt-0.5">
                      {String(notif.type || "").toLowerCase() === "follow_request" &&
                        notif.actor?.id && (
                          <>
                            {handledRequestNotifActors[Number(notif.actor.id)] ? (
                              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]">
                                {handledRequestNotifActors[Number(notif.actor.id)] === "accepted"
                                  ? "Onaylandı"
                                  : "Reddedildi"}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={processingRequestIds.has(Number(notif.actor.id))}
                                  onClick={(e) => handleAcceptRequest(e, Number(notif.actor.id))}
                                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                                >
                                  Onayla
                                </button>
                                <button
                                  type="button"
                                  disabled={processingRequestIds.has(Number(notif.actor.id))}
                                  onClick={(e) => handleRejectRequest(e, Number(notif.actor.id))}
                                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                                >
                                  Reddet
                                </button>
                              </div>
                            )}
                          </>
                        )}

                      {String(notif.type || "").toLowerCase() === "follow" && notif.actor?.id && (
                        <button
                          type="button"
                          onClick={(e) => handleFollowBack(e, Number(notif.actor.id))}
                          className={cn(
                            "px-4 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer",
                            isFollowedBack
                              ? "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
                              : "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110"
                          )}
                        >
                          {isFollowedBack ? "Takip Ediliyor" : "Geri Takip Et"}
                        </button>
                      )}

                      {isUnread && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--md-sys-color-primary)] shrink-0" />
                      )}
                    </div>
                  </div>
                );
              }}
            />
          </div>
        ) : filter === "requests" ? null : (
          <div className="m3-card rounded-[24px] p-6">
            <EmptyState
              icon={<Bell className="w-8 h-8" />}
              title="Bildirim Bulunamadı"
              description="Yeni bir beğeni, yorum, takipçi veya topluluk etkileşimi aldığınızda burada listelenecektir."
              action={{
                label: "Topluluğu Keşfet",
                onClick: () => navigate("/explore"),
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
