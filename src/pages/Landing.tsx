import React, { useEffect, useState } from "react";
import { Link } from "react-router";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  Menu,
  Moon,
  Sun,
  X,
  Check,
  ShieldCheck,
  Clock,
  Copy,
  Terminal,
  Link as LinkIcon,
  Heart,
  MessageCircle,
  Eye,
  Sparkles,
  Users,
  Layers,
  Trophy,
  FolderGit2,
  ArrowLeft,
  BadgeCheck,
  Wifi,
  BatteryFull,
  Signal,
  Bell,
  Compass,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { useThemeStore } from "../context/useTheme";
import { useAuthStore } from "../context/useAuth";
import { fetchApi } from "../lib/api";
import {
  GOOGLE_PLAY_URL,
  LINUX_DEB_URL,
  LINUX_TAR_URL,
  LINUX_PACKAGES,
  type LinuxPackageOption,
} from "../constants/appDownloads";

function AndroidLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.523 15.341a1.003 1.003 0 0 1-1.002-1.002c0-.553.45-1.002 1.002-1.002.553 0 1.002.45 1.002 1.002a1.003 1.003 0 0 1-1.002 1.002m-11.046 0a1.003 1.003 0 0 1-1.002-1.002c0-.553.45-1.002 1.002-1.002.553 0 1.002.45 1.002 1.002a1.003 1.003 0 0 1-1.002 1.002m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152L17.136 8.95C15.612 8.255 13.868 7.868 12 7.868s-3.612.387-5.136 1.082L4.841 5.446a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.185.344 14.659 0 18.76h24c-.344-4.101-2.688-7.575-6.118-9.439" />
    </svg>
  );
}

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.33c.67-.81 1.12-1.94 1-3.07-.96.04-2.13.64-2.82 1.45-.61.7-.115 1.85-.99 2.96 1.07.08 2.15-.53 2.81-1.34" />
    </svg>
  );
}

function WindowsLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M3 5.557 10.354 4.5v7.078H3V5.557Zm0 12.886 7.354 1.057v-7.022H3v5.965Zm8.163 1.174L21 21v-8.522h-9.837v7.139Zm0-15.234v7.195H21V3l-9.837 1.383Z" />
    </svg>
  );
}

function LinuxLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="m7 15 3-3-3-3" />
      <path d="M13 15h4" />
    </svg>
  );
}

function GencSosyalMark({ className = "w-8 h-8" }: { className?: string }) {
  const [svgFailed, setSvgFailed] = useState(false);

  if (svgFailed) {
    return (
      <span
        className={`${className} rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-extrabold text-sm inline-flex items-center justify-center shrink-0`}
      >
        G
      </span>
    );
  }

  return (
    <img
      src="/favicon.svg"
      alt="Genç Sosyal"
      onError={() => setSvgFailed(true)}
      className={`${className} rounded-xl object-contain shrink-0 ring-1 ring-black/8 dark:ring-white/12`}
    />
  );
}

interface ImageFrameProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  fallbackCaption: string;
  className?: string;
}

function EditorialImageFrame({
  src,
  alt,
  fallbackTitle,
  fallbackCaption,
  className = "",
}: ImageFrameProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full flex flex-col justify-end p-8 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white ${className}`}
      >
        <p className="text-lg font-semibold tracking-tight">{fallbackTitle}</p>
        <p className="text-sm text-slate-300 mt-1">{fallbackCaption}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

interface ShowcaseProfileData {
  id: number;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  location: string | null;
  website: string | null;
  interests: string[];
  isVerified: boolean;
  isOfficialAccount?: boolean;
  accountCategory?: string | null;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  projectsCount: number;
  weeklyRank?: { rank: number; score: number } | null;
}

interface ShowcasePostData {
  id: number;
  content: string;
  mediaUrl: string | null;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  createdAt: string;
}

const DEFAULT_SHOWCASE_PROFILE: ShowcaseProfileData = {
  id: 2,
  username: "gencsosyal",
  displayName: "Genç Sosyal",
  bio: "Bitlis Deneyap Atölyeleri Öğrencisi Tarafından Geliştirilen Gençlerin Buluştuğu Platform!",
  avatarUrl: "/uploads/588739fa98d5840dddb8d7918e3bf21b.png",
  coverUrl: "/uploads/6678bcde6754802759831f6dbeed4fb5.jpg",
  location: "Bitlis",
  website: "https://gencsosyal.com",
  interests: ["Full-Stack Geliştirici", "Yazılım", "TEKNOFEST"],
  isVerified: true,
  isOfficialAccount: true,
  accountCategory: "Full-Stack Geliştirici",
  followersCount: 6,
  followingCount: 3,
  postsCount: 16,
  projectsCount: 0,
  weeklyRank: { rank: 2, score: 10 },
};

const DEFAULT_SHOWCASE_POSTS: ShowcasePostData[] = [
  {
    id: 40,
    content: "Geliyor!",
    mediaUrl: "/uploads/b709ad0690f9238f13374fbaf66f32c8.webp",
    likeCount: 1,
    commentCount: 1,
    viewCount: 4,
    createdAt: "2026-12-14T16:47:09.391Z",
  },
  {
    id: 37,
    content:
      "Sosyal medya kısıtlamaları resmiyet kazanıyor! Dijital özgürlüğümüz, ifade hakkımız ve öğrenme/üretme alanlarımız hakkında düşüncelerini paylaş.",
    mediaUrl: null,
    likeCount: 0,
    commentCount: 0,
    viewCount: 12,
    createdAt: "2026-12-08T10:00:00.000Z",
  },
];

function formatCompactCount(value: number): string {
  return new Intl.NumberFormat("tr-TR").format(Math.max(0, Math.round(value)));
}

/**
 * Tilted Smartphone Showcase with Strictly Preserved Side-Aligned Avatar Layout
 * + Two Flanked Floating Proof Cards (-rotate-6 left / rotate-6 right)
 */
function HeroTiltedPhoneStage({
  profile,
  posts,
  totalMembersCount,
  isOwnerLoggedIn,
}: {
  profile: ShowcaseProfileData;
  posts: ShowcasePostData[];
  totalMembersCount: number;
  isOwnerLoggedIn: boolean;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [failedMedia, setFailedMedia] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setAvatarFailed(false);
    setCoverFailed(false);
  }, [profile.avatarUrl, profile.coverUrl]);

  const cleanWebsite = profile.website
    ? profile.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")
    : "gencsosyal.com";

  const initial = (profile.displayName || profile.username || "G")
    .trim()
    .charAt(0)
    .toUpperCase();

  const visiblePosts = posts.length > 0 ? posts.slice(0, 2) : DEFAULT_SHOWCASE_POSTS;

  return (
    <div className="relative mx-auto w-full max-w-[960px] pt-4 sm:pt-6 pb-8 sm:pb-12 flex items-center justify-center">
      {/* GIANT LAYERED BACKGROUND TYPOGRAPHY: "genç" (top-left white) + "sosyal" (bottom-right dark navy) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-4 sm:top-6 bottom-12 flex flex-col justify-between z-0 px-2 sm:px-6"
      >
        <div className="flex justify-start sm:justify-center sm:-translate-x-28 md:-translate-x-40 lg:-translate-x-52">
          <span
            className="font-black tracking-[-0.055em] leading-[0.82] text-white/95 dark:text-white/90 lowercase"
            style={{ fontSize: "clamp(4.8rem, 16.5vw, 13rem)" }}
          >
            genç
          </span>
        </div>

        <div className="flex justify-end sm:justify-center sm:translate-x-24 md:translate-x-36 lg:translate-x-48 pb-10 sm:pb-14">
          <span
            className="font-black tracking-[-0.055em] leading-[0.82] text-[#0A1E4E]/90 dark:text-slate-200/85 lowercase"
            style={{ fontSize: "clamp(4.4rem, 15.5vw, 12.2rem)" }}
          >
            sosyal
          </span>
        </div>
      </div>

      {/* CENTRAL STAGE WRAPPER (ANCHOR FOR PHONE + FLOATING BADGES) */}
      <div className="relative z-10 w-full max-w-[306px] sm:max-w-[344px] md:max-w-[360px] mx-auto">
        {/* LEFT FLOATING CARD (-rotate-6): Community + Genç Sosyal + Live Member Count */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: -16, y: 8 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.34, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="absolute z-30 -left-2 sm:-left-20 md:-left-28 top-[32%] sm:top-[28%] -rotate-6 hover:-translate-y-0.5 transition-transform duration-200"
        >
          <Link
            to="/communities"
            className="block w-[134px] sm:w-[172px] rounded-2xl bg-white dark:bg-[#151B28] border border-slate-200/90 dark:border-slate-700/80 px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-[0_18px_38px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_38px_-14px_rgba(0,0,0,0.55)]"
          >
            <p className="text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
              Topluluk
            </p>
            <p className="text-[13.5px] sm:text-[15.5px] font-bold tracking-tight text-slate-900 dark:text-white leading-snug mt-0.5 truncate">
              Genç Sosyal
            </p>
            <p className="text-[11.5px] sm:text-[12.5px] font-semibold text-[#1565EE] dark:text-sky-400 tabular-nums mt-1">
              {formatCompactCount(totalMembersCount)} üye
            </p>
          </Link>
        </motion.div>

        {/* RIGHT FLOATING CARD (rotate-6): @username + Doğrulanmış profil + Live Follower Count */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, x: 16, y: 8 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.34, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="absolute z-30 -right-2 sm:-right-20 md:-right-28 top-[54%] sm:top-[48%] rotate-6 hover:-translate-y-0.5 transition-transform duration-200"
        >
          <Link
            to={`/profile/${profile.username}`}
            className="block w-[142px] sm:w-[184px] rounded-2xl bg-white dark:bg-[#151B28] border border-slate-200/90 dark:border-slate-700/80 px-3.5 py-3 sm:px-4 sm:py-3.5 shadow-[0_18px_38px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_38px_-14px_rgba(0,0,0,0.55)]"
          >
            <p className="text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight truncate">
              @{profile.username}
            </p>
            <p className="text-[13px] sm:text-[15px] font-bold tracking-tight text-slate-900 dark:text-white leading-snug mt-0.5 flex items-center gap-1">
              <span className="truncate">Doğrulanmış profil</span>
              <BadgeCheck className="w-3.5 h-3.5 text-[#1565EE] dark:text-sky-400 shrink-0" />
            </p>
            <p className="text-[11.5px] sm:text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums mt-1">
              {formatCompactCount(profile.followersCount)} takipçi
            </p>
          </Link>
        </motion.div>

        {/* TILTED REALISTIC SMARTPHONE FRAME (-rotate-3) */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 -rotate-3 sm:-rotate-[3.5deg] origin-center"
        >
          <div className="relative rounded-[46px] p-[9px] bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 dark:from-slate-700 dark:via-slate-800 dark:to-slate-950 shadow-[0_32px_72px_-16px_rgba(8,30,82,0.34),0_10px_24px_-8px_rgba(8,30,82,0.2)] ring-1 ring-black/15 dark:ring-white/12 select-none">
            {/* Subtle Side Hardware Buttons */}
            <span
              aria-hidden="true"
              className="hidden sm:block absolute -left-[3px] top-24 w-[3px] h-7 rounded-l-sm bg-slate-700"
            />
            <span
              aria-hidden="true"
              className="hidden sm:block absolute -left-[3px] top-36 w-[3px] h-11 rounded-l-sm bg-slate-700"
            />
            <span
              aria-hidden="true"
              className="hidden sm:block absolute -right-[3px] top-32 w-[3px] h-14 rounded-r-sm bg-slate-700"
            />

            {/* Inner Viewport */}
            <div className="relative rounded-[37px] overflow-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] border border-black/8 dark:border-white/10 flex flex-col">
              {/* Status Bar + Dynamic Island */}
              <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface)]">
                <span className="tabular-nums tracking-tight">09:41</span>
                <div
                  aria-hidden="true"
                  className="w-[82px] h-[22px] rounded-full bg-slate-950 dark:bg-black flex items-center justify-end pr-2.5 shadow-inner"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-800 ring-1 ring-slate-700/80" />
                </div>
                <div className="flex items-center gap-1 text-[var(--md-sys-color-on-surface)]">
                  <Signal className="w-3 h-3" />
                  <Wifi className="w-3 h-3" />
                  <BatteryFull className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* In-App Top Profile Bar: Back Arrow + Genç Sosyal Logo + Notification Bell */}
              <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--lg-border)] bg-[var(--md-sys-color-surface)]">
                <Link
                  to="/feed"
                  aria-label="Akışa dön"
                  className="w-7 h-7 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface)]"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Link>

                <div className="inline-flex items-center gap-1.5">
                  <GencSosyalMark className="w-5 h-5" />
                  <span className="text-[12px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                    Genç Sosyal
                  </span>
                </div>

                <Link
                  to="/notifications"
                  aria-label="Bildirimler"
                  className="relative w-7 h-7 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface)]"
                >
                  <Bell className="w-4 h-4" />
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#1565EE]" />
                </Link>
              </div>

              {/* Screen Body — STRICTLY PRESERVED SIDE-ALIGNED OVERLAPPING AVATAR LAYOUT */}
              <div className="flex flex-col pb-12">
                {/* Cover Banner */}
                <div className="relative h-[96px] sm:h-[104px] w-full overflow-hidden bg-slate-900">
                  {profile.coverUrl && !coverFailed ? (
                    <>
                      <img
                        src={profile.coverUrl}
                        alt={`${profile.displayName} kapak görseli`}
                        referrerPolicy="no-referrer"
                        onError={() => setCoverFailed(true)}
                        className="w-full h-full object-cover object-center"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/30 to-transparent" />
                    </>
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#0A2054] via-[#1565EE] to-[#2B7BF6]" />
                  )}
                </div>

                <div className="px-3.5">
                  {/* Side-Aligned Overlapping Avatar (Left) + "Takip et" Pill CTA (Right) */}
                  <div className="flex items-end justify-between gap-2 -mt-9 mb-2.5 relative z-10">
                    <div className="rounded-full p-[3.5px] bg-[var(--md-sys-color-surface)] shrink-0 shadow-xs">
                      <div className="w-[64px] h-[64px] sm:w-[68px] sm:h-[68px] rounded-full overflow-hidden bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center">
                        {profile.avatarUrl && !avatarFailed ? (
                          <img
                            src={profile.avatarUrl}
                            alt={profile.displayName}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-lg font-bold text-[var(--md-sys-color-primary)]">
                            {initial}
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      to={`/profile/${profile.username}`}
                      className="inline-flex items-center justify-center h-8 px-4 mb-1 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11.5px] font-semibold hover:opacity-92 transition-opacity whitespace-nowrap shadow-xs"
                    >
                      {isOwnerLoggedIn ? "Profilim" : "Takip et"}
                    </Link>
                  </div>

                  {/* Identity, Verified Badge, Username, Bio & Website */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <h2 className="text-[15.5px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate leading-tight">
                        {profile.displayName || profile.username}
                      </h2>
                      {(profile.isVerified || profile.username === "gencsosyal") && (
                        <BadgeCheck className="w-4 h-4 text-[#1565EE] dark:text-sky-400 shrink-0" />
                      )}
                    </div>

                    <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-none">
                      @{profile.username}
                    </p>

                    {profile.bio && (
                      <p className="text-[11.5px] leading-[1.45] text-[var(--md-sys-color-on-surface)]/90 pt-1 line-clamp-2">
                        {profile.bio}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-[var(--md-sys-color-primary)] font-medium truncate">
                        <LinkIcon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{cleanWebsite}</span>
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        <strong className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          {profile.postsCount}
                        </strong>{" "}
                        gönderi ·{" "}
                        <strong className="font-semibold text-[var(--md-sys-color-on-surface)]">
                          {profile.followersCount}
                        </strong>{" "}
                        takipçi
                      </span>
                    </div>
                  </div>

                  {/* Recent Posts / Activity */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--lg-border)] space-y-2">
                    <div className="flex items-center justify-between text-[10.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      <span>Son paylaşımlar</span>
                      <span className="text-[var(--md-sys-color-primary)]">Canlı</span>
                    </div>

                    {visiblePosts.map((post, idx) => (
                      <Link
                        key={post.id}
                        to={`/post/${post.id}`}
                        className="block rounded-xl p-2.5 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--lg-border)] hover:border-[var(--md-sys-color-outline)]/45 transition-colors"
                      >
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] leading-[1.4] text-[var(--md-sys-color-on-surface)]/92 line-clamp-2">
                              {post.content}
                            </p>
                            <div className="flex items-center gap-3 mt-1.5 text-[10px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Heart className="w-2.5 h-2.5" />
                                {post.likeCount}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MessageCircle className="w-2.5 h-2.5" />
                                {post.commentCount}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Eye className="w-2.5 h-2.5" />
                                {post.viewCount}
                              </span>
                            </div>
                          </div>
                          {idx === 0 && post.mediaUrl && !failedMedia[post.id] && (
                            <div className="w-14 h-11 rounded-lg overflow-hidden border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] shrink-0">
                              <img
                                src={post.mediaUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedMedia((prev) => ({ ...prev, [post.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* SMOOTH BOTTOM FADE: Softly blends the bottom edge of the tilted phone into the page surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 z-20"
        style={{
          background:
            "linear-gradient(to top, var(--md-sys-color-surface) 18%, color-mix(in srgb, var(--md-sys-color-surface) 82%, transparent) 58%, transparent 100%)",
        }}
      />
    </div>
  );
}

export function Landing() {
  useSEO({
    title: "Genç Sosyal — Gençlerin Yeni Nesil Sosyal Ağı",
    description:
      "Gençlerin yeni nesil sosyal ağı. Üret, paylaş, keşfet. Yazılım ve donanım projelerini sergile, ekip kur, Web, Android ve Linux sürümleriyle ücretsiz katıl.",
    canonicalPath: "/",
    allowIndexing: true,
  });

  const { actualTheme, toggleTheme } = useThemeStore();
  const { isAuthenticated, user: authUser } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedUpcoming, setSelectedUpcoming] = useState<string | null>(null);
  const [apkDownloadStarted, setApkDownloadStarted] = useState(false);
  const [selectedLinuxPkg, setSelectedLinuxPkg] =
    useState<LinuxPackageOption["id"]>("deb");
  const [linuxDownloadStarted, setLinuxDownloadStarted] = useState<string | null>(
    null
  );
  const [copiedLinuxCmd, setCopiedLinuxCmd] = useState<string | null>(null);

  // Live profile, posts, and member count rendered in the Hero Showcase
  const [showcaseProfile, setShowcaseProfile] = useState<ShowcaseProfileData>(
    DEFAULT_SHOWCASE_PROFILE
  );
  const [showcasePosts, setShowcasePosts] = useState<ShowcasePostData[]>(
    DEFAULT_SHOWCASE_POSTS
  );
  const [totalMembersCount, setTotalMembersCount] = useState<number>(7);

  // Live @gencsosyal official profile by default, or logged-in visitor's own profile
  const targetShowcaseUsername =
    isAuthenticated && authUser?.username ? authUser.username : "gencsosyal";

  useEffect(() => {
    let active = true;

    fetchApi(`/users/${encodeURIComponent(targetShowcaseUsername)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success || !json.data) return;
        const d = json.data;
        const liveInterests =
          Array.isArray(d.interests) && d.interests.length > 0
            ? d.interests
            : d.accountCategory
            ? [String(d.accountCategory), "Yazılım", "TEKNOFEST"]
            : DEFAULT_SHOWCASE_PROFILE.interests;

        setShowcaseProfile({
          id: Number(d.id || 2),
          username: d.username || targetShowcaseUsername,
          displayName: d.displayName || d.username || "Genç Sosyal",
          bio: d.bio || DEFAULT_SHOWCASE_PROFILE.bio,
          avatarUrl: d.avatarUrl || DEFAULT_SHOWCASE_PROFILE.avatarUrl,
          coverUrl: d.coverUrl || DEFAULT_SHOWCASE_PROFILE.coverUrl,
          location: d.location || null,
          website: d.website || DEFAULT_SHOWCASE_PROFILE.website,
          interests: liveInterests,
          isVerified: Boolean(d.isVerified),
          isOfficialAccount: Boolean(d.isOfficialAccount),
          accountCategory: d.accountCategory || null,
          followersCount: Number(d.followersCount || 0),
          followingCount: Number(d.followingCount || 0),
          postsCount: Number(d.postsCount || 0),
          projectsCount: Number(d.projectsCount || 0),
          weeklyRank: d.weeklyRank || null,
        });

        if (d.id) {
          fetchApi(`/users/${d.id}/posts?limit=2`)
            .then((r) => (r.ok ? r.json() : null))
            .then((pj) => {
              if (!active || !pj?.success) return;
              const raw = Array.isArray(pj.data)
                ? pj.data
                : Array.isArray(pj.data?.posts)
                ? pj.data.posts
                : [];
              if (raw.length > 0) {
                setShowcasePosts(
                  raw.slice(0, 2).map((p: any) => {
                    const firstImage = Array.isArray(p.media)
                      ? p.media.find(
                          (m: any) =>
                            m?.mediaUrl &&
                            (!m?.mediaType || String(m.mediaType).startsWith("image"))
                        )?.mediaUrl || null
                      : null;
                    return {
                      id: Number(p.id),
                      content: String(p.content || "Yeni paylaşım"),
                      mediaUrl: firstImage,
                      likeCount: Number(p.likeCount || 0),
                      commentCount: Number(p.commentCount || 0),
                      viewCount: Number(p.viewCount || 0),
                      createdAt: String(p.createdAt || ""),
                    };
                  })
                );
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    // Live active user/member count from public gamification leaderboard & communities
    Promise.all([
      fetchApi("/gamification/leaderboard?limit=100")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetchApi("/communities")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([lbJson, commJson]) => {
      if (!active) return;
      const lbCount = Array.isArray(lbJson?.data?.leaderboard)
        ? lbJson.data.leaderboard.length
        : 0;
      const commSum = Array.isArray(commJson?.data)
        ? commJson.data.reduce(
            (acc: number, c: any) => acc + Number(c?.memberCount || 0),
            0
          )
        : 0;
      const best = Math.max(lbCount, commSum);
      if (best > 0) {
        setTotalMembersCount(best);
      }
    });

    return () => {
      active = false;
    };
  }, [targetShowcaseUsername]);

  const activeLinuxPackage =
    LINUX_PACKAGES.find((p) => p.id === selectedLinuxPkg) || LINUX_PACKAGES[0];

  const handleCopyLinuxCommand = async (pkg: LinuxPackageOption) => {
    try {
      await navigator.clipboard.writeText(pkg.installCommand);
      setCopiedLinuxCmd(pkg.id);
      window.setTimeout(() => {
        setCopiedLinuxCmd((prev) => (prev === pkg.id ? null : prev));
      }, 2200);
    } catch {}
  };

  const faqs = [
    {
      q: "Genç Sosyal kimler için tasarlandı?",
      a: "Lise ve üniversite öğrencileri, genç yazılımcılar, donanım geliştiricileri, tasarımcılar ve TEKNOFEST yarışma ekipleri için kuruldu. 15 yaş ve üzeri üretmeye meraklı herkes ücretsiz katılabilir.",
    },
    {
      q: "Android uygulamasını nasıl kurabilirim?",
      a: "Sayfadaki 'Google Play'den İndir' butonuna tıklayarak resmi Genç Sosyal (com.gencsosyal.app) uygulamasını Google Play Store üzerinden tek dokunuşla ve otomatik güncellemelerle güvenle kurabilirsin.",
    },
    {
      q: "Linux, App Store ve Windows sürümleri nasıl kurulur?",
      a: "Linux masaüstü uygulamamız Ubuntu 20.04/22.04/24.04+, Debian, Linux Mint, Pop!_OS ve Pardus için .deb (GLIBC 2.31 uyumlu), Arch, Fedora ve diğer tüm dağıtımlar için .tar.gz olarak yayında. iOS App Store ve Windows sürümlerimiz ise çok yakında indirmeye açılacak.",
    },
    {
      q: "Platform tamamen ücretsiz ve güvenli mi?",
      a: "Evet. Genç Sosyal tamamen ücretsizdir, ödeme duvarı veya reklam takibi içermez. Tüm veriler 6698 sayılı KVKK standartlarına uygun biçimde korunur ve üçüncü taraflarla paylaşılmaz.",
    },
    {
      q: "Okul kulübüm veya TEKNOFEST takımım için alan açabilir miyim?",
      a: "Evet. Takımlar bölümünden yazılım, elektronik, mekanik ve sunum rollerinde ücretsiz ilan açabilir; Topluluklar alanında okul kulübünü veya yarışma grubunu organize edebilirsin.",
    },
  ];

  const upcomingPlatforms = [
    {
      id: "ios",
      name: "App Store",
      status: "Çok yakında",
      detail: "iPhone ve iPad uygulaması mağaza incelemesine hazırlanıyor.",
      icon: AppleLogo,
    },
    {
      id: "windows",
      name: "Windows",
      status: "Yakında",
      detail: "Windows 10 ve 11 için yerel masaüstü kurulum paketi hazırlanıyor.",
      icon: WindowsLogo,
    },
  ];

  const webOpenTarget = isAuthenticated ? "/feed" : "/login";

  return (
    <div className="min-h-screen w-full bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] selection:bg-[var(--md-sys-color-primary)] selection:text-[var(--md-sys-color-on-primary)] transition-colors overflow-x-clip">
      {/* 1. CLEAN FIXED TOP BAR (HEADER) */}
      <header className="sticky top-0 z-50 w-full bg-[var(--md-sys-color-surface)]/95 backdrop-blur-md border-b border-[var(--lg-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Genç Sosyal Logo + Bold Brand Name */}
          <Link
            to={isAuthenticated ? "/feed" : "/"}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] rounded-xl"
          >
            <GencSosyalMark className="w-8 h-8" />
            <span className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]">
              Genç Sosyal
            </span>
          </Link>

          {/* Right: Side-by-side Filled Pill "Web'de aç" + Soft Background "Menü" */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Link
              to={webOpenTarget}
              className="inline-flex items-center justify-center px-4 sm:px-5 h-9 sm:h-10 rounded-full text-xs sm:text-sm font-semibold lg-btn-primary whitespace-nowrap shrink-0"
            >
              Web&apos;de aç
            </Link>

            <button
              type="button"
              data-plain-btn="true"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Menüyü kapat" : "Menüyü aç"}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 h-9 sm:h-10 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {menuOpen ? (
                <X className="w-4 h-4 shrink-0" />
              ) : (
                <Menu className="w-4 h-4 shrink-0" />
              )}
              <span>Menü</span>
            </button>
          </div>
        </div>

        {/* Clean Expandable Navigation Menu Drawer */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] shadow-[0_18px_40px_-20px_rgba(15,23,42,0.2)]"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
                <nav
                  aria-label="Hızlı gezinme"
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-sm font-medium"
                >
                  <a
                    href="#uygulama"
                    onClick={() => setMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors text-center"
                  >
                    Uygulamalar
                  </a>
                  <a
                    href="#ozellikler"
                    onClick={() => setMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors text-center"
                  >
                    Özellikler
                  </a>
                  <Link
                    to="/feed"
                    onClick={() => setMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors text-center"
                  >
                    Canlı Akış
                  </Link>
                  <Link
                    to="/projects"
                    onClick={() => setMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors text-center"
                  >
                    Projeler
                  </Link>
                  <Link
                    to="/teknofest"
                    onClick={() => setMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors text-center"
                  >
                    TEKNOFEST
                  </Link>
                  <Link
                    to="/ai"
                    onClick={() => setMenuOpen(false)}
                    className="px-3.5 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] transition-colors text-center"
                  >
                    Genç AI
                  </Link>
                </nav>

                <div className="pt-3 border-t border-[var(--lg-border)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      to={isAuthenticated ? "/feed" : "/register"}
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold lg-btn-primary whitespace-nowrap"
                    >
                      <span>{isAuthenticated ? "Akışa Dön" : "Ücretsiz Katıl"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    {!isAuthenticated && (
                      <Link
                        to="/login"
                        onClick={() => setMenuOpen(false)}
                        className="inline-flex items-center px-4 py-2.5 rounded-full text-sm font-semibold lg-btn-outline whitespace-nowrap"
                      >
                        Giriş Yap
                      </Link>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="lg-btn-outline inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium text-[var(--md-sys-color-on-surface)] cursor-pointer"
                  >
                    {actualTheme === "dark" ? (
                      <>
                        <Sun className="w-4 h-4 text-amber-400" />
                        <span>Açık Tema</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4" />
                        <span>Koyu Tema</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* 2, 3, 4 & 5. LAYERED BRAND-GRADIENT HERO + TILTED LIVE PHONE + FLOATING BADGES + BOTTOM CTAs */}
        <section className="relative overflow-x-clip">
          {/* Vibrant Fresh Brand Vertical Gradient melting seamlessly into page surface below phone */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[690px] sm:h-[760px] lg:h-[820px] z-0"
            style={{
              background:
                actualTheme === "dark"
                  ? "linear-gradient(180deg, #1353CC 0%, #1644A3 34%, #11234A 64%, var(--md-sys-color-surface) 92%)"
                  : "linear-gradient(180deg, #1565EE 0%, #2E7CF6 34%, #82B3FA 64%, var(--md-sys-color-surface) 91%)",
            }}
          />

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-11 lg:pt-14 pb-14 sm:pb-20">
            {/* Centered Clear Slogan at Top */}
            <div className="text-center max-w-2xl mx-auto mb-5 sm:mb-7">
              <h1 className="text-[17px] sm:text-[20px] md:text-[22px] font-semibold tracking-[-0.015em] text-white/95 text-balance leading-snug">
                Gençlerin yeni nesil sosyal ağı. Üret, paylaş, keşfet.
              </h1>
            </div>

            {/* Layered Giant "genç" / "sosyal" Typography + Tilted Live Smartphone + Flanking Floating Cards */}
            <HeroTiltedPhoneStage
              profile={showcaseProfile}
              posts={showcasePosts}
              totalMembersCount={totalMembersCount}
              isOwnerLoggedIn={Boolean(
                isAuthenticated &&
                  authUser?.username?.toLowerCase() ===
                    showcaseProfile.username.toLowerCase()
              )}
            />

            {/* 5. BOTTOM CTA PILL BUTTONS, HELPER TEXT & 3 CLEAN PILL BADGES */}
            <div className="relative z-30 -mt-3 sm:-mt-5 flex flex-col items-center text-center">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 w-full max-w-[432px]">
                <Link
                  to={webOpenTarget}
                  className="inline-flex items-center justify-center h-12 sm:h-[52px] px-4 sm:px-6 rounded-full lg-btn-primary text-[13.5px] sm:text-[15px] font-semibold whitespace-nowrap"
                >
                  Web&apos;de aç
                </Link>

                <a
                  href="#uygulama"
                  className="inline-flex items-center justify-center h-12 sm:h-[52px] px-4 sm:px-6 rounded-full lg-btn-outline text-[13.5px] sm:text-[15px] font-semibold whitespace-nowrap"
                >
                  Uygulamayı indir
                </a>
              </div>

              <p className="mt-4 text-xs sm:text-[13.5px] text-[var(--md-sys-color-on-surface-variant)]">
                Kurulum istemeden tarayıcıdan da kullanabilirsin.
              </p>

              {/* 3 Clean Outlined Pill Badges */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                {["SOSYAL AĞ", "TOPLULUK", "ÜCRETSİZ"].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center px-3.5 py-1.5 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--md-sys-color-on-surface-variant)]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. APPLICATION DOWNLOAD HUB (#uygulama) */}
        <section
          id="uygulama"
          aria-labelledby="download-heading"
          className="border-y border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Editorial Visual Column */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="w-full aspect-[4/3] lg:aspect-auto lg:flex-1 min-h-[260px] rounded-2xl overflow-hidden border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]">
                  <EditorialImageFrame
                    src="/images/landing/app-studio.jpg"
                    alt="Genç Sosyal mobil ve masaüstü deneyimini temsil eden çalışma masası"
                    fallbackTitle="Her Cihazda Genç Sosyal"
                    fallbackCaption="Android APK ve Linux (.deb / .tar.gz) yayında · App Store ve Windows hazırlanıyor"
                  />
                </div>

                {/* Quiet Release Specification Card */}
                <div className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                      <Compass className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                        Resmî Sunucu Dağıtımı
                      </p>
                      <p className="text-[var(--md-sys-color-on-surface-variant)] truncate">
                        Doğrudan gencsosyal.com üzerinden imzalı paketler
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[var(--md-sys-color-surface-container)] font-mono text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] shrink-0">
                    v3.2
                  </span>
                </div>
              </div>

              {/* Right Download Matrix */}
              <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                    Uygulama Merkezi
                  </p>
                  <h2
                    id="download-heading"
                    className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]"
                  >
                    Genç Sosyal&apos;i cihazına indir.
                  </h2>
                  <p className="text-[15px] sm:text-base leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-2xl">
                    Android mobil uygulamamızı Google Play Store&apos;dan, tüm Ubuntu/Debian
                    sürümleriyle uyumlu Linux masaüstü (.deb ve .tar.gz) paketlerimizi ise resmî
                    sunucumuzdan güvenle indirebilirsin.
                  </p>
                </div>

                {/* Primary Active Download: Android Google Play */}
                <div className="m3-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <AndroidLogo className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                            Android Uygulaması
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                            Google Play&apos;de Yayında
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                          Google Play Store
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          com.gencsosyal.app
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          Android 8.0+
                        </p>
                      </div>
                    </div>

                    <a
                      href={GOOGLE_PLAY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setApkDownloadStarted(true)}
                      className="lg-btn-primary inline-flex items-center justify-center gap-2 px-5 min-h-[42px] rounded-full text-sm font-semibold whitespace-nowrap shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      <span>Google Play&apos;den İndir</span>
                    </a>
                  </div>

                  <div className="pt-3 border-t border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {apkDownloadStarted
                          ? "Google Play Store açıldı. Kurulumu tek dokunuşla tamamlayabilirsin."
                          : "Google Play Store üzerinden güvenli kurulum ve otomatik güncellemeler."}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] opacity-80 truncate">
                      play.google.com · com.gencsosyal.app
                    </span>
                  </div>
                </div>

                {/* Active Download: Linux Desktop (.deb & .tar.gz) */}
                <div className="m3-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
                        <LinuxLogo className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                            Linux Masaüstü Uygulaması
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                            GLIBC 2.31+ Uyumlu
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                          {activeLinuxPackage.distros}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="tabular-nums font-medium">
                            {activeLinuxPackage.sizeLabel}
                          </span>
                        </p>
                      </div>
                    </div>

                    <a
                      href={activeLinuxPackage.url}
                      download={activeLinuxPackage.filename}
                      onClick={() =>
                        setLinuxDownloadStarted(activeLinuxPackage.filename)
                      }
                      className="lg-btn-primary inline-flex items-center justify-center gap-2 px-5 min-h-[42px] rounded-full text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{activeLinuxPackage.shortLabel} İndir</span>
                    </a>
                  </div>

                  {/* Distro Package Switcher */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                    {LINUX_PACKAGES.map((pkg) => {
                      const isActive = pkg.id === selectedLinuxPkg;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          data-plain-btn="true"
                          onClick={() => setSelectedLinuxPkg(pkg.id)}
                          className={`text-left px-3.5 py-2.5 rounded-lg transition-all cursor-pointer ${
                            isActive
                              ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs border border-[var(--lg-border)]"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span>{pkg.label}</span>
                            <span className="font-mono text-[11px] tabular-nums opacity-80">
                              {pkg.id === "deb" ? ".deb" : ".tar.gz"} · {pkg.sizeLabel}
                            </span>
                          </div>
                          <div className="text-[11px] opacity-75 truncate mt-0.5">
                            {pkg.distros}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* One-Line Terminal Install Command */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Terminal className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        <span>Terminal ile hızlı kurulum</span>
                      </span>
                      {linuxDownloadStarted === activeLinuxPackage.filename && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {activeLinuxPackage.filename} indiriliyor...
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] px-3.5 py-2">
                      <code className="flex-1 min-w-0 font-mono text-[11.5px] sm:text-xs text-[var(--md-sys-color-on-surface)] overflow-x-auto whitespace-nowrap no-scrollbar">
                        {activeLinuxPackage.installCommand}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyLinuxCommand(activeLinuxPackage)}
                        className="lg-btn-outline h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        {copiedLinuxCmd === activeLinuxPackage.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Kopyalandı</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Kopyala</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Upcoming Platforms */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {upcomingPlatforms.map((platform) => {
                    const Icon = platform.icon;
                    const isSelected = selectedUpcoming === platform.id;
                    return (
                      <button
                        key={platform.id}
                        type="button"
                        onClick={() =>
                          setSelectedUpcoming((prev) =>
                            prev === platform.id ? null : platform.id
                          )
                        }
                        aria-expanded={isSelected}
                        className={`text-left rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-xs"
                            : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] hover:border-[var(--md-sys-color-outline)]/45"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{platform.status}</span>
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] mt-3.5">
                          {platform.name}
                        </h3>
                        <p className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)] mt-1">
                          {platform.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {selectedUpcoming && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
                    <span className="inline-flex items-center gap-2">
                      <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      <span>
                        {selectedUpcoming === "ios"
                          ? "App Store sürümü çok yakında yayında olacak. Şimdilik Safari üzerinden ana ekrana ekleyerek uygulama gibi kullanabilirsin."
                          : "Windows uygulaması yakında yayınlanacak. Şimdilik tarayıcıdan tam ekran web sürümüne erişebilirsin."}
                      </span>
                    </span>
                    <Link
                      to={webOpenTarget}
                      className="font-semibold text-[var(--md-sys-color-primary)] hover:underline whitespace-nowrap"
                    >
                      Web Sürümüyle Devam Et →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* CORE CAPABILITIES — CLEAN CORPORATE SAAS BENTO GRID */}
        <section
          id="ozellikler"
          aria-labelledby="features-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 lg:mb-14">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                Platform Yetenekleri
              </p>
              <h2
                id="features-heading"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]"
              >
                Sosyal ağdan fazlası: üretim ve ekip çalışması için tek çatı.
              </h2>
            </div>
            <Link
              to="/explore"
              className="self-start lg:self-auto lg-btn-outline inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full text-sm font-semibold whitespace-nowrap"
            >
              <span>Tüm Alanları Keşfet</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {/* 01. Wide Marquee Card */}
            <Link
              to="/projects"
              className="lg:col-span-2 group m3-card hover:border-[var(--md-sys-color-outline)]/45 hover:shadow-[var(--md-elevation-1)] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center">
                    <FolderGit2 className="w-4 h-4" />
                  </span>
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    01 · Proje Vitrini ve Portföy
                  </p>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Projelerini yaşayan bir portföy olarak sergile.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-2xl">
                  GitHub deponu, canlı demo bağlantını, ekran görüntülerini ve teknik mimari
                  notlarını tek kartta topla. Diğer geliştiricilerden geri bildirim al,
                  staj ve yarışma başvurularında doğrudan paylaş.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--lg-border)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Projeleri İncele</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 02. Genç AI */}
            <Link
              to="/ai"
              className="group m3-card hover:border-[var(--md-sys-color-outline)]/45 hover:shadow-[var(--md-elevation-1)] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    02 · Genç AI
                  </p>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Kod, görsel ve teknik rapor asistanı.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  Hata ayıklama, ekran görüntüsü analizi, algoritma soruları ve TEKNOFEST
                  rapor taslakları için 15+ güvenli yapay zekâ çalışma alanı.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--lg-border)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Genç AI&apos;ı Aç</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 03. Takımlar & Topluluklar */}
            <Link
              to="/teams"
              className="group m3-card hover:border-[var(--md-sys-color-outline)]/45 hover:shadow-[var(--md-elevation-1)] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </span>
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    03 · Takımlar &amp; Topluluklar
                  </p>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Eksik ekip arkadaşını rol bazlı bul.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  Yazılım, mekanik, elektronik veya tasarım rolleri için takım ilanı aç;
                  okul kulübün için özel topluluk alanı kur.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--lg-border)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Takımlara Göz At</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 04. Scroll, Hikâyeler ve Akış */}
            <Link
              to="/feed"
              className="group m3-card hover:border-[var(--md-sys-color-outline)]/45 hover:shadow-[var(--md-elevation-1)] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </span>
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    04 · Akış, Hikâyeler &amp; Scroll
                  </p>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Sade ve reklamsız paylaşım akışı.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  Fotoğraf, 100 MB&apos;a kadar kısa video, müzikli hikâyeler ve proje
                  güncellemeleriyle gününü üretici topluluğuyla paylaş.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--lg-border)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Canlı Akışa Git</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>

            {/* 05. Genç Quiz & 19 Mayıs Ligi */}
            <Link
              to="/quiz"
              className="group m3-card hover:border-[var(--md-sys-color-outline)]/45 hover:shadow-[var(--md-elevation-1)] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Trophy className="w-4 h-4" />
                  </span>
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    05 · Genç Quiz &amp; Gençlik Ligi
                  </p>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                  Bilgiyle yarış, kalıcı rozetler kazan.
                </h3>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                  1v1 sezonluk lig düellolarına katıl, arkadaşlarınla canlı bilgi yarışması
                  odaları kur ve profilinde özel başarı rozetleri sergile.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[var(--lg-border)] text-sm font-semibold text-[var(--md-sys-color-primary)]">
                <span>Yarışmaları Keşfet</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          </div>
        </section>

        {/* TEKNOFEST & MAKER PROOF SECTION */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24">
          <div className="m3-card rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 min-h-[260px] sm:min-h-[340px]">
              <EditorialImageFrame
                src="/images/landing/teknofest-makers.jpg"
                alt="TEKNOFEST yarışması için insansız hava aracı prototipi hazırlayan genç mühendisler"
                fallbackTitle="TEKNOFEST 2026 Köşesi"
                fallbackCaption="30 Eylül – 4 Ekim 2026 · Şanlıurfa GAP Havalimanı"
              />
            </div>

            <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-center space-y-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                TEKNOFEST 2026 · 30 Eylül – 4 Ekim · Şanlıurfa
              </p>

              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]">
                Yarışma hazırlığından sahaya kadar aynı ekipte.
              </h2>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                İHA, Roket, Savaşan İHA, Yapay Zekâ ve Eğitim Teknolojileri kategorilerindeki
                öğrenci ekipleri atölye notlarını, saha testlerini ve festival anılarını
                TEKNOFEST Köşesi&apos;nde arşivliyor.
              </p>

              <ul className="space-y-2.5 text-sm text-[var(--md-sys-color-on-surface)]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
                  <span>Ön Tasarım ve Kritik Tasarım rehberleriyle planlı hazırlık</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
                  <span>81 ilden öğrenci ve danışmanlarla ücretsiz ekip kurma</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
                  <span>Fotoğraf, video ve proje arşiviyle kalıcı takım hafızası</span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/teknofest"
                  className="lg-btn-primary inline-flex items-center gap-1.5 px-5 min-h-[42px] rounded-full text-sm font-semibold whitespace-nowrap"
                >
                  <span>TEKNOFEST Köşesini Gör</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/rehber"
                  className="lg-btn-outline inline-flex items-center gap-1 px-4 min-h-[42px] rounded-full text-sm font-semibold whitespace-nowrap"
                >
                  <span>Hazırlık Rehberleri</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* TWO-COLUMN CORPORATE FAQ SECTION */}
        <section
          aria-labelledby="faq-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                Sıkça Sorulan Sorular
              </p>
              <h2
                id="faq-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]"
              >
                Merak edilenler
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                Üyelik, uygulama kurulumu, KVKK veri güvenliği ve öğrenci kulüpleri hakkında
                en sık sorulan soruların yanıtları.
              </p>
              <div className="pt-2">
                <Link
                  to="/rehber"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline"
                >
                  <span>Detaylı rehberlere göz at</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-8 m3-card divide-y divide-[var(--lg-border)] overflow-hidden">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      data-plain-btn="true"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 sm:px-6 py-4.5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[var(--glass-tint-hover)] transition-colors"
                    >
                      <span className="text-[15px] sm:text-base font-semibold text-[var(--md-sys-color-on-surface)]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] shrink-0 transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="px-5 sm:px-6 pb-5 pr-10 text-sm sm:text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                            {item.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FINAL CONVERSION BAND */}
        <section className="border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2.5 max-w-xl">
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance text-[var(--md-sys-color-on-surface)]">
                Projelerini paylaşmaya bugün başla.
              </h2>
              <p className="text-sm sm:text-base text-[var(--md-sys-color-on-surface-variant)]">
                Web üzerinden saniyeler içinde hesabını oluştur veya Android &amp; Linux
                uygulamalarını indirerek Genç Sosyal&apos;i her cihazında kullan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to={webOpenTarget}
                className="lg-btn-primary inline-flex items-center justify-center gap-2 px-6 min-h-[46px] rounded-full text-sm sm:text-[15px] font-semibold whitespace-nowrap shrink-0"
              >
                <span>Web&apos;de aç</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={GOOGLE_PLAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setApkDownloadStarted(true)}
                className="lg-btn-outline inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-full text-sm sm:text-[15px] font-semibold whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Google Play&apos;den İndir</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET STRUCTURED FOOTER */}
      <footer className="border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-[var(--lg-border)]">
            <div className="col-span-2 md:col-span-1 space-y-3">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)]"
              >
                <GencSosyalMark className="w-7 h-7" />
                <span>Genç Sosyal</span>
              </Link>
              <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] max-w-xs">
                Genç üreticilerin, yazılımcıların ve öğrenci takımlarının ücretsiz yerli
                sosyal ağı.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">Platform</p>
              <ul className="space-y-2 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  <Link to="/feed" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Canlı Akış
                  </Link>
                </li>
                <li>
                  <Link to="/projects" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Proje Vitrini
                  </Link>
                </li>
                <li>
                  <Link to="/teams" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Takımlar
                  </Link>
                </li>
                <li>
                  <Link to="/communities" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Topluluklar
                  </Link>
                </li>
                <li>
                  <Link to="/teknofest" className="hover:text-[var(--md-sys-color-on-surface)]">
                    TEKNOFEST
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">Uygulamalar</p>
              <ul className="space-y-2 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  <a
                    href={GOOGLE_PLAY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--md-sys-color-primary)] font-medium hover:underline"
                  >
                    Android (Google Play)
                  </a>
                </li>
                <li>
                  <a
                    href={LINUX_DEB_URL}
                    download="genc-sosyal-linux-x64.deb"
                    className="text-[var(--md-sys-color-primary)] font-medium hover:underline"
                  >
                    Linux (.deb · {LINUX_PACKAGES[0].sizeLabel})
                  </a>
                </li>
                <li>
                  <a
                    href={LINUX_TAR_URL}
                    download="genc-sosyal-linux-x64.tar.gz"
                    className="text-[var(--md-sys-color-primary)] font-medium hover:underline"
                  >
                    Linux (.tar.gz · {LINUX_PACKAGES[1].sizeLabel})
                  </a>
                </li>
                <li>App Store · Çok yakında</li>
                <li>Windows · Yakında</li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[var(--md-sys-color-on-surface)]">Yasal ve Bilgi</p>
              <ul className="space-y-2 text-[var(--md-sys-color-on-surface-variant)]">
                <li>
                  <Link to="/rehber" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Rehberler
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Gizlilik Politikası
                  </Link>
                </li>
                <li>
                  <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)]">
                    KVKK Aydınlatma Metni
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)]">
                    Kullanım Koşulları
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <p>© {new Date().getFullYear()} Genç Sosyal. Tüm hakları saklıdır.</p>
            <button
              type="button"
              onClick={toggleTheme}
              className="lg-btn-outline inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              {actualTheme === "dark" ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Açık Temaya Geç</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Koyu Temaya Geç</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
