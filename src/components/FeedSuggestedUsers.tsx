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

export function FeedSuggestedUsers() {
  const { isAuthenticated } = useAuthStore();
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
        const list = Array.isArray(json.data) ? json.data : json.data.users || [];
        setUsers(list);
      }
    } catch (error) {
      console.error("Error fetching feed suggestions:", error);
    } finally {
      setLoading(false);
    }
  }, [dismissedSection]);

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
      className="w-full liquid-glass rounded-[24px] px-4 py-4 relative transition-colors"
    >
      {/* Clean Header Row */}
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[14px] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] ring-1 ring-[var(--lg-pill-active-border)] flex items-center justify-center shrink-0">
            <UserPlus className="w-[19px] h-[19px] stroke-[2.15]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[14.5px] sm:text-[15px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
              İlk 10 kişiyi takip et
            </h2>
            <p className="text-[11.5px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">
              Akışını canlandır · yeni üreticileri takip et
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismissSection}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors shrink-0 cursor-pointer"
          aria-label="Önerileri gizle"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="w-[104px] shrink-0 rounded-[18px] p-3 bg-[var(--md-sys-color-surface-container)]/50 flex flex-col items-center"
            >
              <Skeleton className="w-13 h-13 rounded-full mb-2" />
              <Skeleton className="h-3 w-14 rounded-md mb-2" />
              <Skeleton className="h-7 w-full rounded-full" />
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
                const firstName = (u.displayName || u.username).split(" ")[0];

                return (
                  <motion.div
                    key={u.id}
                    layout
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.15 }}
                    className="w-[106px] sm:w-[112px] shrink-0 snap-start rounded-[18px] p-2.5 bg-[var(--md-sys-color-surface-container-lowest)]/75 border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/30 transition-colors flex flex-col items-center text-center"
                  >
                    <Link
                      to={`/profile/${u.username}`}
                      className="group flex flex-col items-center w-full"
                    >
                      <div className="rounded-full p-[2px] bg-gradient-to-tr from-[var(--gs-accent-from)] to-[var(--gs-accent-to)] group-hover:scale-[1.04] transition-transform duration-150 mb-2">
                        <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface-container-low)]">
                          <Avatar
                            url={u.avatarUrl || u.avatar}
                            name={u.displayName || u.username}
                            size="md"
                            className="w-[50px] h-[50px]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-0.5 w-full px-0.5 mb-2">
                        <span className="font-semibold text-[12px] text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                          {firstName}
                        </span>
                        {u.isVerified && (
                          <VerifiedBadge
                            iconClassName="w-3 h-3 text-[var(--md-sys-color-primary)] shrink-0"
                            withModal={false}
                          />
                        )}
                      </div>
                    </Link>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleFollow(u.id)}
                      className={cn(
                        "w-full h-7.5 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap",
                        isFollowing ? "lg-btn-outline" : "lg-btn-primary"
                      )}
                    >
                      {isFollowing && <Check className="w-3 h-3 stroke-[2.5]" />}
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
}
