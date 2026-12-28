"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { siteTheme, writeLiveCookie, type CmsPage } from "@/data/cms";
import { SEED_PLATFORMS, settlePlatforms, type Platform } from "@/data/platforms";
import { SiteBlocks, pageHref } from "@/components/site-blocks";
import type { Locale } from "@/lib/paths";
import "./public-site.css";

function stored(id: string): Platform {
  const seed = SEED_PLATFORMS.find((item) => item.id === id) ?? SEED_PLATFORMS[0];
  try {
    const raw = localStorage.getItem("sulh-desk-v2");
    if (!raw) return seed;
    const saved = JSON.parse(raw) as { platforms?: Platform[] };
    return settlePlatforms(saved.platforms).find((item) => item.id === id) ?? seed;
  } catch {
    return seed;
  }
}

function line(locale: Locale, en: string, ar: string) {
  return locale === "ar" && ar.trim() ? ar : en;
}

export function PublicSite({
  platformId,
  locale,
  slug,
  preview,
  serverLive,
}: {
  platformId: string;
  locale: Locale;
  slug: string;
  preview: boolean;
  serverLive: string;
}) {
  const seed = SEED_PLATFORMS.find((item) => item.id === platformId) ?? SEED_PLATFORMS[0];
  const [platform, setPlatform] = useState(seed);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const next = stored(platformId);
    setPlatform(next);
    setReady(true);
    if (next.live) writeLiveCookie(next.id);
  }, [platformId]);

  const live = ready ? platform.live : serverLive === platformId;
  const theme = siteTheme(platform.website.theme);
  const style = {
    "--p-bg": theme.bg,
    "--p-heading": theme.heading,
    "--p-accent": theme.accent,
    "--p-ink": theme.ink,
    "--p-muted": theme.muted,
    "--p-line": theme.line,
    "--p-soft": theme.soft,
  } as CSSProperties;
  const name = line(locale, platform.name, platform.nameAr);
  const pages = platform.website.pages.filter((page) => page.published);
  const menu = platform.website.menu.map((id) => pages.find((page) => page.id === id)).filter((page): page is CmsPage => Boolean(page));
  const current = pages.find((page) => page.slug === slug) ?? null;
  const other = locale === "en" ? "ar" : "en";
  const langHref = `/${platformId}/${other}${slug ? `/${slug}` : ""}${preview ? "?preview=1" : ""}`;

  return (
    <div className="pub" style={style} dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
      <header className="pub-bar">
        <Link href={pageHref(platformId, locale, pages[0] ?? { id: "home", slug: "", title: "", titleAr: "", published: true, blocks: [] }, preview)} className="pub-brand">
          {platform.logo ? <img src={platform.logo} alt="" /> : <span className="pub-mark">{name.slice(0, 1)}</span>}
          <span>
            <b>{name}</b>
            <small>{line(locale, platform.website.tagline, platform.website.taglineAr)}</small>
          </span>
        </Link>
        <nav className="pub-nav">
          {menu.map((page) => (
            <Link key={page.id} href={pageHref(platformId, locale, page, preview)} data-on={page.slug === slug}>
              {line(locale, page.title, page.titleAr)}
            </Link>
          ))}
        </nav>
        <div className="pub-tools">
          <Link href={langHref}>{locale === "ar" ? "English" : "العربية"}</Link>
          <Link className="pub-sign" href={`/${locale}/signin`}>{locale === "ar" ? "دخول" : "Sign in"}</Link>
        </div>
      </header>
      {!live && !preview ? (
        <div className="pub-off pub-wrap">
          <div>
            <h1>{name}</h1>
            <p>{locale === "ar" ? "هذا الموقع غير منشور للعرض. الموقع المنشور هو العنوان الرئيسي." : "This website is not the live demo. Open it with Preview from the website builder."}</p>
          </div>
        </div>
      ) : current ? (
        <SiteBlocks blocks={current.blocks} locale={locale} platformId={platformId} preview={preview} banner={theme.banner} />
      ) : (
        <div className="pub-off pub-wrap">
          <h1>{locale === "ar" ? "الصفحة غير موجودة" : "This page is not on the site"}</h1>
        </div>
      )}
      <footer className="pub-wrap pub-foot">
        <b>{name}</b>
        <span>{line(locale, platform.website.tagline, platform.website.taglineAr)}</span>
      </footer>
    </div>
  );
}
