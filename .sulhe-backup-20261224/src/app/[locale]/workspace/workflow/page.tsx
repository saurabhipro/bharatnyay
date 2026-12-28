import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WorkflowScreen } from "@/components/admin/processes";
import { isLocale } from "@/lib/paths";

export const instant = false;

export const metadata: Metadata = { title: "Workflow" };

export default async function WorkflowPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <WorkflowScreen locale={locale} />;
}
