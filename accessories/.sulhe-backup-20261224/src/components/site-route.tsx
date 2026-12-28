import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PublicSite } from "@/components/public-site";
import { isLocale, type Locale } from "@/lib/paths";

export async function SiteRoute({
  platformId,
  params,
  searchParams,
}: {
  platformId: string;
  params: Promise<{ locale: string; slug?: string[] }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { locale, slug } = await params;
  const query = await searchParams;
  if (!isLocale(locale)) notFound();
  const jar = await cookies();
  const cookie = jar.get("sulh-live")?.value;
  const serverLive = cookie === "sulh" ? "sulh" : "bharatnyay";
  return (
    <PublicSite
      platformId={platformId}
      locale={locale as Locale}
      slug={(slug ?? []).join("/")}
      preview={query.preview === "1"}
      serverLive={serverLive}
    />
  );
}
