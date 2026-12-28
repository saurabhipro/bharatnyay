import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TenantsScreen } from "@/components/admin/tenants";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Tenants" };

export default async function TenantsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <TenantsScreen locale={locale} />;
}
