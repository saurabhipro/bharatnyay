import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlatformsScreen } from "@/components/admin/platforms";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Platforms" };

export default async function PlatformsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <PlatformsScreen locale={locale} />;
}
