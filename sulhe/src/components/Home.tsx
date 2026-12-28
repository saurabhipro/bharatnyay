import Link from "next/link";
import type { ComponentProps } from "react";
import { SULHE } from "@/lib/site";

/** A link to the public website. Sulhe's website is a separate app, so the browser loads it in full. */
export function Home(props: Omit<ComponentProps<"a">, "href" | "ref"> & { href: string }) {
  return SULHE ? <a {...props} /> : <Link {...props} />;
}
