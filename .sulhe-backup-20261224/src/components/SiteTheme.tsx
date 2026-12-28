"use client";

import { useEffect } from "react";
import { applySiteFonts, applySiteTheme, isTheme, readFonts, SITE_FONT_KEY, SITE_THEME_EVENT, SITE_THEME_KEY } from "@/lib/themes";

export function SiteTheme() {
  useEffect(() => {
    const sync = () => {
      const theme = localStorage.getItem(SITE_THEME_KEY);
      if (isTheme(theme)) applySiteTheme(theme);
      applySiteFonts(readFonts(localStorage.getItem(SITE_FONT_KEY)));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SITE_THEME_KEY || event.key === SITE_FONT_KEY) sync();
    };
    sync();
    window.addEventListener(SITE_THEME_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SITE_THEME_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return null;
}
