import type { Metadata } from "next";
import { SiteRoute } from "@/components/site-route";

export const instant = false;

export const metadata: Metadata = { title: "Ṣulḥ" };

export default function SulhSite({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug?: string[] }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  return <SiteRoute platformId="sulh" params={params} searchParams={searchParams} />;
}
