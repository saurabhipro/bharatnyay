import type { Metadata } from "next";
import { SiteRoute } from "@/components/site-route";

export const instant = false;

export const metadata: Metadata = { title: "BharatNyay" };

export default function BharatNyaySite({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug?: string[] }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  return <SiteRoute platformId="bharatnyay" params={params} searchParams={searchParams} />;
}
