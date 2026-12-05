/**
 * Genç Sosyal — Flat Visual-First Social Design Tokens
 * Clean hairline surfaces, crisp light/dark contrast, and Genç Sosyal blue accents.
 */

export const tokens = {
  colors: {
    light: {
      canvas: '#FFFFFF',
      surfaceBase: '#FFFFFF',
      surfaceElevated: '#FAFAFA',
      surfaceSubtle: '#EFEFEF',
      surfaceGlass: 'rgba(255, 255, 255, 0.96)',
      borderSubtle: '#DBDBDB',
      borderStrong: '#D1D5DB',
      textPrimary: '#111827',
      textSecondary: '#4B5563',
      textMuted: '#6B7280',
      textSubtle: '#9CA3AF',
      brandPrimary: '#2563EB',
      brandSoft: '#EFF6FF',
      brandHover: '#1D4ED8',
      success: '#16A34A',
      successSoft: '#DCFCE7',
      warning: '#D97706',
      warningSoft: '#FEF3C7',
      danger: '#ED4956',
      dangerSoft: '#FEF2F2',
      info: '#2563EB',
      infoSoft: '#EFF6FF',
    },
    dark: {
      canvas: '#0C0C0C',
      surfaceBase: '#121212',
      surfaceElevated: '#171717',
      surfaceSubtle: '#262626',
      surfaceGlass: 'rgba(12, 12, 12, 0.96)',
      borderSubtle: '#262626',
      borderStrong: '#333333',
      textPrimary: '#F5F5F5',
      textSecondary: '#D4D4D4',
      textMuted: '#A3A3A3',
      textSubtle: '#737373',
      brandPrimary: '#3B82F6',
      brandSoft: 'rgba(59, 130, 246, 0.16)',
      brandHover: '#60A5FA',
      success: '#4ADE80',
      successSoft: 'rgba(34, 197, 94, 0.16)',
      warning: '#FBBF24',
      warningSoft: 'rgba(245, 158, 11, 0.16)',
      danger: '#ED4956',
      dangerSoft: 'rgba(237, 73, 86, 0.16)',
      info: '#60A5FA',
      infoSoft: 'rgba(59, 130, 246, 0.16)',
    },

    brand: {
      primary: 'blue-600',
      primaryHover: 'blue-700',
      primaryActive: 'blue-800',
      primaryLight: 'blue-50',
      primaryBorder: 'blue-200',
      secondary: 'slate-900',
      secondaryHover: 'slate-800',
      accent: 'blue-500',
      gradient: 'from-[#2563EB] to-[#1D4ED8]',
    },
    neutral: {
      canvas: 'bg-[var(--md-sys-color-surface)]',
      bg: 'bg-[var(--md-sys-color-surface)]',
      surface: 'bg-[var(--md-sys-color-surface)]',
      surfaceElevated: 'bg-[var(--md-sys-color-surface-container-low)]',
      surfaceMuted: 'bg-[var(--md-sys-color-surface-container-high)]',
      border: 'border-[var(--lg-border)]',
      borderSubtle: 'border-[var(--lg-border)]',
      borderStrong: 'border-[var(--md-sys-color-outline)]/50',
      textMain: 'text-[var(--md-sys-color-on-surface)]',
      textMuted: 'text-[var(--md-sys-color-on-surface-variant)]',
      textSubtle: 'text-[var(--md-sys-color-outline)]',
      divider: 'bg-[var(--lg-border)]',
    },
    feedback: {
      success: {
        bg: 'bg-emerald-50 dark:bg-emerald-950/40',
        border: 'border-emerald-200/80 dark:border-emerald-800/50',
        text: 'text-emerald-800 dark:text-emerald-300',
        solid: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      },
      warning: {
        bg: 'bg-amber-50 dark:bg-amber-950/40',
        border: 'border-amber-200/80 dark:border-amber-800/50',
        text: 'text-amber-800 dark:text-amber-300',
        solid: 'bg-amber-600 hover:bg-amber-700 text-white',
      },
      danger: {
        bg: 'bg-[var(--md-sys-color-error-container)]',
        border: 'border-[var(--md-sys-color-error)]/30',
        text: 'text-[var(--md-sys-color-on-error-container)]',
        solid: 'bg-[var(--md-sys-color-error)] text-white hover:opacity-95',
      },
      info: {
        bg: 'bg-[var(--md-sys-color-primary-container)]',
        border: 'border-[var(--md-sys-color-primary)]/25',
        text: 'text-[var(--md-sys-color-on-primary-container)]',
        solid: 'bg-[var(--md-sys-color-primary)] text-white hover:opacity-95',
      },
    },
  },

  typography: {
    display: 'text-[28px] leading-[1.2] font-bold tracking-tight',
    h1: 'text-[22px] leading-[1.25] font-bold tracking-tight',
    h2: 'text-[18px] leading-[1.3] font-semibold tracking-tight',
    h3: 'text-[15px] leading-[1.4] font-semibold',
    bodyLarge: 'text-[15px] leading-[1.55] font-normal',
    body: 'text-[14px] leading-[1.45] font-normal',
    muted: 'text-[13px] leading-[1.45] font-normal text-[var(--md-sys-color-on-surface-variant)]',
    label: 'text-[14px] leading-[1.4] font-semibold',
    caption: 'text-[12px] leading-[1.35] font-medium',
  },

  radius: {
    none: 'rounded-none',
    xs: 'rounded',
    sm: 'rounded-lg',
    md: 'rounded-xl',
    lg: 'rounded-2xl',
    xl: 'rounded-2xl',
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
    chrome: 'bg-[var(--md-sys-color-surface)]/96 backdrop-blur-md border-b border-[var(--lg-border)]',
    elevated: 'bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]',
    dropdown: 'bg-[var(--lg-bg-strong)] border border-[var(--lg-border)] shadow-lg',
    modal: 'bg-[var(--lg-bg-strong)] border border-[var(--lg-border)] shadow-xl',
    card: 'bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)]',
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
    smooth: 'transition-all duration-250 ease-out',
    spring: 'transition-all duration-250 ease-out',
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
