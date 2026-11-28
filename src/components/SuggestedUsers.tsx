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
  Sparkles, 
  BadgeCheck, 
  RotateCw, 
  FolderGit2, 
  Hash 
} from "lucide-react";
import { Skeleton } from "./ui/Skeleton";
import { useFollowStore } from "../context/useFollowStore";

export interface SuggestedUser {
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

interface SuggestedUsersProps {
  onFollowChange?: () => void;
  limit?: number;
  className?: string;
}

const DISMISSED_STORAGE_KEY = "gencsosyal_dismissed_suggestions";

function getDismissedIds(): number[] {
  try {
    const stored = sessionStorage.getItem(DISMISSED_STORAGE_KEY);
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
      sessionStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(current));
    }
  } catch {
    // ignore sessionStorage errors
  }
}

export function SuggestedUsers({ onFollowChange, limit = 5, className = "" }: SuggestedUsersProps) {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [followingMap, setFollowingMap] = useState<Record<number, boolean>>({});
  const [pendingMap, setPendingMap] = useState<Record<number, boolean>>({});

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dismissed = getDismissedIds();
      const excludeQuery = dismissed.length > 0 ? `&exclude=${dismissed.join(",")}` : "";
      
      let res = await fetchApi(`/users/suggestions?limit=${limit}${excludeQuery}`);
      
      // Fallback to /onboarding/suggested-users if needed
      if (!res.ok && res.status === 404) {
        res = await fetchApi("/onboarding/suggested-users");
      }

      const json = await res.json();
      if (json.success && json.data) {
        const list = Array.isArray(json.data) ? json.data : json.data.users || [];
        setUsers(list);
      } else {
        setError(json.error?.message || "Öneriler yüklenemedi.");
      }
    } catch (err: any) {
      console.error("Error fetching suggestions:", err);
      setError("Bağlantı hatası oluştu.");
    } finally {
      setLoading(false);
    }
  }, [limit]);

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
    return () => window.removeEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
  }, []);

  const handleFollow = async (userId: number) => {
    const isCurrentlyFollowing = followingMap[userId] !== undefined
      ? followingMap[userId]
      : useFollowStore.getState().isFollowing(userId);
    const nextState = !isCurrentlyFollowing;

    // Optimistic UI update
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
      if (onFollowChange) onFollowChange();

      // If followed successfully, save to dismissed so they aren't recommended again
      if (nextState) {
        saveDismissedId(userId);
      }
    } catch (e: any) {
      // Revert optimistic state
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

  const handleDismiss = (userId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    saveDismissedId(userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  // Helper to render reason icon
  const getReasonIcon = (reason?: string) => {
    if (!reason) return <Sparkles className="w-3 h-3 text-slate-500 shrink-0" />;
    if (reason.includes("ortak takip")) {
      return <Users className="w-3 h-3 text-slate-900 dark:text-indigo-400 shrink-0" />;
    }
    if (reason.includes("topluluğundan")) {
      return <FolderGit2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    }
    if (reason.includes("ilgileniyor")) {
      return <Hash className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />;
    }
    if (reason.includes("Onaylı")) {
      return <BadgeCheck className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />;
    }
    return <Sparkles className="w-3 h-3 text-slate-500 shrink-0" />;
  };

  // 1. Loading State: Clean Skeletons
  if (loading) {
    return (
      <div className={`space-y-3.5 ${className}`} role="status" aria-label="Takip önerileri yükleniyor">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-2.5 rounded-2xl">
            <Skeleton className="w-10 h-10 rounded-full shrink-0" />
            <div className="flex-1 space-y-1.5 min-w-0">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-2.5 w-16 rounded-md" />
              <Skeleton className="h-2.5 w-32 rounded-md" />
            </div>
            <Skeleton className="h-8 w-18 rounded-full shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  // 2. Error State with Retry
  if (error) {
    return (
      <div className={`p-4 text-center rounded-2xl bg-[var(--md-sys-color-surface-container-high)]/70 ${className}`}>
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mb-2.5">
          Öneriler yüklenirken bir sorun oluştu.
        </p>
        <button
          type="button"
          onClick={fetchUsers}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] hover:opacity-90 rounded-full transition-opacity cursor-pointer"
        >
          <RotateCw className="w-3 h-3" />
          Yeniden Dene
        </button>
      </div>
    );
  }

  // 3. Empty State: Graceful, friendly message
  if (users.length === 0) {
    return (
      <div className={`p-5 text-center rounded-2xl bg-[var(--md-sys-color-surface-container-high)]/50 ${className}`}>
        <div className="w-9 h-9 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center mx-auto mb-2">
          <Users className="w-4 h-4" />
        </div>
        <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
          Şu anda yeni takip önerisi bulunamadı.
        </p>
        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
          Daha fazla kişiyi keşfetmek için arama yapabilirsin.
        </p>
      </div>
    );
  }

  // 4. Recommendation Cards List
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <AnimatePresence mode="popLayout">
        {users.map((user) => {
          const isFollowing = followingMap[user.id] !== undefined
            ? followingMap[user.id]
            : useFollowStore.getState().isFollowing(user.id);
          const isPending = pendingMap[user.id] || false;

          return (
            <motion.div
              key={user.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.2 }}
              className="group relative flex items-center justify-between p-2.5 sm:p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-high)]/55 hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors"
            >
              {/* Dismiss button (X) */}
              <button
                type="button"
                onClick={(e) => handleDismiss(user.id, e)}
                aria-label={`${user.username} önerisini gizle`}
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus:opacity-100 w-5 h-5 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)] transition-all z-10"
              >
                <X className="w-3 h-3" />
              </button>

              {/* Profile info link */}
              <Link
                to={`/profile/${user.username}`}
                className="flex items-center gap-3 min-w-0 flex-1 pr-2 focus:outline-none"
              >
                <div className="relative shrink-0">
                  <Avatar
                    url={user.avatarUrl || user.avatar}
                    name={user.displayName || user.username}
                    size="md"
                    className="ring-1 ring-[var(--md-sys-color-outline-variant)]"
                  />
                  {user.isVerified && (
                    <div className="absolute -bottom-0.5 -right-0.5 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full p-0.5 ring-2 ring-[var(--md-sys-color-surface-container-low)]">
                      <BadgeCheck className="w-2.5 h-2.5 fill-current" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] truncate">
                      {user.displayName || user.username}
                    </p>
                  </div>
                  <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] truncate">
                    @{user.username}
                  </p>

                  {/* Recommendation signal reason */}
                  {user.reason && (
                    <div className="flex items-center gap-1 mt-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] truncate">
                      {getReasonIcon(user.reason)}
                      <span className="truncate">{user.reason}</span>
                    </div>
                  )}
                </div>
              </Link>

              {/* Follow button */}
              <Button
                variant={isFollowing ? "secondary" : "primary"}
                size="sm"
                disabled={isPending}
                onClick={() => handleFollow(user.id)}
                className="shrink-0 px-3.5 py-1.5 text-xs min-h-[34px]"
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
  );
}
