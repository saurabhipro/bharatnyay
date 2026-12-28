"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/content/en";
import { siteText } from "@/data/platforms";
import type { Locale } from "@/lib/paths";
import { usePublicPlatform } from "@/components/public-platform";
import { Arrow, Container, Kicker, LocaleLink, SkylineScene } from "@/components/ui";

// Ain Dubai drawn over /wheel-base.jpg (the same scene with the wheel erased), in its 1280×720 coordinates.
const HUB = { x: 893, y: 329 };
const RIM = 207;
const CAPSULES = 48;
const SPOKES = 64;

function WheelScene({ show }: { show: boolean }) {
  const around = (count: number, radius: number) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      // Rounded so server and client render identical attributes
      return {
        x: Math.round((HUB.x + radius * Math.cos(angle)) * 100) / 100,
        y: Math.round((HUB.y + radius * Math.sin(angle)) * 100) / 100,
      };
    });

  return (
    <div aria-hidden className="hero-alt hero-alt-scene pointer-events-none absolute" data-show={show || undefined}>
      <img src="/wheel-base.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-bottom" />
      <svg className="wheel absolute inset-0 h-full w-full" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMax slice">
        <g className="wheel-spin" style={{ transformOrigin: `${HUB.x}px ${HUB.y}px` }}>
          {around(SPOKES, RIM).map((p, i) => (
            <line key={i} x1={HUB.x} y1={HUB.y} x2={p.x} y2={p.y} className="wheel-spoke" />
          ))}
          <circle cx={HUB.x} cy={HUB.y} r={RIM} className="wheel-rim" />
          {around(CAPSULES, RIM + 8).map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={6.5} className="wheel-solid" />
          ))}
        </g>
        <path
          d={`M${HUB.x} ${HUB.y} L${HUB.x - 74} 573 M${HUB.x} ${HUB.y} L${HUB.x + 70} 573 M${HUB.x} ${HUB.y} L${HUB.x - 36} 560 M${HUB.x} ${HUB.y} L${HUB.x + 36} 560`}
          className="wheel-leg"
        />
        <circle cx={HUB.x} cy={HUB.y} r={15} className="wheel-solid" />
      </svg>
    </div>
  );
}

export function Hero({ locale, t }: { locale: Locale; t: Dictionary }) {
  const { platform, ready } = usePublicPlatform();
  const slides = t.hero.slides.map((slide, slideIndex) =>
    ready && slideIndex === 0
      ? { ...slide, title: siteText(platform.site, locale, "heroTitle") || slide.title, body: siteText(platform.site, locale, "heroBody") || slide.body }
      : slide,
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slide = slides[index];

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, 7000);
    return () => window.clearInterval(id);
  }, [paused, slides.length]);

  return (
    <section
      className="scene-section relative overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <SkylineScene />
      <img
        src="/palm.jpg"
        alt=""
        aria-hidden
        className="hero-alt hero-palm pointer-events-none absolute inset-0 h-full w-full object-cover"
        data-show={index === 1 || undefined}
      />
      <WheelScene show={index === 2} />
      <div aria-hidden className="hero-tint pointer-events-none absolute inset-0" />
      <Container className="relative z-10 flex min-h-[inherit] items-center py-16">
        <div key={slide.title} className="rise max-w-xl">
          <Kicker>{slide.kicker}</Kicker>
          <h1 className="font-display mt-6 text-4xl leading-[1.12] text-heading sm:text-5xl lg:text-[3.35rem]">
            {slide.title}
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">{slide.body}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
            <LocaleLink
              locale={locale}
              href={slide.href}
              className="inline-flex items-center gap-2 font-semibold text-palm hover:text-palm-dark"
            >
              {slide.cta}
              <Arrow />
            </LocaleLink>
            <LocaleLink locale={locale} href="/file" className="font-semibold text-bronze hover:text-heading">
              {t.hero.file}
            </LocaleLink>
          </div>
          <div className="mt-10 flex items-center gap-2" role="tablist" aria-label={t.hero.dots}>
            {slides.map((item, itemIndex) => (
              <button
                key={item.title}
                type="button"
                role="tab"
                aria-selected={itemIndex === index}
                aria-label={item.kicker}
                onClick={() => setIndex(itemIndex)}
                className={
                  itemIndex === index
                    ? "h-1 w-10 rounded-full bg-bronze"
                    : "h-1 w-6 rounded-full bg-sand"
                }
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
