import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router";
import { fetchApi } from "../lib/api";
import { Avatar } from "./ui/Avatar";
import { Button } from "./ui/Button";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "./ui/Toast";
import {
  UserPlus,
  Check,
  X,
  Users,
  FolderGit2,
  Hash,
  ArrowRight,
  Compass,
} from "lucide-react";
import { VerifiedBadge } from "./VerifiedBadge";
import { Skeleton } from "./ui/Skeleton";
import { useFollowStore } from "../context/useFollowStore";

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
  commonCommunities?: number;
  commonInterests?: string[];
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

      let res = await fetchApi(`/users/suggestions?limit=8${excludeQuery}`);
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

  const handleDismissUser = (userId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    saveDismissedId(userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  const handleDismissSection = () => {
    setDismissedSection(true);
    try {
      sessionStorage.setItem(DISMISSED_SECTION_KEY, "true");
    } catch {}
  };

  const getReasonIcon = (reason?: string) => {
    if (!reason) return <Compass className="w-3 h-3 text-[var(--md-sys-color-outline)] shrink-0" />;
    if (reason.includes("ortak takip")) {
      return <Users className="w-3 h-3 text-[var(--md-sys-color-primary)] shrink-0" />;
    }
    if (reason.includes("topluluğundan")) {
      return <FolderGit2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    }
    if (reason.includes("ilgileniyor")) {
      return <Hash className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />;
    }
    return <Compass className="w-3 h-3 text-[var(--md-sys-color-primary)] shrink-0" />;
  };

  if (dismissedSection) return null;
  if (!loading && users.length === 0) return null;

  return (
    <section
      aria-label="Takip Önerileri"
      className="w-full m3-card p-5 relative overflow-hidden transition-colors"
    >
      {/* Section Header */}
      <div className="flex items-start justify-between gap-3 mb-3.5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
            Tanışabileceğin Üreticiler
          </h2>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            İlgi alanlarına ve ortak topluluklarına göre öneriler
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
          >
            <span>Keşfet</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleDismissSection}
            className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer"
            aria-label="Önerileri gizle"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="w-[170px] shrink-0 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] rounded-[20px] p-3.5 flex flex-col items-center"
            >
              <Skeleton className="w-12 h-12 rounded-full mb-2.5" />
              <Skeleton className="h-3.5 w-20 rounded-md mb-1" />
              <Skeleton className="h-3 w-14 rounded-md mb-3" />
              <Skeleton className="h-9 w-full rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* User Cards Carousel */}
      {!loading && users.length > 0 && (
        <div className="w-full overflow-x-auto pb-1 no-scrollbar">
          <div className="flex gap-2.5 min-w-max">
            <AnimatePresence mode="popLayout">
              {users.map((user) => {
                const isFollowing =
                  followingMap[user.id] !== undefined
                    ? followingMap[user.id]
                    : useFollowStore.getState().isFollowing(user.id);
                const isPending = pendingMap[user.id] || false;

                return (
                  <motion.div
                    key={user.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.15 }}
                    className="group relative w-[174px] shrink-0 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)]/75 hover:bg-[var(--md-sys-color-surface-container)] dark:hover:bg-[var(--md-sys-color-surface-container-high)] rounded-[20px] p-4 flex flex-col items-center text-center transition-colors"
                  >
                    <button
                      type="button"
                      onClick={(e) => handleDismissUser(user.id, e)}
                      aria-label={`${user.username} önerisini gizle`}
                      className="absolute top-2 right-2 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 w-6 h-6 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/10 transition-all z-10 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>

                    <Link
                      to={`/profile/${user.username}`}
                      className="flex flex-col items-center w-full rounded-xl"
                    >
                      <Avatar
                        url={user.avatarUrl || user.avatar}
                        name={user.displayName || user.username}
                        size="md"
                        className="w-12 h-12 mb-2.5"
                      />

                      <div className="flex items-center gap-1 justify-center w-full px-1">
                        <p className="font-semibold text-xs text-[var(--md-sys-color-on-surface)] truncate">
                          {user.displayName || user.username}
                        </p>
                        {user.isVerified && (
                          <VerifiedBadge
                            iconClassName="w-3 h-3 text-[var(--md-sys-color-primary)]"
                            withModal={false}
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] w-full truncate mt-0.5">
                        @{user.username}
                      </p>

                      <div className="flex items-center justify-center gap-1 mt-1.5 mb-3 max-w-full text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {getReasonIcon(user.reason)}
                        <span className="truncate">{user.reason || "Aktif üretici"}</span>
                      </div>
                    </Link>

                    <Button
                      variant={isFollowing ? "secondary" : "primary"}
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleFollow(user.id)}
                      className="w-full min-h-[36px]"
                      leftIcon={
                        isFollowing ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {isFollowing ? "Takipte" : "Takip Et"}
                    </Button>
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
