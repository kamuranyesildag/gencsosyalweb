import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Check,
  Copy,
  Crown,
  Gift,
  Lock,
  RefreshCw,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useSEO } from "../hooks/useSEO";
import { Avatar } from "../components/ui/Avatar";
import { toast } from "../components/ui/Toast";
import { cn } from "../lib/utils";

interface ReferralMilestoneItem {
  key: string;
  name: string;
  description: string;
  iconUrl: string;
  requiredInvites: number;
  tierLabel: string;
  unlocked: boolean;
  awardedAt: string | null;
  remaining: number;
}

interface InvitedFriendItem {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  joinedAt: string;
}

interface LeaderboardEntry {
  rank: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  inviteCount: number;
  isCurrentUser: boolean;
}

interface ReferralDashboardData {
  referralCode: string;
  invitePath: string;
  verifiedInviteCount: number;
  unlockedBadgeCount: number;
  totalBadgeCount: number;
  nextMilestone: ReferralMilestoneItem | null;
  milestones: ReferralMilestoneItem[];
  invitedFriends: InvitedFriendItem[];
  leaderboard: LeaderboardEntry[];
}

function MilestoneEmblem({
  iconUrl,
  unlocked,
}: {
  iconUrl: string;
  unlocked: boolean;
}) {
  const iconProps = {
    className: cn(
      "w-5 h-5",
      unlocked
        ? "text-[var(--md-sys-color-primary)]"
        : "text-[var(--md-sys-color-on-surface-variant)]"
    ),
  };

  if (iconUrl === "ReferralSpark") return <Sparkles {...iconProps} />;
  if (iconUrl === "ReferralConnector") return <Users {...iconProps} />;
  if (iconUrl === "ReferralAmbassador") return <Award {...iconProps} />;
  if (iconUrl === "ReferralFounder") return <Crown {...iconProps} />;
  return <Award {...iconProps} />;
}

export function InviteFriends() {
  useSEO({
    title: "Arkadaşını Davet Et | Genç Sosyal",
    description:
      "Arkadaşlarını Genç Sosyal'e davet et, doğrulanan her yeni katılımla profilinde sergilenen özel elçi rozetlerinin kilidini aç.",
    canonicalPath: "/invite",
    allowIndexing: false,
  });

  const { user } = useAuthStore();
  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"link" | "code" | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi("/referrals/me");
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Davet bilgileri yüklenemedi.");
      }
      setData(json.data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Davet bilgileri alınırken bir sorun oluştu."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const inviteUrl = useMemo(() => {
    if (!data?.invitePath) return "";
    if (typeof window === "undefined") return data.invitePath;
    return `${window.location.origin}${data.invitePath}`;
  }, [data?.invitePath]);

  const handleCopy = async (text: string, kind: "link" | "code") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      toast.success(kind === "link" ? "Davet linki kopyalandı." : "Davet kodu kopyalandı.");
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      toast.error("Kopyalama başarısız oldu.");
    }
  };

  const handleNativeShare = async () => {
    if (!inviteUrl) return;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Genç Sosyal'e Katıl",
          text: "Genç Sosyal'de projelerini paylaş, topluluklara katıl ve Genç AI ile üret! Davet linkimle katıl:",
          url: inviteUrl,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }
    await handleCopy(inviteUrl, "link");
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="space-y-2 animate-pulse">
          <div className="h-7 w-56 rounded-lg bg-[var(--md-sys-color-surface-container-high)]" />
          <div className="h-4 w-96 max-w-full rounded-lg bg-[var(--md-sys-color-surface-container)]" />
        </div>
        <div className="h-48 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Davet sayfası yüklenemedi
            </h1>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
              {error || "Beklenmeyen bir hata oluştu."}
            </p>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold cursor-pointer hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tekrar Dene</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] text-balance">
            Arkadaşını Davet Et
          </h1>
          <p className="text-sm sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            Özel davet linkini arkadaşlarınla paylaş. E-posta doğrulamasını tamamlayan her yeni
            katılımla profilinde sergilenen özel elçi rozetlerinin kilidini aç.
          </p>
        </div>
        {user?.username && (
          <Link
            to={`/profile/${user.username}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--md-sys-color-primary)] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Profil Rozetlerim</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        )}
      </header>

      {/* Primary Focal Anchor: Invite Link & Metrics Surface */}
      <section
        aria-label="Kişisel davet bağlantısı ve özet"
        className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-5 sm:p-6 space-y-6"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
              Kişisel Davet Bağlantın
            </h2>
            <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
              <span>Davet Kodu:</span>
              <span className="font-mono font-bold tracking-wider text-[var(--md-sys-color-on-surface)] tabular-nums">
                {data.referralCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(data.referralCode, "code")}
                aria-label="Davet kodunu kopyala"
                className="inline-flex items-center gap-1 text-[var(--md-sys-color-primary)] hover:underline cursor-pointer font-semibold whitespace-nowrap"
              >
                {copiedType === "code" ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Kopyalandı</span>
                  </>
                ) : (
                  <span>Kopyala</span>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] flex items-center">
              <span className="text-xs sm:text-sm font-mono text-[var(--md-sys-color-on-surface)] truncate select-all">
                {inviteUrl}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(inviteUrl, "link")}
                className="flex-1 sm:flex-initial h-11 px-5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] focus-visible:ring-offset-2"
              >
                {copiedType === "link" ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Linki Kopyala</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleNativeShare}
                aria-label="Davet linkini paylaş"
                className="h-11 px-4 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[var(--md-sys-color-surface-container)] active:scale-[0.99] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
              >
                <Share2 className="w-4 h-4" />
                <span>Paylaş</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clean 3-column Metric Row separated by hairline dividers */}
        <div className="pt-5 border-t border-[var(--lg-border)] grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x sm:divide-[var(--lg-border)]">
          <div className="sm:pr-5">
            <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Doğrulanan Davet
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)] mt-1">
              {data.verifiedInviteCount}
            </div>
          </div>

          <div className="sm:px-5">
            <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Açılan Profil Rozeti
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)] mt-1">
              {data.unlockedBadgeCount} / {data.totalBadgeCount}
            </div>
          </div>

          <div className="sm:pl-5">
            <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Sıradaki Rozet Hedefi
            </div>
            <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] mt-1.5 leading-snug">
              {data.nextMilestone ? (
                <>
                  {data.nextMilestone.name} ·{" "}
                  <span className="tabular-nums text-[var(--md-sys-color-primary)]">
                    {data.nextMilestone.remaining} davet kaldı
                  </span>
                </>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400">
                  Tüm davet rozetleri açıldı
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Profile Badge Milestones */}
      <section aria-labelledby="referral-badges-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2
            id="referral-badges-heading"
            className="text-lg font-bold tracking-tight text-[var(--md-sys-color-on-surface)]"
          >
            Profil Rozeti Hedefleri
          </h2>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Kazanılan rozetler otomatik olarak profil sayfanda görünür.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {data.milestones.map((m) => {
            const progressRatio = Math.min(
              1,
              m.requiredInvites > 0 ? data.verifiedInviteCount / m.requiredInvites : 0
            );
            const currentCapped = Math.min(data.verifiedInviteCount, m.requiredInvites);

            return (
              <article
                key={m.key}
                className={cn(
                  "rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors",
                  m.unlocked
                    ? "bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-primary)]/40"
                    : "bg-[var(--md-sys-color-surface)] border-[var(--lg-border)]"
                )}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border",
                      m.unlocked
                        ? "bg-[var(--md-sys-color-primary)]/10 border-[var(--md-sys-color-primary)]/25"
                        : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)]"
                    )}
                  >
                    <MilestoneEmblem iconUrl={m.iconUrl} unlocked={m.unlocked} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {m.name}
                      </h3>
                      <span className="text-xs font-semibold tabular-nums text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap shrink-0">
                        {m.tierLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                      {m.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div
                    className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={currentCapped}
                    aria-valuemin={0}
                    aria-valuemax={m.requiredInvites}
                    aria-label={`${m.name} ilerlemesi`}
                  >
                    <div
                      className={cn(
                        "h-full rounded-full origin-left transition-transform duration-300",
                        m.unlocked
                          ? "bg-emerald-600 dark:bg-emerald-400"
                          : "bg-[var(--md-sys-color-primary)]"
                      )}
                      style={{ transform: `scaleX(${progressRatio})` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    {m.unlocked ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          Profilinde aktif
                          {m.awardedAt
                            ? ` · ${new Date(m.awardedAt).toLocaleDateString("tr-TR", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}`
                            : ""}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                        <Lock className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{m.remaining} davet kaldı</span>
                      </span>
                    )}
                    <span className="font-mono text-[11px] tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                      {currentCapped}/{m.requiredInvites}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Split: Invited Friends & Ambassador Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Invited Friends */}
        <section
          aria-labelledby="invited-friends-heading"
          className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="invited-friends-heading"
              className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Davetinle Katılanlar</span>
            </h2>
            <span className="text-xs font-medium tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
              {data.verifiedInviteCount} kişi
            </span>
          </div>

          {data.invitedFriends.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] flex items-center justify-center mx-auto text-[var(--md-sys-color-on-surface-variant)]">
                <Gift className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-xs mx-auto">
                <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                  Henüz davet edilen arkadaşın yok
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  Linkini arkadaşlarına gönder; e-posta doğrulamasını tamamladıklarında burada
                  görünürler ve ilk rozetin otomatik açılır.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(inviteUrl, "link")}
                className="h-9 px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Davet Linkini Kopyala</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--lg-border)]">
              {data.invitedFriends.map((friend) => (
                <li key={friend.id}>
                  <Link
                    to={`/profile/${friend.username}`}
                    className="flex items-center justify-between gap-3 py-3 hover:opacity-85 transition-opacity"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        url={friend.avatarUrl}
                        name={friend.displayName}
                        size="sm"
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                          {friend.displayName}
                        </p>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          @{friend.username}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs tabular-nums text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap shrink-0">
                      {new Date(friend.joinedAt).toLocaleDateString("tr-TR", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Community Ambassadors Leaderboard */}
        <section
          aria-labelledby="invite-leaderboard-heading"
          className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="invite-leaderboard-heading"
              className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2"
            >
              <Trophy className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Topluluk Elçileri</span>
            </h2>
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              En çok davet edenler
            </span>
          </div>

          {data.leaderboard.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                İlk elçi sen olabilirsin
              </p>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                İlk arkadaşını davet ederek sıralamanın başına geç.
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-[var(--lg-border)]">
              {data.leaderboard.map((entry) => (
                <li key={entry.username}>
                  <Link
                    to={`/profile/${entry.username}`}
                    className={cn(
                      "flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-xl transition-colors",
                      entry.isCurrentUser
                        ? "bg-[var(--md-sys-color-primary)]/8"
                        : "hover:bg-[var(--md-sys-color-surface-container)]/60"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-center text-xs font-bold tabular-nums text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                        {entry.rank}
                      </span>
                      <Avatar
                        url={entry.avatarUrl}
                        name={entry.displayName}
                        size="sm"
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">
                          {entry.displayName}
                          {entry.isCurrentUser ? " (Sen)" : ""}
                        </p>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          @{entry.username}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0">
                      {entry.inviteCount} davet
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

export default InviteFriends;
