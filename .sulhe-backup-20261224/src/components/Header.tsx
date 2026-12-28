"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/ui";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/content/en";
import { localePath, otherLocale, swapLocale, type Locale } from "@/lib/paths";

export function Header({ locale, t }: { locale: Locale; t: Dictionary }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  const q = query.trim().toLowerCase();
  const results = t.search.filter((item) =>
    q ? `${item.title} ${item.hint}`.toLowerCase().includes(q) : true,
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-parchment/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link href={localePath(locale, "/")} className="flex items-center gap-3">
          <Mark />
          <span>
            <Wordmark className="block text-[1.35rem] leading-none text-heading" />
            <span className="mt-1 block text-[11px] tracking-[0.16em] text-bronze/80">
              {t.brand.tagline}
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href={swapLocale(pathname, otherLocale(locale))}
            hrefLang={otherLocale(locale)}
            className="rounded-full px-3 py-2 text-sm font-medium text-bronze hover:bg-white/60"
          >
            {t.utility.languageName}
          </Link>
          <Link
            href={localePath(locale, "/how-it-works")}
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-bronze sm:inline-flex"
            aria-label={t.utility.help}
          >
            ?
          </Link>
          <div className="relative">
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-bronze"
              aria-label={t.utility.search}
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((value) => !value)}
            >
              <SearchIcon />
            </button>
            {searchOpen ? (
              <div className="absolute end-0 top-12 z-50 w-72 rounded-2xl border border-line bg-card p-3 shadow-lg">
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t.utility.searchPlaceholder}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none"
                  aria-label={t.utility.search}
                />
                <ul className="mt-2 max-h-64 overflow-auto">
                  {results.length === 0 ? (
                    <li className="px-2 py-3 text-sm text-muted">{t.utility.noResults}</li>
                  ) : (
                    results.slice(0, 8).map((item) => (
                      <li key={item.href}>
                        <Link
                          href={localePath(locale, item.href)}
                          className="block rounded-xl px-2 py-2 hover:bg-parchment"
                          onClick={() => setSearchOpen(false)}
                        >
                          <span className="block text-sm font-medium text-ink">{item.title}</span>
                          <span className="block text-xs text-muted">{item.hint}</span>
                        </Link>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ) : null}
          </div>
          <Link
            href={localePath(locale, "/signin")}
            className="hidden whitespace-nowrap rounded-full border border-bronze/30 bg-card px-4 py-2 text-sm font-medium text-bronze sm:inline-flex"
          >
            {t.utility.signIn}
          </Link>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-bronze lg:hidden"
            aria-label={open ? t.utility.close : t.utility.menu}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "×" : "☰"}
          </button>
        </div>
      </div>
      <div className="mx-auto hidden w-full max-w-6xl items-center gap-7 px-5 pb-3 sm:px-8 lg:flex">
        <Nav locale={locale} pathname={pathname} items={t.nav} />
      </div>
      {open ? (
        <div className="border-t border-line px-5 py-4 lg:hidden">
          <Nav locale={locale} pathname={pathname} items={t.nav} stacked />
          <Link
            href={localePath(locale, "/signin")}
            className="mt-4 inline-flex rounded-full border border-bronze/30 px-4 py-2 text-sm font-medium text-bronze"
          >
            {t.utility.signIn}
          </Link>
        </div>
      ) : null}
    </header>
  );
}

function Nav({
  locale,
  pathname,
  items,
  stacked = false,
}: {
  locale: Locale;
  pathname: string;
  items: Dictionary["nav"];
  stacked?: boolean;
}) {
  return (
    <nav className={stacked ? "flex flex-col gap-1" : "flex items-center gap-7"}>
      {items.map((item) => {
        const href = localePath(locale, item.href);
        const active = item.href === "/" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={item.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-2 py-2 text-sm ${
              active ? "font-semibold text-heading" : "text-bronze hover:text-heading"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden>
      <circle cx="24" cy="24" r="18" fill="none" className="stroke-heading" strokeWidth="1.2" />
      <path d="M12 30c4 7 20 7 24 0" fill="none" className="stroke-palm" strokeWidth="1.5" />
      <circle cx="24" cy="20" r="2.2" className="fill-heading" />
      <path d="M16 20h16" className="stroke-heading" strokeWidth="1.2" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" strokeLinecap="round" />
    </svg>
  );
}
