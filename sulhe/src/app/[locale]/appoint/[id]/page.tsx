import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppointGate } from "@/components/appoint";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Choose the arbitrator · Sulh" };

export default async function AppointPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return <AppointGate locale={locale} id={id} />;
}
