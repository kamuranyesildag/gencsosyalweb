import React, { useState } from 'react';
import { Link } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowRight,
  Code2,
  Users,
  MessageSquare,
  Sparkles,
  Rocket,
  ShieldCheck,
  Zap,
  FolderGit2,
  CheckCircle2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Star,
  Layers,
  Cpu,
  Compass,
  Terminal,
  Sun,
  Moon,
  Menu,
  X,
  Share2,
  Heart,
  BadgeCheck,
  Trophy,
  Flame,
  Radio,
  Eye,
  Bookmark
} from 'lucide-react';
import { useSEO } from '../hooks/useSEO';
import { useThemeStore } from '../context/useTheme';

export function Landing() {
  useSEO({ 
    title: "Genç Sosyal'e Hoş Geldiniz — Genç Üretici ve Yazılımcı Ağı", 
    description: "Genç üreticilerin, yazılımcıların ve tasarımcıların projelerini sergilediği, takım ve topluluk kurduğu, birlikte ürettiği yerli sosyal ağ.",
    canonicalPath: "/welcome",
    allowIndexing: true,
  });

  const { actualTheme, toggleTheme } = useThemeStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'feed' | 'projects' | 'teknofest' | 'communities'>('feed');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [likedPreview, setLikedPreview] = useState(false);
  const [likeCountPreview, setLikeCountPreview] = useState(48);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const handleLikePreview = (e: React.MouseEvent) => {
    e.preventDefault();
    if (likedPreview) {
      setLikedPreview(false);
      setLikeCountPreview(prev => prev - 1);
    } else {
      setLikedPreview(true);
      setLikeCountPreview(prev => prev + 1);
    }
  };

  const faqs = [
    {
      q: "Genç Sosyal kimler içindir?",
      a: "Genç Sosyal; lise ve üniversite öğrencileri, genç yazılımcılar, tasarımcılar, donanım geliştiricileri ve dijital içerik üreticileri için tasarlanmıştır. Teknolojiye tutku duyan her genç üreticiye kapımız açıktır."
    },
    {
      q: "Platformu kullanmak tamamen ücretsiz mi?",
      a: "Evet! Genç Sosyal kâr amacı gütmeyen üretici kültürünü destekler. Hesap oluşturmak, projeleri sergilemek, topluluk kurmak ve platformun tüm özelliklerinden yararlanmak tamamen ücretsizdir."
    },
    {
      q: "Projelerimi profilimde nasıl sergileyebilirim?",
      a: "Kayıt olduktan sonra 'Projelerim' sekmesinden projenin GitHub reposunu, canlı demo bağlantısını, ekran görüntülerini ve mimari açıklamalarını ekleyerek projenizi yaşayan bir portföy olarak vitrine çıkarabilirsiniz."
    },
    {
      q: "Okul kulübüm veya Teknofest takımım için topluluk açabilir miyim?",
      a: "Kesinlikle! Topluluklar bölümünden üniversite/lise kulübünüz veya yarışma takımınız için özel bir alan kurabilir; duyurularınızı paylaşabilir, etkinlik düzenleyebilir ve yeni takım arkadaşları arayabilirsiniz."
    },
    {
      q: "Profilimi iş veya staj başvurularında portföy olarak kullanabilir miyim?",
      a: "Evet. Genç Sosyal profilleri ve proje sayfaları arama motorlarında indekslenebilir (tercihinize bağlı olarak), SEO uyumlu ve doğrudan paylaşılabilir şekilde yapılandırılmıştır. Profil bağlantınızı özgeçmişinize güvenle ekleyebilirsiniz."
    },
    {
      q: "Verilerim ve gizliliğim nasıl korunuyor?",
      a: "Verileriniz KVKK standartlarına uygun olarak en güncel şifreleme protokolleriyle korunur. Verileriniz asla reklam ağlarına veya üçüncü taraf şirketlere satılmaz; platformda algoritmik manipülasyon veya gözetleme yoktur."
    }
  ];

  return (
    <div className="w-full min-h-screen bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] selection:bg-[var(--md-sys-color-primary)] selection:text-[var(--md-sys-color-on-primary)] transition-colors relative overflow-x-clip">

      {/* 1. TOP APP BAR */}
      <header className="sticky top-0 z-50 w-full bg-[var(--md-sys-color-surface)]/92 backdrop-blur-md border-b border-[var(--md-sys-color-outline-variant)] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <Link 
            to="/" 
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] rounded-full py-1"
            aria-label="Genç Sosyal Ana Sayfa"
          >
            <div className="w-9 h-9 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center font-black text-sm tracking-tight group-hover:scale-105 transition-transform">
              GS
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-base tracking-tight text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold tracking-wide uppercase text-[var(--md-sys-color-on-surface-variant)]">
                Genç Üretici Platformu
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            <Link 
              to="/" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] animate-pulse" />
              <span>Canlı Akış</span>
            </Link>
            <Link 
              to="/explore" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all"
            >
              Keşfet
            </Link>
            <Link 
              to="/projects" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all"
            >
              Projeler
            </Link>
            <Link 
              to="/communities" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all"
            >
              Topluluklar
            </Link>
            <Link 
              to="/ai" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all"
            >
              Genç AI
            </Link>
            <Link 
              to="/quiz" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all"
            >
              Genç Quiz
            </Link>
            <Link 
              to="/teknofest" 
              className="px-3.5 py-2 rounded-full hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-all flex items-center gap-1.5"
            >
              <span>TEKNOFEST</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-bold">2026</span>
            </Link>
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
              aria-label={actualTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
            >
              {actualTheme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to="/login"
              className="px-4 py-2 text-sm font-bold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] rounded-full transition-all"
            >
              Giriş Yap
            </Link>

            <Link
              to="/register"
              className="px-5 py-2.5 text-sm font-bold bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] rounded-full transition-all flex items-center gap-1.5"
            >
              <span>Kayıt Ol</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile Right Controls */}
          <div className="flex md:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              aria-label="Tema değiştir"
            >
              {actualTheme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              aria-label={mobileMenuOpen ? "Menüyü kapat" : "Menüyü aç"}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] px-4 pt-3 pb-6 space-y-3"
            >
              <div className="flex flex-col space-y-1.5 text-sm font-semibold">
                <Link 
                  to="/" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center gap-2"
                >
                  <Radio className="w-4 h-4 animate-pulse" />
                  <span>Canlı Akışa Git</span>
                </Link>
                <Link to="/explore" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]">
                  Keşfet
                </Link>
                <Link to="/projects" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]">
                  Projeler
                </Link>
                <Link to="/communities" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]">
                  Topluluklar
                </Link>
                <Link to="/teknofest" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]">
                  TEKNOFEST
                </Link>
              </div>

              <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col gap-2.5">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-2.5 text-center text-sm font-bold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-high)] rounded-full"
                >
                  Giriş Yap
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-2.5 text-center text-sm font-bold text-[var(--md-sys-color-on-primary)] bg-[var(--md-sys-color-primary)] rounded-full"
                >
                  Kayıt Ol
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative w-full max-w-7xl mx-auto pt-14 sm:pt-20 pb-12 px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center">
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold mb-6"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>TÜRKİYE'NİN GENÇ DİJİTAL ÜRETİCİ AĞI</span>
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight leading-[1.08] max-w-4xl mb-6"
        >
          Fikirlerini Kodla.{' '}
          <span className="text-[var(--md-sys-color-primary)]">
            Projelerini Sergile.
          </span>{' '}
          Takımını Kur.
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-base sm:text-lg md:text-xl text-[var(--md-sys-color-on-surface-variant)] font-normal max-w-2xl leading-relaxed mb-8"
        >
          Algoritmik gürültüden ve reklam kirliliğinden arındırılmış; yalnızca yazılımcılar, tasarımcılar ve genç üreticilere adanmış yeni nesil sosyal ekosistem.
        </motion.p>

        {/* High-Impact M3 Pill CTA Row */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto mb-10"
        >
          <Link
            to="/"
            className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Radio className="w-4 h-4 animate-pulse" />
            <span>Canlı Akışı Keşfet</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            to="/register"
            className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[var(--md-sys-color-secondary-container)] hover:opacity-90 text-[var(--md-sys-color-on-secondary-container)] font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ücretsiz Kayıt Ol</span>
          </Link>

          <Link
            to="/projects"
            className="w-full sm:w-auto px-6 py-3.5 rounded-full border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-1.5"
          >
            <FolderGit2 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <span>Projeler</span>
          </Link>
        </motion.div>

        {/* M3 Assist Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-4xl text-xs font-semibold">
          <div className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>100+ Doğrulanmış Açık Kaynak Proje</span>
          </div>
          <div className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>TEKNOFEST & Kulüp Takımları</span>
          </div>
          <div className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>%100 Reklamsız & Şeffaf Akış</span>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE PRODUCT SHOWCASE */}
      <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="m3-card rounded-[32px] p-4 sm:p-7 relative overflow-hidden">
          {/* Top Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-4 sm:pb-5 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
              </div>
              <span className="ml-2 text-xs font-mono font-medium text-[var(--md-sys-color-on-surface-variant)]">
                app.gencsosyal.com
              </span>
            </div>

            {/* M3 Segmented Pill Switcher */}
            <div className="flex flex-wrap items-center justify-center gap-1 p-1 bg-[var(--md-sys-color-surface-container)] rounded-full border border-[var(--md-sys-color-outline-variant)]">
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'feed'
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Canlı Akış</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'projects'
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <FolderGit2 className="w-3.5 h-3.5" />
                <span>Proje Vitrini</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('teknofest')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'teknofest'
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>TEKNOFEST</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('communities')}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'communities'
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Topluluk</span>
              </button>
            </div>
          </div>

          {/* Tab Content Display */}
          <div className="pt-5">
            {/* 1. FEED PREVIEW */}
            {activeTab === 'feed' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <div className="flex items-center justify-between pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center">
                        BK
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-[var(--md-sys-color-on-surface)]">Burak Kılıç</span>
                          <BadgeCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                          <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">@burak · 12 dk önce</span>
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-primary)]">
                          Açık Kaynak Geliştirici & ODTÜ Bilgisayar
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-bold">
                      #yazılım
                    </span>
                  </div>

                  <p className="text-sm sm:text-base text-[var(--md-sys-color-on-surface)] leading-relaxed pt-1">
                    Rust ile yazdığımız yeni yüksek performanslı Redis protokol uyumlu önbellek motorunu açık kaynak olarak yayınladık! 🚀 Sıfır bellek sızıntısı ve 1.2M RPS benchmark sonuçlarına ulaştık. Repoyu inceleyip yıldız vermeyi unutmayın!
                  </p>

                  <div className="mt-3 p-3.5 rounded-2xl bg-slate-950 text-slate-200 font-mono text-xs border border-white/[0.08] flex items-center justify-between">
                    <div className="flex items-center gap-2 overflow-x-auto">
                      <Terminal className="w-4 h-4 text-sky-400 shrink-0" />
                      <span className="text-emerald-400">$ cargo add gencsosyal-cache-rs</span>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0">v0.9.4</span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between text-xs font-semibold">
                    <div className="flex items-center gap-5">
                      <button
                        type="button"
                        onClick={handleLikePreview}
                        className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                          likedPreview ? 'text-rose-500 font-bold' : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${likedPreview ? 'fill-rose-500 text-rose-500' : ''}`} />
                        <span>{likeCountPreview}</span>
                      </button>
                      <span className="flex items-center gap-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                        <MessageSquare className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                        <span>18 yanıt</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                        <Share2 className="w-4 h-4 text-emerald-500" />
                        <span>7 alıntı</span>
                      </span>
                    </div>
                    <Link
                      to="/"
                      className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold hover:opacity-95 transition-all flex items-center gap-1"
                    >
                      <span>Akışta İncele</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 2. PROJECTS PREVIEW */}
            {activeTab === 'projects' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center font-bold">
                        <FolderGit2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
                          Açık Kaynak Geliştirici Kiti
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full">
                            v1.4.0
                          </span>
                        </h4>
                        <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          <span>@imran</span>
                          <span>·</span>
                          <span>React 19, TypeScript, Tailwind</span>
                          <span>·</span>
                          <span className="flex items-center gap-1 text-amber-500 font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-500" /> 210 yıldız
                          </span>
                        </div>
                      </div>
                    </div>
                    <Link
                      to="/projects"
                      className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-bold text-xs hover:opacity-90 transition-opacity self-start sm:self-center"
                    >
                      Tüm Projeleri Keşfet
                    </Link>
                  </div>

                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed pt-3">
                    Türkiye'deki genç yazılımcıların portföy ve açık kaynak projelerini tek bir çatı altında toplayan modüler mimari. Otomatik GitHub Actions entegrasyonu ve canlı demo desteği içerir.
                  </p>

                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-high)] font-mono text-[var(--md-sys-color-on-surface-variant)]">#açıkkaynak</span>
                      <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-high)] font-mono text-[var(--md-sys-color-on-surface-variant)]">#typescript</span>
                      <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-high)] font-mono text-[var(--md-sys-color-on-surface-variant)]">#web</span>
                    </div>
                    <Link 
                      to="/projects"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline"
                    >
                      <span>Detayları İncele</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 3. TEKNOFEST PREVIEW */}
            {activeTab === 'teknofest' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="p-5 rounded-[24px] bg-gradient-to-br from-[#0B57D0] via-[#1B6EF3] to-[#0842A0] text-white">
                  <div className="flex items-center justify-between pb-3 border-b border-white/15">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-white/15 text-white flex items-center justify-center font-bold">
                        <Trophy className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-white tracking-tight">
                          TEKNOFEST Havacılık & Teknoloji Festivali
                        </h4>
                        <span className="text-xs text-white/80 font-medium">
                          Geleceği Kodlayan Genç Mühendisler ve Takımlar
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/20 text-white">
                      Aktif Köşe
                    </span>
                  </div>

                  <p className="text-sm text-white/90 leading-relaxed pt-3">
                    İnsansız hava araçları, otonom kara robotları, roket sistemleri ve yapay zekâ kategorilerinde yarışan takımların proje bültenleri, teknik videoları ve ekip arayışları.
                  </p>

                  <div className="pt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-white/80">
                      <span>46 Yarışma Kategorisi</span>
                      <span>·</span>
                      <span>32,000+ Geliştirici Takımı</span>
                    </div>
                    <Link
                      to="/teknofest"
                      className="px-4 py-2 rounded-full bg-white text-[#0B57D0] font-bold text-xs hover:bg-white/90 transition-colors flex items-center gap-1"
                    >
                      <span>TEKNOFEST Köşesine Git</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 4. COMMUNITIES PREVIEW */}
            {activeTab === 'communities' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="p-5 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center font-bold">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-1.5">
                          Yazılım & Yapay Zekâ Topluluğu
                          <BadgeCheck className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                        </h4>
                        <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          480 Aktif Geliştirici · Haftalık Hackathonlar & Kod İncelemeleri
                        </span>
                      </div>
                    </div>
                    <Link
                      to="/communities"
                      className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-bold text-xs hover:opacity-90 transition-opacity"
                    >
                      Tüm Topluluklar
                    </Link>
                  </div>

                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed pt-3">
                    Üniversite kulüpleri, açık kaynak hacker grupları ve bağımsız maker'lar burada toplanıyor. Birlikte projeler üretin, takım arkadaşları edinin.
                  </p>

                  <div className="pt-3 flex items-center justify-between text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    <span>Son tartışma: "LLM Destekli Kod İnceleme Ajanları Nasıl Kurulur?"</span>
                    <Link to="/communities" className="text-[var(--md-sys-color-primary)] font-bold hover:underline">
                      Topluluğa Katıl →
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* 4. VALUE PILLARS */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-xs font-bold tracking-widest text-[var(--md-sys-color-primary)] uppercase mb-2">
            NEDEN GENÇ SOSYAL?
          </h2>
          <h3 className="text-3xl sm:text-4xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
            Geliştirici Kültürü İçin İnşa Edildi
          </h3>
          <p className="text-[var(--md-sys-color-on-surface-variant)] text-sm sm:text-base mt-2.5 leading-relaxed">
            Geleneksel sosyal medyanın yüzeysel etkileşimleri yerine, somut projelere ve derin teknik paylaşımlara odaklanıyoruz.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1 */}
          <div className="m3-card rounded-[28px] p-6 flex flex-col justify-between hover:-translate-y-1 transition-all">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center mb-4">
                <FolderGit2 className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight mb-2">
                Yaşayan Proje Portföyü
              </h4>
              <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm leading-relaxed">
                Statik PDF özgeçmişleri unutun. Geliştirdiğiniz yazılımları, repolarınızı, canlı demolarınızı profilinizde vitrine çıkarın.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
              <Link to="/projects" className="text-xs font-bold text-[var(--md-sys-color-primary)] inline-flex items-center gap-1 hover:underline">
                <span>Projeleri Gör</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Card 2 */}
          <div className="m3-card rounded-[28px] p-6 flex flex-col justify-between hover:-translate-y-1 transition-all">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight mb-2">
                Kulüpler & Takımlar
              </h4>
              <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm leading-relaxed">
                Yalnız kodlama devri bitti. Teknofest ve yarışmalar için yetenekli takım arkadaşları bulun, etkinlikler düzenleyin.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
              <Link to="/communities" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 hover:underline">
                <span>Toplulukları İncele</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Card 3 */}
          <div className="m3-card rounded-[28px] p-6 flex flex-col justify-between hover:-translate-y-1 transition-all">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight mb-2">
                Şeffaf & Temiz Akış
              </h4>
              <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm leading-relaxed">
                Bağımlılık algoritmaları ve reklamlar yok. Yalnızca takip ettiğiniz üreticiler, topluluklar ve somut üretimler var.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
              <Link to="/" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline">
                <span>Canlı Akışa Geç</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Card 4 */}
          <div className="m3-card rounded-[28px] p-6 flex flex-col justify-between hover:-translate-y-1 transition-all">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                <Trophy className="w-5 h-5" />
              </div>
              <h4 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight mb-2">
                19 Mayıs Gençlik Ligi
              </h4>
              <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm leading-relaxed">
                Bilim, tarih ve teknoloji düellolarında 1v1 yarışın. Unvanlar ve şampiyonluk puanları kazanarak itibarınızı yükseltin.
              </p>
            </div>
            <div className="mt-5 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
              <Link to="/youth-league" className="text-xs font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1 hover:underline">
                <span>Ligi İncele</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. OFFICIAL INFRASTRUCTURE SPONSOR: BILHOST */}
      <section className="w-full max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8 text-center">
        <div className="max-w-2xl mx-auto flex flex-col items-center">
          <span className="text-xs font-bold tracking-widest text-[var(--md-sys-color-on-surface-variant)] uppercase mb-4">
            RESMİ ALTYAPI SPONSORUMUZ
          </span>

          <a 
            href="https://www.bilhost.com/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="group block"
            aria-label="Bilhost Resmi Web Sitesi"
          >
            <div className="px-10 py-6 m3-card rounded-[28px] group-hover:-translate-y-0.5 transition-all flex items-center justify-center">
              <img 
                src="https://www.bilhost.com/assets/images/logo.svg" 
                alt="Bilhost Logo" 
                referrerPolicy="no-referrer"
                className="h-9 md:h-11 w-auto object-contain transition-all duration-300 opacity-85 group-hover:opacity-100 dark:brightness-0 dark:invert"
              />
            </div>
          </a>

          <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm mt-4 leading-relaxed">
            Genç Sosyal'in yüksek performanslı, kesintisiz ve güvenli sunucu altyapısı{' '}
            <strong className="text-[var(--md-sys-color-on-surface)] font-bold">Bilhost</strong> tarafından sağlanmaktadır.
          </p>
        </div>
      </section>

      {/* 6. FREQUENTLY ASKED QUESTIONS */}
      <section className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center mb-10">
          <h2 className="text-xs font-bold tracking-widest text-[var(--md-sys-color-primary)] uppercase mb-2">
            MERAK EDİLENLER
          </h2>
          <h3 className="text-2xl sm:text-3xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight">
            Sıkça Sorulan Sorular
          </h3>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div 
                key={idx}
                className="m3-card rounded-[24px] overflow-hidden transition-all"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  className="w-full px-6 py-4 text-left font-bold text-sm sm:text-base text-[var(--md-sys-color-on-surface)] flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
                  aria-expanded={isOpen}
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                  )}
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-6 pb-5 text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed border-t border-[var(--md-sys-color-outline-variant)] pt-3"
                    >
                      {faq.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. FINAL CONVERSION BANNER */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="relative rounded-[32px] bg-gradient-to-br from-[#0B57D0] via-[#1B6EF3] to-[#0842A0] text-white p-8 sm:p-14 text-center overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
              Geleceği Kodlayanların <br />
              Arasında Yerini Al.
            </h2>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed">
              Fikirlerini gerçeğe dönüştürmek, projelerini binlerce geliştiriciye duyurmak ve benzer tutkudaki genç üreticilerle tanışmak için bugün aramıza katıl.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                to="/register"
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white hover:bg-white/95 text-[#0B57D0] font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Ücretsiz Hesap Oluştur</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/"
                className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold text-sm sm:text-base transition-all flex items-center justify-center cursor-pointer border border-white/25"
              >
                <Radio className="w-4 h-4 mr-1.5" />
                <span>Canlı Akışı Keşfet</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. ARCHITECTURAL FOOTER */}
      <footer className="w-full border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] py-12 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-10">
            {/* Brand column */}
            <div className="col-span-2 space-y-3.5">
              <Link to="/" className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center font-black text-xs">
                  GS
                </div>
                <span className="font-extrabold text-base tracking-tight text-[var(--md-sys-color-on-surface)]">
                  Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
                </span>
              </Link>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-sm leading-relaxed">
                Genç üreticilerin, yazılımcıların ve tasarımcıların projelerini sergilediği, topluluklar kurduğu ve birlikte ürettiği bağımsız dijital ekosistem.
              </p>
              <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Altyapı Sponsorumuz:{' '}
                <a 
                  href="https://www.bilhost.com/" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] underline"
                >
                  Bilhost
                </a>
              </div>
            </div>

            {/* Links: Platform */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface)]">
                Platform
              </h4>
              <ul className="space-y-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <li><Link to="/" className="hover:text-[var(--md-sys-color-primary)] transition-colors font-medium">Canlı Akış</Link></li>
                <li><Link to="/explore" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Keşfet</Link></li>
                <li><Link to="/communities" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Topluluklar</Link></li>
                <li><Link to="/projects" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Projeler</Link></li>
                <li><Link to="/ai" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Genç AI</Link></li>
                <li><Link to="/quiz" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Genç Quiz</Link></li>
                <li><Link to="/profile/gencsosyal" className="hover:text-[var(--md-sys-color-primary)] transition-colors font-semibold">Resmî @gencsosyal</Link></li>
              </ul>
            </div>

            {/* Links: Hesap */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface)]">
                Hesap
              </h4>
              <ul className="space-y-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <li><Link to="/login" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Giriş Yap</Link></li>
                <li><Link to="/register" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Kayıt Ol</Link></li>
                <li><Link to="/forgot-password" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Şifremi Unuttum</Link></li>
                <li><Link to="/sitemap" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Site Haritası</Link></li>
              </ul>
            </div>

            {/* Links: Yasal */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface)]">
                Yasal &amp; Güvenlik
              </h4>
              <ul className="space-y-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <li><Link to="/privacy" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Gizlilik Politikası</Link></li>
                <li><Link to="/terms" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Kullanım Şartları</Link></li>
                <li><Link to="/kvkk" className="hover:text-[var(--md-sys-color-primary)] transition-colors">KVKK Aydınlatma Metni</Link></li>
                <li><a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Robots.txt</a></li>
                <li><a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--md-sys-color-primary)] transition-colors">Sitemap.xml</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row items-center justify-between text-xs text-[var(--md-sys-color-on-surface-variant)] gap-3">
            <p>© {new Date().getFullYear()} Genç Sosyal. Genç üreticiler için açık ve bağımsız ekosistem.</p>
            <div className="flex items-center gap-4">
              <span>https://gencsosyal.com</span>
              <span>·</span>
              <span>Bitlis, Türkiye</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

