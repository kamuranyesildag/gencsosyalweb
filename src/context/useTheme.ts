import { create } from "zustand";

export type ThemeMode = "light" | "dark" | "system";
export type ThemePalette =
  | "cobalt"
  | "emerald"
  | "indigo"
  | "amber"
  | "crimson"
  | "monochrome";
export type SurfaceStyle = "glass" | "minimal" | "elevated";
export type BackdropIntensity = "off" | "calm" | "vivid";

export const BACKDROP_INTENSITIES: {
  id: BackdropIntensity;
  name: string;
  description: string;
}[] = [
  {
    id: "off",
    name: "Saf Yüzey (Hızlı)",
    description: "Cam efekti kapalı, maksimum performans ve pil tasarrufu",
  },
  {
    id: "calm",
    name: "Seçici Liquid Glass",
    description: "Üst/alt bar, FAB ve öne çıkan alanlarda ölçülü cam efekti (Önerilen)",
  },
  {
    id: "vivid",
    name: "Net Kontrast",
    description: "Seçici cam efekti ve daha belirgin kenarlık ayrımı",
  },
];

export interface ThemePaletteMeta {
  id: ThemePalette;
  name: string;
  tagline: string;
  lightSwatch: { bg: string; card: string; primary: string; accent: string };
  darkSwatch: { bg: string; card: string; primary: string; accent: string };
}

export const THEME_PALETTES: ThemePaletteMeta[] = [
  {
    id: "cobalt",
    name: "Nova Mavi",
    tagline: "Derin lacivert (#101827) zemin, Nova Blue (#3478F6) ve Turkuaz vurgu (Varsayılan)",
    lightSwatch: { bg: "#f6f8fc", card: "#ffffff", primary: "#3478f6", accent: "#35c6d8" },
    darkSwatch: { bg: "#101827", card: "#141922", primary: "#3478f6", accent: "#35c6d8" },
  },
  {
    id: "emerald",
    name: "Nane & Zümrüt",
    tagline: "Koyu yüzey ve canlı nane-zümrüt vurgu",
    lightSwatch: { bg: "#f6f8fc", card: "#ffffff", primary: "#10b981", accent: "#14b8a6" },
    darkSwatch: { bg: "#101827", card: "#141922", primary: "#4ade80", accent: "#5eead4" },
  },
  {
    id: "indigo",
    name: "Derin İndigo",
    tagline: "Derin zemin ve rafine indigo vurgu",
    lightSwatch: { bg: "#f6f8fc", card: "#ffffff", primary: "#4f46e5", accent: "#818cf8" },
    darkSwatch: { bg: "#101827", card: "#141922", primary: "#818cf8", accent: "#a78bfa" },
  },
  {
    id: "amber",
    name: "Kehribar",
    tagline: "Derin zemin ve sıcak kehribar vurgu",
    lightSwatch: { bg: "#f6f8fc", card: "#ffffff", primary: "#d97706", accent: "#fbbf24" },
    darkSwatch: { bg: "#101827", card: "#141922", primary: "#fbbf24", accent: "#fde047" },
  },
  {
    id: "crimson",
    name: "Mercan & Yakut",
    tagline: "Derin zemin ve keskin yakut vurgu",
    lightSwatch: { bg: "#f6f8fc", card: "#ffffff", primary: "#e11d48", accent: "#fb7185" },
    darkSwatch: { bg: "#101827", card: "#141922", primary: "#fb7185", accent: "#f43f5e" },
  },
  {
    id: "monochrome",
    name: "Saf Monokrom",
    tagline: "Yüksek kontrastlı yalın siyah-beyaz vurgu",
    lightSwatch: { bg: "#f6f8fc", card: "#ffffff", primary: "#0f172a", accent: "#526074" },
    darkSwatch: { bg: "#101827", card: "#141922", primary: "#f5f7fa", accent: "#a3adbc" },
  },
];

export const SURFACE_STYLES: {
  id: SurfaceStyle;
  name: string;
  description: string;
}[] = [
  {
    id: "glass",
    name: "Seçici Liquid Glass",
    description: "Temiz #141922 / #FFFFFF kartlar ve seçici cam navigasyon (Önerilen)",
  },
  {
    id: "minimal",
    name: "Saf Çizgisel",
    description: "Sıfır dolgu, yalnızca ince ayraçlarla ayrılmış akış",
  },
  {
    id: "elevated",
    name: "Katmanlı Kart",
    description: "#1B2330 / #EDF2F9 belirgin kart ve hap ayrımı",
  },
];

const VALID_PALETTES = new Set<ThemePalette>(THEME_PALETTES.map((p) => p.id));
const VALID_SURFACES = new Set<SurfaceStyle>(["glass", "minimal", "elevated"]);
const VALID_BACKDROPS = new Set<BackdropIntensity>(["off", "calm", "vivid"]);

interface ThemeState {
  theme: ThemeMode;
  actualTheme: "light" | "dark";
  palette: ThemePalette;
  surface: SurfaceStyle;
  backdropIntensity: BackdropIntensity;
  reducedMotion: boolean;
  isStudioOpen: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setPalette: (palette: ThemePalette) => void;
  setSurface: (surface: SurfaceStyle) => void;
  setBackdropIntensity: (intensity: BackdropIntensity) => void;
  setReducedMotion: (reduced: boolean) => void;
  openThemeStudio: () => void;
  closeThemeStudio: () => void;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === "undefined") return "dark";
  const saved = localStorage.getItem("gencsosyal_theme") || localStorage.getItem("theme");
  if (saved === "light" || saved === "dark" || saved === "system") {
    return saved;
  }
  return "dark";
};

const getInitialPalette = (): ThemePalette => {
  if (typeof window === "undefined") return "cobalt";
  try {
    const migrated = localStorage.getItem("gencsosyal_nova_palette_v1");
    const saved = localStorage.getItem("gencsosyal_palette") as ThemePalette | null;
    if (!migrated) {
      localStorage.setItem("gencsosyal_nova_palette_v1", "1");
      if (!saved || saved === "emerald") {
        localStorage.setItem("gencsosyal_palette", "cobalt");
        return "cobalt";
      }
    }
    if (saved && VALID_PALETTES.has(saved)) return saved;
  } catch {
    // ignore storage failures
  }
  return "cobalt";
};

const getInitialSurface = (): SurfaceStyle => {
  if (typeof window === "undefined") return "glass";
  const saved = localStorage.getItem("gencsosyal_surface") as SurfaceStyle | null;
  if (saved && VALID_SURFACES.has(saved)) return saved;
  return "glass";
};

const getInitialReducedMotion = (): boolean => {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("gencsosyal_reduced_motion") === "true";
};

const getInitialBackdropIntensity = (): BackdropIntensity => {
  if (typeof window === "undefined") return "calm";
  const saved = localStorage.getItem("gencsosyal_backdrop_intensity") as BackdropIntensity | null;
  if (saved && VALID_BACKDROPS.has(saved)) return saved;
  return "calm";
};

const isSaveDataEnabled = (): boolean => {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(conn?.saveData);
};

const resolveActualTheme = (theme: ThemeMode): "light" | "dark" => {
  if (theme === "system") {
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  }
  return theme;
};

const applyThemeToDOM = (
  actual: "light" | "dark",
  palette: ThemePalette,
  surface: SurfaceStyle,
  reducedMotion: boolean,
  backdropIntensity: BackdropIntensity = "calm"
) => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (actual === "dark") {
    root.classList.add("dark");
    root.setAttribute("data-theme", "dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.setAttribute("data-theme", "light");
    root.style.colorScheme = "light";
  }
  root.setAttribute("data-palette", palette);
  root.setAttribute("data-surface", surface);
  const effectiveBackdrop: BackdropIntensity =
    reducedMotion || isSaveDataEnabled() ? "off" : backdropIntensity;
  root.setAttribute("data-backdrop", effectiveBackdrop);
  if (reducedMotion) {
    root.setAttribute("data-motion", "reduced");
  } else {
    root.removeAttribute("data-motion");
  }

  // Keep mobile browser address bar color synced with active theme canvas
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const meta = THEME_PALETTES.find((p) => p.id === palette);
    if (meta) {
      metaTheme.setAttribute(
        "content",
        actual === "dark" ? meta.darkSwatch.bg : meta.lightSwatch.bg
      );
    }
  }
};

export const useThemeStore = create<ThemeState>((set, get) => {
  const initialTheme = getInitialTheme();
  const initialActual = resolveActualTheme(initialTheme);
  const initialPalette = getInitialPalette();
  const initialSurface = getInitialSurface();
  const initialReducedMotion = getInitialReducedMotion();
  const initialBackdropIntensity = getInitialBackdropIntensity();

  applyThemeToDOM(
    initialActual,
    initialPalette,
    initialSurface,
    initialReducedMotion,
    initialBackdropIntensity
  );

  if (typeof window !== "undefined" && window.matchMedia) {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", (e) => {
      const state = get();
      if (state.theme === "system") {
        const newActual = e.matches ? "dark" : "light";
        set({ actualTheme: newActual });
        applyThemeToDOM(
          newActual,
          state.palette,
          state.surface,
          state.reducedMotion,
          state.backdropIntensity
        );
      }
    });
  }

  return {
    theme: initialTheme,
    actualTheme: initialActual,
    palette: initialPalette,
    surface: initialSurface,
    backdropIntensity: initialBackdropIntensity,
    reducedMotion: initialReducedMotion,
    isStudioOpen: false,
    setTheme: (newTheme: ThemeMode) => {
      const state = get();
      const newActual = resolveActualTheme(newTheme);
      try {
        localStorage.setItem("theme", newTheme);
        localStorage.setItem("gencsosyal_theme", newTheme);
      } catch {
        // ignore
      }
      applyThemeToDOM(
        newActual,
        state.palette,
        state.surface,
        state.reducedMotion,
        state.backdropIntensity
      );
      set({ theme: newTheme, actualTheme: newActual });
    },
    toggleTheme: () => {
      const currentActual = get().actualTheme;
      const nextTheme: ThemeMode = currentActual === "dark" ? "light" : "dark";
      get().setTheme(nextTheme);
    },
    setPalette: (newPalette: ThemePalette) => {
      if (!VALID_PALETTES.has(newPalette)) return;
      const state = get();
      try {
        localStorage.setItem("gencsosyal_palette", newPalette);
      } catch {
        // ignore
      }
      applyThemeToDOM(
        state.actualTheme,
        newPalette,
        state.surface,
        state.reducedMotion,
        state.backdropIntensity
      );
      set({ palette: newPalette });
    },
    setSurface: (newSurface: SurfaceStyle) => {
      if (!VALID_SURFACES.has(newSurface)) return;
      const state = get();
      try {
        localStorage.setItem("gencsosyal_surface", newSurface);
      } catch {
        // ignore
      }
      applyThemeToDOM(
        state.actualTheme,
        state.palette,
        newSurface,
        state.reducedMotion,
        state.backdropIntensity
      );
      set({ surface: newSurface });
    },
    setBackdropIntensity: (intensity: BackdropIntensity) => {
      if (!VALID_BACKDROPS.has(intensity)) return;
      const state = get();
      try {
        localStorage.setItem("gencsosyal_backdrop_intensity", intensity);
      } catch {
        // ignore
      }
      applyThemeToDOM(
        state.actualTheme,
        state.palette,
        state.surface,
        state.reducedMotion,
        intensity
      );
      set({ backdropIntensity: intensity });
    },
    setReducedMotion: (reduced: boolean) => {
      const state = get();
      try {
        localStorage.setItem("gencsosyal_reduced_motion", String(reduced));
      } catch {
        // ignore
      }
      applyThemeToDOM(
        state.actualTheme,
        state.palette,
        state.surface,
        reduced,
        state.backdropIntensity
      );
      set({ reducedMotion: reduced });
    },
    openThemeStudio: () => set({ isStudioOpen: true }),
    closeThemeStudio: () => set({ isStudioOpen: false }),
  };
});
