import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/utils';
import { useThemeStore } from '../../context/useTheme';
import { easeFluid, springSnappy } from '../../lib/motion';

export type StateAnimationVariant =
  | 'empty-feed'
  | 'empty-notifications'
  | 'empty-messages'
  | 'empty-search'
  | 'otp-sent'
  | 'success'
  | 'error';

export type StateAnimationSize = 'sm' | 'md' | 'lg';

export interface StateAnimationProps {
  variant: StateAnimationVariant;
  size?: StateAnimationSize;
  className?: string;
  label?: string;
}

const DATA_SAVER_STORAGE_KEY = 'gencsosyal_data_saver';

const SIZE_CLASS_MAP: Record<StateAnimationSize, string> = {
  sm: 'w-14 h-14',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
};

const DEFAULT_ARIA_LABELS: Record<StateAnimationVariant, string> = {
  'empty-feed': 'Akış boş',
  'empty-notifications': 'Bildirim bulunmuyor',
  'empty-messages': 'Mesaj bulunmuyor',
  'empty-search': 'Arama sonucu bulunamadı',
  'otp-sent': 'Doğrulama kodu gönderildi',
  success: 'İşlem başarılı',
  error: 'Hata oluştu',
};

function isDataSaverActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(DATA_SAVER_STORAGE_KEY) === 'true') {
      return true;
    }
  } catch {
    // ignore storage access issues
  }
  const conn = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  )?.connection;
  return Boolean(conn?.saveData);
}

function useReducedOrDataSaver(): boolean {
  const osReduced = useReducedMotion();
  const appReduced = useThemeStore((s) => s.reducedMotion);
  return Boolean(osReduced || appReduced || isDataSaverActive());
}

/**
 * Merkezi, hafif ve GPU dostu (60-120 FPS) durum animasyonu bileşeni.
 * Yalnızca transform, opacity ve SVG pathLength kullanır;
 * prefers-reduced-motion ve Veri Tasarrufu modlarına tam saygılıdır.
 */
export const StateAnimation = React.memo(function StateAnimation({
  variant,
  size = 'md',
  className,
  label,
}: StateAnimationProps) {
  const reduced = useReducedOrDataSaver();
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const isError = variant === 'error';
  const mintGradId = `gs-mint-${uid}`;
  const surfaceGradId = `gs-surf-${uid}`;
  const errorGradId = `gs-err-${uid}`;
  const haloGradId = `gs-halo-${uid}`;

  return (
    <motion.div
      role="img"
      aria-label={label ?? DEFAULT_ARIA_LABELS[variant]}
      initial={reduced ? false : { opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0 } : springSnappy}
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 select-none',
        SIZE_CLASS_MAP[size],
        className
      )}
    >
      {/* Subtle GPU-composited backdrop disc */}
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-[28%] border transition-colors',
          isError
            ? 'bg-rose-500/[0.08] dark:bg-[#1A1114] border-rose-500/25 dark:border-rose-400/20'
            : 'bg-[#0C1311]/[0.05] dark:bg-[#0C1311] border-[#0C1311]/10 dark:border-white/[0.08]'
        )}
      />

      <svg
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={mintGradId} x1="16" y1="14" x2="82" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#5EEAD4" />
          </linearGradient>

          <linearGradient id={surfaceGradId} x1="20" y1="18" x2="78" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1B2622" />
            <stop offset="100%" stopColor="#141D1A" />
          </linearGradient>

          <linearGradient id={errorGradId} x1="20" y1="18" x2="78" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#F43F5E" />
          </linearGradient>

          <radialGradient id={haloGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isError ? '#FB7185' : '#4ADE80'} stopOpacity="0.24" />
            <stop offset="70%" stopColor={isError ? '#F43F5E' : '#5EEAD4'} stopOpacity="0.06" />
            <stop offset="100%" stopColor={isError ? '#F43F5E' : '#5EEAD4'} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft ambient radial halo (static or gentle opacity pulse) */}
        <motion.circle
          cx="48"
          cy="48"
          r="38"
          fill={`url(#${haloGradId})`}
          initial={false}
          animate={
            reduced
              ? { opacity: 0.75 }
              : {
                  opacity: [0.55, 0.95, 0.55],
                  scale: [0.97, 1.03, 0.97],
                }
          }
          style={{ transformOrigin: '48px 48px' }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
          }
        />

        {/* ============================================================
            1. EMPTY FEED — Layered floating pine feed cards + mint accent
           ============================================================ */}
        {variant === 'empty-feed' && (
          <g>
            {/* Back depth card */}
            <motion.g
              initial={false}
              animate={reduced ? undefined : { y: [0, 2, 0] }}
              transition={
                reduced
                  ? undefined
                  : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <rect
                x="24"
                y="21"
                width="48"
                height="48"
                rx="12"
                fill="#141D1A"
                stroke="#5EEAD4"
                strokeOpacity="0.22"
                strokeWidth="1.5"
              />
            </motion.g>

            {/* Front floating card */}
            <motion.g
              initial={false}
              animate={reduced ? undefined : { y: [0, -3.5, 0] }}
              transition={
                reduced
                  ? undefined
                  : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <rect
                x="19"
                y="27"
                width="58"
                height="45"
                rx="13"
                fill={`url(#${surfaceGradId})`}
                stroke={`url(#${mintGradId})`}
                strokeOpacity="0.55"
                strokeWidth="1.6"
              />
              {/* Avatar dot */}
              <circle cx="31" cy="39" r="5" fill={`url(#${mintGradId})`} fillOpacity="0.9" />
              {/* Author lines */}
              <rect x="40" y="35.5" width="20" height="3" rx="1.5" fill="#E6F4EE" fillOpacity="0.72" />
              <rect x="40" y="41" width="12" height="2.4" rx="1.2" fill="#5EEAD4" fillOpacity="0.45" />
              {/* Content lines */}
              <rect x="26" y="51" width="44" height="3.2" rx="1.6" fill="#E6F4EE" fillOpacity="0.32" />
              <rect x="26" y="57.5" width="31" height="3.2" rx="1.6" fill="#E6F4EE" fillOpacity="0.2" />
              {/* Subtle action dots */}
              <circle cx="28.5" cy="65.5" r="1.8" fill="#4ADE80" fillOpacity="0.75" />
              <circle cx="35.5" cy="65.5" r="1.8" fill="#5EEAD4" fillOpacity="0.55" />
              <circle cx="42.5" cy="65.5" r="1.8" fill="#5EEAD4" fillOpacity="0.35" />
            </motion.g>

            {/* Floating mint spark badge */}
            <motion.g
              initial={false}
              animate={
                reduced
                  ? undefined
                  : { scale: [0.9, 1.12, 0.9], opacity: [0.7, 1, 0.7] }
              }
              style={{ transformOrigin: '73px 25px' }}
              transition={
                reduced
                  ? undefined
                  : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <circle cx="73" cy="25" r="7" fill="#0C1311" stroke={`url(#${mintGradId})`} strokeWidth="1.6" />
              <path
                d="M73 21.8V28.2M69.8 25H76.2"
                stroke="#4ADE80"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </motion.g>
          </g>
        )}

        {/* ============================================================
            2. EMPTY NOTIFICATIONS — Calm rocking bell & quiet sound arcs
           ============================================================ */}
        {variant === 'empty-notifications' && (
          <g>
            {/* Outer quiet radar arcs */}
            <motion.path
              d="M25 36C21.5 41 21.5 51 25 56"
              stroke="#5EEAD4"
              strokeWidth="1.75"
              strokeLinecap="round"
              initial={false}
              animate={reduced ? { opacity: 0.4 } : { opacity: [0.15, 0.65, 0.15] }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
              }
            />
            <motion.path
              d="M71 36C74.5 41 74.5 51 71 56"
              stroke="#4ADE80"
              strokeWidth="1.75"
              strokeLinecap="round"
              initial={false}
              animate={reduced ? { opacity: 0.4 } : { opacity: [0.15, 0.65, 0.15] }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 0.35 }
              }
            />

            {/* Bell swinging around top pivot */}
            <motion.g
              style={{ transformOrigin: '48px 24px' }}
              initial={false}
              animate={
                reduced
                  ? undefined
                  : { rotate: [0, -7, 6, -3, 2, 0] }
              }
              transition={
                reduced
                  ? undefined
                  : {
                      duration: 3.6,
                      repeat: Infinity,
                      repeatDelay: 0.6,
                      ease: 'easeInOut',
                    }
              }
            >
              {/* Top loop */}
              <path
                d="M44.5 25.5C44.5 23.567 46.067 22 48 22C49.933 22 51.5 23.567 51.5 25.5"
                stroke={`url(#${mintGradId})`}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Bell dome */}
              <path
                d="M32 56.5V43C32 34.163 39.163 27 48 27C56.837 27 64 34.163 64 43V56.5L68.2 61.2C69.1 62.2 68.4 63.8 67 63.8H29C27.6 63.8 26.9 62.2 27.8 61.2L32 56.5Z"
                fill={`url(#${surfaceGradId})`}
                stroke={`url(#${mintGradId})`}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Subtle highlight arc inside dome */}
              <path
                d="M39 43C39 38.2 42.3 34.3 46.8 33.4"
                stroke="#5EEAD4"
                strokeOpacity="0.45"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Clapper */}
              <path
                d="M43.2 64.5C43.8 67.6 45.7 69.8 48 69.8C50.3 69.8 52.2 67.6 52.8 64.5"
                stroke="#4ADE80"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </motion.g>

            {/* Quiet status badge */}
            <circle cx="65" cy="30" r="4.5" fill="#0C1311" stroke="#4ADE80" strokeWidth="1.6" />
            <circle cx="65" cy="30" r="1.8" fill="#4ADE80" />
          </g>
        )}

        {/* ============================================================
            3. EMPTY MESSAGES — Floating dual chat bubbles + typing wave
           ============================================================ */}
        {variant === 'empty-messages' && (
          <g>
            {/* Back secondary bubble */}
            <motion.g
              initial={false}
              animate={reduced ? undefined : { y: [0, 2.2, 0] }}
              transition={
                reduced
                  ? undefined
                  : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <path
                d="M43 26H68C72.418 26 76 29.582 76 34V47C76 51.418 72.418 55 68 55H64L59 60.5L56.5 55H43C38.582 55 35 51.418 35 47V34C35 29.582 38.582 26 43 26Z"
                fill="#141D1A"
                stroke="#5EEAD4"
                strokeOpacity="0.42"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </motion.g>

            {/* Front primary bubble */}
            <motion.g
              initial={false}
              animate={reduced ? undefined : { y: [0, -3, 0] }}
              transition={
                reduced
                  ? undefined
                  : { duration: 3.0, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              <path
                d="M27 37H56C60.418 37 64 40.582 64 45V58C64 62.418 60.418 66 56 66H34.5L26 72.5L28 66H27C22.582 66 19 62.418 19 58V45C19 40.582 22.582 37 27 37Z"
                fill={`url(#${surfaceGradId})`}
                stroke={`url(#${mintGradId})`}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />

              {/* 3 sequential typing dots */}
              {[33, 41.5, 50].map((cx, idx) => (
                <motion.circle
                  key={cx}
                  cx={cx}
                  cy="51.5"
                  r="2.7"
                  fill={idx === 1 ? '#5EEAD4' : '#4ADE80'}
                  initial={false}
                  animate={
                    reduced
                      ? { opacity: 0.85 }
                      : {
                          opacity: [0.35, 1, 0.35],
                          y: [0, -2.5, 0],
                        }
                  }
                  transition={
                    reduced
                      ? { duration: 0 }
                      : {
                          duration: 1.4,
                          repeat: Infinity,
                          delay: idx * 0.2,
                          ease: 'easeInOut',
                        }
                  }
                />
              ))}
            </motion.g>
          </g>
        )}

        {/* ============================================================
            4. EMPTY SEARCH — Orbiting mint magnifying glass over lines
           ============================================================ */}
        {variant === 'empty-search' && (
          <g>
            {/* Subtle background result card */}
            <rect
              x="21"
              y="24"
              width="48"
              height="48"
              rx="13"
              fill="#141D1A"
              stroke="#5EEAD4"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <rect x="29" y="34" width="24" height="3.2" rx="1.6" fill="#E6F4EE" fillOpacity="0.32" />
            <rect x="29" y="42" width="32" height="2.8" rx="1.4" fill="#E6F4EE" fillOpacity="0.18" />
            <rect x="29" y="49.5" width="20" height="2.8" rx="1.4" fill="#E6F4EE" fillOpacity="0.15" />

            {/* Orbiting magnifying glass */}
            <motion.g
              initial={false}
              animate={
                reduced
                  ? undefined
                  : {
                      x: [0, 3.2, 0.5, -2.8, 0],
                      y: [0, -2.5, 2.2, 0.8, 0],
                    }
              }
              transition={
                reduced
                  ? undefined
                  : { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
              }
            >
              {/* Handle */}
              <line
                x1="61.5"
                y1="59.5"
                x2="73"
                y2="71"
                stroke={`url(#${mintGradId})`}
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              {/* Lens ring */}
              <circle
                cx="50"
                cy="48"
                r="15.5"
                fill="#0C1311"
                fillOpacity="0.82"
                stroke={`url(#${mintGradId})`}
                strokeWidth="2.6"
              />
              {/* Lens gleam */}
              <path
                d="M41.5 43.5C43 40.3 46.2 38.4 49.8 38.4"
                stroke="#5EEAD4"
                strokeOpacity="0.7"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Subtle center dot */}
              <circle cx="50" cy="48" r="2.2" fill="#4ADE80" fillOpacity="0.7" />
            </motion.g>
          </g>
        )}

        {/* ============================================================
            5. OTP SENT — Pine envelope/device + popping code pill
           ============================================================ */}
        {variant === 'otp-sent' && (
          <g>
            {/* Expanding signal ring */}
            {!reduced && (
              <motion.circle
                cx="48"
                cy="34"
                r="14"
                stroke="#4ADE80"
                strokeWidth="1.4"
                fill="none"
                initial={{ opacity: 0.6, scale: 0.75 }}
                animate={{ opacity: [0.55, 0], scale: [0.8, 1.55] }}
                style={{ transformOrigin: '48px 34px' }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 0.5,
                  ease: 'easeOut',
                }}
              />
            )}

            {/* Rising code card emerging from envelope */}
            <motion.g
              initial={reduced ? false : { y: 8, opacity: 0 }}
              animate={
                reduced
                  ? { y: 0, opacity: 1 }
                  : { y: [0, -2.5, 0], opacity: 1 }
              }
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      opacity: { duration: 0.3, ease: easeFluid },
                      y: {
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      },
                    }
              }
            >
              <rect
                x="28"
                y="21"
                width="40"
                height="28"
                rx="8"
                fill="#1B2622"
                stroke={`url(#${mintGradId})`}
                strokeWidth="1.7"
              />
              {/* 4 crisp OTP code dots */}
              {[36, 44, 52, 60].map((cx, idx) => (
                <motion.circle
                  key={cx}
                  cx={cx}
                  cy="32"
                  r="2.4"
                  fill={idx % 2 === 0 ? '#4ADE80' : '#5EEAD4'}
                  initial={reduced ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  style={{ transformOrigin: `${cx}px 32px` }}
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { delay: 0.12 + idx * 0.07, ...springSnappy }
                  }
                />
              ))}
              <rect x="37" y="39" width="22" height="2.4" rx="1.2" fill="#E6F4EE" fillOpacity="0.3" />
            </motion.g>

            {/* Envelope base */}
            <rect
              x="20"
              y="39"
              width="56"
              height="34"
              rx="10"
              fill={`url(#${surfaceGradId})`}
              stroke={`url(#${mintGradId})`}
              strokeWidth="1.9"
            />
            {/* Envelope V-flap */}
            <path
              d="M22.5 42L45.2 57.2C46.9 58.3 49.1 58.3 50.8 57.2L73.5 42"
              stroke={`url(#${mintGradId})`}
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Bottom fold accents */}
            <path
              d="M24 70L38 58M72 70L58 58"
              stroke="#5EEAD4"
              strokeOpacity="0.28"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* ============================================================
            6. SUCCESS — Self-drawing emerald ring + crisp checkmark
           ============================================================ */}
        {variant === 'success' && (
          <g>
            {/* Celebratory burst dots (once on mount) */}
            {!reduced &&
              [
                { cx: 22, cy: 26, dx: -4, dy: -4 },
                { cx: 74, cy: 25, dx: 4, dy: -4 },
                { cx: 76, cy: 68, dx: 4, dy: 3 },
                { cx: 21, cy: 69, dx: -4, dy: 3 },
              ].map((dot, idx) => (
                <motion.circle
                  key={idx}
                  cx={dot.cx}
                  cy={dot.cy}
                  r="2.3"
                  fill={idx % 2 === 0 ? '#4ADE80' : '#5EEAD4'}
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{
                    opacity: [0, 0.95, 0.45],
                    scale: [0.3, 1.15, 0.85],
                    x: dot.dx,
                    y: dot.dy,
                  }}
                  style={{ transformOrigin: `${dot.cx}px ${dot.cy}px` }}
                  transition={{
                    duration: 0.65,
                    delay: 0.28 + idx * 0.04,
                    ease: easeFluid,
                  }}
                />
              ))}

            {/* Dark pine filled badge */}
            <circle
              cx="48"
              cy="48"
              r="25"
              fill={`url(#${surfaceGradId})`}
            />

            {/* Self-drawing mint-emerald ring */}
            <motion.circle
              cx="48"
              cy="48"
              r="25"
              stroke={`url(#${mintGradId})`}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
              initial={reduced ? false : { pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              style={{ transformOrigin: '48px 48px', rotate: '-90deg' }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.48, ease: easeFluid }
              }
            />

            {/* Self-drawing checkmark */}
            <motion.path
              d="M36.5 48.5L44.2 56.2L60 40.4"
              stroke={`url(#${mintGradId})`}
              strokeWidth="3.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              initial={reduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.34, delay: 0.24, ease: easeFluid }
              }
            />
          </g>
        )}

        {/* ============================================================
            7. ERROR — Alert ring with crisp tactile horizontal shake
           ============================================================ */}
        {variant === 'error' && (
          <motion.g
            initial={reduced ? false : { x: 0 }}
            animate={
              reduced
                ? undefined
                : { x: [0, -5, 5, -3.5, 3.5, -1.5, 0] }
            }
            transition={
              reduced
                ? undefined
                : { duration: 0.48, delay: 0.08, ease: 'easeInOut' }
            }
          >
            {/* Outer subtle pulse ring */}
            {!reduced && (
              <motion.circle
                cx="48"
                cy="48"
                r="26"
                stroke="#FB7185"
                strokeWidth="1.5"
                fill="none"
                initial={{ opacity: 0.5, scale: 0.96 }}
                animate={{ opacity: [0.45, 0], scale: [0.98, 1.32] }}
                style={{ transformOrigin: '48px 48px' }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 0.8,
                  ease: 'easeOut',
                }}
              />
            )}

            {/* Dark badge fill */}
            <circle
              cx="48"
              cy="48"
              r="25"
              fill="#1E1418"
              stroke={`url(#${errorGradId})`}
              strokeWidth="2.8"
            />

            {/* Exclamation bar */}
            <motion.path
              d="M48 35.5V50.5"
              stroke={`url(#${errorGradId})`}
              strokeWidth="3.8"
              strokeLinecap="round"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.25, delay: 0.12, ease: easeFluid }
              }
            />
            {/* Exclamation dot */}
            <motion.circle
              cx="48"
              cy="59.2"
              r="2.4"
              fill="#FB7185"
              initial={reduced ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              style={{ transformOrigin: '48px 59.2px' }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { delay: 0.26, ...springSnappy }
              }
            />
          </motion.g>
        )}
      </svg>
    </motion.div>
  );
});

export default StateAnimation;
