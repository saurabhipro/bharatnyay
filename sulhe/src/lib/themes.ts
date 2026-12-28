import { SULHE } from "@/lib/site";
export const THEMES = ["hdfc", "navy", "emerald", "royal", "slate", "burgundy", "sand", "daylight"] as const;
export type ThemeKey = (typeof THEMES)[number];

type SitePalette = {
  parchment: string;
  "parchment-deep": string;
  sand: string;
  heading: string;
  bronze: string;
  ink: string;
  muted: string;
  line: string;
  palm: string;
  "palm-dark": string;
  card: string;
  clay: string;
  selection: string;
  tint: string;
};

export type ThemeMeta = {
  en: string;
  ar: string;
  bar: string;
  accent: string;
  barAccent: string;
  light?: boolean;
  site: SitePalette;
};

/** Sulhe's own colours, from its website: deep creek teal, sand and lamp amber. */
const GULF: ThemeMeta = {
  en: "Creek",
  ar: "الخور",
  bar: "#0b3f47",
  accent: "#0f7075",
  barAccent: "#f2a53a",
  site: { parchment: "#fbf4ea", "parchment-deep": "#f4e9da", sand: "#f2c98c", heading: "#0b3f47", bronze: "#0c5c64", ink: "#12333a", muted: "#4f686d", line: "#e2d6c4", palm: "#0f7075", "palm-dark": "#0b545b", card: "#fffdf9", clay: "#a63d2a", selection: "#f7dcb0", tint: "#8fb0b1" },
};

export const THEME_META: Record<ThemeKey, ThemeMeta> = {
  hdfc: {
    en: "HDB",
    ar: "HDB",
    bar: "#004B8E",
    accent: "#E11F26",
    barAccent: "#C8ECFC",
    site: {
      parchment: "#f3f8fc",
      "parchment-deep": "#e4f2fb",
      sand: "#c8ecfc",
      heading: "#004B8E",
      bronze: "#00356a",
      ink: "#1c2836",
      muted: "#5c6b7a",
      line: "#d3e4f2",
      palm: "#004B8E",
      "palm-dark": "#00356a",
      card: "#ffffff",
      clay: "#E11F26",
      selection: "#d7eefb",
      tint: "#7aa3c4",
    },
  },
  navy: {
    en: "Navy",
    ar: "كحلي",
    bar: "#0b1f3a",
    accent: "#1e40af",
    barAccent: "#93b4ff",
    site: {
      parchment: "#f4f6fa",
      "parchment-deep": "#eaeef5",
      sand: "#d8dfeb",
      heading: "#1e3a8a",
      bronze: "#1e3a6e",
      ink: "#1f2937",
      muted: "#5b6475",
      line: "#dbe2ee",
      palm: "#1e40af",
      "palm-dark": "#1e3a8a",
      card: "#ffffff",
      clay: "#9f1239",
      selection: "#cfdcf5",
      tint: "#8d96a8",
    },
  },
  emerald: SULHE ? GULF : {
    en: "Emerald",
    ar: "زمردي",
    bar: "#052e2b",
    accent: "#0f766e",
    barAccent: "#5eead4",
    site: {
      parchment: "#f2f7f5",
      "parchment-deep": "#e6f0ec",
      sand: "#cfe3db",
      heading: "#0f5e57",
      bronze: "#115e59",
      ink: "#1c2b28",
      muted: "#56665f",
      line: "#d5e6df",
      palm: "#0f766e",
      "palm-dark": "#115e59",
      card: "#fcfffe",
      clay: "#9f1239",
      selection: "#c6e6dc",
      tint: "#8aa39d",
    },
  },
  royal: {
    en: "Royal",
    ar: "ملكي",
    bar: "#1e1b4b",
    accent: "#6d28d9",
    barAccent: "#c4b5fd",
    site: {
      parchment: "#f6f5fb",
      "parchment-deep": "#edeaf7",
      sand: "#dcd6f0",
      heading: "#5b21b6",
      bronze: "#4c1d95",
      ink: "#262335",
      muted: "#635e75",
      line: "#e2ddf2",
      palm: "#6d28d9",
      "palm-dark": "#5b21b6",
      card: "#ffffff",
      clay: "#9f1239",
      selection: "#ddd3f6",
      tint: "#9a94ad",
    },
  },
  slate: {
    en: "Graphite",
    ar: "رمادي",
    bar: "#111827",
    accent: "#334155",
    barAccent: "#cbd5e1",
    site: {
      parchment: "#f5f6f7",
      "parchment-deep": "#eceef0",
      sand: "#d9dde2",
      heading: "#1f2937",
      bronze: "#334155",
      ink: "#1f2937",
      muted: "#5f6672",
      line: "#e1e4e8",
      palm: "#334155",
      "palm-dark": "#1e293b",
      card: "#ffffff",
      clay: "#9f1239",
      selection: "#d9dee6",
      tint: "#9ca0a6",
    },
  },
  burgundy: {
    en: "Burgundy",
    ar: "عنابي",
    bar: "#3b0a18",
    accent: "#be123c",
    barAccent: "#fda4af",
    site: {
      parchment: "#faf5f5",
      "parchment-deep": "#f3e9ea",
      sand: "#e9d3d6",
      heading: "#881337",
      bronze: "#7f1d1d",
      ink: "#34262a",
      muted: "#6e5f63",
      line: "#eddcdf",
      palm: "#be123c",
      "palm-dark": "#9f1239",
      card: "#fffdfd",
      clay: "#7f1d1d",
      selection: "#f3cfd6",
      tint: "#ab9298",
    },
  },
  sand: {
    en: "Desert gold",
    ar: "ذهبي",
    bar: "#2b2116",
    accent: "#a16207",
    barAccent: "#fcd34d",
    site: {
      parchment: "#f7f2ea",
      "parchment-deep": "#f3ebdf",
      sand: "#e7dccb",
      heading: "#8f5e32",
      bronze: "#7a542e",
      ink: "#3c342c",
      muted: "#6f675e",
      line: "#e5d8c6",
      palm: "#1b7a45",
      "palm-dark": "#145c38",
      card: "#fffdf8",
      clay: "#8c3a32",
      selection: "#ead9c2",
      tint: "#b9a58c",
    },
  },
  daylight: {
    en: "Daylight",
    ar: "نهاري",
    bar: "#ffffff",
    accent: "#1e40af",
    barAccent: "#1e40af",
    light: true,
    site: {
      parchment: "#fafbfc",
      "parchment-deep": "#f1f4f8",
      sand: "#e2e8f0",
      heading: "#1e40af",
      bronze: "#1e3a8a",
      ink: "#1f2937",
      muted: "#5b6475",
      line: "#e5e9f0",
      palm: "#2563eb",
      "palm-dark": "#1d4ed8",
      card: "#ffffff",
      clay: "#b91c1c",
      selection: "#d6e2fb",
      tint: "#919cb0",
    },
  },
};

export const FONTS = {
  jakarta: { label: "Plus Jakarta Sans", css: "var(--font-jakarta)", serif: false },
  inter: { label: "Inter", css: "var(--font-inter)", serif: false },
  plex: { label: "IBM Plex Sans", css: "var(--font-plex)", serif: false },
  manrope: { label: "Manrope", css: "var(--font-manrope)", serif: false },
  sourceSerif: { label: "Source Serif", css: "var(--font-source-serif)", serif: true },
} as const;
export type FontKey = keyof typeof FONTS;

export const ARABIC_FONTS = {
  plexArabic: { label: "IBM Plex Sans Arabic", css: "var(--font-arabic)", display: "var(--font-naskh)" },
  cairo: { label: "Cairo", css: "var(--font-cairo)", display: "var(--font-cairo)" },
  tajawal: { label: "Tajawal", css: "var(--font-tajawal)", display: "var(--font-tajawal)" },
  naskh: { label: "Noto Naskh Arabic", css: "var(--font-naskh)", display: "var(--font-naskh)" },
} as const;
export type ArabicFontKey = keyof typeof ARABIC_FONTS;

export type FontChoice = { ui: FontKey; ar: ArabicFontKey };
export const DEFAULT_FONTS: FontChoice = { ui: "jakarta", ar: "plexArabic" };

export const SITE_FONT_KEY = SULHE ? "sulhe-site-font" : "sulh-site-font";

function fontVars(choice: FontChoice) {
  const ui = FONTS[choice.ui] ?? FONTS.jakarta;
  const ar = ARABIC_FONTS[choice.ar] ?? ARABIC_FONTS.plexArabic;
  return { "--font-ui": ui.css, "--font-ui-ar": ar.css, "--font-ui-ar-display": ar.display };
}

export function readFonts(raw: string | null): FontChoice {
  try {
    const value = JSON.parse(raw ?? "") as Partial<FontChoice>;
    return {
      ui: value.ui && value.ui in FONTS ? value.ui : DEFAULT_FONTS.ui,
      ar: value.ar && value.ar in ARABIC_FONTS ? value.ar : DEFAULT_FONTS.ar,
    };
  } catch {
    return DEFAULT_FONTS;
  }
}

export function applySiteFonts(choice: FontChoice) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(fontVars(choice))) root.style.setProperty(name, value);
}

export const SITE_THEME_KEY = SULHE ? "sulhe-site-theme" : "sulh-site-theme";
export const SITE_THEME_EVENT = "sulh-theme-change";

export function isTheme(value: unknown): value is ThemeKey {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

export function applySiteTheme(theme: ThemeKey) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(THEME_META[theme].site)) {
    root.style.setProperty(`--${name}`, value);
  }
  root.dataset.theme = theme;
}

// Runs before first paint so the public site never flashes the default palette.
export function themeBootScript() {
  const palettes = Object.fromEntries(THEMES.map((key) => [key, THEME_META[key].site]));
  const ui = Object.fromEntries(Object.entries(FONTS).map(([key, font]) => [key, font.css]));
  const ar = Object.fromEntries(Object.entries(ARABIC_FONTS).map(([key, font]) => [key, [font.css, font.display]]));
  return `(function(){var r=document.documentElement;try{var p=${JSON.stringify(palettes)};var t=localStorage.getItem(${JSON.stringify(
    SITE_THEME_KEY,
  )});var v=p[t];if(v){for(var k in v)r.style.setProperty("--"+k,v[k]);r.dataset.theme=t;}}catch(e){}try{var f=JSON.parse(localStorage.getItem(${JSON.stringify(
    SITE_FONT_KEY,
  )})||"{}");var u=${JSON.stringify(ui)}[f.ui];if(u)r.style.setProperty("--font-ui",u);var a=${JSON.stringify(ar)}[f.ar];if(a){r.style.setProperty("--font-ui-ar",a[0]);r.style.setProperty("--font-ui-ar-display",a[1]);}}catch(e){}})();`;
}
