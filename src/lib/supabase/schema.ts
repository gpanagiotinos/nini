/** Database schema of this app. The Supabase project is shared with other apps, which use other schemas. */
export const DB_SCHEMA = "baby";

/**
 * Options of the Supabase session cookies. Secure in production, so the
 * browser never sends the session over plain http. Locally the app runs on
 * http://127.0.0.1, where a Secure cookie would not be stored.
 */
export const SESSION_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;
