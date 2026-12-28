import { notFound } from "next/navigation";
import { SiteChrome } from "@/components/SiteChrome";
import { dictionary } from "@/lib/locale";
import { isLocale } from "@/lib/paths";

export const instant = false;

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "ar" }];
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionary(locale);

  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="flex min-h-full flex-1 flex-col">
      <SiteChrome locale={locale} t={t}>
        {children}
      </SiteChrome>
    </div>
  );
}
