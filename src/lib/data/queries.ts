import { supabaseBrowser } from "@/lib/supabase/client";
import { parseRequirements } from "@/lib/requirements";
import { parseSpecs } from "@/lib/specs";
import { ITEM_COLUMNS, type Item, type List, type Member } from "@/lib/types";

/**
 * Reads that run in the browser. Every query runs as the signed-in user, so
 * row level security in Postgres limits the results to the user's lists.
 * Writes go through the Server Actions in src/app/actions.
 */

/** Data that every signed-in screen needs. */
export type Base = {
  userId: string;
  email: string;
  /** The list the user joined last. Null before the user creates or joins one. */
  list: List | null;
  members: Member[];
};

export async function getBase(): Promise<Base> {
  const supabase = supabaseBrowser();
  const { data: session } = await supabase.auth.getSession();
  const user = session.session?.user;
  if (!user) throw new Error("signedOut");

  // The same choice as getCurrentList on the server (src/lib/dal.ts).
  const { data: membership, error } = await supabase
    .from("members")
    .select("list_id")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!membership) return { userId: user.id, email: user.email ?? "", list: null, members: [] };

  const [listResult, membersResult] = await Promise.all([
    supabase
      .from("lists")
      .select("id, name, invite_code, created_by, requirements")
      .eq("id", membership.list_id)
      .single(),
    supabase.from("members").select("user_id, display_name").eq("list_id", membership.list_id).order("joined_at"),
  ]);
  if (listResult.error) throw listResult.error;
  if (membersResult.error) throw membersResult.error;

  const list: List = { ...listResult.data, requirements: parseRequirements(listResult.data.requirements) };
  return { userId: user.id, email: user.email ?? "", list, members: membersResult.data };
}

function toItem(row: Record<string, unknown>): Item {
  return {
    ...(row as Item),
    // numeric columns can arrive as strings, depending on the PostgREST settings.
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    specs: parseSpecs(row.specs),
  };
}

export async function getItems(listId: string): Promise<Item[]> {
  const { data, error } = await supabaseBrowser()
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("list_id", listId)
    .order("created_at");
  if (error) throw error;
  return data.map(toItem);
}

export async function getItem(itemId: string): Promise<Item | null> {
  const { data, error } = await supabaseBrowser().from("items").select(ITEM_COLUMNS).eq("id", itemId).maybeSingle();
  if (error) throw error;
  return data ? toItem(data) : null;
}
