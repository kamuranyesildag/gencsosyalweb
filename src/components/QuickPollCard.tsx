import React, { useState } from "react";
import { BarChart3, CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "../lib/utils";

const POLL_OPTIONS = [
  { id: 1, text: "Yapay Zeka & LLM", votes: 45 },
  { id: 2, text: "Web & Fullstack", votes: 30 },
  { id: 3, text: "Mobil Geliştirme", votes: 15 },
  { id: 4, text: "Oyun & 3D Tasarım", votes: 10 },
];

export function QuickPollCard() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hasVoted, setHasVoted] = useState(false);

  const totalVotes = POLL_OPTIONS.reduce((acc, opt) => acc + opt.votes, 0) + (hasVoted ? 1 : 0);

  const handleVote = (id: number) => {
    if (hasVoted) return;
    setSelectedId(id);
    setHasVoted(true);
  };

  return (
    <section
      aria-label="Günün Anketi"
      className="m3-card p-4"
    >
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
          Günün Anketi
        </h3>
        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] px-2.5 py-0.5 rounded-full">
          Haftalık
        </span>
      </div>

      <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] mb-3 leading-relaxed">
        Şu an en çok ilgini çeken yazılım alanı hangisi?
      </p>

      <div className="space-y-2">
        {POLL_OPTIONS.map((option) => {
          const isSelected = selectedId === option.id;
          const votes = option.votes + (isSelected ? 1 : 0);
          const percentage = Math.round((votes / (totalVotes || 1)) * 100);

          return (
            <button
              key={option.id}
              type="button"
              disabled={hasVoted}
              onClick={() => handleVote(option.id)}
              className={cn(
                "w-full relative flex items-center justify-between px-3 py-2.5 rounded-2xl transition-all text-left overflow-hidden text-xs",
                hasVoted
                  ? isSelected
                    ? "bg-[var(--md-sys-color-primary-container)]/50 ring-1 ring-[var(--md-sys-color-primary)]/40"
                    : "bg-[var(--md-sys-color-surface-container-high)]/70"
                  : "bg-[var(--md-sys-color-surface-container-high)]/60 hover:bg-[var(--md-sys-color-secondary-container)]/70 cursor-pointer"
              )}
            >
              {/* Progress Background */}
              {hasVoted && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percentage}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className={cn(
                    "absolute left-0 top-0 bottom-0 z-0",
                    isSelected
                      ? "bg-[var(--md-sys-color-primary-container)]"
                      : "bg-[var(--md-sys-color-surface-container-highest)]"
                  )}
                />
              )}

              {/* Content */}
              <div className="relative z-10 flex items-center gap-1.5">
                <span
                  className={cn(
                    "font-medium transition-colors",
                    hasVoted && isSelected
                      ? "text-[var(--md-sys-color-on-primary-container)] font-bold"
                      : "text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  {option.text}
                </span>
                {hasVoted && isSelected && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                )}
              </div>

              {/* Percentage */}
              {hasVoted && (
                <span
                  className={cn(
                    "relative z-10 font-bold",
                    isSelected
                      ? "text-[var(--md-sys-color-on-primary-container)]"
                      : "text-[var(--md-sys-color-on-surface-variant)]"
                  )}
                >
                  %{percentage}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {hasVoted && (
        <p className="text-[11px] text-center text-[var(--md-sys-color-on-surface-variant)] font-medium mt-3">
          Toplam {totalVotes} oy verildi
        </p>
      )}
    </section>
  );
}
