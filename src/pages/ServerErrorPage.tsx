import React, { useMemo } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeft, Home, RefreshCw, LogIn } from "lucide-react";
import { useSEO } from "../hooks/useSEO";

export type HttpErrorCode = 401 | 403 | 404 | 429 | 500 | 503;

interface ErrorPageConfig {
  code: HttpErrorCode;
  label: string;
  title: string;
  description: string;
  accentHex: string;
  accentSoft: string;
  primaryAction: "home" | "login" | "reload";
}

const ERROR_CONFIGS: Record<HttpErrorCode, ErrorPageConfig> = {
  404: {
    code: 404,
    label: "Sayfa Bulunamadı",
    title: "Aradığınız sayfa bulunamadı",
    description:
      "Açmaya çalıştığınız sayfa taşınmış, kaldırılmış ya da bağlantısı hatalı yazılmış olabilir.",
    accentHex: "#2563EB",
    accentSoft: "rgba(37, 99, 235, 0.14)",
    primaryAction: "home",
  },
  403: {
    code: 403,
    label: "Erişim Engellendi",
    title: "Bu sayfaya erişim izniniz yok",
    description:
      "Görüntülemek istediğiniz alan yalnızca yetkili hesaplara açık. Farklı bir hesapla giriş yapmayı deneyebilirsiniz.",
    accentHex: "#E11D48",
    accentSoft: "rgba(225, 29, 72, 0.14)",
    primaryAction: "home",
  },
  401: {
    code: 401,
    label: "Oturum Gerekli",
    title: "Devam etmek için giriş yapın",
    description:
      "Bu içeriği görüntüleyebilmek için hesabınızda oturum açmanız veya oturumunuzu yenilemeniz gerekiyor.",
    accentHex: "#D97706",
    accentSoft: "rgba(217, 119, 6, 0.14)",
    primaryAction: "login",
  },
  429: {
    code: 429,
    label: "Çok Fazla İstek",
    title: "Kısa bir mola verelim",
    description:
      "Kısa süre içinde çok fazla işlem yapıldı. Lütfen birkaç saniye bekleyip sayfayı yeniden deneyin.",
    accentHex: "#7C3AED",
    accentSoft: "rgba(124, 58, 237, 0.14)",
    primaryAction: "reload",
  },
  500: {
    code: 500,
    label: "Sunucu Hatası",
    title: "Şu anda bir sorun yaşanıyor",
    description:
      "Sunucularımız isteğinizi işlerken beklenmeyen bir durumla karşılaştı. Kısa süre içinde tekrar deneyebilirsiniz.",
    accentHex: "#DC2626",
    accentSoft: "rgba(220, 38, 38, 0.14)",
    primaryAction: "reload",
  },
  503: {
    code: 503,
    label: "Geçici Bakım",
    title: "Kısa bir bakım yapıyoruz",
    description:
      "Platformu daha hızlı ve güvenli hale getirmek için kısa bir güncelleme yapıyoruz. Birazdan tekrar buradayız.",
    accentHex: "#0284C7",
    accentSoft: "rgba(2, 132, 199, 0.14)",
    primaryAction: "reload",
  },
};

/**
 * Clean, modern server-inspired minimalist vector illustration (no technical clutter)
 */
const ModernServerIllustration: React.FC<{
  code: HttpErrorCode;
  accentHex: string;
}> = ({ code, accentHex }) => {
  return (
    <div className="relative w-full max-w-[340px] mx-auto select-none">
      {/* Soft ambient backdrop glow */}
      <div
        className="pointer-events-none absolute inset-6 rounded-full blur-3xl opacity-25 dark:opacity-30"
        style={{ background: accentHex }}
      />

      <svg
        viewBox="0 0 340 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-auto drop-shadow-[0_18px_36px_rgba(15,23,42,0.12)] dark:drop-shadow-[0_22px_40px_rgba(0,0,0,0.45)]"
        role="img"
        aria-label={`${code} hata görseli`}
      >
        <defs>
          <linearGradient id="srvBody" x1="50" y1="30" x2="290" y2="230" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0B1120" />
          </linearGradient>
          <linearGradient id="srvSlot" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#172033" />
          </linearGradient>
          <linearGradient id="srvHighlight" x1="70" y1="36" x2="270" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="cableFade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.15" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Ground soft ellipse shadow */}
        <ellipse cx="170" cy="236" rx="112" ry="12" fill="#0F172A" fillOpacity="0.14" />

        {/* Subtle decorative background orbits */}
        <circle cx="170" cy="128" r="106" stroke="#94A3B8" strokeOpacity="0.18" strokeDasharray="4 6" />

        {/* Main Sleek Server Rack Tower */}
        <rect
          x="74"
          y="36"
          width="192"
          height="176"
          rx="22"
          fill="url(#srvBody)"
          stroke="#334155"
          strokeWidth="1.5"
        />
        {/* Specular top edge */}
        <rect x="75" y="37" width="190" height="2" rx="1" fill="url(#srvHighlight)" />

        {/* Server Blade 1 */}
        <g transform="translate(92, 56)">
          <rect width="156" height="36" rx="10" fill="url(#srvSlot)" stroke="#334155" strokeWidth="1" />
          <circle cx="18" cy="18" r="4" fill="#10B981" />
          <circle cx="32" cy="18" r="3" fill="#38BDF8" fillOpacity="0.55" />
          <rect x="52" y="13" width="62" height="4" rx="2" fill="#334155" />
          <rect x="52" y="21" width="40" height="3" rx="1.5" fill="#1E293B" />
          <rect x="130" y="12" width="14" height="12" rx="3" fill="#1E293B" stroke="#334155" strokeWidth="1" />
        </g>

        {/* Server Blade 2 (Highlighted state blade) */}
        <g transform="translate(92, 104)">
          <rect
            width="156"
            height="36"
            rx="10"
            fill="#0B1120"
            stroke={accentHex}
            strokeOpacity="0.7"
            strokeWidth="1.4"
          />
          <circle cx="18" cy="18" r="4.5" fill={accentHex} />
          <circle cx="18" cy="18" r="9" fill={accentHex} fillOpacity="0.2" />
          <rect x="52" y="13" width="72" height="4" rx="2" fill={accentHex} fillOpacity="0.45" />
          <rect x="52" y="21" width="48" height="3" rx="1.5" fill="#334155" />
          <rect x="130" y="12" width="14" height="12" rx="3" fill={accentHex} fillOpacity="0.18" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1" />
        </g>

        {/* Server Blade 3 */}
        <g transform="translate(92, 152)">
          <rect width="156" height="36" rx="10" fill="url(#srvSlot)" stroke="#334155" strokeWidth="1" />
          <circle cx="18" cy="18" r="4" fill={code >= 500 ? "#F59E0B" : "#10B981"} />
          <circle cx="32" cy="18" r="3" fill="#475569" />
          <rect x="52" y="13" width="54" height="4" rx="2" fill="#334155" />
          <rect x="52" y="21" width="32" height="3" rx="1.5" fill="#1E293B" />
          <rect x="130" y="12" width="14" height="12" rx="3" fill="#1E293B" stroke="#334155" strokeWidth="1" />
        </g>

        {/* Floating Status Emblem Card (Bottom-Right Corner Overlap) */}
        <g transform="translate(226, 154)">
          <rect
            width="72"
            height="72"
            rx="20"
            fill="#0F172A"
            stroke={accentHex}
            strokeWidth="2"
          />
          <rect
            x="6"
            y="6"
            width="60"
            height="60"
            rx="15"
            fill={accentHex}
            fillOpacity="0.12"
          />

          {code === 404 && (
            /* Clean unplugged / missing link symbol */
            <g stroke={accentHex} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M26 46L33 39" />
              <path d="M39 33L46 26" />
              <path d="M29 31L26 34C23.5 36.5 23.5 40.5 26 43L29 46C31.5 48.5 35.5 48.5 38 46L41 43" />
              <path d="M43 41L46 38C48.5 35.5 48.5 31.5 46 29L43 26C40.5 23.5 36.5 23.5 34 26L31 29" />
            </g>
          )}

          {code === 403 && (
            /* Clean geometric padlock shield */
            <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="24" y="34" width="24" height="17" rx="4" />
              <path d="M29 34V29C29 25.134 32.134 22 36 22C39.866 22 43 25.134 43 29V34" />
              <circle cx="36" cy="42.5" r="2" fill={accentHex} stroke="none" />
            </g>
          )}

          {code === 401 && (
            /* Clean minimalist key */
            <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="30" cy="36" r="7" />
              <path d="M37 36H49" />
              <path d="M44 36V41" />
              <path d="M48 36V40" />
            </g>
          )}

          {code === 429 && (
            /* Clean calm timer / pause bars */
            <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="36" cy="36" r="13" />
              <path d="M36 29V36L41 39" />
            </g>
          )}

          {code === 500 && (
            /* Clean alert triangle */
            <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M36 23L49 46H23L36 23Z" />
              <path d="M36 32V38" />
              <circle cx="36" cy="42.2" r="1.5" fill={accentHex} stroke="none" />
            </g>
          )}

          {code === 503 && (
            /* Clean sync / maintenance cycle */
            <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M46 31A11 11 0 0 0 26.5 31" />
              <path d="M26 41A11 11 0 0 0 45.5 41" />
              <path d="M46 25V31H40" />
              <path d="M26 47V41H32" />
            </g>
          )}
        </g>

        {/* Disconnected cable accent on the left for 404 / 500 */}
        {(code === 404 || code === 500) && (
          <g>
            <path
              d="M26 122 C46 122, 52 122, 66 122"
              stroke="url(#cableFade)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="5 5"
            />
            <circle cx="68" cy="122" r="4" fill={accentHex} />
          </g>
        )}
      </svg>
    </div>
  );
};

interface ServerErrorPageProps {
  code?: HttpErrorCode;
  reason?: string;
}

export const ServerErrorPage: React.FC<ServerErrorPageProps> = ({
  code: propCode,
  reason,
}) => {
  const params = useParams<{ code?: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const resolvedCode = useMemo<HttpErrorCode>(() => {
    if (propCode && ERROR_CONFIGS[propCode]) return propCode;
    const paramNum = Number(params.code);
    if (paramNum && ERROR_CONFIGS[paramNum as HttpErrorCode]) {
      return paramNum as HttpErrorCode;
    }
    if (location.pathname === "/403") return 403;
    if (location.pathname === "/401") return 401;
    if (location.pathname === "/429") return 429;
    if (location.pathname === "/500") return 500;
    if (location.pathname === "/503") return 503;
    return 404;
  }, [propCode, params.code, location.pathname]);

  const config = ERROR_CONFIGS[resolvedCode] || ERROR_CONFIGS[404];

  useSEO({
    allowIndexing: false,
    title: `${config.code} ${config.label} | Genç Sosyal`,
    description: config.description,
  });

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  const handleReload = () => {
    window.location.reload();
  };

  // Show the requested path subtly only on 404 when it's not an explicit /404 preview path
  const showRequestedPath =
    resolvedCode === 404 &&
    location.pathname &&
    location.pathname !== "/404" &&
    !location.pathname.startsWith("/error/");

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] transition-colors relative overflow-hidden">
      {/* Subtle architectural dot-grid background */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.35] dark:opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(148, 163, 184, 0.35) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Minimal Top Brand Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
        <Link
          to="/"
          className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
        >
          Genç Sosyal
        </Link>

        <Link
          to="/"
          className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Ana Sayfa
        </Link>
      </header>

      {/* Main Centered Error Canvas */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center">
          {/* Visual Column */}
          <div className="md:col-span-5 order-1 md:order-2">
            <ModernServerIllustration code={config.code} accentHex={config.accentHex} />
          </div>

          {/* Editorial Content Column */}
          <div className="md:col-span-7 order-2 md:order-1 text-center md:text-left space-y-6">
            <div className="space-y-3">
              {/* Clean unboxed metadata kicker */}
              <div className="flex items-center justify-center md:justify-start gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums font-semibold" style={{ color: config.accentHex }}>
                  Hata {config.code}
                </span>
                <span aria-hidden="true">·</span>
                <span>{config.label}</span>
              </div>

              {/* Iconic Big HTTP Number */}
              <div className="text-6xl sm:text-7xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
                {config.code}
              </div>

              {/* Friendly Headline */}
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white pt-1"
                style={{ textWrap: "balance" }}
              >
                {config.title}
              </h1>

              {/* Plain, human description */}
              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg mx-auto md:mx-0">
                {reason || config.description}
              </p>

              {/* Quiet requested path hint on 404 (just like GitHub / Vercel) */}
              {showRequestedPath && (
                <p className="text-xs font-mono text-slate-400 dark:text-slate-500 pt-1 break-all">
                  {location.pathname}
                </p>
              )}
            </div>

            {/* Clean Action Buttons */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
              {config.primaryAction === "login" ? (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Giriş Yap</span>
                </Link>
              ) : config.primaryAction === "reload" ? (
                <button
                  type="button"
                  onClick={handleReload}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Tekrar Dene</span>
                </button>
              ) : (
                <Link
                  to="/"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Home className="w-4 h-4" />
                  <span>Ana Sayfaya Dön</span>
                </Link>
              )}

              {config.primaryAction !== "home" ? (
                <Link
                  to="/"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Home className="w-4 h-4" />
                  <span>Ana Sayfa</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Geri Dön</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Minimal Footer Navigation */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <Link to="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">
            Ana Sayfa
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/explore" className="hover:text-slate-900 dark:hover:text-white transition-colors">
            Keşfet
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/projects" className="hover:text-slate-900 dark:hover:text-white transition-colors">
            Projeler
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/communities" className="hover:text-slate-900 dark:hover:text-white transition-colors">
            Topluluklar
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/sitemap" className="hover:text-slate-900 dark:hover:text-white transition-colors">
            Site Haritası
          </Link>
        </nav>

        <span className="whitespace-nowrap">© Genç Sosyal</span>
      </footer>
    </div>
  );
};

export default ServerErrorPage;
