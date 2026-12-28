import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactForm } from "@/components/ContactForm";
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
  return { title: dictionary(locale).contactPage.metaTitle };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionary(locale);
  const page = t.contactPage;

  return (
    <>
      <PageHeader kicker={page.kicker} title={page.title} lede={page.lede} />
      <Container className="grid gap-10 py-16 lg:grid-cols-[1fr_16rem]">
        <ContactForm t={t} />
        <aside className="space-y-6 text-sm">
          <div>
            <p className="text-bronze">{page.emailLabel}</p>
            <a className="mt-1 block text-lg text-heading" href={`mailto:${page.email}`}>
              {page.email}
            </a>
          </div>
          <div>
            <p className="text-bronze">{page.placeLabel}</p>
            <p className="mt-1 leading-relaxed text-ink">{page.place}</p>
          </div>
        </aside>
      </Container>
    </>
  );
}
