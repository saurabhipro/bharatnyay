import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthScreen } from "@/components/StaffSignIn";
import { dictionary } from "@/lib/locale";
import { isLocale } from "@/lib/paths";
import { ROLE_LABEL, ROLE_SLUGS, type RoleSlug } from "@/lib/session";

export const instant = false;

function isSlug(value: string): value is RoleSlug {
  return value in ROLE_SLUGS;
}

export function generateStaticParams() {
  return Object.keys(ROLE_SLUGS).map((role) => ({ role }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; role: string }> }): Promise<Metadata> {
  const { locale, role } = await params;
  if (!isLocale(locale) || !isSlug(role)) return {};
  return { title: `${dictionary(locale).signIn.metaTitle} · ${ROLE_LABEL[ROLE_SLUGS[role]][locale]}` };
}

export default async function RoleSignInPage({ params }: { params: Promise<{ locale: string; role: string }> }) {
  const { locale, role } = await params;
  if (!isLocale(locale) || !isSlug(role)) notFound();
  return <AuthScreen locale={locale} />;
}
