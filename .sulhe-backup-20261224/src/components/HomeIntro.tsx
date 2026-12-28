"use client";

import { usePublicPlatform } from "@/components/public-platform";
import { Container, PageHeader, SectionHeading } from "@/components/ui";
import { siteText } from "@/data/platforms";
import type { Locale } from "@/lib/paths";

export function HomeIntro({ locale, kicker, title, body }: { locale: Locale; kicker: string; title: string; body: string }) {
  const { platform, ready } = usePublicPlatform();
  const heading = ready ? siteText(platform.site, locale, "introTitle") || title : title;
  const text = ready ? siteText(platform.site, locale, "about") || body : body;
  return (
    <div>
      <SectionHeading kicker={kicker} title={heading} />
      <p className="mt-5 text-lg leading-relaxed text-muted">{text}</p>
    </div>
  );
}

export function AboutLead({
  locale,
  kicker,
  title,
  lede,
  storyTitle,
  story,
}: {
  locale: Locale;
  kicker: string;
  title: string;
  lede: string;
  storyTitle: string;
  story: string;
}) {
  const { platform, ready } = usePublicPlatform();
  const text = ready ? siteText(platform.site, locale, "about") || story : story;
  return (
    <>
      <PageHeader kicker={kicker} title={title} lede={ready ? text : lede} />
      <Container className="pt-16">
        <h2 className="font-display text-3xl text-heading">{storyTitle}</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">{text}</p>
      </Container>
    </>
  );
}
