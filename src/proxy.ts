import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, isLocale, negotiateLocale, type Locale } from "@/i18n/config";

/**
 * Adds the language prefix to paths without one, from the saved language or
 * the browser language. For example /calendar becomes /el/calendar.
 *
 * Pages are static and CloudFront caches them for every user, so the proxy
 * does not read the session or set cookies on them: a cached Set-Cookie would
 * reach other users. The signed-in check runs in the browser, and row level
 * security protects the data.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isLocale(pathname.split("/")[1])) return NextResponse.next();

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(saved) ? saved : negotiateLocale(request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname}`;
  url.search = search;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip the entry page "/", which redirects in the browser, the auth callback,
  // the API, static files, images and the PWA metadata routes.
  matcher: [
    "/((?!$|auth/|api/|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|pwa-icon|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)",
  ],
};
