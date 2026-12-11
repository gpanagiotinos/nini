"use client";

import { createBrowserClient } from "@supabase/ssr";
import { DB_SCHEMA, SESSION_COOKIE_OPTIONS } from "./schema";

let client: ReturnType<typeof create> | undefined;

function create() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { db: { schema: DB_SCHEMA }, cookieOptions: SESSION_COOKIE_OPTIONS },
  );
}

/**
 * Supabase client for the browser. It uses the session cookies that sign-in
 * set, so every query runs as the signed-in user and row level security limits
 * the results to that user's rows.
 */
export function supabaseBrowser() {
  client ??= create();
  return client;
}
