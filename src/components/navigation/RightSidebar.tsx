import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { SuggestedUsers } from "../SuggestedUsers";
import { fetchApi } from "../../lib/api";
import { Search, ArrowRight, AlertCircle, RefreshCw, X } from "lucide-react";
import { Button } from "../ui/Button";
import { BilhostSponsor } from "../BilhostSponsor";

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
  const location = useLocation();

  const [rightQuery, setRightQuery] = useState("");
  const [popularCommunities, setPopularCommunities] = useState<Community[]>([]);
  const [communitiesLoading, setCommunitiesLoading] = useState<boolean>(true);
  const [communitiesError, setCommunitiesError] = useState<boolean>(false);

  const loadCommunities = async () => {
    setCommunitiesLoading(true);
    setCommunitiesError(false);
    try {
      const res = await fetchApi("/communities");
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
    <div className="flex flex-col gap-5 pb-8">
      {/* 1. Clean Top Search Field */}
      {!isOnExplore && (
        <form onSubmit={handleRightSearch} role="search" className="relative w-full">
          <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={rightQuery}
            onChange={(e) => setRightQuery(e.target.value)}
            placeholder="Ara: kullanıcı, proje, #etiket..."
            aria-label="Keşfet araması"
            className="w-full h-9 pl-9 pr-8 rounded-lg liquid-glass-input text-[13px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none"
          />
          {rightQuery && (
            <button
              type="button"
              onClick={() => setRightQuery("")}
              aria-label="Temizle"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      )}

      {/* 2. Unauthenticated Minimal Prompt */}
      {!isAuthenticated && (
        <div className="rounded-xl border border-[var(--lg-border)] bg-[var(--lg-bg)] p-4">
          <h3 className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight mb-1">
            Genç Sosyal&apos;e Katıl
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-3.5">
            Geliştiriciler, tasarımcılar ve üreticilerle tanış, çalışmalarını paylaş.
          </p>
          <Button variant="primary" size="sm" fullWidth onClick={() => openModal()}>
            Giriş Yap / Kaydol
          </Button>
        </div>
      )}

      {/* 3. Trending Hashtags (1px divide-y clean editorial block) */}
      <section
        aria-labelledby="trending-heading"
        className="rounded-xl border border-[var(--lg-border)] bg-[var(--lg-bg)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--lg-border)]">
          <h3
            id="trending-heading"
            className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight"
          >
            Gündem
          </h3>
          <Link
            to="/explore"
            className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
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
              <span>Gündem alınamadı</span>
            </div>
            <button
              type="button"
              onClick={loadTrending}
              aria-label="Yeniden dene"
              className="p-1.5 rounded hover:bg-[var(--glass-tint-hover)] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        ) : trendingTags.length === 0 ? (
          <div className="p-4 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Henüz gündem konusu yok
          </div>
        ) : (
          <div className="divide-y divide-[var(--lg-border)]">
            {trendingTags.slice(0, 5).map((tag, idx) => (
              <Link
                key={tag.name}
                to={`/hashtags/${tag.name}`}
                className="flex items-center justify-between px-4 py-2.5 hover:bg-[var(--glass-tint-hover)] transition-colors group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-[var(--md-sys-color-outline)] tabular-nums">
                      {idx + 1}
                    </span>
                    <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                      #{tag.name}
                    </p>
                  </div>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] pl-4">
                    {tag.count} gönderi
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-outline)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4. Suggested Accounts */}
      {isAuthenticated && (
        <section
          aria-labelledby="suggested-users-heading"
          className="rounded-xl border border-[var(--lg-border)] bg-[var(--lg-bg)] p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <h3
              id="suggested-users-heading"
              className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight"
            >
              Önerilen Hesaplar
            </h3>
            <Link
              to="/explore"
              className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
            >
              Tümü
            </Link>
          </div>
          <SuggestedUsers />
        </section>
      )}

      {/* 5. Popular Communities */}
      {!communitiesLoading && !communitiesError && popularCommunities.length > 0 && (
        <section
          aria-labelledby="popular-communities-heading"
          className="rounded-xl border border-[var(--lg-border)] bg-[var(--lg-bg)] overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--lg-border)]">
            <h3
              id="popular-communities-heading"
              className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight"
            >
              Topluluklar
            </h3>
            <Link
              to="/communities"
              className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
            >
              Keşfet
            </Link>
          </div>
          <div className="divide-y divide-[var(--lg-border)]">
            {popularCommunities.map((c) => (
              <Link
                key={c.id}
                to={`/communities/${encodeURIComponent(c.slug)}`}
                className="flex items-center justify-between px-4 py-2.5 hover:bg-[var(--glass-tint-hover)] transition-colors group"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] truncate transition-colors">
                    {c.name}
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {c.memberCount || 0} üye
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--md-sys-color-outline)] group-hover:text-[var(--md-sys-color-on-surface)] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Minimal Editorial Footer */}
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
}
