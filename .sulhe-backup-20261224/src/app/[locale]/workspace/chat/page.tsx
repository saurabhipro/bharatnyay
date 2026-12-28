import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatScreen } from "@/components/admin/chat";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Chat" };

export default async function ChatPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ChatScreen locale={locale} />;
}
