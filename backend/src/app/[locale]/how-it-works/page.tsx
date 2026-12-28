import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProcessExplainer } from "@/components/ProcessExplainer";
import { Arrow, Container, LocaleLink, PageHeader, SectionHeading } from "@/components/ui";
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
  return { title: dictionary(locale).howPage.metaTitle };
}

export default async function HowPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionary(locale);
  const page = t.howPage;

  return (
    <>
      <PageHeader kicker={page.kicker} title={page.title} lede={page.lede} />
      <Container className="py-16">
        <SectionHeading kicker={t.explainer.kicker} title={t.explainer.title} lede={t.explainer.lede} />
        <div className="mb-16 mt-10">
          <ProcessExplainer copy={t.explainer} />
        </div>
        <ol className="space-y-8">
          {t.process.steps.map((step) => (
            <li key={step.n} className="grid gap-3 border-t border-line pt-6 sm:grid-cols-[5rem_1fr]">
              <p className="text-bronze">{step.n}</p>
              <div>
                <h2 className="text-2xl text-heading">{step.title}</h2>
                <p className="mt-2 max-w-2xl leading-relaxed text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <h2 className="font-display mt-16 text-3xl text-heading">{page.needTitle}</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {page.need.map((item) => (
            <article key={item.title} className="rounded-3xl border border-line p-6">
              <h3 className="text-lg font-medium text-heading">{item.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{item.text}</p>
            </article>
          ))}
        </div>
        <h2 className="font-display mt-16 text-3xl text-heading">{page.feeTitle}</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">{page.fee}</p>
        <h2 className="font-display mt-16 text-3xl text-heading">{page.lawTitle}</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">{page.law}</p>
        <LocaleLink locale={locale} href="/file" className="mt-10 inline-flex items-center gap-2 font-semibold text-palm">
          {t.cta.file}
          <Arrow />
        </LocaleLink>
      </Container>
    </>
  );
}
