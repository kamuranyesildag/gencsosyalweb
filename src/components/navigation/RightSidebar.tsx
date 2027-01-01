import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { SuggestedUsers } from "../SuggestedUsers";
import { fetchApi } from "../../lib/api";
import {
  Search,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  X,
  Bot,
  CalendarDays,
  Trophy,
  Gamepad2,
  Rocket,
  Users,
  TrendingUp,
} from "lucide-react";
import { Button } from "../ui/Button";
import { BilhostSponsor } from "../BilhostSponsor";

interface Community {
  id: number | string;
  name: string;
  slug: string;
  category?: string | null;
  memberCount?: number;
}

interface TrendingTag {
  name: string;
  normalizedName: string;
  count: number;
}

const PLATFORM_EVENTS = [
  {
    title: "19 Mayıs Gençlik Ligi",
    subtitle: "Haftalık eşleşmeler & liderlik tablosu",
    to: "/youth-league",
    icon: Trophy,
  },
  {
    title: "TEKNOFEST Köşesi",
    subtitle: "Projeler, takımlar ve festival akışı",
    to: "/teknofest",
    icon: Rocket,
  },
  {
    title: "Genç Quiz Odaları",
    subtitle: "Canlı bilgi yarışmaları ve 1v1 düello",
    to: "/quiz",
    icon: Gamepad2,
  },
] as const;

export const RightSidebar = React.memo(function RightSidebar() {
  const { isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [rightQuery, setRightQuery] = useState("");
  const [popularCommunities, setPopularCommunities] = useState<Community[]>([]);
  const [communitiesLoading, setCommunitiesLoading] = useState<boolean>(true);
  const [communitiesError, setCommunitiesError] = useState<boolean>(false);

  const loadCommunities = async () => {
    setCommunitiesLoading(true);
    setCommunitiesError(false);
    try {
      const res = await fetchApi("/communities?limit=12");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const sorted = [...json.data].sort(
          (a: Community, b: Community) => (b.memberCount || 0) - (a.memberCount || 0)
        );
        setPopularCommunities(sorted.slice(0, 4));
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
      const res = await fetchApi("/hashtags/trending/top");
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

  const handleRightSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = rightQuery.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
  };

  const isOnExplore = location.pathname.startsWith("/explore");

  return (
    <div className="flex flex-col gap-3.5 pb-8">
      {/* 1. Clean Top Search Bar */}
      {!isOnExplore && (
        <form onSubmit={handleRightSearch} role="search" className="relative w-full group">
          <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-focus-within:text-[var(--md-sys-color-primary)] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={rightQuery}
            onChange={(e) => setRightQuery(e.target.value)}
            placeholder="Ara: kullanıcı, proje, #etiket..."
            aria-label="Keşfet araması"
            className="w-full h-10 pl-10 pr-8 rounded-full liquid-glass-input text-[13px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none"
          />
          {rightQuery && (
            <button
              type="button"
              onClick={() => setRightQuery("")}
              aria-label="Aramayı temizle"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      )}

      {/* 2. Unauthenticated Join Prompt */}
      {!isAuthenticated && (
        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-4">
          <h3 className="text-[14px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight mb-1">
            Genç Sosyal&apos;e Katıl
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-3">
            Geliştiriciler, tasarımcılar ve topluluklarla tanış, projelerini paylaş.
          </p>
          <Button variant="primary" size="sm" isPill fullWidth onClick={() => openModal()}>
            Giriş Yap / Kaydol
          </Button>
        </div>
      )}

      {/* 3. Genç AI Quick Access Card */}
      <section
        aria-labelledby="genc-ai-sidebar-heading"
        className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-primary)]/25 p-4 space-y-3"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
            <Bot className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h3
              id="genc-ai-sidebar-heading"
              className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
            >
              Genç AI Asistan
            </h3>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] leading-snug mt-0.5">
              Kod, ders notu, özet ve içerik fikirleri için anında destek al.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) openModal();
            else navigate("/ai");
          }}
          className="w-full h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-[0.98] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <span>Genç AI&apos;ı Aç</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* 4. Trending Topics */}
      <section
        aria-labelledby="trending-heading"
        className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--lg-border)]">
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <h3
              id="trending-heading"
              className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
            >
              Trend Konular
            </h3>
          </div>
          <Link
            to="/explore"
            className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
          >
            Tümü
          </Link>
        </div>

        {trendingLoading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-1">
                <div className="h-3 w-24 rounded gs-skeleton" />
                <div className="h-2.5 w-14 rounded gs-skeleton" />
              </div>
            ))}
          </div>
        ) : trendingError ? (
          <div className="p-3.5 flex items-center justify-between text-xs text-[var(--md-sys-color-error)]">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Trendler alınamadı</span>
            </div>
            <button
              type="button"
              onClick={loadTrending}
              aria-label="Yeniden dene"
              className="p-1.5 rounded-full hover:bg-[var(--glass-tint-hover)] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        ) : trendingTags.length === 0 ? (
          <div className="p-4 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Henüz trend konu yok
          </div>
        ) : (
          <div className="divide-y divide-[var(--lg-border)]">
            {trendingTags.slice(0, 5).map((tag, idx) => (
              <Link
                key={tag.name}
                to={`/hashtags/${tag.name}`}
                className="flex items-center justify-between px-4 py-2.5 hover:bg-[var(--glass-tint-hover)] transition-colors group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-md bg-[var(--md-sys-color-surface-container)] text-[10.5px] font-mono font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                      #{tag.name}
                    </p>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {tag.count} gönderi
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-outline)] group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 5. Popular Communities */}
      {!communitiesLoading && !communitiesError && popularCommunities.length > 0 && (
        <section
          aria-labelledby="popular-communities-heading"
          className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--lg-border)]">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              <h3
                id="popular-communities-heading"
                className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
              >
                Popüler Topluluklar
              </h3>
            </div>
            <Link
              to="/communities"
              className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
            >
              Keşfet
            </Link>
          </div>
          <div className="divide-y divide-[var(--lg-border)]">
            {popularCommunities.map((c) => (
              <Link
                key={c.id}
                to={`/communities/${encodeURIComponent(c.slug)}`}
                className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-[var(--glass-tint-hover)] transition-colors group"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                    {c.name}
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums truncate">
                    {c.category ? `${c.category} · ` : ""}
                    {c.memberCount || 0} üye
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-outline)] group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Events, Competitions & League */}
      <section
        aria-labelledby="upcoming-events-heading"
        className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--lg-border)]">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <h3
              id="upcoming-events-heading"
              className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
            >
              Etkinlikler ve Ligler
            </h3>
          </div>
        </div>
        <div className="divide-y divide-[var(--lg-border)]">
          {PLATFORM_EVENTS.map((ev) => {
            const Icon = ev.icon;
            return (
              <Link
                key={ev.to}
                to={ev.to}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--glass-tint-hover)] transition-colors group"
              >
                <span className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                    {ev.title}
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    {ev.subtitle}
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-outline)] group-hover:text-[var(--md-sys-color-primary)] shrink-0" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. Suggested Accounts */}
      {isAuthenticated && (
        <section
          aria-labelledby="suggested-users-heading"
          className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <h3
              id="suggested-users-heading"
              className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
            >
              Önerilen Hesaplar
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

      {/* 8. Minimal Editorial Footer */}
      <footer className="px-1 pt-1 text-[11.5px] text-[var(--md-sys-color-outline)] space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link to="/rehber" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
            Rehber
          </Link>
          <Link to="/privacy" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
            Gizlilik
          </Link>
          <Link to="/terms" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
            Şartlar
          </Link>
          <Link to="/kvkk" className="hover:text-[var(--md-sys-color-on-surface)] transition-colors">
            KVKK
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <span>© {new Date().getFullYear()} Genç Sosyal</span>
          <span>·</span>
          <BilhostSponsor variant="inline" />
        </div>
      </footer>
    </div>
  );
});
