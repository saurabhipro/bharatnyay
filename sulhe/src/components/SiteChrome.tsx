"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Assist } from "@/components/Assist";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import type { Dictionary } from "@/content/en";
import type { Locale } from "@/lib/paths";

export function SiteChrome({
  locale,
  t,
  children,
}: {
  locale: Locale;
  t: Dictionary;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.includes("/workspace")) {
    return <div className="min-h-dvh bg-[#f4f6fb]">{children}</div>;
  }
  if (pathname.includes("/signin")) {
    return <main className="min-h-dvh">{children}</main>;
  }

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2"
      >
        {t.utility.skip}
      </a>
      <Header locale={locale} t={t} />
      <main id="content" className="flex-1">
        {children}
      </main>
      <Footer locale={locale} t={t} />
      <Assist t={t} />
    </>
  );
}
