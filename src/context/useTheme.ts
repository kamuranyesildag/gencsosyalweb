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
    name: "Kobalt Stüdyo",
    tagline: "V90 imza mavisi ve ferah nötr yüzeyler",
    lightSwatch: { bg: "#f4f6fb", card: "#ffffff", primary: "#1d4ed8", accent: "#0ea5e9" },
    darkSwatch: { bg: "#080b12", card: "#101624", primary: "#3b82f6", accent: "#38bdf8" },
  },
  {
    id: "emerald",
    name: "Zümrüt Orman",
    tagline: "Botanik dinginlik ve modern koyu yeşil tonlar",
    lightSwatch: { bg: "#f3f7f5", card: "#ffffff", primary: "#047857", accent: "#10b981" },
    darkSwatch: { bg: "#070d0a", card: "#0e1712", primary: "#10b981", accent: "#34d399" },
  },
  {
    id: "indigo",
    name: "Gece İndigo",
    tagline: "Yaratıcı stüdyo kontrastı ve derin morumsu lacivert",
    lightSwatch: { bg: "#f5f5fb", card: "#ffffff", primary: "#4338ca", accent: "#7c3aed" },
    darkSwatch: { bg: "#090914", card: "#121326", primary: "#818cf8", accent: "#a78bfa" },
  },
  {
    id: "amber",
    name: "Sıcak Kehribar",
    tagline: "Editoryal taş yüzeyi ve sıcak altın vurgular",
    lightSwatch: { bg: "#f8f6f1", card: "#fffefb", primary: "#b45309", accent: "#d97706" },
    darkSwatch: { bg: "#0d0b09", card: "#181410", primary: "#f59e0b", accent: "#fbbf24" },
  },
  {
    id: "crimson",
    name: "Yakut Editoryal",
    tagline: "Güçlü yakut kırmızısı ve rafine kadife kontrast",
    lightSwatch: { bg: "#f9f5f6", card: "#ffffff", primary: "#be123c", accent: "#f43f5e" },
    darkSwatch: { bg: "#0e080a", card: "#1a1014", primary: "#fb7185", accent: "#f43f5e" },
  },
  {
    id: "monochrome",
    name: "Grafit Monokrom",
    tagline: "Saf siyah-beyaz tipografi odaklı mimari tasarım",
    lightSwatch: { bg: "#f5f5f5", card: "#ffffff", primary: "#111111", accent: "#525252" },
    darkSwatch: { bg: "#080808", card: "#131313", primary: "#f5f5f5", accent: "#a3a3a3" },
  },
];

export const SURFACE_STYLES: {
  id: SurfaceStyle;
  name: string;
  description: string;
}[] = [
  {
    id: "glass",
    name: "V90 Cam",
    description: "Yarı saydam buzlu derinlik ve ince ışık kenarlığı",
  },
  {
    id: "minimal",
    name: "Düz Minimal",
    description: "Net 1px çerçeveler ve saf, sıfır gölgeli yüzeyler",
  },
  {
    id: "elevated",
    name: "Katmanlı",
    description: "Yumuşak yükseklik gölgeleriyle belirgin kart ayrımı",
  },
];

const VALID_PALETTES = new Set<ThemePalette>(THEME_PALETTES.map((p) => p.id));
const VALID_SURFACES = new Set<SurfaceStyle>(["glass", "minimal", "elevated"]);

interface ThemeState {
  theme: ThemeMode;
  actualTheme: "light" | "dark";
  palette: ThemePalette;
  surface: SurfaceStyle;
  reducedMotion: boolean;
  isStudioOpen: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setPalette: (palette: ThemePalette) => void;
  setSurface: (surface: SurfaceStyle) => void;
  setReducedMotion: (reduced: boolean) => void;
  openThemeStudio: () => void;
  closeThemeStudio: () => void;
}

const getInitialTheme = (): ThemeMode => {
  if (typeof window === "undefined") return "light";
  const saved = localStorage.getItem("gencsosyal_theme") || localStorage.getItem("theme");
  if (saved === "light" || saved === "dark" || saved === "system") {
    return saved;
  }
  return "light";
};

const getInitialPalette = (): ThemePalette => {
  if (typeof window === "undefined") return "cobalt";
  const saved = localStorage.getItem("gencsosyal_palette") as ThemePalette | null;
  if (saved && VALID_PALETTES.has(saved)) return saved;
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
  reducedMotion: boolean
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

  applyThemeToDOM(initialActual, initialPalette, initialSurface, initialReducedMotion);

  if (typeof window !== "undefined" && window.matchMedia) {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", (e) => {
      const state = get();
      if (state.theme === "system") {
        const newActual = e.matches ? "dark" : "light";
        set({ actualTheme: newActual });
        applyThemeToDOM(newActual, state.palette, state.surface, state.reducedMotion);
      }
    });
  }

  return {
    theme: initialTheme,
    actualTheme: initialActual,
    palette: initialPalette,
    surface: initialSurface,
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
      applyThemeToDOM(newActual, state.palette, state.surface, state.reducedMotion);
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
      applyThemeToDOM(state.actualTheme, newPalette, state.surface, state.reducedMotion);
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
      applyThemeToDOM(state.actualTheme, state.palette, newSurface, state.reducedMotion);
      set({ surface: newSurface });
    },
    setReducedMotion: (reduced: boolean) => {
      const state = get();
      try {
        localStorage.setItem("gencsosyal_reduced_motion", String(reduced));
      } catch {
        // ignore
      }
      applyThemeToDOM(state.actualTheme, state.palette, state.surface, reduced);
      set({ reducedMotion: reduced });
    },
    openThemeStudio: () => set({ isStudioOpen: true }),
    closeThemeStudio: () => set({ isStudioOpen: false }),
  };
});
