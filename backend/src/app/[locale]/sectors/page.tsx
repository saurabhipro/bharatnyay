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
  return { title: dictionary(locale).sectorsPage.metaTitle };
}

export default async function SectorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const page = dictionary(locale).sectorsPage;

  return (
    <>
      <PageHeader kicker={page.kicker} title={page.title} lede={page.lede} />
      <Container className="py-16">
        <div className="grid gap-5 md:grid-cols-2">
          {page.items.map((item) => (
            <article key={item.title} className="rounded-3xl border border-line bg-card p-6">
              <h2 className="font-display text-2xl text-heading">{item.title}</h2>
              <p className="mt-3 leading-relaxed text-muted">{item.text}</p>
            </article>
          ))}
        </div>
        <p className="mt-10 max-w-3xl text-sm leading-relaxed text-bronze">{page.note}</p>
      </Container>
    </>
  );
}
