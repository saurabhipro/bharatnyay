import { BRAND_LATIN } from "@/lib/brand";
import { SULHE } from "@/lib/site";
import type { Metadata } from "next";
import { Cairo, IBM_Plex_Sans, IBM_Plex_Sans_Arabic, Inter, Manrope, Noto_Naskh_Arabic, Plus_Jakarta_Sans, Source_Serif_4, Tajawal } from "next/font/google";
import Script from "next/script";
import { SiteTheme } from "@/components/SiteTheme";
import { THEME_META, themeBootScript } from "@/lib/themes";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
});

const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["500", "600", "700"],
  variable: "--font-naskh",
});

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", preload: false });
const plex = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-plex", preload: false });
const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope", preload: false });
const sourceSerif = Source_Serif_4({ subsets: ["latin", "latin-ext"], variable: "--font-source-serif", preload: false });
const cairo = Cairo({ subsets: ["arabic"], variable: "--font-cairo", preload: false });
const tajawal = Tajawal({ subsets: ["arabic"], weight: ["400", "500", "700"], variable: "--font-tajawal", preload: false });

const fontVariables = [jakarta, arabic, naskh, inter, plex, manrope, sourceSerif, cairo, tajawal].map((font) => font.variable).join(" ");

export const metadata: Metadata = {
  title: {
    default: BRAND_LATIN,
    template: `%s · ${BRAND_LATIN}`,
  },
  description: SULHE ? "The Sulhe workspace." : "Online dispute resolution in India.",
  ...(SULHE ? { robots: { index: false } } : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fontVariables} h-full antialiased`}
      style={SULHE ? (Object.fromEntries(Object.entries(THEME_META.emerald.site).map(([k, v]) => [`--${k}`, v])) as React.CSSProperties) : undefined}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <Script id="theme-boot" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
        <SiteTheme />
        {children}
      </body>
    </html>
  );
}
