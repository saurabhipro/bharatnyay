import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MailScreen } from "@/components/admin/mail";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Inbox" };

export default async function MailPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <MailScreen locale={locale} />;
}
