import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container, PageHeader } from "@/components/ui";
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
  return { title: dictionary(locale).servicesPage.metaTitle };
}

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const page = dictionary(locale).servicesPage;

  return (
    <>
      <PageHeader kicker={page.kicker} title={page.title} lede={page.lede} />
      <Container className="space-y-16 py-16">
        {page.blocks.map((block) => (
          <article key={block.id} id={block.id} className="grid gap-6 border-t border-line pt-10 lg:grid-cols-[8rem_1fr]">
            <p className="text-sm text-bronze">{block.index}</p>
            <div>
              <h2 className="font-display text-3xl text-heading">{block.title}</h2>
              <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">{block.text}</p>
              <ul className="mt-6 space-y-3">
                {block.points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-palm" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
        <div>
          <h2 className="font-display text-3xl text-heading">{page.platformTitle}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {page.platform.map((item) => (
              <article key={item.title} className="rounded-3xl border border-line p-6">
                <h3 className="text-lg font-medium text-heading">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </>
  );
}
