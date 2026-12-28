import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const sites = new Set(["bharatnyay", "sulh"]);
const marketing = new Set(["", "about", "services", "how-it-works", "sectors", "contact"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const parts = pathname.split("/").filter(Boolean);

  if (sites.has(parts[0] ?? "")) {
    if (parts[1] === "en" || parts[1] === "ar") return NextResponse.next();
    const locale = request.headers.get("accept-language")?.toLowerCase().includes("ar") ? "ar" : "en";
    const rest = parts.slice(1).join("/");
    const url = request.nextUrl.clone();
    url.pathname = `/${parts[0]}/${locale}${rest ? `/${rest}` : ""}`;
    return NextResponse.redirect(url);
  }

  if (parts[0] === "en" || parts[0] === "ar") {
    const slug = parts[1] ?? "";
    if (parts.length <= 2 && marketing.has(slug)) {
      const chosen = request.cookies.get("sulh-live")?.value;
      const site = chosen === "sulh" ? "sulh" : "bharatnyay";
      const url = request.nextUrl.clone();
      url.pathname = `/${site}/${parts[0]}${slug ? `/${slug}` : ""}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const prefersArabic = request.headers.get("accept-language")?.toLowerCase().includes("ar");
  const locale = prefersArabic ? "ar" : "en";
  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
