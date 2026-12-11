import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Server data access for the Server Actions. Every query runs as the
 * signed-in user, so row level security limits the results to the lists the
 * user is a member of. Pages read their data in the browser, see src/lib/data.
 */

export const getSession = cache(async () => {
  // Validating the session compares the token expiry with the current time, so
  // wait for the real request first.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  return { supabase, userId };
});

/**
 * The list the user works on: the one they joined last. A partner who
 * created an empty list before opening the invite link therefore sees the
 * shared list. The browser picks the list the same way (src/lib/data/queries.ts).
 */
export const getCurrentList = cache(async () => {
  const { supabase, userId } = await getSession();
  const { data, error } = await supabase
    .from("members")
    .select("list_id")
    .eq("user_id", userId)
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return { supabase, userId, listId: (data?.list_id as string | undefined) ?? null };
});
