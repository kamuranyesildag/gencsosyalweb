import React, { useState, useEffect } from "react";
import { Link } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { useSEO } from "../hooks/useSEO";
import { 
  Trophy, 
  ArrowLeft, 
  Search, 
  ShieldCheck, 
  Users, 
  Flame, 
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Crown,
  Medal,
  Award,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Avatar } from "../components/ui/Avatar";

interface Participant {
  id: number;
  userId: number;
  username: string;
  avatarUrl: string | null;
  totalPoints: number;
  matchesWon: number;
  matchesPlayed: number;
  correctAnswersCount: number;
  ageGroup: string;
  currentRound: string;
  rank: number;
}

export default function YouthLeagueLeaderboard() {
  useSEO({
    title: "Liderlik Tablosu ve Sıralama — 19 Mayıs Ligi | Genç Sosyal",
    description: "19 Mayıs Gençlik Ligi resmi canlı liderlik tablosu. Yaş gruplarına göre en yüksek puanı toplayan şampiyonları ve sıralamaları keşfedin.",
    canonicalPath: "/youth-league/leaderboard",
    allowIndexing: true,
  });

  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<Participant[]>([]);
  const [ageGroup, setAgeGroup] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (ageGroup !== "all") params.append("ageGroup", ageGroup);
      params.append("page", page.toString());
      params.append("limit", "25");

      const res = await fetch(`/api/v1/league/leaderboard?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setLeaderboard(json.leaderboard || []);
        if (json.pagination) {
          setTotalPages(json.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      console.error("Failed to load leaderboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [ageGroup, page]);

  const filteredList = leaderboard.filter((p) =>
    searchQuery ? p.username.toLowerCase().includes(searchQuery.toLowerCase().trim()) : true
  );

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-6 overflow-x-hidden">
      {/* Top Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/youth-league"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Gençlik Ligi Ana Sayfası
          </Link>
          <h1 className="text-xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-amber-500 shrink-0" />
            <span>Canlı Liderlik Tablosu</span>
          </h1>
          <p className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Öğrenci güvenliği ve gizliliği gereği sadece platform içi kullanıcı adı ve yarışma skorları listelenir.
          </p>
        </div>

        {/* Age Group Filters */}
        <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] p-1.5 rounded-full shrink-0 overflow-x-auto no-scrollbar max-w-full border border-[var(--md-sys-color-outline-variant)]">
          {[
            { key: "all", label: "Tümü" },
            { key: "13-15", label: "13–15 Yaş" },
            { key: "16-17", label: "16–17 Yaş" },
            { key: "18+", label: "18+ Yaş" },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => {
                setAgeGroup(f.key);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                ageGroup === f.key
                  ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Yarışmacı kullanıcı adı ara..."
          className="w-full pl-11 pr-4 py-3 bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent focus:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)] rounded-full text-sm focus:outline-none transition-colors"
        />
      </div>

      {/* Leaderboard Table Card */}
      <Card className="m3-card rounded-[28px] overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3">
            <RefreshCw className="w-6 h-6 text-amber-500 animate-spin" />
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Sıralama yükleniyor...</p>
          </div>
        ) : filteredList.length > 0 ? (
          <div className="divide-y divide-[var(--md-sys-color-outline-variant)]">
            {filteredList.map((p) => {
              const isCurrentUser = user?.username === p.username;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between p-4 px-6 transition-colors ${
                    isCurrentUser
                      ? "bg-[var(--md-sys-color-secondary-container)]/50"
                      : "hover:bg-[var(--md-sys-color-surface-container-high)]/60"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono font-black text-sm w-7 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                      {p.rank === 1 ? (
                        <Crown className="w-4 h-4 text-amber-500" />
                      ) : p.rank === 2 ? (
                        <Medal className="w-4 h-4 text-slate-400" />
                      ) : p.rank === 3 ? (
                        <Award className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                      ) : (
                        `#${p.rank}`
                      )}
                    </span>

                    <Avatar url={p.avatarUrl || undefined} name={p.username} size="sm" />

                    <div>
                      <div className="font-extrabold text-sm text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                        @{p.username}
                        {isCurrentUser && (
                          <Badge variant="primary" className="text-[10px]">Sen</Badge>
                        )}
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        {p.ageGroup} Kategorisi
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 text-right">
                    <div className="hidden sm:block">
                      <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">Galibiyet / Maç</div>
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        {p.matchesWon} / {p.matchesPlayed}
                      </div>
                    </div>

                    <div className="hidden md:block">
                      <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">Doğru Cevap</div>
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {p.correctAnswersCount}
                      </div>
                    </div>

                    <div className="min-w-[70px]">
                      <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">Toplam Puan</div>
                      <div className="text-base font-black text-[var(--md-sys-color-primary)] font-mono">
                        {p.totalPoints}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-12 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
            {searchQuery ? "Arama kriterine uygun yarışmacı bulunamadı." : "Bu kategoride henüz yarışmacı bulunmuyor."}
          </div>
        )}

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between text-xs">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Önceki
            </Button>
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Sayfa {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full flex items-center gap-1"
            >
              Sonraki <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
