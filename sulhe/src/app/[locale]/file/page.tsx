import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileWizard } from "@/components/FileWizard";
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
  return { title: dictionary(locale).filePage.metaTitle };
}

export default async function FilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionary(locale);

  return (
    <>
      <PageHeader kicker={t.filePage.kicker} title={t.filePage.title} lede={t.filePage.lede} />
      <Container className="max-w-3xl py-16">
        <FileWizard t={t} />
      </Container>
    </>
  );
}
