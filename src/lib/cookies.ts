/**
 * Cookies that both the server and the browser use. The only one is the
 * language, which holds no secret.
 */

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Options for cookies set by Server Actions. They must stay readable by the browser. */
export const SHARED_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax",
  maxAge: ONE_YEAR,
  secure: process.env.NODE_ENV === "production",
} as const;

/** Reads a cookie in the browser. */
export function readCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  const entry = document.cookie.split("; ").find((c) => c.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : undefined;
}

/** Sets a cookie in the browser with the same options as the server. */
export function writeCookie(name: string, value: string) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${ONE_YEAR}; samesite=lax${secure}`;
}
