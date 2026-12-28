import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UsersScreen } from "@/components/admin/settings";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <UsersScreen locale={locale} />;
}
