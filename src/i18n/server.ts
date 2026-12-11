import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";
import { messagesFor } from "./messages";

/** Language of the current page, from the /[lang] URL segment. For Server Components only. */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  if (!isLocale(value)) notFound();
  return value;
}

export async function getMessages() {
  return messagesFor(await getLocale());
}

/**
 * Language inside a Server Action, where the URL segment is not available.
 * The proxy keeps the cookie equal to the language of the page.
 */
export async function getActionLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Path with the language prefix of the current request, for redirects from Server Actions. */
export async function localePath(path: string): Promise<string> {
  const locale = await getActionLocale();
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}
