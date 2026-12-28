import { redirect } from "next/navigation";
import { isLocale } from "@/lib/paths";

export const instant = false;

export default async function NoticesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) redirect("/en/workspace/matters?tab=notices");
  redirect(`/${locale}/workspace/matters?tab=notices`);
}
