import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardScreen } from "@/components/admin/screens";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Dashboard" };

export default async function WorkspacePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <DashboardScreen locale={locale} />;
}
