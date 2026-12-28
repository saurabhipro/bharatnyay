import type { Metadata } from "next";

export const instant = false;
import { notFound } from "next/navigation";
import { Hero } from "@/components/Hero";
import { HomeIntro } from "@/components/HomeIntro";
import { ProcessExplainer } from "@/components/ProcessExplainer";
import { Arrow, Container, LocaleLink, SectionHeading } from "@/components/ui";
import { dictionary } from "@/lib/locale";
import { isLocale } from "@/lib/paths";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = dictionary(locale);
  return { title: { absolute: t.meta.title }, description: t.meta.description };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionary(locale);

  return (
    <>
      <Hero locale={locale} t={t} />
      <section className="border-y border-line">
        <Container className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {t.promises.map((item) => (
            <div key={item.title}>
              <h2 className="font-medium text-heading">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{item.text}</p>
            </div>
          ))}
        </Container>
      </section>

      <section className="py-20">
        <Container className="grid items-start gap-12 lg:grid-cols-2">
          <HomeIntro locale={locale} kicker={t.intro.kicker} title={t.intro.title} body={t.intro.body} />
          <div className="rounded-3xl border border-line bg-card p-6 sm:p-8">
            <ul className="space-y-4">
              {t.intro.points.map((point) => (
                <li key={point} className="flex gap-3 text-ink">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-palm" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 border-t border-line pt-5 text-sm text-bronze">{t.intro.note}</p>
          </div>
        </Container>
      </section>

      <section className="pb-20">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading kicker={t.servicesHome.kicker} title={t.servicesHome.title} lede={t.servicesHome.lede} />
            <LocaleLink locale={locale} href="/services" className="inline-flex items-center gap-2 font-semibold text-palm">
              {t.servicesHome.all}
              <Arrow />
            </LocaleLink>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {t.servicesHome.items.map((item) => (
              <LocaleLink
                key={item.id}
                locale={locale}
                href={`/services#${item.id}`}
                className="rounded-3xl border border-line bg-card p-6 transition hover:border-bronze/40"
              >
                <p className="text-sm text-bronze">{item.index}</p>
                <h3 className="font-display mt-3 text-2xl text-heading">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{item.text}</p>
              </LocaleLink>
            ))}
          </div>
        </Container>
      </section>

      <section className="pb-20">
        <Container>
          <SectionHeading kicker={t.explainer.kicker} title={t.explainer.title} lede={t.explainer.lede} />
          <div className="mt-10">
            <ProcessExplainer copy={t.explainer} />
          </div>
        </Container>
      </section>

      <section className="border-y border-line bg-parchment-deep py-20">
        <Container>
          <SectionHeading kicker={t.process.kicker} title={t.process.title} lede={t.process.lede} />
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {t.process.steps.map((step) => (
              <li key={step.n} className="border-t border-bronze/30 pt-4">
                <p className="text-sm text-bronze">{step.n}</p>
                <h3 className="mt-2 text-lg font-medium text-heading">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <SectionHeading kicker={t.features.kicker} title={t.features.title} />
          <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {t.features.items.map((item) => (
              <article key={item.title}>
                <h3 className="text-lg font-medium text-heading">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="pb-20">
        <Container>
          <SectionHeading kicker={t.roles.kicker} title={t.roles.title} />
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {t.roles.items.map((item) => (
              <article key={item.title} className="rounded-3xl border border-line p-6">
                <h3 className="font-display text-2xl text-heading">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-t border-line py-20">
        <Container>
          <SectionHeading kicker={t.scenarios.kicker} title={t.scenarios.title} lede={t.scenarios.lede} />
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {t.scenarios.items.map((item) => (
              <article key={item.title} className="rounded-3xl bg-card p-6">
                <p className="text-sm text-palm">{item.tag}</p>
                <h3 className="mt-3 text-xl text-heading">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="pb-8">
        <Container>
          <SectionHeading kicker={t.emirates.kicker} title={t.emirates.title} lede={t.emirates.text} />
          <ul className="mt-8 flex flex-wrap gap-3">
            {t.emirates.list.map((name) => (
              <li key={name} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-bronze">
                {name}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="rounded-[2rem] border border-line bg-card px-6 py-12 sm:px-12">
            <h2 className="font-display max-w-xl text-3xl text-heading sm:text-4xl">{t.cta.title}</h2>
            <p className="mt-4 max-w-xl text-muted">{t.cta.body}</p>
            <div className="mt-8 flex flex-wrap gap-6">
              <LocaleLink locale={locale} href="/file" className="inline-flex items-center gap-2 font-semibold text-palm">
                {t.cta.file}
                <Arrow />
              </LocaleLink>
              <LocaleLink locale={locale} href="/contact" className="font-semibold text-bronze">
                {t.cta.contact}
              </LocaleLink>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
