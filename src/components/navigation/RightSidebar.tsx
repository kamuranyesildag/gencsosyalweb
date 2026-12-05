import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { SuggestedUsers } from '../SuggestedUsers';
import { ProfileCompletionCard } from '../ProfileCompletionCard';
import { DailyQuestCard } from '../DailyQuestCard';
import { QuickPollCard } from '../QuickPollCard';
import { LeaderboardCard } from '../LeaderboardCard';
import { fetchApi } from '../../lib/api';
import { Users, Hash, ArrowRight, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import { BilhostSponsor } from '../BilhostSponsor';
import { GencAiBrandMark } from '../genai/GencAiBrandMark';

interface Community {
  id: string;
  name: string;
  slug: string;
  memberCount?: number;
}

interface TrendingTag {
  name: string;
  normalizedName: string;
  count: number;
}

export function RightSidebar() {
  const { isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const navigate = useNavigate();

  const [popularCommunities, setPopularCommunities] = useState<Community[]>([]);
  const [communitiesLoading, setCommunitiesLoading] = useState<boolean>(true);
  const [communitiesError, setCommunitiesError] = useState<boolean>(false);

  const loadCommunities = async () => {
    setCommunitiesLoading(true);
    setCommunitiesError(false);
    try {
      const res = await fetchApi('/communities');
      const json = await res.json();
      if (json.success) {
        setPopularCommunities((json.data || []).slice(0, 3));
      } else {
        setCommunitiesError(true);
      }
    } catch {
      setCommunitiesError(true);
    } finally {
      setCommunitiesLoading(false);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const [trendingTags, setTrendingTags] = useState<TrendingTag[]>([]);
  const [trendingLoading, setTrendingLoading] = useState<boolean>(true);
  const [trendingError, setTrendingError] = useState<boolean>(false);

  const loadTrending = async () => {
    setTrendingLoading(true);
    setTrendingError(false);
    try {
      const res = await fetchApi('/hashtags/trending/top');
      const json = await res.json();
      if (json.success) {
        setTrendingTags(json.data || []);
      } else {
        setTrendingError(true);
      }
    } catch {
      setTrendingError(true);
    } finally {
      setTrendingLoading(false);
    }
  };

  useEffect(() => {
    loadTrending();
  }, []);

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* 1. Unauthenticated CTA M3 Tonal Card */}
      {!isAuthenticated && (
        <div className="liquid-glass rounded-[24px] p-5">
          <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center mb-3">
            <Sparkles className="w-5 h-5 stroke-[2]" />
          </div>
          <h3 className="text-base font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight mb-1">
            Genç Sosyal&apos;e Katıl
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-4">
            Genç geliştiriciler, tasarımcılar ve üreticilerle tanış, projelerini toplulukla paylaş.
          </p>
          <Button variant="primary" size="sm" fullWidth onClick={() => openModal()}>
            Giriş Yap / Kaydol
          </Button>
        </div>
      )}

      {/* 1b. Genç AI Measured Discovery Card */}
      <section
        aria-label="Genç AI Tanıtım"
        className="m3-card p-4 border border-[var(--md-sys-color-primary)]/20 bg-gradient-to-br from-blue-600/[0.06] via-transparent to-indigo-600/[0.05]"
      >
        <div className="flex items-start gap-3">
          <GencAiBrandMark size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Genç AI
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
              Fikirlerini geliştir, öğren, üret ve keşfet.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) openModal();
            else navigate('/genc-ai');
          }}
          className="mt-3 w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity cursor-pointer"
        >
          <span>Genç AI&apos;ı Aç</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* 2. Suggested Users */}
      {isAuthenticated && (
        <section
          aria-labelledby="suggested-users-heading"
          className="m3-card p-4"
        >
          <div className="flex items-center justify-between mb-3 px-0.5">
            <h3
              id="suggested-users-heading"
              className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2"
            >
              <Users className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              Kimi Takip Etmeli
            </h3>
            <Link
              to="/explore"
              className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
            >
              Tümü
            </Link>
          </div>
          <SuggestedUsers />
        </section>
      )}

      {/* 3. Trending Hashtags */}
      <section aria-labelledby="trending-heading" className="m3-card p-4">
        <div className="flex items-center justify-between mb-3 px-0.5">
          <h3
            id="trending-heading"
            className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2"
          >
            <Hash className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Gündemdeki Konular
          </h3>
        </div>

        {trendingLoading ? (
          <div className="py-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Gündem yükleniyor...
          </div>
        ) : trendingError ? (
          <div className="py-3 px-3 flex items-center justify-between text-xs bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] rounded-2xl">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Gündem alınamadı</span>
            </div>
            <button
              type="button"
              onClick={loadTrending}
              aria-label="Yeniden dene"
              className="p-1.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        ) : trendingTags.length === 0 ? (
          <div className="py-3 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Henüz gündem konusu yok
          </div>
        ) : (
          <div className="space-y-1">
            {trendingTags.slice(0, 5).map((tag) => (
              <Link
                key={tag.name}
                to={`/hashtags/${tag.name}`}
                className="flex items-center justify-between px-3 py-2.5 rounded-2xl hover:bg-white/45 dark:hover:bg-white/[0.07] transition-colors group"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    #{tag.name}
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {tag.count} gönderi
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] transition-colors" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4. Popular Communities */}
      <section aria-labelledby="popular-communities-heading" className="m3-card p-4">
        <div className="flex items-center justify-between mb-3 px-0.5">
          <h3
            id="popular-communities-heading"
            className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2"
          >
            <Users className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Topluluklar
          </h3>
          <Link
            to="/communities"
            className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
          >
            Keşfet
          </Link>
        </div>

        {communitiesLoading ? (
          <div className="py-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Topluluklar yükleniyor...
          </div>
        ) : communitiesError ? (
          <div className="py-3 px-3 flex items-center justify-between text-xs bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] rounded-2xl">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Topluluklar alınamadı</span>
            </div>
            <button
              type="button"
              onClick={loadCommunities}
              aria-label="Yeniden dene"
              className="p-1.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        ) : popularCommunities.length === 0 ? (
          <div className="py-3 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Henüz topluluk bulunmuyor
          </div>
        ) : (
          <div className="space-y-1.5">
            {popularCommunities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigate(`/communities/${c.slug}`)}
                className="flex items-center justify-between w-full p-2.5 rounded-2xl bg-white/40 dark:bg-white/[0.05] hover:bg-white/70 dark:hover:bg-white/[0.09] border border-[var(--lg-border)] transition-colors cursor-pointer text-left group"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0 font-bold text-[11px]">
                    {c.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                      {c.name}
                    </p>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {c.memberCount || 0} üye
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all shrink-0 ml-1.5" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 5. Tertiary Widgets */}
      {isAuthenticated && <ProfileCompletionCard />}
      {isAuthenticated && <DailyQuestCard />}
      <LeaderboardCard />
      <QuickPollCard />

      {/* 6. Infrastructure Sponsor: Bilhost */}
      <BilhostSponsor variant="card" />

      {/* 7. Subtle Footer */}
      <footer className="px-2 pt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
        <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
          Kullanım Şartları
        </Link>
        <span>&bull;</span>
        <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
          Gizlilik Politikası
        </Link>
        <span>&bull;</span>
        <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
          KVKK Aydınlatma Metni
        </Link>
        <span>&bull;</span>
        <Link to="/projects" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
          Projeler
        </Link>
        <span>&bull;</span>
        <Link to="/communities" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
          Topluluklar
        </Link>
        <div className="w-full mt-1.5 text-[11px] opacity-75">
          &copy; {new Date().getFullYear()} Genç Sosyal
        </div>
      </footer>
    </div>
  );
}
