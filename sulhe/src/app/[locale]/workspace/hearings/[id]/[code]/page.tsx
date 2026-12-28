import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HearingRoom } from "@/components/admin/hearing-room";
import type { HearingCode } from "@/data/chat";
import { cases } from "@/data/registry";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Hearing room" };

const CODES: HearingCode[] = ["hearing_1", "hearing_2", "hearing_3"];

export function generateStaticParams() {
  return cases.flatMap((file) => CODES.map((code) => ({ id: file.id, code })));
}

export default async function HearingRoomPage({ params }: { params: Promise<{ locale: string; id: string; code: string }> }) {
  const { locale, id, code } = await params;
  if (!isLocale(locale) || !CODES.includes(code as HearingCode)) notFound();
  return <HearingRoom locale={locale} id={id} code={code as HearingCode} />;
}
