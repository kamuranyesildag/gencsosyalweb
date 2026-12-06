import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { AlertTriangle } from "lucide-react";

export type TurnstileAction = "login" | "register";
export type TurnstileTheme = "auto" | "light" | "dark";

export interface TurnstileWidgetHandle {
  reset: () => void;
}

export interface TurnstileWidgetProps {
  action: TurnstileAction;
  onVerify: (token: string) => void;
  onExpire?: () => void;
  onError?: (errorCode?: string) => void;
  theme?: TurnstileTheme;
  language?: string;
  className?: string;
}

interface TurnstileRenderParameters {
  sitekey: string;
  action?: string;
  theme?: TurnstileTheme;
  language?: string;
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: (errorCode?: string) => void;
}

interface TurnstileInstanceApi {
  render: (
    container: HTMLElement | string,
    params: TurnstileRenderParameters
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileInstanceApi;
    __gsTurnstileOnLoad?: () => void;
  }
}

const TURNSTILE_SCRIPT_ID = "cf-turnstile-script";
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__gsTurnstileOnLoad";

let turnstileScriptPromise: Promise<TurnstileInstanceApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileInstanceApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile tarayıcı ortamı gerektirir."));
  }

  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<TurnstileInstanceApi>(
    (resolve, reject) => {
      window.__gsTurnstileOnLoad = () => {
        if (window.turnstile) {
          resolve(window.turnstile);
        } else {
          turnstileScriptPromise = null;
          reject(new Error("Cloudflare Turnstile API başlatılamadı."));
        }
      };

      const existingScript = document.getElementById(
        TURNSTILE_SCRIPT_ID
      ) as HTMLScriptElement | null;

      if (existingScript) {
        existingScript.addEventListener(
          "error",
          () => {
            turnstileScriptPromise = null;
            reject(new Error("Cloudflare Turnstile betiği yüklenemedi."));
          },
          { once: true }
        );
        return;
      }

      const script = document.createElement("script");
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        turnstileScriptPromise = null;
        reject(new Error("Cloudflare Turnstile betiği yüklenemedi."));
      };

      document.head.appendChild(script);
    }
  );

  return turnstileScriptPromise;
}

export const TurnstileWidget = forwardRef<
  TurnstileWidgetHandle,
  TurnstileWidgetProps
>(function TurnstileWidget(
  {
    action,
    onVerify,
    onExpire,
    onError,
    theme = "auto",
    language = "tr",
    className = "",
  },
  ref
) {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || "";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useImperativeHandle(
    ref,
    () => ({
      reset: () => {
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch (resetError: unknown) {
            console.warn("[TurnstileWidget] Widget sıfırlanamadı:", resetError);
          }
        }
      },
    }),
    []
  );

  useEffect(() => {
    if (!siteKey) {
      if (import.meta.env.DEV) {
        console.warn(
          "[TurnstileWidget] VITE_TURNSTILE_SITE_KEY tanımlı değil. Geliştirme ortamında Turnstile bileşeni devre dışı bırakıldı."
        );
      }
      return;
    }

    let cancelled = false;
    setLoadFailed(false);

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;

        if (widgetIdRef.current) {
          try {
            turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup failure for stale widget id
          }
          widgetIdRef.current = null;
        }

        containerRef.current.innerHTML = "";

        const renderedId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme,
          language,
          size: "flexible",
          callback: (token: string) => {
            if (!cancelled) {
              onVerifyRef.current(token);
            }
          },
          "expired-callback": () => {
            if (!cancelled) {
              onExpireRef.current?.();
            }
          },
          "error-callback": (errorCode?: string) => {
            if (!cancelled) {
              onErrorRef.current?.(errorCode);
            }
          },
        });

        widgetIdRef.current = renderedId;
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadFailed(true);
          onErrorRef.current?.("script-load-failed");
          if (import.meta.env.DEV) {
            console.warn("[TurnstileWidget] Yükleme hatası:", err);
          }
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore unmount cleanup error
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, action, theme, language]);

  if (!siteKey) {
    return (
      <div
        role="status"
        className={`p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5 ${className}`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div className="leading-snug">
          <p className="font-bold">Robot doğrulaması yapılandırılmamış</p>
          <p className="opacity-90 mt-0.5">
            Geliştirme uyarısı: <code className="font-mono">VITE_TURNSTILE_SITE_KEY</code> ortam değişkeni tanımlı değil.
          </p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div
        role="alert"
        className={`p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 text-xs flex items-start gap-2.5 ${className}`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span className="leading-snug">
          Güvenlik doğrulama bileşeni yüklenemedi. Lütfen internet bağlantınızı kontrol edip sayfayı yenileyin.
        </span>
      </div>
    );
  }

  return (
    <div className={`w-full flex justify-center overflow-hidden ${className}`}>
      <div ref={containerRef} className="w-full min-h-[65px]" />
    </div>
  );
});
