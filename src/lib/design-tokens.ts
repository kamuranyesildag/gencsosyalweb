/**
 * Genç Sosyal — Material Design 3 (Material You) Design Tokens
 * Centralized tonal surface ladder, shape scale, typography, elevation, and WCAG AA accessibility tokens.
 */

export const tokens = {
  colors: {
    light: {
      canvas: '#F8FAFD',
      surfaceBase: '#FFFFFF',
      surfaceElevated: '#F3F6FC',
      surfaceSubtle: '#EDF2FA',
      surfaceGlass: 'rgba(248, 250, 253, 0.9)',
      borderSubtle: 'rgba(116, 119, 127, 0.18)',
      borderStrong: 'rgba(116, 119, 127, 0.36)',
      textPrimary: '#1B1B1F',
      textSecondary: '#44474E',
      textMuted: '#60636C',
      textSubtle: '#74777F',
      brandPrimary: '#0B57D0',
      brandSoft: '#D3E3FD',
      brandHover: '#0842A0',
      success: '#146C2E',
      successSoft: '#C4EED0',
      warning: '#9A5B00',
      warningSoft: '#FFDF9E',
      danger: '#B3261E',
      dangerSoft: '#F9DEDC',
      info: '#00639B',
      infoSoft: '#C2E7FF',
    },
    dark: {
      canvas: '#111318',
      surfaceBase: '#1D2026',
      surfaceElevated: '#272A31',
      surfaceSubtle: '#32353C',
      surfaceGlass: 'rgba(17, 19, 24, 0.9)',
      borderSubtle: 'rgba(196, 198, 208, 0.14)',
      borderStrong: 'rgba(196, 198, 208, 0.28)',
      textPrimary: '#E2E2E9',
      textSecondary: '#C4C6D0',
      textMuted: '#8E9099',
      textSubtle: '#6E717A',
      brandPrimary: '#A8C7FA',
      brandSoft: '#0842A0',
      brandHover: '#D3E3FD',
      success: '#6DD58C',
      successSoft: '#0F5223',
      warning: '#FFBA49',
      warningSoft: '#633B00',
      danger: '#F2B8B5',
      dangerSoft: '#8C1D18',
      info: '#7FCFFF',
      infoSoft: '#004A77',
    },

    brand: {
      primary: 'blue-600',
      primaryHover: 'blue-700',
      primaryActive: 'blue-800',
      primaryLight: 'blue-50',
      primaryBorder: 'blue-200',
      secondary: 'sky-700',
      secondaryHover: 'sky-800',
      accent: 'blue-500',
      gradient: 'from-[#0B57D0] to-[#00639B]',
    },
    neutral: {
      canvas: 'bg-[var(--md-sys-color-surface)]',
      bg: 'bg-[var(--md-sys-color-surface)]',
      surface: 'bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)]',
      surfaceElevated: 'bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)]',
      surfaceMuted: 'bg-[var(--md-sys-color-surface-container)] dark:bg-[var(--md-sys-color-surface-container-highest)]',
      border: 'border-[var(--md-sys-color-outline-variant)]/60',
      borderSubtle: 'border-[var(--md-sys-color-outline-variant)]/40',
      borderStrong: 'border-[var(--md-sys-color-outline)]/60',
      textMain: 'text-[var(--md-sys-color-on-surface)]',
      textMuted: 'text-[var(--md-sys-color-on-surface-variant)]',
      textSubtle: 'text-[var(--md-sys-color-outline)]',
      divider: 'bg-[var(--md-sys-color-outline-variant)]/50',
    },
    feedback: {
      success: {
        bg: 'bg-emerald-50 dark:bg-emerald-950/40',
        border: 'border-emerald-200/80 dark:border-emerald-800/50',
        text: 'text-emerald-800 dark:text-emerald-300',
        solid: 'bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white',
      },
      warning: {
        bg: 'bg-amber-50 dark:bg-amber-950/40',
        border: 'border-amber-200/80 dark:border-amber-800/50',
        text: 'text-amber-800 dark:text-amber-300',
        solid: 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white',
      },
      danger: {
        bg: 'bg-[var(--md-sys-color-error-container)]',
        border: 'border-[var(--md-sys-color-error)]/30',
        text: 'text-[var(--md-sys-color-on-error-container)]',
        solid: 'bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] hover:opacity-95',
      },
      info: {
        bg: 'bg-[var(--md-sys-color-secondary-container)]',
        border: 'border-[var(--md-sys-color-secondary)]/25',
        text: 'text-[var(--md-sys-color-on-secondary-container)]',
        solid: 'bg-[var(--md-sys-color-secondary)] text-[var(--md-sys-color-on-secondary)] hover:opacity-95',
      },
    },
  },

  typography: {
    display: 'text-[32px] leading-[1.2] font-bold tracking-tight',
    h1: 'text-[24px] leading-[1.25] font-bold tracking-tight',
    h2: 'text-[20px] leading-[1.3] font-semibold tracking-tight',
    h3: 'text-[16px] leading-[1.4] font-semibold',
    bodyLarge: 'text-[16px] leading-[1.6] font-normal',
    body: 'text-[14px] leading-[1.5] font-normal',
    muted: 'text-[13px] leading-[1.5] font-normal text-[var(--md-sys-color-on-surface-variant)]',
    label: 'text-[14px] leading-[1.4] font-semibold',
    caption: 'text-[12px] leading-[1.4] font-medium',
  },

  radius: {
    none: 'rounded-none',
    xs: 'rounded',
    sm: 'rounded-lg',
    md: 'rounded-2xl',
    lg: 'rounded-3xl',
    xl: 'rounded-[28px]',
    pill: 'rounded-full',
    full: 'rounded-full',
  },

  spacing: {
    1: '4px',
    2: '8px',
    3: '12px',
    4: '16px',
    5: '20px',
    6: '24px',
    8: '32px',
    12: '48px',
  },

  shadow: {
    none: 'shadow-none',
    xs: 'shadow-xs',
    sm: 'shadow-sm',
    md: 'shadow-md',
    lg: 'shadow-lg',
    xl: 'shadow-xl',
    dropdown: 'shadow-lg',
    modal: 'shadow-xl',
  },

  glass: {
    chrome: 'bg-[var(--md-sys-color-surface)]/95 backdrop-blur-md border-b border-[var(--md-sys-color-outline-variant)]/40',
    elevated: 'bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] shadow-sm',
    dropdown: 'bg-[var(--md-sys-color-surface-container-high)] shadow-lg',
    modal: 'bg-[var(--md-sys-color-surface-container-high)] shadow-xl',
    card: 'bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)] shadow-xs',
  },

  focus: {
    ring: 'focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--md-sys-color-surface)]',
    ringDanger: 'focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-error)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--md-sys-color-surface)]',
    input: 'focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/25 focus:border-[var(--md-sys-color-primary)]',
    inputError: 'focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-error)]/25 focus:border-[var(--md-sys-color-error)]',
    inputSuccess: 'focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-600',
  },

  transitions: {
    fast: 'transition-all duration-150 ease-out',
    normal: 'transition-all duration-200 ease-out',
    smooth: 'transition-all duration-300 cubic-bezier(0.2, 0, 0, 1)',
    spring: 'transition-all duration-300 cubic-bezier(0.2, 0, 0, 1)',
  },

  touch: {
    target: 'min-h-[44px] min-w-[44px]',
    iconTarget: 'min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px]',
  },

  zIndex: {
    dropdown: 'z-50',
    sticky: 'z-40',
    modal: 'z-50',
    popover: 'z-50',
    toast: 'z-[9999]',
    tooltip: 'z-[9999]',
  },
} as const;

export type DesignTokens = typeof tokens;
