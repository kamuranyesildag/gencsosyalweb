import React, { Component, ErrorInfo, ReactNode } from "react";
import { RefreshCw, Home } from "lucide-react";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  isChunkError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    isChunkError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const message = error?.message || error?.toString() || "";
    const isChunkError =
      message.includes("dynamically imported module") ||
      message.includes("Loading chunk") ||
      message.includes("error loading dynamic script") ||
      message.includes("Failed to fetch") ||
      message.includes("Preload");

    return { hasError: true, error, isChunkError };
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

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const statusCode = this.state.isChunkError ? 503 : 500;
      const accentHex = this.state.isChunkError ? "#0284C7" : "#DC2626";

      return (
        <div className="min-h-screen flex flex-col justify-between bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] font-sans transition-colors relative overflow-hidden">
          {/* Subtle architectural dot-grid background */}
          <div
            className="pointer-events-none fixed inset-0 opacity-[0.35] dark:opacity-[0.18]"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(148, 163, 184, 0.35) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />

          <header className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 flex items-center justify-between">
            <a
              href="/"
              className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white hover:opacity-80 transition-opacity"
            >
              Genç Sosyal
            </a>
          </header>

          <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-10">
            <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-12 items-center">
              {/* Minimalist Server Graphic */}
              <div className="md:col-span-5 order-1 md:order-2">
                <div className="relative w-full max-w-[320px] mx-auto select-none">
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
                    aria-label={`${statusCode} hata görseli`}
                  >
                    <ellipse cx="170" cy="236" rx="110" ry="12" fill="#0F172A" fillOpacity="0.14" />
                    <circle cx="170" cy="128" r="104" stroke="#94A3B8" strokeOpacity="0.18" strokeDasharray="4 6" />
                    <rect x="74" y="36" width="192" height="176" rx="22" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />

                    <g transform="translate(92, 56)">
                      <rect width="156" height="36" rx="10" fill="#172033" stroke="#334155" strokeWidth="1" />
                      <circle cx="18" cy="18" r="4" fill="#10B981" />
                      <rect x="44" y="14" width="66" height="4" rx="2" fill="#334155" />
                      <rect x="44" y="22" width="40" height="3" rx="1.5" fill="#1E293B" />
                    </g>

                    <g transform="translate(92, 104)">
                      <rect width="156" height="36" rx="10" fill="#0B1120" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.4" />
                      <circle cx="18" cy="18" r="4.5" fill={accentHex} />
                      <circle cx="18" cy="18" r="9" fill={accentHex} fillOpacity="0.2" />
                      <rect x="44" y="14" width="76" height="4" rx="2" fill={accentHex} fillOpacity="0.45" />
                      <rect x="44" y="22" width="48" height="3" rx="1.5" fill="#334155" />
                    </g>

                    <g transform="translate(92, 152)">
                      <rect width="156" height="36" rx="10" fill="#172033" stroke="#334155" strokeWidth="1" />
                      <circle cx="18" cy="18" r="4" fill="#F59E0B" />
                      <rect x="44" y="14" width="58" height="4" rx="2" fill="#334155" />
                      <rect x="44" y="22" width="34" height="3" rx="1.5" fill="#1E293B" />
                    </g>

                    <g transform="translate(226, 154)">
                      <rect width="72" height="72" rx="20" fill="#0F172A" stroke={accentHex} strokeWidth="2" />
                      <rect x="6" y="6" width="60" height="60" rx="15" fill={accentHex} fillOpacity="0.12" />
                      {this.state.isChunkError ? (
                        <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M46 31A11 11 0 0 0 26.5 31" />
                          <path d="M26 41A11 11 0 0 0 45.5 41" />
                          <path d="M46 25V31H40" />
                          <path d="M26 47V41H32" />
                        </g>
                      ) : (
                        <g stroke={accentHex} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M36 23L49 46H23L36 23Z" />
                          <path d="M36 32V38" />
                          <circle cx="36" cy="42.2" r="1.5" fill={accentHex} stroke="none" />
                        </g>
                      )}
                    </g>
                  </svg>
                </div>
              </div>

              {/* Editorial Copy & Actions */}
              <div className="md:col-span-7 order-2 md:order-1 text-center md:text-left space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-center md:justify-start gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums font-semibold" style={{ color: accentHex }}>
                      Hata {statusCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{this.state.isChunkError ? "Yeni Sürüm" : "Sunucu Hatası"}</span>
                  </div>

                  <div className="text-6xl sm:text-7xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
                    {statusCode}
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white pt-1">
                    {this.state.isChunkError
                      ? "Uygulama yeni bir sürüme güncellendi"
                      : "Şu anda beklenmeyen bir sorun oluştu"}
                  </h1>

                  <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg mx-auto md:mx-0">
                    {this.state.isChunkError
                      ? "Platformun en güncel halini yükleyebilmek için sayfayı yenilemeniz yeterli."
                      : "Sayfa yüklenirken geçici bir aksaklık yaşandı. Sayfayı yenileyebilir veya ana sayfaya dönebilirsiniz."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                  <button
                    type="button"
                    onClick={this.handleReload}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Sayfayı Yenile</span>
                  </button>

                  <button
                    type="button"
                    onClick={this.handleGoHome}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Home className="w-4 h-4" />
                    <span>Ana Sayfaya Dön</span>
                  </button>
                </div>
              </div>
            </div>
          </main>

          <footer className="relative z-10 w-full max-w-5xl mx-auto px-6 py-6 border-t border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Genç Sosyal</span>
            <span>© Genç Sosyal</span>
          </footer>
        </div>
      );
    }
    return this.props.children;
  }
}
