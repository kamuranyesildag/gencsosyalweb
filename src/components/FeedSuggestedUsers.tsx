import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router";
import { fetchApi } from "../lib/api";
import { Avatar } from "./ui/Avatar";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "./ui/Toast";
import { UserPlus, Check, X } from "lucide-react";
import { VerifiedBadge } from "./VerifiedBadge";
import { Skeleton } from "./ui/Skeleton";
import { useFollowStore } from "../context/useFollowStore";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { cn } from "../lib/utils";

export interface FeedSuggestedUser {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  avatar?: string | null;
  bio?: string | null;
  isVerified?: boolean;
  mutualFollowers?: number;
  reason?: string;
}

const DISMISSED_FEED_KEY = "gencsosyal_dismissed_feed_users";
const DISMISSED_SECTION_KEY = "gencsosyal_dismissed_feed_section";
const TEST_ACCOUNT_RE = /(^|_|-)(test|dummy|fake|bot|qa|deneme|sample|deleted)($|_|-|\d+)/i;

function isValidSuggestedAccount(
  u: FeedSuggestedUser & { isActive?: boolean; deletedAt?: string | null; isFollowing?: boolean },
  currentUserId?: number
): boolean {
  if (!u || !u.id || !u.username) return false;
  if (currentUserId && Number(u.id) === Number(currentUserId)) return false;
  if (u.isActive === false || Boolean(u.deletedAt)) return false;
  if (u.isFollowing === true || useFollowStore.getState().isFollowing(u.id)) return false;
  if (TEST_ACCOUNT_RE.test(u.username) || (u.displayName && TEST_ACCOUNT_RE.test(u.displayName))) {
    return false;
  }
  return true;
}

function getDismissedIds(): number[] {
  try {
    const stored = sessionStorage.getItem(DISMISSED_FEED_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveDismissedId(id: number) {
  try {
    const current = getDismissedIds();
    if (!current.includes(id)) {
      current.push(id);
      sessionStorage.setItem(DISMISSED_FEED_KEY, JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

export const FeedSuggestedUsers = React.memo(function FeedSuggestedUsers() {
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const [users, setUsers] = useState<FeedSuggestedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [followingMap, setFollowingMap] = useState<Record<number, boolean>>({});
  const [pendingMap, setPendingMap] = useState<Record<number, boolean>>({});
  const [dismissedSection, setDismissedSection] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISSED_SECTION_KEY) === "true";
    } catch {
      return false;
    }
  });

  const fetchUsers = useCallback(async () => {
    if (dismissedSection) {
      setLoading(false);
      return;
    }

    try {
      const dismissed = getDismissedIds();
      const excludeQuery = dismissed.length > 0 ? `&exclude=${dismissed.join(",")}` : "";

      let res = await fetchApi(`/users/suggestions?limit=10${excludeQuery}`);
      if (!res.ok && res.status === 404) {
        res = await fetchApi("/onboarding/suggested-users");
      }

      const json = await res.json();
      if (json.success && json.data) {
        const list: FeedSuggestedUser[] = Array.isArray(json.data)
          ? json.data
          : json.data.users || [];
        const cleaned = list.filter((item) =>
          isValidSuggestedAccount(item as any, currentUser?.id)
        );
        setUsers(cleaned.slice(0, 10));
      }
    } catch (error) {
      console.error("Error fetching feed suggestions:", error);
    } finally {
      setLoading(false);
    }
  }, [dismissedSection, currentUser?.id]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const handleUserFollowToggled = (e: CustomEvent) => {
      const targetUserId = Number(e.detail?.userId);
      const isFollowing = Boolean(e.detail?.isFollowing);
      if (!targetUserId) return;
      setFollowingMap((prev) => ({ ...prev, [targetUserId]: isFollowing }));
    };
    window.addEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
    return () =>
      window.removeEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
  }, []);

  const handleFollow = async (userId: number) => {
    if (!isAuthenticated) {
      openModal();
      return;
    }

    const isCurrentlyFollowing =
      followingMap[userId] !== undefined
        ? followingMap[userId]
        : useFollowStore.getState().isFollowing(userId);
    const nextState = !isCurrentlyFollowing;

    setFollowingMap((prev) => ({ ...prev, [userId]: nextState }));
    setPendingMap((prev) => ({ ...prev, [userId]: true }));
    useFollowStore.getState().setFollowing(userId, nextState);
    window.dispatchEvent(
      new CustomEvent("user_follow_toggled", {
        detail: { userId, isFollowing: nextState },
      })
    );

    try {
      const res = await fetchApi(`/users/${userId}/follow`, {
        method: nextState ? "POST" : "DELETE",
        data: nextState ? { followingId: userId } : undefined,
      });

      if (!res.ok) {
        throw new Error("Takip işlemi gerçekleştirilemedi.");
      }

      toast.success(nextState ? "Takip ediliyor" : "Takipten çıkıldı");
      if (nextState) {
        saveDismissedId(userId);
      }
    } catch {
      setFollowingMap((prev) => ({ ...prev, [userId]: isCurrentlyFollowing }));
      useFollowStore.getState().setFollowing(userId, isCurrentlyFollowing);
      window.dispatchEvent(
        new CustomEvent("user_follow_toggled", {
          detail: { userId, isFollowing: isCurrentlyFollowing },
        })
      );
      toast.error("İşlem başarısız oldu. Lütfen tekrar deneyin.");
    } finally {
      setPendingMap((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleDismissSection = () => {
    setDismissedSection(true);
    try {
      sessionStorage.setItem(DISMISSED_SECTION_KEY, "true");
    } catch {}
  };

  if (dismissedSection) return null;
  if (!loading && users.length === 0) return null;

  return (
    <section
      aria-label="Takip Önerileri"
      className="w-full gs-post-card px-4 py-3.5 relative transition-colors"
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4 stroke-[2.15]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[13.5px] sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
              İlk 10 Kişiyi Takip Et
            </h2>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate">
              Akışını canlandıracak gerçek üreticiler
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismissSection}
          className="w-7 h-7 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors shrink-0 cursor-pointer"
          aria-label="Önerileri gizle"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="w-[152px] sm:w-[164px] shrink-0 rounded-[18px] p-3 bg-[var(--md-sys-color-surface-container)]/50 border border-[var(--lg-border)] flex flex-col items-center gap-2"
            >
              <Skeleton className="w-12 h-12 rounded-full" />
              <Skeleton className="h-3.5 w-20 rounded-md" />
              <Skeleton className="h-2.5 w-16 rounded-md" />
              <Skeleton className="h-7 w-full rounded-md" />
              <Skeleton className="h-8 w-full rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* Modern Creator Cards Carousel */}
      {!loading && users.length > 0 && (
        <div className="w-full overflow-x-auto px-0.5 py-0.5 no-scrollbar overscroll-x-contain touch-pan-x snap-x">
          <div className="flex gap-2.5 min-w-max pr-3">
            <AnimatePresence mode="popLayout">
              {users.map((u) => {
                const isFollowing =
                  followingMap[u.id] !== undefined
                    ? followingMap[u.id]
                    : useFollowStore.getState().isFollowing(u.id);
                const isPending = pendingMap[u.id] || false;
                const displayName = u.displayName || u.username;
                const cleanBio = (u.bio || "").trim();

                return (
                  <motion.div
                    key={u.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.15 }}
                    className="w-[152px] sm:w-[164px] shrink-0 snap-start rounded-[18px] p-3 bg-[var(--md-sys-color-surface-container)]/55 border border-[var(--glass-border)] hover:border-[var(--md-sys-color-primary)]/45 hover:bg-[var(--md-sys-color-surface-container)]/90 active:scale-[0.985] transition-all flex flex-col justify-between items-center text-center gap-2"
                  >
                    <Link
                      to={`/profile/${u.username}`}
                      className="group flex flex-col items-center w-full min-w-0"
                    >
                      <div className="rounded-full p-[2px] bg-gradient-to-tr from-[#3478F6] to-[#35C6D8] group-hover:scale-[1.04] transition-transform duration-150 mb-2">
                        <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface-container-low)]">
                          <Avatar
                            url={u.avatarUrl || u.avatar}
                            name={displayName}
                            size="md"
                            className="w-[48px] h-[48px]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-1 w-full px-0.5">
                        <span className="font-bold text-[12.5px] text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                          {displayName}
                        </span>
                        {u.isVerified && (
                          <VerifiedBadge
                            iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0"
                            withModal={false}
                          />
                        )}
                      </div>

                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate w-full mt-0.5">
                        @{u.username}
                      </span>

                      {cleanBio ? (
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]/90 line-clamp-2 leading-snug mt-1.5 min-h-[30px] w-full break-words">
                          {cleanBio}
                        </p>
                      ) : (
                        <p className="text-[10.5px] text-[var(--md-sys-color-on-surface-variant)]/75 line-clamp-1 mt-1.5 min-h-[16px] w-full">
                          {u.reason || "Genç Sosyal üyesi"}
                        </p>
                      )}
                    </Link>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleFollow(u.id)}
                      className={cn(
                        "w-full h-8 px-3 rounded-full text-[11.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap active:scale-95 transition-transform",
                        isFollowing ? "lg-btn-outline" : "lg-btn-primary"
                      )}
                    >
                      {isFollowing && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      <span>{isFollowing ? "Takipte" : "Takip et"}</span>
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}
    </section>
  );
});
