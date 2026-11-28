import React, { useState, useEffect } from "react";
import { fetchApi } from "../lib/api";
import { Avatar } from "./ui/Avatar";
import { Link } from "react-router";
import { Trophy, Loader2 } from "lucide-react";
import { cn } from "../lib/utils";
import { VerifiedBadge } from "./VerifiedBadge";

export function LeaderboardCard() {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [myRank, setMyRank] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi("/gamification/leaderboard")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setLeaderboard(d.data.leaderboard || []);
          setMyRank(d.data.myRank);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="m3-card p-4 flex justify-center py-6">
        <Loader2 className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] animate-spin" />
      </div>
    );
  }

  if (leaderboard.length === 0) {
    return (
      <section
        aria-label="Haftanın Üretenleri"
        className="m3-card p-4 text-center"
      >
        <div className="flex items-center justify-center gap-2 text-sm font-bold text-[var(--md-sys-color-on-surface)] mb-1">
          <Trophy className="w-4 h-4 text-amber-500" />
          <span>Haftanın Üretenleri</span>
        </div>
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-normal leading-relaxed">
          Bu haftanın sıralaması yeni başladı. Paylaşım yaparak zirvedeki yerini al!
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Haftanın Üretenleri"
      className="m3-card p-4"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          Haftanın Üretenleri
        </h3>
      </div>

      <div className="space-y-1.5">
        {leaderboard.slice(0, 5).map((entry, index) => {
          return (
            <div
              key={entry.user.id}
              className={cn(
                "flex items-center justify-between p-2 rounded-2xl transition-all",
                index === 0
                  ? "bg-amber-500/10 dark:bg-amber-400/10"
                  : index === 1
                  ? "bg-[var(--md-sys-color-surface-container-high)]/80"
                  : index === 2
                  ? "bg-orange-500/10 dark:bg-orange-400/10"
                  : "bg-transparent hover:bg-[var(--md-sys-color-surface-container-high)]/60"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    "w-5 text-center text-xs font-bold shrink-0",
                    index === 0
                      ? "text-amber-600 dark:text-amber-400"
                      : index === 1
                      ? "text-[var(--md-sys-color-on-surface-variant)]"
                      : index === 2
                      ? "text-orange-600 dark:text-orange-400"
                      : "text-[var(--md-sys-color-on-surface-variant)] opacity-75"
                  )}
                >
                  {index === 0 ? "1" : index === 1 ? "2" : index === 2 ? "3" : `${index + 1}`}
                </span>

                <Link
                  to={`/profile/${entry.user.username}`}
                  className="flex items-center gap-2 min-w-0 group/user"
                >
                  <Avatar
                    url={entry.user.avatarUrl}
                    name={entry.user.displayName || entry.user.username}
                    size="sm"
                    className="w-7 h-7"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] truncate group-hover/user:text-[var(--md-sys-color-primary)] transition-colors">
                        {entry.user.displayName || entry.user.username}
                      </span>
                      {entry.user.isVerified && (
                        <VerifiedBadge iconClassName="w-3 h-3 text-[var(--md-sys-color-primary)]" withModal={false} />
                      )}
                    </div>
                    <span className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                      {entry.score} XP
                    </span>
                  </div>
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {myRank && myRank.rank > 5 && (
        <div className="mt-3 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]/60 text-center">
          <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
            Sen <strong className="text-[var(--md-sys-color-on-surface)]">#{myRank.rank}.</strong> sıradasın ({myRank.score} XP)
          </span>
        </div>
      )}
    </section>
  );
}
