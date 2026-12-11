"use client";

import { createContext, use, useEffect } from "react";
import { readCookie, writeCookie } from "@/lib/cookies";
import { LOCALE_COOKIE, type Locale } from "./config";
import { messagesFor, type Messages } from "./messages";

const LocaleContext = createContext<Locale>("en");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  // Server Actions and the entry page read the language from this cookie. Pages are
  // static and cached by CloudFront, so the browser sets it, not the server.
  useEffect(() => {
    if (readCookie(LOCALE_COOKIE) !== locale) writeCookie(LOCALE_COOKIE, locale);
  }, [locale]);

  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

/** Current language and its texts, for Client Components. */
export function useI18n(): { locale: Locale; m: Messages; href: (path: string) => string } {
  const locale = use(LocaleContext);
  return {
    locale,
    m: messagesFor(locale),
    href: (path: string) => (path === "/" ? `/${locale}` : `/${locale}${path}`),
  };
}
