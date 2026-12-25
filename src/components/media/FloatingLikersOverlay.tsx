import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Heart, Loader2, X } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";
import { fetchApi } from "../../lib/api";
import { cn } from "../../lib/utils";

export interface PostLiker {
  id: number;
  publicId?: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isVerified?: boolean;
  type?: string;
}

interface FloatingLikersOverlayProps {
  likers?: PostLiker[];
  likeCount?: number;
  postId?: number | string;
  variant?: "scroll" | "media" | "compact";
  className?: string;
}

const FLOAT_PATTERNS = [
  { y: [0, -8, -2, -6, 0], x: [0, 2.5, -1.5, 2, 0], rotate: [-3, 3.5, -2, 2.5, -3], duration: 3.4 },
  { y: [-2, -10, -1, -7, -2], x: [0, -2.5, 2, -1.5, 0], rotate: [2.5, -3.5, 2, -2, 2.5], duration: 3.9 },
  { y: [0, -6.5, -1, -8.5, 0], x: [0, 2, -2.5, 1, 0], rotate: [-2, 3, -3, 2, -2], duration: 3.6 },
];

function LikersListModal({
  isOpen,
  onClose,
  postId,
  initialLikers,
  likeCount,
}: {
  isOpen: boolean;
  onClose: () => void;
  postId?: number | string;
  initialLikers: PostLiker[];
  likeCount: number;
}) {
  const [items, setItems] = useState<PostLiker[]>(initialLikers);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setItems(initialLikers);
  }, [initialLikers]);

  useEffect(() => {
    if (!isOpen || !postId) return;
    let active = true;
    setLoading(true);
    fetchApi(`/posts/${postId}/likers?limit=50`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success || !Array.isArray(json.data)) return;
        setItems(json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, postId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[75dvh] rounded-t-3xl sm:rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-rose-500/12 text-rose-500 flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 fill-rose-500" />
            </span>
            <h3 className="text-[15px] font-bold text-[var(--md-sys-color-on-surface)]">
              Beğenenler
            </h3>
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
              ({Math.max(likeCount, items.length)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-8 h-8 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-3 space-y-1 flex-1">
          {loading && items.length === 0 ? (
            <div className="py-10 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Henüz beğeni bulunmuyor.
            </p>
          ) : (
            items.map((u) => (
              <Link
                key={u.id}
                to={`/profile/${u.username}`}
                onClick={onClose}
                className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-[var(--glass-tint-hover)] transition-colors"
              >
                <div className="relative shrink-0">
                  <Avatar
                    url={u.avatarUrl}
                    name={u.displayName || u.username}
                    size="sm"
                    className="w-10 h-10"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 ring-2 ring-[var(--md-sys-color-surface)] flex items-center justify-center">
                    <Heart className="w-2.5 h-2.5 text-white fill-white" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                      {u.displayName || u.username}
                    </span>
                    {u.isVerified && (
                      <VerifiedBadge
                        iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0"
                        targetUser={{
                          username: u.username,
                          isVerified: true,
                        }}
                      />
                    )}
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                    @{u.username}
                  </p>
                </div>
              </Link>
            ))
          )}
        </div>
      </motion.div>
    </div>,
    document.body
  );
}

export function FloatingLikersOverlay({
  likers = [],
  likeCount = 0,
  postId,
  variant = "media",
  className,
}: FloatingLikersOverlayProps) {
  const shouldReduceMotion = useReducedMotion();
  const [cycleOffset, setCycleOffset] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const uniqueLikers = useMemo(() => {
    const seen = new Set<number>();
    return likers.filter((l) => {
      if (!l || !l.username) return false;
      const uid = Number(l.id);
      if (seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });
  }, [likers]);

  const maxVisible = variant === "compact" ? 3 : 3;

  // Cycle smoothly through likers every 4.5s if there are more than maxVisible
  useEffect(() => {
    if (uniqueLikers.length <= maxVisible) {
      setCycleOffset(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCycleOffset((prev) => (prev + 1) % uniqueLikers.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [uniqueLikers.length, maxVisible]);

  if (uniqueLikers.length === 0) return null;

  const visibleLikers: PostLiker[] = [];
  const countToShow = Math.min(uniqueLikers.length, maxVisible);
  for (let i = 0; i < countToShow; i++) {
    visibleLikers.push(uniqueLikers[(cycleOffset + i) % uniqueLikers.length]);
  }

  const effectiveTotal = Math.max(likeCount, uniqueLikers.length);
  const primaryLiker = visibleLikers[0];
  const remainingCount = Math.max(0, effectiveTotal - 1);

  if (variant === "compact") {
    return (
      <>
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "flex items-center gap-2 pt-2 pb-1 text-xs text-[var(--md-sys-color-on-surface-variant)] select-none",
            className
          )}
        >
          <div className="flex items-center -space-x-1.5">
            {visibleLikers.map((liker, idx) => {
              const pat = FLOAT_PATTERNS[idx % FLOAT_PATTERNS.length];
              return (
                <motion.div
                  key={liker.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.65 }}
                  animate={
                    shouldReduceMotion
                      ? { opacity: 1, scale: 1 }
                      : {
                          opacity: 1,
                          scale: 1,
                          y: [0, -3.5, 0],
                        }
                  }
                  transition={{
                    opacity: { duration: 0.2 },
                    scale: { type: "spring", stiffness: 360, damping: 22 },
                    y: {
                      duration: pat.duration,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.45,
                    },
                  }}
                  className="relative"
                  style={{ zIndex: 10 - idx }}
                >
                  <Link
                    to={`/profile/${liker.username}`}
                    onClick={(e) => e.stopPropagation()}
                    title={`@${liker.username} beğendi`}
                    className="block rounded-full ring-2 ring-[var(--md-sys-color-surface)] hover:scale-110 transition-transform"
                  >
                    <Avatar
                      url={liker.avatarUrl}
                      name={liker.displayName || liker.username}
                      size="xs"
                      className="w-6 h-6"
                    />
                  </Link>
                  {idx === visibleLikers.length - 1 && (
                    <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 ring-1.5 ring-[var(--md-sys-color-surface)] flex items-center justify-center">
                      <Heart className="w-2 h-2 text-white fill-white" />
                    </span>
                  )}
                </motion.div>
              );
            })}
          </div>

          <button
            type="button"
            data-plain-btn="true"
            onClick={(e) => {
              e.stopPropagation();
              setModalOpen(true);
            }}
            className="text-left hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer truncate"
          >
            <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
              @{primaryLiker.username}
            </span>{" "}
            {remainingCount > 0 ? (
              <span>
                ve <strong className="font-semibold text-[var(--md-sys-color-on-surface)]">{remainingCount}</strong>{" "}
                kişi daha beğendi
              </span>
            ) : (
              <span>beğendi</span>
            )}
          </button>
        </div>

        <LikersListModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          postId={postId}
          initialLikers={uniqueLikers}
          likeCount={effectiveTotal}
        />
      </>
    );
  }

  // Instagram Reels & Feed Video/Photo Floating Bubbles Variant ("scroll" | "media")
  const isScroll = variant === "scroll";

  return (
    <>
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "flex items-center gap-2 select-none",
          isScroll
            ? "pointer-events-auto mb-1"
            : "absolute top-3 left-3 z-20 pointer-events-auto",
          className
        )}
      >
        {/* Floating Circular Liker Avatars with Heart Corner Badges */}
        <div className="flex items-center -space-x-2">
          <AnimatePresence mode="popLayout">
            {visibleLikers.map((liker, idx) => {
              const pat = FLOAT_PATTERNS[idx % FLOAT_PATTERNS.length];
              return (
                <motion.div
                  key={liker.id}
                  layout
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.45, y: 12 }}
                  animate={
                    shouldReduceMotion
                      ? { opacity: 1, scale: 1 }
                      : {
                          opacity: 1,
                          scale: 1,
                          y: pat.y,
                          x: pat.x,
                          rotate: pat.rotate,
                        }
                  }
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: -10 }}
                  transition={{
                    opacity: { duration: 0.25 },
                    scale: { type: "spring", stiffness: 360, damping: 22 },
                    y: {
                      duration: pat.duration,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.5,
                    },
                    x: {
                      duration: pat.duration + 0.7,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.4,
                    },
                    rotate: {
                      duration: pat.duration + 0.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.35,
                    },
                  }}
                  className="relative"
                  style={{ zIndex: 20 - idx }}
                >
                  <Link
                    to={`/profile/${liker.username}`}
                    onClick={(e) => e.stopPropagation()}
                    title={`@${liker.username} beğendi`}
                    className={cn(
                      "block rounded-full ring-2 ring-white/95 shadow-[0_8px_22px_rgba(0,0,0,0.48)] hover:scale-110 active:scale-95 transition-transform",
                      isScroll ? "w-9 h-9" : "w-8 h-8"
                    )}
                  >
                    <Avatar
                      url={liker.avatarUrl}
                      name={liker.displayName || liker.username}
                      size="sm"
                      className={cn(isScroll ? "w-9 h-9" : "w-8 h-8")}
                    />
                  </Link>

                  {/* Tiny Instagram Red Heart Badge on Avatar Corner */}
                  <motion.span
                    aria-hidden="true"
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { scale: [1, 1.18, 1] }
                    }
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.45,
                    }}
                    className={cn(
                      "pointer-events-none absolute -bottom-0.5 -right-0.5 rounded-full bg-rose-500 ring-2 ring-white flex items-center justify-center shadow-sm",
                      isScroll ? "w-4 h-4" : "w-3.5 h-3.5"
                    )}
                  >
                    <Heart
                      className={cn(
                        "text-white fill-white",
                        isScroll ? "w-2.5 h-2.5" : "w-2 h-2"
                      )}
                    />
                  </motion.span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Frosted Interactive Liker Pill */}
        <motion.button
          type="button"
          data-plain-btn="true"
          onClick={(e) => {
            e.stopPropagation();
            setModalOpen(true);
          }}
          initial={shouldReduceMotion ? false : { opacity: 0, x: -6 }}
          animate={
            shouldReduceMotion
              ? { opacity: 1 }
              : { opacity: 1, y: [0, -3.5, 0] }
          }
          transition={{
            opacity: { duration: 0.25 },
            y: { duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.2 },
          }}
          className={cn(
            "inline-flex items-center gap-1 rounded-full bg-black/55 hover:bg-black/72 backdrop-blur-md text-white border border-white/20 shadow-[0_6px_18px_rgba(0,0,0,0.36)] transition-colors cursor-pointer max-w-[190px] sm:max-w-[230px]",
            isScroll ? "px-2.5 py-1 text-[11px]" : "px-2.5 py-1 text-[10.5px]"
          )}
        >
          <span className="font-semibold truncate">@{primaryLiker.username}</span>
          <span className="text-white/80 shrink-0">
            {remainingCount > 0 ? `+${remainingCount}` : "beğendi"}
          </span>
        </motion.button>
      </div>

      <LikersListModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        postId={postId}
        initialLikers={uniqueLikers}
        likeCount={effectiveTotal}
      />
    </>
  );
}
