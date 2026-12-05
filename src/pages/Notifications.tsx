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
} from "lucide-react";
import { fetchApi } from "../lib/api";
import { Avatar } from "../components/ui/Avatar";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { formatTimeAgo, cn } from "../lib/utils";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton, SkeletonCircle } from "../components/ui/Skeleton";
import { toast } from "../components/ui/Toast";

type NotifFilter = "all" | "security" | "follow" | "like" | "comment" | "mention";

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
  const [filter, setFilter] = useState<NotifFilter>("all");
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const [followedBackIds, setFollowedBackIds] = useState<Set<number>>(new Set());
  const navigate = useNavigate();

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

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

    if (notif.postId) {
      navigate(`/post/${notif.postId}`);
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

  const filteredNotifications = useMemo(() => {
    if (filter === "all") return notifications;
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

  return (
    <div className="flex flex-col h-full w-full max-w-2xl mx-auto min-h-screen bg-[var(--md-sys-color-surface)] transition-colors pb-24">
      {/* 1. STICKY M3 TOP APP BAR */}
      <header className="sticky top-0 md:top-[64px] z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--md-sys-color-outline-variant)] px-4 pt-3.5 pb-3 space-y-3 transition-colors">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-[22px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Bildirimler
            </h1>
            <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              {unreadCount > 0
                ? `${unreadCount} okunmamış bildirimin var`
                : "Tüm bildirimlerin güncel"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={isMarkingRead || unreadCount === 0}
              title="Tümünü Okundu İşaretle"
              aria-label="Tümünü okundu işaretle"
              className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:brightness-95 dark:hover:brightness-110 disabled:opacity-40 flex items-center justify-center transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings")}
              title="Bildirim Ayarları"
              aria-label="Bildirim ayarları"
              className="w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <Settings className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* M3 Filter Chips */}
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Bildirim Filtresi"
        >
          {[
            { id: "all" as NotifFilter, label: "Tümü", count: unreadCount },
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
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border",
                  isSelected
                    ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent"
                    : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                )}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none tabular-nums",
                      isSelected
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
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

      {/* 2. NOTIFICATIONS STREAM */}
      <div className="flex flex-col flex-1 px-4 pt-4 space-y-5">
        {loading ? (
          <div className="m3-card rounded-[24px] divide-y divide-[var(--md-sys-color-outline-variant)] overflow-hidden">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex gap-3.5 p-4 items-start">
                <SkeletonCircle size="md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48 rounded-full" />
                  <Skeleton className="h-3 w-24 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotifications.length > 0 ? (
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] px-1">
              BUGÜN &amp; SON ETKİLEŞİMLER
            </div>

            <div className="m3-card rounded-[24px] divide-y divide-[var(--md-sys-color-outline-variant)] overflow-hidden">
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
                            : "hover:bg-[var(--md-sys-color-surface-container-high)]/60"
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
                          : "hover:bg-[var(--md-sys-color-surface-container-high)]/60"
                      )}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        {/* Avatar with Type Badge Overlay */}
                        <div className="relative shrink-0">
                          <Avatar
                            url={notif.actor?.avatarUrl}
                            name={actorName}
                            size="md"
                            className="w-11 h-11 ring-1 ring-[var(--md-sys-color-outline-variant)]"
                          />
                          <div
                            className={cn(
                              "absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-[var(--md-sys-color-surface-container-low)]",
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
                            <p className="mt-1.5 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)]/70 rounded-2xl px-3.5 py-2 leading-relaxed break-words">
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
                      <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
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
          </div>
        ) : (
          <EmptyState
            icon={<Bell className="w-8 h-8" />}
            title="Bildirim Bulunamadı"
            description="Yeni bir beğeni, yorum, takipçi veya topluluk etkileşimi aldığınızda burada listelenecektir."
            action={{
              label: "Topluluğu Keşfet",
              onClick: () => navigate("/explore"),
            }}
          />
        )}
      </div>
    </div>
  );
}
