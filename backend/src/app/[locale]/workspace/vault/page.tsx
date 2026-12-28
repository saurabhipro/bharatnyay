import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VaultScreen } from "@/components/admin/screens";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Case Vault" };

export default async function VaultPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <VaultScreen locale={locale} />;
}
