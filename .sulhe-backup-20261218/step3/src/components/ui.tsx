import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND_AR, BRAND_LATIN } from "@/lib/brand";
import { localePath, type Locale } from "@/lib/paths";

export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-6xl px-5 sm:px-8 ${className}`}>{children}</div>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-sm text-bronze">
      <span className="h-px w-8 bg-bronze/80" aria-hidden />
      <span>{children}</span>
      <span className="h-px w-8 bg-bronze/80" aria-hidden />
    </div>
  );
}

export function SectionHeading({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede?: string;
}) {
  return (
    <div className="max-w-2xl">
      <Kicker>{kicker}</Kicker>
      <h2 className="font-display mt-4 text-3xl leading-tight text-heading sm:text-4xl">{title}</h2>
      {lede ? <p className="mt-4 text-lg leading-relaxed text-muted">{lede}</p> : null}
    </div>
  );
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 rtl:-scale-x-100 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LocaleLink({
  locale,
  href,
  className,
  children,
}: {
  locale: Locale;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={localePath(locale, href)} className={className}>
      {children}
    </Link>
  );
}

export function PageHeader({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede?: string;
}) {
  return (
    <section className="scene-section relative overflow-hidden border-b border-line">
      <Container className="relative z-10 py-14 sm:py-20">
        <div className="max-w-2xl">
          <Kicker>{kicker}</Kicker>
          <h1 className="font-display mt-5 text-4xl leading-[1.15] text-heading sm:text-5xl">{title}</h1>
          {lede ? <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{lede}</p> : null}
        </div>
      </Container>
      <SkylineScene />
      <div aria-hidden className="hero-tint pointer-events-none absolute inset-0" />
    </section>
  );
}

export function SkylineScene() {
  return (
    <div aria-hidden className="scene pointer-events-none">
      <img src="/skyline.jpg" alt="" className="block h-auto w-full" />
      <div className="scene-water" />
      <div className="scene-gulls">
        <svg viewBox="0 0 60 20">
          <path d="M2 10 Q8 3 14 10 Q20 3 26 10" />
          <path d="M34 6 Q38 1 42 6 Q46 1 50 6" />
        </svg>
      </div>
    </div>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span dir="ltr" className={`wordmark ${className}`}>
      <span lang="ar" className="wordmark-ar">
        {BRAND_AR}
      </span>{" "}
      <span className="wordmark-latin">({BRAND_LATIN})</span>
    </span>
  );
}
