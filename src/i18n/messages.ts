import type { Locale } from "./config";
import el from "./messages/el";
import en from "./messages/en";

export type Messages = typeof en;
export type ErrorKey = keyof Messages["errors"];
export type NoticeKey = keyof Messages["notices"];

const MESSAGES: Record<Locale, Messages> = { en, el };

/** Both dictionaries are small, so they are bundled for server and client alike. */
export function messagesFor(locale: Locale): Messages {
  return MESSAGES[locale];
}

/** Translates an error code from a Server Action, with a generic fallback for unknown codes. */
export function errorText(m: Messages, code: string | undefined): string {
  return code && code in m.errors ? m.errors[code as ErrorKey] : m.errors.generic;
}
