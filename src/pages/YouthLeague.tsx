import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { fetchApi } from "../lib/api";
import { useAuthModalStore } from "../context/useAuthModal";
import { useSEO } from "../hooks/useSEO";
import { 
  Trophy, 
  Flame, 
  Swords, 
  Award, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  Sparkles, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle,
  HelpCircle,
  BarChart3,
  Archive,
  RefreshCw,
  Zap,
  BookOpen,
  Landmark,
  FlaskConical,
  Cpu,
  Globe,
  Brain,
  Crown,
  Medal,
  X,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Avatar } from "../components/ui/Avatar";
import { showToast } from "../components/ui/Toast";
import { motion } from "motion/react";

interface LeagueData {
  season: {
    id: number;
    year: number;
    title: string;
    theme: string;
    description: string;
    registrationStartDate: string;
    registrationEndDate: string;
    startDate: string;
    endDate: string;
    status: "UPCOMING" | "REGISTRATION_OPEN" | "IN_PROGRESS" | "COMPLETED" | "ARCHIVED";
    totalParticipants: number;
    totalMatches: number;
    settings: {
      ageGroups: string[];
      pointsCorrect: number;
      pointsHardBonus: number;
      maxSpeedBonus: number;
      questionTimeLimit: number;
      questionsPerMatch: number;
      simulationMode?: boolean;
    };
  };
  stats: {
    activeQuestionsCount: number;
    topLeaders: Array<{
      id: number;
      userId: number;
      username: string;
      avatarUrl: string | null;
      totalPoints: number;
      matchesWon: number;
      matchesPlayed: number;
      ageGroup: string;
    }>;
  };
  userState: {
    isRegistered: boolean;
    participation: {
      id: number;
      ageGroup: string;
      totalPoints: number;
      matchesPlayed: number;
      matchesWon: number;
      correctAnswersCount: number;
      currentRound: string;
      rank: number;
    } | null;
    calculatedAge: number;
    suggestedAgeGroup: string;
  };
}

export default function YouthLeague() {
  useSEO({
    title: "19 Mayıs Gençlik Ligi — 1v1 Bilgi Düelloları | Genç Sosyal",
    description: "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı Bilgi ve Yetenek Ligi. Tarih, bilim, teknoloji ve sporda Türkiye'nin gençleriyle yarış!",
    canonicalPath: "/youth-league",
    allowIndexing: true,
  });

  const { isAuthenticated, user } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LeagueData | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "leaderboard" | "rules" | "badges">("overview");

  // Registration modal state
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [selectedAgeGroup, setSelectedAgeGroup] = useState("16-17");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [startingMatch, setStartingMatch] = useState(false);

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const fetchLeagueData = async () => {
    try {
      const res = await fetchApi("/league/current");
      const json = await res.json();
      if (json.success) {
        setData(json);
        if (json.userState?.suggestedAgeGroup) {
          setSelectedAgeGroup(json.userState.suggestedAgeGroup);
        }
      }
    } catch (err) {
      console.error("Failed to load league data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeagueData();
  }, [isAuthenticated]);

  // Countdown ticker
  useEffect(() => {
    if (!data?.season) return;

    const calculateTime = () => {
      const now = new Date().getTime();
      let targetDate = new Date(data.season.startDate).getTime();

      // If already started, count down to end date
      if (data.season.status === "IN_PROGRESS") {
        targetDate = new Date(data.season.endDate).getTime();
      } else if (data.season.status === "UPCOMING") {
        targetDate = new Date(data.season.registrationStartDate).getTime();
      }

      const diff = targetDate - now;
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [data?.season]);

  const handleRegister = async () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }

    if (!acceptedTerms) {
      showToast({ title: "Lütfen katılım koşullarını onaylayın.", type: "error" });
      return;
    }

    setIsRegistering(true);
    try {
      const res = await fetchApi("/league/register", {
        method: "POST",
        data: { ageGroup: selectedAgeGroup },
      });
      const json = await res.json();
      if (json.success) {
        showToast({ title: json.message || "Katılımın tamamlandı!", type: "success" });
        setShowRegisterModal(false);
        fetchLeagueData();
      } else {
        showToast({ title: json.error?.message || "Kayıt olunamadı.", type: "error" });
      }
    } catch (err) {
      showToast({ title: "Bir ağ hatası oluştu.", type: "error" });
    } finally {
      setIsRegistering(false);
    }
  };

  const handleStartMatch = async () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }

    setStartingMatch(true);
    try {
      const res = await fetchApi("/league/match/start", {
        method: "POST",
      });
      const json = await res.json();
      if (json.success && json.match) {
        showToast({ title: "Maç hazır! Başarılar dileriz.", type: "success" });
        navigate(`/youth-league/match/${json.match.id}`);
      } else {
        showToast({ title: json.error?.message || "Maç başlatılamadı.", type: "error" });
      }
    } catch (err) {
      showToast({ title: "Sunucu bağlantı hatası.", type: "error" });
    } finally {
      setStartingMatch(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 space-y-4">
        <RefreshCw className="w-8 h-8 text-red-600 animate-spin" />
        <p className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">19 Mayıs Gençlik Ligi yükleniyor...</p>
      </div>
    );
  }

  const season = data?.season;
  const isRegistered = data?.userState?.isRegistered;
  const userParticipation = data?.userState?.participation;

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-6 sm:space-y-8 overflow-x-hidden">
      {/* 1. HERO BANNER: 19 Mayıs Milli Mücadele Ruhu */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-red-600 via-rose-700 to-slate-900 text-white p-5 sm:p-10 shadow-sm border border-red-500/30">
        {/* Decorative background badges */}
        <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 right-4 sm:right-10 opacity-10 pointer-events-none select-none text-7xl sm:text-9xl font-black">
          1919
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 sm:gap-8">
          <div className="space-y-3 sm:space-y-4 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-md text-[11px] sm:text-xs font-bold uppercase tracking-wider text-red-100 max-w-full truncate">
              <Flame className="w-3.5 h-3.5 text-amber-300 animate-pulse shrink-0" />
              <span className="truncate">19 Mayıs Gençlik ve Spor Bayramı</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              {season?.title || "19 Mayıs Gençlik Ligi"}
            </h1>

            <p className="text-red-100/90 text-xs sm:text-base leading-relaxed font-normal">
              {season?.description ||
                "Atatürk'ün gençliğe emanet ettiği cumhuriyet meşalesini bilgi, bilim ve teknolojiyle geleceğe taşıyoruz. Hemen katıl, 1v1 düellolarda yarış ve şampiyonluk rozetini kazan!"}
            </p>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
              {isRegistered ? (
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                  <Button
                    onClick={handleStartMatch}
                    isLoading={startingMatch}
                    className="w-full sm:w-auto bg-amber-400 hover:bg-amber-300 text-slate-950 font-black shadow-sm px-5 sm:px-6 py-3 rounded-full flex items-center justify-center gap-2 transition-all text-sm"
                  >
                    <Swords className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 shrink-0" />
                    <span>Hemen Maça Başla (1v1)</span>
                  </Button>
                  <div className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-white/15 backdrop-blur-md px-4 py-2.5 rounded-full text-[11px] sm:text-xs font-semibold text-white text-center">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>Kayıtlı ({userParticipation?.ageGroup})</span>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={() => {
                    if (!isAuthenticated) openModal();
                    else setShowRegisterModal(true);
                  }}
                  className="w-full sm:w-auto bg-white hover:bg-slate-100 text-red-700 font-extrabold shadow-sm px-6 sm:px-8 py-3.5 rounded-full flex items-center justify-center gap-2 transition-all text-sm"
                >
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
                  <span>Gençlik Ligi'ne Katıl</span>
                </Button>
              )}

              <Link to="/youth-league/archive" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto border-white/30 text-white hover:bg-white/10 rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold py-2.5 px-4"
                >
                  <Archive className="w-4 h-4 shrink-0" />
                  <span>Geçmiş Sezonlar</span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Countdown & Status Block */}
          <div className="bg-black/30 backdrop-blur-md p-4 sm:p-5 rounded-[24px] border border-white/15 space-y-3 sm:space-y-4 w-full md:w-auto shrink-0 md:min-w-[260px]">
            <div className="flex items-center justify-between text-xs text-red-200">
              <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[11px] sm:text-xs">
                <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                {season?.status === "IN_PROGRESS"
                  ? "Lig Bitişine Kalan"
                  : season?.status === "REGISTRATION_OPEN"
                  ? "Lig Başlangıcına Kalan"
                  : "Geri Sayım"}
              </span>
              <span className="text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-full bg-white/20 font-mono font-bold text-white">
                {season?.status === "IN_PROGRESS"
                  ? "CANLI LİG"
                  : season?.status === "REGISTRATION_OPEN"
                  ? "KAYITLAR AÇIK"
                  : season?.status || "UPCOMING"}
              </span>
            </div>

            {/* Countdown Grid */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2 text-center">
              <div className="bg-white/10 rounded-2xl p-2 sm:p-2.5">
                <div className="text-lg sm:text-2xl font-black font-mono">{timeLeft.days}</div>
                <div className="text-[9px] sm:text-[10px] text-red-200 uppercase font-semibold">Gün</div>
              </div>
              <div className="bg-white/10 rounded-2xl p-2 sm:p-2.5">
                <div className="text-lg sm:text-2xl font-black font-mono">{timeLeft.hours}</div>
                <div className="text-[9px] sm:text-[10px] text-red-200 uppercase font-semibold">Saat</div>
              </div>
              <div className="bg-white/10 rounded-2xl p-2 sm:p-2.5">
                <div className="text-lg sm:text-2xl font-black font-mono">{timeLeft.minutes}</div>
                <div className="text-[9px] sm:text-[10px] text-red-200 uppercase font-semibold">Dk</div>
              </div>
              <div className="bg-white/10 rounded-2xl p-2 sm:p-2.5">
                <div className="text-lg sm:text-2xl font-black font-mono">{timeLeft.seconds}</div>
                <div className="text-[9px] sm:text-[10px] text-red-200 uppercase font-semibold">Sn</div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] sm:text-xs text-red-200">
              <span>Toplam Katılımcı:</span>
              <span className="font-bold text-white">{season?.totalParticipants || 0} Genç</span>
            </div>
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-red-200">
              <span>Oynanan Maçlar:</span>
              <span className="font-bold text-white">{season?.totalMatches || 0} Maç</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. USER STATS CARD (If Registered) */}
      {isRegistered && userParticipation && (
        <Card className="m3-card p-5 sm:p-6 bg-[var(--md-sys-color-secondary-container)]/35 rounded-[28px] overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center font-black text-lg sm:text-xl shrink-0">
                #{userParticipation.rank}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h3 className="font-bold text-sm sm:text-base text-[var(--md-sys-color-on-surface)]">Lig Performansın</h3>
                  <Badge variant="primary" className="text-[10px] sm:text-xs">
                    {userParticipation.ageGroup} Yaş Kategorisi
                  </Badge>
                </div>
                <p className="text-[11px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  Her kazandığın maç ve hızlı cevap seni zirveye taşır!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center w-full sm:w-auto">
              <div className="bg-[var(--md-sys-color-surface)] p-2.5 sm:p-3 rounded-[20px] border border-[var(--md-sys-color-outline-variant)]">
                <div className="text-[10px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">Toplam Puan</div>
                <div className="text-base sm:text-lg font-black text-[var(--md-sys-color-primary)]">
                  {userParticipation.totalPoints}
                </div>
              </div>
              <div className="bg-[var(--md-sys-color-surface)] p-2.5 sm:p-3 rounded-[20px] border border-[var(--md-sys-color-outline-variant)]">
                <div className="text-[10px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">Galibiyet</div>
                <div className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {userParticipation.matchesWon}/{userParticipation.matchesPlayed}
                </div>
              </div>
              <div className="bg-[var(--md-sys-color-surface)] p-2.5 sm:p-3 rounded-[20px] border border-[var(--md-sys-color-outline-variant)]">
                <div className="text-[10px] sm:text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">Doğru Cevap</div>
                <div className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400">
                  {userParticipation.correctAnswersCount}
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* 3. NAVIGATION TABS */}
      <div className="m3-card rounded-full p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "overview"
              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Genel Bakış & Ödüller
        </button>

        <button
          onClick={() => setActiveTab("leaderboard")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "leaderboard"
              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
          }`}
        >
          <Trophy className="w-4 h-4 text-amber-500" />
          Canlı Liderlik Tablosu
        </button>

        <button
          onClick={() => setActiveTab("rules")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "rules"
              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Format & Kurallar
        </button>

        <button
          onClick={() => setActiveTab("badges")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm transition-all whitespace-nowrap cursor-pointer ${
            activeTab === "badges"
              ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
              : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
          }`}
        >
          <Award className="w-4 h-4 text-rose-500" />
          Lig Rozetleri
        </button>
      </div>

      {/* 4. TAB CONTENTS */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* Categories Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[var(--md-sys-color-on-surface)]">Yarışma Soru Kategorileri</h2>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Her maçta bu 6 temel milli ve evrensel bilgi dalından dengeli sorular yöneltilir.
                </p>
              </div>
              <Badge variant="outline" className="text-xs font-bold">
                {data?.stats?.activeQuestionsCount || 12}+ Onaylı Soru
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { name: "Tarih ve Kültür", Icon: Landmark, desc: "Milli mücadele, cumhuriyet ve sanat", color: "border-red-500/25 bg-red-500/5", iconColor: "bg-red-500/14 text-red-500" },
                { name: "Bilim", Icon: FlaskConical, desc: "Fizik, kimya, biyoloji ve astronomi", color: "border-cyan-500/25 bg-cyan-500/5", iconColor: "bg-cyan-500/14 text-cyan-500" },
                { name: "Teknoloji", Icon: Cpu, desc: "Yazılım, yapay zeka, milli uydu", color: "border-blue-500/25 bg-blue-500/5", iconColor: "bg-blue-500/14 text-blue-500" },
                { name: "Genel Kültür", Icon: Globe, desc: "Dünya mirası, coğrafya ve keşif", color: "border-amber-500/25 bg-amber-500/5", iconColor: "bg-amber-500/14 text-amber-500" },
                { name: "Mantık", Icon: Brain, desc: "Problem çözme ve örüntüler", color: "border-purple-500/25 bg-purple-500/5", iconColor: "bg-purple-500/14 text-purple-500" },
                { name: "Spor", Icon: Trophy, desc: "Olimpiyatlar, milli sporcular", color: "border-emerald-500/25 bg-emerald-500/5", iconColor: "bg-emerald-500/14 text-emerald-500" },
              ].map((c) => {
                const CatIcon = c.Icon;
                return (
                  <Card key={c.name} className={`m3-card p-4 rounded-[24px] border ${c.color} text-center space-y-2.5 flex flex-col items-center`}>
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${c.iconColor}`}>
                      <CatIcon className="w-5 h-5" />
                    </div>
                    <div className="font-bold text-xs text-[var(--md-sys-color-on-surface)]">{c.name}</div>
                    <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] leading-tight">{c.desc}</div>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Top 3 Champions Podium Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[var(--md-sys-color-on-surface)]">Liderlik Kürsüsü</h2>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Şu an ligin zirvesinde yer alan genç şampiyon adayları.
                </p>
              </div>
              <button
                onClick={() => setActiveTab("leaderboard")}
                className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                Tümünü Gör <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {data?.stats?.topLeaders && data.stats.topLeaders.length > 0 ? (
                data.stats.topLeaders.map((leader, idx) => (
                  <Card
                    key={leader.id}
                    className={`m3-card p-5 rounded-[28px] border transition-all text-center relative overflow-hidden ${
                      idx === 0
                        ? "border-amber-400/60 bg-amber-500/8"
                        : idx === 1
                        ? "border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container)]"
                        : "border-amber-700/40 bg-amber-700/8"
                    }`}
                  >
                    <div className="absolute top-3 right-3 inline-flex items-center gap-1 text-xs font-black tabular-nums">
                      {idx === 0 ? (
                        <Crown className="w-4 h-4 text-amber-500" />
                      ) : idx === 1 ? (
                        <Medal className="w-4 h-4 text-slate-400" />
                      ) : (
                        <Award className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                      )}
                      <span>#{idx + 1}</span>
                    </div>
                    <Avatar
                      url={leader.avatarUrl || undefined}
                      name={leader.username}
                      size="lg"
                      className="mx-auto ring-4 ring-[var(--md-sys-color-surface)] shadow-sm mb-3"
                    />
                    <div className="font-extrabold text-sm text-[var(--md-sys-color-on-surface)] truncate">
                      @{leader.username}
                    </div>
                    <Badge variant="outline" className="text-[11px] mt-1">
                      {leader.ageGroup} Yaş
                    </Badge>
                    <div className="mt-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-around text-xs">
                      <div>
                        <div className="text-[var(--md-sys-color-on-surface-variant)] text-[10px]">Puan</div>
                        <div className="font-black text-[var(--md-sys-color-primary)]">{leader.totalPoints}</div>
                      </div>
                      <div>
                        <div className="text-[var(--md-sys-color-on-surface-variant)] text-[10px]">Galibiyet</div>
                        <div className="font-bold text-[var(--md-sys-color-on-surface)]">{leader.matchesWon}</div>
                      </div>
                    </div>
                  </Card>
                ))
              ) : (
                <div className="col-span-3 m3-card p-8 text-center text-[var(--md-sys-color-on-surface-variant)] rounded-[24px]">
                  Henüz maç tamamlanmadı. İlk maçı kazanarak zirveye adını yazdır!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE LEADERBOARD */}
      {activeTab === "leaderboard" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-[var(--md-sys-color-on-surface)]">Gençlik Ligi Sıralaması</h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Gizlilik politikamız gereği sadece platform içi kullanıcı adı ve puan bilgileri listelenir.
              </p>
            </div>
            <Link to="/youth-league/leaderboard">
              <Button size="sm" variant="outline" className="rounded-full flex items-center gap-1.5 text-xs">
                <BarChart3 className="w-3.5 h-3.5" />
                Detaylı Tabloyu Aç
              </Button>
            </Link>
          </div>

          <div className="m3-card rounded-[28px] overflow-hidden">
            <div className="divide-y divide-[var(--md-sys-color-outline-variant)]">
              {data?.stats?.topLeaders && data.stats.topLeaders.length > 0 ? (
                data.stats.topLeaders.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between p-4 px-6 hover:bg-[var(--md-sys-color-surface-container-high)]/60 transition-colors ${
                      user?.username === p.username ? "bg-[var(--md-sys-color-secondary-container)]/50" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono font-black text-sm w-7 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                        {idx === 0 ? (
                          <Crown className="w-4 h-4 text-amber-500" />
                        ) : idx === 1 ? (
                          <Medal className="w-4 h-4 text-slate-400" />
                        ) : idx === 2 ? (
                          <Award className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                        ) : (
                          `#${idx + 1}`
                        )}
                      </span>
                      <Avatar url={p.avatarUrl || undefined} name={p.username} size="sm" />
                      <div>
                        <div className="font-bold text-sm text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                          @{p.username}
                          {user?.username === p.username && (
                            <Badge variant="primary" className="text-[10px]">Sen</Badge>
                          )}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{p.ageGroup} Kategorisi</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-6 text-right">
                      <div className="hidden sm:block">
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">Galibiyet</div>
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          {p.matchesWon} / {p.matchesPlayed}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">Puan</div>
                        <div className="text-base font-black text-[var(--md-sys-color-primary)]">
                          {p.totalPoints}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
                  Liderlik tablosunda henüz yarışmacı bulunmuyor.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RULES & FORMAT */}
      {activeTab === "rules" && (
        <div className="space-y-6">
          <Card className="m3-card p-6 rounded-[28px] space-y-4">
            <h3 className="font-black text-base text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-500" />
              19 Mayıs Gençlik Ligi Formatı ve Eşleşme İlkeleri
            </h3>
            <div className="space-y-3 text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">1. Otomatik Sezon:</strong> Her yıl 1 Mayıs'ta kayıtlar otomatik olarak açılır, 19 Mayıs'ta lig heyecanı başlar ve gün sonunda şampiyonlar belirlenir.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">2. Yaş Grupları:</strong> Kullanıcıların profilindeki doğum yılına göre sistem otomatik olarak <em>13–15</em>, <em>16–17</em> ve <em>18+</em> kategorilerine yerleştirir.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">3. 1v1 Maç Sistemi:</strong> Her maçta 8 soru yöneltilir. Sorular için katılımcılara 20 saniye süre verilir.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">4. Puanlama & Hız Bonusu:</strong> Her doğru cevap +100 puan kazandırır. Zor sorular ek +50 bonus getirir. Soruyu 10 saniyenin altında doğru cevaplayanlar +25'e kadar hız bonusu kazanır.
              </p>
              <p>
                <strong className="text-[var(--md-sys-color-on-surface)]">5. Adil Yarışma & Anti-Cheat:</strong> Sekme değiştirme (blur), bot hızında tıklama (450ms altı) ve çoklu hesap kullanımı otomatik olarak tespit edilir ve şüpheli hesaplar ligden diskalifiye edilir.
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: BADGES & REWARDS */}
      {activeTab === "badges" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              key: "LEAGUE_CHAMPION",
              name: "19 Mayıs Gençlik Ligi Şampiyonu",
              desc: "Sezon finalinde en yüksek puanı toplayarak şampiyonluk tacını takan genç deha.",
              color: "border-amber-400/50 bg-amber-500/10 text-amber-500",
              Icon: Trophy,
            },
            {
              key: "LEAGUE_FINALIST",
              name: "Gençlik Ligi Finalisti",
              desc: "19 Mayıs Gençlik Ligi final aşamasına kadar yükselme başarısı gösteren yarışmacı.",
              color: "border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]",
              Icon: Medal,
            },
            {
              key: "LEAGUE_SPEED_DEMON",
              name: "Hızlı Cevapçı",
              desc: "Soruları 5 saniyenin altında doğru yanıtlayarak hız bonusunu silip süpüren yarışmacı.",
              color: "border-blue-400/50 bg-blue-500/10 text-blue-500",
              Icon: Zap,
            },
            {
              key: "LEAGUE_KNOWLEDGE_MASTER",
              name: "Bilgi Ustası",
              desc: "Gençlik Ligi'nde tek bir maçta tüm soruları firesiz doğru yanıtlayan yarışmacı.",
              color: "border-purple-400/50 bg-purple-500/10 text-purple-500",
              Icon: Brain,
            },
          ].map((b) => {
            const BadgeIcon = b.Icon;
            return (
              <Card key={b.key} className="m3-card p-5 rounded-[24px] space-y-3">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0 ${b.color}`}>
                    <BadgeIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-[var(--md-sys-color-on-surface)]">{b.name}</h4>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-tight mt-0.5">{b.desc}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* REGISTRATION MODAL */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[var(--md-sys-color-surface-container-high)] w-full max-w-md p-6 rounded-[28px] shadow-2xl border border-[var(--md-sys-color-outline-variant)] space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-red-500/12 text-red-600 flex items-center justify-center font-bold">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[var(--md-sys-color-on-surface)]">Gençlik Ligi'ne Katıl</h3>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">19 Mayıs Sezonu Kayıt Formu</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setShowRegisterModal(false)}
                className="w-9 h-9 rounded-full lg-btn-ghost flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  Yaş Kategorisi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["13-15", "16-17", "18+"].map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setSelectedAgeGroup(grp)}
                      className={`p-3 rounded-full border text-center font-bold text-xs transition-all cursor-pointer ${
                        selectedAgeGroup === grp
                          ? "border-red-600 bg-red-500/12 text-red-600 dark:text-red-400"
                          : "border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      }`}
                    >
                      {grp} Yaş
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5">
                  Doğum yılınıza göre sistem otomatik olarak kategorinizi doğrular.
                </p>
              </div>

              <div className="p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)] space-y-2">
                <div className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Yarışma Şartları & Gizlilik
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[11px]">
                  <li>Sıralamalarda gerçek ad, okul veya telefon bilgisi paylaşılmaz.</li>
                  <li>Sekme değiştirme veya şüpheli bot faaliyetleri diskalifiye sebebidir.</li>
                  <li>Maçlar centilmenlik ve milli bayram coşkusu ruhuyla oynanır.</li>
                </ul>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded text-red-600 focus:ring-red-500 border-[var(--md-sys-color-outline)]"
                />
                <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                  19 Mayıs Gençlik Ligi katılım ve adil yarışma koşullarını kabul ediyorum.
                </span>
              </label>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                variant="outline"
                className="w-1/2 rounded-full"
                onClick={() => setShowRegisterModal(false)}
              >
                Vazgeç
              </Button>
              <Button
                className="w-1/2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-full"
                isLoading={isRegistering}
                onClick={handleRegister}
              >
                Katılımı Tamamla
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
