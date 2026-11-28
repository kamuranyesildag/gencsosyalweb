import React, { useState, useEffect } from "react";
import { Target, CheckCircle2, Trophy, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../lib/utils";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";

export function DailyQuestCard() {
  const { isAuthenticated } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [quest, setQuest] = useState<any>(null);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    fetchApi("/gamification/daily-quest")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setQuest(d.data);
      })
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  if (!isAuthenticated || loading || !quest) return null;

  const isComplete = quest.isComplete;
  const claimed = quest.claimed;
  const progress = quest.progress;
  const total = quest.total;

  const handleClaim = async () => {
    setClaiming(true);
    try {
      const res = await fetchApi("/gamification/daily-quest/claim", { method: "POST" });
      const json = await res.json();
      if (json.success) {
        setQuest((prev: any) => ({ ...prev, claimed: true }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <section
      aria-label="Günün Görevi"
      className="m3-card p-4 relative overflow-hidden"
    >
      <div className="flex items-center gap-3 mb-2.5">
        <div className="w-9 h-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
          <Target className="w-4 h-4 stroke-[2]" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
            {quest.title}
          </h3>
          <p className="text-[11px] font-semibold text-[var(--md-sys-color-primary)]">
            +{quest.rewardXP} XP
          </p>
        </div>
      </div>

      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mb-3.5 leading-relaxed">
        {quest.description}
      </p>

      {/* Progress Bar */}
      <div className="mb-3.5">
        <div className="flex justify-between text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
          <span>İlerleme</span>
          <span
            className={cn(
              isComplete
                ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                : "text-[var(--md-sys-color-primary)] font-semibold"
            )}
          >
            {progress} / {total}
          </span>
        </div>
        <div className="h-2 w-full bg-[var(--md-sys-color-surface-container-highest)] rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(Math.min(progress, total) / total) * 100}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className={cn(
              "h-full rounded-full transition-colors",
              isComplete ? "bg-emerald-500" : "bg-[var(--md-sys-color-primary)]"
            )}
          />
        </div>
      </div>

      {/* Action Button */}
      <button
        type="button"
        disabled={!isComplete || claimed || claiming}
        onClick={handleClaim}
        className={cn(
          "w-full py-2.5 rounded-full font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer",
          !isComplete
            ? "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] opacity-70 cursor-not-allowed"
            : claimed
            ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 cursor-default"
            : "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95 shadow-xs active:scale-[0.98]"
        )}
      >
        {claiming ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : claimed ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5" />
            Ödül Alındı
          </>
        ) : !isComplete ? (
          "Devam Ediyor"
        ) : (
          <>
            <Trophy className="w-3.5 h-3.5" />
            Ödülü Al
          </>
        )}
      </button>
    </section>
  );
}
