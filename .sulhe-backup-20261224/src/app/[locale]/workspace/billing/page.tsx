import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BillingScreen } from "@/components/admin/screens";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <BillingScreen locale={locale} />;
}
