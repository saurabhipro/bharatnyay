import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MattersScreen } from "@/components/admin/screens";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Matters" };

export default async function MattersPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { locale } = await params;
  const { tab } = await searchParams;
  if (!isLocale(locale)) notFound();
  return <MattersScreen locale={locale} tab={tab} />;
}
