import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AboutLead } from "@/components/HomeIntro";
import { Container } from "@/components/ui";
import { dictionary } from "@/lib/locale";
import { isLocale } from "@/lib/paths";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: dictionary(locale).aboutPage.metaTitle };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const page = dictionary(locale).aboutPage;

  return (
    <>
      <AboutLead locale={locale} kicker={page.kicker} title={page.title} lede={page.lede} storyTitle={page.storyTitle} story={page.story} />
      <Container className="py-16">
        <h2 className="font-display mt-14 text-3xl text-heading">{page.notTitle}</h2>
        <ul className="mt-6 max-w-3xl space-y-3">
          {page.not.map((item) => (
            <li key={item} className="border-s-2 border-bronze/40 ps-4 text-ink">
              {item}
            </li>
          ))}
        </ul>
        <h2 className="font-display mt-14 text-3xl text-heading">{page.principlesTitle}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {page.principles.map((item) => (
            <article key={item.title} className="rounded-3xl border border-line p-6">
              <h3 className="text-lg font-medium text-heading">{item.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{item.text}</p>
            </article>
          ))}
        </div>
      </Container>
    </>
  );
}
