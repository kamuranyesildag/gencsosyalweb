import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Home,
  RefreshCw,
  Copy,
  Check,
  Search,
  Server,
  ShieldAlert,
  KeyRound,
  Gauge,
  Cpu,
  Wrench,
  ArrowUpRight,
  Terminal,
  Database,
  Globe,
  Lock,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";

export type HttpErrorCode = 401 | 403 | 404 | 429 | 500 | 503;

interface ErrorConfig {
  code: HttpErrorCode;
  statusText: string;
  title: string;
  subtitle: string;
  description: string;
  gatewayCode: string;
  layer: string;
  protocolAction: string;
  accentColor: "blue" | "rose" | "amber" | "violet" | "red" | "cyan";
  suggestions: string[];
}

const ERROR_CONFIGS: Record<HttpErrorCode, ErrorConfig> = {
  404: {
    code: 404,
    statusText: "NOT_FOUND",
    title: "İstenen Uç Nokta veya Sayfa Bulunamadı",
    subtitle: "Yönlendirme tablosunda bu adrese karşılık gelen aktif bir düğüm kaydı yok.",
    description:
      "İstediğiniz URL adresi taşınmış, kaldırılmış veya hiç oluşturulmamış olabilir. Uç yönlendirici (Edge Router) isteğinizi doğruladı ancak hedef kaynak dizinde eşleşme bulamadı.",
    gatewayCode: "ERR_EDGE_ROUTE_UNRESOLVED",
    layer: "Katman 7 · Uygulama Yönlendiricisi",
    protocolAction: "HTTP/2 GET · Rota Eşleşmedi",
    accentColor: "blue",
    suggestions: [
      "URL adresindeki yazım ve büyük/küçük harf kırılımlarını kontrol edin.",
      "Silinmiş bir gönderi, proje veya topluluk bağlantısını açıyor olabilirsiniz.",
      "Aşağıdaki hızlı dizin arama çubuğunu kullanarak hedef modüle doğrudan geçiş yapın.",
    ],
  },
  403: {
    code: 403,
    statusText: "FORBIDDEN",
    title: "Erişim Güvenlik Duvarı Tarafından Reddedildi",
    subtitle: "Mevcut oturum yetkileriniz bu kaynağın güvenlik politikasını (ACL) karşılamıyor.",
    description:
      "Sunucu kimliğinizi veya isteğinizi tanıdı ancak Sıfır Güven (Zero-Trust) yetkilendirme katmanı bu dizine erişiminizi engelledi. Yalnızca yetkili roller veya doğrulanan hesaplar bu kaynağı görüntüleyebilir.",
    gatewayCode: "ERR_WAF_ACL_POLICY_DENIED",
    layer: "Katman 7 · Sıfır Güven Yetki Kapısı (RBAC)",
    protocolAction: "TLS 1.3 · Yetki Doğrulaması Başarısız",
    accentColor: "rose",
    suggestions: [
      "Yönetici veya moderatör yetkisi gerektiren korumalı bir dizine erişmeye çalışıyor olabilirsiniz.",
      "Farklı bir hesapla oturum açtıysanız yetkili hesabınıza geçiş yapın.",
      "Hesap kısıtlaması veya güvenlik doğrulaması (2FA) gereksinimlerini Ayarlar > Güvenlik menüsünden kontrol edin.",
    ],
  },
  401: {
    code: 401,
    statusText: "UNAUTHORIZED",
    title: "Kimlik Doğrulama Anahtarı Geçersiz veya Süresi Dolmuş",
    subtitle: "Korumalı sunucu kaynağına erişmek için geçerli bir oturum jetonu (JWT) gerekiyor.",
    description:
      "İsteğinizde geçerli bir kimlik doğrulama imzası bulunamadı veya oturum anahtarınızın süresi doldu. Devam etmek için kimliğinizi yeniden doğrulamanız gerekmektedir.",
    gatewayCode: "ERR_AUTH_TOKEN_REQUIRED",
    layer: "Katman 7 · Kimlik Doğrulama Ağ Geçidi",
    protocolAction: "Bearer JWT · İmza Doğrulanamadı",
    accentColor: "amber",
    suggestions: [
      "Oturum süreniz güvenlik nedeniyle sonlandırılmış olabilir; yeniden giriş yapın.",
      "Tarayıcı çerezlerinin ve yerel oturum depolamasının (LocalStorage) engellenmediğinden emin olun.",
      "Şifrenizi yakın zamanda değiştirdiyseniz bu cihazdaki eski oturumunuz geçersiz kılınmış olabilir.",
    ],
  },
  429: {
    code: 429,
    statusText: "TOO_MANY_REQUESTS",
    title: "İstek Hız Sınırı (Rate Limit) Aşıldı",
    subtitle: "Trafik dengeleyici kısa süre içinde çok fazla ardışık istek tespit etti.",
    description:
      "Platform kararlılığını ve DDoS korumasını sürdürmek amacıyla IP adresiniz veya oturumunuz için tanımlanan anlık istek kotası geçici olarak dolduruldu. Kısa bir bekleme süresinden sonra erişim otomatik olarak açılacaktır.",
    gatewayCode: "ERR_RATE_LIMIT_THROTTLED",
    layer: "Katman 4/7 · Trafik Şekillendirici & DDoS Kalkanı",
    protocolAction: "Token Bucket · Kota Aşımı",
    accentColor: "violet",
    suggestions: [
      "Sayfayı art arda yenilemek yerine 30–60 saniye bekleyip tekrar deneyin.",
      "Otomatik veri çekme aracı veya tarayıcı eklentisi kullanıyorsanız devre dışı bırakın.",
      "Aynı ağ (NAT/Kurumsal Wi-Fi) üzerinden yoğun trafik gönderiliyor olabilir.",
    ],
  },
  500: {
    code: 500,
    statusText: "INTERNAL_SERVER_ERROR",
    title: "Sunucu İşlem Kümesinde Beklenmedik İstisna",
    subtitle: "Uygulama konteyneri isteği işlerken kurtarılamayan bir çalışma zamanı hatası üretti.",
    description:
      "İsteğiniz uç ağ geçidini başarıyla geçti ancak arka uç mikroservis düğümünde beklenmedik bir hata oluştu. Devre kesici (Circuit Breaker) hatayı izole etti ve sistem günlüğüne kaydetti.",
    gatewayCode: "ERR_WORKER_UNHANDLED_EXCEPTION",
    layer: "Katman 7 · Uygulama Çalışma Zamanı Kümesi",
    protocolAction: "Node.js Runtime · İşlem Kesintisi",
    accentColor: "red",
    suggestions: [
      "Geçici bir işlem kesintisi olabilir; sayfayı birkaç saniye sonra yenileyin.",
      "Aşağıdaki 'Canlı Sunucu Tanılaması' panelinden veritabanı ve API sağlığını kontrol edin.",
      "Sorun devam ederse tanılama kodunu kopyalayarak destek ekibine iletin.",
    ],
  },
  503: {
    code: 503,
    statusText: "SERVICE_UNAVAILABLE",
    title: "Sunucu Kümesi Planlı Bakım veya Yoğunluk Modunda",
    subtitle: "Arka uç düğümleri şu anda yeni sürüm dağıtımı veya kapasite ölçeklendirmesi gerçekleştiriyor.",
    description:
      "Genç Sosyal altyapısı üzerinde sıfır veri kaybı hedefli bir güncelleme veya veritabanı bakım işlemi yürütülüyor. Servis düğümleri sağlık kontrollerini tamamladığında trafik otomatik olarak yeniden yönlendirilecektir.",
    gatewayCode: "ERR_CLUSTER_MAINTENANCE_MODE",
    layer: "Katman 4 · Yük Dengeleyici & Küme Orkestrasyonu",
    protocolAction: "Upstream Pool · Geçici Olarak Çevrimdışı",
    accentColor: "cyan",
    suggestions: [
      "Dağıtım işlemleri genellikle 30–90 saniye içinde tamamlanır.",
      "Canlı sağlık kontrolü (Ping) butonu ile sunucu düğümünün durumunu anlık sorgulayabilirsiniz.",
      "Acil durum ve planlı bakım bildirimlerini platform duyurularından takip edebilirsiniz.",
    ],
  },
};

const QUICK_ROUTES = [
  { label: "Ana Akış", path: "/", category: "Çekirdek", description: "Canlı topluluk akışı ve gönderiler" },
  { label: "Keşfet", path: "/explore", category: "Çekirdek", description: "Trend konular, etiketler ve içerikler" },
  { label: "Projeler", path: "/projects", category: "Üretim", description: "Açık kaynak ve genç girişim projeleri" },
  { label: "Topluluklar", path: "/communities", category: "Ekosistem", description: "Yazılım, tasarım ve bilim toplulukları" },
  { label: "Takımlar", path: "/teams", category: "Üretim", description: "Yarışma ve proje takımı oluşturma" },
  { label: "TEKNOFEST Köşesi", path: "/teknofest", category: "Yarışma", description: "TEKNOFEST takımları ve teknik rehberler" },
  { label: "Genç Quiz", path: "/quiz", category: "Etkileşim", description: "Canlı çok oyunculu bilgi yarışması" },
  { label: "19 Mayıs Gençlik Ligi", path: "/youth-league", category: "Etkileşim", description: "1v1 bilgi düelloları ve liderlik tablosu" },
  { label: "Hesap ve Güvenlik Ayarları", path: "/settings", category: "Sistem", description: "Genç One, 2FA ve gizlilik kontrolleri" },
  { label: "Site Haritası", path: "/sitemap", category: "Dizin", description: "Tüm açık modüllerin tam dizini" },
];

interface HealthTelemetry {
  status: "checking" | "healthy" | "degraded" | "offline";
  api: string;
  database: string;
  latencyMs: number | null;
  environment: string;
  checkedAt: string;
}

/**
 * Custom Isometric & Server Architecture SVG Graphics per HTTP status code
 */
const ServerArchitectureGraphic: React.FC<{
  code: HttpErrorCode;
  health: HealthTelemetry;
}> = ({ code, health }) => {
  const isError5xx = code >= 500;
  const isForbidden = code === 403 || code === 401;
  const isRateLimit = code === 429;

  const primaryStroke =
    code === 404
      ? "#3B82F6"
      : code === 403
      ? "#F43F5E"
      : code === 401
      ? "#F59E0B"
      : code === 429
      ? "#8B5CF6"
      : code === 500
      ? "#EF4444"
      : "#06B6D4";

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-5 sm:p-6">
      {/* Subtle blueprint technical grid background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Top Rack Header Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-800/90 text-xs font-mono tabular-nums text-slate-400">
        <div className="flex items-center gap-2">
          <Server className="w-3.5 h-3.5 text-slate-300" />
          <span className="text-slate-200 font-semibold">EDGE-TOPOLOGY-TR1</span>
          <span>·</span>
          <span>NODE: IST-CORE-01</span>
        </div>
        <div className="flex items-center gap-2">
          <span>HTTP/{code}</span>
          <span>·</span>
          <span className="text-slate-200">
            {health.latencyMs !== null ? `${health.latencyMs} ms RTT` : "RTT Ölçülüyor"}
          </span>
        </div>
      </div>

      {/* Main Vector Server & Network Topology Canvas */}
      <div className="relative z-10 my-2">
        <svg
          viewBox="0 0 680 250"
          className="w-full h-auto max-h-[250px] select-none"
          role="img"
          aria-label={`HTTP ${code} Sunucu Topoloji Diyagramı`}
        >
          <defs>
            <linearGradient id="rackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={primaryStroke} stopOpacity="0.9" />
              <stop offset="100%" stopColor={primaryStroke} stopOpacity="0.2" />
            </linearGradient>
            <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Horizontal Network Bus Lines */}
          {/* Path 1: Client -> Edge Gateway (Always active) */}
          <line
            x1="125"
            y1="125"
            x2="255"
            y2="125"
            stroke="#38BDF8"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <line
            x1="125"
            y1="125"
            x2="255"
            y2="125"
            stroke="#38BDF8"
            strokeWidth="2"
            strokeOpacity="0.35"
          />

          {/* Path 2: Edge Gateway -> Target Server Rack (Fault / Blocked / Dropped Point) */}
          <line
            x1="385"
            y1="125"
            x2="515"
            y2="125"
            stroke={primaryStroke}
            strokeWidth="2.5"
            strokeDasharray={code === 404 ? "6 6" : "none"}
          />

          {/* Fault Interception Marker between Gateway and Target Node */}
          <g transform="translate(450, 125)">
            <circle r="16" fill="#090D16" stroke={primaryStroke} strokeWidth="2" />
            {code === 404 ? (
              <path
                d="M-5 -5 L5 5 M5 -5 L-5 5"
                stroke={primaryStroke}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            ) : isForbidden ? (
              <g>
                <rect
                  x="-5"
                  y="-2"
                  width="10"
                  height="8"
                  rx="1.5"
                  fill="none"
                  stroke={primaryStroke}
                  strokeWidth="1.8"
                />
                <path
                  d="M-3 -2 V-4.5 A3 3 0 0 1 3 -4.5 V-2"
                  fill="none"
                  stroke={primaryStroke}
                  strokeWidth="1.8"
                />
              </g>
            ) : isRateLimit ? (
              <path
                d="M-6 2 L-2 -4 L2 2 L6 -4"
                fill="none"
                stroke={primaryStroke}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M0 -6 V1 M0 5 V6"
                stroke={primaryStroke}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* NODE 1: Client Request Node (Left) */}
          <g transform="translate(25, 65)">
            <rect
              width="100"
              height="120"
              rx="10"
              fill="url(#rackGrad)"
              stroke="#334155"
              strokeWidth="1.5"
            />
            <rect x="14" y="16" width="72" height="44" rx="5" fill="#090D16" stroke="#1E293B" />
            {/* Terminal lines */}
            <line x1="22" y1="28" x2="46" y2="28" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
            <line x1="22" y1="37" x2="68" y2="37" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            <line x1="22" y1="46" x2="56" y2="46" stroke="#475569" strokeWidth="2" strokeLinecap="round" />

            <text x="50" y="82" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="600" fontFamily="monospace">
              İSTEMCİ
            </text>
            <text x="50" y="98" textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="monospace">
              TLS 1.3 · HTTPS
            </text>
          </g>

          {/* NODE 2: Edge Load Balancer & WAF Server Rack (Center) */}
          <g transform="translate(255, 35)">
            <rect
              width="130"
              height="180"
              rx="12"
              fill="url(#rackGrad)"
              stroke="#475569"
              strokeWidth="1.5"
            />
            {/* Server Blades */}
            {[0, 1, 2].map((blade) => (
              <g key={blade} transform={`translate(14, ${18 + blade * 36})`}>
                <rect
                  width="102"
                  height="28"
                  rx="5"
                  fill="#090D16"
                  stroke={blade === 1 ? primaryStroke : "#1E293B"}
                  strokeWidth={blade === 1 ? "1.4" : "1"}
                />
                {/* Blade LEDs */}
                <circle
                  cx="12"
                  cy="14"
                  r="3"
                  fill={blade === 1 ? primaryStroke : "#10B981"}
                />
                <circle cx="22" cy="14" r="2.5" fill="#38BDF8" fillOpacity="0.7" />
                {/* Blade ventilation slots */}
                <line x1="36" y1="11" x2="88" y2="11" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
                <line x1="36" y1="17" x2="74" y2="17" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
              </g>
            ))}

            <text x="65" y="142" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="700" fontFamily="monospace">
              EDGE GATEWAY
            </text>
            <text x="65" y="158" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
              {isForbidden ? "WAF / RBAC GUARD" : isRateLimit ? "TRAFFIC SHAPER" : "ROUTER / PROXY"}
            </text>
          </g>

          {/* NODE 3: Target Endpoint / Upstream Cluster (Right) */}
          <g transform="translate(515, 50)">
            <rect
              width="140"
              height="150"
              rx="12"
              fill="#090D16"
              stroke={primaryStroke}
              strokeWidth="1.75"
              strokeDasharray={code === 404 ? "6 4" : "none"}
            />
            {/* Inner Status Readout Box */}
            <rect
              x="16"
              y="18"
              width="108"
              height="64"
              rx="8"
              fill="#0F172A"
              stroke={primaryStroke}
              strokeOpacity="0.45"
            />
            <text
              x="70"
              y="55"
              textAnchor="middle"
              fill={primaryStroke}
              fontSize="28"
              fontWeight="800"
              fontFamily="monospace"
              filter="url(#softGlow)"
            >
              {code}
            </text>
            <text
              x="70"
              y="72"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="9"
              fontWeight="600"
              fontFamily="monospace"
            >
              {ERROR_CONFIGS[code].statusText}
            </text>

            {/* Target Node Telemetry Label */}
            <text x="70" y="106" textAnchor="middle" fill="#E2E8F0" fontSize="10.5" fontWeight="600" fontFamily="monospace">
              {code === 404
                ? "HEDEF DÜĞÜM YOK"
                : code === 403
                ? "YETKİ ENGELİ"
                : code === 401
                ? "OTURUM GEREKLİ"
                : code === 429
                ? "LİMİT KORUMASI"
                : isError5xx
                ? "KÜME KESİNTİSİ"
                : "HEDEF DÜĞÜM"}
            </text>
            <text x="70" y="124" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="monospace">
              {health.status === "healthy" ? "DB: AKTİF · API: AKTİF" : "DURUM KONTROLÜ"}
            </text>
          </g>
        </svg>
      </div>

      {/* Bottom Rack Telemetry Strip */}
      <div className="relative z-10 pt-3 mt-2 border-t border-slate-800/90 grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
        <div>
          <span className="text-slate-500 block">AĞ GEÇİDİ KODU</span>
          <span className="text-slate-200 font-medium truncate block">
            {ERROR_CONFIGS[code].gatewayCode}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">API / VERİTABANI</span>
          <span className="text-slate-200 font-medium">
            {health.status === "checking"
              ? "Sorgulanıyor..."
              : `API: ${health.api.toUpperCase()} · DB: ${health.database.toUpperCase()}`}
          </span>
        </div>
        <div className="text-right">
          <span className="text-slate-500 block">PROTOKOL DURUMU</span>
          <span className="text-slate-200 font-medium">HTTP/2 · {code}</span>
        </div>
      </div>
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

  // Resolve initial HTTP status code from props, URL params, or pathname
  const resolvedInitialCode = useMemo<HttpErrorCode>(() => {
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

  const [activeCode, setActiveCode] = useState<HttpErrorCode>(resolvedInitialCode);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedTrace, setCopiedTrace] = useState(false);

  useEffect(() => {
    setActiveCode(resolvedInitialCode);
  }, [resolvedInitialCode]);

  const config = ERROR_CONFIGS[activeCode] || ERROR_CONFIGS[404];

  useSEO({
    allowIndexing: false,
    title: `${config.code} ${config.title} | Genç Sosyal Sunucu Konsolu`,
    description: config.description,
  });

  // Deterministic request trace ID per path + session load
  const traceId = useMemo(() => {
    const pathHash = Array.from(location.pathname || "/")
      .reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
      .toString(16)
      .replace("-", "")
      .toUpperCase()
      .padStart(6, "0")
      .slice(0, 6);
    const timePart = Date.now().toString(36).toUpperCase().slice(-6);
    return `GS-TR1-${pathHash}-${timePart}`;
  }, [location.pathname]);

  const [health, setHealth] = useState<HealthTelemetry>({
    status: "checking",
    api: "ok",
    database: "ok",
    latencyMs: null,
    environment: "production",
    checkedAt: new Date().toISOString(),
  });

  const runHealthCheck = useCallback(async () => {
    setHealth((prev) => ({ ...prev, status: "checking" }));
    const start = performance.now();
    try {
      const response = await fetch("/api/v1/health", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const elapsed = Math.max(1, Math.round(performance.now() - start));
      const json = await response.json().catch(() => null);
      const data = json?.data || {};
      setHealth({
        status: response.ok ? "healthy" : "degraded",
        api: data.api || (response.ok ? "ok" : "degraded"),
        database: data.database || (response.ok ? "ok" : "error"),
        latencyMs: elapsed,
        environment: data.environment || "production",
        checkedAt: data.timestamp || new Date().toISOString(),
      });
    } catch {
      const elapsed = Math.max(1, Math.round(performance.now() - start));
      setHealth({
        status: "offline",
        api: "unreachable",
        database: "unknown",
        latencyMs: elapsed,
        environment: "production",
        checkedAt: new Date().toISOString(),
      });
    }
  }, []);

  useEffect(() => {
    runHealthCheck();
  }, [runHealthCheck]);

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return QUICK_ROUTES.slice(0, 6);
    return QUICK_ROUTES.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.path.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleCopyDiagnostic = async () => {
    const report = [
      `=== GENÇ SOSYAL SUNUCU TANILAMA RAPORU ===`,
      `HTTP Durum Kodu : ${config.code} (${config.statusText})`,
      `Ağ Geçidi Kodu  : ${config.gatewayCode}`,
      `İzleme (Ray) ID : ${traceId}`,
      `İstenen İstek   : GET ${location.pathname}${location.search}`,
      `Katman          : ${config.layer}`,
      `Sunucu Sağlığı  : API=${health.api} | DB=${health.database} | RTT=${health.latencyMs ?? "-"}ms`,
      `Zaman Damgası   : ${health.checkedAt}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(report);
      setCopiedTrace(true);
      setTimeout(() => setCopiedTrace(false), 2500);
    } catch {
      // Fallback
    }
  };

  const statusButtons: { code: HttpErrorCode; label: string }[] = [
    { code: 404, label: "404 Bulunamadı" },
    { code: 403, label: "403 Erişim Engeli" },
    { code: 401, label: "401 Yetkisiz" },
    { code: 429, label: "429 Hız Sınırı" },
    { code: 500, label: "500 Sunucu Hatası" },
    { code: 503, label: "503 Servis Bakımı" },
  ];

  const getStatusIcon = (code: HttpErrorCode) => {
    switch (code) {
      case 404:
        return <Globe className="w-5 h-5 text-blue-600 dark:text-blue-400" />;
      case 403:
        return <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
      case 401:
        return <KeyRound className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
      case 429:
        return <Gauge className="w-5 h-5 text-violet-600 dark:text-violet-400" />;
      case 500:
        return <Cpu className="w-5 h-5 text-red-600 dark:text-red-400" />;
      case 503:
        return <Wrench className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B12] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Server Console Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B101B]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
          <Link
            to="/"
            className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Server className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Genç Sosyal Altyapı Konsolu</span>
          </Link>

          {/* Segmented HTTP Status Inspector Controls (Functional switcher buttons) */}
          <div
            className="hidden lg:flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            role="tablist"
            aria-label="HTTP Durum Kodu Önizleme Seçici"
          >
            {statusButtons.map((item) => {
              const isActive = activeCode === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCode(item.code)}
                  className={`px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Ana Sayfaya Dön
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Mobile/Tablet Status Switcher */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar">
          {statusButtons.map((item) => {
            const isActive = activeCode === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setActiveCode(item.code)}
                className={`px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-500"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Hero Split Grid: Left Diagnosis & Actions | Right Server Topology Graphic & Telemetry */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column (7 cols): Primary HTTP Response & Action Controls */}
          <section className="lg:col-span-7 bg-white dark:bg-[#0D131F] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              {/* Quiet Unboxed Technical Metadata Line */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {getStatusIcon(config.code)}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  HTTP {config.code} · {config.statusText}
                </span>
                <span aria-hidden="true">·</span>
                <span>{config.layer}</span>
                <span aria-hidden="true">·</span>
                <span>RAY: {traceId}</span>
              </div>

              {/* Large Tabular HTTP Code + Balanced Display Title */}
              <div className="space-y-3">
                <div className="flex items-baseline gap-4">
                  <span className="text-5xl sm:text-6xl font-black font-mono tabular-nums tracking-tight text-slate-900 dark:text-white">
                    {config.code}
                  </span>
                  <span className="text-sm font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {config.gatewayCode}
                  </span>
                </div>

                <h1
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
                  style={{ textWrap: "balance" }}
                >
                  {config.title}
                </h1>

                <p className="text-base font-medium text-slate-700 dark:text-slate-300">
                  {reason || config.subtitle}
                </p>

                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                  {config.description}
                </p>
              </div>

              {/* Request Inspection Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 text-xs font-mono tabular-nums">
                <div className="grid grid-cols-1 sm:grid-cols-3 px-4 py-2.5 gap-1">
                  <span className="text-slate-500 dark:text-slate-400">İstenen Dizin (URI)</span>
                  <span className="sm:col-span-2 text-slate-900 dark:text-slate-100 font-medium break-all">
                    {location.pathname}
                    {location.search}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 px-4 py-2.5 gap-1">
                  <span className="text-slate-500 dark:text-slate-400">Protokol İşlemi</span>
                  <span className="sm:col-span-2 text-slate-900 dark:text-slate-100">
                    {config.protocolAction}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 px-4 py-2.5 gap-1">
                  <span className="text-slate-500 dark:text-slate-400">İzleme Kimliği (Ray ID)</span>
                  <span className="sm:col-span-2 text-slate-900 dark:text-slate-100">
                    {traceId} · {new Date(health.checkedAt).toLocaleTimeString("tr-TR")}
                  </span>
                </div>
              </div>

              {/* Structured Resolution Checklist */}
              <div className="space-y-2.5 pt-1">
                <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Çözüm ve Tanılama Adımları
                </h2>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                  {config.suggestions.map((step, index) => (
                    <li key={index} className="flex items-start gap-2.5">
                      <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500 pt-0.5">
                        0{index + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Primary Action Bar */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Home className="w-4 h-4" />
                <span>Ana Sayfaya Dön</span>
              </Link>

              <button
                type="button"
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Önceki Sayfa</span>
              </button>

              {activeCode === 401 || activeCode === 403 ? (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Lock className="w-4 h-4" />
                  <span>Oturum Aç</span>
                </Link>
              ) : null}

              <button
                type="button"
                onClick={handleCopyDiagnostic}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ml-auto cursor-pointer"
              >
                {copiedTrace ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Rapor Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Tanılama Raporunu Kopyala</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Right Column (5 cols): Server Architecture Diagram & Live Health Probe */}
          <section className="lg:col-span-5 bg-white dark:bg-[#0D131F] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Sunucu Topolojisi ve Paket İzleme
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    İstek akışı ve uç düğüm yanıt diyagramı
                  </p>
                </div>
                <button
                  type="button"
                  onClick={runHealthCheck}
                  disabled={health.status === "checking"}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${health.status === "checking" ? "animate-spin" : ""}`}
                  />
                  <span>Sunucuyu Test Et</span>
                </button>
              </div>

              {/* Vector Server Topology Visual */}
              <ServerArchitectureGraphic code={activeCode} health={health} />
            </div>

            {/* Real Live Health Telemetry Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Canlı Altyapı Sağlık Durumu (/api/v1/health)</span>
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {health.latencyMs !== null ? `${health.latencyMs} ms` : "..."}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 text-xs font-mono tabular-nums">
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                    <Server className="w-3.5 h-3.5 text-slate-400" />
                    <span>Uygulama API Kümesi</span>
                  </span>
                  <span
                    className={`font-semibold ${
                      health.api === "ok"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {health.api === "ok" ? "ÇEVRİMİÇİ (200 OK)" : health.api.toUpperCase()}
                  </span>
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                    <Database className="w-3.5 h-3.5 text-slate-400" />
                    <span>PostgreSQL Veritabanı Havuzu</span>
                  </span>
                  <span
                    className={`font-semibold ${
                      health.database === "ok"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {health.database === "ok" ? "BAĞLI (AKTİF)" : health.database.toUpperCase()}
                  </span>
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-600 dark:text-slate-400">Çalışma Ortamı & Gecikme</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {health.environment.toUpperCase()} · {health.latencyMs ?? "--"} ms
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Full-Width Server Route Directory & Quick Search */}
        <section className="bg-white dark:bg-[#0D131F] rounded-2xl border border-slate-200 dark:border-slate-800/90 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Aktif Platform Düğümleri ve Hızlı Yönlendirme Dizini
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Doğrulanmış sunucu rotalarından birini arayın veya doğrudan ilgili modüle geçiş yapın.
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Modül veya rota ara (/projects, quiz...)"
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          {filteredRoutes.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Aradığınız kriterle eşleşen bir platform rotası bulunamadı.{" "}
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
              >
                Tüm rotaları göster
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRoutes.map((route) => (
                <Link
                  key={route.path}
                  to={route.path}
                  className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 dark:hover:border-blue-500/60 bg-slate-50/50 dark:bg-slate-900/40 hover:bg-white dark:hover:bg-slate-900 transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {route.label}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                    {route.description}
                  </p>
                  <div className="pt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    <span>{route.path}</span>
                    <span aria-hidden="true">·</span>
                    <span>{route.category}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default ServerErrorPage;
