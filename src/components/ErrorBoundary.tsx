import React, { Component, ErrorInfo, ReactNode } from "react";
import { Server, RefreshCw, Home, Copy, Check, Cpu, AlertTriangle } from "lucide-react";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  isChunkError: boolean;
  copied: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    isChunkError: false,
    copied: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const message = error?.message || error?.toString() || "";
    const isChunkError =
      message.includes("dynamically imported module") ||
      message.includes("Loading chunk") ||
      message.includes("error loading dynamic script") ||
      message.includes("Failed to fetch") ||
      message.includes("Preload");

    return { hasError: true, error, isChunkError, copied: false };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Genç Sosyal ErrorBoundary caught an error]:", error, errorInfo);

    const message = error?.message || error?.toString() || "";
    const isChunkError =
      message.includes("dynamically imported module") ||
      message.includes("Loading chunk") ||
      message.includes("error loading dynamic script");

    if (isChunkError && typeof window !== "undefined") {
      const now = Date.now();
      const lastReload = Number(sessionStorage.getItem("gencsosyal_last_chunk_reload") || 0);
      if (now - lastReload > 15000) {
        sessionStorage.setItem("gencsosyal_last_chunk_reload", now.toString());
        window.location.reload();
      }
    }
  }

  private handleReload = () => {
    try {
      sessionStorage.removeItem("gencsosyal_last_chunk_reload");
    } catch {}
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = "/";
  };

  private handleCopyError = async () => {
    const text = [
      `=== GENÇ SOSYAL ÇALIŞMA ZAMANI TANILAMA ===`,
      `Durum       : ${this.state.isChunkError ? "503_BUNDLE_UPDATE" : "500_CLIENT_EXCEPTION"}`,
      `Sayfa       : ${typeof window !== "undefined" ? window.location.href : "-"}`,
      `Mesaj       : ${this.state.error?.message || "Bilinmeyen çalışma zamanı hatası"}`,
      `Zaman       : ${new Date().toISOString()}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2500);
    } catch {}
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const statusCode = this.state.isChunkError ? 503 : 500;
      const gatewayCode = this.state.isChunkError
        ? "ERR_ASSET_DEPLOYMENT_SYNC"
        : "ERR_RUNTIME_CIRCUIT_BREAKER";

      return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#070B12] text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-8 font-sans transition-colors">
          <div className="max-w-5xl w-full mx-auto my-auto bg-white dark:bg-[#0D131F] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Column: Diagnosis & Actions */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <Cpu className="w-4 h-4 text-red-500" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      HTTP {statusCode} · RUNTIME GUARD
                    </span>
                    <span>·</span>
                    <span>{gatewayCode}</span>
                  </div>

                  <div className="flex items-baseline gap-3">
                    <span className="text-5xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                      {statusCode}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      DEVRE KESİCİ KORUMASI AKTİF
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {this.state.isChunkError
                      ? "Yeni Sunucu Sürümü Dağıtıldı"
                      : "Uygulama Katmanında Beklenmedik İstisna"}
                  </h1>

                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {this.state.isChunkError
                      ? "Genç Sosyal sunucu kümesi yeni bir sürüme güncellendi. Tarayıcınızdaki önbellek paketlerini yeni sunucu düğümüyle eşitlemek için sayfayı yenileyin."
                      : "Sayfa bileşeni işlenirken beklenmedik bir çalışma zamanı hatası yakalandı. Veri bütünlüğünü korumak amacıyla işlem devre kesici tarafından güvenli şekilde durduruldu."}
                  </p>

                  {this.state.error && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono tabular-nums space-y-1.5">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          <span>İstisna Özeti</span>
                        </span>
                        <span>NODE-UI-GUARD</span>
                      </div>
                      <p className="text-red-600 dark:text-red-400 break-all font-medium">
                        {this.state.error.message || this.state.error.toString()}
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={this.handleReload}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Sayfayı Yenile</span>
                  </button>

                  <button
                    type="button"
                    onClick={this.handleGoHome}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Home className="w-4 h-4" />
                    <span>Ana Sayfaya Dön</span>
                  </button>

                  <button
                    type="button"
                    onClick={this.handleCopyError}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ml-auto"
                  >
                    {this.state.copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-500" />
                        <span>Kopyalandı</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Hata Kodu Kopyala</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right Column: Server Circuit Breaker Graphic */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400 pb-3 border-b border-slate-800">
                  <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
                    <Server className="w-3.5 h-3.5 text-red-400" />
                    <span>CLUSTER-GUARD-01</span>
                  </span>
                  <span>CIRCUIT: ISOLATED</span>
                </div>

                <svg
                  viewBox="0 0 360 180"
                  className="w-full h-auto my-4"
                  role="img"
                  aria-label="Sunucu Devre Kesici Diyagramı"
                >
                  <rect
                    x="20"
                    y="30"
                    width="95"
                    height="120"
                    rx="8"
                    fill="#0F172A"
                    stroke="#334155"
                    strokeWidth="1.5"
                  />
                  <line x1="34" y1="54" x2="86" y2="54" stroke="#38BDF8" strokeWidth="2.5" />
                  <line x1="34" y1="68" x2="98" y2="68" stroke="#475569" strokeWidth="2.5" />
                  <line x1="34" y1="82" x2="76" y2="82" stroke="#475569" strokeWidth="2.5" />
                  <text
                    x="67"
                    y="124"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="600"
                  >
                    CLIENT DOM
                  </text>

                  {/* Circuit Breaker Switch */}
                  <line x1="115" y1="90" x2="158" y2="90" stroke="#EF4444" strokeWidth="2" />
                  <line x1="158" y1="90" x2="195" y2="68" stroke="#EF4444" strokeWidth="2.5" />
                  <circle cx="158" cy="90" r="4" fill="#EF4444" />
                  <circle cx="202" cy="90" r="4" fill="#1E293B" stroke="#EF4444" strokeWidth="2" />
                  <line x1="206" y1="90" x2="245" y2="90" stroke="#475569" strokeWidth="2" strokeDasharray="4 4" />

                  <rect
                    x="245"
                    y="30"
                    width="95"
                    height="120"
                    rx="8"
                    fill="#0F172A"
                    stroke="#EF4444"
                    strokeWidth="1.5"
                  />
                  <text
                    x="292"
                    y="85"
                    textAnchor="middle"
                    fill="#EF4444"
                    fontSize="24"
                    fontFamily="monospace"
                    fontWeight="800"
                  >
                    {statusCode}
                  </text>
                  <text
                    x="292"
                    y="112"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    SAFE RECOVERY
                  </text>
                </svg>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                  <span>OTOMATİK KURTARMA: HAZIR</span>
                  <span className="text-slate-200">HTTP/{statusCode}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
