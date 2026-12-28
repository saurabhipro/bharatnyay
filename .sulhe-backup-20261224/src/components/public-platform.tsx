"use client";

import { useEffect, useState } from "react";
import { SEED_PLATFORMS, settlePlatforms, type Platform } from "@/data/platforms";
import { applySiteFonts, applySiteTheme, SITE_FONT_KEY, SITE_THEME_EVENT, SITE_THEME_KEY } from "@/lib/themes";

const DESK = "sulh-desk-v2";
const PUBLIC = "sulh-public-platform";
const EVENT = "sulh-platform";

const SULH = SEED_PLATFORMS.find((item) => item.id === "sulh") ?? SEED_PLATFORMS[0];

function storedPlatforms(): Platform[] {
  try {
    const raw = localStorage.getItem(DESK);
    if (!raw) return SEED_PLATFORMS;
    const saved = JSON.parse(raw) as { platforms?: Platform[] };
    return settlePlatforms(saved.platforms);
  } catch {
    return SEED_PLATFORMS;
  }
}

function storedId() {
  try {
    const raw = localStorage.getItem(DESK);
    if (raw) {
      const saved = JSON.parse(raw) as { prefs?: { platformId?: string } };
      return saved.prefs?.platformId || "bharatnyay";
    }
  } catch {
    /* use the public choice */
  }
  return localStorage.getItem(PUBLIC) || "sulh";
}

export function readPublicPlatform() {
  const platforms = storedPlatforms();
  const platform = platforms.find((item) => item.id === storedId()) ?? SULH;
  return { platform, platforms };
}

export function writePublicPlatform(id: string) {
  localStorage.setItem(PUBLIC, id);
  try {
    const raw = localStorage.getItem(DESK);
    if (raw) {
      const saved = JSON.parse(raw) as { prefs?: { platformId?: string; tenantId?: string } };
      const tenantId = saved.prefs?.tenantId;
      saved.prefs = { ...(saved.prefs ?? {}), platformId: id };
      if (tenantId) {
        const tenants = (saved as { tenants?: { id?: string; platformId?: string }[] }).tenants ?? [];
        const open = tenants.find((item) => item.id === tenantId);
        if (open && (open.platformId || "bharatnyay") !== id) saved.prefs.tenantId = "";
      }
      localStorage.setItem(DESK, JSON.stringify(saved));
    }
  } catch {
    /* the public choice still stands */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function usePublicPlatform() {
  const [live, setLive] = useState<{ platform: Platform; platforms: Platform[] } | null>(null);

  useEffect(() => {
    const apply = () => {
      const next = readPublicPlatform();
      setLive(next);
      const theme = next.platform.theme === "hdfc" ? "navy" : next.platform.theme;
      applySiteTheme(theme);
      applySiteFonts(next.platform.fonts);
      localStorage.setItem(SITE_THEME_KEY, theme);
      localStorage.setItem(SITE_FONT_KEY, JSON.stringify(next.platform.fonts));
      window.dispatchEvent(new Event(SITE_THEME_EVENT));
    };
    apply();
    window.addEventListener(EVENT, apply);
    window.addEventListener("storage", apply);
    return () => {
      window.removeEventListener(EVENT, apply);
      window.removeEventListener("storage", apply);
    };
  }, []);

  return {
    platform: live?.platform ?? SULH,
    platforms: live?.platforms ?? SEED_PLATFORMS,
    ready: live !== null,
    setPlatform: writePublicPlatform,
  };
}
