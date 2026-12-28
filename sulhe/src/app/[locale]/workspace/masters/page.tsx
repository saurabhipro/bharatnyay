import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MastersScreen } from "@/components/admin/settings";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Masters" };

export default async function MastersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <MastersScreen locale={locale} />;
}
