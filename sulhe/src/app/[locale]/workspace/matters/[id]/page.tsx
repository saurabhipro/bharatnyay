import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MatterScreen } from "@/components/admin/screens";
import { cases } from "@/data/registry";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Matter" };

export function generateStaticParams() {
  return cases.map((file) => ({ id: file.id }));
}

export default async function MatterPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return <MatterScreen locale={locale} id={id} />;
}
